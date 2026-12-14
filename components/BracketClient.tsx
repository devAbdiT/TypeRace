'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getPusherClient } from '@/lib/pusher';
import { Trophy, Eye, Check, Share2, ArrowLeft } from 'lucide-react';

interface EntryInfo {
  userId: string;
  username: string;
  seed: number | null;
  placement: number | null;
}

interface MatchInfo {
  id: string;
  round: number;
  slot: number;
  player1Id: string | null;
  player2Id: string | null;
  player1Ready: boolean;
  player2Ready: boolean;
  winnerId: string | null;
  roomId: string | null;
  status: string;
}

interface TournamentData {
  id: string;
  name: string;
  mode: string;
  status: string;
  currentRound: number;
  entries: EntryInfo[];
  matches: MatchInfo[];
}

export default function BracketClient({
  initialTournament,
  currentUserId,
}: {
  initialTournament: TournamentData;
  currentUserId: string | null;
}) {
  const [tournament, setTournament] = useState<TournamentData>(initialTournament);
  const [copied, setCopied] = useState(false);

  const refreshBracket = useCallback(async () => {
    try {
      const res = await fetch(`/api/tournaments/${tournament.id}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.tournament) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const t = data.tournament as any;
        setTournament({
          id: t.id,
          name: t.name,
          mode: t.mode,
          status: t.status,
          currentRound: t.currentRound,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          entries: t.entries.map((e: any) => ({
            userId: e.userId,
            username: e.user?.username || 'Racer',
            seed: e.seed,
            placement: e.placement,
          })),
          matches: t.matches,
        });
      }
    } catch {
      // Ignore transient errors
    }
  }, [tournament.id]);

  useEffect(() => {
    const pusher = getPusherClient();
    const channel = pusher.subscribe(`tournament-${tournament.id}`);
    channel.bind('bracket-updated', refreshBracket);
    return () => {
      channel.unbind('bracket-updated', refreshBracket);
      pusher.unsubscribe(`tournament-${tournament.id}`);
    };
  }, [tournament.id, refreshBracket]);

  const entryMap = new Map<string, EntryInfo>();
  tournament.entries.forEach((e) => entryMap.set(e.userId, e));

  const rounds = Array.from(new Set(tournament.matches.map((m) => m.round))).sort((a, b) => a - b);
  const podium = tournament.entries
    .filter((e) => e.placement && e.placement <= 3)
    .sort((a, b) => (a.placement ?? 99) - (b.placement ?? 99));

  const handleReady = async (matchId: string) => {
    await fetch(`/api/tournaments/${tournament.id}/matches/${matchId}/ready`, {
      method: 'POST',
    });
    await refreshBracket();
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full max-w-6xl z-10 space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/tournaments"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All Tournaments
          </Link>
          <h1 className="text-2xl font-black font-mono text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" />
            {tournament.name}
          </h1>
          <p className="font-mono text-xs text-slate-400">
            Status: <strong className="text-white">{tournament.status}</strong> · Mode:{' '}
            {tournament.mode}
          </p>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-slate-600 font-mono text-xs text-slate-200 inline-flex items-center gap-2 cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          {copied ? 'Link Copied!' : 'Share Bracket'}
        </button>
      </div>

      {/* Podium when finished */}
      {tournament.status === 'finished' && podium.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {podium.map((p) => (
            <div
              key={p.userId}
              className="p-5 rounded-2xl bg-[#1A1A1A] border border-amber-500/30 text-center font-mono space-y-1"
            >
              <div className="text-3xl">
                {p.placement === 1 ? '🥇' : p.placement === 2 ? '🥈' : '🥉'}
              </div>
              <div className="text-base font-black text-white">{p.username}</div>
              <div className="text-xs text-amber-300">Seed #{p.seed ?? '-'}</div>
            </div>
          ))}
        </div>
      )}

      {/* CSS Grid Bracket (one column per round) */}
      {rounds.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] text-center font-mono text-xs text-slate-400">
          {tournament.status === 'cancelled'
            ? 'This tournament was cancelled (fewer than 4 players registered).'
            : 'Bracket will be generated once registration closes and the tournament starts.'}
        </div>
      ) : (
        <div
          className="grid gap-6 overflow-x-auto pb-4"
          style={{ gridTemplateColumns: `repeat(${rounds.length}, minmax(240px, 1fr))` }}
        >
          {rounds.map((r) => {
            const roundMatches = tournament.matches.filter((m) => m.round === r);
            const roundLabel =
              r === rounds[rounds.length - 1]
                ? 'Final'
                : r === rounds[rounds.length - 2]
                  ? 'Semifinals'
                  : `Round ${r}`;

            return (
              <div key={r} className="space-y-4">
                <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400 font-bold text-center">
                  {roundLabel}
                </h2>
                <div className="space-y-4 flex flex-col justify-around h-full">
                  {roundMatches.map((m) => {
                    const p1 = m.player1Id ? entryMap.get(m.player1Id) : null;
                    const p2 = m.player2Id ? entryMap.get(m.player2Id) : null;
                    const isParticipant =
                      currentUserId &&
                      (m.player1Id === currentUserId || m.player2Id === currentUserId);
                    const alreadyReady =
                      (m.player1Id === currentUserId && m.player1Ready) ||
                      (m.player2Id === currentUserId && m.player2Ready);

                    return (
                      <div
                        key={m.id}
                        className="p-3.5 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-2 font-mono text-xs relative"
                      >
                        <div className="flex items-center justify-between text-[10px] text-slate-500 uppercase">
                          <span>Match {m.slot}</span>
                          <span
                            className={
                              m.status === 'racing'
                                ? 'text-rose-400 font-bold'
                                : m.status === 'done'
                                  ? 'text-emerald-400'
                                  : 'text-slate-400'
                            }
                          >
                            {m.status === 'racing' ? 'LIVE' : m.status}
                          </span>
                        </div>

                        {[p1, p2].map((player, idx) => {
                          const isWinner = Boolean(player && m.winnerId === player.userId);
                          return (
                            <div
                              key={idx}
                              className={`flex items-center justify-between px-2.5 py-2 rounded-lg border ${
                                isWinner
                                  ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200 font-bold'
                                  : 'bg-[#121212] border-[#242424] text-slate-300'
                              }`}
                            >
                              <span className="truncate">
                                {player ? (
                                  <>
                                    <span className="text-slate-500 mr-1.5">
                                      [{player.seed ?? '-'}]
                                    </span>
                                    {player.username}
                                  </>
                                ) : (
                                  <span className="text-slate-600 italic">TBD / Bye</span>
                                )}
                              </span>
                              {isWinner && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            </div>
                          );
                        })}

                        {m.status === 'ready' && isParticipant && !alreadyReady && (
                          <button
                            type="button"
                            onClick={() => handleReady(m.id)}
                            className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                          >
                            Press Ready
                          </button>
                        )}

                        {m.status === 'ready' && isParticipant && alreadyReady && (
                          <p className="text-[10px] text-amber-300 text-center">
                            Waiting for opponent...
                          </p>
                        )}

                        {m.status === 'racing' && m.roomId && (
                          <Link
                            href={`/watch/${m.roomId}`}
                            className="w-full py-2 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 font-bold flex items-center justify-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" /> Watch Live
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
