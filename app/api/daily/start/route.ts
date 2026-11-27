import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { getTodayKey } from '@/lib/daily';

// POST /api/daily/start — Records the server-side start timestamp for an official daily attempt
export async function POST() {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Please sign in to record an official daily score' },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const todayKey = getTodayKey();

    // Block if user already completed today's official challenge
    const existingScore = await db.dailyScore.findUnique({
      where: {
        userId_date: {
          userId,
          date: todayKey,
        },
      },
      select: { id: true },
    });

    if (existingScore) {
      return NextResponse.json(
        { error: 'You have already completed today\'s daily challenge' },
        { status: 409 }
      );
    }

    const now = new Date();
    const attempt = await db.dailyAttempt.upsert({
      where: {
        userId_date: {
          userId,
          date: todayKey,
        },
      },
      update: {
        startedAt: now,
      },
      create: {
        userId,
        date: todayKey,
        startedAt: now,
      },
    });

    return NextResponse.json({
      attemptId: attempt.id,
      date: attempt.date,
      startedAt: attempt.startedAt.toISOString(),
    });
  } catch (error) {
    console.error('Error starting daily challenge:', error);
    return NextResponse.json(
      { error: 'Failed to start daily challenge' },
      { status: 500 }
    );
  }
}
