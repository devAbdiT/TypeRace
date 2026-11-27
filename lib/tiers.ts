export type TierName = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';

export interface TierInfo {
  name: TierName;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: string;
  minRating: number;
  nextTierAt: number | null;
  progressPercent: number;
}

const TIERS: Array<{
  name: TierName;
  minRating: number;
  nextTierAt: number | null;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: string;
}> = [
  {
    name: 'Diamond',
    minRating: 1600,
    nextTierAt: null,
    color: 'text-cyan-300',
    bgColor: 'bg-cyan-500/15',
    borderColor: 'border-cyan-400/40',
    icon: '💎',
  },
  {
    name: 'Platinum',
    minRating: 1400,
    nextTierAt: 1600,
    color: 'text-teal-300',
    bgColor: 'bg-teal-500/15',
    borderColor: 'border-teal-400/40',
    icon: '🛡️',
  },
  {
    name: 'Gold',
    minRating: 1200,
    nextTierAt: 1400,
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/15',
    borderColor: 'border-amber-400/40',
    icon: '🥇',
  },
  {
    name: 'Silver',
    minRating: 1000,
    nextTierAt: 1200,
    color: 'text-slate-300',
    bgColor: 'bg-slate-400/15',
    borderColor: 'border-slate-400/40',
    icon: '🥈',
  },
  {
    name: 'Bronze',
    minRating: 0,
    nextTierAt: 1000,
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/15',
    borderColor: 'border-orange-500/40',
    icon: '🥉',
  },
];

export function getTier(rating: number): TierInfo {
  const safeRating = Math.max(0, rating);
  const tier = TIERS.find((t) => safeRating >= t.minRating) ?? TIERS[TIERS.length - 1];

  let progressPercent = 100;
  if (tier.nextTierAt !== null) {
    const span = tier.nextTierAt - tier.minRating;
    progressPercent = Math.min(
      100,
      Math.max(0, Math.round(((safeRating - tier.minRating) / span) * 100))
    );
  }

  return {
    name: tier.name,
    color: tier.color,
    bgColor: tier.bgColor,
    borderColor: tier.borderColor,
    icon: tier.icon,
    minRating: tier.minRating,
    nextTierAt: tier.nextTierAt,
    progressPercent,
  };
}
