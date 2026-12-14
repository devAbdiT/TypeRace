import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import {
  COUNTDOWN_MS,
  RACE_MAX_MS,
  FINISH_GRACE_MS,
  HOST_TIMEOUT_MS,
} from '@/lib/config';
import { calculateRaceRatings, type EloPlayerResult } from '@/lib/elo';
import { tryAutoStartRoom } from '@/lib/matchmaking';
import { mirrorToSpectators } from '@/lib/spectator';
import { applySeasonResetIfNeeded, ensureCurrentSeason } from '@/lib/seasonService';
import { completeTournamentMatch } from '@/lib/tournamentService';

export interface FinalRankingsItem {
  id: string;
  name: string;
  wpm: number;
  serverWpm?: number | null;
  accuracy: number;
  serverAccuracy?: number | null;
  errors: number;
  rank: number | null;
  dnf: boolean;
  progress: number;
  finishedAt: string | null;
  connected?: boolean;
}

/**
 * Checks whether a race in progress should be finalized based on:
 * 1. Hard maximum race timeout (RACE_MAX_MS = 2 minutes after countdown)
 * 2. Grace period expiration (FINISH_GRACE_MS = 30 seconds after the first finisher)
 * 3. All connected players have finished
 * 4. Zero connected players remaining
 */
export function shouldFinalize(
  room: {
    status: string;
    startedAt: Date | string | null;
    mode?: string;
    durationSec?: number | null;
  },
  players: { connected?: boolean; finishedAt: Date | string | null }[]
): boolean {
  if (room.status !== 'IN_PROGRESS' || !room.startedAt) {
    return false;
  }

  const now = Date.now();
  const startedAtMs = new Date(room.startedAt).getTime();
  const typingStartMs = startedAtMs + COUNTDOWN_MS;

  // 0. Time mode: finalize immediately once fixed duration expires
  if (room.mode?.startsWith('time') && room.durationSec) {
    if (now > typingStartMs + room.durationSec * 1000) {
      return true;
    }
  }

  // 1. Hard deadline: 2 minutes after typing started
  if (now > typingStartMs + RACE_MAX_MS) {
    return true;
  }

  // Find all players who finished
  const finishedPlayers = players.filter((p) => p.finishedAt !== null);

  // 2. Grace period: at least 1 player finished AND 30s have passed since earliest finish
  if (finishedPlayers.length > 0) {
    const finishTimes = finishedPlayers.map((p) => new Date(p.finishedAt!).getTime());
    const earliestFinishMs = Math.min(...finishTimes);
    if (now > earliestFinishMs + FINISH_GRACE_MS) {
      return true;
    }
  }

  // 3. Every currently connected player has finished
  const connectedPlayers = players.filter((p) => p.connected !== false);
  if (connectedPlayers.length > 0 && connectedPlayers.every((p) => p.finishedAt !== null)) {
    return true;
  }

  // 4. If all players disconnected during the race
  if (players.length > 0 && connectedPlayers.length === 0) {
    return true;
  }

  return false;
}

/**
 * Finalizes an in-progress race idempotently.
 *
 * WHY updateMany PROTECTS US:
 * In PostgreSQL, an `updateMany({ where: { id: roomId, status: 'IN_PROGRESS' }, data: { status: 'FINISHED' } })`
 * executes an atomic conditional UPDATE at the row-lock level.
 * If 10 client countdown timers or parallel API calls attempt to finalize the race simultaneously,
 * the database serializes the write on that single room row.
 * Only the very first transaction matches status = 'IN_PROGRESS' and returns count = 1.
 * All concurrent or subsequent calls will see status = 'FINISHED', match 0 rows (count = 0),
 * and immediately exit. This guarantees race completion logic, database updates, and Pusher triggers
 * execute exactly once with zero duplicate score submissions or conflicting ranks.
 */
export async function finalizeRace(roomId: string): Promise<{
  finalized: boolean;
  rankings: FinalRankingsItem[];
}> {
  const now = new Date();

  // Atomically lock and update status from IN_PROGRESS -> FINISHED
  const updateResult = await db.room.updateMany({
    where: {
      id: roomId,
      status: 'IN_PROGRESS',
    },
    data: {
      status: 'FINISHED',
      finishedAt: now,
    },
  });

  // If another request already finalized this race, fetch current rankings and return
  if (updateResult.count === 0) {
    const existingPlayers = await db.player.findMany({
      where: { roomId },
      orderBy: [{ rank: 'asc' }, { progress: 'desc' }, { id: 'asc' }],
    });

    const existingRankings: FinalRankingsItem[] = existingPlayers.map((p) => ({
      id: p.id,
      name: p.name,
      wpm: p.wpm,
      serverWpm: p.serverWpm,
      accuracy: p.accuracy,
      serverAccuracy: p.serverAccuracy,
      errors: p.errors,
      rank: p.rank,
      dnf: p.finishedAt === null,
      progress: p.progress,
      finishedAt: p.finishedAt ? p.finishedAt.toISOString() : null,
      connected: p.connected,
    }));

    return { finalized: false, rankings: existingRankings };
  }

  // Fetch room metadata + all players (including linked user ratings)
  const [roomMeta, players] = await Promise.all([
    db.room.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        isPublic: true,
        mode: true,
        allowSpectators: true,
        seasonId: true,
        tournamentMatchId: true,
      },
    }),
    db.player.findMany({
      where: { roomId },
      include: {
        user: {
          select: { id: true, rating: true, peakRating: true, rankedRaces: true },
        },
      },
    }),
  ]);

  // Separate finishers vs DNF (Did Not Finish)
  const finishers = players.filter((p) => p.finishedAt !== null);
  const dnfPlayers = players.filter((p) => p.finishedAt === null);

  // Sort finishers:
  // - Time mode: everyone finishes together when timer ends, so rank by WPM desc, then accuracy desc, then id asc.
  // - Completion modes: earliest finishedAt asc, breaking ties by id asc.
  if (roomMeta?.mode?.startsWith('time')) {
    finishers.sort((a, b) => {
      if (b.wpm !== a.wpm) return b.wpm - a.wpm;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.id.localeCompare(b.id);
    });
  } else {
    finishers.sort((a, b) => {
      const diff = new Date(a.finishedAt!).getTime() - new Date(b.finishedAt!).getTime();
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });
  }

  // Sort DNF players by progress descending (furthest typed first), then by id
  dnfPlayers.sort((a, b) => {
    const progDiff = b.progress - a.progress;
    if (progDiff !== 0) return progDiff;
    return a.id.localeCompare(b.id);
  });

  const finalRankings: FinalRankingsItem[] = [];

  // Update finishers in database with their final assigned rank (1, 2, 3...)
  for (let i = 0; i < finishers.length; i++) {
    const p = finishers[i];
    const assignedRank = i + 1;

    await db.player.update({
      where: { id: p.id },
      data: {
        rank: assignedRank,
        status: 'FINISHED',
      },
    });

    finalRankings.push({
      id: p.id,
      name: p.name,
      wpm: p.wpm,
      serverWpm: p.serverWpm,
      accuracy: p.accuracy,
      serverAccuracy: p.serverAccuracy,
      errors: p.errors,
      rank: assignedRank,
      dnf: false,
      progress: 100,
      finishedAt: p.finishedAt ? p.finishedAt.toISOString() : null,
      connected: p.connected,
    });
  }

  // DNF players keep rank = null and status = FINISHED
  for (const p of dnfPlayers) {
    await db.player.update({
      where: { id: p.id },
      data: {
        rank: null,
        status: 'FINISHED',
      },
    });

    finalRankings.push({
      id: p.id,
      name: p.name,
      wpm: p.wpm,
      serverWpm: p.serverWpm,
      accuracy: p.accuracy,
      serverAccuracy: p.serverAccuracy,
      errors: p.errors,
      rank: null,
      dnf: true,
      progress: p.progress,
      finishedAt: null,
      connected: p.connected,
    });
  }

  // Check ranked eligibility:
  // Public Quick Match + classic mode + >= 2 logged-in players + no flagged results
  const loggedInPlayers = players.filter((p) => p.userId !== null && p.user !== null);
  const anyFlagged = players.some((p) => p.flagged);
  const isTournamentRoom = Boolean(roomMeta?.tournamentMatchId);
  const isRankedEligible =
    !isTournamentRoom &&
    Boolean(roomMeta?.isPublic) &&
    roomMeta?.mode === 'classic' &&
    loggedInPlayers.length >= 2 &&
    !anyFlagged;

  let ratingChanges: EloPlayerResult[] = [];

  if (isRankedEligible) {
    const activeSeason = await ensureCurrentSeason();
    // A race always counts toward the season it started in (Room.seasonId)
    const targetSeasonId = roomMeta?.seasonId ?? activeSeason.id;

    // Ensure returning players have received their single season soft-reset first
    const resetRatings = new Map<string, number>();
    for (const p of loggedInPlayers) {
      if (targetSeasonId === activeSeason.id) {
        const res = await applySeasonResetIfNeeded(p.userId!, activeSeason);
        if (res) resetRatings.set(p.userId!, res.afterRating);
      }
    }

    // Map each logged-in player's assigned rank (null for DNF)
    const rankByPlayerId = new Map<string, number | null>();
    const wpmByUserId = new Map<string, number>();
    const rankByUserId = new Map<string, number | null>();
    for (const r of finalRankings) {
      rankByPlayerId.set(r.id, r.rank);
    }
    for (const p of loggedInPlayers) {
      if (p.userId) {
        wpmByUserId.set(p.userId, p.serverWpm ?? p.wpm);
        rankByUserId.set(p.userId, rankByPlayerId.get(p.id) ?? null);
      }
    }

    const eloInputs = loggedInPlayers.map((p) => ({
      userId: p.userId!,
      rating: resetRatings.get(p.userId!) ?? p.user!.rating,
      rank: rankByPlayerId.get(p.id) ?? null,
      rankedRaces: p.user!.rankedRaces,
    }));

    ratingChanges = calculateRaceRatings(eloInputs);

    // Apply all rating updates, peakRating, rankedRaces, RatingChange, and SeasonStanding in one atomic transaction
    await db.$transaction(async (tx) => {
      await tx.room.update({
        where: { id: roomId },
        data: { isRanked: true },
      });

      for (const change of ratingChanges) {
        const userRec = loggedInPlayers.find((p) => p.userId === change.userId)?.user;
        const newPeak = Math.max(userRec?.peakRating ?? change.before, change.after);
        const raceWpm = wpmByUserId.get(change.userId) ?? 0;
        const isWin = rankByUserId.get(change.userId) === 1;

        await tx.user.update({
          where: { id: change.userId },
          data: {
            rating: change.after,
            peakRating: newPeak,
            rankedRaces: { increment: 1 },
          },
        });

        await tx.ratingChange.create({
          data: {
            userId: change.userId,
            roomId,
            before: change.before,
            after: change.after,
            delta: change.delta,
          },
        });

        const existingStanding = await tx.seasonStanding.findUnique({
          where: {
            seasonId_userId: { seasonId: targetSeasonId, userId: change.userId },
          },
        });

        if (existingStanding) {
          await tx.seasonStanding.update({
            where: { id: existingStanding.id },
            data: {
              rating: change.after,
              peakRating: Math.max(existingStanding.peakRating, change.after),
              races: { increment: 1 },
              wins: { increment: isWin ? 1 : 0 },
              bestWpm: Math.max(existingStanding.bestWpm, raceWpm),
            },
          });
        } else {
          await tx.seasonStanding.create({
            data: {
              seasonId: targetSeasonId,
              userId: change.userId,
              startRating: change.before,
              rating: change.after,
              peakRating: Math.max(change.before, change.after),
              races: 1,
              wins: isWin ? 1 : 0,
              bestWpm: raceWpm,
            },
          });
        }
      }
    });
  }

  // Broadcast race completion event across presence & spectator channels
  const payload = {
    roomId,
    isRanked: isRankedEligible,
    rankings: finalRankings,
    ratingChanges,
  };
  try {
    await Promise.all([
      pusherServer.trigger(`presence-room-${roomId}`, 'race-finished', payload),
      pusherServer.trigger(`presence-room-${roomId}`, 'game-over', payload),
      mirrorToSpectators(roomId, roomMeta?.allowSpectators ?? true, 'race-finished', payload),
    ]);
  } catch (e) {
    console.warn('Pusher race finalization broadcast failed:', e);
  }

  // If this room was a tournament match, advance the unflagged winner automatically
  if (roomMeta?.tournamentMatchId) {
    const validCandidates = players
      .filter((p) => p.userId && !p.flagged)
      .sort((a, b) => {
        if (a.finishedAt && b.finishedAt) {
          const accDiff = (b.serverAccuracy ?? b.accuracy) - (a.serverAccuracy ?? a.accuracy);
          const timeDiff = new Date(a.finishedAt).getTime() - new Date(b.finishedAt).getTime();
          return timeDiff !== 0 ? timeDiff : accDiff;
        }
        if (a.finishedAt) return -1;
        if (b.finishedAt) return 1;
        return b.progress - a.progress;
      });

    const winnerUserId = validCandidates[0]?.userId ?? players.find((p) => p.userId)?.userId;
    if (winnerUserId) {
      await completeTournamentMatch(roomMeta.tournamentMatchId, winnerUserId).catch((e) =>
        console.warn('Tournament match completion failed:', e)
      );
    }
  }

  return { finalized: true, rankings: finalRankings };
}

/**
 * Checks if the room host has been disconnected for longer than HOST_TIMEOUT_MS (15s).
 * If so, transfers host rights to the earliest-joined connected player.
 */
export async function checkAndTransferHost(
  room: { id: string; hostId: string | null },
  players: {
    id: string;
    name: string;
    connected?: boolean;
    lastSeenAt?: Date | string | null;
    joinedAt: Date | string;
  }[]
): Promise<{ hostTransferred: boolean; newHostId: string | null; newHostName: string | null }> {
  const currentHost = players.find((p) => p.id === room.hostId);
  const now = Date.now();

  const isHostDisconnected =
    !currentHost ||
    currentHost.connected === false ||
    (currentHost.lastSeenAt &&
      now - new Date(currentHost.lastSeenAt).getTime() > HOST_TIMEOUT_MS);

  if (!isHostDisconnected) {
    return { hostTransferred: false, newHostId: room.hostId, newHostName: currentHost.name };
  }

  // Find all currently connected players eligible to inherit host
  const connectedCandidates = players.filter(
    (p) => p.connected !== false && p.id !== room.hostId
  );

  if (connectedCandidates.length === 0) {
    // If no players are currently connected, leave room intact for cleanup job
    return { hostTransferred: false, newHostId: room.hostId, newHostName: null };
  }

  // Sort candidates by joinedAt ascending (earliest joined player gets host)
  connectedCandidates.sort(
    (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
  );

  const newHost = connectedCandidates[0];

  // Update room host in database
  await db.room.update({
    where: { id: room.id },
    data: { hostId: newHost.id },
  });

  // Broadcast host-changed event on presence channel
  try {
    await pusherServer.trigger(`presence-room-${room.id}`, 'host-changed', {
      hostId: newHost.id,
      hostName: newHost.name,
    });
  } catch (e) {
    console.warn('Pusher host-changed broadcast failed:', e);
  }

  return { hostTransferred: true, newHostId: newHost.id, newHostName: newHost.name };
}

/**
 * Evaluates room lifecycle lazily on any request touching the room.
 */
export async function evaluateRoomLifecycle(roomId: string) {
  const room = await db.room.findFirst({
    where: {
      OR: [
        { id: roomId },
        { id: roomId.toUpperCase() },
        { code: roomId.toUpperCase() },
      ],
    },
    include: {
      players: {
        orderBy: { joinedAt: 'asc' },
        include: {
          user: {
            select: { id: true, username: true, rating: true, rankedRaces: true },
          },
        },
      },
      ratingChanges: true,
    },
  });

  if (!room) return null;

  // 1. Lazy auto-start fallback for public rooms waiting past autoStartAt
  if (room.isPublic && room.status === 'WAITING' && room.autoStartAt) {
    const autoResult = await tryAutoStartRoom(room.id);
    if (autoResult.started) {
      room.status = 'IN_PROGRESS';
      room.startedAt = autoResult.startedAt;
    }
  }

  // 2. Host transfer check for private rooms
  if (!room.isPublic && room.status !== 'FINISHED') {
    const hostResult = await checkAndTransferHost(room, room.players);
    if (hostResult.hostTransferred && hostResult.newHostId) {
      room.hostId = hostResult.newHostId;
    }
  }

  // 2. Race completion check if race is currently in progress
  if (room.status === 'IN_PROGRESS') {
    if (shouldFinalize(room, room.players)) {
      await finalizeRace(room.id);
      // Refresh room status
      const updated = await db.room.findUnique({
        where: { id: room.id },
        include: {
          players: {
            orderBy: { rank: 'asc' },
            include: {
              user: {
                select: { id: true, username: true, rating: true, rankedRaces: true },
              },
            },
          },
          ratingChanges: true,
        },
      });
      return updated;
    }
  }

  return room;
}
