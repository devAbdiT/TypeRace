import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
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
        { error: 'Cannot join room: race has already started or finished' },
        { status: 409 }
      );
    }

    if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
      return NextResponse.json(
        { error: `Room is full (maximum ${MAX_PLAYERS_PER_ROOM} players)` },
        { status: 409 }
      );
    }

    const player = await db.player.create({
      data: {
        id: crypto.randomUUID(),
        name: username,
        roomId: room.id,
      },
    });

    // Trigger Pusher event to notify other players in the presence room
    try {
      await pusherServer.trigger(`presence-room-${room.id}`, 'player-joined', player);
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
