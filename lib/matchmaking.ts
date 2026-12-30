import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import { MODE_CONFIGS, formatModeKey, type GameModeId } from '@/lib/modes';
import { applySeasonResetIfNeeded, ensureCurrentSeason } from '@/lib/seasonService';

const PUBLIC_ROOM_MAX_AGE_MS = 2 * 60 * 1000; // 2 minutes
const MAX_RATING_DIFF = 150;
const DEFAULT_MAX_PLAYERS = 6;

function generateRoomId() {
  const letters = Math.random().toString(36).substring(2, 6).toUpperCase();
  const numbers = Math.floor(1000 + Math.random() * 9000);
  return letters + '-' + numbers;
}

export interface MatchmakingPlayerInput {
  rating: number;
  username: string;
  userId?: string | null;
  mode?: GameModeId;
}

/**
 * Computes the auto-start timestamp based on the new player count:
 * - 2nd player: 15 seconds from now
 * - 3rd or 4th player: shorten to at most 8 seconds from now
 * - Full room (maxPlayers): shorten to at most 5 seconds from now
 */
function computeNextAutoStartAt(
  playerCount: number,
  maxPlayers: number,
  existingAutoStartAt: Date | null,
  now: Date
): Date | null {
  if (playerCount < 2) return null;

  let delayMs = 15000;
  if (playerCount >= maxPlayers) {
    delayMs = 5000;
  } else if (playerCount >= 3) {
    delayMs = 8000;
  }

  const candidate = new Date(now.getTime() + delayMs);
  if (existingAutoStartAt && existingAutoStartAt.getTime() < candidate.getTime()) {
    return existingAutoStartAt;
  }
  return candidate;
}

/**
 * Finds the closest-skill public WAITING room (within ±150 rating, created in the last 2 mins)
 * or creates a fresh public room.
 *
 * WHY prisma.$transaction PROTECTS US:
 * Two players clicking "Find Race" at the exact same millisecond could both read a room with
 * 5/6 players and try to take the 6th seat. Running the search, capacity verification, and
 * player insertion inside a single atomic transaction ensures the database serializes the
 * seat assignment so a room never exceeds maxPlayers and avgRating stays accurate.
 */
export async function findOrCreatePublicRoom(input: MatchmakingPlayerInput) {
  const mode = input.mode ?? 'classic';
  const config = MODE_CONFIGS[mode];
  const modeKey = formatModeKey(mode, config.defaultLength);
  const activeSeason = await ensureCurrentSeason();
  let playerRating = Math.max(0, Math.round(input.rating || 1000));
  if (input.userId) {
    const resetRes = await applySeasonResetIfNeeded(input.userId, activeSeason);
    if (resetRes) playerRating = resetRes.afterRating;
  }
  const now = new Date();
  const twoMinutesAgo = new Date(now.getTime() - PUBLIC_ROOM_MAX_AGE_MS);

  const txResult = await db.$transaction(async (tx) => {
    // 1. Prevent a logged-in user from sitting in two public WAITING rooms at once
    if (input.userId) {
      const existingPlayer = await tx.player.findFirst({
        where: {
          userId: input.userId,
          room: {
            isPublic: true,
            status: 'WAITING',
            createdAt: { gte: twoMinutesAgo },
          },
        },
        include: {
          room: true,
          user: { select: { id: true, username: true, rating: true, rankedRaces: true } },
        },
      });

      if (existingPlayer) {
        return {
          roomId: existingPlayer.room.id,
          code: existingPlayer.room.code,
          playerId: existingPlayer.id,
          player: existingPlayer,
          joinedExisting: true,
          autoStartAt: existingPlayer.room.autoStartAt,
          alreadyInRoom: true,
          existingMode: existingPlayer.room.mode,
        };
      }
    }

    // 2. Search for open public WAITING rooms created within the last 2 minutes
    const candidateRooms = await tx.room.findMany({
      where: {
        isPublic: true,
        status: 'WAITING',
        mode: modeKey,
        createdAt: { gte: twoMinutesAgo },
      },
      include: {
        players: {
          include: {
            user: { select: { rating: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });

    // Filter by available seat, ±150 rating window, and unique username/userId
    const eligible = candidateRooms
      .filter((r) => {
        if (r.players.length >= r.maxPlayers) return false;
        const roomAvg = r.avgRating ?? 1000;
        if (Math.abs(roomAvg - playerRating) > MAX_RATING_DIFF) return false;
        if (
          r.players.some(
            (p) => p.name.trim().toLowerCase() === input.username.trim().toLowerCase()
          )
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diffA = Math.abs((a.avgRating ?? 1000) - playerRating);
        const diffB = Math.abs((b.avgRating ?? 1000) - playerRating);
        return diffA - diffB;
      });

    const chosenRoom = eligible[0];

    if (chosenRoom) {
      const newPlayer = await tx.player.create({
        data: {
          id: crypto.randomUUID(),
          name: input.username,
          roomId: chosenRoom.id,
          userId: input.userId ?? null,
        },
        include: {
          user: { select: { id: true, username: true, rating: true, rankedRaces: true } },
        },
      });

      const allRatings = [
        ...chosenRoom.players.map((p) => p.user?.rating ?? 1000),
        playerRating,
      ];
      const nextAvgRating = Math.round(
        allRatings.reduce((sum, r) => sum + r, 0) / allRatings.length
      );
      const nextCount = chosenRoom.players.length + 1;
      const nextAutoStartAt = computeNextAutoStartAt(
        nextCount,
        chosenRoom.maxPlayers,
        chosenRoom.autoStartAt,
        now
      );

      await tx.room.update({
        where: { id: chosenRoom.id },
        data: {
          avgRating: nextAvgRating,
          autoStartAt: nextAutoStartAt,
        },
      });

      return {
        roomId: chosenRoom.id,
        code: chosenRoom.code,
        playerId: newPlayer.id,
        player: newPlayer,
        joinedExisting: true,
        autoStartAt: nextAutoStartAt,
        alreadyInRoom: false,
      };
    }

    // 3. No fitting room found -> create a new public room with medium-difficulty paragraph
    const roomId = generateRoomId();
    const firstPlayerId = crypto.randomUUID();
    const paragraph = config.generateText({ length: config.defaultLength });

    const createdRoom = await tx.room.create({
      data: {
        id: roomId,
        code: roomId,
        paragraph,
        status: 'WAITING',
        mode: modeKey,
        durationSec: mode === 'time' ? (config.defaultLength ?? 30) : null,
        isPublic: true,
        seasonId: activeSeason.id,
        maxPlayers: DEFAULT_MAX_PLAYERS,
        avgRating: playerRating,
        autoStartAt: null,
        hostId: null, // Public rooms have no host controls
      },
    });

    const createdPlayer = await tx.player.create({
      data: {
        id: firstPlayerId,
        name: input.username,
        roomId: createdRoom.id,
        userId: input.userId ?? null,
      },
      include: {
        user: { select: { id: true, username: true, rating: true, rankedRaces: true } },
      },
    });

    return {
      roomId: createdRoom.id,
      code: createdRoom.code,
      playerId: createdPlayer.id,
      player: createdPlayer,
      joinedExisting: false,
      autoStartAt: null as Date | null,
      alreadyInRoom: false,
    };
  });

  // Broadcast Pusher events after the transaction commits
  if (txResult.joinedExisting && !txResult.alreadyInRoom) {
    try {
      await pusherServer.trigger(
        `presence-room-${txResult.roomId}`,
        'player-joined',
        txResult.player
      );

      if (txResult.autoStartAt) {
        await pusherServer.trigger(`presence-room-${txResult.roomId}`, 'autostart-scheduled', {
          autoStartAt: txResult.autoStartAt.toISOString(),
        });
      }
    } catch (e) {
      console.warn('Pusher matchmaking broadcast failed:', e);
    }
  }

  return txResult;
}

/**
 * Removes a player from a WAITING public room.
 * - If 0 players remain: deletes the room.
 * - If 1 player remains: cancels autoStartAt and broadcasts 'autostart-cancelled'.
 */
export async function leavePublicRoom(roomId: string, playerId: string) {
  const result = await db.$transaction(async (tx) => {
    const room = await tx.room.findFirst({
      where: {
        OR: [{ id: roomId }, { code: roomId.toUpperCase() }],
      },
      include: {
        players: {
          include: { user: { select: { rating: true } } },
        },
      },
    });

    if (!room || room.status !== 'WAITING') {
      return { left: false, roomDeleted: false, autoStartCancelled: false, actualRoomId: room?.id };
    }

    const target = room.players.find((p) => p.id === playerId);
    if (!target) {
      return { left: false, roomDeleted: false, autoStartCancelled: false, actualRoomId: room.id };
    }

    await tx.player.delete({ where: { id: playerId } });

    const remaining = room.players.filter((p) => p.id !== playerId);

    if (remaining.length === 0) {
      await tx.room.delete({ where: { id: room.id } });
      return { left: true, roomDeleted: true, autoStartCancelled: true, actualRoomId: room.id };
    }

    const nextAvgRating = Math.round(
      remaining.reduce((sum, p) => sum + (p.user?.rating ?? 1000), 0) / remaining.length
    );
    const shouldCancelAutoStart = remaining.length < 2 && room.autoStartAt !== null;

    await tx.room.update({
      where: { id: room.id },
      data: {
        avgRating: nextAvgRating,
        ...(shouldCancelAutoStart ? { autoStartAt: null } : {}),
      },
    });

    return {
      left: true,
      roomDeleted: false,
      autoStartCancelled: shouldCancelAutoStart,
      actualRoomId: room.id,
    };
  });

  if (result.left && !result.roomDeleted && result.actualRoomId) {
    try {
      await pusherServer.trigger(`presence-room-${result.actualRoomId}`, 'player-left', {
        playerId,
      });
      if (result.autoStartCancelled) {
        await pusherServer.trigger(
          `presence-room-${result.actualRoomId}`,
          'autostart-cancelled',
          {}
        );
      }
    } catch (e) {
      console.warn('Pusher leave broadcast failed:', e);
    }
  }

  return result;
}

/**
 * Lazily checks if a public WAITING room's autoStartAt deadline has passed.
 * Uses atomic updateMany so concurrent client countdown triggers only start the race once.
 */
export async function tryAutoStartRoom(roomId: string): Promise<{
  started: boolean;
  startedAt: Date | null;
}> {
  const now = new Date();

  const room = await db.room.findFirst({
    where: {
      OR: [{ id: roomId }, { code: roomId.toUpperCase() }],
    },
    include: { players: { select: { id: true } } },
  });

  if (
    !room ||
    room.status !== 'WAITING' ||
    !room.autoStartAt ||
    room.autoStartAt > now ||
    room.players.length < 2
  ) {
    return { started: false, startedAt: room?.startedAt ?? null };
  }

  const updateResult = await db.room.updateMany({
    where: {
      id: room.id,
      status: 'WAITING',
      autoStartAt: { lte: now },
    },
    data: {
      status: 'IN_PROGRESS',
      startedAt: now,
    },
  });

  if (updateResult.count === 0) {
    return { started: false, startedAt: null };
  }

  try {
    await pusherServer.trigger(`presence-room-${room.id}`, 'race-started', {
      roomId: room.id,
      status: 'IN_PROGRESS',
      startedAt: now.toISOString(),
    });
  } catch (e) {
    console.warn('Pusher auto-start race-started trigger failed:', e);
  }

  return { started: true, startedAt: now };
}
