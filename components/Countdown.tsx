'use client';

import React, { useEffect, useState, useRef } from 'react';

interface CountdownProps {
  seconds?: number;
  startedAt?: string | Date | null;
  onComplete: () => void;
  muted?: boolean;
}

function playBeep(frequency: number, duration: number) {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // AudioContext may be blocked before a user gesture — silent fail
  }
}

export default function Countdown({
  seconds = 3,
  startedAt,
  onComplete,
  muted = false,
}: CountdownProps) {
  const [count, setCount] = useState(() => {
    if (startedAt) {
      const elapsed = Date.now() - new Date(startedAt).getTime();
      if (elapsed >= 3500) return 0;
      return Math.max(1, Math.ceil((3500 - elapsed) / 1000));
    }
    return seconds;
  });
  // key forces re-mount of the animated div each second so the CSS animation replays
  const [animKey, setAnimKey] = useState(0);
  const stableOnComplete = useRef(onComplete);
  useEffect(() => {
    stableOnComplete.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (count < 0) {
      stableOnComplete.current();
      return;
    }

    if (!muted) {
      if (count > 0) playBeep(440 + count * 80, 0.12);
      else playBeep(880, 0.25); // "GO!" tone
    }

    if (count === 0) {
      // let "GO!" display for one tick then fire onComplete
      const t = setTimeout(() => {
        setCount((c) => c - 1);
      }, 800);
      return () => clearTimeout(t);
    }

    const t = setTimeout(() => {
      setCount((c) => c - 1);
      setAnimKey((k) => k + 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [count, muted]);

  const isGo = count === 0;

  return (
    // Full-screen overlay with backdrop blur
    <div
      data-testid="countdown-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0B0D]/85 backdrop-blur-md"
    >
      <div
        className={`pointer-events-none absolute h-72 w-72 rounded-full blur-3xl transition-colors duration-300 ${
          isGo ? 'bg-emerald-500/20' : 'bg-blue-500/20'
        }`}
      />
      <div
        key={animKey}
        className="relative animate-count-pop text-center select-none"
      >
        {isGo ? (
          <div className="text-7xl md:text-9xl font-black font-display text-emerald-400 drop-shadow-[0_0_45px_rgba(16,185,129,0.65)]">
            GO!
          </div>
        ) : (
          <div className="text-8xl md:text-[160px] font-black font-mono bg-gradient-to-b from-white via-sky-200 to-blue-400 bg-clip-text text-transparent drop-shadow-[0_0_60px_rgba(59,130,246,0.5)]">
            {count}
          </div>
        )}

        <p className="mt-4 font-mono text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">
          {isGo ? 'Race started!' : 'Get ready to type…'}
        </p>
      </div>
    </div>
  );
}
