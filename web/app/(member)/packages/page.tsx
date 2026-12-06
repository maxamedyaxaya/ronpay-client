'use client';

import { useState } from 'react';

import { PackageRow } from '@/components/PackageCards';
import { Button, ButtonLink, MiniStats, PageTitle, QueryView } from '@/components/ui';
import type { Config, OwnedPackage } from '@/lib/api';
import { both, useConfig, usePackages } from '@/lib/api/hooks';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd, percentOf } from '@/lib/money';
import type { TierKey } from '@/lib/theme';

// Same as the app's Packages tab (CLAUDE.md §4.4, §4.5.2): tap a package to open it, then buy.
// Paid only from the wallet. Each package has its own link reward % and slots.
export default function PackagesPage() {
  const config = useConfig();
  const packages = usePackages();
  return <QueryView query={both(config, packages)}>{([c, p]) => <Body config={c} mine={p} />}</QueryView>;
}

function Body({ config, mine }: { config: Config; mine: OwnedPackage[] }) {
  const catalog = config.catalog;
  const [selected, setSelected] = useState<TierKey>('platinum');
  const owned = new Set(mine.map((p) => p.tier));
  const chosen = catalog.find((p) => p.tier === selected) ?? catalog[0];
  // A tier can be bought again only when every package of it is full (CLAUDE.md §4.4).
  const notFull = (tier: TierKey) => mine.find((m) => m.tier === tier && m.buyers.length < m.slots);

  if (!chosen) return <PageTitle title="Packages" note="No packages are on sale right now. Please check again later." />;
  const open = notFull(chosen.tier);
  const chosenPerSale = percentOf(chosen.price, chosen.rewardPercent);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <PageTitle title="Packages" note="Every package gives you its own link to share and earn." />
      <MiniStats
        items={[
          { label: 'Slots', value: `${chosen.slots} each` },
          { label: 'Link reward', value: `${chosen.rewardPercent}% of price` },
          { label: 'Paid from', value: 'Wallet' },
        ]}
      />

      <div role="radiogroup" aria-label="Choose a package" className="flex flex-col gap-2.5">
        {catalog.map((p) => (
          <PackageRow
            key={p.tier}
            tier={p.tier}
            price={p.price}
            rewardPercent={p.rewardPercent}
            slots={p.slots}
            activeLabel={owned.has(p.tier) ? (notFull(p.tier) ? 'Active' : 'Full') : undefined}
            selected={chosen.tier === p.tier}
            onSelect={() => setSelected(p.tier)}
          />
        ))}
      </div>

      {/* Summary of the chosen package, kept in view above the bottom tabs. */}
      <div className="sticky bottom-20 z-20 flex items-center gap-3 rounded-3xl border border-border bg-bg/95 p-4 shadow-2xl backdrop-blur lg:bottom-6">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">
            {TIER_NAMES[chosen.tier]} · {chosen.slots} slots
          </p>
          <p className="text-[13px] font-semibold">
            {open ? `Buy again when your link is full · ${open.buyers.length}/${open.slots} used` : `Earn up to ${formatUsd(chosenPerSale * BigInt(chosen.slots))} from your link`}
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
