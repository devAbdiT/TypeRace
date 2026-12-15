import Link from 'next/link';
import { db } from '@/lib/db';
import { ensureCurrentSeason } from '@/lib/seasonService';
import TierBadge from '@/components/TierBadge';
import SeasonCountdown from '@/components/SeasonCountdown';
import { Shield } from 'lucide-react';

export default async function LeaderboardPreviewSection() {
  let seasonNumber = 1;
  let endsAtIso = '';
  let top5: Array<{
    id: string;
    rating: number;
    bestWpm: number;
    races: number;
    user: { username: string | null };
  }> = [];

  try {
    const season = await ensureCurrentSeason();
    seasonNumber = season.number;
    endsAtIso = season.endsAt.toISOString();
    top5 = await db.seasonStanding.findMany({
      where: { seasonId: season.id },
      include: { user: { select: { username: true } } },
      orderBy: [{ rating: 'desc' }, { bestWpm: 'desc' }, { updatedAt: 'asc' }],
      take: 5,
    });
  } catch {
    top5 = [];
  }

  return (
    <section aria-labelledby="leaderboard-preview-heading" className="py-10 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-purple-400" />
          <h2 id="leaderboard-preview-heading" className="font-heading text-2xl font-bold text-white">
            Season {seasonNumber} Top 5
          </h2>
          {endsAtIso && <SeasonCountdown endsAtIso={endsAtIso} />}
        </div>
        <Link
          href="/seasons"
          className="text-sm font-mono text-slate-400 hover:text-white transition-colors"
        >
          View all →
        </Link>
      </div>

      <div className="rounded-2xl bg-[#11151e] border border-[#252e40] overflow-hidden">
        {top5.length === 0 ? (
          <p className="p-6 text-center text-xs font-mono text-slate-500">
            No ranked standings in Season {seasonNumber} yet — play Quick Match to take #1!
          </p>
        ) : (
          <div className="divide-y divide-[#252e40] font-mono text-xs sm:text-sm">
            {top5.map((row, idx) => (
              <div
                key={row.id}
                className="flex items-center justify-between px-5 py-3.5 hover:bg-white/[0.02]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 font-bold text-slate-400">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                  </span>
                  <Link
                    href={`/profile/${encodeURIComponent(row.user.username || '')}`}
                    className="font-bold text-white hover:text-blue-400 truncate"
                  >
                    {row.user.username || 'Racer'}
                  </Link>
                  <TierBadge rating={row.rating} size="sm" />
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-purple-300 font-bold">{row.rating} Elo</span>
                  <span className="text-slate-400 hidden sm:inline">{row.bestWpm} WPM best</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
