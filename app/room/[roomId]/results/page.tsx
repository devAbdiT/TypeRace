'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Player, Room } from '@/types';
import { Trophy, RotateCcw, Share2, Keyboard, ArrowLeft, Loader2, Shield, Sparkles, Play } from 'lucide-react';
import confetti from 'canvas-confetti';
import { getPusherClient } from '@/lib/pusher';
import { getTier } from '@/lib/tiers';
import { formatModeLabel } from '@/lib/modes';
import TierBadge from '@/components/TierBadge';
import KeyHeatmap from '@/components/KeyHeatmap';
import ChallengeShareButton from '@/components/ChallengeShareButton';
import ChatPanel from '@/components/ChatPanel';
import ReportModal, { type ReportTarget } from '@/components/ReportModal';
import type { KeyStatsMap } from '@/lib/validation';

function RankBadge({ rank, dnf }: { rank?: number | null; dnf?: boolean }) {
  if (dnf || rank === null) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold font-mono bg-rose-500/15 text-rose-400 border border-rose-500/30 rounded-full">
        DNF
      </span>
    );
  }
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
  const [currentPlayer] = useState<Player | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = sessionStorage.getItem('typeRacePlayer');
    return stored ? (JSON.parse(stored) as Player) : null;
  });
  const [lastRaceKeyStats] = useState<KeyStatsMap | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem('lastRaceKeyStats');
      return raw ? (JSON.parse(raw) as KeyStatsMap) : null;
    } catch {
      return null;
    }
  });
  const [lastRaceScoreId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return sessionStorage.getItem('lastRaceScoreId');
  });
  const [savedTextTitle, setSavedTextTitle] = useState('');
  const [saveTextState, setSaveTextState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveTextError, setSaveTextError] = useState('');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isRematching, setIsRematching] = useState(false);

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

  // Pusher real-time listener for rematch transport
  useEffect(() => {
    if (!room?.id) return;

    const pusher = getPusherClient();
    const channelName = `presence-room-${room.id}`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const channel = pusher.subscribe(channelName) as any;

    const handleRematch = (payload: {
      newRoomCode: string;
      newRoomId: string;
      playerMap?: Record<string, { id: string; name: string }>;
    }) => {
      if (currentPlayer && payload.playerMap && payload.playerMap[currentPlayer.id]) {
        const mapped = payload.playerMap[currentPlayer.id];
        const updatedPlayer = { ...currentPlayer, id: mapped.id };
        sessionStorage.setItem('typeRacePlayer', JSON.stringify(updatedPlayer));
        localStorage.setItem(
          'typerace-session',
          JSON.stringify({
            roomId: payload.newRoomCode,
            playerId: mapped.id,
            username: mapped.name,
          })
        );
      }
      router.push(`/room/${payload.newRoomCode}`);
    };

    channel.bind('rematch', handleRematch);

    return () => {
      channel.unbind('rematch', handleRematch);
      pusher.unsubscribe(channelName);
    };
  }, [room?.id, currentPlayer, router]);

  // Sort by rank asc, then finishers first, then wpm desc
  const sortedPlayers = room
    ? [...room.players].sort((a, b) => {
        const aFinished = a.finishedAt !== null;
        const bFinished = b.finishedAt !== null;
        if (aFinished && !bFinished) return -1;
        if (!aFinished && bFinished) return 1;

        const ra = a.rank ?? 999;
        const rb = b.rank ?? 999;
        if (ra !== rb) return ra - rb;
        return (b.serverWpm ?? b.wpm) - (a.serverWpm ?? a.wpm);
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
    if (!currentPlayer || !room) {
      router.push('/');
      return;
    }

    setIsRematching(true);
    try {
      const res = await fetch(`/api/rooms/${room.id}/rematch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: currentPlayer.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (data.playerMap && data.playerMap[currentPlayer.id]) {
        const mapped = data.playerMap[currentPlayer.id];
        const updatedPlayer = { ...currentPlayer, id: mapped.id };
        sessionStorage.setItem('typeRacePlayer', JSON.stringify(updatedPlayer));
        localStorage.setItem(
          'typerace-session',
          JSON.stringify({
            roomId: data.newRoomCode,
            playerId: mapped.id,
            username: mapped.name,
          })
        );
      }

      router.push(`/room/${data.newRoomCode}`);
    } catch (e) {
      console.error('Play again error:', e);
      router.push('/');
    } finally {
      setIsRematching(false);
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
          <p className="text-slate-400 text-sm font-mono flex items-center justify-center gap-2 flex-wrap">
            <span>
              Room <strong className="text-slate-200">{room.code}</strong> ·{' '}
              {sortedPlayers.length} player{sortedPlayers.length !== 1 ? 's' : ''}
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs font-bold">
              {formatModeLabel(room.mode)}
            </span>
            {room.isCustom && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                Unranked
              </span>
            )}
            {room.isRanked && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-bold">
                <Shield className="w-3 h-3" /> Ranked Match
              </span>
            )}
          </p>
          {room.author && (
            <p className="text-xs font-mono italic text-slate-400">
              Quote by <strong className="text-slate-200 not-italic">{room.author}</strong>
            </p>
          )}
        </div>

        {/* Top-3 Podium */}
        {sortedPlayers.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {sortedPlayers.slice(0, 3).map((player, idx) => {
              const medals = ['🥇', '🥈', '🥉'];
              const accents = [
                'border-amber-500/40 bg-amber-500/10',
                'border-slate-400/35 bg-slate-400/10',
                'border-orange-500/35 bg-orange-500/10',
              ];
              const displayWpm = player.serverWpm ?? player.wpm;
              const isMe = currentPlayer?.id === player.id;
              return (
                <div
                  key={player.id}
                  className={`rounded-2xl border p-4 text-center transition-all ${
                    accents[idx] ?? 'border-slate-800 bg-slate-900/70'
                  } ${isMe ? 'ring-2 ring-blue-500/70' : ''}`}
                >
                  <div className="text-2xl">{medals[idx]}</div>
                  <p className="mt-1 font-mono text-sm font-bold text-white truncate">
                    {player.name}
                    {isMe && <span className="ml-1.5 text-[10px] text-blue-400">(You)</span>}
                  </p>
                  <p className="mt-2 font-mono text-2xl font-extrabold text-white tabular-nums">
                    {displayWpm} <span className="text-xs font-normal text-slate-400">WPM</span>
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-400">
                    {player.finishedAt === null
                      ? 'DNF'
                      : player.serverAccuracy != null
                        ? `${player.serverAccuracy.toFixed(1)}% acc`
                        : `${player.errors} err`}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Results Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-md shadow-2xl">
          <table data-testid="results-table" className="w-full text-left border-collapse">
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
                const isDnf = !player.finishedAt;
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
                } else if (isDnf) {
                  timeTaken = 'DNF';
                }

                const ratingChange = player.userId
                  ? room.ratingChanges?.find((rc) => rc.userId === player.userId)
                  : undefined;
                const tierUp =
                  ratingChange &&
                  ratingChange.delta > 0 &&
                  getTier(ratingChange.after).name !== getTier(ratingChange.before).name;

                return (
                  <tr
                    key={player.id}
                    data-testid="results-row"
                    className={`animate-fade-slide-in transition-colors ${
                      isCurrent
                        ? 'bg-cyan-950/30 border-l-2 border-l-cyan-500'
                        : index === 0 && !isDnf
                          ? 'bg-amber-950/10 hover:bg-amber-950/20'
                          : 'hover:bg-slate-800/40'
                    }`}
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <td className="py-4 px-4">
                      <RankBadge rank={player.rank} dnf={isDnf} />
                    </td>
                    <td className="py-4 px-4 font-semibold text-slate-100">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>{player.name}</span>
                        {isCurrent && (
                          <span className="text-xs text-cyan-400 font-normal">(you)</span>
                        )}
                        {ratingChange ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                                ratingChange.delta >= 0
                                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              }`}
                            >
                              {ratingChange.delta >= 0
                                ? `+${ratingChange.delta}`
                                : ratingChange.delta}{' '}
                              ({ratingChange.after})
                            </span>
                            <TierBadge rating={ratingChange.after} />
                            {tierUp && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 text-[10px] font-black animate-bounce">
                                <Sparkles className="w-3 h-3" /> TIER UP!
                              </span>
                            )}
                          </span>
                        ) : (
                          player.user && <TierBadge rating={player.user.rating} />
                        )}
                        {player.flagged && (
                          <span className="px-1.5 py-0.5 text-[10px] rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Flagged
                          </span>
                        )}
                      </div>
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
            disabled={isRematching}
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold font-mono hover:from-cyan-400 hover:to-blue-500 shadow-lg shadow-cyan-500/20 transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {isRematching ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            Play Again
          </button>

          <button
            onClick={handleCopyResult}
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold font-mono hover:bg-slate-800 hover:border-slate-600 transition-all active:scale-[0.98]"
          >
            <Share2 className="w-4 h-4" />
            {copied ? 'Copied! 🎉' : 'Copy Result'}
          </button>

          {lastRaceScoreId && (
            <Link
              href={`/replay/${lastRaceScoreId}`}
              className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-purple-600/20 border border-purple-500/40 text-purple-200 font-bold font-mono hover:bg-purple-600/30 transition-all"
            >
              <Play className="w-4 h-4 fill-current" /> Watch Replay
            </Link>
          )}

          {lastRaceScoreId && currentPlayer?.userId && !room.isCustom && (
            <ChallengeShareButton scoreId={lastRaceScoreId} />
          )}

          <Link
            href="/leaderboard"
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold font-mono hover:bg-slate-800 hover:border-slate-600 transition-all"
          >
            <Trophy className="w-4 h-4 text-amber-400" /> Leaderboard
          </Link>
        </div>

        {currentPlayer && (
          <ChatPanel
            roomId={room.id}
            currentPlayerId={currentPlayer.id}
            players={room.players}
            isRacing={false}
            onReportTarget={setReportTarget}
          />
        )}

        {currentPlayer && (
          <ReportModal
            roomId={room.id}
            reporterPlayerId={currentPlayer.id}
            target={reportTarget}
            onClose={() => setReportTarget(null)}
          />
        )}

        {/* Save Custom Text (for logged-in users on custom rooms) */}
        {room.isCustom && currentPlayer?.userId && (
          <div className="p-4 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] flex flex-col sm:flex-row items-center gap-3">
            <input
              type="text"
              value={savedTextTitle}
              onChange={(e) => setSavedTextTitle(e.target.value)}
              placeholder="Title for this custom text..."
              maxLength={40}
              className="flex-1 w-full px-3.5 py-2.5 rounded-xl bg-[#0F0F0F] border border-[#2A2A2A] text-white font-mono text-xs"
            />
            <button
              type="button"
              disabled={saveTextState === 'saving' || saveTextState === 'saved' || savedTextTitle.trim().length < 2}
              onClick={async () => {
                setSaveTextState('saving');
                setSaveTextError('');
                try {
                  const res = await fetch('/api/custom-texts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      title: savedTextTitle.trim(),
                      text: room.paragraph,
                    }),
                  });
                  const d = await res.json();
                  if (!res.ok) throw new Error(d.error || 'Failed to save');
                  setSaveTextState('saved');
                } catch (err) {
                  setSaveTextState('error');
                  setSaveTextError(err instanceof Error ? err.message : 'Failed to save');
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold disabled:opacity-50 shrink-0"
            >
              {saveTextState === 'saved'
                ? 'Saved to your texts!'
                : saveTextState === 'saving'
                  ? 'Saving...'
                  : 'Save this text'}
            </button>
            {saveTextError && (
              <p className="text-xs font-mono text-rose-400">{saveTextError}</p>
            )}
          </div>
        )}

        {/* Local Player Keyboard Accuracy Heatmap */}
        {lastRaceKeyStats && Object.keys(lastRaceKeyStats).length > 0 && (
          <KeyHeatmap keyStats={lastRaceKeyStats} title="Your Race Keyboard Heatmap" />
        )}
      </div>
    </main>
  );
}
