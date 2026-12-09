import type { ReplaySample } from '@/lib/validation';

/**
 * REPLAY STORAGE SIZE ESTIMATE:
 * Each sample is a 2-integer tuple [elapsedMs, cursorIndex], e.g. [4200, 38], which
 * serializes to ~10-14 bytes in JSON.
 * - A typical 25-second race (compressed to only cursor changes) has ~150-250 samples (~2-3.5 KB).
 * - Even at the hard cap of 1500 samples (very slow 2.5+ minute run), one replay is at most ~21 KB.
 * - Cleaning up replays older than 30 days (except personal bests) keeps total DB usage tiny.
 */

/**
 * Computes a short deterministic 8-character hex hash (FNV-1a 32-bit) for a paragraph.
 * Used to match runs on the exact same paragraph for Ghost Racing.
 */
export function hashParagraph(text: string): string {
  const normalized = text.normalize('NFC');
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Linearly interpolates the ghost's cursor index at `elapsedMs` from recorded samples.
 *
 * PLAIN-LANGUAGE EXPLANATION OF INTERPOLATION:
 * We only record samples every ~100ms, so at `elapsedMs = 1550` we might only have
 * samples at `1500ms` (cursor 10) and `1600ms` (cursor 12).
 * Interpolation finds how far between 1500 and 1600 we are (50% of the way)
 * and places the ghost smoothly at 50% between cursor 10 and 12 (cursor 11.0),
 * giving a silky 60fps animation instead of choppy 10fps jumps.
 */
export function interpolateReplayCursor(
  samples: ReplaySample[],
  elapsedMs: number
): number {
  if (samples.length === 0) return 0;
  if (elapsedMs <= samples[0][0]) return samples[0][1];

  const last = samples[samples.length - 1];
  if (elapsedMs >= last[0]) return last[1];

  // Binary search for the right-hand sample where samples[hi][0] >= elapsedMs
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid][0] < elapsedMs) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  const [t2, c2] = samples[lo];
  const [t1, c1] = samples[Math.max(0, lo - 1)];
  if (t2 <= t1) return c2;

  const fraction = (elapsedMs - t1) / (t2 - t1);
  return c1 + (c2 - c1) * fraction;
}

/**
 * Estimates how many seconds ahead (+) or behind (-) the player is compared to the ghost
 * at the player's current cursor position.
 */
export function getTimeDeltaVsGhost(
  ghostSamples: ReplaySample[],
  playerCursor: number,
  playerElapsedMs: number
): number | null {
  if (ghostSamples.length === 0 || playerCursor <= 0) return null;

  // Find when the ghost reached `playerCursor`
  for (let i = 0; i < ghostSamples.length; i++) {
    if (ghostSamples[i][1] >= playerCursor) {
      const ghostMsAtCursor = ghostSamples[i][0];
      // Positive means player is faster (reached cursor in fewer ms than ghost)
      return Number(((ghostMsAtCursor - playerElapsedMs) / 1000).toFixed(1));
    }
  }

  // Player is already past the ghost's max recorded cursor
  const lastGhostMs = ghostSamples[ghostSamples.length - 1][0];
  return Number(((lastGhostMs - playerElapsedMs) / 1000).toFixed(1));
}
