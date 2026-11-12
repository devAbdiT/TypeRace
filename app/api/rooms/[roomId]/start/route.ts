import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';

// POST /api/rooms/[roomId]/start - Host starts the race
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const normalizedId = roomId.trim();

    let body: { hostId?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }

    const hostId = typeof body.hostId === 'string' ? body.hostId.trim() : '';
    if (!hostId) {
      return NextResponse.json({ error: 'hostId is required' }, { status: 400 });
    }

    const room = await db.room.findFirst({
      where: {
        OR: [
          { id: normalizedId },
          { id: normalizedId.toUpperCase() },
          { code: normalizedId.toUpperCase() },
        ],
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (!room.hostId || room.hostId !== hostId) {
      return NextResponse.json(
        { error: 'Only the room host can start the race' },
        { status: 403 }
      );
    }

    if (room.status !== 'WAITING') {
      return NextResponse.json(
        { error: 'Race has already started or finished' },
        { status: 409 }
      );
    }

    const updatedRoom = await db.room.update({
      where: { id: room.id },
      data: {
        status: 'IN_PROGRESS',
        startedAt: new Date(),
      },
    });

    try {
      await pusherServer.trigger(`room-${updatedRoom.id}`, 'race-started', {
        roomId: updatedRoom.id,
        status: updatedRoom.status,
        startedAt: updatedRoom.startedAt,
      });
    } catch (e) {
      console.warn('Pusher trigger failed (missing config?):', e);
    }

    return NextResponse.json({
      success: true,
      roomId: updatedRoom.id,
      status: updatedRoom.status,
      startedAt: updatedRoom.startedAt,
    });
  } catch (error) {
    console.error('Error starting race:', error);
    return NextResponse.json({ error: 'Failed to start race' }, { status: 500 });
  }
}

