import { db } from '@/lib/db';
import Link from 'next/link';
import { Trophy, ArrowLeft, Zap, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatModeLabel } from '@/lib/modes';

const MODE_TABS = [
  { id: 'all', label: 'All' },
  { id: 'classic', label: 'Classic' },
  { id: 'words-25', label: 'Words 25' },
  { id: 'words-50', label: 'Words 50' },
  { id: 'time-30', label: 'Time 30' },
  { id: 'time-60', label: 'Time 60' },
  { id: 'hard', label: 'Hard' },
  { id: 'amharic', label: 'Amharic' },
] as const;

// This is a Server Component — it runs on the server and queries Prisma directly.
// No API route needed: Next.js App Router lets async server components call
// await db.score.findMany() at request time, then stream the rendered HTML.
// Benefits vs. a client-side fetch to an API route:
//   • One fewer HTTP round-trip (no /api/leaderboard call from the browser)
//   • The DB query runs in the same Node.js process as your server — no network hop
//   • Data is never exposed to the browser until it's rendered HTML
//   • TypeScript types from Prisma flow end-to-end with no serialization layer

export const dynamic = 'force-dynamic'; // Always fetch fresh scores on each request

const PAGE_SIZE = 20;

function getRankEmoji(rank: number) {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return null;
}

function formatDate(date: Date) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; period?: string; mode?: string }>;
}) {
  const { page: pageParam, period: periodParam, mode: modeParam } = await searchParams;
  const page = Math.max(0, parseInt(pageParam ?? '0', 10));
  const period = periodParam ?? 'alltime';
  const mode = modeParam ?? 'classic';

  // ── Time filter ──────────────────────────────────────────────────────────────
  // Prisma's where clause with { gte } lets us filter by date ranges.
  // "gte" means "greater than or equal to" — a SQL WHERE createdAt >= ?
  const now = new Date();
  let createdAtFilter: { gte: Date } | undefined;

  if (period === 'today') {
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    createdAtFilter = { gte: startOfDay };
  } else if (period === 'week') {
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay()); // Sunday
    startOfWeek.setHours(0, 0, 0, 0);
    createdAtFilter = { gte: startOfWeek };
  }
  // 'alltime' → no filter

  // ── Prisma pagination ────────────────────────────────────────────────────────
  // skip: how many rows to jump over (like SQL OFFSET)
  // take: how many rows to return  (like SQL LIMIT)
  // page 0 → skip 0, page 1 → skip 20, page 2 → skip 40 …
  const whereClause = {
    flagged: false,
    ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
    ...(mode !== 'all' ? { mode } : {}),
  };

  const [scores, totalCount] = await Promise.all([
    db.score
      .findMany({
        where: whereClause,
        orderBy: [{ wpm: 'desc' }, { accuracy: 'desc' }],
        skip: page * PAGE_SIZE,
        take: PAGE_SIZE,
      })
      .catch(() => []),
    db.score
      .count({
        where: whereClause,
      })
      .catch(() => 0),
  ]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const hasPrev = page > 0;
  const hasNext = page < totalPages - 1;

  const periodLabel: Record<string, string> = {
    today: 'Today',
    week: 'This Week',
    alltime: 'All Time',
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center p-4 md:p-8">
      {/* Header */}
      <header className="w-full max-w-4xl flex justify-between items-center py-4 mb-8 border-b border-slate-800/80">
        <Link
          href="/"
          className="flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Lobby
        </Link>
        <div className="flex items-center gap-2 font-mono text-xl font-bold">
          <Trophy className="w-6 h-6 text-amber-400" />
          <span>Global Leaderboard</span>
        </div>
      </header>

      <div className="w-full max-w-4xl space-y-6">
        {/* Title + Period Filter */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight font-mono text-white">
              Top Typists
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Ranked by WPM · {periodLabel[period]} ·{' '}
              <span className="text-slate-300">{totalCount} scores</span>
            </p>
          </div>

          {/* Time period switcher — plain links so no JS required */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 font-mono text-sm">
            {(['today', 'week', 'alltime'] as const).map((p) => (
              <Link
                key={p}
                href={`/leaderboard?period=${p}&mode=${encodeURIComponent(mode)}&page=0`}
                className={`px-4 py-2 rounded-lg transition-all ${
                  period === p
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {periodLabel[p]}
              </Link>
            ))}
          </div>
        </div>

        {/* Mode Filter Tabs — keeps records cleanly separated by mode */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-900/90 border border-slate-800 font-mono text-xs">
          {MODE_TABS.map((tab) => (
            <Link
              key={tab.id}
              href={`/leaderboard?period=${encodeURIComponent(period)}&mode=${encodeURIComponent(tab.id)}&page=0`}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                mode === tab.id
                  ? 'bg-blue-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Table */}
        {scores.length === 0 ? (
          <div className="p-16 text-center rounded-2xl bg-slate-900/60 border border-slate-800 text-slate-400 space-y-3 font-mono">
            <Zap className="w-8 h-8 text-cyan-400 mx-auto opacity-80" />
            <p>No scores yet {period !== 'alltime' ? `for ${periodLabel[period].toLowerCase()}` : ''}.</p>
            <p className="text-xs text-slate-500">
              Finish a race to appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-md shadow-2xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 font-mono text-xs uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-5">Rank</th>
                  <th className="py-3 px-5">Player</th>
                  <th className="py-3 px-5 text-right">WPM</th>
                  <th className="py-3 px-5 text-right">Accuracy</th>
                  <th className="py-3 px-5 text-right hidden sm:table-cell">Errors</th>
                  <th className="py-3 px-5 text-right hidden md:table-cell">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-sm">
                {scores.map((score, index) => {
                  const globalRank = page * PAGE_SIZE + index + 1;
                  const emoji = getRankEmoji(globalRank);

                  return (
                    <tr
                      key={score.id}
                      className={`hover:bg-slate-800/40 transition-colors ${
                        globalRank === 1 ? 'bg-amber-950/10' : ''
                      }`}
                    >
                      <td className="py-4 px-5">
                        <span
                          className={`font-bold ${
                            globalRank === 1
                              ? 'text-amber-400'
                              : globalRank === 2
                                ? 'text-slate-300'
                                : globalRank === 3
                                  ? 'text-amber-600'
                                  : 'text-slate-500'
                          }`}
                        >
                          {emoji ? `${emoji} ` : ''}{globalRank}
                        </span>
                      </td>
                      <td className="py-4 px-5 font-semibold text-slate-100">
                        <div className="flex items-center gap-2">
                          <span>{score.username}</span>
                          {mode === 'all' && (
                            <span className="px-2 py-0.5 text-[10px] rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                              {formatModeLabel(score.mode)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right font-bold text-cyan-400">
                        {score.wpm} WPM
                      </td>
                      <td className="py-4 px-5 text-right text-teal-300">
                        {score.accuracy.toFixed(1)}%
                      </td>
                      <td className="py-4 px-5 text-right text-rose-400 hidden sm:table-cell">
                        {score.errors}
                      </td>
                      <td className="py-4 px-5 text-right text-slate-500 hidden md:table-cell">
                        {formatDate(score.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between font-mono text-sm">
            <span className="text-slate-400">
              Page {page + 1} of {totalPages}
            </span>
            <div className="flex gap-2">
              {hasPrev ? (
                <Link
                  href={`/leaderboard?period=${period}&page=${page - 1}`}
                  className="flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white transition-all"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </Link>
              ) : (
                <span className="flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900/40 border border-slate-800/40 text-slate-600 cursor-not-allowed">
                  <ChevronLeft className="w-4 h-4" /> Previous
                </span>
              )}

              {hasNext ? (
                <Link
                  href={`/leaderboard?period=${period}&page=${page + 1}`}
                  className="flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white transition-all"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </Link>
              ) : (
                <span className="flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900/40 border border-slate-800/40 text-slate-600 cursor-not-allowed">
                  Next <ChevronRight className="w-4 h-4" />
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
