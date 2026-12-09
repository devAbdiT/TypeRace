import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mockDeep, mockReset, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@/generated/prisma/client';
import { NextRequest } from 'next/server';

const { checkLimitMock } = vi.hoisted(() => ({
  checkLimitMock: vi.fn(),
}));

// Mock Prisma DB client (imported from @/generated/prisma/client in Prisma 7)
vi.mock('@/lib/db', async () => {
  const mod = await import('vitest-mock-extended');
  return {
    db: mod.mockDeep<PrismaClient>(),
  };
});

vi.mock('@/lib/pusher', () => ({
  pusherServer: {
    trigger: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/rateLimit', () => ({
  checkLimit: (...args: unknown[]) => checkLimitMock(...args),
  getClientIp: () => '127.0.0.1',
}));

vi.mock('@/lib/raceLifecycle', () => ({
  shouldFinalize: vi.fn().mockReturnValue(false),
  finalizeRace: vi.fn().mockResolvedValue({ finalized: false, rankings: [] }),
}));

import { db } from '@/lib/db';
import { POST } from './route';

const prismaMock = db as unknown as DeepMockProxy<PrismaClient>;

const VALID_PLAYER_ID = '550e8400-e29b-41d4-a716-446655440000';
const VALID_ROOM_ID = 'FAST-1234';

function makeRequest(body: unknown) {
  return new NextRequest('http://localhost:3000/api/finish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/finish', () => {
  beforeEach(() => {
    mockReset(prismaMock);
    checkLimitMock.mockResolvedValue({ ok: true, retryAfterSec: 0 });
  });

  it('returns 400 with field errors when Zod validation fails', async () => {
    const res = await POST(
      makeRequest({
        roomId: VALID_ROOM_ID,
        playerId: 'not-a-uuid',
        errors: 99999,
      })
    );

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBeDefined();
    expect(data.fields).toBeDefined();
  });

  it('returns 429 with Retry-After header when rate limited', async () => {
    checkLimitMock.mockResolvedValueOnce({ ok: false, retryAfterSec: 12 });

    const res = await POST(
      makeRequest({
        roomId: VALID_ROOM_ID,
        playerId: VALID_PLAYER_ID,
        errors: 0,
        wpm: 70,
      })
    );

    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('12');
  });

  it('rejects with 400 when the room is not in IN_PROGRESS status', async () => {
    prismaMock.room.findUnique.mockResolvedValueOnce({
      id: VALID_ROOM_ID,
      code: VALID_ROOM_ID,
      paragraph: 'a'.repeat(200),
      status: 'WAITING',
      mode: 'classic',
      isCustom: false,
      startedAt: null,
    } as never);

    prismaMock.player.findUnique.mockResolvedValueOnce({
      id: VALID_PLAYER_ID,
      roomId: VALID_ROOM_ID,
      name: 'Alice',
      finishedAt: null,
    } as never);

    const res = await POST(
      makeRequest({
        roomId: VALID_ROOM_ID,
        playerId: VALID_PLAYER_ID,
        errors: 0,
        wpm: 60,
      })
    );

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('not currently in progress');
  });

  it('handles double finish idempotently without writing duplicate scores', async () => {
    prismaMock.room.findUnique.mockResolvedValueOnce({
      id: VALID_ROOM_ID,
      code: VALID_ROOM_ID,
      paragraph: 'a'.repeat(200),
      status: 'IN_PROGRESS',
      mode: 'classic',
      isCustom: false,
      startedAt: new Date(Date.now() - 30_000),
    } as never);

    prismaMock.player.findUnique.mockResolvedValueOnce({
      id: VALID_PLAYER_ID,
      roomId: VALID_ROOM_ID,
      name: 'Alice',
      rank: 1,
      finishedAt: new Date(),
    } as never);

    const res = await POST(
      makeRequest({
        roomId: VALID_ROOM_ID,
        playerId: VALID_PLAYER_ID,
        errors: 0,
        wpm: 80,
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.alreadyFinished).toBe(true);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('saves a Score and returns rank 1 for a valid run', async () => {
    const startedAt = new Date(Date.now() - 45_000);
    const paragraph = 'a'.repeat(300); // 60 words in ~41.5s -> ~87 WPM

    prismaMock.room.findUnique.mockResolvedValueOnce({
      id: VALID_ROOM_ID,
      code: VALID_ROOM_ID,
      paragraph,
      status: 'IN_PROGRESS',
      mode: 'classic',
      isCustom: false,
      durationSec: null,
      startedAt,
    } as never);

    prismaMock.player.findUnique.mockResolvedValueOnce({
      id: VALID_PLAYER_ID,
      roomId: VALID_ROOM_ID,
      name: 'Alice',
      userId: 'user-1',
      finishedAt: null,
    } as never);

    prismaMock.$transaction.mockImplementationOnce(async (cb) => {
      const tx = mockDeep<PrismaClient>();
      tx.player.count.mockResolvedValueOnce(0).mockResolvedValueOnce(2);
      tx.player.updateMany.mockResolvedValueOnce({ count: 1 });
      tx.score.create.mockResolvedValueOnce({ id: 'score-123' } as never);
      tx.player.findUnique.mockResolvedValueOnce({
        id: VALID_PLAYER_ID,
        name: 'Alice',
        rank: 1,
      } as never);
      return cb(tx);
    });

    prismaMock.player.findMany.mockResolvedValueOnce([] as never);

    const res = await POST(
      makeRequest({
        roomId: VALID_ROOM_ID,
        playerId: VALID_PLAYER_ID,
        errors: 2,
        wpm: 87,
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.rank).toBe(1);
    expect(data.scoreId).toBe('score-123');
  });
});
