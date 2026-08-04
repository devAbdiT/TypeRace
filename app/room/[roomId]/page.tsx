'use client';

import { useEffect, useState, useCallback, useRef, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getPusherClient } from '@/lib/pusher';
import { Room, Player } from '@/types';
import TypingBox from '@/components/TypingBox';
import ProgressBars from '@/components/ProgressBars';
import Countdown from '@/components/Countdown';
import PlayerCard from '@/components/PlayerCard';
import { Keyboard, Copy, Check, Users, ArrowLeft, Play } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  const router = useRouter();

  const [room, setRoom] = useState<Room | null>(null);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [userInput, setUserInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);

  const prevInputRef = useRef('');

  // 1. Load player from SessionStorage & fetch room details
  useEffect(() => {
    const storedPlayerStr = sessionStorage.getItem('typeRacePlayer');
    if (!storedPlayerStr) {
      router.push('/');
      return;
    }

    const player: Player = JSON.parse(storedPlayerStr);
    setCurrentPlayer(player);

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
  }, [roomId, router]);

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

    // Game Over Event -> Redirect to results
    channel.bind('game-over', () => {
      router.push(`/room/${roomId}/results`);
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
    };
  }, [room?.id, roomId, router]);

  // Calculate live WPM and accuracy on userInput changes
  useEffect(() => {
    if (!startTime || !room || !currentPlayer || room.status !== 'IN_PROGRESS') return;

    const timeElapsedMinutes = (Date.now() - startTime) / 60000;
    if (timeElapsedMinutes <= 0) return;

    const typedWords = userInput.length / 5;
    const currentWpm = Math.round(typedWords / timeElapsedMinutes);

    // Calculate accuracy
    let correctChars = 0;
    for (let i = 0; i < userInput.length; i++) {
      if (userInput[i] === room.paragraph[i]) correctChars++;
    }
    const currentAccuracy = userInput.length > 0 ? (correctChars / userInput.length) * 100 : 100;
    const progress = Math.min(100, (userInput.length / room.paragraph.length) * 100);

    setWpm(currentWpm);
    setAccuracy(currentAccuracy);

    // Send throttled progress update to server every 5 typed characters
    if (Math.abs(userInput.length - prevInputRef.current.length) >= 4 || progress >= 100) {
      prevInputRef.current = userInput;
      fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: currentPlayer.id,
          roomId: room.id,
          progress,
          wpm: currentWpm,
          accuracy: currentAccuracy,
        }),
      }).catch(console.error);
    }
  }, [userInput, startTime, room, currentPlayer]);

  const handleStartGame = () => {
    if (!room) return;
    setRoom((prev) => (prev ? { ...prev, status: 'COUNTDOWN' } : null));
  };

  const handleCountdownComplete = useCallback(() => {
    setStartTime(Date.now());
    setRoom((prev) => (prev ? { ...prev, status: 'IN_PROGRESS' } : null));
  }, []);

  const handleFinishRace = async () => {
    if (!room || !currentPlayer) return;

    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });

    try {
      await fetch('/api/finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: currentPlayer.id,
          roomId: room.id,
          wpm,
          accuracy,
        }),
      });

      // Navigate to results
      setTimeout(() => {
        router.push(`/room/${roomId}/results`);
      }, 1500);
    } catch (e) {
      console.error(e);
    }
  };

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
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="font-mono text-cyan-400 text-lg animate-pulse flex items-center gap-3">
          <Keyboard className="w-6 h-6 animate-bounce" /> Loading room...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center p-4 md:p-8">
      {/* Navigation & Header */}
      <header className="w-full max-w-5xl flex justify-between items-center py-4 mb-6 border-b border-slate-800/80">
        <Link href="/" className="flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Lobby
        </Link>

        {/* Room Code Badge */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 font-mono">
            <span className="text-xs text-slate-400 uppercase">Room:</span>
            <span className="text-lg font-bold text-cyan-400 tracking-wider">{room.code}</span>
          </div>
          <button
            onClick={copyRoomCode}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-cyan-400 transition-all duration-200"
            title="Copy Room Code"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <div className="w-full max-w-4xl space-y-8">
        {/* Waiting Lobby View */}
        {room.status === 'WAITING' && (
          <div className="space-y-6">
            <div className="p-6 md:p-8 rounded-2xl bg-slate-900/80 border border-slate-800 backdrop-blur-xl shadow-2xl space-y-6 text-center">
              <div className="inline-flex p-4 rounded-full bg-cyan-950/60 border border-cyan-800/60 text-cyan-400 mb-2">
                <Users className="w-8 h-8" />
              </div>
              <h2 className="text-2xl md:text-3xl font-extrabold font-mono text-white">Waiting for Players</h2>
              <p className="text-slate-400 text-sm max-w-md mx-auto">
                Share room code <strong className="text-cyan-400 font-mono">{room.code}</strong> with your friends to join the race.
              </p>

              <div className="flex justify-center pt-2">
                <button
                  onClick={handleStartGame}
                  className="flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold font-mono text-lg hover:from-cyan-400 hover:to-blue-500 shadow-lg shadow-cyan-500/20 active:scale-[0.98] transition-all"
                >
                  <Play className="w-5 h-5 fill-slate-950" /> Start Race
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
        {room.status === 'COUNTDOWN' && <Countdown onComplete={handleCountdownComplete} />}

        {/* Active Race / In-Progress */}
        {(room.status === 'IN_PROGRESS' || room.status === 'FINISHED') && (
          <div className="space-y-6">
            <ProgressBars players={room.players} currentPlayerId={currentPlayer.id} />

            <TypingBox
              paragraph={room.paragraph}
              userInput={userInput}
              setUserInput={setUserInput}
              disabled={room.status !== 'IN_PROGRESS'}
              onFinish={handleFinishRace}
            />
          </div>
        )}
      </div>
    </main>
  );
}
