import { containsBlockedWord } from '@/lib/wordFilter';

export const CUSTOM_TEXT_MIN_LENGTH = 80;
export const CUSTOM_TEXT_MAX_LENGTH = 1000;

export type SanitizeResult =
  | { ok: true; text: string }
  | { ok: false; error: string };

/**
 * Pure text sanitizer for user-submitted custom paragraphs.
 * Each rule protects gameplay fairness, keyboard compatibility, and database cleanliness.
 */
export function sanitizeText(rawInput: string): SanitizeResult {
  if (typeof rawInput !== 'string') {
    return { ok: false, error: 'Custom text must be a string.' };
  }

  // 1. Reject emojis up front so players aren't asked to type un-typeable pictographs
  if (/\p{Extended_Pictographic}/u.test(rawInput)) {
    return {
      ok: false,
      error: 'Emojis are not allowed in custom typing texts. Please remove them and try again.',
    };
  }

  let text = rawInput.normalize('NFC');

  // 2. Convert pasted tabs into 2 spaces so indentation stays consistent and printable
  text = text.replace(/\t/g, '  ');

  // 3. Replace 'smart' typographic quotes and long dashes with plain ASCII equivalents
  //    so players are never stuck trying to type characters missing from standard keyboards.
  text = text
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\u2026/g, '...');

  // 4. Remove invisible zero-width characters and ASCII control characters (except \n and \r)
  text = text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u0000-\u0009\u000B-\u000C\u000E-\u001F\u007F]/g, '');

  // 5. Normalize line endings, collapse repeated spaces on each line, and collapse blank lines
  text = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/ {2,}/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join(' ')
    .trim();

  // 6. Allow only Latin (ASCII + Latin Extended) and Ethiopic scripts + standard punctuation
  //    to avoid RTL/bidi rendering issues or unsupported scripts in this version.
  const allowedPattern = /^[\u0020-\u007E\u00A0-\u024F\u1200-\u137F\n]+$/;
  if (text.length > 0 && !allowedPattern.test(text)) {
    return {
      ok: false,
      error:
        'Only Latin and Ethiopic (Amharic) characters with standard punctuation are supported in this version.',
    };
  }

  // 7. Enforce 80 to 1000 characters so races are meaningful but fit comfortably on screen
  if (text.length < CUSTOM_TEXT_MIN_LENGTH) {
    return {
      ok: false,
      error: `Text is too short (${text.length} chars). Please enter at least ${CUSTOM_TEXT_MIN_LENGTH} characters.`,
    };
  }
  if (text.length > CUSTOM_TEXT_MAX_LENGTH) {
    return {
      ok: false,
      error: `Text is too long (${text.length} chars). Maximum allowed is ${CUSTOM_TEXT_MAX_LENGTH} characters.`,
    };
  }

  // 8. Reject spammy repeated characters (e.g. "aaaaaaaaaa" or >70% one character)
  if (/(.)\1{9,}/.test(text)) {
    return {
      ok: false,
      error: 'Text contains too many repeated identical characters.',
    };
  }

  // 9. Reject text that is mostly URLs
  const words = text.split(/\s+/).filter(Boolean);
  const urlCount = words.filter((w) => /^(https?:\/\/|www\.)/i.test(w)).length;
  if (words.length > 0 && urlCount / words.length >= 0.5) {
    return {
      ok: false,
      error: 'Text cannot consist mostly of URLs.',
    };
  }

  // 10. Reject custom text containing blocked words
  if (containsBlockedWord(text)) {
    return {
      ok: false,
      error: 'Custom text contains inappropriate language.',
    };
  }

  // 10. Server-side word filter
  if (containsBlockedWord(text)) {
    return {
      ok: false,
      error: 'Custom text contains inappropriate language. Please edit and try again.',
    };
  }

  return { ok: true, text };
}
