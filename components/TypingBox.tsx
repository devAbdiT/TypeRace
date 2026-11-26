'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { KeyStatsMap } from '@/lib/validation';

export interface TypingBoxProps {
  paragraph: string;
  initialProgress?: number;
  initialStartTime?: number | null;
  onProgress: (progress: number, wpm: number) => void;
  onFinish: (
    wpm: number,
    errors: number,
    timeTaken: number,
    keyStats: KeyStatsMap
  ) => void;
  disabled: boolean;
  muted?: boolean;
}

// ─── Web Audio beeps ─────────────────────────────────────────────────────────
function playBeep(frequency: number, duration: number) {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Silently ignore — AudioContext may be blocked before user gesture
  }
}

export default function TypingBox({
  paragraph,
  initialProgress = 0,
  initialStartTime = null,
  onProgress,
  onFinish,
  disabled,
  muted = false,
}: TypingBoxProps) {
  const initialIndex = Math.min(
    paragraph.length,
    Math.max(0, Math.floor(((initialProgress || 0) / 100) * paragraph.length))
  );

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [mistakes, setMistakes] = useState<Set<number>>(() => new Set());
  const [startTime, setStartTime] = useState<number | null>(initialStartTime);
  const [currentWpm, setCurrentWpm] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pasteToast, setPasteToast] = useState(false);

  const currentIndexRef = useRef(initialIndex);
  const mistakesRef = useRef<Set<number>>(new Set());
  const startTimeRef = useRef<number | null>(initialStartTime);
  const lastKeystrokeAtRef = useRef<number | null>(null);
  const keyStatsRef = useRef<KeyStatsMap>({});
  const isFinishedRef = useRef(false);
  const onProgressRef = useRef(onProgress);
  const onFinishRef = useRef(onFinish);
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestProgressRef = useRef<{ progress: number; wpm: number }>({
    progress: initialProgress || 0,
    wpm: 0,
  });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { onProgressRef.current = onProgress; }, [onProgress]);
  useEffect(() => { onFinishRef.current = onFinish; }, [onFinish]);

  // Keystroke handling
  useEffect(() => {
    if (disabled || !paragraph) return;

    const calcWpm = (chars: number, startedAt: number) => {
      const mins = (Date.now() - startedAt) / 60000;
      return mins > 0 ? Math.round(chars / 5 / mins) : 0;
    };

    const scheduleProgress = (progress: number, wpm: number) => {
      latestProgressRef.current = { progress, wpm };
      if (progressTimerRef.current) return;
      progressTimerRef.current = setTimeout(() => {
        progressTimerRef.current = null;
        if (!isFinishedRef.current)
          onProgressRef.current(latestProgressRef.current.progress, latestProgressRef.current.wpm);
      }, 200);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isFinishedRef.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'Backspace' && e.key.length !== 1) return;
      if (e.key === ' ' || e.key === 'Backspace') e.preventDefault();

      if (e.key === 'Backspace') {
        if (currentIndexRef.current === 0) return;
        const prev = currentIndexRef.current - 1;
        currentIndexRef.current = prev;
        const next = new Set(mistakesRef.current);
        next.delete(prev);
        mistakesRef.current = next;
        setCurrentIndex(prev);
        setMistakes(next);
        const prog = (prev / paragraph.length) * 100;
        scheduleProgress(prog, startTimeRef.current ? calcWpm(prev, startTimeRef.current) : 0);
        return;
      }

      let t = startTimeRef.current;
      if (t === null) {
        t = Date.now();
        startTimeRef.current = t;
        setStartTime(t);
      }

      const idx = currentIndexRef.current;
      if (idx >= paragraph.length) return;

      const expectedChar = paragraph[idx];
      const now = Date.now();
      const deltaMs =
        lastKeystrokeAtRef.current !== null
          ? Math.min(5000, Math.max(0, now - lastKeystrokeAtRef.current))
          : 0;
      lastKeystrokeAtRef.current = now;

      const prevStat = keyStatsRef.current[expectedChar] ?? {
        hits: 0,
        misses: 0,
        totalMs: 0,
      };
      const correct = e.key === expectedChar;
      keyStatsRef.current[expectedChar] = {
        hits: prevStat.hits + (correct ? 1 : 0),
        misses: prevStat.misses + (correct ? 0 : 1),
        totalMs: prevStat.totalMs + deltaMs,
      };

      let nextMistakes = mistakesRef.current;

      if (!correct) {
        nextMistakes = new Set(mistakesRef.current);
        nextMistakes.add(idx);
        mistakesRef.current = nextMistakes;
        setMistakes(nextMistakes);
        if (!muted) playBeep(200, 0.1);
      } else {
        if (!muted) playBeep(800, 0.05);
      }

      const nextIdx = idx + 1;
      currentIndexRef.current = nextIdx;
      setCurrentIndex(nextIdx);

      const progress = (nextIdx / paragraph.length) * 100;
      const wpm = calcWpm(nextIdx, t);

      if (nextIdx === paragraph.length) {
        isFinishedRef.current = true;
        if (progressTimerRef.current) { clearTimeout(progressTimerRef.current); progressTimerRef.current = null; }
        const timeTaken = Number(((Date.now() - t) / 1000).toFixed(2));
        const finalWpm = Math.round(nextIdx / 5 / Math.max(timeTaken / 60, 1 / 60));
        setCurrentWpm(finalWpm);
        setElapsedSeconds(Math.floor(timeTaken));
        onProgressRef.current(100, finalWpm);
        onFinishRef.current(finalWpm, nextMistakes.size, timeTaken, keyStatsRef.current);
        if (!muted) playBeep(1200, 0.3);
        return;
      }

      scheduleProgress(progress, wpm);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paragraph, disabled, muted]);

  // Live WPM ticker
  useEffect(() => {
    if (disabled || startTime === null || currentIndex >= paragraph.length) return;
    const id = setInterval(() => {
      const mins = (Date.now() - startTime) / 60000;
      setCurrentWpm(mins > 0 ? Math.round(currentIndexRef.current / 5 / mins) : 0);
      setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [startTime, disabled, currentIndex, paragraph.length]);

  // Paste blocker
  useEffect(() => {
    if (disabled) return;
    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      setPasteToast(true);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => { setPasteToast(false); toastTimerRef.current = null; }, 2500);
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [disabled]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const isFinished = currentIndex >= paragraph.length;
  const accuracy = currentIndex > 0
    ? Math.round(((currentIndex - mistakes.size) / currentIndex) * 100)
    : 100;

  return (
    <div className="w-full space-y-3 relative">
      {/* Paste toast */}
      {pasteToast && (
        <div
          role="alert"
          className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-red-950/95 border border-red-500/60 text-red-100 font-mono text-sm shadow-2xl animate-bounce"
        >
          No pasting allowed! 😄
        </div>
      )}

      {/* Paragraph display */}
      <div
        tabIndex={0}
        onPaste={(e) => e.preventDefault()}
        className="p-5 md:p-7 rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A] shadow-xl min-h-[130px] text-lg md:text-xl leading-relaxed tracking-wide select-none outline-none focus:border-blue-500/50"
        style={{ fontFamily: 'var(--font-jetbrains-mono, monospace)' }}
      >
        {paragraph.split('').map((char, index) => {
          const isCursor = index === currentIndex && !disabled && !isFinished;
          if (index < currentIndex) {
            return mistakes.has(index)
              ? <span key={index} className="text-red-400 underline decoration-red-500 decoration-2">{char}</span>
              : <span key={index} className="text-green-400">{char}</span>;
          }
          if (isCursor) {
            return (
              <span key={index} className="relative">
                <span className="absolute -left-[1px] top-0 bottom-0 w-0.5 bg-blue-400 typing-cursor" />
                <span className="text-slate-300">{char}</span>
              </span>
            );
          }
          return <span key={index} className="text-slate-500">{char}</span>;
        })}
      </div>

      {/* Stats pills */}
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
        <span className="px-3 py-1.5 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] text-slate-300">
          ⏱️ <strong className="text-white">{elapsedSeconds}s</strong>
        </span>
        <span className="px-3 py-1.5 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] text-slate-300">
          ⚡ <strong className="text-blue-400">{currentWpm} WPM</strong>
        </span>
        <span className="px-3 py-1.5 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] text-slate-300">
          🎯 <strong className="text-green-400">{accuracy}%</strong>
        </span>
        <span className="px-3 py-1.5 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] text-slate-300">
          ❌ <strong className="text-red-400">{mistakes.size}</strong>
        </span>
        {!disabled && !isFinished && (
          <span className="ml-auto text-slate-600 italic">
            just start typing…
          </span>
        )}
        {isFinished && (
          <span className="ml-auto text-green-400 font-semibold">Finished! 🏁</span>
        )}
      </div>
    </div>
  );
}
