import { describe, it, expect } from 'vitest';
import { sanitizeText } from './textSanitizer';

describe('sanitizeText', () => {
  it('converts smart quotes, long dashes, and tabs into plain ASCII equivalents', () => {
    const input =
      '“Hello\tworld” — this is a ‘clean’ test paragraph with enough characters to pass the minimum length check.';
    const res = sanitizeText(input);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.text).toContain('"Hello world"');
      expect(res.text).toContain("'clean'");
      expect(res.text).toContain(' - ');
    }
  });

  it('rejects text shorter than 80 characters', () => {
    const res = sanitizeText('Too short to race.');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('too short');
    }
  });

  it('rejects text longer than 1000 characters', () => {
    const res = sanitizeText('word '.repeat(250));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('too long');
    }
  });

  it('strips zero-width and control characters cleanly', () => {
    const dirty =
      'Clean\u200B text\u0007 with invisible characters removed cleanly so every racer has a fair typing experience here.';
    const res = sanitizeText(dirty);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.text).not.toContain('\u200B');
      expect(res.text).not.toContain('\u0007');
    }
  });

  it('rejects emojis in custom text', () => {
    const res = sanitizeText(
      'Racing with emojis 🚀 is not allowed because players cannot type them on standard keyboards easily.'
    );
    expect(res.ok).toBe(false);
  });
});
