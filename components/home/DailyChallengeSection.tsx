import Link from 'next/link';
import { db } from '@/lib/db';
import { getDailyParagraph, getTodayKey } from '@/lib/daily';
import { Flame, Play, Trophy } from 'lucide-react';
import SeasonCountdown from '@/components/SeasonCountdown';

export default async function DailyChallengeSection({
  userStreak = 0,
}: {
  userStreak?: number;
}) {
  const todayKey = getTodayKey();
  const daily = getDailyParagraph(todayKey);
  const nextMidnight = new Date(`${todayKey}T00:00:00.000Z`);
  nextMidnight.setUTCDate(nextMidnight.getUTCDate() + 1);
  const nextChallengeIso = nextMidnight.toISOString();

  let top3: Array<{
    id: string;
    wpm: number;
    accuracy: number;
    user: { username: string | null };
  }> = [];

  try {
    top3 = await db.dailyScore.findMany({
      where: { date: todayKey },
      include: { user: { select: { username: true } } },
      orderBy: [{ wpm: 'desc' }, { accuracy: 'desc' }, { createdAt: 'asc' }],
      take: 3,
    });
  } catch {
    top3 = [];
  }

  return (
    <section aria-labelledby="daily-heading" className="py-10">
      <div className="rounded-2xl bg-[#11151e] border border-[#252e40] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
            <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" /> Daily Challenge · {todayKey}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#181e2b] border border-[#252e40] text-slate-300 uppercase">
              {daily.difficulty}
            </span>
            <SeasonCountdown endsAtIso={nextChallengeIso} />
          </div>

          <h2 id="daily-heading" className="font-heading text-2xl sm:text-3xl font-bold text-white">
            One paragraph a day. Same for everyone.
          </h2>

          <p className="text-sm text-slate-400">
            {userStreak > 0
              ? `You are on a ${userStreak}-day streak — keep it alive today!`
              : 'Complete today’s UTC challenge to start your daily streak.'}
          </p>

          <Link
            href="/daily"
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4 fill-current" /> Play Today&apos;s Daily
          </Link>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#090b10] border border-[#252e40] p-4 space-y-3">
          <div className="flex items-center justify-between font-mono text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-200">
              <Trophy className="w-3.5 h-3.5 text-amber-400" /> Today&apos;s Top 3
            </span>
            <Link href="/daily" className="hover:text-white">
              Full board →
            </Link>
          </div>

          {top3.length === 0 ? (
            <p className="text-xs font-mono text-slate-500 py-4 text-center">
              No scores yet today — claim #1!
            </p>
          ) : (
            <div className="space-y-2 font-mono text-xs">
              {top3.map((row, idx) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#11151e] border border-[#252e40]"
                >
                  <span className="text-white font-semibold">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}{' '}
                    {row.user.username || 'Racer'}
                  </span>
                  <span className="text-emerald-400 font-bold">
                    {row.wpm} WPM · {row.accuracy.toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
