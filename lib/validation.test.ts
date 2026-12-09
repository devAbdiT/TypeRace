import { describe, it, expect } from 'vitest';
import { usernameSchema, roomIdSchema, progressSchema } from './validation';

describe('validation schemas', () => {
  it('accepts valid usernames and rejects XSS, short, or overly long usernames', () => {
    expect(usernameSchema.safeParse('Abdi_99').success).toBe(true);
    expect(usernameSchema.safeParse('a').success).toBe(false);
    expect(usernameSchema.safeParse('a'.repeat(17)).success).toBe(false);
    expect(usernameSchema.safeParse('<script>alert(1)</script>').success).toBe(false);
  });

  it('validates room IDs matching XXXX-0000 format', () => {
    const valid = roomIdSchema.safeParse('fast-7392');
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data).toBe('FAST-7392');
    }

    expect(roomIdSchema.safeParse('INVALID').success).toBe(false);
    expect(roomIdSchema.safeParse('1234-ABCD').success).toBe(false);
  });

  it('enforces progress bounds 0..100 and WPM bounds 0..300', () => {
    const valid = progressSchema.safeParse({
      roomId: 'FAST-1234',
      playerId: '550e8400-e29b-41d4-a716-446655440000',
      progress: 50,
      wpm: 85,
    });
    expect(valid.success).toBe(true);

    const badWpm = progressSchema.safeParse({
      roomId: 'FAST-1234',
      playerId: '550e8400-e29b-41d4-a716-446655440000',
      progress: 50,
      wpm: 500,
    });
    expect(badWpm.success).toBe(false);
  });
});
