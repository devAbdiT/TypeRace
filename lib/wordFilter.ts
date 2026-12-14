import leoProfanity from 'leo-profanity';
import blocklistData from '@/data/blocklist.json';

// Load open-source English profanity list once at module initialization
leoProfanity.loadDictionary('en');
const DEFAULT_SEVERE_WORDS: string[] = leoProfanity.list();

export interface BlocklistConfig {
  severe: string[];
  mild: string[];
}

export function getDefaultBlocklist(): BlocklistConfig {
  return {
    severe: [
      ...DEFAULT_SEVERE_WORDS,
      ...(blocklistData.severe ?? []),
      ...(blocklistData.amharic ?? []),
      ...(blocklistData.afaan_oromo ?? []),
    ],
    mild: [...(blocklistData.mild ?? [])],
  };
}

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '@': 'a',
  '$': 's',
};

/**
 * Normalizes text for moderation checks:
 * 1. Unicode NFKC + lowercase
 * 2. Strip zero-width & soft-hyphen characters
 * 3. Map common leetspeak look-alikes (0->o, 1->i, 3->e, 4->a, 5->s, @->a, $->s)
 * 4. Strip punctuation separators typed between single letters (e.g., "w.o.r.d" -> "word")
 * 5. Collapse 3+ repeated characters to 2 (e.g., "woooord" -> "woord")
 */
export function normalizeForFilter(input: string): string {
  let text = input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');

  text = text.replace(/[01345@$]/g, (ch) => LEET_MAP[ch] ?? ch);

  // Collapse separators between single characters (e.g. f.u.c.k or b-a-d-w-o-r-d)
  text = text.replace(/(?<=\b[\p{L}\p{N}])[._\-*]+(?=[\p{L}\p{N}]\b)/gu, '');
  // Also handle repeated single-letter + separator chains like "b.a.d.w.o.r.d"
  text = text.replace(/\b([\p{L}\p{N}])(?:[._\-*]+([\p{L}\p{N}]))+\b/gu, (match) =>
    match.replace(/[._\-*]+/g, '')
  );

  // Collapse 3 or more identical consecutive characters to 2
  text = text.replace(/(.)\1{2,}/gu, '$1$1');

  return text;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks whether normalized text contains any blocked word using WHOLE-WORD BOUNDARIES.
 *
 * Why word boundaries matter ("Scunthorpe problem"):
 * Naive substring matching flags innocent words like "Scunthorpe", "class",
 * "assassin", or "cocktail" just because a blocked substring appears inside them.
 * Matching with Unicode-aware word boundaries avoids false positives on normal words.
 */
export function containsBlockedWord(
  text: string,
  wordList: string[] = getDefaultBlocklist().severe
): string | null {
  const normalized = normalizeForFilter(text);
  for (const rawWord of wordList) {
    const word = normalizeForFilter(rawWord).trim();
    if (!word) continue;
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(word)}(?![\\p{L}\\p{N}])`,
      'u'
    );
    if (pattern.test(normalized)) {
      return rawWord;
    }
  }
  return null;
}

export function countGraphemes(text: string): number {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
    let count = 0;
    for (const _ of segmenter.segment(text)) {
      void _;
      count += 1;
    }
    return count;
  }
  return Array.from(text).length;
}

function stripSpamPatterns(input: string): string {
  return (
    input
      // Strip email addresses first so bare-domain URL regex doesn't leave "user@" behind
      .replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, '')
      // Strip URLs (http/https/www/bare domains)
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/\bwww\.\S+/gi, '')
      .replace(/\b[a-z0-9-]+\.(com|net|org|io|dev|gg|me|tv|co|xyz)\b(\/\S*)?/gi, '')
      // Strip phone numbers (7+ digits with optional spaces/dashes/parens)
      .replace(/(?:\+?\d[\d\s\-().]{6,}\d)/g, '')
  );
}

export interface SanitizeMessageResult {
  ok: boolean;
  text: string;
  reason?: string;
}

/**
 * Sanitizes a chat message:
 * - Strips URLs, emails, and phone numbers
 * - Collapses whitespace & trims
 * - Enforces max 200 graphemes via Intl.Segmenter
 * - Rejects severe blocked words ('Message not allowed')
 * - Masks mild blocked words with '***'
 */
export function sanitizeMessage(
  rawText: string,
  customBlocklist: BlocklistConfig = getDefaultBlocklist()
): SanitizeMessageResult {
  const cleaned = stripSpamPatterns(rawText).replace(/\s+/g, ' ').trim();

  if (!cleaned) {
    return { ok: false, text: '', reason: 'Message cannot be empty' };
  }

  if (countGraphemes(cleaned) > 200) {
    return { ok: false, text: '', reason: 'Message must be 200 characters or fewer' };
  }

  if (containsBlockedWord(cleaned, customBlocklist.severe)) {
    return { ok: false, text: '', reason: 'Message not allowed' };
  }

  let output = cleaned;
  for (const mildWord of customBlocklist.mild) {
    const term = mildWord.trim();
    if (!term) continue;
    const regex = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`,
      'giu'
    );
    output = output.replace(regex, '***');
  }

  return { ok: true, text: output };
}
