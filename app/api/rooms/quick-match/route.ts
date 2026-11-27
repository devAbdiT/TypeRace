import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { pusherServer } from '@/lib/pusher';
import { getRandomParagraph } from '@/lib/paragraphs';
import { createRoomSchema } from '@/lib/validation';
import { checkLimit, getClientIp } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

const MAX_PLAYERS_PER_ROOM = 8;

function generateRoomId() {
  const letters = Math.random().toString(36).substring(2, 6).toUpperCase();
  const numbers = Math.floor(1000 + Math.random() * 9000);
  return letters + '-' + numbers;
}

// POST /api/rooms/quick-match — Join an open public (ranked-eligible) room or create one
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = await checkLimit('joinRoom', ip);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult.retryAfterSec);
    }

    const session = await getAuthSession();
    const userId = session?.user?.id ?? null;

    const parsed = await parseBody(req, createRoomSchema);
    if (!parsed.success) {
      return parsed.response;
    }

    const finalUsername = session?.user?.username || parsed.data.username;

    // Look for an open public WAITING room with space available
    const candidateRooms = await db.room.findMany({
      where: {
        isPublic: true,
        status: 'WAITING',
        mode: 'classic',
      },
      orderBy: { createdAt: 'asc' },
      include: { players: true },
      take: 10,
    });

    const openRoom = candidateRooms.find(
      (r) =>
        r.players.length < MAX_PLAYERS_PER_ROOM &&
        !r.players.some(
          (p) => p.name.trim().toLowerCase() === finalUsername.trim().toLowerCase()
        )
    );

    if (openRoom) {
      const player = await db.player.create({
        data: {
          id: crypto.randomUUID(),
          name: finalUsername,
          roomId: openRoom.id,
          userId,
        },
        include: {
          user: { select: { id: true, username: true, rating: true, rankedRaces: true } },
        },
      });

      try {
        await pusherServer.trigger(`presence-room-${openRoom.id}`, 'player-joined', player);
      } catch (e) {
        console.warn('Pusher player-joined trigger failed:', e);
      }

      return NextResponse.json({
        roomId: openRoom.id,
        code: openRoom.code,
        playerId: player.id,
        player,
        joinedExisting: true,
      });
    }

    // No open public room found -> create a new public room
    const roomId = generateRoomId();
    const hostPlayerId = crypto.randomUUID();
    const paragraph = getRandomParagraph(parsed.data.difficulty);

    const [, player] = await db.$transaction([
      db.room.create({
        data: {
          id: roomId,
          code: roomId,
          paragraph,
          status: 'WAITING',
          mode: 'classic',
          isPublic: true,
          hostId: hostPlayerId,
        },
      }),
      db.player.create({
        data: {
          id: hostPlayerId,
          name: finalUsername,
          roomId,
          userId,
        },
        include: {
          user: { select: { id: true, username: true, rating: true, rankedRaces: true } },
        },
      }),
    ]);

    return NextResponse.json(
      {
        roomId,
        code: roomId,
        playerId: player.id,
        player,
        joinedExisting: false,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Quick match error:', error);
    return NextResponse.json({ error: 'Failed to find quick match' }, { status: 500 });
  }
}
