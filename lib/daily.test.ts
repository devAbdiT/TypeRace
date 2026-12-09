import { describe, it, expect, vi, afterEach } from 'vitest';
import { getTodayKey, getDailyParagraph } from './daily';

describe('daily challenge helpers', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the exact same paragraph for the same date key', () => {
    const first = getDailyParagraph('2026-11-12');
    const second = getDailyParagraph('2026-11-12');
    expect(first.text).toBe(second.text);
    expect(first.difficulty).toBe(second.difficulty);
  });

  it('picks different paragraphs across different dates', () => {
    const texts = new Set([
      getDailyParagraph('2026-11-10').text,
      getDailyParagraph('2026-11-11').text,
      getDailyParagraph('2026-11-12').text,
      getDailyParagraph('2026-11-13').text,
    ]);
    expect(texts.size).toBeGreaterThan(1);
  });

  it('flips getTodayKey at UTC midnight between 23:59:59 and 00:00:00', () => {
    vi.useFakeTimers();

    vi.setSystemTime(new Date('2026-11-12T23:59:59.000Z'));
    expect(getTodayKey()).toBe('2026-11-12');

    vi.setSystemTime(new Date('2026-11-13T00:00:00.000Z'));
    expect(getTodayKey()).toBe('2026-11-13');
  });
});
