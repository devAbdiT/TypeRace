import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockTx = {
  season: {
    updateMany: vi.fn(),
    create: vi.fn(),
  },
  seasonStanding: {
    findMany: vi.fn(),
    update: vi.fn(),
  },
  badge: {
    create: vi.fn(),
  },
};

vi.mock('@/lib/db', () => ({
  db: {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
  },
}));

vi.mock('@/lib/pusher', () => ({
  pusherServer: {
    trigger: vi.fn().mockResolvedValue(undefined),
  },
}));

import { rolloverSeason } from './seasonService';

describe('rolloverSeason concurrency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rolls over exactly once when called twice in parallel with a faked future date', async () => {
    // First call claims the active season (count: 1); second concurrent call sees count: 0
    mockTx.season.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    mockTx.seasonStanding.findMany.mockResolvedValue([
      { id: 'st-1', userId: 'u-1', rating: 1450, races: 5, bestWpm: 110 },
    ]);
    mockTx.season.create.mockResolvedValue({
      id: 'season-2',
      number: 2,
      status: 'active',
    });

    const endedSeason = {
      id: 'season-1',
      number: 1,
      endsAt: new Date('2026-12-14T00:00:00.000Z'),
    };
    const fakedNow = new Date('2026-12-14T00:05:00.000Z');

    const [res1, res2] = await Promise.all([
      rolloverSeason(endedSeason, fakedNow),
      rolloverSeason(endedSeason, fakedNow),
    ]);

    expect(res1.rolledOver).toBe(true);
    expect(res2.rolledOver).toBe(false);
    expect(mockTx.season.create).toHaveBeenCalledTimes(1);
    expect(mockTx.badge.create).toHaveBeenCalledTimes(1);
  });
});
