'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Player, Room } from '@/types';
import { Trophy, RotateCcw, Share2, Keyboard, ArrowLeft } from 'lucide-react';
import confetti from 'canvas-confetti';

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <span className="flex items-center gap-1 text-amber-400 font-bold">🥇 1st</span>;
  if (rank === 2) return <span className="flex items-center gap-1 text-slate-300 font-bold">🥈 2nd</span>;
  if (rank === 3) return <span className="flex items-center gap-1 text-amber-600 font-bold">🥉 3rd</span>;
  return <span className="font-mono text-slate-400">{rank}th</span>;
}

export default function ResultsPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  const router = useRouter();

  const [room, setRoom] = useState<Room | null>(null);
  // Read sessionStorage synchronously at first render — no effect needed
  const [currentPlayer] = useState<Player | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = sessionStorage.getItem('typeRacePlayer');
    return stored ? (JSON.parse(stored) as Player) : null;
  });
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function fetchResults() {
      try {
        const res = await fetch(`/api/rooms/${roomId}`);
        const data = await res.json();
        if (res.ok) setRoom(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchResults();
  }, [roomId]);

  // Fire confetti once results are loaded
  useEffect(() => {
    if (!room) return;
    confetti({ particleCount: 140, spread: 90, origin: { y: 0.45 } });
  }, [room]);

  // Sort by rank asc, then wpm desc for unranked players
  const sortedPlayers = room
    ? [...room.players].sort((a, b) => {
        const ra = a.rank ?? 999;
        const rb = b.rank ?? 999;
        if (ra !== rb) return ra - rb;
        return b.wpm - a.wpm;
      })
    : [];

  const handleCopyResult = () => {
    if (!currentPlayer) return;
    const text = `I typed ${currentPlayer.wpm} WPM on TypeRace! 🏎️ Beat me: ${window.location.origin}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handlePlayAgain = async () => {
    if (!currentPlayer) {
      router.push('/');
      return;
    }
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentPlayer.name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      sessionStorage.setItem('typeRacePlayer', JSON.stringify(data.player));
      router.push(`/room/${data.roomId}`);
    } catch (e) {
      console.error(e);
      router.push('/');
    }
  };

  if (loading || !room) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="font-mono text-cyan-400 text-lg animate-pulse flex items-center gap-3">
          <Keyboard className="w-6 h-6 animate-bounce" /> Loading results...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center p-4 md:p-8 relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-3xl space-y-8 z-10">
        {/* Back link */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white font-mono text-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Lobby
        </Link>

        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex p-4 rounded-full bg-amber-950/60 border border-amber-500/30 text-amber-400 mb-2 shadow-lg shadow-amber-500/10">
            <Trophy className="w-10 h-10" />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight font-mono bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent">
            Race Finished!
          </h1>
          <p className="text-slate-400 text-sm font-mono">
            Room <strong className="text-slate-200">{room.code}</strong> ·{' '}
            {sortedPlayers.length} player{sortedPlayers.length !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Results Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-md shadow-2xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 font-mono text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Rank</th>
                <th className="py-3 px-4">Player</th>
                <th className="py-3 px-4 text-right">WPM</th>
                <th className="py-3 px-4 text-right">Accuracy</th>
                <th className="py-3 px-4 text-right hidden sm:table-cell">Errors</th>
                <th className="py-3 px-4 text-right hidden md:table-cell">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-sm">
              {sortedPlayers.map((player, index) => {
                const isCurrent = player.id === currentPlayer?.id;
                const errors = player.errors ?? 0;
                const displayWpm = player.serverWpm ?? player.wpm;
                const displayAccuracy =
                  player.serverAccuracy !== null && player.serverAccuracy !== undefined
                    ? player.serverAccuracy.toFixed(1)
                    : room.paragraph.length > 0
                      ? (((room.paragraph.length - errors) / room.paragraph.length) * 100).toFixed(1)
                      : player.accuracy.toFixed(1);

                // Time taken: derived from finishedAt - room.startedAt if available
                let timeTaken = '—';
                if (player.finishedAt && room.startedAt) {
                  const ms =
                    new Date(player.finishedAt).getTime() -
                    new Date(room.startedAt).getTime();
                  timeTaken = (ms / 1000).toFixed(1) + 's';
                }

                const rank = player.rank ?? index + 1;

                return (
                  <tr
                    key={player.id}
                    className={`animate-fade-slide-in transition-colors ${
                      isCurrent
                        ? 'bg-cyan-950/30 border-l-2 border-l-cyan-500'
                        : index === 0
                          ? 'bg-amber-950/10 hover:bg-amber-950/20'
                          : 'hover:bg-slate-800/40'
                    }`}
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <td className="py-4 px-4">
                      <RankBadge rank={rank} />
                    </td>
                    <td className="py-4 px-4 font-semibold text-slate-100">
                      {player.name}
                      {isCurrent && (
                        <span className="ml-2 text-xs text-cyan-400 font-normal">(you)</span>
                      )}
                      {player.flagged && (
                        <span className="ml-2 px-1.5 py-0.5 text-[10px] rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          Flagged
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-right font-bold text-cyan-400">
                      {displayWpm}
                    </td>
                    <td className="py-4 px-4 text-right text-teal-300">{displayAccuracy}%</td>
                    <td className="py-4 px-4 text-right text-rose-400 hidden sm:table-cell">
                      {errors}
                    </td>
                    <td className="py-4 px-4 text-right text-slate-400 hidden md:table-cell">
                      {timeTaken}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <button
            onClick={handlePlayAgain}
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold font-mono hover:from-cyan-400 hover:to-blue-500 shadow-lg shadow-cyan-500/20 transition-all active:scale-[0.98]"
          >
            <RotateCcw className="w-4 h-4" /> Play Again
          </button>

          <button
            onClick={handleCopyResult}
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold font-mono hover:bg-slate-800 hover:border-slate-600 transition-all active:scale-[0.98]"
          >
            <Share2 className="w-4 h-4" />
            {copied ? 'Copied! 🎉' : 'Copy Result'}
          </button>

          <Link
            href="/leaderboard"
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold font-mono hover:bg-slate-800 hover:border-slate-600 transition-all"
          >
            <Trophy className="w-4 h-4 text-amber-400" /> Leaderboard
          </Link>
        </div>
      </div>
    </main>
  );
}
