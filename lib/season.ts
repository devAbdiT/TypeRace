import {
  RATING_MEAN,
  SEASON_LENGTH_DAYS,
  SEASON_START_WEEKDAY,
  SOFT_RESET_KEEP,
} from '@/lib/config';

/**
 * Soft-resets a player's rating toward RATING_MEAN (1000) at season rollover,
 * keeping SOFT_RESET_KEEP (50%) of their distance from the mean.
 *
 * Examples:
 * - 1600 -> 1300  (1000 + (1600 - 1000) * 0.5)
 * - 1200 -> 1100  (1000 + (1200 - 1000) * 0.5)
 * - 1000 -> 1000  (1000 + 0)
 * -  800 ->  900  (1000 + (800 - 1000) * 0.5)
 * -  600 ->  800  (1000 + (600 - 1000) * 0.5)
 */
export function softReset(rating: number): number {
  return Math.max(0, Math.round(RATING_MEAN + (rating - RATING_MEAN) * SOFT_RESET_KEEP));
}

/**
 * Returns the UTC [startsAt, endsAt) window for the 7-day season containing `date`.
 * All boundaries are UTC Monday 00:00:00.000 -> next Monday 00:00:00.000.
 * (In UTC+3 such as Ethiopia, Monday 00:00 UTC is Monday 03:00 AM local time.)
 */
export function getSeasonWindow(date: Date = new Date()): { startsAt: Date; endsAt: Date } {
  const utcDay = date.getUTCDay(); // 0=Sun, 1=Mon, ...
  const daysSinceStart = (utcDay - SEASON_START_WEEKDAY + 7) % 7;

  const startsAt = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - daysSinceStart,
      0,
      0,
      0,
      0
    )
  );

  const endsAt = new Date(
    startsAt.getTime() + SEASON_LENGTH_DAYS * 24 * 60 * 60 * 1000
  );

  return { startsAt, endsAt };
}

export type SeasonBadgeCode =
  | 'season_top1'
  | 'season_top3'
  | 'season_top10'
  | 'season_participant'
  | 'tournament_win'
  | 'tournament_final'
  | 'tournament_semifinal';

/**
 * Maps a player's final season rank and race count to earned badge codes.
 * Players with fewer than 3 ranked races in the season receive only 'season_participant'.
 */
export function badgeForRank(rank: number, races: number): SeasonBadgeCode[] {
  if (races < 3) {
    return ['season_participant'];
  }
  if (rank === 1) return ['season_top1'];
  if (rank <= 3) return ['season_top3'];
  if (rank <= 10) return ['season_top10'];
  return ['season_participant'];
}

export const BADGE_META: Record<
  SeasonBadgeCode,
  { label: string; icon: string; colorClass: string }
> = {
  season_top1: {
    label: 'Season Champion',
    icon: '🏆',
    colorClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  },
  season_top3: {
    label: 'Top 3 Finisher',
    icon: '🥉',
    colorClass: 'bg-orange-500/15 border-orange-500/40 text-orange-300',
  },
  season_top10: {
    label: 'Top 10',
    icon: '⭐',
    colorClass: 'bg-blue-500/15 border-blue-500/40 text-blue-300',
  },
  season_participant: {
    label: 'Participant',
    icon: '🎖️',
    colorClass: 'bg-slate-500/15 border-slate-500/40 text-slate-300',
  },
  tournament_win: {
    label: 'Tournament Champion',
    icon: '👑',
    colorClass: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
  },
  tournament_final: {
    label: 'Tournament Finalist',
    icon: '🥈',
    colorClass: 'bg-purple-500/15 border-purple-400/40 text-purple-200',
  },
  tournament_semifinal: {
    label: 'Tournament Semifinalist',
    icon: '⚔️',
    colorClass: 'bg-blue-500/15 border-blue-400/40 text-blue-200',
  },
};
