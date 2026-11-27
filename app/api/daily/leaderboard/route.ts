import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { getTodayKey } from '@/lib/daily';

// GET /api/daily/leaderboard?date=YYYY-MM-DD
export async function GET(req: NextRequest) {
  try {
    const rawDate = req.nextUrl.searchParams.get('date') || getTodayKey();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      return NextResponse.json({ error: 'Invalid date format (expected YYYY-MM-DD)' }, { status: 400 });
    }

    const session = await getAuthSession();
    const currentUserId = session?.user?.id ?? null;

    const top50 = await db.dailyScore.findMany({
      where: { date: rawDate },
      orderBy: [{ wpm: 'desc' }, { accuracy: 'desc' }, { createdAt: 'asc' }],
      take: 50,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            image: true,
          },
        },
      },
    });

    const entries = top50.map((row, idx) => ({
      id: row.id,
      rank: idx + 1,
      userId: row.userId,
      username: row.user.username || 'Racer',
      image: row.user.image,
      wpm: row.wpm,
      accuracy: row.accuracy,
      timeTaken: row.timeTaken,
      createdAt: row.createdAt.toISOString(),
    }));

    let currentUserEntry: (typeof entries)[number] | null = null;

    if (currentUserId) {
      const foundInTop = entries.find((e) => e.userId === currentUserId);
      if (foundInTop) {
        currentUserEntry = foundInTop;
      } else {
        const userScore = await db.dailyScore.findUnique({
          where: { userId_date: { userId: currentUserId, date: rawDate } },
          include: {
            user: {
              select: { id: true, username: true, image: true },
            },
          },
        });

        if (userScore) {
          const betterCount = await db.dailyScore.count({
            where: {
              date: rawDate,
              OR: [
                { wpm: { gt: userScore.wpm } },
                { wpm: userScore.wpm, accuracy: { gt: userScore.accuracy } },
                {
                  wpm: userScore.wpm,
                  accuracy: userScore.accuracy,
                  createdAt: { lt: userScore.createdAt },
                },
              ],
            },
          });

          currentUserEntry = {
            id: userScore.id,
            rank: betterCount + 1,
            userId: userScore.userId,
            username: userScore.user.username || 'Racer',
            image: userScore.user.image,
            wpm: userScore.wpm,
            accuracy: userScore.accuracy,
            timeTaken: userScore.timeTaken,
            createdAt: userScore.createdAt.toISOString(),
          };
        }
      }
    }

    return NextResponse.json({
      date: rawDate,
      entries,
      currentUserEntry,
    });
  } catch (error) {
    console.error('Error fetching daily leaderboard:', error);
    return NextResponse.json(
      { error: 'Failed to load daily leaderboard' },
      { status: 500 }
    );
  }
}
