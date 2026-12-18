'use client';

import Link from 'next/link';
import { ArrowUpRight, Gift, Hexagon, Link2, Plus, SlidersHorizontal, UserPlus, type LucideIcon } from 'lucide-react';

import { Pill, toneBox } from '@/components/ui';
import type { Tx, TxKind, TxStatus } from '@/lib/api';
import { cn } from '@/lib/cn';
import { relativeDate } from '@/lib/dates';
import { format } from '@/lib/format';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd } from '@/lib/money';

export const txLook: Record<TxKind, { icon: LucideIcon; tone: keyof typeof toneBox }> = {
  invite: { icon: UserPlus, tone: 'blue' },
  link: { icon: Link2, tone: 'success' },
  daily: { icon: Gift, tone: 'gold' },
  purchase: { icon: Hexagon, tone: 'violet' },
  deposit: { icon: Plus, tone: 'success' },
  withdrawal: { icon: ArrowUpRight, tone: 'violet' },
  adjustment: { icon: SlidersHorizontal, tone: 'blue' },
};

export const statusLabel: Record<TxStatus, string> = { credited: 'Credited', approved: 'Approved', paid: 'Paid', pending: 'Pending', rejected: 'Rejected' };
const statusTone: Record<TxStatus, 'success' | 'gold' | 'danger'> = { credited: 'success', approved: 'success', paid: 'success', pending: 'gold', rejected: 'danger' };

/** Title and subtitle of one history line (same words as the app; also used by the Wallet search). */
export function txText(t: Tx) {
  const tier = t.tier ? TIER_NAMES[t.tier] : '';
  const when = relativeDate(t.at);
  switch (t.kind) {
    case 'invite':
      if ((t.level ?? 1) > 1)
        return { title: format('Level {level} invite reward · {name}', { level: t.level ?? 2, name: t.name ?? '' }), subtitle: format('Your team grew · {when}', { when }) };
      return { title: format('Invite reward · {name}', { name: t.name ?? '' }), subtitle: format('Bought a package · {when}', { when }) };
    case 'link':
      return { title: format('Package link reward · {name}', { name: t.name ?? '' }), subtitle: format('{tier} sale · {when}', { tier, when }) };
    case 'daily':
      return { title: 'Daily reward', subtitle: format('Day {day} of 7 · {when}', { day: t.day ?? 1, when }) };
    case 'purchase':
      return { title: format('{tier} package', { tier }), subtitle: format('Paid from wallet · {when}', { when }) };
    case 'deposit':
      return { title: format('Deposit · {method}', { method: t.method ?? '' }), subtitle: format('Ref {ref} · {when}', { ref: t.ref ?? '', when }) };
    case 'withdrawal':
      return {
        title: format('Withdrawal · {method}', { method: t.method ?? '' }),
        subtitle: t.ref ? format('{number} · Ref {ref} · {when}', { number: t.number ?? '', ref: t.ref, when }) : format('{number} · {when}', { number: t.number ?? '', when }),
      };
    case 'adjustment':
      return { title: 'Balance adjustment', subtitle: t.name ? format('{reason} · {when}', { reason: t.name, when }) : when };
  }
}

/** One history line; it opens the receipt (/wallet/<id>). */
export function TxRow({ tx, divider = true }: { tx: Tx; divider?: boolean }) {
  const { title, subtitle } = txText(tx);
  const look = txLook[tx.kind];
  return (
    <Link href={`/wallet/${tx.id}`} className={cn('-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-bg/60', divider && 'border-b border-border')}>
      <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-xl', toneBox[look.tone])}>
        <look.icon className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted">{subtitle}</span>
      </span>
      <span className="flex flex-col items-end gap-1">
        <span className={cn('text-[15px] font-bold', tx.amount > 0n ? 'text-success' : 'text-ink')}>{formatUsd(tx.amount, { sign: true })}</span>
        {tx.kind === 'purchase' ? null : <Pill tone={statusTone[tx.status]}>{statusLabel[tx.status]}</Pill>}
      </span>
    </Link>
  );
}
