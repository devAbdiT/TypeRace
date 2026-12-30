'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { KeyStatsMap, ReplaySample } from '@/lib/validation';
import { getBaseMode } from '@/lib/modes';
import { generateWords } from '@/lib/wordLists';

export interface TypingBoxProps {
  paragraph: string;
  mode?: string;
  durationSec?: number | null;
  initialProgress?: number;
  initialStartTime?: number | null;
  onProgress: (progress: number, wpm: number) => void;
  onCursorChange?: (cursorIndex: number, elapsedMs: number) => void;
  onFinish: (
    wpm: number,
    errors: number,
    timeTaken: number,
    keyStats: KeyStatsMap,
    correctChars?: number,
    replay?: ReplaySample[]
  ) => void;
  disabled: boolean;
  muted?: boolean;
}

// ─── Web Audio beeps (reuse one AudioContext to avoid exceeding browser stream limits) ──
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playBeep(frequency: number, duration: number) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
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
  mode = 'classic',
  durationSec = null,
  initialProgress = 0,
  initialStartTime = null,
  onProgress,
  onCursorChange,
  onFinish,
  disabled,
  muted = false,
}: TypingBoxProps) {
  const baseMode = getBaseMode(mode);
  const isTimeMode = baseMode === 'time';
  const isWordsMode = baseMode === 'words';
  const isAmharicMode = baseMode === 'amharic';
  const isCodeMode = mode === 'code';

  // Time mode appends extra words dynamically as the player approaches the end
  const [activeText, setActiveText] = useState(() =>
    isAmharicMode ? paragraph.normalize('NFC') : paragraph
  );

  const initialIndex = isTimeMode
    ? 0
    : Math.min(
        activeText.length,
        Math.max(0, Math.floor(((initialProgress || 0) / 100) * activeText.length))
      );

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [mistakes, setMistakes] = useState<Set<number>>(() => new Set());
  const [startTime, setStartTime] = useState<number | null>(initialStartTime);
  const [currentWpm, setCurrentWpm] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState<number>(durationSec ?? 30);
  const [imeValue, setImeValue] = useState('');
  const [pasteToast, setPasteToast] = useState(false);
  const [finished, setFinished] = useState(false);

  const activeTextRef = useRef(activeText);
  const currentIndexRef = useRef(initialIndex);
  const mistakesRef = useRef<Set<number>>(new Set());
  const startTimeRef = useRef<number | null>(initialStartTime);
  const lastKeystrokeAtRef = useRef<number | null>(null);
  const keyStatsRef = useRef<KeyStatsMap>({});
  const skippedIndentRef = useRef(0);
  const replaySamplesRef = useRef<ReplaySample[]>([]);
  const isFinishedRef = useRef(false);
  const onProgressRef = useRef(onProgress);
  const onCursorChangeRef = useRef(onCursorChange);
  const onFinishRef = useRef(onFinish);
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestProgressRef = useRef<{ progress: number; wpm: number }>({
    progress: initialProgress || 0,
    wpm: 0,
  });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imeInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const cursorRef = useRef<HTMLSpanElement | null>(null);
  const isComposingRef = useRef(false);

  const triggerPasteToast = () => {
    setPasteToast(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setPasteToast(false);
      toastTimerRef.current = null;
    }, 2500);
  };

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);
  useEffect(() => {
    onCursorChangeRef.current = onCursorChange;
  }, [onCursorChange]);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  // Compresses recorded replay samples: keeps only points where cursorIndex changed
  // (plus the final point), capped at 1500 samples.
  const buildCompressedReplay = (finalIdx: number, startedAt: number): ReplaySample[] => {
    const raw = replaySamplesRef.current;
    const compressed: ReplaySample[] = [];
    let lastCursor = -1;

    for (const [ms, idx] of raw) {
      if (idx !== lastCursor) {
        compressed.push([ms, idx]);
        lastCursor = idx;
      }
    }

    const finalElapsed = Math.max(0, Math.round(Date.now() - startedAt));
    if (lastCursor !== finalIdx) {
      compressed.push([finalElapsed, finalIdx]);
    }

    if (compressed.length <= 1500) return compressed;
    const step = compressed.length / 1500;
    const sampled: ReplaySample[] = [];
    for (let i = 0; i < 1499; i++) {
      sampled.push(compressed[Math.floor(i * step)]);
    }
    sampled.push(compressed[compressed.length - 1]);
    return sampled;
  };

  // Sample [elapsedMs, cursorIndex] every 100ms while typing is active
  useEffect(() => {
    if (disabled || startTime === null || finished) return;
    const interval = setInterval(() => {
      if (isFinishedRef.current) return;
      const elapsed = Math.max(0, Math.round(Date.now() - startTime));
      replaySamplesRef.current.push([elapsed, currentIndexRef.current]);
      onCursorChangeRef.current?.(currentIndexRef.current, elapsed);
    }, 100);
    return () => clearInterval(interval);
  }, [disabled, startTime, finished]);
  useEffect(() => {
    activeTextRef.current = activeText;
  }, [activeText]);

  const scheduleProgress = (progress: number, wpm: number) => {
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

  // Helper to compute WPM:
  // For Amharic, count space-separated words typed rather than chars / 5
  // because each Ethiopic fidel represents an entire syllable.
  const calcModeWpm = (charIdx: number, startedAt: number, text: string) => {
    const mins = (Date.now() - startedAt) / 60000;
    if (mins <= 0) return 0;
    if (isAmharicMode) {
      const typedSlice = text.slice(0, charIdx).trim();
      const words = typedSlice ? typedSlice.split(/\s+/).length : 0;
      return Math.round(words / mins);
    }
    const effectiveChars = isCodeMode
      ? Math.max(0, charIdx - skippedIndentRef.current)
      : charIdx;
    return Math.round(effectiveChars / 5 / mins);
  };

  // Shared character & backspace handlers used by both desktop keydown and mobile hidden input
  const applyBackspace = () => {
    if (isFinishedRef.current || currentIndexRef.current === 0) return;
    const text = activeTextRef.current;
    const prev = currentIndexRef.current - 1;
    currentIndexRef.current = prev;
    const next = new Set(mistakesRef.current);
    next.delete(prev);
    mistakesRef.current = next;
    setCurrentIndex(prev);
    setMistakes(next);
    const prog = isTimeMode
      ? Math.min(99, Math.round((prev / 300) * 100))
      : (prev / text.length) * 100;
    scheduleProgress(
      Math.round(prog),
      startTimeRef.current ? calcModeWpm(prev, startTimeRef.current, text) : 0
    );
  };

  const applyTypedChar = (typedKey: string) => {
    if (isFinishedRef.current) return;
    const text = activeTextRef.current;

    let t = startTimeRef.current;
    if (t === null) {
      t = Date.now();
      startTimeRef.current = t;
      setStartTime(t);
    }

    const idx = currentIndexRef.current;
    if (idx >= text.length) return;

    const expectedChar = text[idx];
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
    const correct = typedKey === expectedChar;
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
      replaySamplesRef.current.push([Math.max(0, Math.round(now - t)), idx]);
      if (!muted) playBeep(200, 0.1);
    } else {
      if (!muted) playBeep(800, 0.05);
    }

    let nextIdx = idx + 1;

    // Code mode: automatically skip leading indentation spaces right after pressing Enter
    if (isCodeMode && expectedChar === '\n') {
      while (nextIdx < text.length && text[nextIdx] === ' ') {
        skippedIndentRef.current += 1;
        nextIdx += 1;
      }
    }

    currentIndexRef.current = nextIdx;
    setCurrentIndex(nextIdx);

    // Time mode: append more words ahead of time when approaching end of buffer
    if (isTimeMode && nextIdx >= text.length - 40) {
      const extra = generateWords(40);
      const extended = `${text} ${extra}`;
      activeTextRef.current = extended;
      setActiveText(extended);
    }

    const progress = isTimeMode
      ? Math.min(99, Math.round((nextIdx / 300) * 100))
      : Math.round((nextIdx / text.length) * 100);
    const wpm = calcModeWpm(nextIdx, t, text);

    if (!isTimeMode && nextIdx === text.length) {
      isFinishedRef.current = true;
      setFinished(true);
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      const timeTaken = Number(((Date.now() - t) / 1000).toFixed(2));
      const effectiveChars = isCodeMode
        ? Math.max(0, nextIdx - skippedIndentRef.current)
        : nextIdx;
      const finalWpm = Math.round(effectiveChars / 5 / Math.max(timeTaken / 60, 1 / 60));
      setCurrentWpm(finalWpm);
      setElapsedSeconds(Math.floor(timeTaken));
      onProgressRef.current(100, finalWpm);
      onFinishRef.current(
        finalWpm,
        nextMistakes.size,
        timeTaken,
        keyStatsRef.current,
        Math.max(0, nextIdx - nextMistakes.size),
        buildCompressedReplay(nextIdx, t)
      );
    } else {
      scheduleProgress(progress, wpm);
    }
  };

  const handleMobileInputChange = (rawValue: string) => {
    if (disabled || isFinishedRef.current || isComposingRef.current) return;

    // Sentinel ' ' lets us detect Backspace on mobile virtual keyboards (where keydown is 229)
    if (rawValue.length === 0) {
      applyBackspace();
    } else {
      const typed = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;
      for (const ch of typed) {
        if (isFinishedRef.current) break;
        applyTypedChar(ch);
      }
    }

    if (mobileInputRef.current) {
      mobileInputRef.current.value = ' ';
    }
  };

  // Keep active cursor line visible when mobile virtual keyboard resizes window.visualViewport
  useEffect(() => {
    if (disabled || finished) return;
    const scrollCursorIntoView = () => {
      cursorRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    vv?.addEventListener('resize', scrollCursorIntoView);
    return () => {
      vv?.removeEventListener('resize', scrollCursorIntoView);
    };
  }, [disabled, finished]);

  // ─── Standard & Code Keystroke Handling ───────────────────────────────────────
  useEffect(() => {
    if (disabled || !activeTextRef.current || isAmharicMode) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isFinishedRef.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Never capture keystrokes meant for chat, report modal, or other form inputs
      const activeTag = document.activeElement?.tagName;
      if (
        (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') &&
        document.activeElement !== mobileInputRef.current
      ) {
        return;
      }

      const isMobileInputFocused =
        mobileInputRef.current !== null && document.activeElement === mobileInputRef.current;

      const isTab = e.key === 'Tab';
      const isEnter = e.key === 'Enter';

      if (isTab && !isCodeMode) return;
      if (isTab && isCodeMode) {
        e.preventDefault();
      }

      // When the hidden mobile <input> has focus, it handles printable chars & Backspace via onChange.
      // Only intercept Tab/Enter here so we never double-count keystrokes.
      if (isMobileInputFocused && !isTab && !isEnter) {
        return;
      }

      if (e.key !== 'Backspace' && !isEnter && !isTab && e.key.length !== 1) return;
      if (e.key === ' ' || e.key === 'Backspace') e.preventDefault();

      if (e.key === 'Backspace') {
        applyBackspace();
        return;
      }

      const text = activeTextRef.current;
      const idx = currentIndexRef.current;

      // Code mode Tab key: advance past any leading indentation spaces at cursor
      if (isTab && isCodeMode) {
        let t = startTimeRef.current;
        if (t === null) {
          t = Date.now();
          startTimeRef.current = t;
          setStartTime(t);
        }
        let nextIdx = idx;
        while (nextIdx < text.length && text[nextIdx] === ' ') {
          skippedIndentRef.current += 1;
          nextIdx += 1;
        }
        if (nextIdx > idx) {
          currentIndexRef.current = nextIdx;
          setCurrentIndex(nextIdx);
          scheduleProgress(
            Math.round((nextIdx / text.length) * 100),
            calcModeWpm(nextIdx, t, text)
          );
        }
        return;
      }

      const typedKey = isEnter && isCodeMode ? '\n' : e.key;
      if (isEnter && !isCodeMode) return;

      applyTypedChar(typedKey);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, muted, isTimeMode, isAmharicMode]);

  // ─── Amharic IME Input Handler (onChange / onCompositionEnd + NFC normalization) ─
  const processAmharicInput = (rawValue: string) => {
    if (disabled || isFinishedRef.current) return;

    const normalizedTyped = rawValue.normalize('NFC');
    const normalizedTarget = activeTextRef.current.normalize('NFC');
    setImeValue(normalizedTyped);

    let t = startTimeRef.current;
    if (t === null && normalizedTyped.length > 0) {
      t = Date.now();
      startTimeRef.current = t;
      setStartTime(t);
    }

    const nextIdx = Math.min(normalizedTyped.length, normalizedTarget.length);
    const nextMistakes = new Set<number>();
    for (let i = 0; i < nextIdx; i++) {
      if (normalizedTyped[i] !== normalizedTarget[i]) {
        nextMistakes.add(i);
      }
    }

    currentIndexRef.current = nextIdx;
    mistakesRef.current = nextMistakes;
    setCurrentIndex(nextIdx);
    setMistakes(nextMistakes);

    const progress =
      normalizedTarget.length > 0
        ? Math.round((nextIdx / normalizedTarget.length) * 100)
        : 0;
    const wpm = t ? calcModeWpm(nextIdx, t, normalizedTarget) : 0;

    if (nextIdx === normalizedTarget.length && normalizedTarget.length > 0 && t) {
      isFinishedRef.current = true;
      setFinished(true);
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      const timeTaken = Number(((Date.now() - t) / 1000).toFixed(2));
      const wordCount = normalizedTarget.trim().split(/\s+/).filter(Boolean).length;
      const finalWpm = Math.round(wordCount / Math.max(timeTaken / 60, 1 / 60));
      setCurrentWpm(finalWpm);
      setElapsedSeconds(Math.floor(timeTaken));
      onProgressRef.current(100, finalWpm);
      onFinishRef.current(
        finalWpm,
        nextMistakes.size,
        timeTaken,
        keyStatsRef.current,
        Math.max(0, nextIdx - nextMistakes.size),
        buildCompressedReplay(nextIdx, t)
      );
    } else {
      scheduleProgress(progress, wpm);
    }
  };

  // ─── Live WPM & Time-Mode Countdown Ticker ────────────────────────────────────
  useEffect(() => {
    if (disabled || startTime === null || isFinishedRef.current) return;

    const targetDuration = durationSec ?? 30;
    const id = setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - startTime) / 1000);
      setElapsedSeconds(elapsedSec);
      setCurrentWpm(
        calcModeWpm(currentIndexRef.current, startTime, activeTextRef.current)
      );

      if (isTimeMode) {
        const remaining = Math.max(0, targetDuration - elapsedSec);
        setTimeRemaining(remaining);

        if (remaining === 0 && !isFinishedRef.current) {
          isFinishedRef.current = true;
          setFinished(true);
          if (progressTimerRef.current) {
            clearTimeout(progressTimerRef.current);
            progressTimerRef.current = null;
          }
          const correctChars = Math.max(
            0,
            currentIndexRef.current - mistakesRef.current.size
          );
          const finalWpm = Math.round(correctChars / 5 / (targetDuration / 60));
          setCurrentWpm(finalWpm);
          onProgressRef.current(100, finalWpm);
          onFinishRef.current(
            finalWpm,
            mistakesRef.current.size,
            targetDuration,
            keyStatsRef.current,
            correctChars,
            buildCompressedReplay(currentIndexRef.current, startTime)
          );
        }
      }
    }, 500);

    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startTime, disabled, isTimeMode, durationSec]);

  // Paste & drag-drop blocker
  useEffect(() => {
    if (disabled) return;
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement &&
          (target.matches('input, textarea, select, [contenteditable="true"]')) &&
          target !== mobileInputRef.current && target !== imeInputRef.current) return;
      e.preventDefault();
      triggerPasteToast();
    };
    const handleDrop = (e: DragEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement &&
          target.closest('input, textarea, select, [contenteditable="true"]') &&
          target !== mobileInputRef.current && target !== imeInputRef.current) return;
      e.preventDefault();
      triggerPasteToast();
    };
    window.addEventListener('paste', handlePaste);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('paste', handlePaste);
      window.removeEventListener('drop', handleDrop);
    };
  }, [disabled]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const isFinished = finished || (!isTimeMode && currentIndex >= activeText.length);
  const accuracy =
    currentIndex > 0
      ? Math.round(((currentIndex - mistakes.size) / currentIndex) * 100)
      : 100;

  // Words mode progress counter
  const totalWordsCount = isWordsMode
    ? activeText.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const typedWordsCount = isWordsMode
    ? activeText.slice(0, currentIndex).trim()
      ? activeText.slice(0, currentIndex).trim().split(/\s+/).length
      : 0
    : 0;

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

      {/* Time mode countdown banner / Words mode counter */}
      {isTimeMode && (
        <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-[#1A1A1A] border border-blue-500/30 font-mono text-xs">
          <span className="text-slate-400 uppercase">Time Remaining</span>
          <span className="text-lg font-black text-blue-400">
            0:{timeRemaining.toString().padStart(2, '0')}
          </span>
        </div>
      )}

      {isWordsMode && (
        <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] font-mono text-xs">
          <span className="text-slate-400">Words typed</span>
          <span className="font-bold text-blue-400">
            {Math.min(typedWordsCount, totalWordsCount)} of {totalWordsCount}
          </span>
        </div>
      )}

      {/* Visually hidden mobile input: holds focus & captures virtual keyboard input without autocorrect */}
      {!disabled && !isFinished && !isAmharicMode && (
        <input
          ref={mobileInputRef}
          type="text"
          defaultValue=" "
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
          aria-label="Type the paragraph here"
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={(e) => {
            isComposingRef.current = false;
            handleMobileInputChange((e.target as HTMLInputElement).value);
          }}
          onChange={(e) => handleMobileInputChange(e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            triggerPasteToast();
          }}
          onDrop={(e) => {
            e.preventDefault();
            triggerPasteToast();
          }}
          className="sr-only"
        />
      )}

      {/* Paragraph display (tap anywhere to focus mobile keyboard) */}
      <div
        data-testid="typing-paragraph"
        data-current-index={currentIndex}
        tabIndex={isAmharicMode ? -1 : 0}
        onClick={() => {
          if (disabled || isFinished) return;
          if (isAmharicMode) {
            imeInputRef.current?.focus();
          } else {
            mobileInputRef.current?.focus({ preventScroll: true });
            cursorRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        }}
        onPaste={(e) => {
          e.preventDefault();
          triggerPasteToast();
        }}
        onDrop={(e) => {
          e.preventDefault();
          triggerPasteToast();
        }}
        className={`p-5 md:p-7 rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A] shadow-xl min-h-[130px] leading-relaxed tracking-wide select-none outline-none focus:border-blue-500/50 touch-manipulation overscroll-contain ${
          isCodeMode
            ? 'whitespace-pre-wrap overflow-x-auto text-sm md:text-base'
            : 'text-lg md:text-xl'
        }`}
        style={{
          fontFamily: isAmharicMode
            ? 'var(--font-ethiopic, sans-serif)'
            : 'var(--font-jetbrains-mono, monospace)',
        }}
      >
        {activeText.split('').map((char, index) => {
          const isCursor = index === currentIndex && !disabled && !isFinished;
          const displayChar = char === '\n' ? '↵\n' : char;

          if (index < currentIndex) {
            return mistakes.has(index) ? (
              <span
                key={index}
                className="text-red-400 underline decoration-red-500 decoration-2"
              >
                {displayChar}
              </span>
            ) : (
              <span
                key={index}
                className={char === '\n' ? 'text-slate-600' : 'text-green-400'}
              >
                {displayChar}
              </span>
            );
          }
          if (isCursor) {
            return (
              <span key={index} ref={cursorRef} className="relative">
                <span className="absolute -left-[1px] top-0 bottom-0 w-0.5 bg-blue-400 typing-cursor" />
                <span className={char === '\n' ? 'text-blue-400' : 'text-slate-300'}>
                  {displayChar}
                </span>
              </span>
            );
          }
          return (
            <span
              key={index}
              className={char === '\n' ? 'text-slate-400' : 'text-slate-300'}
            >
              {displayChar}
            </span>
          );
        })}
      </div>

      {/* Amharic IME Input Box (captures composed Ethiopic syllables cleanly) */}
      {isAmharicMode && !disabled && !isFinished && (
        <div className="space-y-1.5">
          <input
            ref={imeInputRef}
            type="text"
            value={imeValue}
            autoFocus
            onChange={(e) => processAmharicInput(e.target.value)}
            onCompositionEnd={(e) =>
              processAmharicInput((e.target as HTMLInputElement).value)
            }
            onPaste={(e) => e.preventDefault()}
            placeholder="በአማርኛ ኪቦርድዎ እዚህ ይጻፉ (Type Amharic here)..."
            className="w-full px-4 py-3.5 rounded-xl bg-[#141414] border border-blue-500/40 focus:border-blue-400 focus:outline-none text-white text-lg placeholder:text-slate-600"
            style={{ fontFamily: 'var(--font-ethiopic, sans-serif)' }}
          />
          <p className="font-mono text-[11px] text-slate-500">
            Amharic IME input enabled — supports Windows Amharic, Google Input Tools &amp; mobile keyboards.
          </p>
        </div>
      )}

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
        {!disabled && !isFinished && !isAmharicMode && (
          <span className="ml-auto text-[11px] text-slate-500">
            <span className="hidden sm:inline">Start typing — no need to click</span>
            <span className="sm:hidden">Tap text above to open keyboard</span>
          </span>
        )}
      </div>
    </div>
  );
}
