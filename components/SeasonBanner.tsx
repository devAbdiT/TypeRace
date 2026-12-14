'use client';

import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';

interface SeasonBannerProps {
  seasonNumber: number;
  resetApplied: boolean;
  beforeRating: number;
  afterRating: number;
}

export default function SeasonBanner({
  seasonNumber,
  resetApplied,
  beforeRating,
  afterRating,
}: SeasonBannerProps) {
  const storageKey = `typerace-season-banner-${seasonNumber}`;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!resetApplied) return;
    const timer = setTimeout(() => {
      try {
        if (localStorage.getItem(storageKey) !== '1') {
          setVisible(true);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [resetApplied, storageKey]);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="w-full rounded-2xl border border-amber-500/40 bg-amber-950/25 px-4 py-3.5 flex items-center justify-between gap-3 font-mono text-xs">
      <div className="flex items-center gap-2.5 text-amber-200">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          <strong>Season {seasonNumber} started.</strong> Your rating moved from{' '}
          <strong>{beforeRating}</strong> to <strong>{afterRating}</strong>.
        </span>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss season notice"
        className="p-1 text-amber-300 hover:text-white cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
