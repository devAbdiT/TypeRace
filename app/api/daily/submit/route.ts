import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { getDailyParagraph, getTodayKey, getYesterdayKey } from '@/lib/daily';
import { validateResult } from '@/lib/antiCheat';
import { COUNTDOWN_MS } from '@/lib/config';

const dailySubmitSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  errors: z.number().int().min(0).max(2000),
  wpm: z.number().int().min(0).max(300).optional(),
});

// POST /api/daily/submit — Server-validated official daily score submission & streak update
export async function POST(req: NextRequest) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Authentication required to submit an official daily score' },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = dailySubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid submission payload' },
        { status: 400 }
      );
    }

    const userId = session.user.id;
    const todayKey = getTodayKey();
    const yesterdayKey = getYesterdayKey(todayKey);
    const targetDate = parsed.data.date || todayKey;

    // Look up the server-recorded start timestamp.
    // Checking targetDate (and falling back to yesterday if user started at 23:59 UTC and finished after midnight)
    const attempt =
      (await db.dailyAttempt.findUnique({
        where: { userId_date: { userId, date: targetDate } },
      })) ||
      (await db.dailyAttempt.findUnique({
        where: { userId_date: { userId, date: yesterdayKey } },
      }));

    if (!attempt) {
      return NextResponse.json(
        { error: 'No active daily attempt found. Please start the challenge first.' },
        { status: 400 }
      );
    }

    const attemptDate = attempt.date;

    // Reject duplicate submission for the same date
    const existingScore = await db.dailyScore.findUnique({
      where: { userId_date: { userId, date: attemptDate } },
      select: { id: true },
    });

    if (existingScore) {
      return NextResponse.json(
        { error: 'You have already submitted a score for this daily challenge' },
        { status: 409 }
      );
    }

    const entry = getDailyParagraph(attemptDate);
    const finishedAt = new Date();

    // Daily solo run starts immediately on click (no 3.5s multiplayer countdown),
    // so offset raceStartedAt by COUNTDOWN_MS for accurate elapsed time validation.
    const validation = validateResult({
      paragraph: entry.text,
      raceStartedAt: attempt.startedAt.getTime() - COUNTDOWN_MS,
      finishedAt,
      clientWpm: parsed.data.wpm ?? 0,
      clientErrors: parsed.data.errors,
    });

    if (!validation.valid) {
      return NextResponse.json(
        { error: 'Result could not be verified', reason: validation.reason },
        { status: 422 }
      );
    }

    const txResult = await db.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { currentStreak: true, longestStreak: true, lastDailyDate: true },
      });

      if (!user) {
        throw new Error('User not found');
      }

      const createdScore = await tx.dailyScore.create({
        data: {
          userId,
          date: attemptDate,
          wpm: validation.wpm,
          accuracy: validation.accuracy,
          timeTaken: validation.timeTakenSec,
        },
      });

      let nextStreak = 1;
      const prevDate = user.lastDailyDate;
      if (prevDate === getYesterdayKey(attemptDate)) {
        nextStreak = user.currentStreak + 1;
      } else if (prevDate === attemptDate) {
        nextStreak = user.currentStreak;
      }

      const nextLongest = Math.max(user.longestStreak, nextStreak);

      await tx.user.update({
        where: { id: userId },
        data: {
          currentStreak: nextStreak,
          longestStreak: nextLongest,
          lastDailyDate: attemptDate,
        },
      });

      await tx.dailyAttempt.delete({
        where: { id: attempt.id },
      });

      return {
        score: createdScore,
        currentStreak: nextStreak,
        longestStreak: nextLongest,
      };
    });

    // Compute rank on this day's leaderboard
    const betterCount = await db.dailyScore.count({
      where: {
        date: attemptDate,
        OR: [
          { wpm: { gt: txResult.score.wpm } },
          { wpm: txResult.score.wpm, accuracy: { gt: txResult.score.accuracy } },
          {
            wpm: txResult.score.wpm,
            accuracy: txResult.score.accuracy,
            createdAt: { lt: txResult.score.createdAt },
          },
        ],
      },
    });

    return NextResponse.json(
      {
        ok: true,
        score: txResult.score,
        currentStreak: txResult.currentStreak,
        longestStreak: txResult.longestStreak,
        rank: betterCount + 1,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    // Handle concurrent two-tab submission hitting @@unique([userId, date])
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: string }).code === 'P2002'
    ) {
      return NextResponse.json(
        { error: 'You have already submitted a score for this daily challenge' },
        { status: 409 }
      );
    }

    console.error('Error submitting daily score:', error);
    return NextResponse.json(
      { error: 'Failed to submit daily score' },
      { status: 500 }
    );
  }
}
