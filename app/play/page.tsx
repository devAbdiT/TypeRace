'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import FloatingLetters from '@/components/FloatingLetters';
import { trackQuickMatchJoined } from '@/lib/analytics';
import { Loader2, ArrowLeft, AlertCircle, Search } from 'lucide-react';

function MatchmakingFinder() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState('');

  // Elapsed seconds counter
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Join matchmaking immediately on mount
  useEffect(() => {
    let cancelled = false;

    async function joinMatchmaking() {
      try {
        const usernameParam = searchParams.get('username')?.trim();
        const res = await fetch('/api/matchmaking/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(usernameParam ? { username: usernameParam } : {}),
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || 'Could not find a public race');
        }

        if (cancelled) return;

        trackQuickMatchJoined();
        sessionStorage.setItem('typeRacePlayer', JSON.stringify(data.player));
        localStorage.setItem(
          'typerace-session',
          JSON.stringify({
            roomId: data.roomId,
            playerId: data.player.id,
            username: data.player.name,
          })
        );

        router.replace(`/room/${data.roomId}`);
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Matchmaking failed');
        }
      }
    }

    joinMatchmaking();

    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <div className="w-full max-w-md z-10 p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl text-center space-y-6">
      {error ? (
        <>
          <div className="inline-flex p-4 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold font-mono text-white">Matchmaking Error</h1>
          <p className="text-sm font-mono text-rose-300">{error}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-sm font-bold transition-all"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Lobby
          </Link>
        </>
      ) : (
        <>
          <div className="inline-flex p-4 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-400">
            <Search className="w-8 h-8 animate-pulse" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold font-mono text-white flex items-center justify-center gap-2.5">
              <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
              Finding opponents...
            </h1>
            <p className="text-xs font-mono text-slate-400">
              Matching you into a public lobby with players of similar skill
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#141414] border border-[#2A2A2A] font-mono text-sm text-blue-400 font-bold">
            Elapsed: {elapsedSec}s
          </div>
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Cancel
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export default function PlayPage() {
  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Suspense
        fallback={
          <div className="font-mono text-blue-400 text-sm animate-pulse z-10">
            Finding opponents...
          </div>
        }
      >
        <MatchmakingFinder />
      </Suspense>
    </main>
  );
}
