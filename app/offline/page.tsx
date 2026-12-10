'use client';

import { useState } from 'react';
import Link from 'next/link';
import TypingBox from '@/components/TypingBox';
import { paragraphs } from '@/lib/paragraphs';
import { WifiOff, RotateCcw, Home } from 'lucide-react';

function pickRandomIndex(exclude?: number): number {
  if (paragraphs.length <= 1) return 0;
  let idx = Math.floor(Math.random() * paragraphs.length);
  while (idx === exclude) {
    idx = Math.floor(Math.random() * paragraphs.length);
  }
  return idx;
}

export default function OfflinePage() {
  const [paragraphIdx, setParagraphIdx] = useState(() => pickRandomIndex());
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<{
    wpm: number;
    errors: number;
    timeTaken: number;
  } | null>(null);

  const currentParagraph = paragraphs[paragraphIdx]?.text ?? paragraphs[0].text;

  const handleNextParagraph = () => {
    setParagraphIdx((prev) => pickRandomIndex(prev));
    setRunKey((k) => k + 1);
    setResult(null);
  };

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-950/20 px-4 py-3">
          <div className="flex items-center gap-3">
            <WifiOff className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h1 className="text-base font-bold text-white">
                You are offline. Solo practice still works.
              </h1>
              <p className="text-xs text-slate-400">
                Practice with built-in paragraphs while your connection is away.
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="min-h-[48px] px-4 rounded-xl border border-[#2A2A2A] bg-[#1A1A1A] hover:bg-neutral-800 text-sm font-semibold text-slate-200 inline-flex items-center gap-2 transition-colors"
          >
            <Home className="w-4 h-4" />
            Home
          </Link>
        </div>

        <TypingBox
          key={runKey}
          paragraph={currentParagraph}
          disabled={Boolean(result)}
          onProgress={() => {}}
          onFinish={(wpm, errors, timeTaken) => {
            setResult({ wpm, errors, timeTaken });
            try {
              localStorage.setItem('typerace-race-finished-once', '1');
              window.dispatchEvent(new Event('typerace:race-finished'));
            } catch {
              // Ignore storage errors
            }
          }}
        />

        {result && (
          <div className="rounded-2xl border border-green-500/30 bg-[#1A1A1A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-green-400">
                Solo Practice Complete
              </p>
              <p className="text-lg font-bold text-white">
                {result.wpm} WPM · {result.errors} errors · {result.timeTaken}s
              </p>
            </div>
            <button
              type="button"
              onClick={handleNextParagraph}
              className="min-h-[48px] px-5 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Practice Another
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
