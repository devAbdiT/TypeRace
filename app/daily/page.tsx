import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import {
  getTodayKey,
  getYesterdayKey,
  getDailyParagraph,
  getLastNDaysKeys,
} from '@/lib/daily';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import DailyChallengeClient from '@/components/DailyChallengeClient';

export const dynamic = 'force-dynamic';

export default async function DailyPage() {
  const session = await getAuthSession();
  const userId = session?.user?.id ?? null;

  const todayKey = getTodayKey();
  const yesterdayKey = getYesterdayKey(todayKey);
  const dailyEntry = getDailyParagraph(todayKey);
  const last7Keys = getLastNDaysKeys(7, todayKey).map((d) => d.dateKey);

  // Fetch initial leaderboard (top 50 for today)
  const top50 = await db.dailyScore.findMany({
    where: { date: todayKey },
    orderBy: [{ wpm: 'desc' }, { accuracy: 'desc' }, { createdAt: 'asc' }],
    take: 50,
    include: {
      user: { select: { id: true, username: true, image: true } },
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

  let initialUserScore = null;
  let currentUserEntry = null;
  let initialStreak = {
    currentStreak: 0,
    longestStreak: 0,
    completedDates: [] as string[],
  };

  if (userId) {
    const [userRecord, recentDailyScores, todayScore] = await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: { currentStreak: true, longestStreak: true },
      }),
      db.dailyScore.findMany({
        where: { userId, date: { in: last7Keys } },
        select: { date: true },
      }),
      db.dailyScore.findUnique({
        where: { userId_date: { userId, date: todayKey } },
        include: { user: { select: { id: true, username: true, image: true } } },
      }),
    ]);

    initialStreak = {
      currentStreak: userRecord?.currentStreak ?? 0,
      longestStreak: userRecord?.longestStreak ?? 0,
      completedDates: recentDailyScores.map((d) => d.date),
    };

    if (todayScore) {
      const inTop = entries.find((e) => e.userId === userId);
      let rank = inTop?.rank ?? null;

      if (!rank) {
        const betterCount = await db.dailyScore.count({
          where: {
            date: todayKey,
            OR: [
              { wpm: { gt: todayScore.wpm } },
              { wpm: todayScore.wpm, accuracy: { gt: todayScore.accuracy } },
              {
                wpm: todayScore.wpm,
                accuracy: todayScore.accuracy,
                createdAt: { lt: todayScore.createdAt },
              },
            ],
          },
        });
        rank = betterCount + 1;
      }

      initialUserScore = {
        wpm: todayScore.wpm,
        accuracy: todayScore.accuracy,
        timeTaken: todayScore.timeTaken,
        rank,
      };

      currentUserEntry = inTop ?? {
        id: todayScore.id,
        rank,
        userId: todayScore.userId,
        username: todayScore.user.username || 'Racer',
        image: todayScore.user.image,
        wpm: todayScore.wpm,
        accuracy: todayScore.accuracy,
        timeTaken: todayScore.timeTaken,
        createdAt: todayScore.createdAt.toISOString(),
      };
    }
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />

      <DailyChallengeClient
        todayKey={todayKey}
        yesterdayKey={yesterdayKey}
        paragraph={dailyEntry.text}
        difficulty={dailyEntry.difficulty}
        isAuthenticated={Boolean(userId)}
        currentUserId={userId}
        initialUserScore={initialUserScore}
        initialStreak={initialStreak}
        initialTodayLeaderboard={{ entries, currentUserEntry }}
      />
    </main>
  );
}
