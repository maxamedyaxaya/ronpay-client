'use client';

import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';

import { RevenueChart } from '@/components/RevenueChart';
import { Card, CardHeader, PageHeader, QueryView, Stat } from '@/components/ui';
import { WithdrawalTable } from '@/components/WithdrawalTable';
import { longDate } from '@/lib/dates';
import { useDashboard } from '@/lib/hooks';
import { formatUsd } from '@/lib/money';
import type { Dashboard } from '@/lib/types';

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 16.
export default function DashboardPage() {
  const q = useDashboard();
  return (
    <>
      <PageHeader title="Dashboard" note={longDate(new Date().toISOString())} />
      <QueryView query={q} rows={8}>
        {(d) => <Body d={d} />}
      </QueryView>
    </>
  );
}

function Line({ label, value, strong, tone }: { label: string; value: bigint; strong?: boolean; tone?: 'success' | 'danger' }) {
  return (
    <div className={`flex justify-between py-2 text-sm ${strong ? 'border-t border-border pt-3 font-bold' : ''}`}>
      <span className={strong ? '' : 'text-muted'}>{label}</span>
      <span className={`tabular-nums font-bold ${tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : ''}`}>{formatUsd(value)}</span>
    </div>
  );
}

function Body({ d }: { d: Dashboard }) {
  const s = d.stats;
  const kept = d.chart.reduce((sum, p) => sum + p.revenue - p.payouts, 0n);
  const revenue14 = d.chart.reduce((sum, p) => sum + p.revenue, 0n);
  const t = d.today;
  const todayLeft = t.received + t.commission - t.rewardsOwed - t.dailyOwed;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total users" value={s.users.toLocaleString('en')} note={`+${s.usersThisWeek} this week`} tone="success" />
        <Stat label="Package revenue" value={formatUsd(s.revenue)} note="All time" />
        <Stat label="Invite & link rewards" value={formatUsd(s.rewardsPaid)} note={`${s.rewardCount} rewards`} />
        <Stat label="Daily rewards paid" value={formatUsd(s.dailyPaid)} note={`${s.dailyClaims.toLocaleString('en')} claims`} />
        <Stat label="Pending withdrawals" value={formatUsd(s.pendingWithdrawals)} note={`${s.pendingWithdrawalCount} requests`} tone="gold" />
        <Stat label="Company balance" value={formatUsd(s.companyBalance)} note="After everything owed" tone="success" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card className="p-5">
          <p className="text-xs text-muted">Package revenue vs rewards paid · last 14 days</p>
          <p className="mb-3 mt-1 flex flex-wrap items-baseline gap-x-3 text-2xl font-extrabold">
            {formatUsd(revenue14)} <span className="text-sm font-bold text-success">{formatUsd(kept)} kept after rewards</span>
          </p>
          <RevenueChart points={d.chart} />
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <h2 className="mb-2 text-[15px] font-bold">Today’s money check</h2>
            <Line label="Received (packages)" value={t.received} />
            <Line label="Withdrawal commission" value={t.commission} />
            <Line label="Invite & link rewards" value={t.rewardsOwed} />
            <Line label="Daily rewards" value={t.dailyOwed} />
            <Line label="Withdrawals paid" value={t.withdrawalsPaid} />
            <Line label="Kept today" value={todayLeft} strong tone={todayLeft >= 0n ? 'success' : 'danger'} />
          </Card>
          {d.flagged ? (
            <Link href="/referrals" className="flex gap-3 rounded-2xl border border-gold/30 bg-gold/10 p-4 text-sm hover:border-gold/60">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
              <span>
                <b className="text-gold">{d.flagged.count} accounts flagged</b>
                <span className="block text-xs text-ink/80">{d.flagged.detail}</span>
                <span className="mt-1 block text-xs font-bold text-gold">Review in the referral tree →</span>
              </span>
            </Link>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader
          title="Pending withdrawals"
          note="Oldest first"
          right={
            <Link href="/withdrawals" className="text-sm font-bold text-blue hover:underline">
              All withdrawals →
            </Link>
          }
        />
        <WithdrawalTable rows={d.pendingWithdrawals} status="PENDING" />
      </Card>
    </>
  );
}
