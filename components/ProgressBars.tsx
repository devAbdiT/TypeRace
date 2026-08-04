'use client';

import React from 'react';
import { Player } from '@/types';

interface ProgressBarsProps {
  players: Player[];
  currentPlayerId?: string;
}

export default function ProgressBars({ players, currentPlayerId }: ProgressBarsProps) {
  return (
    <div className="w-full space-y-4">
      {players.map((player) => {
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
                <span className={`font-semibold ${isCurrent ? 'text-cyan-400' : 'text-slate-200'}`}>
                  {player.name} {isCurrent && '(You)'}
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
                  Acc: <strong className="text-slate-100">{Math.round(player.accuracy)}%</strong>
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
                style={{ width: `${Math.min(100, Math.max(0, player.progress))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
