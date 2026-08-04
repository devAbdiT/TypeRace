'use client';

import React from 'react';
import { Player } from '@/types';
import { Trophy, Medal, Award } from 'lucide-react';

interface ResultsTableProps {
  players: Player[];
}

export default function ResultsTable({ players }: ResultsTableProps) {
  // Sort players by WPM descending, then accuracy descending
  const sortedPlayers = [...players].sort((a, b) => {
    if (b.wpm !== a.wpm) return b.wpm - a.wpm;
    return b.accuracy - a.accuracy;
  });

  const getRankBadge = (index: number) => {
    switch (index) {
      case 0:
        return (
          <div className="flex items-center gap-1 text-amber-400 font-bold">
            <Trophy className="w-5 h-5 text-amber-400" /> 1st
          </div>
        );
      case 1:
        return (
          <div className="flex items-center gap-1 text-slate-300 font-bold">
            <Medal className="w-5 h-5 text-slate-300" /> 2nd
          </div>
        );
      case 2:
        return (
          <div className="flex items-center gap-1 text-amber-600 font-bold">
            <Award className="w-5 h-5 text-amber-600" /> 3rd
          </div>
        );
      default:
        return <span className="font-mono text-slate-400 font-semibold">{index + 1}th</span>;
    }
  };

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-md shadow-2xl">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-800 bg-slate-950/60 font-mono text-xs uppercase tracking-wider text-slate-400">
            <th className="py-4 px-6">Rank</th>
            <th className="py-4 px-6">Player</th>
            <th className="py-4 px-6 text-right">WPM</th>
            <th className="py-4 px-6 text-right">Accuracy</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60 font-mono text-sm">
          {sortedPlayers.map((player, index) => (
            <tr
              key={player.id}
              className={`hover:bg-slate-800/40 transition-colors ${
                index === 0 ? 'bg-amber-950/10' : ''
              }`}
            >
              <td className="py-4 px-6">{getRankBadge(index)}</td>
              <td className="py-4 px-6 font-semibold text-slate-100">{player.name}</td>
              <td className="py-4 px-6 text-right font-bold text-cyan-400">{player.wpm} WPM</td>
              <td className="py-4 px-6 text-right text-teal-300">{Math.round(player.accuracy)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
