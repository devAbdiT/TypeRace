import crypto from 'crypto';
import { db } from '@/lib/db';

const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

export function generateChallengeCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += BASE32_ALPHABET[bytes[i] % BASE32_ALPHABET.length];
  }
  return code;
}

export interface ChallengeLeaderboardRow {
  attemptId: string;
  displayName: string;
  userId: string | null;
  wpm: number;
  accuracy: number;
  timeTaken: number;
  beatTarget: boolean;
  finishedAt: string;
}

/**
 * Returns the top attempts for a challenge, keeping only each player's BEST run
 * (by userId for signed-in users, or guestName + guestToken for guests).
 * Excludes flagged, unfinished, and creator practice attempts.
 */
export async function getChallengeLeaderboard(
  challengeId: string,
  creatorId: string | null,
  limit = 5
): Promise<ChallengeLeaderboardRow[]> {
  const attempts = await db.challengeAttempt.findMany({
    where: {
      challengeId,
      finishedAt: { not: null },
      flagged: false,
      wpm: { not: null },
      ...(creatorId ? { NOT: { userId: creatorId } } : {}),
    },
    include: {
      user: { select: { username: true } },
    },
    orderBy: [{ wpm: 'desc' }, { accuracy: 'desc' }, { finishedAt: 'asc' }],
    take: 100,
  });

  const seenKeys = new Set<string>();
  const bestRows: ChallengeLeaderboardRow[] = [];

  for (const a of attempts) {
    if (a.wpm === null || a.accuracy === null || a.timeTaken === null || !a.finishedAt) {
      continue;
    }

    const identityKey = a.userId
      ? `user:${a.userId}`
      : `guest:${(a.guestName || 'Guest').toLowerCase()}:${a.guestToken || a.id}`;

    if (seenKeys.has(identityKey)) continue;
    seenKeys.add(identityKey);

    bestRows.push({
      attemptId: a.id,
      displayName: a.user?.username || a.guestName || 'Guest',
      userId: a.userId,
      wpm: a.wpm,
      accuracy: a.accuracy,
      timeTaken: a.timeTaken,
      beatTarget: a.beatTarget,
      finishedAt: a.finishedAt.toISOString(),
    });

    if (bestRows.length >= limit) break;
  }

  return bestRows;
}
