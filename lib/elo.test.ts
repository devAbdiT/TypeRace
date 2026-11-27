import test from 'node:test';
import assert from 'node:assert/strict';
import { expectedScore, calculateRaceRatings } from './elo.ts';

test('expectedScore returns 0.5 for equal ratings', () => {
  assert.equal(expectedScore(1000, 1000), 0.5);
});

test('equal ratings rank 1 vs 2 gives +16 and -16 (established players K=32)', () => {
  const results = calculateRaceRatings([
    { userId: 'u1', rating: 1000, rank: 1, rankedRaces: 15 },
    { userId: 'u2', rating: 1000, rank: 2, rankedRaces: 15 },
  ]);

  assert.equal(results[0].delta, 16);
  assert.equal(results[1].delta, -16);
  assert.equal(results[0].after, 1016);
  assert.equal(results[1].after, 984);
});

test('big underdog win gives a larger gain than beating an equal opponent', () => {
  const results = calculateRaceRatings([
    { userId: 'underdog', rating: 1000, rank: 1, rankedRaces: 15 },
    { userId: 'favorite', rating: 1400, rank: 2, rankedRaces: 15 },
  ]);

  assert.ok(results[0].delta > 25, `Expected underdog delta > 25, got ${results[0].delta}`);
  assert.equal(results[0].delta + results[1].delta, 0);
});

test('DNF ranks below all finishers and two DNFs tie with each other', () => {
  const results = calculateRaceRatings([
    { userId: 'finisher', rating: 1000, rank: 1, rankedRaces: 15 },
    { userId: 'dnf1', rating: 1000, rank: null, rankedRaces: 15 },
    { userId: 'dnf2', rating: 1000, rank: null, rankedRaces: 15 },
  ]);

  assert.ok(results[0].delta > 0);
  assert.equal(results[1].delta, results[2].delta);
  assert.ok(results[1].delta < 0);
});

test('rating never drops below 0', () => {
  const results = calculateRaceRatings([
    { userId: 'winner', rating: 20, rank: 1, rankedRaces: 0 },
    { userId: 'low', rating: 5, rank: 2, rankedRaces: 0 },
  ]);

  assert.equal(results[1].after, 0);
});
