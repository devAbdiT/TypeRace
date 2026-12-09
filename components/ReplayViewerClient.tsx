'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { interpolateReplayCursor } from '@/lib/replay';
import { formatModeLabel } from '@/lib/modes';
import type { KeyStatsMap, ReplaySample } from '@/lib/validation';
import KeyHeatmap from '@/components/KeyHeatmap';
import { Play, Pause, RotateCcw, Share2, Check, ArrowLeft, Zap, Target, Clock } from 'lucide-react';

interface ReplayViewerClientProps {
  scoreId: string;
  username: string;
  wpm: number;
  accuracy: number;
  timeTaken: number;
  mode: string;
  paragraphLength: number;
  createdAt: string;
  samples: ReplaySample[];
  keyStats: KeyStatsMap | null;
}

export default function ReplayViewerClient({
  username,
  wpm,
  accuracy,
  timeTaken,
  mode,
  paragraphLength,
  createdAt,
  samples,
  keyStats,
}: ReplayViewerClientProps) {
  const totalMs =
    samples.length > 0 ? Math.max(samples[samples.length - 1][0], 100) : Math.round(timeTaken * 1000);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [currentMs, setCurrentMs] = useState(0);
  const [copied, setCopied] = useState(false);

  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isPlaying) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const prev = lastTickRef.current ?? now;
      lastTickRef.current = now;
      const dt = (now - prev) * speed;

      setCurrentMs((cur) => {
        const next = cur + dt;
        if (next >= totalMs) {
          setIsPlaying(false);
          return totalMs;
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, totalMs]);

  const cursor = interpolateReplayCursor(samples, currentMs);
  const maxCursor =
    samples.length > 0
      ? Math.max(paragraphLength, samples[samples.length - 1][1], 1)
      : Math.max(paragraphLength, 1);
  const progressPct = Math.min(100, Math.max(0, (cursor / maxCursor) * 100));

  const currentSec = (currentMs / 1000).toFixed(1);
  const totalSec = (totalMs / 1000).toFixed(1);

  const handleRestart = () => {
    setCurrentMs(0);
    setIsPlaying(true);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="w-full max-w-4xl space-y-6 z-10 pb-16">
      <Link
        href="/"
        className="inline-flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Lobby
      </Link>

      {/* Replay Header */}
      <section className="p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 font-mono text-xs font-bold">
              Replay
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 font-mono text-xs font-bold">
              {formatModeLabel(mode)}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-mono text-white">
            {username}&apos;s Run
          </h1>
          <p className="font-mono text-xs text-slate-400">
            Recorded{' '}
            {new Date(createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
        </div>

        <div className="flex items-center gap-4 font-mono">
          <div className="text-right">
            <p className="text-[10px] uppercase text-slate-500 flex items-center justify-end gap-1">
              <Zap className="w-3 h-3 text-blue-400" /> WPM
            </p>
            <p className="text-2xl font-black text-blue-400">{wpm}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase text-slate-500 flex items-center justify-end gap-1">
              <Target className="w-3 h-3 text-emerald-400" /> Acc
            </p>
            <p className="text-2xl font-black text-emerald-400">{accuracy.toFixed(1)}%</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase text-slate-500 flex items-center justify-end gap-1">
              <Clock className="w-3 h-3 text-slate-400" /> Time
            </p>
            <p className="text-2xl font-black text-slate-200">{timeTaken.toFixed(1)}s</p>
          </div>
        </div>
      </section>

      {/* Animated Playback Stage */}
      <section className="p-6 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl space-y-6">
        <div className="p-4 rounded-xl bg-[#141414] border border-[#2A2A2A] space-y-2.5">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="font-bold text-white">{username}</span>
            <span className="text-blue-400 font-bold">
              {Math.round(cursor)} / {maxCursor} chars ({Math.round(progressPct)}%)
            </span>
          </div>
          <div className="w-full h-3 bg-[#0F0F0F] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Scrubber */}
        <div className="space-y-1.5">
          <input
            type="range"
            min={0}
            max={totalMs}
            value={Math.min(currentMs, totalMs)}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentMs(Number(e.target.value));
            }}
            aria-label="Replay timeline scrubber"
            className="w-full accent-blue-500 cursor-pointer"
          />
          <div className="flex justify-between font-mono text-xs text-slate-400">
            <span>{currentSec}s</span>
            <span>{totalSec}s</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (currentMs >= totalMs) setCurrentMs(0);
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold transition-all"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#252525] hover:bg-[#303030] border border-[#333333] text-slate-200 font-mono text-xs font-bold transition-all"
            >
              <RotateCcw className="w-4 h-4" /> Restart
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#141414] border border-[#2A2A2A] font-mono text-xs">
              {([0.5, 1, 2] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    speed === s
                      ? 'bg-purple-600 text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#252525] hover:bg-[#303030] border border-[#333333] text-slate-200 font-mono text-xs font-bold transition-all"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Share'}
            </button>
          </div>
        </div>
      </section>

      {keyStats && Object.keys(keyStats).length > 0 && (
        <KeyHeatmap keyStats={keyStats} title="Key Accuracy Heatmap for This Run" />
      )}
    </div>
  );
}
