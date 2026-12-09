import { describe, it, expect } from 'vitest';
import { expectedScore, calculateRaceRatings } from './elo';

describe('expectedScore & calculateRaceRatings', () => {
  it('returns 0.5 expected score when two players have equal ratings', () => {
    expect(expectedScore(1000, 1000)).toBe(0.5);
  });

  it('gives +16 and -16 for equal-rated established players finishing 1st vs 2nd', () => {
    const results = calculateRaceRatings([
      { userId: 'u1', rating: 1000, rank: 1, rankedRaces: 15 },
      { userId: 'u2', rating: 1000, rank: 2, rankedRaces: 15 },
    ]);

    expect(results[0].delta).toBe(16);
    expect(results[1].delta).toBe(-16);
    expect(results[0].after).toBe(1016);
    expect(results[1].after).toBe(984);
  });

  it('awards a larger gain for a big underdog upset victory', () => {
    const results = calculateRaceRatings([
      { userId: 'underdog', rating: 1000, rank: 1, rankedRaces: 15 },
      { userId: 'favorite', rating: 1400, rank: 2, rankedRaces: 15 },
    ]);

    expect(results[0].delta).toBeGreaterThan(25);
    expect(results[0].delta + results[1].delta).toBe(0);
  });

  it('scales cleanly across a 4-player race with total delta near zero', () => {
    const results = calculateRaceRatings([
      { userId: 'p1', rating: 1100, rank: 1, rankedRaces: 20 },
      { userId: 'p2', rating: 1200, rank: 2, rankedRaces: 20 },
      { userId: 'p3', rating: 1000, rank: 3, rankedRaces: 20 },
      { userId: 'p4', rating: 900, rank: 4, rankedRaces: 20 },
    ]);

    const totalDelta = results.reduce((sum, r) => sum + r.delta, 0);
    expect(Math.abs(totalDelta)).toBeLessThanOrEqual(2);
    expect(results[0].delta).toBeGreaterThan(0);
    expect(results[3].delta).toBeLessThan(0);
  });

  it('ranks DNF players below all finishers and treats tied ranks as draws', () => {
    const dnfResults = calculateRaceRatings([
      { userId: 'finisher', rating: 1000, rank: 1, rankedRaces: 15 },
      { userId: 'dnf1', rating: 1000, rank: null, rankedRaces: 15 },
      { userId: 'dnf2', rating: 1000, rank: null, rankedRaces: 15 },
    ]);

    expect(dnfResults[0].delta).toBeGreaterThan(0);
    expect(dnfResults[1].delta).toBe(dnfResults[2].delta);
    expect(dnfResults[1].delta).toBeLessThan(0);

    const drawResults = calculateRaceRatings([
      { userId: 'a', rating: 1000, rank: 1, rankedRaces: 15 },
      { userId: 'b', rating: 1000, rank: 1, rankedRaces: 15 },
    ]);
    expect(drawResults[0].delta).toBe(0);
    expect(drawResults[1].delta).toBe(0);
  });

  it('clamps rating at 0 so a player never goes negative', () => {
    const results = calculateRaceRatings([
      { userId: 'winner', rating: 20, rank: 1, rankedRaces: 0 },
      { userId: 'low', rating: 5, rank: 2, rankedRaces: 0 },
    ]);

    expect(results[1].after).toBe(0);
  });
});
