'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { getPusherClient } from '@/lib/pusher';
import type { SpectatePlayer } from '@/lib/spectator';
import { Eye, Trophy, Play, ArrowLeft } from 'lucide-react';

interface SpectateSnapshot {
  roomId: string;
  code: string;
  status: string;
  mode: string;
  paragraph: string;
  startedAt: string | null;
  elapsedMs: number;
  allowSpectators: boolean;
  players: SpectatePlayer[];
}

const CARET_COLORS = [
  { bg: 'bg-blue-500', text: 'text-blue-400', bar: 'from-blue-500 to-blue-400' },
  { bg: 'bg-emerald-500', text: 'text-emerald-400', bar: 'from-emerald-500 to-green-400' },
  { bg: 'bg-purple-500', text: 'text-purple-400', bar: 'from-purple-500 to-violet-400' },
  { bg: 'bg-amber-500', text: 'text-amber-400', bar: 'from-amber-500 to-orange-400' },
  { bg: 'bg-pink-500', text: 'text-pink-400', bar: 'from-pink-500 to-rose-400' },
  { bg: 'bg-cyan-500', text: 'text-cyan-400', bar: 'from-cyan-500 to-sky-400' },
  { bg: 'bg-red-500', text: 'text-red-400', bar: 'from-red-500 to-rose-500' },
  { bg: 'bg-yellow-500', text: 'text-yellow-400', bar: 'from-yellow-500 to-amber-400' },
];

export default function SpectateClient({
  roomId,
  overlay = false,
  theme = 'dark',
}: {
  roomId: string;
  overlay?: boolean;
  theme?: 'dark' | 'light';
}) {
  const [snapshot, setSnapshot] = useState<SpectateSnapshot | null>(null);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [followId, setFollowId] = useState<string>('all');
  const lastElapsedRef = useRef<number>(-1);

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${roomId}/spectate`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setErrorCode(res.status);
        setErrorMsg(data.error || 'This race has ended');
        return;
      }
      lastElapsedRef.current = data.elapsedMs ?? 0;
      setSnapshot(data);
      setErrorCode(null);
    } catch {
      setErrorMsg('Unable to connect to race');
    }
  }, [roomId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSnapshot();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchSnapshot]);

  // Subscribe to read-only spectate-{roomId} channel
  useEffect(() => {
    if (!snapshot?.roomId) return;

    const pusher = getPusherClient();
    const channelName = `spectate-${snapshot.roomId}`;
    const channel = pusher.subscribe(channelName);

    const handleSnapshot = (payload: { elapsedMs: number; players: SpectatePlayer[] }) => {
      // Ignore out-of-order snapshots older than what we already rendered
      if (payload.elapsedMs < lastElapsedRef.current) return;
      lastElapsedRef.current = payload.elapsedMs;
      setSnapshot((prev) => (prev ? { ...prev, players: payload.players } : prev));
    };

    const handleStarted = (payload: { startedAt?: string }) => {
      setSnapshot((prev) =>
        prev
          ? { ...prev, status: 'IN_PROGRESS', startedAt: payload.startedAt ?? new Date().toISOString() }
          : prev
      );
    };

    const handleFinished = () => {
      // Refresh full snapshot so final ranks & WPM are exact
      fetchSnapshot();
    };

    const handleJoined = (player: SpectatePlayer) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        if (prev.players.some((p) => p.id === player.id)) return prev;
        return { ...prev, players: [...prev.players, player] };
      });
    };

    const handleLeft = (payload: { playerId: string }) => {
      setSnapshot((prev) =>
        prev
          ? { ...prev, players: prev.players.filter((p) => p.id !== payload.playerId) }
          : prev
      );
    };

    const handleReconnect = (states: { current: string }) => {
      if (states.current === 'connected') {
        fetchSnapshot();
      }
    };

    channel.bind('race-snapshot', handleSnapshot);
    channel.bind('race-started', handleStarted);
    channel.bind('race-finished', handleFinished);
    channel.bind('player-joined', handleJoined);
    channel.bind('player-left', handleLeft);
    pusher.connection.bind('state_change', handleReconnect);

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      pusher.connection.unbind('state_change', handleReconnect);
    };
  }, [snapshot?.roomId, fetchSnapshot]);

  if (errorCode === 403 || errorCode === 404 || errorMsg) {
    return (
      <div className="w-full max-w-lg mt-12 p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] text-center space-y-4 z-10">
        <h1 className="text-2xl font-bold font-mono text-white">
          {errorCode === 403 ? 'Spectators Disabled' : 'This race has ended'}
        </h1>
        <p className="text-xs font-mono text-slate-400">{errorMsg}</p>
        <Link
          href="/live"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Browse Live Races
        </Link>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="py-16 font-mono text-sm text-blue-400 animate-pulse z-10">
        Connecting to live race...
      </div>
    );
  }

  const isLightOverlay = overlay && theme === 'light';
  const cardBg = overlay
    ? isLightOverlay
      ? 'bg-white/85 text-slate-900 border-slate-300'
      : 'bg-black/70 text-slate-100 border-white/15'
    : 'bg-[#1A1A1A] text-slate-100 border-[#2A2A2A]';

  const players = [...snapshot.players].sort((a, b) => {
    if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
    if (a.rank !== null) return -1;
    if (b.rank !== null) return 1;
    return b.progress - a.progress;
  });

  // Progress is a 0-100 percentage, so each player's caret index is approximate
  const caretByIndex: Record<number, Array<{ name: string; colorClass: string }>> = {};
  snapshot.players.forEach((p, idx) => {
    if (followId !== 'all' && p.id !== followId) return;
    const approxIdx = Math.min(
      snapshot.paragraph.length - 1,
      Math.max(0, Math.round((p.progress / 100) * snapshot.paragraph.length))
    );
    if (!caretByIndex[approxIdx]) caretByIndex[approxIdx] = [];
    caretByIndex[approxIdx].push({
      name: p.username,
      colorClass: CARET_COLORS[idx % CARET_COLORS.length].bg,
    });
  });

  const followedPlayer =
    followId !== 'all' ? snapshot.players.find((p) => p.id === followId) : null;
  const followedIndex = followedPlayer
    ? Math.round((followedPlayer.progress / 100) * snapshot.paragraph.length)
    : 0;
  const visibleParagraph = followedPlayer
    ? snapshot.paragraph.slice(Math.max(0, followedIndex - 45), followedIndex + 120)
    : snapshot.paragraph;
  const sliceOffset = followedPlayer ? Math.max(0, followedIndex - 45) : 0;

  return (
    <div className={`w-full ${overlay ? 'max-w-5xl p-4' : 'max-w-4xl pb-16'} z-10 space-y-5`}>
      {/* Header Bar */}
      <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
        <div className="flex items-center gap-3 font-mono">
          <span className="px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 text-xs font-bold inline-flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" /> Watching
          </span>
          <span className={`font-bold ${overlay ? 'text-lg' : 'text-sm'}`}>
            Room {snapshot.code} · {snapshot.mode}
          </span>
        </div>

        {!overlay && (
          <div className="flex items-center gap-2 font-mono text-xs">
            <label htmlFor="follow-player" className="text-slate-400">
              Follow:
            </label>
            <select
              id="follow-player"
              value={followId}
              onChange={(e) => setFollowId(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#121212] border border-[#2A2A2A] text-white"
            >
              <option value="all">All Players</option>
              {snapshot.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.username}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Live Paragraph with Colored Caret Markers */}
      <div
        className={`rounded-2xl border p-6 font-mono leading-relaxed tracking-wide ${cardBg} ${
          overlay ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
        }`}
      >
        {visibleParagraph.split('').map((ch, localIdx) => {
          const globalIdx = sliceOffset + localIdx;
          const carets = caretByIndex[globalIdx];
          return (
            <span key={globalIdx} className="relative">
              {carets &&
                carets.map((c, cIdx) => (
                  <span
                    key={c.name}
                    title={c.name}
                    className={`absolute -top-0.5 bottom-0 w-0.5 ${c.colorClass}`}
                    style={{ left: `${cIdx * 2}px` }}
                  />
                ))}
              <span>{ch}</span>
            </span>
          );
        })}
      </div>

      {/* Progress Bars (500ms CSS interpolation between snapshots) */}
      <div className="space-y-2.5">
        {players.map((p, idx) => {
          const color = CARET_COLORS[idx % CARET_COLORS.length];
          return (
            <div key={p.id} className={`rounded-xl border p-3.5 font-mono ${cardBg}`}>
              <div className="flex items-center justify-between text-xs mb-2">
                <div className="flex items-center gap-2">
                  {p.rank !== null && <span className="text-amber-400 font-bold">#{p.rank}</span>}
                  <span className={`font-bold ${overlay ? 'text-base' : 'text-xs'} ${color.text}`}>
                    {p.username}
                  </span>
                </div>
                <span className={overlay ? 'text-base font-bold' : 'text-xs'}>
                  {p.wpm} WPM · {Math.round(p.progress)}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black/30 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${color.bar} transition-all duration-500 ease-linear`}
                  style={{ width: `${Math.min(100, Math.max(0, p.progress))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Results Table when Finished */}
      {snapshot.status === 'FINISHED' && !overlay && (
        <div className={`rounded-2xl border p-6 space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-base font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" /> Final Results
            </h2>
            <Link
              href={`/room/${snapshot.code}/results`}
              className="px-4 py-2 rounded-xl bg-purple-600/20 border border-purple-500/40 text-purple-200 font-mono text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Watch replay &amp; details
            </Link>
          </div>
          <div className="space-y-2 font-mono text-xs">
            {players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#121212] border border-[#242424]"
              >
                <span>
                  {p.rank ? `#${p.rank}` : 'DNF'} · <strong>{p.username}</strong>
                </span>
                <span className="text-blue-400 font-bold">{p.wpm} WPM</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
