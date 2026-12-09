/**
 * Pure WPM and accuracy math helpers (no DB or Pusher imports).
 * Extracted from inline calculations in TypingBox so they can be unit tested directly.
 */

/**
 * Calculates Words Per Minute using the standard 5-characters-per-word convention.
 * Guards against zero/negative elapsed time and zero/negative characters.
 */
export function calculateWpm(charsTyped: number, elapsedMs: number): number {
  if (charsTyped <= 0 || elapsedMs <= 0) return 0;
  const minutes = elapsedMs / 60000;
  return Math.round(charsTyped / 5 / minutes);
}

/**
 * Calculates typing accuracy percentage (0..100, rounded to 1 decimal place).
 * Guards against zero characters and clamping errors within [0, totalTyped].
 */
export function calculateAccuracy(totalTyped: number, errors: number): number {
  if (totalTyped <= 0) return 100;
  const clampedErrors = Math.min(Math.max(0, errors), totalTyped);
  return Number((((totalTyped - clampedErrors) / totalTyped) * 100).toFixed(1));
}
