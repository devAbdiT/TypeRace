import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { BADGE_META, type SeasonBadgeCode } from '@/lib/season';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import TierBadge from '@/components/TierBadge';
import { ArrowLeft, Trophy } from 'lucide-react';

export default async function PastSeasonPage({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  const seasonNum = Number(number);
  if (!Number.isInteger(seasonNum) || seasonNum < 1) {
    notFound();
  }

  const season = await db.season.findUnique({
    where: { number: seasonNum },
  });

  if (!season) {
    notFound();
  }

  const [standings, badges] = await Promise.all([
    db.seasonStanding.findMany({
      where: { seasonId: season.id },
      include: {
        user: { select: { id: true, username: true } },
      },
      orderBy: [{ finalRank: 'asc' }, { rating: 'desc' }, { bestWpm: 'desc' }],
      take: 100,
    }),
    db.badge.findMany({
      where: { seasonId: season.id },
      select: { userId: true, code: true },
    }),
  ]);

  const badgeByUser = new Map<string, SeasonBadgeCode[]>();
  for (const b of badges) {
    const arr = badgeByUser.get(b.userId) ?? [];
    arr.push(b.code as SeasonBadgeCode);
    badgeByUser.set(b.userId, arr);
  }

  const podium = standings.slice(0, 3);

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />

      <div className="w-full max-w-4xl z-10 space-y-6 pb-16">
        <Link
          href="/seasons"
          className="inline-flex items-center gap-2 font-mono text-xs text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Current Season
        </Link>

        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 space-y-1">
          <div className="flex items-center gap-2 font-mono text-xs text-amber-400 uppercase tracking-wider">
            <Trophy className="w-4 h-4" /> Hall of Fame
          </div>
          <h1 className="text-2xl font-black font-mono text-white">Season {season.number}</h1>
          <p className="text-xs font-mono text-slate-400">
            {season.startsAt.toISOString().slice(0, 10)} → {season.endsAt.toISOString().slice(0, 10)} (UTC)
          </p>
        </div>

        {/* Podium */}
        {podium.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {podium.map((p, idx) => (
              <div
                key={p.id}
                className="p-5 rounded-2xl bg-[#1A1A1A] border border-amber-500/30 text-center space-y-2 font-mono"
              >
                <div className="text-3xl">{idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</div>
                <Link
                  href={`/profile/${encodeURIComponent(p.user.username || '')}`}
                  className="block text-base font-black text-white hover:text-blue-400"
                >
                  {p.user.username || 'Racer'}
                </Link>
                <div className="text-sm font-bold text-blue-400">{p.rating} Elo</div>
                <div className="text-xs text-slate-400">
                  Best {p.bestWpm} WPM · {p.wins} wins
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Final Standings */}
        <section className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-[#141414] text-slate-400 border-b border-[#262626]">
                <tr>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4">Badges</th>
                  <th className="py-3 px-4 text-right">Rating</th>
                  <th className="py-3 px-4 text-right">Peak</th>
                  <th className="py-3 px-4 text-right">Best WPM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242424]">
                {standings.map((s, idx) => {
                  const rank = s.finalRank ?? idx + 1;
                  const userBadges = badgeByUser.get(s.userId) ?? [];
                  return (
                    <tr key={s.id} className="hover:bg-[#141414]">
                      <td className="py-3 px-4 font-bold text-slate-300">#{rank}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{s.user.username || 'Racer'}</span>
                          <TierBadge rating={s.rating} size="sm" />
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {userBadges.map((code) => {
                            const meta = BADGE_META[code];
                            return (
                              <span
                                key={code}
                                className={`px-2 py-0.5 rounded-full border text-[10px] ${meta.colorClass}`}
                              >
                                {meta.icon} {meta.label}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-blue-400">{s.rating}</td>
                      <td className="py-3 px-4 text-right text-purple-300">{s.peakRating}</td>
                      <td className="py-3 px-4 text-right text-emerald-400">{s.bestWpm}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
