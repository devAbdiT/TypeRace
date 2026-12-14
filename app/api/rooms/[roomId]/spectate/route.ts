import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { checkLimit, getClientIp } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

const toggleSpectatorsSchema = z.object({
  hostId: z.string().min(1),
  allowSpectators: z.boolean(),
});

// GET /api/rooms/[roomId]/spectate - Read-only race snapshot for spectators
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const ip = getClientIp(req);
  const limitResult = await checkLimit('spectate', ip);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult.retryAfterSec);
  }

  try {
    const { roomId } = await params;
    const normalized = roomId.trim();

    const room = await db.room.findFirst({
      where: {
        OR: [{ id: normalized }, { id: normalized.toUpperCase() }, { code: normalized.toUpperCase() }],
      },
      include: {
        players: {
          orderBy: [{ rank: 'asc' }, { joinedAt: 'asc' }],
        },
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'This race has ended' }, { status: 404 });
    }

    if (!room.allowSpectators) {
      return NextResponse.json(
        { error: 'Spectators are disabled for this room' },
        { status: 403 }
      );
    }

    const now = Date.now();
    const elapsedMs = room.startedAt
      ? Math.max(0, now - new Date(room.startedAt).getTime())
      : 0;

    return NextResponse.json({
      roomId: room.id,
      code: room.code,
      status: room.status,
      mode: room.mode,
      durationSec: room.durationSec,
      paragraph: room.paragraph,
      startedAt: room.startedAt ? room.startedAt.toISOString() : null,
      elapsedMs,
      allowSpectators: room.allowSpectators,
      players: room.players.map((p) => ({
        id: p.id,
        username: p.name,
        progress: p.progress,
        wpm: p.wpm,
        finished: p.finishedAt !== null || p.status === 'FINISHED',
        rank: p.rank,
        connected: p.connected,
      })),
    });
  } catch (error) {
    console.error('GET /api/rooms/[roomId]/spectate error:', error);
    return NextResponse.json({ error: 'Failed to load spectator snapshot' }, { status: 500 });
  }
}

// PATCH /api/rooms/[roomId]/spectate - Host toggles allowSpectators
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const parsed = await parseBody(req, toggleSpectatorsSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const { roomId } = await params;
    const normalized = roomId.trim();
    const room = await db.room.findFirst({
      where: {
        OR: [{ id: normalized }, { id: normalized.toUpperCase() }, { code: normalized.toUpperCase() }],
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    if (!room.hostId || room.hostId !== parsed.data.hostId) {
      return NextResponse.json({ error: 'Only the host can change spectator settings' }, { status: 403 });
    }

    const updated = await db.room.update({
      where: { id: room.id },
      data: { allowSpectators: parsed.data.allowSpectators },
      select: { allowSpectators: true },
    });

    return NextResponse.json({ ok: true, allowSpectators: updated.allowSpectators });
  } catch (error) {
    console.error('PATCH /api/rooms/[roomId]/spectate error:', error);
    return NextResponse.json({ error: 'Failed to update spectator setting' }, { status: 500 });
  }
}
