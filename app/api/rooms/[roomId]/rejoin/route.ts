import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import { z } from 'zod';

const rejoinSchema = z.object({
  playerId: z.string().trim().min(1, 'Player ID is required'),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = rejoinSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { playerId } = parsed.data;

    // Find the room by id or code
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
        },
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    // Verify player belongs to this room
    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      return NextResponse.json(
        { error: 'Player does not belong to this room' },
        { status: 403 }
      );
    }

    // If room is already FINISHED, instruct client to redirect to results
    if (room.status === 'FINISHED') {
      return NextResponse.json({
        finished: true,
        redirectTo: `/room/${room.code}/results`,
      });
    }

    // Mark player as connected and update lastSeenAt
    const updatedPlayer = await db.player.update({
      where: { id: playerId },
      data: {
        connected: true,
        lastSeenAt: new Date(),
      },
    });

    // Notify other players in presence room that this player reconnected
    try {
      await pusherServer.trigger(`presence-room-${room.id}`, 'player-reconnected', {
        player: updatedPlayer,
      });
    } catch (e) {
      console.warn('Pusher player-reconnected event failed:', e);
    }

    // Fetch full updated player list
    const updatedPlayers = await db.player.findMany({
      where: { roomId: room.id },
      orderBy: { joinedAt: 'asc' },
    });

    return NextResponse.json({
      room: {
        ...room,
        players: updatedPlayers,
      },
      player: updatedPlayer,
      paragraph: room.paragraph,
      status: room.status,
      startedAt: room.startedAt,
    });
  } catch (error) {
    console.error('Error rejoining room:', error);
    return NextResponse.json({ error: 'Failed to rejoin room' }, { status: 500 });
  }
}

