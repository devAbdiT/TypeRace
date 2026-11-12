import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';

const MAX_PLAYERS_PER_ROOM = 8;

// POST /api/players - Join an existing room
export async function POST(req: NextRequest) {
  try {
    let body: { roomId?: unknown; username?: unknown; name?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }

    const rawUsername = typeof body.username === 'string' ? body.username : body.name;
    const username = typeof rawUsername === 'string' ? rawUsername.trim() : '';
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';

    if (!username || !roomId) {
      return NextResponse.json(
        { error: 'Username and roomId are required' },
        { status: 400 }
      );
    }

    if (username.length > 30) {
      return NextResponse.json(
        { error: 'Username must be 30 characters or less' },
        { status: 400 }
      );
    }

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
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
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
        name: username,
        roomId: room.id,
      },
    });

    // Trigger Pusher event to notify other players in the room
    try {
      await pusherServer.trigger(`room-${room.id}`, 'player-joined', player);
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
