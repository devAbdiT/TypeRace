import Link from 'next/link';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { ensureCurrentSeason } from '@/lib/seasonService';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import SeasonCountdown from '@/components/SeasonCountdown';
import TierBadge from '@/components/TierBadge';
import { Trophy, History, ArrowRight } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function SeasonsPage() {
  const [session, activeSeason] = await Promise.all([
    getAuthSession(),
    ensureCurrentSeason(),
  ]);

  const [standings, pastSeasons] = await Promise.all([
    db.seasonStanding.findMany({
      where: { seasonId: activeSeason.id },
      include: {
        user: { select: { id: true, username: true } },
      },
      orderBy: [{ rating: 'desc' }, { bestWpm: 'desc' }, { updatedAt: 'asc' }],
      take: 100,
    }),
    db.season.findMany({
      where: { status: 'ended' },
      orderBy: { number: 'desc' },
      take: 12,
    }),
  ]);

  const userId = session?.user?.id;
  let myStandingRank: number | null = null;
  let myStandingRating: number | null = null;
  let myStandingRaces = 0;

  if (userId) {
    const inTopIdx = standings.findIndex((s) => s.userId === userId);
    if (inTopIdx !== -1) {
      myStandingRank = inTopIdx + 1;
      myStandingRating = standings[inTopIdx].rating;
      myStandingRaces = standings[inTopIdx].races;
    } else {
      const mine = await db.seasonStanding.findUnique({
        where: { seasonId_userId: { seasonId: activeSeason.id, userId } },
      });
      if (mine) {
        const higherCount = await db.seasonStanding.count({
          where: { seasonId: activeSeason.id, rating: { gt: mine.rating } },
        });
        myStandingRank = higherCount + 1;
        myStandingRating = mine.rating;
        myStandingRaces = mine.races;
      }
    }
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />

      <div className="w-full max-w-4xl z-10 space-y-6 pb-16">
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black font-mono text-white">
                Season {activeSeason.number}
              </h1>
              <p className="text-xs font-mono text-slate-400">
                7-day competitive Elo ladder · Top 10 earn seasonal badges
              </p>
            </div>
          </div>

          <SeasonCountdown endsAtIso={activeSeason.endsAt.toISOString()} />
        </div>

        {myStandingRank !== null && myStandingRating !== null && (
          <div className="rounded-xl bg-blue-950/30 border border-blue-500/40 px-4 py-3 font-mono text-xs flex items-center justify-between">
            <span className="text-blue-200">
              Your Season {activeSeason.number} Rank: <strong>#{myStandingRank}</strong>
            </span>
            <span className="text-white font-bold">
              {myStandingRating} Elo · {myStandingRaces} races
            </span>
          </div>
        )}

        {/* Current Season Top 100 */}
        <section className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] overflow-hidden shadow-xl">
          <div className="px-5 py-3.5 border-b border-[#2A2A2A] font-mono text-xs font-bold text-slate-300 uppercase tracking-wider">
            Current Standings (Top 100)
          </div>

          {standings.length === 0 ? (
            <p className="p-6 text-center font-mono text-xs text-slate-500">
              No ranked races played in Season {activeSeason.number} yet. Join Quick Match to claim #1!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead className="bg-[#141414] text-slate-400 border-b border-[#262626]">
                  <tr>
                    <th className="py-3 px-4">Rank</th>
                    <th className="py-3 px-4">Player</th>
                    <th className="py-3 px-4 text-right">Rating</th>
                    <th className="py-3 px-4 text-right">Best WPM</th>
                    <th className="py-3 px-4 text-right">Races (Wins)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242424]">
                  {standings.map((s, idx) => {
                    const rank = idx + 1;
                    const isMe = s.userId === userId;
                    return (
                      <tr key={s.id} className={isMe ? 'bg-blue-950/30' : 'hover:bg-[#141414]'}>
                        <td className="py-3 px-4 font-bold text-slate-300">
                          {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/profile/${encodeURIComponent(s.user.username || '')}`}
                              className="font-bold text-white hover:text-blue-400"
                            >
                              {s.user.username || 'Racer'}
                            </Link>
                            <TierBadge rating={s.rating} size="sm" />
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-blue-400">{s.rating}</td>
                        <td className="py-3 px-4 text-right text-emerald-400">{s.bestWpm}</td>
                        <td className="py-3 px-4 text-right text-slate-400">
                          {s.races} ({s.wins})
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Past Seasons Archive */}
        {pastSeasons.length > 0 && (
          <section className="rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-5 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <History className="w-4 h-4 text-purple-400" /> Past Seasons (Hall of Fame)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {pastSeasons.map((ps) => (
                <Link
                  key={ps.id}
                  href={`/seasons/${ps.number}`}
                  className="p-4 rounded-xl bg-[#121212] border border-[#262626] hover:border-blue-500/40 flex items-center justify-between font-mono text-xs transition-colors"
                >
                  <div>
                    <div className="font-bold text-white">Season {ps.number}</div>
                    <div className="text-[11px] text-slate-500">
                      Ended {ps.endsAt.toISOString().slice(0, 10)}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
