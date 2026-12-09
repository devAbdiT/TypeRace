'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  hashParagraph,
  interpolateReplayCursor,
  getTimeDeltaVsGhost,
} from '@/lib/replay';
import type { ReplaySample } from '@/lib/validation';
import type { GhostProgress } from '@/components/ProgressBars';

interface BestReplayData {
  id: string;
  samples: ReplaySample[];
  wpm: number;
  paragraphLength: number;
  exactMatch: boolean;
}

export function useGhostRace({
  enabled,
  paragraph,
  isRacing,
}: {
  enabled: boolean;
  paragraph: string;
  isRacing: boolean;
}) {
  const [replay, setReplay] = useState<BestReplayData | null>(null);
  const [ghostProgress, setGhostProgress] = useState(0);
  const [deltaSec, setDeltaSec] = useState<number | null>(null);
  const raceStartRef = useRef<number | null>(null);

  // Fetch user's best replay asynchronously (does not block race start)
  useEffect(() => {
    if (!enabled || !paragraph) return;
    let cancelled = false;

    const hash = hashParagraph(paragraph);
    fetch(`/api/replays/best?hash=${encodeURIComponent(hash)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.replay && Array.isArray(data.replay.samples)) {
          setReplay(data.replay as BestReplayData);
        }
      })
      .catch(() => {
        // Silent fail — race proceeds normally without ghost
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, paragraph]);

  // Animate ghost with requestAnimationFrame derived from Date.now() - start
  useEffect(() => {
    if (!enabled || !isRacing || !replay || replay.samples.length === 0) {
      raceStartRef.current = null;
      return;
    }

    if (raceStartRef.current === null) {
      raceStartRef.current = Date.now();
    }

    let rafId = 0;
    const tick = () => {
      if (raceStartRef.current === null) return;
      const elapsedMs = Math.max(0, Date.now() - raceStartRef.current);
      const cursor = interpolateReplayCursor(replay.samples, elapsedMs);
      const denom = replay.exactMatch
        ? Math.max(1, paragraph.length)
        : Math.max(1, replay.paragraphLength);
      const pct = Math.min(100, Math.max(0, (cursor / denom) * 100));
      setGhostProgress(pct);

      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [enabled, isRacing, replay, paragraph.length]);

  const updatePlayerCursor = useCallback(
    (playerCursor: number, playerElapsedMs: number) => {
      if (!enabled || !replay || replay.samples.length === 0) return;
      if (raceStartRef.current === null) {
        raceStartRef.current = Date.now() - playerElapsedMs;
      }

      const effectiveCursor = replay.exactMatch
        ? playerCursor
        : Math.round((playerCursor / Math.max(1, paragraph.length)) * replay.paragraphLength);

      const delta = getTimeDeltaVsGhost(
        replay.samples,
        effectiveCursor,
        playerElapsedMs
      );
      setDeltaSec(delta);
    },
    [enabled, replay, paragraph.length]
  );

  const ghost: GhostProgress | null =
    enabled && replay
      ? {
          name: 'Personal Best',
          progress: ghostProgress,
          wpm: replay.wpm,
          deltaSec,
        }
      : null;

  return {
    ghost,
    hasGhost: Boolean(replay),
    deltaSec,
    updatePlayerCursor,
  };
}
