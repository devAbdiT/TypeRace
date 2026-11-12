import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import { COUNTDOWN_MS, MAX_HUMAN_WPM } from '@/lib/config';

const MAX_BACKSPACE_DROP_PCT = 10;

// POST /api/progress - Server-validated real-time typing progress
export async function POST(req: NextRequest) {
  try {
    let body: {
      playerId?: unknown;
      roomId?: unknown;
      progress?: unknown;
      wpm?: unknown;
      accuracy?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const progress = typeof body.progress === 'number' ? body.progress : NaN;
    const accuracy = typeof body.accuracy === 'number' && Number.isFinite(body.accuracy)
      ? Math.min(100, Math.max(0, body.accuracy))
      : 100;

    if (!playerId || !roomId || !Number.isFinite(progress)) {
      return NextResponse.json(
        { error: 'playerId, roomId, and valid numeric progress are required' },
        { status: 400 }
      );
    }

    if (progress < 0 || progress > 100) {
      return NextResponse.json(
        { error: 'Progress must be between 0 and 100' },
        { status: 400 }
      );
    }

    const [room, player] = await Promise.all([
      db.room.findUnique({ where: { id: roomId } }),
      db.player.findUnique({ where: { id: playerId } }),
    ]);

    if (!room || !player || player.roomId !== room.id) {
      return NextResponse.json(
        { error: 'Room or player not found' },
        { status: 404 }
      );
    }

    if (room.status !== 'IN_PROGRESS' || !room.startedAt) {
      return NextResponse.json(
        { error: 'Cannot update progress: race is not in progress' },
        { status: 400 }
      );
    }

    if (player.finishedAt !== null) {
      return NextResponse.json(
        { error: 'Player has already finished the race' },
        { status: 400 }
      );
    }

    // Allow minor backspacing, reject large backward jumps / teleporting
    if (progress < player.progress - MAX_BACKSPACE_DROP_PCT) {
      return NextResponse.json(
        { error: 'Invalid progress rollback' },
        { status: 400 }
      );
    }

    // Reject progress faster than MAX_HUMAN_WPM allows since typing started
    const typingStartMs = room.startedAt.getTime() + COUNTDOWN_MS;
    const elapsedSec = (Date.now() - typingStartMs) / 1000;
    const paragraphLen = Math.max(1, room.paragraph.length);
    const typedChars = (progress / 100) * paragraphLen;

    // Give a small 1s + 15-char buffer for network/countdown jitter right after GO!
    const effectiveSec = Math.max(elapsedSec, 0) + 1.0;
    const maxAllowedChars = ((MAX_HUMAN_WPM * 5) / 60) * effectiveSec + 15;

    if (typedChars > maxAllowedChars) {
      return NextResponse.json(
        { error: 'Progress exceeds maximum plausible typing speed' },
        { status: 422 }
      );
    }

    // Compute server-bounded live WPM instead of trusting raw client WPM
    const serverLiveWpm =
      elapsedSec > 0.5
        ? Math.min(
            MAX_HUMAN_WPM,
            Math.round((typedChars / 5) / (elapsedSec / 60))
          )
        : 0;

    const updatedPlayer = await db.player.update({
      where: { id: player.id },
      data: {
        progress,
        wpm: serverLiveWpm,
        accuracy,
        status: progress >= 100 ? 'FINISHED' : 'TYPING',
      },
    });

    try {
      await pusherServer.trigger(`room-${room.id}`, 'progress-update', {
        playerId: updatedPlayer.id,
        progress: updatedPlayer.progress,
        wpm: updatedPlayer.wpm,
        accuracy: updatedPlayer.accuracy,
        status: updatedPlayer.status,
        name: updatedPlayer.name,
      });
    } catch (e) {
      console.warn('Pusher trigger failed (check credentials):', e);
    }

    return NextResponse.json({ ok: true, player: updatedPlayer });
  } catch (error) {
    console.error('Error updating progress:', error);
    return NextResponse.json(
      { error: 'Failed to update progress' },
      { status: 500 }
    );
  }
}
