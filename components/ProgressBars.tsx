'use client';

import React, { useEffect, useState } from 'react';
import { getPusherClient } from '@/lib/pusher';
import { Player } from '@/types';
import { Trophy } from 'lucide-react';

interface ProgressBarsProps {
  roomId: string;
  initialPlayers: Player[];
  currentPlayerId?: string;
}

interface ProgressPayload {
  playerId: string;
  progress: number;
  wpm: number;
  accuracy: number;
  status?: string;
}

interface FinishedPayload {
  playerId: string;
  wpm: number;
  accuracy: number;
  rank: number;
  finishedAt: string;
}

export default function ProgressBars({
  roomId,
  initialPlayers,
  currentPlayerId,
}: ProgressBarsProps) {
  // Stores Pusher-sourced partial updates keyed by playerId.
  // We derive the display list in render by merging initialPlayers with this map —
  // no refs, no sync setState in effect body, no useMemo with stale deps.
  const [overrides, setOverrides] = useState<Record<string, Partial<Player>>>({});

  // Merge initialPlayers (from parent HTTP fetch) with live Pusher overrides.
  // This runs during render — purely derived, no extra state or effect needed.
  const players = initialPlayers.map((p) => ({
    ...p,
    ...(overrides[p.id] ?? {}),
  }));

  useEffect(() => {
    if (!roomId) return;

    const channelName = `room-${roomId}`;
    const pusher = getPusherClient();
    const channel = pusher.subscribe(channelName);

    // All setOverrides calls are inside Pusher event callbacks —
    // they fire asynchronously (not synchronously in the effect body),
    // so the react-hooks/set-state-in-effect rule is not triggered.
    const handleProgressUpdate = (payload: ProgressPayload) => {
      setOverrides((prev) => ({
        ...prev,
        [payload.playerId]: {
          progress: payload.progress,
          wpm: payload.wpm,
          accuracy: payload.accuracy,
          ...(payload.status ? { status: payload.status as Player['status'] } : {}),
        },
      }));
    };

    const handlePlayerFinished = (payload: FinishedPayload) => {
      setOverrides((prev) => ({
        ...prev,
        [payload.playerId]: {
          progress: 100,
          wpm: payload.wpm,
          accuracy: payload.accuracy,
          status: 'FINISHED' as Player['status'],
          finishedAt: payload.finishedAt,
        },
      }));
    };

    const handlePlayerJoined = (newPlayer: Player) => {
      // Parent room page already adds the player to initialPlayers via its own
      // Pusher subscription, so we only need to prime an empty override entry
      // so the merge loop picks them up on the next initialPlayers update.
      setOverrides((prev) => ({
        ...prev,
        [newPlayer.id]: prev[newPlayer.id] ?? {},
      }));
    };

    channel.bind('progress-update', handleProgressUpdate);
    channel.bind('player-finished', handlePlayerFinished);
    channel.bind('player-joined', handlePlayerJoined);

    return () => {
      channel.unbind('progress-update', handleProgressUpdate);
      channel.unbind('player-finished', handlePlayerFinished);
      channel.unbind('player-joined', handlePlayerJoined);
      pusher.unsubscribe(channelName);
    };
  }, [roomId]);

  const sorted = [...players].sort((a, b) => {
    if (a.status === 'FINISHED' && b.status !== 'FINISHED') return -1;
    if (b.status === 'FINISHED' && a.status !== 'FINISHED') return 1;
    return b.progress - a.progress;
  });

  return (
    <div className="w-full space-y-3">
      {sorted.map((player, idx) => {
        const isCurrent = player.id === currentPlayerId;
        const isFinished = player.status === 'FINISHED' || player.progress >= 100;

        return (
          <div
            key={player.id}
            className={`p-4 rounded-xl border transition-all duration-300 ${
              isCurrent
                ? 'bg-slate-900/90 border-cyan-500/50 shadow-lg shadow-cyan-500/5'
                : 'bg-slate-950/60 border-slate-800/80'
            }`}
          >
            <div className="flex justify-between items-center mb-2 font-mono text-sm">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 w-5 text-center">
                  {isFinished ? (
                    <Trophy className="w-3.5 h-3.5 text-amber-400 inline" />
                  ) : (
                    `#${idx + 1}`
                  )}
                </span>
                <span
                  className={`font-semibold ${isCurrent ? 'text-cyan-400' : 'text-slate-200'}`}
                >
                  {player.name}
                  {isCurrent && (
                    <span className="text-slate-500 font-normal"> (you)</span>
                  )}
                </span>
                {isFinished && (
                  <span className="px-2 py-0.5 text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full">
                    Finished 🏁
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4 text-xs">
                <span className="text-slate-400">
                  WPM: <strong className="text-slate-100">{player.wpm}</strong>
                </span>
                <span className="text-slate-400">
                  Acc:{' '}
                  <strong className="text-slate-100">
                    {Math.round(player.accuracy)}%
                  </strong>
                </span>
              </div>
            </div>

            <div className="relative w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div
                className={`h-full transition-all duration-300 ease-out rounded-full ${
                  isFinished
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : isCurrent
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-500'
                      : 'bg-gradient-to-r from-indigo-500 to-purple-500'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, player.progress))}%`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
