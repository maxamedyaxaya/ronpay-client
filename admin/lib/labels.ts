import type { TierKey } from './types';

export const TIER_NAMES: Record<TierKey, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  royal: 'Royal Diamond',
};

/** Tier colour classes (tokens from tailwind-preset.js). */
export const TIER_TEXT: Record<TierKey, string> = {
  bronze: 'text-tier-bronze',
  silver: 'text-tier-silver',
  gold: 'text-tier-gold',
  platinum: 'text-tier-platinum',
  diamond: 'text-tier-diamond',
  royal: 'text-tier-royal',
};
export const TIER_BG: Record<TierKey, string> = {
  bronze: 'bg-tier-bronze',
  silver: 'bg-tier-silver',
  gold: 'bg-tier-gold',
  platinum: 'bg-tier-platinum',
  diamond: 'bg-tier-diamond',
  royal: 'bg-tier-royal',
};

/** Short day names, Monday first (the daily reward week runs Mon–Sun, CLAUDE.md §4.6). */
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
