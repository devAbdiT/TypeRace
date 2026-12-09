import { describe, it, expect } from 'vitest';
import { calculateWpm, calculateAccuracy } from './wpm';

describe('calculateWpm', () => {
  it('computes 60 WPM for 300 characters typed in 60 seconds', () => {
    // Arrange
    const charsTyped = 300;
    const elapsedMs = 60_000;

    // Act
    const wpm = calculateWpm(charsTyped, elapsedMs);

    // Assert
    expect(wpm).toBe(60);
  });

  it('returns 0 when elapsed time is zero or negative', () => {
    expect(calculateWpm(100, 0)).toBe(0);
    expect(calculateWpm(100, -500)).toBe(0);
  });

  it('returns 0 when zero characters were typed', () => {
    expect(calculateWpm(0, 30_000)).toBe(0);
  });
});

describe('calculateAccuracy', () => {
  it('returns 100% for a perfect run with zero errors', () => {
    expect(calculateAccuracy(150, 0)).toBe(100);
  });

  it('returns 0% when every character is an error', () => {
    expect(calculateAccuracy(100, 100)).toBe(0);
  });

  it('clamps errors above totalTyped to 0% and returns 100% when totalTyped is 0', () => {
    expect(calculateAccuracy(50, 120)).toBe(0);
    expect(calculateAccuracy(0, 0)).toBe(100);
  });
});
