'use client';

import React, { useState } from 'react';
import type { KeyStatsMap } from '@/lib/validation';

interface KeyHeatmapProps {
  keyStats: KeyStatsMap;
  title?: string;
}

const QWERTY_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
  [' '],
];

function getNormalizedKeyStat(keyStats: KeyStatsMap, keyChar: string) {
  if (keyChar === ' ') {
    return keyStats[' '] ?? null;
  }
  const lower = keyStats[keyChar];
  const upper = keyStats[keyChar.toUpperCase()];
  if (!lower && !upper) return null;
  return {
    hits: (lower?.hits ?? 0) + (upper?.hits ?? 0),
    misses: (lower?.misses ?? 0) + (upper?.misses ?? 0),
    totalMs: (lower?.totalMs ?? 0) + (upper?.totalMs ?? 0),
  };
}

export default function KeyHeatmap({
  keyStats,
  title = 'Keyboard Accuracy Heatmap',
}: KeyHeatmapProps) {
  const [hoveredKey, setHoveredKey] = useState<{
    label: string;
    hits: number;
    misses: number;
    accuracy: number;
    avgMs: number;
  } | null>(null);

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="font-mono text-sm uppercase tracking-wider text-slate-300 font-bold">
          {title}
        </h3>
        <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-emerald-500/40 border border-emerald-500/60" />
            &gt;98%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-amber-500/40 border border-amber-500/60" />
            90–98%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-rose-500/40 border border-rose-500/60" />
            &lt;90%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-[#252525] border border-[#333333]" />
            Unused
          </span>
        </div>
      </div>

      {/* QWERTY Grid */}
      <div className="space-y-1.5 overflow-x-auto pb-1">
        {QWERTY_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1.5 min-w-[320px]">
            {row.map((keyChar) => {
              const stat = getNormalizedKeyStat(keyStats, keyChar);
              const total = stat ? stat.hits + stat.misses : 0;
              const accuracy = total > 0 && stat ? (stat.hits / total) * 100 : null;
              const avgMs = total > 0 && stat ? Math.round(stat.totalMs / total) : 0;
              const label = keyChar === ' ' ? 'SPACE' : keyChar.toUpperCase();

              let colorClass =
                'bg-[#141414] border-[#2A2A2A] text-slate-500 hover:border-slate-600';
              if (accuracy !== null) {
                if (accuracy > 98) {
                  colorClass =
                    'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30';
                } else if (accuracy >= 90) {
                  colorClass =
                    'bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30';
                } else {
                  colorClass =
                    'bg-rose-500/20 border-rose-500/50 text-rose-300 hover:bg-rose-500/30';
                }
              }

              const tooltipText =
                accuracy !== null && stat
                  ? `${label}: ${stat.hits} hits, ${stat.misses} misses (${accuracy.toFixed(1)}%, ${avgMs}ms avg)`
                  : `${label}: unused`;

              return (
                <button
                  key={keyChar}
                  type="button"
                  title={tooltipText}
                  onMouseEnter={() => {
                    if (accuracy !== null && stat) {
                      setHoveredKey({
                        label,
                        hits: stat.hits,
                        misses: stat.misses,
                        accuracy: Number(accuracy.toFixed(1)),
                        avgMs,
                      });
                    } else {
                      setHoveredKey(null);
                    }
                  }}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`${
                    keyChar === ' ' ? 'w-44 sm:w-56' : 'w-8 sm:w-10'
                  } h-9 sm:h-10 rounded-lg border border-b-2 font-mono text-xs font-bold flex items-center justify-center transition-colors ${colorClass}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Live Hover Info Strip */}
      <div className="h-5 text-center font-mono text-xs text-slate-400">
        {hoveredKey ? (
          <span>
            Key <strong className="text-white">{hoveredKey.label}</strong>: {hoveredKey.hits} hits ·{' '}
            {hoveredKey.misses} misses ·{' '}
            <strong className="text-blue-400">{hoveredKey.accuracy}%</strong> ·{' '}
            {hoveredKey.avgMs}ms avg
          </span>
        ) : (
          <span className="text-slate-600">Hover any key to inspect hits, misses &amp; speed</span>
        )}
      </div>
    </div>
  );
}
