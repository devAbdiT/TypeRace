import { describe, it, expect } from 'vitest';
import { getWpmBucket } from './analytics';

describe('getWpmBucket', () => {
  it('groups WPM values into privacy-safe 20-WPM buckets', () => {
    expect(getWpmBucket(0)).toBe('0-20');
    expect(getWpmBucket(19)).toBe('0-20');
    expect(getWpmBucket(20)).toBe('20-40');
    expect(getWpmBucket(55)).toBe('40-60');
    expect(getWpmBucket(79)).toBe('60-80');
    expect(getWpmBucket(95)).toBe('80-100');
    expect(getWpmBucket(110)).toBe('100-120');
    expect(getWpmBucket(135)).toBe('120+');
  });
});
