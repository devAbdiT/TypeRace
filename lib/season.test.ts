import { describe, it, expect } from 'vitest';
import { softReset, getSeasonWindow, badgeForRank } from './season';

describe('season pure helpers', () => {
  it('softReset moves ratings halfway toward 1000', () => {
    expect(softReset(1600)).toBe(1300);
    expect(softReset(1200)).toBe(1100);
    expect(softReset(1000)).toBe(1000);
    expect(softReset(800)).toBe(900);
    expect(softReset(600)).toBe(800);
  });

  it('getSeasonWindow returns Monday 00:00 UTC to next Monday 00:00 UTC', () => {
    // Wednesday 2026-12-16 14:30:00 UTC
    const wed = new Date('2026-12-16T14:30:00.000Z');
    const win = getSeasonWindow(wed);
    expect(win.startsAt.toISOString()).toBe('2026-12-14T00:00:00.000Z');
    expect(win.endsAt.toISOString()).toBe('2026-12-21T00:00:00.000Z');

    // Sunday 2026-12-20 23:59:59 UTC belongs to the same Monday 2026-12-14 week
    const sun = new Date('2026-12-20T23:59:59.000Z');
    expect(getSeasonWindow(sun).startsAt.toISOString()).toBe('2026-12-14T00:00:00.000Z');
  });

  it('badgeForRank assigns badges and enforces the 3-race minimum', () => {
    expect(badgeForRank(1, 5)).toEqual(['season_top1']);
    expect(badgeForRank(2, 3)).toEqual(['season_top3']);
    expect(badgeForRank(3, 10)).toEqual(['season_top3']);
    expect(badgeForRank(7, 4)).toEqual(['season_top10']);
    expect(badgeForRank(15, 8)).toEqual(['season_participant']);
    // Fewer than 3 ranked races -> participant only, even if ranked #1
    expect(badgeForRank(1, 2)).toEqual(['season_participant']);
  });
});
