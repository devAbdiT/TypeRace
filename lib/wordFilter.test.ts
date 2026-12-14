import { describe, it, expect } from 'vitest';
import {
  normalizeForFilter,
  containsBlockedWord,
  sanitizeMessage,
  type BlocklistConfig,
} from './wordFilter';

const TEST_BLOCKLIST: BlocklistConfig = {
  severe: ['badword', 'rudeplaceholder'],
  mild: ['darnplaceholder'],
};

describe('wordFilter', () => {
  it('normalizes leetspeak, zero-width chars, separators, and repeated letters', () => {
    expect(normalizeForFilter('B4d\u200B\/\/')).toContain('ba');
    expect(normalizeForFilter('b.a.d.w.o.r.d')).toBe('badword');
    expect(normalizeForFilter('b4dw0rd')).toBe('badword');
    expect(normalizeForFilter('baaaadwoooord')).toBe('baadwoord');
  });

  it('catches obfuscated blocked words using word boundaries', () => {
    expect(containsBlockedWord('this has b4dw0rd inside', TEST_BLOCKLIST.severe)).toBe('badword');
    expect(containsBlockedWord('b.a.d.w.o.r.d!', TEST_BLOCKLIST.severe)).toBe('badword');
  });

  it('avoids the Scunthorpe problem on innocent words containing blocked substrings', () => {
    expect(containsBlockedWord('Scunthorpe class assassin cocktail', TEST_BLOCKLIST.severe)).toBeNull();
    expect(containsBlockedWord('superbadwordish', TEST_BLOCKLIST.severe)).toBeNull();
  });

  it('strips URLs, emails, and phone numbers from chat messages', () => {
    const res = sanitizeMessage(
      'Check https://spam.com or email me@test.com or call +1 555-234-5678 hi!',
      TEST_BLOCKLIST
    );
    expect(res.ok).toBe(true);
    expect(res.text).toBe('Check or email or call hi!');
  });

  it('rejects severe matches and masks mild ones with ***', () => {
    const severe = sanitizeMessage('you are a b4dw0rd', TEST_BLOCKLIST);
    expect(severe.ok).toBe(false);
    expect(severe.reason).toBe('Message not allowed');

    const mild = sanitizeMessage('oh darnplaceholder that was close', TEST_BLOCKLIST);
    expect(mild.ok).toBe(true);
    expect(mild.text).toBe('oh *** that was close');
  });

  it('rejects empty messages and messages over 200 graphemes', () => {
    expect(sanitizeMessage('https://onlylink.com', TEST_BLOCKLIST).ok).toBe(false);
    expect(sanitizeMessage('a'.repeat(201), TEST_BLOCKLIST).ok).toBe(false);
    expect(sanitizeMessage('a'.repeat(200), TEST_BLOCKLIST).ok).toBe(true);
  });
});
