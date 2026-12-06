'use client';

import { useState } from 'react';

import { Button, Card, Notice, PageHeader, QueryView, TextInput, Toggle, cn, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { useAction, usePackages } from '@/lib/hooks';
import { TIER_BG, TIER_TEXT } from '@/lib/labels';
import { formatPercent, formatUsd, parseUsd, percentOf } from '@/lib/money';
import type { PackageChange, PackageTier } from '@/lib/types';

const hex = 'polygon(25% 5%,75% 5%,100% 50%,75% 95%,25% 95%,0 50%)';
const priceText = (t: PackageTier) => formatUsd(t.price).slice(1).replace(/,/g, '');
const changeOf = (t: PackageTier): PackageChange => ({ name: t.name, priceText: priceText(t), visible: t.visible, rewardPercent: t.rewardPercent, slots: t.slots });

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 20. Each package has its own link
// reward % and slots (§4.5.2, owner's request Dec 2026); they apply to new purchases only.
export default function PackagesPage() {
  const tiers = usePackages();
  const [editing, setEditing] = useState<PackageTier['tier'] | null>(null);

  return (
    <>
      <PageHeader title="Packages" note="Price, link reward, slots and visibility of each package. Changes apply to new purchases only." />
      <QueryView query={tiers} rows={6}>
        {(list) => (
          <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
            <div className="flex flex-col gap-3">
              {list.map((t) => (
                <Row key={t.tier} t={t} active={editing === t.tier} onEdit={() => setEditing(t.tier)} />
              ))}
            </div>
            {editing ? <Editor key={editing} t={list.find((x) => x.tier === editing)!} onDone={() => setEditing(null)} /> : <Card className="p-5 text-sm text-muted">Pick a package to edit it.</Card>}
          </div>
        )}
      </QueryView>
    </>
  );
}

function Stat({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('text-sm', className)}>
      <span className="block text-[11px] text-muted">{label}</span>
      <b>{children}</b>
    </span>
  );
}

function Row({ t, active, onEdit }: { t: PackageTier; active: boolean; onEdit: () => void }) {
  const toast = useToast();
  const save = useAction(api.updatePackage);
  return (
    <div
      className={cn('flex flex-wrap items-center gap-4 rounded-2xl border bg-surface p-4 transition', active ? 'border-blue/60 bg-primary/10' : 'border-border hover:border-muted/50')}
    >
      <button type="button" onClick={onEdit} className="flex min-w-48 flex-1 items-center gap-3 text-left" aria-label={`Edit ${t.name}`}>
        <span className={cn('flex size-10 items-center justify-center', TIER_BG[t.tier])} style={{ clipPath: hex }} aria-hidden>
          <span className="size-6 bg-surface" style={{ clipPath: hex }} />
        </span>
        <span>
          <span className={cn('block font-bold', TIER_TEXT[t.tier])}>{t.name}</span>
          <span className="text-xs text-muted">{t.owners} members</span>
        </span>
      </button>
      <Stat label="Price" className="w-20">
        {formatUsd(t.price, { whole: true })}
      </Stat>
      <Stat label="Link reward" className="w-24">
        {formatPercent(t.rewardPercent)}
      </Stat>
      <Stat label="Slots" className="w-14">
        {t.slots}
      </Stat>
      <Stat label="Reward / sale" className="w-24">
        {formatUsd(percentOf(t.price, t.rewardPercent))}
      </Stat>
      <Toggle
        label={`Show ${t.name} in the app`}
        checked={t.visible}
        disabled={save.isPending}
        onChange={(v) =>
          save.mutate([t.tier, { ...changeOf(t), visible: v }], {
            onSuccess: () => toast(v ? `${t.name} is shown in the app` : `${t.name} is hidden from the app`),
            onError: (e) => toast(errorText(e), 'danger'),
          })
        }
      />
    </div>
  );
}

function Editor({ t, onDone }: { t: PackageTier; onDone: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(t.name);
  const [price, setPrice] = useState(priceText(t));
  const [percent, setPercent] = useState(String(t.rewardPercent));
  const [slots, setSlots] = useState(String(t.slots));
  const [error, setError] = useState<string>();
  const save = useAction(api.updatePackage);
  const units = parseUsd(price);
  const pct = Number(percent);
  const n = Number(slots);
  const perSale = units && percent !== '' && pct >= 0 && pct <= 100 ? percentOf(units, pct) : null;

  return (
    <Card className="flex h-fit flex-col gap-4 p-5">
      <h2 className={cn('text-base font-bold', TIER_TEXT[t.tier])}>Edit {t.name}</h2>
      <div className="grid grid-cols-2 gap-3">
        <TextInput label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <TextInput label="Price (USD)" prefix="$" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ''))} />
        <TextInput
          label="Link reward (%)"
          hint="Of the price, per sale"
          inputMode="decimal"
          value={percent}
          onChange={(e) => setPercent(e.target.value.replace(/[^0-9.]/g, ''))}
        />
        <TextInput label="Slots per link" hint="1 to 50" inputMode="numeric" value={slots} onChange={(e) => setSlots(e.target.value.replace(/\D/g, ''))} />
      </div>
      <div className="rounded-xl bg-bg p-3 text-xs leading-5 text-ink/85">
        Reward per sale through a package link: <b>{perSale !== null ? formatUsd(perSale) : '—'}</b>
        <br />
        Max from one package link ({Number.isInteger(n) && n > 0 ? n : '—'} slots):{' '}
        <b>{perSale !== null && Number.isInteger(n) && n > 0 ? formatUsd(perSale * BigInt(n)) : '—'}</b>
      </div>
      <Notice tone="blue">Changes apply to new purchases only. Links members already have keep their reward % and slots.</Notice>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onDone}>
          Discard
        </Button>
        <Button
          loading={save.isPending}
          onClick={() => {
            if (percent === '' || !(pct >= 0 && pct <= 100)) return setError('The link reward must be 0–100%.');
            if (!Number.isInteger(n) || n < 1 || n > 50) return setError('Slots must be a whole number from 1 to 50.');
            save.mutate([t.tier, { name, priceText: price, visible: t.visible, rewardPercent: pct, slots: n }], {
              onSuccess: () => {
                toast(`${name} saved`);
                onDone();
              },
              onError: (e) => setError(errorText(e)),
            });
          }}
        >
          Save changes
        </Button>
      </div>
    </Card>
  );
}
