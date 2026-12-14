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

/** The daily reward's 7 days. Each member's Day 1 is the day they signed up (CLAUDE.md §4.6). */
export const WEEKDAYS = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'] as const;
