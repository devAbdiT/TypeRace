import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/rooms/[roomId] - Fetch room state and all players
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const normalizedId = roomId.trim();

    if (!normalizedId) {
      return NextResponse.json({ error: 'Room ID is required' }, { status: 400 });
    }

    const room = await db.room.findFirst({
      where: {
        OR: [
          { id: normalizedId },
          { id: normalizedId.toUpperCase() },
          { code: normalizedId.toUpperCase() },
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

    return NextResponse.json(room);
  } catch (error) {
    console.error('Error fetching room:', error);
    return NextResponse.json({ error: 'Failed to fetch room' }, { status: 500 });
  }
}
