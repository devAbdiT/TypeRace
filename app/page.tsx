'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Keyboard, Zap, Trophy, Users, ArrowRight, Play } from 'lucide-react';

export default function HomePage() {
  const router = Router();
  const [playerName, setPlayerName] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');

  function Router() {
    return useRouter();
  }

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setError('Please enter your name');
      return;
    }
    setError('');
    setIsCreating(true);

    try {
      // 1. Create Room
      const roomRes = await fetch('/api/rooms', { method: 'POST' });
      const room = await roomRes.json();

      if (!roomRes.ok) throw new Error(room.error || 'Failed to create room');

      // 2. Add Host Player
      const playerRes = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: playerName, roomId: room.id }),
      });
      const playerData = await playerRes.json();

      if (!playerRes.ok) throw new Error(playerData.error || 'Failed to join room');

      // Store player in session storage
      sessionStorage.setItem('typeRacePlayer', JSON.stringify(playerData.player));

      router.push(`/room/${room.code}`);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setError('Please enter your name');
      return;
    }
    if (!roomCodeInput.trim()) {
      setError('Please enter a room code');
      return;
    }
    setError('');
    setIsJoining(true);

    try {
      // 1. Fetch Room by Code
      const roomRes = await fetch(`/api/rooms/${roomCodeInput.trim().toUpperCase()}`);
      const room = await roomRes.json();

      if (!roomRes.ok) throw new Error(room.error || 'Room not found');

      // 2. Add Player
      const playerRes = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: playerName, roomId: room.id }),
      });
      const playerData = await playerRes.json();

      if (!playerRes.ok) throw new Error(playerData.error || 'Failed to join room');

      sessionStorage.setItem('typeRacePlayer', JSON.stringify(playerData.player));

      router.push(`/room/${room.code}`);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Room not found or could not join');
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Dynamic Background Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header Badge */}
      <header className="w-full max-w-4xl flex justify-between items-center py-6 mb-8 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-slate-950 shadow-lg shadow-cyan-500/20">
            <Keyboard className="w-6 h-6" />
          </div>
          <span className="font-mono text-2xl font-black tracking-tight text-white">
            Type<span className="text-cyan-400">Race</span>
          </span>
        </div>
        <Link
          href="/leaderboard"
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 font-mono text-sm text-slate-300 hover:text-cyan-400 transition-all duration-200"
        >
          <Trophy className="w-4 h-4 text-amber-400" /> Leaderboard
        </Link>
      </header>

      {/* Hero Section */}
      <div className="w-full max-w-md space-y-8 z-10">
        <div className="text-center space-y-3">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 via-cyan-200 to-teal-300 bg-clip-text text-transparent">
            Real-time Multiplayer Typing Battles
          </h1>
          <p className="text-slate-400 text-sm md:text-base">
            Compete live with friends. Built with Next.js 15, PostgreSQL & Pusher.
          </p>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-sm font-mono text-center">
            {error}
          </div>
        )}

        {/* Form Card */}
        <div className="p-6 md:p-8 rounded-2xl bg-slate-900/80 border border-slate-800 backdrop-blur-xl shadow-2xl space-y-6">
          <div className="space-y-2">
            <label className="block text-xs uppercase font-mono tracking-wider text-slate-400">
              Player Name
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="e.g. SpeedTypist99"
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 text-slate-100 placeholder-slate-600 font-mono outline-none transition-all duration-200"
              maxLength={20}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 pt-2">
            {/* Create Room Button */}
            <button
              onClick={handleCreateRoom}
              disabled={isCreating || isJoining}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold font-mono tracking-wide hover:from-cyan-400 hover:to-blue-500 active:scale-[0.98] transition-all duration-200 shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreating ? (
                <span>Creating Room...</span>
              ) : (
                <>
                  <Zap className="w-5 h-5 fill-slate-950" /> Create New Room
                </>
              )}
            </button>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-800"></div>
              <span className="flex-shrink mx-4 text-xs font-mono text-slate-500 uppercase tracking-widest">
                Or Join Room
              </span>
              <div className="flex-grow border-t border-slate-800"></div>
            </div>

            {/* Join Room Form */}
            <form onSubmit={handleJoinRoom} className="flex gap-2">
              <input
                type="text"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value)}
                placeholder="ROOM CODE"
                className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 text-slate-100 placeholder-slate-600 font-mono uppercase tracking-widest text-center outline-none transition-all duration-200"
                maxLength={6}
              />
              <button
                type="submit"
                disabled={isCreating || isJoining}
                className="flex items-center justify-center px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-mono font-semibold transition-all duration-200 disabled:opacity-50"
              >
                {isJoining ? '...' : <ArrowRight className="w-5 h-5" />}
              </button>
            </form>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-2 gap-4 text-center">
          <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/60">
            <Users className="w-5 h-5 text-cyan-400 mx-auto mb-2" />
            <h4 className="font-mono text-xs text-slate-300 font-semibold">Live Multiplayer</h4>
            <p className="text-[11px] text-slate-500 mt-1">Pusher WebSockets</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/60">
            <Play className="w-5 h-5 text-teal-400 mx-auto mb-2" />
            <h4 className="font-mono text-xs text-slate-300 font-semibold">Real Backend</h4>
            <p className="text-[11px] text-slate-500 mt-1">Neon PostgreSQL & Prisma</p>
          </div>
        </div>
      </div>
    </main>
  );
}
