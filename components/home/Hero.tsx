'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Zap,
  Users,
  ArrowRight,
  Flame,
  Trophy,
  X,
  Plus,
  Sparkles,
  User,
} from 'lucide-react';
import HeroPreview from '@/components/home/HeroPreview';
import TierBadge from '@/components/TierBadge';
import { usernameSchema, roomIdSchema } from '@/lib/validation';
import { MODE_CONFIGS, type GameModeId } from '@/lib/modes';
import { trackRoomCreated } from '@/lib/analytics';

export interface HeroUserSummary {
  id: string;
  username: string;
  image: string | null;
  rating: number;
  streak: number;
}

export interface HeroStatsSummary {
  totalRaces: number;
  playersOnline: number;
  bestWpmToday: number;
}

interface HeroProps {
  user: HeroUserSummary | null;
  stats: HeroStatsSummary;
}

type DialogAction = 'find' | 'create' | 'join' | null;

export default function Hero({ user, stats }: HeroProps) {
  const router = useRouter();

  const [roomCode, setRoomCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [dialogAction, setDialogAction] = useState<DialogAction>(null);
  const [guestName, setGuestName] = useState('');
  const [selectedMode, setSelectedMode] = useState<GameModeId>('classic');
  const [dialogError, setDialogError] = useState('');
  const [busy, setBusy] = useState(false);

  const openAction = (action: DialogAction) => {
    setDialogError('');
    if (action === 'join') {
      const normalized = roomCode.trim().toUpperCase();
      const valid = roomIdSchema.safeParse(normalized);
      if (!valid.success) {
        setCodeError(valid.error.issues[0]?.message || 'Enter a valid code like FAST-7392');
        return;
      }
      setCodeError('');
    }

    // Logged-in users skip the guest name dialog for Find Race
    if (user && action === 'find') {
      router.push('/play');
      return;
    }

    if (user && action === 'join') {
      void executeJoin(user.username);
      return;
    }

    setDialogAction(action);
  };

  const executeFindRace = (name: string) => {
    router.push(`/play?username=${encodeURIComponent(name)}`);
  };

  const executeCreateRoom = async (name: string) => {
    setBusy(true);
    setDialogError('');
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: name,
          textSource: 'random',
          mode: selectedMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDialogError(data.error || 'Failed to create room');
        return;
      }

      trackRoomCreated(selectedMode);
      sessionStorage.setItem('typeRacePlayer', JSON.stringify(data.player));
      localStorage.setItem(
        'typerace-session',
        JSON.stringify({
          roomId: data.roomId,
          playerId: data.player.id,
          username: data.player.name,
        })
      );
      router.push(`/room/${data.roomId}`);
    } catch {
      setDialogError('Network error creating room');
    } finally {
      setBusy(false);
    }
  };

  const executeJoin = async (name: string) => {
    const normalized = roomCode.trim().toUpperCase();
    setBusy(true);
    setDialogError('');
    setCodeError('');
    try {
      const roomRes = await fetch(`/api/rooms/${normalized}`);
      const room = await roomRes.json();
      if (!roomRes.ok) {
        setCodeError(room.error || 'Room not found');
        setDialogError(room.error || 'Room not found');
        return;
      }

      const playerRes = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: room.code || normalized,
          username: name,
        }),
      });
      const playerData = await playerRes.json();
      if (!playerRes.ok) {
        setDialogError(playerData.error || 'Could not join room');
        setCodeError(playerData.error || 'Could not join room');
        return;
      }

      sessionStorage.setItem('typeRacePlayer', JSON.stringify(playerData.player));
      localStorage.setItem(
        'typerace-session',
        JSON.stringify({
          roomId: room.code,
          playerId: playerData.player.id,
          username: playerData.player.name,
        })
      );
      router.push(`/room/${room.code}`);
    } catch {
      setDialogError('Network error joining room');
    } finally {
      setBusy(false);
    }
  };

  const handleDialogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalName = user?.username || '';
    if (!user) {
      const parsed = usernameSchema.safeParse(guestName.trim());
      if (!parsed.success) {
        setDialogError(parsed.error.issues[0]?.message || 'Enter a display name (2-16 chars)');
        return;
      }
      finalName = parsed.data;
    }

    if (dialogAction === 'find') executeFindRace(finalName);
    else if (dialogAction === 'create') await executeCreateRoom(finalName);
    else if (dialogAction === 'join') await executeJoin(finalName);
  };

  return (
    <section className="relative pt-8 pb-12 lg:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#11151e] border border-[#252e40] text-xs font-mono text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Live now: <strong className="text-white">{stats.playersOnline}</strong> players racing
          </div>

          <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
            Race. Type. <span className="brand-gradient-text">Win.</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-400 max-w-xl leading-relaxed">
            Compete in real-time multiplayer typing battles with server-verified anti-cheat, weekly Elo seasons, and daily challenges.
          </p>

          {/* Primary Actions */}
          <div className="grid grid-cols-2 items-stretch gap-3 pt-1 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => openAction('find')}
              className="min-h-[48px] px-3 sm:px-7 py-3 rounded-xl brand-gradient-btn text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 border-b-4 border-blue-800/70 active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <Zap className="w-5 h-5 fill-white" />
              Find Race
            </button>

            <button
              type="button"
              data-testid="create-room-btn"
              onClick={() => openAction('create')}
              className="min-h-[48px] px-3 sm:px-6 py-3 rounded-xl bg-[#11151e] hover:bg-[#181e2b] border border-[#252e40] hover:border-slate-500 text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <Plus className="w-4 h-4 text-blue-400" />
              Create Room
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                openAction('join');
              }}
              className="col-span-2 flex items-center gap-1.5 bg-[#11151e] border border-[#252e40] rounded-xl p-1 focus-within:border-blue-400"
            >
              <input
                type="text"
                data-testid="room-code-input"
                value={roomCode}
                onChange={(e) => {
                  setRoomCode(e.target.value.toUpperCase());
                  setCodeError('');
                }}
                placeholder="Have a code?"
                maxLength={9}
                aria-label="Room code"
                className="min-w-0 flex-1 sm:w-36 px-3 py-2 bg-transparent text-sm font-mono text-white placeholder:text-slate-400 focus:outline-none uppercase"
              />
              <button
                type="submit"
                data-testid="join-room-btn"
                aria-label="Join room by code"
                className="min-w-[40px] min-h-[40px] rounded-lg bg-[#181e2b] hover:bg-blue-600 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {codeError && (
            <p className="text-xs font-mono text-rose-400">{codeError}</p>
          )}

          {/* Logged-in Welcome Card OR Guest Stats Row */}
          {user ? (
            <div className="rounded-2xl bg-[#11151e] border border-[#252e40] p-4 flex flex-wrap items-center justify-between gap-4 max-w-xl">
              <div className="flex items-center gap-3">
                {user.image ? (
                  <Image
                    src={user.image}
                    alt={user.username}
                    width={40}
                    height={40}
                    className="w-10 h-10 rounded-xl object-cover border border-slate-700"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
                    <User className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-white">
                      {user.username}
                    </span>
                    <TierBadge rating={user.rating} showRating size="sm" />
                  </div>
                  <p className="text-xs font-mono text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    {user.streak} day daily streak
                  </p>
                </div>
              </div>

              <Link
                href="/play"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-mono font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-3 gap-3 max-w-lg">
                <div className="rounded-xl bg-[#11151e] border border-[#252e40] px-3.5 py-2.5">
                  <div className="text-[11px] font-mono text-slate-500 uppercase">Total Races</div>
                  <div className="text-lg font-bold font-mono text-white flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    {stats.totalRaces.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-[#11151e] border border-[#252e40] px-3.5 py-2.5">
                  <div className="text-[11px] font-mono text-slate-500 uppercase">Online</div>
                  <div className="text-lg font-bold font-mono text-emerald-400 flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    {stats.playersOnline}
                  </div>
                </div>
                <div className="rounded-xl bg-[#11151e] border border-[#252e40] px-3.5 py-2.5">
                  <div className="text-[11px] font-mono text-slate-500 uppercase">Best Today</div>
                  <div className="text-lg font-bold font-mono text-blue-400">
                    {stats.bestWpmToday} WPM
                  </div>
                </div>
              </div>

              <Link
                href="/signin"
                className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-400 hover:text-blue-400 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                Sign in to save your stats &amp; earn Elo
              </Link>
            </div>
          )}
        </div>

        {/* Right Column: Animated Live Race Preview */}
        <div className="lg:col-span-5">
          <HeroPreview />
        </div>
      </div>

      {/* Guest Name / Create Room Dialog */}
      {dialogAction && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#11151e] border border-[#252e40] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-white">
                {dialogAction === 'create'
                  ? 'Create Private Room'
                  : dialogAction === 'find'
                    ? 'Enter Display Name'
                    : `Join Room ${roomCode.trim().toUpperCase()}`}
              </h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setDialogAction(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDialogSubmit} className="space-y-4">
              {!user && (
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs uppercase text-slate-400">
                    Display Name
                  </label>
                  <input
                    type="text"
                    data-testid="username-input"
                    value={guestName}
                    onChange={(e) => {
                      setGuestName(e.target.value);
                      setDialogError('');
                    }}
                    placeholder="e.g., SpeedRacer"
                    maxLength={16}
                    autoFocus
                    className="w-full px-4 py-3 rounded-xl bg-[#090b10] border border-[#252e40] focus:border-blue-500 focus:outline-none text-white font-mono text-sm"
                  />
                </div>
              )}

              {dialogAction === 'create' && (
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs uppercase text-slate-400">
                    Game Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['classic', 'words', 'time', 'hard', 'amharic'] as GameModeId[]).map(
                      (m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSelectedMode(m)}
                          className={`px-3 py-2 rounded-xl border font-mono text-xs capitalize cursor-pointer ${
                            selectedMode === m
                              ? 'bg-blue-600/20 border-blue-500 text-blue-300 font-bold'
                              : 'bg-[#090b10] border-[#252e40] text-slate-400 hover:text-white'
                          }`}
                        >
                          {MODE_CONFIGS[m].label}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              {dialogError && <p className="text-xs font-mono text-rose-400">{dialogError}</p>}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-xl brand-gradient-btn text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? 'Loading...'
                  : dialogAction === 'create'
                    ? 'Create & Enter Lobby'
                    : dialogAction === 'find'
                      ? 'Find Match'
                      : 'Join Room'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
