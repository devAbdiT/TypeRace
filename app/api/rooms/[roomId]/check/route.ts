import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { shouldFinalize, finalizeRace, checkAndTransferHost } from '@/lib/raceLifecycle';

// POST /api/rooms/[roomId]/check - Client triggered deadline/grace-period check
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const normalizedId = roomId.trim();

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

    // 1. Host transfer check
    if (room.status !== 'FINISHED') {
      await checkAndTransferHost(room, room.players);
    }

    // 2. Finalize race if criteria are met
    let finalized = false;
    let rankings = null;

    if (room.status === 'IN_PROGRESS') {
      if (shouldFinalize(room, room.players)) {
        const result = await finalizeRace(room.id);
        finalized = result.finalized;
        rankings = result.rankings;
      }
    } else if (room.status === 'FINISHED') {
      finalized = true;
    }

    return NextResponse.json({
      roomId: room.id,
      code: room.code,
      status: finalized ? 'FINISHED' : room.status,
      finalized,
      rankings,
      startedAt: room.startedAt,
    });
  } catch (error) {
    console.error('Error checking room status:', error);
    return NextResponse.json({ error: 'Check failed' }, { status: 500 });
  }
}
