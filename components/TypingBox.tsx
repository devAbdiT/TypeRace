'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface TypingBoxProps {
  paragraph: string;
  onProgress: (progress: number, wpm: number) => void;
  onFinish: (wpm: number, errors: number, timeTaken: number) => void;
  disabled: boolean;
}

export default function TypingBox({
  paragraph,
  onProgress,
  onFinish,
  disabled,
}: TypingBoxProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mistakes, setMistakes] = useState<Set<number>>(() => new Set());
  const [startTime, setStartTime] = useState<number | null>(null);
  const [currentWpm, setCurrentWpm] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pasteToast, setPasteToast] = useState(false);

  // Refs keep mutable typing state fresh inside window event listeners and timers
  // without re-binding listeners on every keystroke.
  const currentIndexRef = useRef(0);
  const mistakesRef = useRef<Set<number>>(new Set());
  const startTimeRef = useRef<number | null>(null);
  const isFinishedRef = useRef(false);

  // Refs for latest callback props so timers/listeners always invoke fresh callbacks.
  const onProgressRef = useRef(onProgress);
  const onFinishRef = useRef(onFinish);

  // Refs for throttle and toast timers so we can cancel pending timeouts cleanly.
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestProgressRef = useRef<{ progress: number; wpm: number }>({
    progress: 0,
    wpm: 0,
  });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  // 1. Keystroke handling (keydown)
  useEffect(() => {
    if (disabled || !paragraph) return;

    const calculateLiveWpm = (charsTyped: number, startedAt: number) => {
      const elapsedMinutes = (Date.now() - startedAt) / 60000;
      if (elapsedMinutes <= 0) return 0;
      return Math.round(charsTyped / 5 / elapsedMinutes);
    };

    const scheduleThrottledProgress = (progress: number, wpm: number) => {
      latestProgressRef.current = { progress, wpm };
      if (progressTimerRef.current) return;

      progressTimerRef.current = setTimeout(() => {
        progressTimerRef.current = null;
        if (!isFinishedRef.current) {
          onProgressRef.current(
            latestProgressRef.current.progress,
            latestProgressRef.current.wpm
          );
        }
      }, 200);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isFinishedRef.current) return;

      // Ignore browser/OS shortcuts (Ctrl+V, Cmd+R, Alt+Tab, etc.)
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      // Ignore non-character control keys other than Backspace
      if (event.key !== 'Backspace' && event.key.length !== 1) return;

      // Prevent Spacebar or Backspace from scrolling/navigating the page
      if (event.key === ' ' || event.key === 'Backspace') {
        event.preventDefault();
      }

      if (event.key === 'Backspace') {
        if (currentIndexRef.current === 0) return;

        const prevIndex = currentIndexRef.current - 1;
        currentIndexRef.current = prevIndex;

        const nextMistakes = new Set(mistakesRef.current);
        nextMistakes.delete(prevIndex);
        mistakesRef.current = nextMistakes;

        setCurrentIndex(prevIndex);
        setMistakes(nextMistakes);

        const progress = (prevIndex / paragraph.length) * 100;
        const wpm = startTimeRef.current
          ? calculateLiveWpm(prevIndex, startTimeRef.current)
          : 0;
        scheduleThrottledProgress(progress, wpm);
        return;
      }

      // First printable keystroke starts the clock
      let activeStartTime = startTimeRef.current;
      if (activeStartTime === null) {
        activeStartTime = Date.now();
        startTimeRef.current = activeStartTime;
        setStartTime(activeStartTime);
      }

      const idx = currentIndexRef.current;
      if (idx >= paragraph.length) return;

      const isCorrect = event.key === paragraph[idx];
      let nextMistakes = mistakesRef.current;
      if (!isCorrect) {
        nextMistakes = new Set(mistakesRef.current);
        nextMistakes.add(idx);
        mistakesRef.current = nextMistakes;
        setMistakes(nextMistakes);
      }

      const nextIndex = idx + 1;
      currentIndexRef.current = nextIndex;
      setCurrentIndex(nextIndex);

      const progress = (nextIndex / paragraph.length) * 100;
      const wpm = calculateLiveWpm(nextIndex, activeStartTime);

      if (nextIndex === paragraph.length) {
        isFinishedRef.current = true;
        if (progressTimerRef.current) {
          clearTimeout(progressTimerRef.current);
          progressTimerRef.current = null;
        }

        const timeTaken = Number(
          ((Date.now() - activeStartTime) / 1000).toFixed(2)
        );
        const safeMinutes = Math.max(timeTaken / 60, 1 / 60);
        const finalWpm = Math.round(nextIndex / 5 / safeMinutes);

        setCurrentWpm(finalWpm);
        setElapsedSeconds(Math.floor(timeTaken));
        onProgressRef.current(100, finalWpm);
        onFinishRef.current(finalWpm, nextMistakes.size, timeTaken);
        return;
      }

      scheduleThrottledProgress(progress, wpm);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [paragraph, disabled]);

  // 2. Update live WPM and elapsed time every 1000ms while typing
  useEffect(() => {
    const isFinished = currentIndex >= paragraph.length;
    if (disabled || startTime === null || isFinished) return;

    const interval = setInterval(() => {
      const elapsedMs = Date.now() - startTime;
      const elapsedMinutes = elapsedMs / 60000;
      const wpm =
        elapsedMinutes > 0
          ? Math.round(currentIndexRef.current / 5 / elapsedMinutes)
          : 0;

      setCurrentWpm(wpm);
      setElapsedSeconds(Math.floor(elapsedMs / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [startTime, disabled, currentIndex, paragraph.length]);

  // 3. Block pasting anywhere while racing and show toast warning
  useEffect(() => {
    if (disabled) return;

    const handlePaste = (event: ClipboardEvent) => {
      event.preventDefault();
      setPasteToast(true);

      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = setTimeout(() => {
        setPasteToast(false);
        toastTimerRef.current = null;
      }, 2500);
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [disabled]);

  // 4. Clean up any active timers on unmount
  useEffect(() => {
    return () => {
      if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const isFinished = currentIndex >= paragraph.length;

  return (
    <div className="w-full space-y-4 relative">
      {/* Paste-blocked toast */}
      {pasteToast && (
        <div
          role="alert"
          className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-rose-950/95 border border-rose-500/60 text-rose-100 font-mono text-sm shadow-2xl animate-bounce"
        >
          No pasting allowed! 😄
        </div>
      )}

      {/* Paragraph character display */}
      <div
        tabIndex={0}
        onPaste={(e) => e.preventDefault()}
        className="p-6 md:p-8 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-xl backdrop-blur-md min-h-[140px] text-lg md:text-xl font-mono leading-relaxed tracking-wide select-none outline-none focus:border-cyan-500/50"
      >
        {paragraph.split('').map((char, index) => {
          let charClass = 'text-gray-500';

          if (index < currentIndex) {
            charClass = mistakes.has(index)
              ? 'text-red-400 bg-red-950/40 rounded-xs'
              : 'text-green-400';
          } else if (index === currentIndex && !disabled && !isFinished) {
            charClass = 'bg-blue-500 text-white rounded-xs';
          }

          return (
            <span key={index} className={charClass}>
              {char}
            </span>
          );
        })}
      </div>

      {/* Live typing telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 rounded-xl bg-slate-950/90 border border-slate-800 font-mono text-sm">
        <div className="flex items-center gap-6">
          <span className="text-slate-300">
            ⏱️ <strong className="text-white">{elapsedSeconds}s</strong>
          </span>
          <span className="text-slate-300">
            ⚡ <strong className="text-cyan-400">{currentWpm} WPM</strong>
          </span>
          <span className="text-slate-300">
            ❌ <strong className="text-rose-400">{mistakes.size} errors</strong>
          </span>
        </div>

        <span className="text-xs text-slate-400">
          {disabled
            ? 'Waiting for race to start...'
            : isFinished
              ? 'Finished!'
              : 'Just start typing — no input box needed'}
        </span>
      </div>
    </div>
  );
}
