export interface EloPlayerInput {
  userId: string;
  rating: number;
  rank: number | null; // null = DNF (ranks below all finishers)
  rankedRaces?: number;
}

export interface EloPlayerResult {
  userId: string;
  before: number;
  after: number;
  delta: number;
}

/**
 * Standard Elo expected score of player A against player B.
 * Returns a probability in (0, 1): 0.5 when ratings are equal,
 * ~0.76 when A is +200 above B, ~0.91 when A is +400 above B.
 */
export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

/**
 * Pure multiplayer Elo calculator using pairwise comparison.
 * - Every pair of players is compared: better rank scores 1, worse scores 0, ties (including DNF vs DNF) score 0.5.
 * - DNF (rank === null) always ranks below every finisher.
 * - Dividing by (n - 1) keeps rating swings consistent regardless of lobby size.
 * - New players (< 10 ranked races) use K = 48 so they reach their true tier faster; established players use K = 32.
 * - Final ratings are clamped at 0 so a rating can never become negative.
 */
export function calculateRaceRatings(players: EloPlayerInput[]): EloPlayerResult[] {
  const n = players.length;
  if (n === 0) return [];
  if (n === 1) {
    const p = players[0];
    const safeRating = Math.max(0, Math.round(p.rating));
    return [{ userId: p.userId, before: safeRating, after: safeRating, delta: 0 }];
  }

  return players.map((playerA, i) => {
    const kFactor = (playerA.rankedRaces ?? 10) < 10 ? 48 : 32;
    const rankA = playerA.rank ?? Number.POSITIVE_INFINITY;

    let scoreDiffSum = 0;

    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const playerB = players[j];
      const rankB = playerB.rank ?? Number.POSITIVE_INFINITY;

      let actual = 0.5;
      if (rankA < rankB) {
        actual = 1;
      } else if (rankA > rankB) {
        actual = 0;
      }

      const expected = expectedScore(playerA.rating, playerB.rating);
      scoreDiffSum += actual - expected;
    }

    const rawDelta = (kFactor / (n - 1)) * scoreDiffSum;
    const roundedDelta = Math.round(rawDelta);
    const before = Math.max(0, Math.round(playerA.rating));
    const after = Math.max(0, before + roundedDelta);

    return {
      userId: playerA.userId,
      before,
      after,
      delta: after - before,
    };
  });
}
