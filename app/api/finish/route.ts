import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import { validateResult } from '@/lib/antiCheat';
import { finishSchema } from '@/lib/validation';
import { checkLimit } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

// POST /api/finish - Server-verified race completion with rate limiting & Zod validation
export async function POST(req: NextRequest) {
  try {
    // 1. Validate Input Body (Zod schema) - checks playerId format, roomId, and errors 0-2000
    const parsed = await parseBody(req, finishSchema);
    if (!parsed.success) {
      return parsed.response;
    }

    const { playerId, roomId, errors: rawClientErrors, wpm: clientWpm = 0 } = parsed.data;

    // 2. Rate Limit (5 per minute per playerId) - blocks repeated finish score injection
    const limitResult = await checkLimit('finish', playerId);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult.retryAfterSec);
    }

    // 3. Database operations & server referee validation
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

    // Idempotent fast path: if already finished, return existing result without creating duplicate scores
    if (player.finishedAt !== null) {
      return NextResponse.json({
        ok: true,
        alreadyFinished: true,
        rank: player.rank,
        player,
      });
    }

    if (room.status !== 'IN_PROGRESS' || !room.startedAt) {
      return NextResponse.json(
        { error: 'Race is not currently in progress' },
        { status: 400 }
      );
    }

    // Always use the server's clock for finishedAt — never trust client timestamps
    const serverFinishedAt = new Date();

    const validation = validateResult({
      paragraph: room.paragraph,
      raceStartedAt: room.startedAt,
      finishedAt: serverFinishedAt,
      clientWpm,
      clientErrors: rawClientErrors,
    });

    if (!validation.valid) {
      return NextResponse.json(
        {
          error: 'Result could not be verified',
          reason: validation.reason,
        },
        { status: 422 }
      );
    }

    const clampedErrors = Math.min(
      Math.max(0, Math.round(rawClientErrors)),
      room.paragraph.length
    );

    // Atomic transaction with conditional update prevents race conditions if two finish requests arrive simultaneously
    const txResult = await db.$transaction(async (tx) => {
      const finishedCount = await tx.player.count({
        where: { roomId: room.id, finishedAt: { not: null } },
      });
      const rank = finishedCount + 1;

      const updated = await tx.player.updateMany({
        where: { id: player.id, finishedAt: null },
        data: {
          progress: 100,
          wpm: validation.wpm,
          accuracy: validation.accuracy,
          serverWpm: validation.wpm,
          serverAccuracy: validation.accuracy,
          errors: clampedErrors,
          flagged: validation.flagged,
          status: 'FINISHED',
          finishedAt: serverFinishedAt,
          rank,
        },
      });

      if (updated.count === 0) {
        const existingPlayer = await tx.player.findUnique({
          where: { id: player.id },
        });
        return { alreadyFinished: true as const, rank: existingPlayer?.rank ?? rank, player: existingPlayer };
      }

      if (!validation.flagged && validation.wpm > 0) {
        await tx.score.create({
          data: {
            username: player.name,
            wpm: validation.wpm,
            accuracy: validation.accuracy,
            errors: clampedErrors,
            paragraphLength: room.paragraph.length,
            timeTaken: validation.timeTakenSec,
            flagged: false,
          },
        });
      }

      const updatedPlayer = await tx.player.findUnique({
        where: { id: player.id },
      });

      return { alreadyFinished: false as const, rank, player: updatedPlayer };
    });

    if (txResult.alreadyFinished) {
      return NextResponse.json({
        ok: true,
        alreadyFinished: true,
        rank: txResult.rank,
        player: txResult.player,
      });
    }

    try {
      await pusherServer.trigger(`presence-room-${room.id}`, 'player-finished', {
        playerId: player.id,
        name: player.name,
        wpm: validation.wpm,
        accuracy: validation.accuracy,
        errors: clampedErrors,
        rank: txResult.rank,
        flagged: validation.flagged,
        finishedAt: serverFinishedAt.toISOString(),
      });
    } catch (e) {
      console.warn('Pusher player-finished trigger failed:', e);
    }

    // Check if all connected players in the room have finished
    // Disconnected players do not block room completion
    const unfinishedCount = await db.player.count({
      where: { roomId: room.id, finishedAt: null, connected: true },
    });

    if (unfinishedCount === 0) {
      await db.room.update({
        where: { id: room.id },
        data: { status: 'FINISHED', finishedAt: new Date() },
      });

      const finalRankings = await db.player.findMany({
        where: { roomId: room.id },
        orderBy: [{ rank: 'asc' }, { finishedAt: 'asc' }],
        select: {
          id: true,
          name: true,
          wpm: true,
          serverWpm: true,
          accuracy: true,
          serverAccuracy: true,
          errors: true,
          rank: true,
          flagged: true,
          finishedAt: true,
        },
      });

      const raceEndPayload = { roomId: room.id, rankings: finalRankings };
      try {
        await Promise.all([
          pusherServer.trigger(`presence-room-${room.id}`, 'race-finished', raceEndPayload),
          pusherServer.trigger(`presence-room-${room.id}`, 'game-over', raceEndPayload),
        ]);
      } catch (e) {
        console.warn('Pusher race-finished trigger failed:', e);
      }
    }

    return NextResponse.json({
      ok: true,
      rank: txResult.rank,
      flagged: validation.flagged,
      reason: validation.reason,
      player: txResult.player,
    });
  } catch (error) {
    console.error('Error finishing race:', error);
    return NextResponse.json(
      { error: 'Failed to record completion' },
      { status: 500 }
    );
  }
}
