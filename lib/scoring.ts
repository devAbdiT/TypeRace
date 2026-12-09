import {
  CLIENT_WPM_TOLERANCE,
  COUNTDOWN_MS,
  MAX_AMHARIC_WPM,
  MAX_HUMAN_WPM,
  MIN_FINISH_SEC,
} from '@/lib/config';
import { validateResult, type ValidateResultOutput } from '@/lib/antiCheat';
import { getBaseMode } from '@/lib/modes';

export interface ScoreResultInput {
  paragraph: string;
  raceStartedAt: Date | number;
  finishedAt: Date | number;
  clientWpm: number;
  clientErrors: number;
  durationSec?: number | null;
  correctChars?: number;
}

/**
 * Single authoritative scoring & anti-cheat entry point for all game modes.
 * Keeps mode-specific rules in one place instead of scattering if/else blocks across routes.
 */
export function scoreResult(
  mode: string | null | undefined,
  input: ScoreResultInput
): ValidateResultOutput {
  const baseMode = getBaseMode(mode);

  // 1. Time mode: fixed duration (30s or 60s), scored by correct characters typed
  if (baseMode === 'time') {
    const duration = Math.max(10, input.durationSec ?? 30);
    const chars = Math.max(0, Math.round(input.correctChars ?? 0));
    const safeErrors = Math.max(0, Math.round(input.clientErrors ?? 0));

    // Maximum plausible characters at 250 WPM (5 chars/word) + small network buffer
    const maxAllowedChars = ((MAX_HUMAN_WPM * 5) / 60) * duration + 15;
    if (chars > maxAllowedChars) {
      return {
        valid: false,
        wpm: 0,
        accuracy: 0,
        timeTakenSec: duration,
        flagged: true,
        reason: 'too_fast',
      };
    }

    const wpm = Math.round(chars / 5 / (duration / 60));
    const totalAttempts = chars + safeErrors;
    const accuracy =
      totalAttempts > 0 ? Number(((chars / totalAttempts) * 100).toFixed(1)) : 100;

    return {
      valid: true,
      wpm,
      accuracy,
      timeTakenSec: duration,
      flagged: false,
      reason: null,
    };
  }

  // 2. Amharic mode: measure real space-separated Words Per Minute (not chars / 5)
  // DESIGN NOTE: Each Ethiopic character (fidel) encodes an entire consonant-vowel syllable
  // rather than a single Latin letter, so dividing characters by 5 artificially inflates WPM.
  // Counting space-separated Ethiopic words yields an honest, comparable WPM metric.
  if (baseMode === 'amharic') {
    const startMs =
      typeof input.raceStartedAt === 'number'
        ? input.raceStartedAt
        : input.raceStartedAt.getTime();
    const finishMs =
      typeof input.finishedAt === 'number' ? input.finishedAt : input.finishedAt.getTime();

    const typingStart = startMs + COUNTDOWN_MS;
    const rawTimeTakenSec = (finishMs - typingStart) / 1000;
    const timeTakenSec = Number(Math.max(0, rawTimeTakenSec).toFixed(2));

    const normalizedParagraph = input.paragraph.normalize('NFC').trim();
    const wordCount = normalizedParagraph.split(/\s+/).filter(Boolean).length;
    const charCount = normalizedParagraph.length;

    const minimumPossibleSec = Math.max(
      MIN_FINISH_SEC,
      (wordCount / MAX_AMHARIC_WPM) * 60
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

    const wpm = Math.round(wordCount / (rawTimeTakenSec / 60));
    const safeErrors = Math.min(Math.max(0, Math.round(input.clientErrors ?? 0)), charCount);
    const accuracy =
      charCount > 0
        ? Number((((charCount - safeErrors) / charCount) * 100).toFixed(1))
        : 100;

    const diffRatio =
      wpm > 0
        ? Math.abs((input.clientWpm ?? 0) - wpm) / wpm
        : input.clientWpm > 0
          ? 1
          : 0;

    return {
      valid: true,
      wpm,
      accuracy,
      timeTakenSec,
      flagged: diffRatio > CLIENT_WPM_TOLERANCE,
      reason: diffRatio > CLIENT_WPM_TOLERANCE ? 'client_mismatch' : null,
    };
  }

  // 3. Code mode: exclude auto-skipped leading indentation spaces from WPM char count
  if (mode === 'code') {
    const effectiveText = input.paragraph
      .split('\n')
      .map((line) => line.trimStart())
      .join('\n');
    return validateResult({
      paragraph: effectiveText,
      raceStartedAt: input.raceStartedAt,
      finishedAt: input.finishedAt,
      clientWpm: input.clientWpm,
      clientErrors: input.clientErrors,
    });
  }

  // 4. Classic, Words, Hard, Quotes, Custom: standard 5-character WPM validation
  return validateResult({
    paragraph: input.paragraph,
    raceStartedAt: input.raceStartedAt,
    finishedAt: input.finishedAt,
    clientWpm: input.clientWpm,
    clientErrors: input.clientErrors,
  });
}
