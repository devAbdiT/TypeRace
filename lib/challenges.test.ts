import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ db: {} }));

import { generateChallengeCode } from './challenges';

describe('generateChallengeCode', () => {
  it('generates an 8-character lowercase base32 code', () => {
    const code = generateChallengeCode();
    expect(code).toMatch(/^[a-z2-7]{8}$/);
  });

  it('generates unique codes across consecutive calls', () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateChallengeCode()));
    expect(codes.size).toBe(20);
  });
});
