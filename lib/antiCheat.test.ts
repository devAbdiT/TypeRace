import { describe, it, expect } from 'vitest';
import { validateResult } from './antiCheat';
import { COUNTDOWN_MS } from './config';

describe('validateResult', () => {
  const paragraph = 'a'.repeat(300); // 60 words

  it('accepts a normal human typing run with matching WPM', () => {
    const startMs = 1_000_000;
    // 60 words in 60 seconds = 60 WPM
    const finishMs = startMs + COUNTDOWN_MS + 60_000;

    const res = validateResult({
      paragraph,
      raceStartedAt: startMs,
      finishedAt: finishMs,
      clientWpm: 60,
      clientErrors: 3,
    });

    expect(res.valid).toBe(true);
    expect(res.flagged).toBe(false);
    expect(res.wpm).toBe(60);
    expect(res.accuracy).toBe(99);
    expect(res.reason).toBeNull();
  });

  it('rejects a run that finishes impossibly fast (>250 WPM)', () => {
    const startMs = 1_000_000;
    // Finishing 300 chars in 2 seconds = 1800 WPM
    const finishMs = startMs + COUNTDOWN_MS + 2_000;

    const res = validateResult({
      paragraph,
      raceStartedAt: startMs,
      finishedAt: finishMs,
      clientWpm: 90,
      clientErrors: 0,
    });

    expect(res.valid).toBe(false);
    expect(res.flagged).toBe(true);
    expect(res.reason).toBe('too_fast');
  });

  it('flags a valid run when client WPM differs from server WPM by more than 15%', () => {
    const startMs = 1_000_000;
    const finishMs = startMs + COUNTDOWN_MS + 60_000; // Server computes 60 WPM

    const res = validateResult({
      paragraph,
      raceStartedAt: startMs,
      finishedAt: finishMs,
      clientWpm: 120,
      clientErrors: 0,
    });

    expect(res.valid).toBe(true);
    expect(res.flagged).toBe(true);
    expect(res.wpm).toBe(60);
    expect(res.reason).toBe('client_mismatch');
  });

  it('clamps clientErrors between 0 and paragraph length', () => {
    const startMs = 1_000_000;
    const finishMs = startMs + COUNTDOWN_MS + 60_000;

    const negativeErrs = validateResult({
      paragraph,
      raceStartedAt: startMs,
      finishedAt: finishMs,
      clientWpm: 60,
      clientErrors: -15,
    });
    expect(negativeErrs.accuracy).toBe(100);

    const overflowErrs = validateResult({
      paragraph,
      raceStartedAt: startMs,
      finishedAt: finishMs,
      clientWpm: 60,
      clientErrors: 9999,
    });
    expect(overflowErrs.accuracy).toBe(0);
  });
});
