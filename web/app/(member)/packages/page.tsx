'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';

import { Button, ButtonLink, HexBadge, MiniStats, PageTitle, Pill, QueryView } from '@/components/ui';
import type { Config, OwnedPackage } from '@/lib/api';
import { both, useConfig, usePackages } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd, percentOf } from '@/lib/money';
import type { TierKey } from '@/lib/theme';

// Same as the app's Packages tab (CLAUDE.md §4.4, §4.5.2). Paid only from the wallet.
export default function PackagesPage() {
  const config = useConfig();
  const packages = usePackages();
  return <QueryView query={both(config, packages)}>{([c, p]) => <Body config={c} mine={p} />}</QueryView>;
}

function Body({ config, mine }: { config: Config; mine: OwnedPackage[] }) {
  const { packageLinkRewardPercent: percent, packageLinkSlots: slots } = config.settings;
  const [selected, setSelected] = useState<TierKey>('platinum');
  const owned = new Set(mine.map((p) => p.tier));
  const chosen = config.catalog.find((p) => p.tier === selected) ?? config.catalog[0];
  const chosenPerSale = percentOf(chosen.price, percent);
  // A tier can be bought again only when every package of it is full (CLAUDE.md §4.4).
  const notFull = (tier: TierKey) => mine.find((m) => m.tier === tier && m.buyers.length < slots);
  const open = notFull(chosen.tier);

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Packages" note={`Every package gives you its own link with ${slots} slots.`} />
      <MiniStats
        items={[
          { label: 'Slots', value: `${slots} each` },
          { label: 'Link reward', value: `${percent}%` },
          { label: 'Paid from', value: 'Wallet' },
        ]}
      />

      <div role="radiogroup" aria-label="Choose a package" className="grid gap-3 sm:grid-cols-2">
        {config.catalog.map((p) => {
          const perSale = percentOf(p.price, percent);
          const on = selected === p.tier;
          return (
            <button
              key={p.tier}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setSelected(p.tier)}
              className={cn(
                'flex flex-col gap-3 rounded-3xl border bg-surface p-4 text-left transition focus-visible:outline-2 focus-visible:outline-blue',
                on ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-muted/50',
              )}
            >
              <span className="flex items-center gap-3">
                <HexBadge tier={p.tier} size={44} />
                <span className="flex-1">
                  <span className="flex items-center gap-2 font-bold">
                    {TIER_NAMES[p.tier]}
                    {owned.has(p.tier) ? <Pill tone="success">{notFull(p.tier) ? 'Active' : 'Full'}</Pill> : null}
                  </span>
                  <span className="block text-xs text-muted">Earn {formatUsd(perSale)} per sale on your link</span>
                </span>
                <span className="text-2xl font-extrabold">{formatUsd(p.price, { whole: true })}</span>
              </span>
              <span className="flex gap-6 text-xs">
                <span>
                  <span className="block text-muted">Per sale</span>
                  <span className="font-bold">{formatUsd(perSale)}</span>
                </span>
                <span>
                  <span className="block text-muted">Up to</span>
                  <span className="font-bold">{formatUsd(perSale * BigInt(slots))}</span>
                </span>
                {on ? (
                  <span className="ml-auto inline-flex items-center gap-1 self-end font-bold text-blue">
                    <Check className="size-4" aria-hidden /> Selected
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {/* Summary of the chosen package, kept in view above the bottom tabs. */}
      <div className="sticky bottom-20 z-20 flex items-center gap-3 rounded-3xl border border-border bg-bg/95 p-4 shadow-2xl backdrop-blur lg:bottom-6">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">
            {TIER_NAMES[chosen.tier]} · {slots} slots
          </p>
          <p className="text-[13px] font-semibold">
            {open ? `Buy again when your link is full · ${open.buyers.length}/${slots} used` : `Earn up to ${formatUsd(chosenPerSale * BigInt(slots))} from your link`}
          </p>
        </div>
        {open ? (
          <Button disabled>Active</Button>
        ) : (
          <ButtonLink href={`/checkout?tier=${chosen.tier}`}>Buy · {formatUsd(chosen.price, { whole: true })}</ButtonLink>
        )}
      </div>
    </div>
  );
}
