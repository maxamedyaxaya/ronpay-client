'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';

import { HexBadge, Pill, SlotBar } from '@/components/ui';
import type { CatalogItem, OwnedPackage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd, percentOf } from '@/lib/money';
import { TIER_TEXT, type TierKey } from '@/lib/theme';

/**
 * The app's package cards on the website (mobile/components/ui/PackageCard.tsx): tier-coloured
 * light, a honeycomb corner, a shine that sweeps across, and a thin tier line at the bottom.
 */

const TIER_CLASS: Record<TierKey, string> = {
  bronze: 'tier-bronze border-tier-bronze/60',
  silver: 'tier-silver border-tier-silver/60',
  gold: 'tier-gold border-tier-gold/60',
  platinum: 'tier-platinum border-tier-platinum/60',
  diamond: 'tier-diamond border-tier-diamond/60',
  royal: 'tier-royal border-tier-royal/60',
};
const TIER_STRONG: Record<TierKey, string> = {
  bronze: 'border-tier-bronze',
  silver: 'border-tier-silver',
  gold: 'border-tier-gold',
  platinum: 'border-tier-platinum',
  diamond: 'border-tier-diamond',
  royal: 'border-tier-royal',
};
const TIER_DOT: Record<TierKey, string> = {
  bronze: 'bg-tier-bronze',
  silver: 'bg-tier-silver',
  gold: 'bg-tier-gold',
  platinum: 'bg-tier-platinum',
  diamond: 'bg-tier-diamond',
  royal: 'bg-tier-royal',
};

/** Honeycomb lines in the tier colour (top-right corner). */
function Honeycomb({ className }: { className?: string }) {
  const hex = (x: number, y: number) => `${x},${y - 20} ${x + 17},${y - 10} ${x + 17},${y + 10} ${x},${y + 20} ${x - 17},${y + 10} ${x - 17},${y - 10}`;
  const cells: [number, number][] = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) cells.push([c * 34 + (r % 2 ? 17 : 0), r * 30]);
  return (
    <svg viewBox="0 0 200 140" className={cn('pointer-events-none absolute', className)} aria-hidden>
      {cells.map(([x, y], i) => (
        <polygon key={i} points={hex(x, y)} fill="none" stroke="var(--tier)" strokeOpacity={i % 7 === 3 ? 0.45 : 0.2} strokeWidth={1.2} />
      ))}
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-l border-border pb-0.5 pl-4">
      <p className="truncate text-[10px] font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className="text-[15px] font-bold">{value}</p>
    </div>
  );
}

/** An owned package, like the cards in the app's Home slider. Opens the package page. */
export function OwnedPackageCard({ p, className }: { p: OwnedPackage; className?: string }) {
  const perReferral = percentOf(p.price, p.rewardPercent);
  const used = Math.min(p.buyers.length, p.slots);
  return (
    <Link
      href={`/team/${p.id}`}
      className={cn('pkg-shine relative flex aspect-[1/0.58] min-h-44 flex-col justify-between overflow-hidden rounded-3xl border bg-surface p-4 transition hover:brightness-110', TIER_CLASS[p.tier], className)}
    >
      <span className="pkg-light pointer-events-none absolute inset-0" aria-hidden />
      <Honeycomb className="-right-10 -top-6 h-28 w-48" />
      <div className="relative flex items-center gap-3">
        <span className="relative">
          <span className="pkg-glow pointer-events-none absolute -inset-6 rounded-full" aria-hidden />
          <HexBadge tier={p.tier} size={44} />
        </span>
        <p className="flex-1 truncate text-xl font-extrabold">{TIER_NAMES[p.tier]}</p>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-success/30 bg-bg px-2.5 py-1 text-xs font-semibold text-success">
          <span className="size-1.5 rounded-full bg-success" aria-hidden />
          Active
        </span>
      </div>
      <div className="relative flex items-end gap-4">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted">Price</p>
          <p className={cn('text-[22px] font-extrabold', TIER_TEXT[p.tier])}>{formatUsd(p.price, { whole: true })}</p>
        </div>
        <Stat label="Per referral" value={formatUsd(perReferral)} />
        <Stat label="Up to" value={formatUsd(perReferral * BigInt(p.slots))} />
      </div>
      <div className="relative">
        <SlotBar used={used} total={p.slots} tier={p.tier} />
      </div>
      <span className="pkg-line pointer-events-none absolute inset-x-0 bottom-0 h-0.5" aria-hidden />
    </Link>
  );
}

/** A tier the member doesn't own yet: the same tier-coloured card, with a Buy pill. Opens checkout. */
export function BuyPackageCard({ p, className }: { p: CatalogItem; className?: string }) {
  const perReferral = percentOf(p.price, p.rewardPercent);
  return (
    <Link
      href={`/checkout?tier=${p.tier}`}
      aria-label={`Buy ${TIER_NAMES[p.tier]} for ${formatUsd(p.price, { whole: true })}`}
      className={cn('pkg-shine relative flex aspect-[1/0.58] min-h-44 flex-col justify-between overflow-hidden rounded-3xl border bg-surface p-4 transition hover:brightness-110', TIER_CLASS[p.tier], className)}
    >
      <span className="pkg-light pointer-events-none absolute inset-0" aria-hidden />
      <Honeycomb className="-right-10 -top-6 h-28 w-48" />
      <div className="relative flex items-center gap-3">
        <span className="relative">
          <span className="pkg-glow pointer-events-none absolute -inset-6 rounded-full" aria-hidden />
          <HexBadge tier={p.tier} size={44} />
        </span>
        <p className="flex-1 truncate text-xl font-extrabold">{TIER_NAMES[p.tier]}</p>
      </div>
      <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-bold text-white">
        <Plus className="size-3.5" strokeWidth={2.6} aria-hidden />
        Buy
      </span>
      <div className="relative flex items-end gap-4">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted">Price</p>
          <p className={cn('text-[22px] font-extrabold', TIER_TEXT[p.tier])}>{formatUsd(p.price, { whole: true })}</p>
        </div>
        <Stat label="Per referral" value={formatUsd(perReferral)} />
        <Stat label="Up to" value={formatUsd(perReferral * BigInt(p.slots))} />
      </div>
      <div className="relative">
        <SlotBar used={0} total={p.slots} tier={p.tier} />
      </div>
      <span className="pkg-line pointer-events-none absolute inset-x-0 bottom-0 h-0.5" aria-hidden />
    </Link>
  );
}

/**
 * Swipe (or use the arrows) between owned packages, then the tiers not bought yet (each opens
 * checkout), so the section is never empty (owner's request, Dec 2026). The last card buys another
 * one. Like the app's Home.
 */
export function PackageSlider({ packages, available = [] }: { packages: OwnedPackage[]; available?: CatalogItem[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const count = packages.length + available.length + 1;
  const step = () => {
    const el = track.current;
    const first = el?.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth + 12 : 1;
  };
  const go = (dir: -1 | 1) => track.current?.scrollBy({ left: dir * step(), behavior: 'smooth' });

  return (
    <div className="relative">
      <div
        ref={track}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / step()))}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1"
      >
        {packages.map((p) => (
          <OwnedPackageCard key={p.id} p={p} className="w-[82%] shrink-0 snap-start sm:w-[360px]" />
        ))}
        {available.map((p) => (
          <BuyPackageCard key={p.tier} p={p} className="w-[82%] shrink-0 snap-start sm:w-[360px]" />
        ))}
        <Link
          href="/packages"
          className="flex aspect-[1/0.58] min-h-44 w-[82%] shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-surface/50 hover:border-muted/50 sm:w-[360px]"
        >
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-primary/20 text-blue">
            <Plus className="size-5" aria-hidden />
          </span>
          <span className="font-bold">Buy another package</span>
          <span className="text-xs text-muted">Own several packages at once.</span>
        </Link>
      </div>

      <div className="mt-3 flex items-center justify-center gap-3">
        <button type="button" onClick={() => go(-1)} disabled={page === 0} aria-label="Previous package" className="hidden size-8 items-center justify-center rounded-full border border-border text-muted hover:text-ink disabled:opacity-30 sm:inline-flex">
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={cn('h-1.5 rounded-full transition-all', i === page ? 'w-6 bg-blue' : 'w-1.5 bg-border')} />
          ))}
        </div>
        <button type="button" onClick={() => go(1)} disabled={page >= count - 1} aria-label="Next package" className="hidden size-8 items-center justify-center rounded-full border border-border text-muted hover:text-ink disabled:opacity-30 sm:inline-flex">
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** One package in the Packages list. When selected it grows into a tier-coloured card with details (like the app). */
export function PackageRow({
  tier,
  price,
  rewardPercent,
  slots,
  activeLabel,
  selected,
  onSelect,
}: {
  tier: TierKey;
  price: bigint;
  rewardPercent: number;
  slots: number;
  activeLabel?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const perSale = percentOf(price, rewardPercent);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'relative overflow-hidden rounded-2xl bg-surface text-left transition focus-visible:outline-2 focus-visible:outline-blue',
        TIER_CLASS[tier],
        selected ? cn('pkg-shine border-2', TIER_STRONG[tier]) : 'border border-border hover:border-muted/50',
      )}
    >
      <span className={cn('pointer-events-none absolute inset-0', selected ? 'pkg-light' : 'pkg-edge')} aria-hidden />
      {selected ? <Honeycomb className="-right-12 -top-8 h-28 w-44 opacity-60" /> : null}

      <span className={cn('relative flex min-h-11 items-center gap-3 px-3.5', selected ? 'pb-2.5 pt-3.5' : 'py-3')}>
        <span className="relative">
          {selected ? <span className="pkg-glow pointer-events-none absolute -inset-5 rounded-full" aria-hidden /> : null}
          <HexBadge tier={tier} size={selected ? 46 : 38} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={cn(selected ? 'text-lg font-extrabold' : 'text-[15px] font-bold')}>{TIER_NAMES[tier]}</span>
            {activeLabel ? <Pill tone="success">{activeLabel}</Pill> : null}
          </span>
          {!selected ? <span className="block text-xs text-muted">Earn {formatUsd(perSale)} per sale on your link</span> : null}
        </span>
        <span className={cn('font-extrabold', selected ? 'text-[22px]' : 'text-lg', TIER_TEXT[tier])}>{formatUsd(price, { whole: true })}</span>
        {selected ? (
          <span className={cn('inline-flex size-6 items-center justify-center rounded-full text-bg', TIER_DOT[tier])}>
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
          </span>
        ) : null}
      </span>

      {selected ? (
        <span className="relative flex flex-col gap-3 px-3.5 pb-3.5">
          <span className="flex gap-2">
            {[
              { label: 'Per sale', value: formatUsd(perSale) },
              { label: 'Up to', value: formatUsd(perSale * BigInt(slots)) },
            ].map((d) => (
              <span key={d.label} className="flex-1 rounded-xl border border-border bg-bg/60 px-3 py-2">
                <span className="block truncate text-[10px] font-medium uppercase tracking-wider text-muted">{d.label}</span>
                <span className="block truncate text-[15px] font-bold">{d.value}</span>
              </span>
            ))}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="flex-1 text-xs font-semibold text-muted">Your link gets {slots} slots</span>
            {Array.from({ length: Math.min(slots, 12) }, (_, i) => (
              <HexBadge key={i} tier={tier} variant="outline" size={20} />
            ))}
          </span>
        </span>
      ) : null}
      <span className={cn('pkg-line pointer-events-none absolute inset-x-0 bottom-0 h-0.5', selected ? '' : 'opacity-0')} aria-hidden />
    </button>
  );
}
