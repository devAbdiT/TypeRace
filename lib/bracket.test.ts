import { describe, it, expect } from 'vitest';
import { nextPowerOfTwo, seedOrder, generateBracket, advanceWinner } from './bracket';

function makeEntries(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    userId: `u${idx + 1}`,
    seed: idx + 1,
  }));
}

describe('bracket pure helpers', () => {
  it('nextPowerOfTwo computes the smallest power of 2 >= n', () => {
    expect(nextPowerOfTwo(4)).toBe(4);
    expect(nextPowerOfTwo(5)).toBe(8);
    expect(nextPowerOfTwo(8)).toBe(8);
    expect(nextPowerOfTwo(11)).toBe(16);
    expect(nextPowerOfTwo(16)).toBe(16);
  });

  it('seedOrder arranges 8 seeds as 1v8, 4v5, 2v7, 3v6', () => {
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it('generates clean brackets for 4, 8, and 16 entrants with no byes', () => {
    for (const count of [4, 8, 16]) {
      const matches = generateBracket(makeEntries(count));
      expect(matches).toHaveLength(count - 1);
      const r1 = matches.filter((m) => m.round === 1);
      expect(r1).toHaveLength(count / 2);
      expect(r1.every((m) => m.status === 'ready')).toBe(true);
    }
  });

  it('pads 5 entrants to 8 and awards 3 byes to top seeds 1, 2, and 3', () => {
    const matches = generateBracket(makeEntries(5));
    expect(matches).toHaveLength(7);

    const r1 = matches.filter((m) => m.round === 1);
    const byes = r1.filter((m) => m.status === 'bye');
    expect(byes).toHaveLength(3);
    expect(byes.map((m) => m.winnerId).sort()).toEqual(['u1', 'u2', 'u3']);

    // Only 4v5 is a live Round 1 match
    const liveR1 = r1.filter((m) => m.status === 'ready');
    expect(liveR1).toHaveLength(1);
    expect([liveR1[0].player1Id, liveR1[0].player2Id]).toEqual(['u4', 'u5']);

    // u2 vs u3 in Round 2 slot 2 is already ready because both had byes
    const r2Slot2 = matches.find((m) => m.round === 2 && m.slot === 2)!;
    expect(r2Slot2.status).toBe('ready');
    expect([r2Slot2.player1Id, r2Slot2.player2Id]).toEqual(['u2', 'u3']);
  });

  it('pads 11 entrants to 16 and awards 5 byes to seeds 1..5', () => {
    const matches = generateBracket(makeEntries(11));
    expect(matches).toHaveLength(15);

    const r1Byes = matches.filter((m) => m.round === 1 && m.status === 'bye');
    expect(r1Byes).toHaveLength(5);
    expect(r1Byes.map((m) => m.winnerId).sort()).toEqual(['u1', 'u2', 'u3', 'u4', 'u5']);
  });

  it('advanceWinner places the winner in the next match and marks it ready when both slots fill', () => {
    const upd1 = advanceWinner({ nextSlotSide: 1 }, 'u1', { player1Id: null, player2Id: null });
    expect(upd1).toEqual({ player1Id: 'u1', status: 'pending' });

    const upd2 = advanceWinner({ nextSlotSide: 2 }, 'u4', { player1Id: 'u1', player2Id: null });
    expect(upd2).toEqual({ player2Id: 'u4', status: 'ready' });
  });
});
