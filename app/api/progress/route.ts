import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { db } from '@/lib/db';
import { triggerPusherEvent } from '@/lib/pusher';
import { mirrorToSpectators } from '@/lib/spectator';
import { log } from '@/lib/logger';
import { COUNTDOWN_MS, MAX_HUMAN_WPM } from '@/lib/config';
import { shouldFinalize, finalizeRace } from '@/lib/raceLifecycle';
import { progressSchema } from '@/lib/validation';
import { checkLimit } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

const MAX_BACKSPACE_DROP_PCT = 10;

// POST /api/progress - Server-validated real-time typing progress
export async function POST(req: NextRequest) {
  let logRoomId: string | undefined;
  let logPlayerId: string | undefined;

  try {
    // 1. Validate Input Body (Zod schema) - checks progress 0-100, wpm 0-300, valid UUID
    const parsed = await parseBody(req, progressSchema);
    if (!parsed.success) {
      return parsed.response;
    }
    logRoomId = parsed.data.roomId;
    logPlayerId = parsed.data.playerId;

    const { playerId, roomId, progress, wpm } = parsed.data;

    // 2. Rate Limit (10 per second per playerId) - blocks progress flooding before DB
    const limitResult = await checkLimit('progress', playerId);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult.retryAfterSec);
    }

    // 3. Database operations & referee checks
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
        : Math.min(wpm, MAX_HUMAN_WPM);

    const updatedPlayer = await db.player.update({
      where: { id: player.id },
      data: {
        progress,
        wpm: serverLiveWpm,
        status: progress >= 100 ? 'FINISHED' : 'TYPING',
      },
    });

    try {
      await triggerPusherEvent(`presence-room-${room.id}`, 'progress-update', {
        playerId: updatedPlayer.id,
        progress: updatedPlayer.progress,
        wpm: updatedPlayer.wpm,
        accuracy: updatedPlayer.accuracy,
        status: updatedPlayer.status,
        name: updatedPlayer.name,
      });
    } catch (e) {
      log.warn('progress', 'Pusher trigger failed (check credentials)', {
        roomId,
        error: e instanceof Error ? e.message : 'Unknown error',
      });
    }

    // Lazy check: if race deadline or grace period has passed, finalize race immediately
    try {
      const roomPlayers = await db.player.findMany({
        where: { roomId: room.id },
        orderBy: { joinedAt: 'asc' },
      });

      // Mirror a throttled 500ms snapshot to spectators using an atomic DB gate.
      // Because Postgres serializes row-level UPDATEs, only ONE serverless instance
      // gets count === 1 per 500ms window and broadcasts `race-snapshot`.
      if (room.allowSpectators) {
        const mirrorNow = new Date();
        const mirrorCutoff = new Date(mirrorNow.getTime() - 500);
        const mirrorGate = await db.room.updateMany({
          where: {
            id: room.id,
            OR: [{ lastMirrorAt: null }, { lastMirrorAt: { lt: mirrorCutoff } }],
          },
          data: { lastMirrorAt: mirrorNow },
        });
        if (mirrorGate.count === 1) {
          const elapsedMs = room.startedAt
            ? Math.max(0, mirrorNow.getTime() - new Date(room.startedAt).getTime())
            : 0;
          await mirrorToSpectators(room.id, true, 'race-snapshot', {
            elapsedMs,
            players: roomPlayers.map((p) => ({
              id: p.id,
              username: p.name,
              progress: p.progress,
              wpm: p.wpm,
              finished: p.finishedAt !== null || p.status === 'FINISHED',
              rank: p.rank,
              connected: p.connected,
            })),
          });
        }
      }

      if (shouldFinalize(room, roomPlayers)) {
        await finalizeRace(room.id);
      }
    } catch (e) {
      console.warn('Lazy race finalization in progress route failed:', e);
    }

    return NextResponse.json({ ok: true, player: updatedPlayer });
  } catch (error) {
    Sentry.captureException(error, {
      tags: { route: 'progress' },
      extra: { roomId: logRoomId, playerId: logPlayerId },
    });
    log.error('progress', 'Error updating progress', {
      roomId: logRoomId,
      playerId: logPlayerId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return NextResponse.json(
      { error: 'Failed to update progress' },
      { status: 500 }
    );
  }
}
