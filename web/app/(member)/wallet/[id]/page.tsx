'use client';

import { useParams } from 'next/navigation';
import { Check, Clock, X, type LucideIcon } from 'lucide-react';

import { ShareButton } from '@/components/Share';
import { statusLabel, txLook, txText } from '@/components/TxRow';
import { Button, ButtonLink, Card, CopyRow, Notice, PageTitle, QueryView, TestBox } from '@/components/ui';
import type { Tx, TxStatus } from '@/lib/api';
import { useDevAdminAction, useTransaction } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { shortDate, timeOf } from '@/lib/dates';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd } from '@/lib/money';
import { useQueryParam } from '@/lib/useQueryParam';

/**
 * Receipt for any history line (CLAUDE.md §4.3: status, amounts, method, references, date).
 * Also shown right after sending a deposit or withdrawal (?fresh=1).
 */
export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const fresh = useQueryParam('fresh') === '1';
  const tx = useTransaction(id);
  return <QueryView query={tx}>{(t) => <Receipt tx={t} fresh={fresh} />}</QueryView>;
}

const kindName: Record<Tx['kind'], string> = {
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
  invite: 'Invite reward',
  link: 'Package link reward',
  daily: 'Daily reward',
  purchase: 'Package purchase',
  adjustment: 'Balance adjustment',
};

const statusLook: Record<TxStatus, { icon: LucideIcon; ring: string; text: string }> = {
  credited: { icon: Check, ring: 'bg-success/15', text: 'text-success' },
  approved: { icon: Check, ring: 'bg-success/15', text: 'text-success' },
  paid: { icon: Check, ring: 'bg-success/15', text: 'text-success' },
  pending: { icon: Clock, ring: 'bg-gold/15', text: 'text-gold' },
  rejected: { icon: X, ring: 'bg-danger/15', text: 'text-danger' },
};

function headline(t: Tx) {
  if (t.kind === 'deposit') return { pending: 'Deposit sent for review', approved: 'Deposit approved', rejected: 'Deposit rejected' }[t.status as 'pending'] ?? 'Deposit';
  if (t.kind === 'withdrawal')
    return { pending: 'Withdrawal requested', approved: 'Withdrawal approved', paid: 'Withdrawal sent', rejected: 'Withdrawal rejected' }[t.status as 'pending'] ?? 'Withdrawal';
  return kindName[t.kind];
}

function Receipt({ tx: t, fresh }: { tx: Tx; fresh: boolean }) {
  const s = statusLook[t.status];
  const look = txLook[t.kind];
  const { title } = txText(t);
  const amount = t.amount < 0n ? -t.amount : t.amount;
  const when = `${shortDate(t.at)} ${new Date(t.at).getFullYear()}, ${timeOf(t.at)}`;
  const isWithdrawal = t.kind === 'withdrawal';
  const isDeposit = t.kind === 'deposit';
  const status = t.status === 'credited' ? 'Completed' : statusLabel[t.status];

  const lines: { label: string; value: string; strong?: boolean; tone?: 'success' }[] = [
    { label: 'Status', value: status },
    { label: 'Type', value: kindName[t.kind] },
  ];
  if (t.method) lines.push({ label: 'Method', value: t.method });
  if (t.tier) lines.push({ label: 'Package', value: TIER_NAMES[t.tier] });
  if (t.name) lines.push({ label: t.kind === 'link' ? 'Bought by' : t.kind === 'adjustment' ? 'Reason' : 'Friend', value: t.name });
  if (t.day) lines.push({ label: 'Day', value: `${t.day} of 7` });
  if (isWithdrawal && t.fee !== undefined && t.receive !== undefined) {
    // Commission (CLAUDE.md §4.7): shown on the receipt too.
    lines.push({ label: 'Amount', value: formatUsd(amount) });
    lines.push({ label: 'Commission', value: t.fee > 0n ? `-${formatUsd(t.fee)}` : formatUsd(0n) });
    lines.push({ label: t.status === 'paid' ? 'You received' : 'You receive', value: formatUsd(t.receive), strong: true, tone: 'success' });
    if (t.number) lines.push({ label: 'Sent to', value: `${t.method ?? ''} · ${t.number}` });
  } else {
    lines.push({ label: 'Amount', value: formatUsd(amount), strong: true });
  }
  if (isDeposit && t.payer) lines.push({ label: t.payerAccount ? 'Name on account' : 'Paid from', value: t.payer });
  if (isDeposit && t.payerAccount) lines.push({ label: 'Account number', value: t.payerAccount });
  lines.push({ label: 'Date & time', value: when });

  const shareText = [`RoomPay · ${headline(t)}`, ...lines.map((l) => `${l.label}: ${l.value}`), t.ref ? `Reference: ${t.ref}` : '', `Transaction ID: ${t.id.toUpperCase()}`]
    .filter(Boolean)
    .join('\n');

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Transaction details" back="/wallet" />

      <Card className="flex flex-col items-center gap-2 px-4 pb-6 pt-7 text-center">
        <span className={cn('inline-flex size-16 items-center justify-center rounded-full', s.ring)}>
          <s.icon className={cn('size-8', s.text)} strokeWidth={2.6} aria-hidden />
        </span>
        <p className="mt-1 text-base font-bold">{headline(t)}</p>
        <p className={cn('text-[38px] font-extrabold leading-[46px]', t.amount > 0n ? 'text-success' : 'text-ink')}>{formatUsd(t.amount, { sign: true })}</p>
        <p className="flex items-center gap-1.5 text-[13px] text-muted">
          <look.icon className="size-3.5" aria-hidden />
          {title}
        </p>
        <span className={cn('mt-1 rounded-full px-3 py-1 text-xs font-bold', s.ring, s.text)}>{status}</span>
      </Card>

      <Card className="px-4">
        <dl>
          {lines.map((l, i) => (
            <div key={l.label} className={cn('flex items-center justify-between gap-4 py-3', i < lines.length - 1 && 'border-b border-border')}>
              <dt className="text-[13px] text-muted">{l.label}</dt>
              <dd className={cn('text-right', l.strong ? 'text-base font-extrabold' : 'text-sm font-bold', l.tone === 'success' && 'text-success')}>{l.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="px-4 py-1">
        {t.ref ? <CopyRow label={isWithdrawal ? 'Payout reference' : 'Transaction reference'} value={t.ref} mono /> : null}
        <CopyRow label="Transaction ID" value={t.id.toUpperCase()} mono divider={false} />
      </Card>

      {t.status === 'pending' && isDeposit ? <Notice tone="warning" title="Deposits are confirmed in less than 30 minutes after our team checks your payment." /> : null}
      {(t.status === 'pending' || t.status === 'approved') && isWithdrawal ? (
        <Notice tone="warning" title="Withdrawals are reviewed and sent within 24 hours. You’ll get a notification with the reference." />
      ) : null}
      {t.status === 'rejected' && isWithdrawal ? <Notice title="The full amount is back in your wallet." /> : null}

      <DevAdminBox tx={t} />

      <div className="grid grid-cols-2 gap-3">
        <ShareButton text={shareText} label="Share" variant="secondary" />
        <ButtonLink href={fresh ? '/home' : '/wallet'}>Done</ButtonLink>
      </div>
    </div>
  );
}

/** TEST MODE ONLY: plays the admin on this deposit or withdrawal. Renders nothing in production. */
function DevAdminBox({ tx }: { tx: Tx }) {
  const act = useDevAdminAction();
  const open = tx.status === 'pending' || (tx.kind === 'withdrawal' && tx.status === 'approved');
  if (!open || (tx.kind !== 'deposit' && tx.kind !== 'withdrawal')) return null;
  const run = (action: 'approve' | 'reject' | 'pay') => act.mutate({ id: tx.id, action });
  return (
    <TestBox title="Test mode · act as admin">
      <div className="grid grid-cols-2 gap-2">
        {tx.kind === 'deposit' ? (
          <Button size="sm" loading={act.isPending} onClick={() => run('approve')}>
            Approve
          </Button>
        ) : (
          <Button size="sm" loading={act.isPending} onClick={() => run('pay')}>
            Mark paid
          </Button>
        )}
        <Button size="sm" variant="danger" disabled={act.isPending} onClick={() => run('reject')}>
          Reject
        </Button>
      </div>
    </TestBox>
  );
}
