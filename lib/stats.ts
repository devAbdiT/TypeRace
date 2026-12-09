import { db } from '@/lib/db';
import type { KeyStatsMap } from '@/lib/validation';

export interface ProfileSummary {
  totalRaces: number;
  bestWpm: number;
  avgWpmLast20: number;
  avgAccuracy: number;
  winRate: number | null;
  multiplayerRaces: number;
  trendDelta: number | null;
}

export interface WpmHistoryPoint {
  id: string;
  date: string;
  label: string;
  wpm: number;
  accuracy: number;
  rank: number | null;
  playersCount: number;
  mode: string;
}

export interface KeyAnalysisItem {
  key: string;
  hits: number;
  misses: number;
  accuracy: number;
  avgMs: number;
}

export interface WeakKeysResult {
  lowestAccuracyKeys: KeyAnalysisItem[];
  slowestKeys: KeyAnalysisItem[];
}

export interface ModeBest {
  mode: string;
  bestWpm: number;
  bestAccuracy: number;
  races: number;
}

/**
 * Computes summary metrics for a user using Prisma aggregate, count, and bounded findMany.
 * Guards against division by zero for new users or solo-only players.
 */
export async function getSummary(userId: string): Promise<ProfileSummary> {
  const [agg, last20, multiplayerTotal, multiplayerWins] = await Promise.all([
    db.score.aggregate({
      where: { userId, flagged: false },
      _count: { _all: true },
      _max: { wpm: true },
      _avg: { accuracy: true },
    }),
    db.score.findMany({
      where: { userId, flagged: false },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { wpm: true },
    }),
    db.score.count({
      where: { userId, flagged: false, playersCount: { gt: 1 } },
    }),
    db.score.count({
      where: { userId, flagged: false, playersCount: { gt: 1 }, rank: 1 },
    }),
  ]);

  const totalRaces = agg._count._all;
  const bestWpm = agg._max.wpm ?? 0;
  const avgAccuracy = agg._avg.accuracy ? Number(agg._avg.accuracy.toFixed(1)) : 0;

  const avgWpmLast20 =
    last20.length > 0
      ? Math.round(last20.reduce((sum, s) => sum + s.wpm, 0) / last20.length)
      : 0;

  const winRate =
    multiplayerTotal > 0
      ? Math.round((multiplayerWins / multiplayerTotal) * 100)
      : null;

  // Trend: compare average WPM of the last 10 races vs the previous 10 races
  let trendDelta: number | null = null;
  if (last20.length >= 11) {
    const recent10 = last20.slice(0, 10);
    const previous = last20.slice(10, 20);
    const recentAvg = recent10.reduce((s, r) => s + r.wpm, 0) / recent10.length;
    const prevAvg = previous.reduce((s, r) => s + r.wpm, 0) / previous.length;
    trendDelta = Math.round(recentAvg - prevAvg);
  }

  return {
    totalRaces,
    bestWpm,
    avgWpmLast20,
    avgAccuracy,
    winRate,
    multiplayerRaces: multiplayerTotal,
    trendDelta,
  };
}

/**
 * Fetches WPM and accuracy history for the last `limit` races, ordered oldest-first for charting.
 */
export async function getWpmHistory(
  userId: string,
  limit = 50
): Promise<WpmHistoryPoint[]> {
  const rows = await db.score.findMany({
    where: { userId, flagged: false },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      createdAt: true,
      wpm: true,
      accuracy: true,
      rank: true,
      playersCount: true,
      mode: true,
    },
  });

  // Reverse so chronological oldest -> newest
  return rows.reverse().map((row, idx) => ({
    id: row.id,
    date: row.createdAt.toISOString(),
    label: `#${idx + 1}`,
    wpm: row.wpm,
    accuracy: Number(row.accuracy.toFixed(1)),
    rank: row.rank,
    playersCount: row.playersCount,
    mode: row.mode,
  }));
}

/**
 * Merges per-key statistics from the last 50 races (skipping legacy rows where keyStats is null).
 * Returns the 5 lowest-accuracy keys (min 10 hits) and the 5 slowest keys by average ms.
 */
export async function getWeakKeys(userId: string): Promise<WeakKeysResult> {
  const rows = await db.score.findMany({
    where: { userId, flagged: false },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { keyStats: true },
  });

  const merged: Record<string, { hits: number; misses: number; totalMs: number }> = {};

  for (const row of rows) {
    if (!row.keyStats || typeof row.keyStats !== 'object' || Array.isArray(row.keyStats)) {
      continue; // Skip old Score rows with keyStats null
    }

    const statsObj = row.keyStats as KeyStatsMap;
    for (const [char, entry] of Object.entries(statsObj)) {
      if (
        !entry ||
        typeof entry.hits !== 'number' ||
        typeof entry.misses !== 'number' ||
        typeof entry.totalMs !== 'number'
      ) {
        continue;
      }

      if (!merged[char]) {
        merged[char] = { hits: 0, misses: 0, totalMs: 0 };
      }
      merged[char].hits += entry.hits;
      merged[char].misses += entry.misses;
      merged[char].totalMs += entry.totalMs;
    }
  }

  const eligible: KeyAnalysisItem[] = [];
  for (const [key, data] of Object.entries(merged)) {
    if (data.hits < 10) continue; // Require minimum 10 hits to avoid noise
    const totalAttempts = data.hits + data.misses;
    if (totalAttempts <= 0) continue;

    eligible.push({
      key,
      hits: data.hits,
      misses: data.misses,
      accuracy: Number(((data.hits / totalAttempts) * 100).toFixed(1)),
      avgMs: Math.round(data.totalMs / totalAttempts),
    });
  }

  const lowestAccuracyKeys = [...eligible]
    .sort((a, b) => {
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      return b.misses - a.misses;
    })
    .slice(0, 5);

  const slowestKeys = [...eligible]
    .sort((a, b) => b.avgMs - a.avgMs)
    .slice(0, 5);

  return { lowestAccuracyKeys, slowestKeys };
}

/**
 * Returns personal bests grouped by game mode using Prisma groupBy.
 */
export async function getPersonalBestsByMode(userId: string): Promise<ModeBest[]> {
  const groups = await db.score.groupBy({
    by: ['mode'],
    where: { userId, flagged: false },
    _max: { wpm: true, accuracy: true },
    _count: { _all: true },
  });

  return groups.map((g) => ({
    mode: g.mode,
    bestWpm: g._max.wpm ?? 0,
    bestAccuracy: g._max.accuracy ? Number(g._max.accuracy.toFixed(1)) : 0,
    races: g._count._all,
  }));
}

/**
 * Fetches the last 10 races for the profile history table.
 */
export async function getRecentRaces(userId: string, limit = 10) {
  return db.score.findMany({
    where: { userId, flagged: false },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      createdAt: true,
      wpm: true,
      accuracy: true,
      errors: true,
      rank: true,
      playersCount: true,
      mode: true,
      replay: { select: { id: true } },
    },
  });
}

/**
 * Merges raw keyStats across the last 50 races for rendering the Profile KeyHeatmap.
 */
export async function getMergedKeyStats(userId: string): Promise<KeyStatsMap> {
  const rows = await db.score.findMany({
    where: { userId, flagged: false },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { keyStats: true },
  });

  const merged: KeyStatsMap = {};
  for (const row of rows) {
    if (!row.keyStats || typeof row.keyStats !== 'object' || Array.isArray(row.keyStats)) {
      continue;
    }
    const statsObj = row.keyStats as KeyStatsMap;
    for (const [char, entry] of Object.entries(statsObj)) {
      if (
        !entry ||
        typeof entry.hits !== 'number' ||
        typeof entry.misses !== 'number' ||
        typeof entry.totalMs !== 'number'
      ) {
        continue;
      }
      if (!merged[char]) {
        merged[char] = { hits: 0, misses: 0, totalMs: 0 };
      }
      merged[char].hits += entry.hits;
      merged[char].misses += entry.misses;
      merged[char].totalMs += entry.totalMs;
    }
  }
  return merged;
}
