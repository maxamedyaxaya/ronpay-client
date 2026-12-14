import type { TierKey } from '@/lib/theme';

/** Package tier names as members see them. The admin can rename tiers later (CLAUDE.md §4.4). */
export const TIER_NAMES: Record<TierKey, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  royal: 'Royal Diamond',
};

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The daily reward's 7-day cycle, counted from each member's sign-up day (CLAUDE.md §4.6). */
export const DAYS_SHORT = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];

/**
 * Phone number hint for a mobile money method, with that network's own start: Zaad (Telesom) 063,
 * EVC Plus (Hormuud) 061, eDahab (Somtel) 062, Sahal (Golis) 090. Methods the admin adds later get
 * a plain hint.
 */
export function phonePlaceholder(methodName?: string | null) {
  const n = (methodName ?? '').toLowerCase().replace(/\s+/g, '');
  if (n.includes('zaad')) return '063 xxx xxxx';
  if (n.includes('evc')) return '061 xxx xxxx';
  if (n.includes('dahab')) return '062 xxx xxxx';
  if (n.includes('sahal')) return '090 xxx xxxx';
  return 'Your phone number';
}
