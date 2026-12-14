export interface BracketEntry {
  userId: string;
  seed: number;
}

export interface GeneratedMatch {
  key: string;
  round: number;
  slot: number;
  player1Id: string | null;
  player2Id: string | null;
  winnerId: string | null;
  status: 'pending' | 'ready' | 'bye';
  nextMatchKey: string | null;
  nextSlotSide: 1 | 2 | null;
}

/**
 * Returns the smallest power of two >= n (minimum 2 for a valid bracket).
 * Used to pad non-power-of-two player counts with byes.
 */
export function nextPowerOfTwo(n: number): number {
  if (n <= 2) return 2;
  let p = 2;
  while (p < n) p *= 2;
  return p;
}

/**
 * Generates standard single-elimination seeding order for `size` (a power of 2).
 * Recursively pairs each seed `s` with `(currentSize + 1 - s)` so that:
 * - Seed 1 and Seed 2 sit on opposite halves and can only meet in the Final.
 * - For size 8, returns [1, 8, 4, 5, 2, 7, 3, 6] -> 1v8, 4v5, 2v7, 3v6.
 */
export function seedOrder(size: number): number[] {
  if (size <= 2) return [1, 2];
  let order = [1, 2];
  while (order.length < size) {
    const nextSize = order.length * 2;
    const expanded: number[] = [];
    for (const s of order) {
      expanded.push(s, nextSize + 1 - s);
    }
    order = expanded;
  }
  return order;
}

/**
 * Generates every match across all rounds of a single-elimination bracket.
 * - Entries should already be sorted by seed (1..N).
 * - Non-power-of-two fields are padded with byes, automatically awarded to top seeds.
 * - Bye matches auto-advance their solo player into Round 2 immediately.
 */
export function generateBracket(entries: BracketEntry[]): GeneratedMatch[] {
  if (entries.length < 2) {
    throw new Error('At least 2 entries are required to generate a bracket');
  }

  const bracketSize = nextPowerOfTwo(entries.length);
  const totalRounds = Math.log2(bracketSize);
  const seeds = seedOrder(bracketSize);

  const bySeed = new Map<number, string>();
  entries.forEach((entry, idx) => {
    const seed = entry.seed || idx + 1;
    bySeed.set(seed, entry.userId);
  });

  const matchesByKey = new Map<string, GeneratedMatch>();
  const allMatches: GeneratedMatch[] = [];

  // Create empty match shells for every round from 1 to totalRounds
  for (let round = 1; round <= totalRounds; round++) {
    const matchCount = bracketSize / Math.pow(2, round);
    for (let slot = 1; slot <= matchCount; slot++) {
      const key = `r${round}-s${slot}`;
      const nextRound = round + 1;
      const nextSlot = Math.ceil(slot / 2);
      const nextMatchKey = round < totalRounds ? `r${nextRound}-s${nextSlot}` : null;
      const nextSlotSide: 1 | 2 | null =
        round < totalRounds ? (slot % 2 === 1 ? 1 : 2) : null;

      const match: GeneratedMatch = {
        key,
        round,
        slot,
        player1Id: null,
        player2Id: null,
        winnerId: null,
        status: 'pending',
        nextMatchKey,
        nextSlotSide,
      };
      matchesByKey.set(key, match);
      allMatches.push(match);
    }
  }

  // Populate Round 1 from seedOrder pairs and auto-advance byes
  const round1Count = bracketSize / 2;
  for (let slot = 1; slot <= round1Count; slot++) {
    const seedA = seeds[(slot - 1) * 2];
    const seedB = seeds[(slot - 1) * 2 + 1];
    const p1 = bySeed.get(seedA) ?? null;
    const p2 = bySeed.get(seedB) ?? null;

    const match = matchesByKey.get(`r1-s${slot}`)!;
    match.player1Id = p1;
    match.player2Id = p2;

    if (p1 && p2) {
      match.status = 'ready';
    } else if (p1 || p2) {
      const soloWinner = p1 ?? p2!;
      match.status = 'bye';
      match.winnerId = soloWinner;

      if (match.nextMatchKey && match.nextSlotSide) {
        const nextMatch = matchesByKey.get(match.nextMatchKey)!;
        if (match.nextSlotSide === 1) nextMatch.player1Id = soloWinner;
        else nextMatch.player2Id = soloWinner;
        if (nextMatch.player1Id && nextMatch.player2Id) {
          nextMatch.status = 'ready';
        }
      }
    }
  }

  return allMatches;
}

/**
 * Pure helper returning the field updates for the next match when `winnerId`
 * advances from `match`.
 */
export function advanceWinner(
  match: { nextSlotSide: number | null },
  winnerId: string,
  nextMatch: { player1Id: string | null; player2Id: string | null }
): {
  player1Id?: string;
  player2Id?: string;
  status: 'pending' | 'ready';
} {
  const placingSide1 = match.nextSlotSide === 1;
  const p1 = placingSide1 ? winnerId : nextMatch.player1Id;
  const p2 = placingSide1 ? nextMatch.player2Id : winnerId;
  const bothReady = Boolean(p1 && p2);

  return {
    ...(placingSide1 ? { player1Id: winnerId } : { player2Id: winnerId }),
    status: bothReady ? 'ready' : 'pending',
  };
}
