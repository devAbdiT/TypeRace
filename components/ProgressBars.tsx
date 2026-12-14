'use client';

import React, { useEffect, useState } from 'react';
import { getPusherClient } from '@/lib/pusher';
import { Player } from '@/types';
import { Trophy, Zap, Crown } from 'lucide-react';
import TierBadge from '@/components/TierBadge';

export interface GhostProgress {
  name: string;
  progress: number;
  wpm: number;
  deltaSec?: number | null;
}

interface ProgressBarsProps {
  roomId: string;
  initialPlayers: Player[];
  currentPlayerId?: string;
  hostId?: string | null;
  ghost?: GhostProgress | null;
  activeEmotes?: Record<string, string>;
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

// Each player gets a stable color based on their position in the initial list
const PLAYER_COLORS = [
  { bar: 'from-blue-500 to-blue-400',   ring: 'ring-blue-500',   text: 'text-blue-400'   },
  { bar: 'from-green-500 to-emerald-400', ring: 'ring-green-500', text: 'text-green-400' },
  { bar: 'from-purple-500 to-violet-400', ring: 'ring-purple-500', text: 'text-purple-400' },
  { bar: 'from-orange-500 to-amber-400',  ring: 'ring-orange-500', text: 'text-orange-400' },
  { bar: 'from-pink-500 to-rose-400',     ring: 'ring-pink-500',   text: 'text-pink-400'   },
  { bar: 'from-yellow-500 to-yellow-400', ring: 'ring-yellow-500', text: 'text-yellow-400' },
  { bar: 'from-red-500 to-red-400',       ring: 'ring-red-500',    text: 'text-red-400'    },
  { bar: 'from-cyan-500 to-cyan-400',     ring: 'ring-cyan-500',   text: 'text-cyan-400'   },
];

export default function ProgressBars({
  roomId,
  initialPlayers,
  currentPlayerId,
  hostId,
  ghost = null,
  activeEmotes = {},
}: ProgressBarsProps) {
  const [overrides, setOverrides] = useState<Record<string, Partial<Player>>>({});
  const [currentHostId, setCurrentHostId] = useState(hostId);

  // Stable color map keyed by playerId (preserves colors as players join/leave)
  const colorMap = Object.fromEntries(
    initialPlayers.map((p, i) => [p.id, PLAYER_COLORS[i % PLAYER_COLORS.length]])
  );

  const players = initialPlayers.map((p) => ({
    ...p,
    ...(overrides[p.id] ?? {}),
  }));

  useEffect(() => {
    if (!roomId) return;

    const pusher = getPusherClient();
    const channel = pusher.subscribe(`presence-room-${roomId}`);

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
      setOverrides((prev) => ({
        ...prev,
        [newPlayer.id]: {
          ...(prev[newPlayer.id] ?? {}),
          ...newPlayer,
          connected: true,
        },
      }));
    };

    const handlePlayerReconnected = (payload: { player: Player }) => {
      setOverrides((prev) => ({
        ...prev,
        [payload.player.id]: {
          ...(prev[payload.player.id] ?? {}),
          ...payload.player,
          connected: true,
        },
      }));
    };

    const handleMemberAdded = (member: { id: string }) => {
      setOverrides((prev) => ({
        ...prev,
        [member.id]: {
          ...(prev[member.id] ?? {}),
          connected: true,
        },
      }));
    };

    const handleMemberRemoved = (member: { id: string }) => {
      setOverrides((prev) => ({
        ...prev,
        [member.id]: {
          ...(prev[member.id] ?? {}),
          connected: false,
        },
      }));
    };

    const handleHostChanged = (payload: { hostId: string }) => {
      setCurrentHostId(payload.hostId);
    };

    channel.bind('progress-update', handleProgressUpdate);
    channel.bind('player-finished', handlePlayerFinished);
    channel.bind('player-joined', handlePlayerJoined);
    channel.bind('player-reconnected', handlePlayerReconnected);
    channel.bind('host-changed', handleHostChanged);
    channel.bind('pusher:member_added', handleMemberAdded);
    channel.bind('pusher:member_removed', handleMemberRemoved);

    return () => {
      channel.unbind('progress-update', handleProgressUpdate);
      channel.unbind('player-finished', handlePlayerFinished);
      channel.unbind('player-joined', handlePlayerJoined);
      channel.unbind('player-reconnected', handlePlayerReconnected);
      channel.unbind('host-changed', handleHostChanged);
      channel.unbind('pusher:member_added', handleMemberAdded);
      channel.unbind('pusher:member_removed', handleMemberRemoved);
      pusher.unsubscribe(`presence-room-${roomId}`);
    };
  }, [roomId]);

  // Sort: finished first (by rank), then by progress desc
  const sorted = [...players].sort((a, b) => {
    if (a.status === 'FINISHED' && b.status !== 'FINISHED') return -1;
    if (b.status === 'FINISHED' && a.status !== 'FINISHED') return 1;
    return b.progress - a.progress;
  });

  // The player in front is the leader (index 0 after sort)
  const leaderId = sorted[0]?.id;

  return (
    <div className="w-full space-y-2">
      {ghost && (
        <div className="p-3.5 rounded-xl border border-dashed border-purple-500/40 bg-[#1A1A1A]/70 opacity-75 transition-all">
          <div className="flex items-center justify-between mb-2 font-mono text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="shrink-0">👻</span>
              <span className="font-semibold text-purple-300 truncate">{ghost.name}</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30 rounded-full">
                Ghost
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-slate-400">
              <span>
                <strong className="text-purple-300">{ghost.wpm}</strong> WPM
              </span>
            </div>
          </div>
          <div className="relative w-full h-2 bg-[#0F0F0F] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-500 to-fuchsia-400 opacity-75"
              style={{ width: `${Math.min(100, Math.max(0, ghost.progress))}%` }}
            />
          </div>
        </div>
      )}

      {sorted.map((player) => {
        const isCurrent = player.id === currentPlayerId;
        const isLeader = player.id === leaderId && player.progress > 0;
        const isFinished = player.status === 'FINISHED' || player.progress >= 100;
        const isDisconnected = player.connected === false;
        const colors = colorMap[player.id] ?? PLAYER_COLORS[0];

        return (
          <div
            key={player.id}
            className={`relative p-3.5 rounded-xl border transition-all duration-300 ${
              isDisconnected ? 'opacity-60 grayscale-[40%]' : ''
            } ${
              isCurrent
                ? `bg-[#1A1A1A] border-[#2A2A2A] ring-2 ${colors.ring} ring-offset-1 ring-offset-[#0F0F0F]`
                : 'bg-[#1A1A1A] border-[#2A2A2A]'
            }`}
          >
            {activeEmotes[player.id] && (
              <span className="absolute -top-3 right-3 px-2 py-0.5 rounded-full bg-[#121212] border border-blue-500/40 text-base shadow-lg animate-bounce z-10">
                {activeEmotes[player.id]}
              </span>
            )}
            {/* Name row */}
            <div className="flex items-center justify-between mb-2 font-mono text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {/* Leader badge */}
                {isLeader && !isFinished && !isDisconnected && (
                  <span className="leader-bounce text-yellow-400" title="Leading!">
                    <Zap className="w-3 h-3 inline" />
                  </span>
                )}
                {isFinished && <Trophy className="w-3 h-3 text-amber-400 shrink-0" />}

                <span
                  className={`font-semibold truncate flex items-center gap-1 ${
                    isCurrent ? colors.text : 'text-slate-200'
                  }`}
                >
                  {player.name}
                  {player.id === currentHostId && (
                    <span title="Host" className="inline-flex items-center">
                      <Crown className="w-3 h-3 text-amber-400 fill-amber-400" />
                    </span>
                  )}
                  {player.user && <TierBadge rating={player.user.rating} />}
                  {isCurrent && <span className="text-slate-500 font-normal ml-1">(you)</span>}
                </span>

                {isDisconnected && (
                  <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    Disconnected
                  </span>
                )}

                {isFinished && (
                  <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-green-500/15 text-green-400 border border-green-500/30 rounded-full">
                    Done
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0 ml-2 text-slate-400">
                <span><strong className="text-slate-200">{player.wpm}</strong> WPM</span>
                <span className="hidden sm:inline">
                  <strong className="text-slate-200">{Math.round(player.accuracy)}</strong>%
                </span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="relative w-full h-2 bg-[#0F0F0F] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ease-out ${
                  isFinished ? 'from-green-500 to-emerald-400' : colors.bar
                }`}
                style={{ width: `${Math.min(100, Math.max(0, player.progress))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
