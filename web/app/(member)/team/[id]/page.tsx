'use client';

import { useParams } from 'next/navigation';

import { QrBox, ShareButton } from '@/components/Share';
import { ButtonLink, Card, CopyRow, HexBadge, Notice, PageTitle, QueryView, SlotBar } from '@/components/ui';
import type { OwnedPackage } from '@/lib/api';
import { useMyInviteCode, usePackage } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { shortDate } from '@/lib/dates';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd, percentOf } from '@/lib/money';

/** One owned package and its package link (CLAUDE.md §4.5.2): share, QR, slots, earnings. */
export default function PackageDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const pkg = usePackage(id);
  return <QueryView query={pkg}>{(p) => <Body p={p} />}</QueryView>;
}

function Body({ p }: { p: OwnedPackage }) {
  // Buyers can type this code at checkout instead of opening the link (§4.5.2).
  const code = useMyInviteCode().data;
  // This link keeps the % and slots it was bought with (§4.5.2).
  const { rewardPercent: percent, slots: total } = p;
  const tier = TIER_NAMES[p.tier];
  const used = Math.min(p.buyers.length, total);
  const full = used >= total;
  const perSale = percentOf(p.price, percent);
  const earned = perSale * BigInt(used);
  const max = perSale * BigInt(total);
  const price = formatUsd(p.price, { whole: true });

  const stats = [
    { label: 'Per sale', value: formatUsd(perSale), tone: '' },
    { label: 'Earned so far', value: formatUsd(earned), tone: 'text-success' },
    { label: 'Still possible', value: formatUsd(max - earned), tone: '' },
    { label: 'Up to', value: formatUsd(max), tone: 'text-gold' },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Package details" note={`Bought ${shortDate(p.boughtAt)}`} back="/team" />

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <HexBadge tier={p.tier} size={52} />
          <div className="flex-1">
            <p className="text-lg font-bold">{tier}</p>
            <p className="text-xs text-muted">Per referral {formatUsd(perSale)} · up to {formatUsd(max)}</p>
          </div>
          <p className="text-2xl font-extrabold">{price}</p>
        </div>
        <SlotBar used={used} total={total} tier={p.tier} />
      </Card>

      {full ? (
        <>
          <Notice tone="warning" title="This link is full">
            All {total} slots are used. Buy {tier} again to get a new link with {total} new slots.
          </Notice>
          <ButtonLink href={`/checkout?tier=${p.tier}`} full>
            Buy {tier} again · {price}
          </ButtonLink>
        </>
      ) : (
        <Card className="flex flex-col gap-4 p-4">
          <div>
            <h2 className="text-[15px] font-bold">Your package link</h2>
            <p className="text-[13px] text-muted">
              When someone buys {tier} through this link or with your code, you earn {formatUsd(perSale)}.
            </p>
          </div>
          {code ? <CopyRow label="Code" value={code} mono divider={false} /> : null}
          <CopyRow label="Link" value={p.url.replace('https://', '')} mono divider={false} />
          <QrBox value={p.url} label={`QR code for your ${tier} package link`} />
          <ShareButton full text={`Join me on RoomPay and get the ${tier} package: ${p.url}`} />
        </Card>
      )}

      <h2 className="mt-2 text-[17px] font-bold">Earnings from this link</h2>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-surface px-3.5 py-3">
            <p className="text-[11px] text-muted">{s.label}</p>
            <p className={cn('mt-0.5 text-lg font-extrabold', s.tone)}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-baseline justify-between">
        <h2 className="text-[17px] font-bold">Slots</h2>
        <p className="text-xs text-muted">
          {used} of {total} used
        </p>
      </div>
      <Card className="px-4">
        <ol>
          {Array.from({ length: total }, (_, i) => {
            const b = p.buyers[i];
            return (
              <li key={i} className={cn('flex items-center gap-3 py-3', i < total - 1 && 'border-b border-border')}>
                <span className={cn('inline-flex size-10 items-center justify-center rounded-xl text-[13px] font-bold', b ? 'bg-border' : 'border border-dashed border-border text-muted')}>
                  {b ? b.initials : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-[15px] font-semibold', !b && 'text-muted')}>{b ? b.name : 'Open'}</span>
                  <span className="block text-xs text-muted">{b ? `Slot ${i + 1} · ${shortDate(b.at)}` : 'Waiting for a buyer'}</span>
                </span>
                {b ? <span className="text-[15px] font-bold text-success">{formatUsd(perSale, { sign: true })}</span> : null}
              </li>
            );
          })}
        </ol>
      </Card>

      <h2 className="mt-2 text-[17px] font-bold">How this link works</h2>
      <Card className="p-4">
        <ol className="flex flex-col gap-2.5">
          {[
            `Someone opens your link and buys the ${tier} package.`,
            `You get ${percent}% of the price (${formatUsd(perSale)}) for each sale.`,
            `Each sale uses one slot. After ${total} sales the link stops working.`,
            'You can’t use your own link.',
          ].map((line, i) => (
            <li key={i} className="flex gap-3">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[11px] font-bold text-blue">{i + 1}</span>
              <span className="text-[13px] leading-5">{line}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
