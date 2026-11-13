'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getPusherClient } from '@/lib/pusher';
import { Room, Player } from '@/types';
import TypingBox from '@/components/TypingBox';
import ProgressBars from '@/components/ProgressBars';
import Countdown from '@/components/Countdown';
import PlayerCard from '@/components/PlayerCard';
import MuteButton, { useMutedPreference } from '@/components/MuteButton';
import FloatingLetters from '@/components/FloatingLetters';
import { Keyboard, Copy, Check, Users, ArrowLeft, Play } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  const router = useRouter();

  const [room, setRoom] = useState<Room | null>(null);
  // Initialize directly from sessionStorage at first render (synchronous read,
  // no effect needed — sessionStorage is available on the client immediately).
  const [currentPlayer] = useState<Player | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = sessionStorage.getItem('typeRacePlayer');
    return stored ? (JSON.parse(stored) as Player) : null;
  });
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [verificationError, setVerificationError] = useState('');
  const [muted] = useMutedPreference();

  // 1. Guard redirect + fetch room details
  useEffect(() => {
    if (!currentPlayer) {
      router.push('/');
      return;
    }

    async function fetchRoom() {
      try {
        const res = await fetch(`/api/rooms/${roomId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load room');
        setRoom(data);
      } catch (err: unknown) {
        console.error(err);
        setError(err instanceof Error ? err.message : 'Could not fetch room');
      }
    }

    fetchRoom();
  }, [roomId, router, currentPlayer]);

  // 2. Pusher Real-time Subscriptions
  useEffect(() => {
    if (!room?.id) return;

    const pusher = getPusherClient();
    const channelName = `room-${room.id}`;
    const channel = pusher.subscribe(channelName);

    // Player Joined Event
    channel.bind('player-joined', (newPlayer: Player) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const exists = prev.players.some((p) => p.id === newPlayer.id);
        if (exists) return prev;
        return { ...prev, players: [...prev.players, newPlayer] };
      });
    });

    // Progress Update Event
    channel.bind('progress-update', (payload: { playerId: string; progress: number; wpm: number; accuracy: number }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === payload.playerId
              ? { ...p, progress: payload.progress, wpm: payload.wpm, accuracy: payload.accuracy }
              : p
          ),
        };
      });
    });

    // Player Finished Event
    channel.bind('player-finished', (payload: { playerId: string; wpm: number; accuracy: number; finishedAt: string }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === payload.playerId
              ? { ...p, progress: 100, wpm: payload.wpm, accuracy: payload.accuracy, status: 'FINISHED' }
              : p
          ),
        };
      });
    });

    // Race Started Event -> Start Countdown on all clients
    channel.bind('race-started', (payload: { startedAt?: string }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: 'COUNTDOWN',
          startedAt: payload.startedAt ?? new Date().toISOString(),
        };
      });
    });

    // Game Over / Race Finished Event -> Redirect to results
    const handleRaceOver = () => {
      router.push(`/room/${roomId}/results`);
    };
    channel.bind('game-over', handleRaceOver);
    channel.bind('race-finished', handleRaceOver);

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
    };
  }, [room?.id, roomId, router]);

  const handleTypingProgress = useCallback(
    (progress: number, liveWpm: number) => {
      if (!room || !currentPlayer || room.status !== 'IN_PROGRESS') return;

      fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: currentPlayer.id,
          roomId: room.id,
          progress,
          wpm: liveWpm,
          accuracy: 100,
        }),
      }).catch(console.error);
    },
    [room, currentPlayer]
  );

  const handleStartGame = async () => {
    if (!room || !currentPlayer) return;
    setVerificationError('');

    try {
      const res = await fetch(`/api/rooms/${room.id}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId: currentPlayer.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerificationError(data.error || 'Failed to start race');
        return;
      }

      setRoom((prev) =>
        prev
          ? {
              ...prev,
              status: 'COUNTDOWN',
              startedAt: data.startedAt ?? new Date().toISOString(),
            }
          : null
      );
    } catch (e) {
      console.error(e);
      setVerificationError('Failed to start race');
    }
  };

  const handleCountdownComplete = useCallback(() => {
    setRoom((prev) => (prev ? { ...prev, status: 'IN_PROGRESS' } : null));
  }, []);

  const handleFinishRace = useCallback(
    async (finalWpm: number, errors: number) => {
      if (!room || !currentPlayer) return;
      setVerificationError('');

      try {
        const res = await fetch('/api/finish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: currentPlayer.id,
            roomId: room.id,
            wpm: finalWpm,
            errors,
          }),
        });
        const data = await res.json();

        if (res.status === 422) {
          setVerificationError('Result could not be verified');
          return;
        }

        if (res.status === 429) {
          setVerificationError(data.error || 'Slow down! Try again in a few seconds.');
          return;
        }

        if (!res.ok) {
          setVerificationError(data.error || 'Failed to record result');
          return;
        }

        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });

        // Navigate to results
        setTimeout(() => {
          router.push(`/room/${roomId}/results`);
        }, 1500);
      } catch (e) {
        console.error(e);
        setVerificationError('Failed to record result');
      }
    },
    [room, currentPlayer, roomId, router]
  );

  const copyRoomCode = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (error) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <h2 className="text-2xl font-bold text-rose-400">Room Error</h2>
          <p className="text-slate-400">{error}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-800 text-slate-100 font-mono text-sm hover:bg-slate-700"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Lobby
          </Link>
        </div>
      </main>
    );
  }

  if (!room || !currentPlayer) {
    return (
      <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex items-center justify-center">
        <div className="font-mono text-blue-400 text-lg animate-pulse flex items-center gap-3">
          <Keyboard className="w-6 h-6 animate-bounce" /> Loading room...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 md:p-8 relative overflow-hidden">
      <FloatingLetters />

      {/* Navigation & Header */}
      <header className="w-full max-w-6xl flex justify-between items-center py-4 mb-6 border-b border-[#2A2A2A] z-10">
        <Link href="/" className="flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> Lobby
        </Link>

        {/* Room Code Badge & Mute Button */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] font-mono">
            <span className="text-xs text-slate-400 uppercase hidden sm:inline">Room:</span>
            <span className="text-sm sm:text-lg font-bold text-blue-400 tracking-wider">{room.code}</span>
          </div>
          <button
            onClick={copyRoomCode}
            className="p-2.5 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-slate-600 text-slate-300 hover:text-blue-400 transition-all duration-200"
            title="Copy Room Code"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
          <MuteButton />
        </div>
      </header>

      <div className="w-full max-w-6xl space-y-8 z-10">
        {verificationError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-950/60 border border-red-500/50 text-red-200 font-mono text-sm text-center"
          >
            {verificationError}
          </div>
        )}

        {/* Waiting Lobby View */}
        {room.status === 'WAITING' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="p-6 md:p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl space-y-6 text-center">
              <div className="inline-flex p-4 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 mb-2">
                <Users className="w-8 h-8" />
              </div>
              <h2 className="text-2xl md:text-3xl font-extrabold font-mono text-white">Waiting for Players</h2>
              <p className="text-slate-400 text-sm max-w-md mx-auto">
                Share room code <strong className="text-blue-400 font-mono">{room.code}</strong> with your friends to join the race.
              </p>

              <div className="flex justify-center pt-2">
                <button
                  onClick={handleStartGame}
                  className="flex items-center gap-2 px-8 py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold font-mono text-lg shadow-lg shadow-blue-500/20 active:scale-[0.98] transition-all"
                >
                  <Play className="w-5 h-5 fill-white" /> Start Race
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-mono text-sm uppercase tracking-wider text-slate-400 flex items-center gap-2">
                Connected Players ({room.players.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {room.players.map((p) => (
                  <PlayerCard key={p.id} player={p} />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Countdown Phase */}
        {room.status === 'COUNTDOWN' && (
          <Countdown muted={muted} onComplete={handleCountdownComplete} />
        )}

        {/* Active Race / In-Progress */}
        {(room.status === 'IN_PROGRESS' || room.status === 'FINISHED') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Main typing area */}
            <div className="lg:col-span-8 space-y-6">
              <TypingBox
                paragraph={room.paragraph}
                disabled={room.status !== 'IN_PROGRESS'}
                muted={muted}
                onProgress={handleTypingProgress}
                onFinish={handleFinishRace}
              />

              {/* Mobile / tablet progress bars (below typing area) */}
              <div className="lg:hidden space-y-2">
                <h3 className="font-mono text-xs uppercase tracking-wider text-slate-400">
                  Live Standings
                </h3>
                <ProgressBars
                  roomId={room.id}
                  initialPlayers={room.players}
                  currentPlayerId={currentPlayer.id}
                />
              </div>
            </div>

            {/* Desktop sidebar progress bars */}
            <aside className="hidden lg:block lg:col-span-4 space-y-2">
              <h3 className="font-mono text-xs uppercase tracking-wider text-slate-400">
                Live Standings
              </h3>
              <ProgressBars
                roomId={room.id}
                initialPlayers={room.players}
                currentPlayerId={currentPlayer.id}
              />
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
