import { db } from '@/lib/db';
import Link from 'next/link';
import { Trophy, ArrowLeft, Zap, Medal, Award } from 'lucide-react';

export const revalidate = 0; // Dynamic server rendering

export default async function LeaderboardPage() {
  let topPlayers: Array<{ id: string; name: string; wpm: number; accuracy: number; joinedAt: Date }> = [];

  try {
    topPlayers = await db.player.findMany({
      where: {
        wpm: { gt: 0 },
      },
      orderBy: [
        { wpm: 'desc' },
        { accuracy: 'desc' },
      ],
      take: 20,
      select: {
        id: true,
        name: true,
        wpm: true,
        accuracy: true,
        joinedAt: true,
      },
    });
  } catch (e) {
    console.warn('Prisma database query fallback (DB connection missing or empty):', e);
  }

  const getRankBadge = (index: number) => {
    switch (index) {
      case 0:
        return (
          <div className="flex items-center gap-1 text-amber-400 font-bold">
            <Trophy className="w-5 h-5" /> 1st
          </div>
        );
      case 1:
        return (
          <div className="flex items-center gap-1 text-slate-300 font-bold">
            <Medal className="w-5 h-5" /> 2nd
          </div>
        );
      case 2:
        return (
          <div className="flex items-center gap-1 text-amber-600 font-bold">
            <Award className="w-5 h-5" /> 3rd
          </div>
        );
      default:
        return <span className="font-mono text-slate-400">{index + 1}th</span>;
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center p-4 md:p-8">
      {/* Header Navigation */}
      <header className="w-full max-w-4xl flex justify-between items-center py-4 mb-8 border-b border-slate-800/80">
        <Link href="/" className="flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Lobby
        </Link>
        <div className="flex items-center gap-2 font-mono text-xl font-bold">
          <Trophy className="w-6 h-6 text-amber-400" />
          <span>Global Leaderboard</span>
        </div>
      </header>

      <div className="w-full max-w-4xl space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight font-mono text-white">
            Top Typists
          </h1>
          <p className="text-slate-400 text-sm">
            Ranked by Words Per Minute (WPM) & Accuracy across all rooms.
          </p>
        </div>

        {topPlayers.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-slate-900/60 border border-slate-800 text-slate-400 space-y-3 font-mono">
            <Zap className="w-8 h-8 text-cyan-400 mx-auto opacity-80" />
            <p>No races completed yet or database URL not configured!</p>
            <p className="text-xs text-slate-500">Create a room and finish a race to appear here.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-md shadow-2xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 font-mono text-xs uppercase tracking-wider text-slate-400">
                  <th className="py-4 px-6">Rank</th>
                  <th className="py-4 px-6">Player</th>
                  <th className="py-4 px-6 text-right">WPM</th>
                  <th className="py-4 px-6 text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-sm">
                {topPlayers.map((player, index) => (
                  <tr
                    key={player.id}
                    className={`hover:bg-slate-800/40 transition-colors ${
                      index === 0 ? 'bg-amber-950/10' : ''
                    }`}
                  >
                    <td className="py-4 px-6">{getRankBadge(index)}</td>
                    <td className="py-4 px-6 font-semibold text-slate-100">{player.name}</td>
                    <td className="py-4 px-6 text-right font-bold text-cyan-400">{player.wpm} WPM</td>
                    <td className="py-4 px-6 text-right text-teal-300">
                      {Math.round(player.accuracy)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
