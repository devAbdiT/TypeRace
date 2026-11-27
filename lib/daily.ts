import { paragraphs, type ParagraphEntry } from '@/lib/paragraphs';

/**
 * Returns the UTC date string in 'YYYY-MM-DD' format.
 * Accepting an optional Date parameter makes streak transitions easy to test deterministically.
 *
 * WHY UTC:
 * Everyone worldwide gets the exact same daily challenge at the exact same moment,
 * preventing timezone spoofing or players in earlier timezones from seeing tomorrow's text early.
 * (For example, Ethiopia is UTC+3, so the new daily challenge unlocks at 3:00 AM local time.)
 */
export function getTodayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Given a 'YYYY-MM-DD' UTC date key, returns the previous UTC day in 'YYYY-MM-DD' format.
 */
export function getYesterdayKey(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return getTodayKey(d);
}

/**
 * Returns the last `count` UTC date keys (oldest -> newest) ending at `endDateKey`,
 * along with a short weekday label for the 7-day streak calendar.
 */
export function getLastNDaysKeys(
  count = 7,
  endDateKey: string = getTodayKey()
): Array<{ dateKey: string; dayLabel: string }> {
  const end = new Date(`${endDateKey}T00:00:00.000Z`);
  const result: Array<{ dateKey: string; dayLabel: string }> = [];

  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - i);
    const dateKey = getTodayKey(d);
    const dayLabel = d.toLocaleDateString('en-US', {
      weekday: 'short',
      timeZone: 'UTC',
    });
    result.push({ dateKey, dayLabel: dayLabel.slice(0, 2) });
  }

  return result;
}

/**
 * Deterministically picks the same ParagraphEntry for a given 'YYYY-MM-DD' dateKey.
 * NOTE: Keep the `paragraphs` array in lib/paragraphs.ts append-only (or only add at the end),
 * because changing its length or reordering earlier entries would shift past daily paragraphs.
 */
export function getDailyParagraph(dateKey: string): ParagraphEntry {
  // Start with a non-zero seed so different dates spread out nicely
  let hash = 0;

  // Loop over every character in the 'YYYY-MM-DD' string
  for (let i = 0; i < dateKey.length; i++) {
    // Read the numeric UTF-16 code of the current character (e.g. '2' -> 50, '-' -> 45)
    const charCode = dateKey.charCodeAt(i);

    // Multiply the running hash by 31 (via bit-shift: hash * 32 - hash) and add the charCode
    hash = (hash << 5) - hash + charCode;

    // Force the result into a signed 32-bit integer so it never overflows to float/Infinity
    hash |= 0;
  }

  // Take the absolute value so modulo (%) never produces a negative array index
  const positiveHash = Math.abs(hash);

  // Map the hash cleanly into a valid index in the paragraphs array
  const index = positiveHash % paragraphs.length;

  return paragraphs[index];
}

/**
 * Returns milliseconds remaining until the next UTC midnight (00:00:00.000Z).
 */
export function getMsUntilNextChallenge(now: Date = new Date()): number {
  const nextMidnight = new Date(now);
  nextMidnight.setUTCHours(24, 0, 0, 0);
  return Math.max(0, nextMidnight.getTime() - now.getTime());
}
