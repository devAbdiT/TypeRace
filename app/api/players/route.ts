import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { pusherServer } from '@/lib/pusher';
import { mirrorToSpectators } from '@/lib/spectator';
import { joinRoomSchema } from '@/lib/validation';
import { checkLimit, getClientIp } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

const MAX_PLAYERS_PER_ROOM = 8;

// POST /api/players - Join an existing room
export async function POST(req: NextRequest) {
  try {
    // 1. Rate Limit FIRST (20 per minute per IP) - blocks lobby join brute-force
    const ip = getClientIp(req);
    const limitResult = await checkLimit('joinRoom', ip);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult.retryAfterSec);
    }

    // 2. Validate Input Body (Zod schema) - checks username and room code format
    const parsed = await parseBody(req, joinRoomSchema);
    if (!parsed.success) {
      return parsed.response;
    }

    const { roomId, username } = parsed.data;
    const session = await getAuthSession();
    const userId = session?.user?.id ?? null;
    const finalUsername = session?.user?.username || username;

    // 3. Database operations
    const room = await db.room.findFirst({
      where: {
        OR: [
          { id: roomId },
          { id: roomId.toUpperCase() },
          { code: roomId.toUpperCase() },
        ],
      },
      include: { players: true },
    });

    if (!room) {
      return NextResponse.json(
        { error: 'Room not found', fields: { roomId: 'No room found with this code' } },
        { status: 404 }
      );
    }

    if (room.status !== 'WAITING') {
      return NextResponse.json(
        { error: 'Race already started', reason: 'RACE_IN_PROGRESS' },
        { status: 409 }
      );
    }

    if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
      return NextResponse.json(
        { error: 'Room is full', reason: 'ROOM_FULL' },
        { status: 409 }
      );
    }

    const usernameExists = room.players.some(
      (p) => p.name.trim().toLowerCase() === finalUsername.trim().toLowerCase()
    );

    if (usernameExists) {
      return NextResponse.json(
        {
          error: 'Username is already taken in this room',
          fields: { username: 'This username is already taken by another player' },
        },
        { status: 409 }
      );
    }

    const player = await db.player.create({
      data: {
        id: crypto.randomUUID(),
        name: finalUsername,
        roomId: room.id,
        userId,
      },
    });

    // Trigger Pusher event to notify other players and spectators
    try {
      await Promise.all([
        pusherServer.trigger(`presence-room-${room.id}`, 'player-joined', player),
        mirrorToSpectators(room.id, room.allowSpectators, 'player-joined', {
          id: player.id,
          username: player.name,
          progress: player.progress,
          wpm: player.wpm,
          finished: false,
          rank: null,
          connected: true,
        }),
      ]);
    } catch (e) {
      console.warn('Pusher trigger failed (missing config?):', e);
    }

    return NextResponse.json(
      {
        playerId: player.id,
        roomId: room.id,
        player,
        room,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error adding player:', error);
    return NextResponse.json({ error: 'Failed to join room' }, { status: 500 });
  }
}
