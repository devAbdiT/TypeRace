import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';

// POST /api/players - Join a room
export async function POST(req: NextRequest) {
  try {
    const { name, roomId } = await req.json();

    if (!name || !roomId) {
      return NextResponse.json({ error: 'Name and Room ID are required' }, { status: 400 });
    }

    const room = await db.room.findFirst({
      where: {
        OR: [{ id: roomId }, { code: roomId.toUpperCase() }],
      },
      include: { players: true },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const player = await db.player.create({
      data: {
        name,
        roomId: room.id,
      },
    });

    // Trigger Pusher event to notify players in room
    try {
      await pusherServer.trigger(`room-${room.id}`, 'player-joined', player);
    } catch (e) {
      console.warn('Pusher trigger failed (missing config?):', e);
    }

    return NextResponse.json({ player, room }, { status: 201 });
  } catch (error) {
    console.error('Error adding player:', error);
    return NextResponse.json({ error: 'Failed to join room' }, { status: 500 });
  }
}
