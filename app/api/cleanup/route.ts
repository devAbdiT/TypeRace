import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { LOBBY_MAX_AGE_MS } from '@/lib/config';
import { finalizeRace } from '@/lib/raceLifecycle';

const TEN_MINUTES_MS = 10 * 60 * 1000;
const TWO_MINUTES_MS = 2 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// GET /api/cleanup — Daily automated maintenance cron
export async function GET(req: NextRequest) {
  try {
    // Verify CRON_SECRET to ensure only authorized callers (e.g. Vercel Cron) trigger cleanup
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.get('authorization');
      const customHeader = req.headers.get('x-cron-secret');
      const bearerExpected = `Bearer ${cronSecret}`;

      if (authHeader !== bearerExpected && customHeader !== cronSecret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const now = Date.now();
    const lobbyThreshold = new Date(now - LOBBY_MAX_AGE_MS);
    const inProgressThreshold = new Date(now - TEN_MINUTES_MS);
    const publicWaitingThreshold = new Date(now - TWO_MINUTES_MS);

    // 1. Force-finish rooms stuck IN_PROGRESS for more than 10 minutes
    const stuckRooms = await db.room.findMany({
      where: {
        status: 'IN_PROGRESS',
        startedAt: { lt: inProgressThreshold },
      },
      select: { id: true },
    });

    for (const stuck of stuckRooms) {
      try {
        await finalizeRace(stuck.id);
      } catch (e) {
        console.warn(`Failed to force-finalize stuck room ${stuck.id}:`, e);
      }
    }

    // 2. Delete expired public WAITING rooms (> 2 mins) and stale private/finished rooms (> 1 hour)
    const [publicDeleteResult, deleteResult] = await Promise.all([
      db.room.deleteMany({
        where: {
          isPublic: true,
          status: 'WAITING',
          createdAt: { lt: publicWaitingThreshold },
        },
      }),
      db.room.deleteMany({
        where: {
          createdAt: { lt: lobbyThreshold },
          status: { in: ['FINISHED', 'WAITING'] },
        },
      }),
    ]);

    // 3. Delete replays older than 30 days EXCEPT each user's personal best per paragraphHash
    const thirtyDaysAgo = new Date(now - THIRTY_DAYS_MS);
    const allUserReplays = await db.replay.findMany({
      where: { userId: { not: null } },
      include: { score: { select: { wpm: true } } },
    });

    const bestReplayIdByUserAndHash = new Map<string, { id: string; wpm: number }>();
    for (const r of allUserReplays) {
      const key = `${r.userId}:${r.paragraphHash}`;
      const existing = bestReplayIdByUserAndHash.get(key);
      if (!existing || r.score.wpm > existing.wpm) {
        bestReplayIdByUserAndHash.set(key, { id: r.id, wpm: r.score.wpm });
      }
    }
    const protectedIds = Array.from(bestReplayIdByUserAndHash.values()).map((v) => v.id);

    const replayDeleteResult = await db.replay.deleteMany({
      where: {
        createdAt: { lt: thirtyDaysAgo },
        ...(protectedIds.length > 0 ? { id: { notIn: protectedIds } } : {}),
      },
    });

    return NextResponse.json({
      forceFinishedCount: stuckRooms.length,
      deletedCount: deleteResult.count + publicDeleteResult.count,
      deletedReplaysCount: replayDeleteResult.count,
      cleanedBefore: lobbyThreshold.toISOString(),
    });
  } catch (error) {
    console.error('Cleanup error:', error);
    return NextResponse.json({ error: 'Cleanup failed' }, { status: 500 });
  }
}
