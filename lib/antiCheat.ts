import {
  CLIENT_WPM_TOLERANCE,
  COUNTDOWN_MS,
  MAX_HUMAN_WPM,
  MIN_FINISH_SEC,
} from './config';

export interface ValidateResultInput {
  paragraph: string;
  raceStartedAt: Date | number;
  finishedAt: Date | number;
  clientWpm: number;
  clientErrors: number;
}

export type AntiCheatReason = 'too_fast' | 'client_mismatch' | null;

export interface ValidateResultOutput {
  valid: boolean;
  wpm: number;
  accuracy: number;
  timeTakenSec: number;
  flagged: boolean;
  reason: AntiCheatReason;
}

/**
 * Pure server-side anti-cheat validator.
 * Uses only server timestamps and paragraph length — never trusts client clocks or raw client WPM.
 */
export function validateResult({
  paragraph,
  raceStartedAt,
  finishedAt,
  clientWpm,
  clientErrors,
}: ValidateResultInput): ValidateResultOutput {
  const startMs =
    typeof raceStartedAt === 'number' ? raceStartedAt : raceStartedAt.getTime();
  const finishMs =
    typeof finishedAt === 'number' ? finishedAt : finishedAt.getTime();

  const typingStart = startMs + COUNTDOWN_MS;
  const rawTimeTakenSec = (finishMs - typingStart) / 1000;
  const timeTakenSec = Number(Math.max(0, rawTimeTakenSec).toFixed(2));

  // Ensure minimum time never becomes 0, even for very short paragraphs
  const words = paragraph.length / 5;
  const minimumPossibleSec = Math.max(
    MIN_FINISH_SEC,
    (words / MAX_HUMAN_WPM) * 60
  );

  if (!Number.isFinite(rawTimeTakenSec) || rawTimeTakenSec < minimumPossibleSec) {
    return {
      valid: false,
      wpm: 0,
      accuracy: 0,
      timeTakenSec,
      flagged: true,
      reason: 'too_fast',
    };
  }

  const wpm = Math.round(words / (rawTimeTakenSec / 60));

  const safeClientErrors = Number.isFinite(clientErrors) ? clientErrors : 0;
  const errors = Math.min(Math.max(0, Math.round(safeClientErrors)), paragraph.length);
  const accuracy =
    paragraph.length > 0
      ? Number((((paragraph.length - errors) / paragraph.length) * 100).toFixed(1))
      : 100;

  const safeClientWpm = Number.isFinite(clientWpm) ? clientWpm : 0;
  const diffRatio =
    wpm > 0
      ? Math.abs(safeClientWpm - wpm) / wpm
      : safeClientWpm > 0
        ? 1
        : 0;

  if (diffRatio > CLIENT_WPM_TOLERANCE) {
    return {
      valid: true,
      wpm,
      accuracy,
      timeTakenSec,
      flagged: true,
      reason: 'client_mismatch',
    };
  }

  return {
    valid: true,
    wpm,
    accuracy,
    timeTakenSec,
    flagged: false,
    reason: null,
  };
}

