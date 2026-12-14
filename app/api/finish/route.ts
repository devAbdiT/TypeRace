import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { db } from '@/lib/db';
import { pusherServer } from '@/lib/pusher';
import { log } from '@/lib/logger';
import { scoreResult } from '@/lib/scoring';
import { shouldFinalize, finalizeRace } from '@/lib/raceLifecycle';
import { hashParagraph } from '@/lib/replay';
import { finishSchema } from '@/lib/validation';
import { checkLimit } from '@/lib/rateLimit';
import { parseBody, rateLimitResponse } from '@/lib/apiHelpers';

// POST /api/finish - Server-verified race completion with rate limiting & Zod validation
export async function POST(req: NextRequest) {
  let logRoomId: string | undefined;
  let logPlayerId: string | undefined;

  try {
    // 1. Validate Input Body (Zod schema) - checks playerId format, roomId, and errors 0-2000
    const parsed = await parseBody(req, finishSchema);
    if (!parsed.success) {
      return parsed.response;
    }

    logRoomId = parsed.data.roomId;
    logPlayerId = parsed.data.playerId;

    const {
      playerId,
      roomId,
      errors: rawClientErrors,
      wpm: clientWpm = 0,
      correctChars,
      keyStats,
      replay,
    } = parsed.data;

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

    const validation = scoreResult(room.mode, {
      paragraph: room.paragraph,
      raceStartedAt: room.startedAt,
      finishedAt: serverFinishedAt,
      clientWpm,
      clientErrors: rawClientErrors,
      durationSec: room.durationSec,
      correctChars,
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
      const [finishedCount, playersCount] = await Promise.all([
        tx.player.count({
          where: { roomId: room.id, finishedAt: { not: null } },
        }),
        tx.player.count({
          where: { roomId: room.id },
        }),
      ]);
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

      let createdScoreId: string | null = null;
      // Custom and tournament rooms are unranked and never write to global leaderboards
      if (!room.isCustom && !room.tournamentMatchId && !validation.flagged && validation.wpm > 0) {
        const createdScore = await tx.score.create({
          data: {
            username: player.name,
            userId: player.userId ?? null,
            wpm: validation.wpm,
            accuracy: validation.accuracy,
            errors: clampedErrors,
            paragraphLength: room.paragraph.length,
            paragraph: room.paragraph,
            timeTaken: validation.timeTakenSec,
            mode: room.mode || 'classic',
            rank,
            playersCount,
            ...(keyStats ? { keyStats } : {}),
            flagged: false,
          },
        });
        createdScoreId = createdScore.id;

        if (replay && replay.length > 0) {
          await tx.replay.create({
            data: {
              scoreId: createdScore.id,
              userId: player.userId ?? null,
              paragraphHash: hashParagraph(room.paragraph),
              samples: replay,
            },
          });
        }
      }

      const updatedPlayer = await tx.player.findUnique({
        where: { id: player.id },
      });

      return {
        alreadyFinished: false as const,
        rank,
        player: updatedPlayer,
        scoreId: createdScoreId,
      };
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

    // Check if the race should be finalized (grace period, all finished, or timeout)
    try {
      const roomPlayers = await db.player.findMany({ where: { roomId: room.id } });
      if (shouldFinalize(room, roomPlayers)) {
        await finalizeRace(room.id);
      }
    } catch (e) {
      console.warn('Race finalization check in finish route failed:', e);
    }

    return NextResponse.json({
      ok: true,
      rank: txResult.rank,
      scoreId: txResult.scoreId,
      flagged: validation.flagged,
      reason: validation.reason,
      player: txResult.player,
    });
  } catch (error) {
    Sentry.captureException(error, {
      tags: { route: 'finish' },
      extra: { roomId: logRoomId, playerId: logPlayerId },
    });
    log.error('finish', 'Error finishing race', {
      roomId: logRoomId,
      playerId: logPlayerId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return NextResponse.json(
      { error: 'Failed to record completion' },
      { status: 500 }
    );
  }
}
