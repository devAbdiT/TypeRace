'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { getPusherClient } from '@/lib/pusher';
import { Swords, ArrowRight, X } from 'lucide-react';

interface MatchReadyPayload {
  tournamentId: string;
  matchId: string;
  roomCode: string;
  playerId: string;
  username: string;
}

export default function MatchReadyBar() {
  const { data: session } = useSession();
  const router = useRouter();
  const [matchReady, setMatchReady] = useState<MatchReadyPayload | null>(null);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    const pusher = getPusherClient();
    const channel = pusher.subscribe(`private-user-${userId}`);

    const handleMatchReady = (payload: MatchReadyPayload) => {
      setMatchReady(payload);
    };

    channel.bind('match-ready', handleMatchReady);

    return () => {
      channel.unbind('match-ready', handleMatchReady);
    };
  }, [session?.user?.id]);

  if (!matchReady) return null;

  const handleJoin = () => {
    try {
      const playerObj = {
        id: matchReady.playerId,
        name: matchReady.username,
        roomId: matchReady.roomCode,
        userId: session?.user?.id ?? null,
        progress: 0,
        wpm: 0,
        accuracy: 100,
        status: 'WAITING',
      };
      sessionStorage.setItem('typeRacePlayer', JSON.stringify(playerObj));
      localStorage.setItem(
        'typerace-session',
        JSON.stringify({
          roomId: matchReady.roomCode,
          playerId: matchReady.playerId,
          username: matchReady.username,
        })
      );
    } catch {
      // Ignore storage errors
    }
    const code = matchReady.roomCode;
    setMatchReady(null);
    router.push(`/room/${code}`);
  };

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-2xl bg-emerald-950/95 border border-emerald-400/50 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 font-mono text-xs">
      <div className="flex items-center gap-2.5 text-emerald-100">
        <Swords className="w-5 h-5 text-emerald-400 shrink-0 animate-pulse" />
        <span>
          <strong>Your match is ready!</strong>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleJoin}
          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          Join <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setMatchReady(null)}
          aria-label="Dismiss match notification"
          className="p-1 text-emerald-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
