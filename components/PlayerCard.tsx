'use client';

import React from 'react';
import { Player } from '@/types';
import { User, CheckCircle2, Clock, Crown } from 'lucide-react';
import TierBadge from '@/components/TierBadge';

interface PlayerCardProps {
  player: Player;
  isHost?: boolean;
}

export default function PlayerCard({ player, isHost = false }: PlayerCardProps) {
  const isFinished = player.status === 'FINISHED' || player.progress >= 100;
  const isDisconnected = player.connected === false;

  return (
    <div
      className={`flex items-center justify-between p-4 rounded-2xl border transition-all duration-300 ${
        isDisconnected ? 'opacity-50 grayscale-[50%]' : ''
      }`}
      style={{ backgroundColor: 'var(--bg-1)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center gap-3">
        <div
          className="p-2.5 rounded-xl text-sky-400 border"
          style={{ backgroundColor: 'var(--bg-2)', borderColor: 'var(--border)' }}
        >
          <User className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 className="font-semibold text-slate-100 font-mono">{player.name}</h4>
            {isHost && (
              <span title="Room Host" className="inline-flex items-center text-amber-400">
                <Crown className="w-3.5 h-3.5 fill-amber-400" />
              </span>
            )}
            {player.user && <TierBadge rating={player.user.rating} />}
          </div>
          <p className="text-xs text-slate-400">
            Joined {new Date(player.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isDisconnected ? (
          <span className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-amber-400 bg-amber-950/50 border border-amber-800/60 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" /> Disconnected
          </span>
        ) : isFinished ? (
          <span className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" /> Ready
          </span>
        ) : (
          <span className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-amber-400 bg-amber-950/50 border border-amber-800/60 rounded-full">
            <Clock className="w-3.5 h-3.5 animate-spin" /> Waiting
          </span>
        )}
      </div>
    </div>
  );
}
