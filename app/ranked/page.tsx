import Link from 'next/link';
import { db } from '@/lib/db';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import TierBadge from '@/components/TierBadge';
import { Trophy, ArrowLeft, Shield } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function RankedLeaderboardPage() {
  const players = await db.user.findMany({
    where: {
      username: { not: null },
      rankedRaces: { gte: 10 },
    },
    orderBy: [{ rating: 'desc' }, { peakRating: 'desc' }, { rankedRaces: 'desc' }],
    take: 100,
    select: {
      id: true,
      username: true,
      image: true,
      rating: true,
      peakRating: true,
      rankedRaces: true,
    },
  });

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

        <div className="text-center space-y-3">
          <div className="inline-flex p-3.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-400">
            <Shield className="w-8 h-8" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-mono text-white">
            Ranked Leaderboard
          </h1>
          <p className="text-xs sm:text-sm font-mono text-slate-400">
            Top 100 players by Elo rating · Minimum 10 ranked races required to qualify
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A] shadow-2xl">
          {players.length === 0 ? (
            <div className="p-10 text-center space-y-3 font-mono">
              <Trophy className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-300 font-semibold">
                No players have reached 10 ranked races yet.
              </p>
              <p className="text-xs text-slate-500">
                Join Quick Match from the lobby while signed in to earn your Elo rating!
              </p>
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all"
              >
                Play Quick Match
              </Link>
            </div>
          ) : (
            <table className="w-full text-left border-collapse font-mono text-sm">
              <thead>
                <tr className="border-b border-[#2A2A2A] bg-[#141414] text-xs uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4">Tier</th>
                  <th className="py-3 px-4 text-right">Rating</th>
                  <th className="py-3 px-4 text-right hidden sm:table-cell">Peak</th>
                  <th className="py-3 px-4 text-right hidden md:table-cell">Races</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2A2A]">
                {players.map((u, idx) => (
                  <tr key={u.id} className="hover:bg-[#222222] transition-colors">
                    <td className="py-3.5 px-4 font-bold">
                      {idx === 0
                        ? '🥇 1st'
                        : idx === 1
                          ? '🥈 2nd'
                          : idx === 2
                            ? '🥉 3rd'
                            : `#${idx + 1}`}
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/profile/${encodeURIComponent(u.username!)}`}
                        className="font-semibold text-white hover:text-blue-400 transition-colors"
                      >
                        @{u.username}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4">
                      <TierBadge rating={u.rating} />
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-purple-400">
                      {u.rating}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-400 hidden sm:table-cell">
                      {u.peakRating}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-400 hidden md:table-cell">
                      {u.rankedRaces}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </main>
  );
}
