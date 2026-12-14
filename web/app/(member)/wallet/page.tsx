'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Plus, Search } from 'lucide-react';

import { TxRow, txText } from '@/components/TxRow';
import { Button, ButtonLink, Card, Chips, MiniStats, PageTitle, QueryView, TestBox } from '@/components/ui';
import type { Tx, TxKind, Wallet } from '@/lib/api';
import { useDevAdminAction, useWallet } from '@/lib/api/hooks';
import { formatUsd } from '@/lib/money';

type Filter = 'all' | TxKind;

// Same as the app's Wallet tab (docs/RoonPay-UI-Design-v1.1.pdf, page 13).
export default function WalletPage() {
  const wallet = useWallet();
  return <QueryView query={wallet}>{(w) => <Body w={w} />}</QueryView>;
}

function Body({ w }: { w: Wallet }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const rows = w.history
    .filter((t) => filter === 'all' || t.kind === filter)
    .filter((t) => {
      if (!q) return true;
      const { title, subtitle } = txText(t);
      return `${title} ${subtitle}`.toLowerCase().includes(q);
    });

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Wallet" />

      <section aria-label="Balance" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-violet p-4 sm:p-6">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-bg/30" aria-hidden />
        <div className="relative">
          <p className="text-[13px] font-medium text-white/90 sm:text-sm">Available balance</p>
          <p className="mt-1 flex items-end gap-1.5">
            <span className="text-[30px] font-extrabold leading-[38px] text-white sm:text-[40px] sm:leading-[48px]">{formatUsd(w.available)}</span>
            <span className="mb-1.5 text-xs font-semibold text-white/85 sm:mb-2 sm:text-sm">USD</span>
          </p>
          <p className="text-xs text-white/80">{formatUsd(w.locked)} locked in pending withdrawals</p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3">
            <ButtonLink href="/deposit" variant="light" icon={Plus} size="sm" className="sm:min-h-12 sm:text-[15px]">
              Deposit
            </ButtonLink>
            <ButtonLink href="/withdraw" variant="glass" icon={ArrowUpRight} size="sm" className="sm:min-h-12 sm:text-[15px]">
              Withdraw
            </ButtonLink>
          </div>
        </div>
      </section>

      <DevPendingDeposits history={w.history} />

      <MiniStats
        items={[
          { label: 'Invite rewards', value: formatUsd(w.inviteRewards) },
          { label: 'Daily rewards', value: formatUsd(w.dailyRewards) },
          { label: 'Withdrawn', value: formatUsd(w.withdrawn) },
        ]}
      />

      <label className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-border bg-surface px-4 focus-within:border-blue">
        <Search className="size-[17px] text-muted" aria-hidden />
        <span className="sr-only">Search by name or reference</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or reference" className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
      </label>

      <Chips
        label="Filter the history"
        value={filter}
        onChange={setFilter}
        options={[
          { key: 'all', label: 'All' },
          { key: 'invite', label: 'Invite rewards' },
          { key: 'link', label: 'Link rewards' },
          { key: 'daily', label: 'Daily rewards' },
          { key: 'purchase', label: 'Purchases' },
          { key: 'deposit', label: 'Deposits' },
          { key: 'withdrawal', label: 'Withdrawals' },
        ]}
      />

      <Card className="px-4">
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No transactions match your search.</p>
        ) : (
          rows.map((t, i) => <TxRow key={t.id} tx={t} divider={i < rows.length - 1} />)
        )}
      </Card>
    </div>
  );
}

/**
 * TEST MODE ONLY: approve pending deposits here, playing the admin, until the website talks to
 * the real API (the admin panel has its own sample data). Renders nothing in production.
 */
function DevPendingDeposits({ history }: { history: Tx[] }) {
  const act = useDevAdminAction();
  const pending = history.filter((t) => t.kind === 'deposit' && t.status === 'pending');
  if (pending.length === 0) return null;
  return (
    <TestBox title="Test mode · act as admin">
      <p className="text-[13px]">{pending.length === 1 ? '1 deposit is waiting for approval.' : `${pending.length} deposits are waiting for approval.`}</p>
      {pending.map((t) => (
        <div key={t.id} className="flex items-center gap-3 rounded-xl border border-border bg-bg px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold">
              {formatUsd(t.amount)} · {t.method ?? 'Deposit'}
            </p>
            <p className="font-mono text-[11px] text-muted">Ref {t.ref ?? '—'}</p>
          </div>
          <Button size="sm" disabled={act.isPending} onClick={() => act.mutate({ id: t.id, action: 'approve' })}>
            Approve
          </Button>
          <Link href={`/wallet/${t.id}`} className="text-[13px] font-semibold text-blue hover:underline">
            Details
          </Link>
        </div>
      ))}
    </TestBox>
  );
}
