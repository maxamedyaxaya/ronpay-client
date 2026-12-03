/** Package tiers in price order. Colors are Tailwind tokens (tailwind-preset.js), used by name. */
export type TierKey = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'royal';

export const TIERS: TierKey[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'royal'];

/** Full class names per tier, so Tailwind sees them (text / background tint / border). */
export const TIER_TEXT: Record<TierKey, string> = {
  bronze: 'text-tier-bronze',
  silver: 'text-tier-silver',
  gold: 'text-tier-gold',
  platinum: 'text-tier-platinum',
  diamond: 'text-tier-diamond',
  royal: 'text-tier-royal',
};
export const TIER_FILL: Record<TierKey, string> = {
  bronze: 'fill-tier-bronze',
  silver: 'fill-tier-silver',
  gold: 'fill-tier-gold',
  platinum: 'fill-tier-platinum',
  diamond: 'fill-tier-diamond',
  royal: 'fill-tier-royal',
};
export const TIER_BG: Record<TierKey, string> = {
  bronze: 'bg-tier-bronze',
  silver: 'bg-tier-silver',
  gold: 'bg-tier-gold',
  platinum: 'bg-tier-platinum',
  diamond: 'bg-tier-diamond',
  royal: 'bg-tier-royal',
};
