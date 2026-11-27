import { getTier } from '@/lib/tiers';

interface TierBadgeProps {
  rating: number;
  showRating?: boolean;
  size?: 'sm' | 'md';
}

export default function TierBadge({
  rating,
  showRating = false,
  size = 'sm',
}: TierBadgeProps) {
  const tier = getTier(rating);

  return (
    <span
      title={`${tier.name} (${rating} Rating)`}
      className={`inline-flex items-center gap-1 rounded-full border font-mono font-bold shrink-0 ${tier.bgColor} ${tier.borderColor} ${tier.color} ${
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs'
      }`}
    >
      <span>{tier.icon}</span>
      <span>{tier.name}</span>
      {showRating && <span className="opacity-80 ml-0.5">({rating})</span>}
    </span>
  );
}
