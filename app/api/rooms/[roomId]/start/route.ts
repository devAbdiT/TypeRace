import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import { mirrorToSpectators } from '@/lib/spectator';
import { z } from 'zod';
import { checkLimit, getClientIp } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

const startRoomSchema = z.object({
  hostId: z.string().trim().min(1, 'hostId is required'),
});

// POST /api/rooms/[roomId]/start - Host starts the race
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    // 1. Rate Limit FIRST
    const ip = getClientIp(req);
    const limitResult = await checkLimit('joinRoom', ip);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult.retryAfterSec);
    }

    const { roomId } = await params;
    const normalizedId = roomId.trim();

    // 2. Validate Body
    const parsed = await parseBody(req, startRoomSchema);
    if (!parsed.success) {
      return parsed.response;
    }

    const { hostId } = parsed.data;

    // 3. Database operation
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

    // Must have at least 2 connected players to start a multiplayer race
    const connectedPlayersCount = await db.player.count({
      where: { roomId: room.id, connected: true },
    });

    if (connectedPlayersCount < 2) {
      return NextResponse.json(
        { error: 'At least 2 connected players are required to start the race' },
        { status: 400 }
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
      const startPayload = {
        roomId: updatedRoom.id,
        status: updatedRoom.status,
        startedAt: updatedRoom.startedAt,
      };
      await Promise.all([
        pusherServer.trigger(`presence-room-${updatedRoom.id}`, 'race-started', startPayload),
        mirrorToSpectators(updatedRoom.id, updatedRoom.allowSpectators, 'race-started', startPayload),
      ]);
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
