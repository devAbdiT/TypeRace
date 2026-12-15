'use client';

import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';

const SAMPLE_TEXT = 'Clean code reads like well-written prose and ships faster.';

const RACERS = [
  { name: 'Dawit', color: 'from-blue-500 to-cyan-400', text: 'text-blue-400', speed: 2.3 },
  { name: 'Sara', color: 'from-emerald-500 to-teal-400', text: 'text-emerald-400', speed: 1.9 },
  { name: 'Abdi', color: 'from-purple-500 to-fuchsia-400', text: 'text-purple-400', speed: 1.6 },
];

export default function HeroPreview() {
  const [tick, setTick] = useState(28);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const id = setInterval(() => {
      if (document.hidden) return;
      setTick((t) => (t >= 108 ? 0 : t + 1));
    }, 120);

    return () => clearInterval(id);
  }, []);

  const leaderProgress = Math.min(100, Math.round(tick * 1.15));
  const typedCount = Math.min(
    SAMPLE_TEXT.length,
    Math.floor((leaderProgress / 100) * SAMPLE_TEXT.length)
  );

  return (
    <div
      aria-hidden="true"
      className="w-full rounded-2xl border border-[var(--border)] bg-[#11151e]/95 p-5 sm:p-6 shadow-2xl space-y-5 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between text-xs font-mono">
        <span className="inline-flex items-center gap-2 text-emerald-400 font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          LIVE MATCH PREVIEW
        </span>
        <span className="text-slate-400">Classic · Ranked</span>
      </div>

      {/* Simulated typing snippet */}
      <div className="p-4 rounded-xl bg-[#090b10] border border-[#252e40] font-mono text-sm sm:text-base leading-relaxed">
        <span className="text-emerald-400">{SAMPLE_TEXT.slice(0, typedCount)}</span>
        <span className="inline-block w-0.5 h-4 bg-blue-400 align-middle mx-0.5" />
        <span className="text-slate-500">{SAMPLE_TEXT.slice(typedCount)}</span>
      </div>

      {/* Simulated racer progress bars */}
      <div className="space-y-3">
        {RACERS.map((racer, idx) => {
          const pct = Math.min(100, Math.round((tick * racer.speed) / 2.2));
          const wpm = Math.round(82 + idx * 11 + (pct % 9));
          return (
            <div key={racer.name} className="space-y-1.5 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className={`font-bold flex items-center gap-1.5 ${racer.text}`}>
                  {idx === 0 && <Zap className="w-3 h-3 text-amber-400" />}
                  {racer.name}
                </span>
                <span className="text-slate-300">
                  <strong className="text-white">{wpm}</strong> WPM
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#090b10] overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${racer.color} transition-all duration-150`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
