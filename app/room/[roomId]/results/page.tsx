'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import ResultsTable from '@/components/ResultsTable';
import { Room } from '@/types';
import { Trophy, Home, RotateCcw, Keyboard } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function ResultsPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Trigger celebration confetti
    confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.5 },
    });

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
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 md:p-8 relative">
      <div className="w-full max-w-3xl space-y-8 z-10">
        <div className="text-center space-y-3">
          <div className="inline-flex p-4 rounded-full bg-amber-950/60 border border-amber-500/30 text-amber-400 mb-2 shadow-lg shadow-amber-500/10">
            <Trophy className="w-10 h-10" />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight font-mono bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent">
            Race Finished!
          </h1>
          <p className="text-slate-400 text-sm font-mono">
            Room Code: <strong className="text-slate-200">{room.code}</strong>
          </p>
        </div>

        <ResultsTable players={room.players} />

        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
          <Link
            href="/"
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold font-mono hover:from-cyan-400 hover:to-blue-500 shadow-lg shadow-cyan-500/20 transition-all"
          >
            <RotateCcw className="w-5 h-5" /> Play Again
          </Link>

          <Link
            href="/leaderboard"
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 font-bold font-mono hover:bg-slate-800 hover:border-slate-700 transition-all"
          >
            <Trophy className="w-5 h-5 text-amber-400" /> Global Leaderboard
          </Link>
        </div>
      </div>
    </main>
  );
}
