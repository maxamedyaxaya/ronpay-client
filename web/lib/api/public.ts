import { cacheLife } from 'next/cache';

import { publicConfig as sampleConfig } from './mock/db';
import type { CatalogItem, Settings } from './types';

const BIG = /^\$bigint:-?\d+$/;
const reviver = (_k: string, v: unknown) => (typeof v === 'string' && BIG.test(v) ? BigInt(v.slice(8)) : v);

export type PublicConfig = { catalog: CatalogItem[]; settings: Settings };

/**
 * What anyone may see without logging in (landing and invite pages): the packages the admin
 * shows, their prices and link rewards, and the invite reward. With API_URL it comes from the
 * real API's public /config and is refreshed every minute, so admin changes (a hidden package,
 * a new price) show up here too. Without API_URL: the built-in sample data.
 */
export async function publicConfig(): Promise<PublicConfig> {
  'use cache';
  cacheLife('minutes');
  const api = process.env.API_URL?.replace(/\/$/, '');
  if (!api) return sampleConfig();
  try {
    const res = await fetch(`${api}/config`);
    if (!res.ok) throw new Error(`status ${res.status}`);
    const c = JSON.parse(await res.text(), reviver) as PublicConfig;
    return { catalog: c.catalog, settings: c.settings };
  } catch (e) {
    // The API is unreachable (e.g. while building): show the sample numbers until the next refresh.
    console.error('public config not loaded', e);
    return sampleConfig();
  }
}

/** "90%" when every package pays the same, "up to 90%" when they differ. */
export function rewardText(catalog: CatalogItem[]) {
  const all = catalog.map((c) => c.rewardPercent);
  const top = Math.max(0, ...all);
  return all.every((p) => p === top) ? `${top}%` : `up to ${top}%`;
}

/** "5 slots" when every package has the same, "its own number of slots" otherwise. */
export function slotsText(catalog: CatalogItem[]) {
  const first = catalog[0]?.slots ?? 0;
  return catalog.every((c) => c.slots === first) ? `${first} slots` : 'a set number of slots';
}
