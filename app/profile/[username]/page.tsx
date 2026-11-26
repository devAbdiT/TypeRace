import { notFound } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/db';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import { User, Calendar, Trophy, Zap, Gauge, ArrowLeft } from 'lucide-react';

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
    include: {
      scores: {
        where: { flagged: false },
        orderBy: { createdAt: 'desc' },
        take: 50,
      },
    },
  });

  if (!user || !user.username) {
    notFound();
  }

  const racesPlayed = user.scores.length;
  const bestWpm = racesPlayed > 0 ? Math.max(...user.scores.map((s) => s.wpm)) : 0;
  const avgWpm =
    racesPlayed > 0
      ? Math.round(user.scores.reduce((sum, s) => sum + s.wpm, 0) / racesPlayed)
      : 0;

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
        <section className="p-6 md:p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl flex flex-col sm:flex-row items-center gap-6">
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
            <h1 className="text-3xl font-extrabold font-mono text-white">@{user.username}</h1>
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
        </section>

        {/* Stats Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400">
              <Trophy className="w-4 h-4 text-amber-400" />
              Races Played
            </div>
            <p className="text-3xl font-black font-mono text-white">{racesPlayed}</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400">
              <Zap className="w-4 h-4 text-emerald-400" />
              Best WPM
            </div>
            <p className="text-3xl font-black font-mono text-emerald-400">{bestWpm}</p>
          </div>

          <div className="p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400">
              <Gauge className="w-4 h-4 text-blue-400" />
              Average WPM
            </div>
            <p className="text-3xl font-black font-mono text-blue-400">{avgWpm}</p>
          </div>
        </section>

        {/* Recent Races */}
        <section className="space-y-4">
          <h2 className="font-mono text-sm uppercase tracking-wider text-slate-400">
            Recent Races
          </h2>

          {racesPlayed === 0 ? (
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
                    <th className="py-3 px-4">WPM</th>
                    <th className="py-3 px-4">Accuracy</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Errors</th>
                    <th className="py-3 px-4 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2A2A]">
                  {user.scores.map((score) => (
                    <tr key={score.id} className="hover:bg-[#222222] transition-colors">
                      <td className="py-3.5 px-4 font-bold text-blue-400">{score.wpm} WPM</td>
                      <td className="py-3.5 px-4 text-emerald-400">{score.accuracy.toFixed(1)}%</td>
                      <td className="py-3.5 px-4 text-rose-400 hidden sm:table-cell">
                        {score.errors}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-400 text-xs">
                        {new Date(score.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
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
