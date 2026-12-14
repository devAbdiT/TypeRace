import { notFound } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/db';
import {
  getSummary,
  getWpmHistory,
  getWeakKeys,
  getPersonalBestsByMode,
  getRecentRaces,
  getMergedKeyStats,
} from '@/lib/stats';
import { getTodayKey, getLastNDaysKeys } from '@/lib/daily';
import { getTier } from '@/lib/tiers';
import { getAuthSession } from '@/lib/auth';
import { applySeasonResetIfNeeded, ensureCurrentSeason } from '@/lib/seasonService';
import { BADGE_META, type SeasonBadgeCode } from '@/lib/season';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import WpmChart from '@/components/WpmChart';
import RatingChart from '@/components/RatingChart';
import DailyStreakCard from '@/components/DailyStreakCard';
import TierBadge from '@/components/TierBadge';
import KeyHeatmap from '@/components/KeyHeatmap';
import SeasonBanner from '@/components/SeasonBanner';
import {
  User,
  Calendar,
  Trophy,
  Zap,
  Gauge,
  ArrowLeft,
  Target,
  TrendingUp,
  TrendingDown,
  Minus,
  Keyboard,
  Clock,
  Award,
} from 'lucide-react';

function formatKeyLabel(key: string) {
  if (key === ' ') return 'SPACE';
  return key;
}

function formatRank(rank: number | null, playersCount: number) {
  if (playersCount <= 1) return 'Solo';
  if (rank === 1) return '🥇 1st';
  if (rank === 2) return '🥈 2nd';
  if (rank === 3) return '🥉 3rd';
  return rank ? `${rank}th` : 'DNF';
}

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const decodedUsername = decodeURIComponent(username).trim();

  const user = await db.user.findFirst({
    where: {
      username: {
        equals: decodedUsername,
        mode: 'insensitive',
      },
    },
    select: {
      id: true,
      username: true,
      image: true,
      createdAt: true,
      currentStreak: true,
      longestStreak: true,
      rating: true,
      peakRating: true,
      rankedRaces: true,
    },
  });

  if (!user || !user.username) {
    notFound();
  }

  const [session, activeSeason] = await Promise.all([
    getAuthSession(),
    ensureCurrentSeason(),
  ]);
  const resetInfo = await applySeasonResetIfNeeded(user.id, activeSeason);
  const currentRating = resetInfo?.afterRating ?? user.rating;
  const isOwnProfile = Boolean(session?.user?.id && session.user.id === user.id);

  const todayKey = getTodayKey();
  const last7Keys = getLastNDaysKeys(7, todayKey).map((d) => d.dateKey);

  const [
    summary,
    history,
    weakKeys,
    modeBests,
    recentRaces,
    recentDaily,
    ratingHistoryRows,
    mergedKeyStats,
    userBadges,
    seasonHistory,
  ] = await Promise.all([
    getSummary(user.id),
    getWpmHistory(user.id, 50),
    getWeakKeys(user.id),
    getPersonalBestsByMode(user.id),
    getRecentRaces(user.id, 10),
    db.dailyScore.findMany({
      where: { userId: user.id, date: { in: last7Keys } },
      select: { date: true },
    }),
    db.ratingChange.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: { id: true, before: true, after: true, delta: true, createdAt: true },
    }),
    getMergedKeyStats(user.id),
    db.badge.findMany({
      where: { userId: user.id },
      include: { season: { select: { number: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    db.seasonStanding.findMany({
      where: { userId: user.id },
      include: { season: { select: { number: true, status: true } } },
      orderBy: { season: { number: 'desc' } },
      take: 10,
    }),
  ]);

  const tierInfo = getTier(currentRating);
  const ratingHistory = ratingHistoryRows.map((row, idx) => ({
    id: row.id,
    label: `#${idx + 1}`,
    date: row.createdAt.toISOString(),
    before: row.before,
    after: row.after,
    delta: row.delta,
  }));

  const unlockedCharts = summary.totalRaces >= 3;

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />

      <div className="w-full max-w-4xl space-y-8 z-10 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Lobby
        </Link>

        {/* Profile Header Card */}
        <section className="p-6 md:p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {user.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.image}
                alt={user.username}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-2xl object-cover border-2 border-blue-500/40 shadow-lg"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-blue-600/20 border-2 border-blue-500/40 flex items-center justify-center text-blue-400">
                <User className="w-10 h-10" />
              </div>
            )}

            <div className="text-center sm:text-left space-y-1.5">
              <div className="flex items-center justify-center sm:justify-start gap-2.5 flex-wrap">
                <h1 className="text-3xl font-extrabold font-mono text-white">@{user.username}</h1>
                <TierBadge rating={user.rating} size="md" />
              </div>
              <p className="flex items-center justify-center sm:justify-start gap-2 font-mono text-xs text-slate-400">
                <Calendar className="w-3.5 h-3.5 text-blue-400" />
                Joined{' '}
                {new Date(user.createdAt).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>

          {/* Trend Banner */}
          {summary.trendDelta !== null && (
            <div
              className={`px-4 py-3 rounded-xl border font-mono text-xs flex items-center gap-2.5 max-w-xs ${
                summary.trendDelta > 0
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                  : summary.trendDelta < 0
                    ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {summary.trendDelta > 0 ? (
                <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : summary.trendDelta < 0 ? (
                <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Minus className="w-4 h-4 text-slate-400 shrink-0" />
              )}
              <span>
                {summary.trendDelta > 0
                  ? `Your average is up ${summary.trendDelta} WPM compared to your previous 10 races.`
                  : summary.trendDelta < 0
                    ? `Your average is down ${Math.abs(summary.trendDelta)} WPM compared to your previous 10 races.`
                    : 'Your average is steady compared to your previous 10 races.'}
              </span>
            </div>
          )}
        </section>

        {/* Ranked Elo Rating & Tier Progress Card */}
        <section className="p-5 sm:p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-xs uppercase tracking-wider text-slate-400">
                Competitive Rating
              </p>
              <div className="flex items-center gap-3">
                <span className="font-mono text-3xl font-black text-purple-400">
                  {user.rating}
                </span>
                <TierBadge rating={user.rating} size="md" />
              </div>
            </div>

            <div className="flex items-center gap-6 font-mono text-xs">
              <div>
                <p className="text-slate-500 uppercase">Peak Rating</p>
                <p className="text-lg font-bold text-white">{user.peakRating}</p>
              </div>
              <div>
                <p className="text-slate-500 uppercase">Ranked Races</p>
                <p className="text-lg font-bold text-white">{user.rankedRaces}</p>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-[11px] text-slate-400">
              <span>{tierInfo.name}</span>
              <span>
                {tierInfo.nextTierAt
                  ? `${tierInfo.nextTierAt - user.rating} pts to next tier`
                  : 'Highest Tier Reached'}
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#0F0F0F] rounded-full overflow-hidden border border-[#2A2A2A]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-purple-500 to-blue-400 transition-all duration-500"
                style={{ width: `${tierInfo.progressPercent}%` }}
              />
            </div>
          </div>

          {ratingHistory.length > 0 && (
            <div className="pt-2">
              <p className="font-mono text-xs uppercase tracking-wider text-slate-400 mb-2">
                Rating Over Time
              </p>
              <RatingChart data={ratingHistory} />
            </div>
          )}
        </section>

        {/* Daily Streak Card */}
        {isOwnProfile && resetInfo && (
          <SeasonBanner
            seasonNumber={resetInfo.seasonNumber}
            resetApplied={resetInfo.resetApplied}
            beforeRating={resetInfo.beforeRating}
            afterRating={resetInfo.afterRating}
          />
        )}

        {/* Badge Shelf & Season History */}
        {(userBadges.length > 0 || seasonHistory.length > 0) && (
          <section className="p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-5">
            {userBadges.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400">
                  Seasonal Badges
                </h2>
                <div className="flex flex-wrap gap-2">
                  {userBadges.map((b) => {
                    const meta = BADGE_META[b.code as SeasonBadgeCode] ?? {
                      label: b.code,
                      icon: '🏅',
                      colorClass: 'bg-slate-500/15 border-slate-500/40 text-slate-300',
                    };
                    return (
                      <Link
                        key={b.id}
                        href={`/seasons/${b.season.number}`}
                        className={`px-3 py-1.5 rounded-xl border font-mono text-xs font-semibold inline-flex items-center gap-1.5 ${meta.colorClass}`}
                      >
                        <span>{meta.icon}</span>
                        <span>
                          S{b.season.number} · {meta.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {seasonHistory.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400">
                  Season History
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="text-slate-500 border-b border-[#262626]">
                      <tr>
                        <th className="py-2 pr-4">Season</th>
                        <th className="py-2 px-3">Final Rank</th>
                        <th className="py-2 px-3 text-right">Peak Rating</th>
                        <th className="py-2 px-3 text-right">Best WPM</th>
                        <th className="py-2 pl-3 text-right">Races</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#242424]">
                      {seasonHistory.map((sh) => (
                        <tr key={sh.id}>
                          <td className="py-2 pr-4 font-bold text-white">
                            <Link href={`/seasons/${sh.season.number}`} className="hover:text-blue-400">
                              Season {sh.season.number} {sh.season.status === 'active' ? '(Live)' : ''}
                            </Link>
                          </td>
                          <td className="py-2 px-3 text-amber-300">
                            {sh.finalRank ? `#${sh.finalRank}` : 'In progress'}
                          </td>
                          <td className="py-2 px-3 text-right text-purple-300">{sh.peakRating}</td>
                          <td className="py-2 px-3 text-right text-emerald-400">{sh.bestWpm}</td>
                          <td className="py-2 pl-3 text-right text-slate-400">{sh.races}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        <DailyStreakCard
          currentStreak={user.currentStreak}
          longestStreak={user.longestStreak}
          completedDates={recentDaily.map((d) => d.date)}
          todayKey={todayKey}
        />

        {/* Summary Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Races
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono text-white">
              {summary.totalRaces}
            </p>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              Best WPM
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">
              {summary.bestWpm}
            </p>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <Gauge className="w-3.5 h-3.5 text-blue-400" />
              Avg (20)
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono text-blue-400">
              {summary.avgWpmLast20}
            </p>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <Target className="w-3.5 h-3.5 text-teal-400" />
              Accuracy
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono text-teal-400">
              {summary.avgAccuracy}%
            </p>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-1.5 col-span-2 sm:col-span-1">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <Award className="w-3.5 h-3.5 text-purple-400" />
              Win Rate
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono text-purple-400">
              {summary.winRate !== null ? `${summary.winRate}%` : '—'}
            </p>
          </div>
        </section>

        {/* WPM & Accuracy Chart Section */}
        <section className="p-5 sm:p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-sm uppercase tracking-wider text-slate-300 font-bold">
              Performance Over Last 50 Races
            </h2>
            {unlockedCharts && (
              <span className="font-mono text-xs text-slate-500">
                {history.length} race{history.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          {!unlockedCharts ? (
            <div className="py-12 px-4 rounded-xl bg-[#141414] border border-dashed border-[#2A2A2A] text-center space-y-3">
              <Keyboard className="w-8 h-8 text-blue-400 mx-auto opacity-80" />
              <p className="font-mono text-sm font-semibold text-slate-200">
                Play 3 races to unlock your charts.
              </p>
              <p className="font-mono text-xs text-slate-500">
                {summary.totalRaces} / 3 races completed
              </p>
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold transition-all"
              >
                Race Now
              </Link>
            </div>
          ) : (
            <WpmChart data={history} />
          )}
        </section>

        {/* Keys to Practice (Weakest & Slowest Keys) */}
        {unlockedCharts &&
          (weakKeys.lowestAccuracyKeys.length > 0 || weakKeys.slowestKeys.length > 0) && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Lowest Accuracy Keycaps */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-4">
                <h2 className="font-mono text-sm uppercase tracking-wider text-slate-300 font-bold flex items-center gap-2">
                  <Target className="w-4 h-4 text-rose-400" />
                  Keys to Practice (Lowest Accuracy)
                </h2>
                <div className="flex flex-wrap gap-3">
                  {weakKeys.lowestAccuracyKeys.map((item) => (
                    <div
                      key={item.key}
                      className="flex flex-col items-center justify-center min-w-[74px] px-3 py-3 rounded-xl bg-[#141414] border-2 border-[#2E2E2E] border-b-4 border-b-[#3A3A3A] shadow-md"
                    >
                      <span className="font-mono text-lg font-black text-white">
                        {formatKeyLabel(item.key)}
                      </span>
                      <span className="font-mono text-xs font-bold text-rose-400 mt-1">
                        {item.accuracy}%
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {item.misses} miss{item.misses !== 1 ? 'es' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Slowest Keycaps */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-4">
                <h2 className="font-mono text-sm uppercase tracking-wider text-slate-300 font-bold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  Slowest Keys (Avg Response)
                </h2>
                <div className="flex flex-wrap gap-3">
                  {weakKeys.slowestKeys.map((item) => (
                    <div
                      key={item.key}
                      className="flex flex-col items-center justify-center min-w-[74px] px-3 py-3 rounded-xl bg-[#141414] border-2 border-[#2E2E2E] border-b-4 border-b-[#3A3A3A] shadow-md"
                    >
                      <span className="font-mono text-lg font-black text-white">
                        {formatKeyLabel(item.key)}
                      </span>
                      <span className="font-mono text-xs font-bold text-amber-400 mt-1">
                        {item.avgMs} ms
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {item.hits} hits
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

        {/* Keyboard Accuracy Heatmap */}
        {unlockedCharts && Object.keys(mergedKeyStats).length > 0 && (
          <KeyHeatmap keyStats={mergedKeyStats} title="Keyboard Heatmap (Last 50 Races)" />
        )}

        {/* Personal Bests by Mode */}
        {modeBests.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-mono text-sm uppercase tracking-wider text-slate-400">
              Personal Bests by Mode
            </h2>
            <div className="overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A]">
              <table className="w-full text-left border-collapse font-mono text-sm">
                <thead>
                  <tr className="border-b border-[#2A2A2A] bg-[#141414] text-xs uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4 text-right">Best WPM</th>
                    <th className="py-3 px-4 text-right">Best Accuracy</th>
                    <th className="py-3 px-4 text-right">Races</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2A2A]">
                  {modeBests.map((m) => (
                    <tr key={m.mode} className="hover:bg-[#222222] transition-colors">
                      <td className="py-3.5 px-4 font-semibold capitalize text-white">
                        {m.mode}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                        {m.bestWpm} WPM
                      </td>
                      <td className="py-3.5 px-4 text-right text-teal-400">
                        {m.bestAccuracy}%
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-400">{m.races}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Last 10 Races Table */}
        <section className="space-y-3">
          <h2 className="font-mono text-sm uppercase tracking-wider text-slate-400">
            Last 10 Races
          </h2>

          {recentRaces.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] text-center space-y-3">
              <p className="font-mono text-sm text-slate-400">
                No completed races recorded yet.
              </p>
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold transition-all"
              >
                Start a Race
              </Link>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A]">
              <table className="w-full text-left border-collapse font-mono text-sm">
                <thead>
                  <tr className="border-b border-[#2A2A2A] bg-[#141414] text-xs uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">WPM</th>
                    <th className="py-3 px-4 text-right">Accuracy</th>
                    <th className="py-3 px-4 text-right">Rank</th>
                    <th className="py-3 px-4 text-right">Replay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2A2A]">
                  {recentRaces.map((score) => (
                    <tr key={score.id} className="hover:bg-[#222222] transition-colors">
                      <td className="py-3.5 px-4 text-slate-300 text-xs">
                        {new Date(score.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-blue-400">
                        {score.wpm} WPM
                      </td>
                      <td className="py-3.5 px-4 text-right text-emerald-400">
                        {score.accuracy.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-300">
                        {formatRank(score.rank, score.playersCount)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {score.replay ? (
                          <Link
                            href={`/replay/${score.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 text-xs font-bold transition-colors"
                          >
                            Watch
                          </Link>
                        ) : (
                          <span className="text-slate-600 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
