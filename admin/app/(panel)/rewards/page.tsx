'use client';

import { useState } from 'react';

import { Button, Card, CardHeader, Empty, PageHeader, Pills, QueryView, Stat, Table, TextInput, Tier, Toggle, cn, td, th, tr, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { useAction, useLeaderboard, useRewardStats, useSettings } from '@/lib/hooks';
import { formatUsd, parseUsd } from '@/lib/money';
import type { LeaderPeriod, Settings } from '@/lib/types';

const PERIODS: { key: LeaderPeriod; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All time' },
];

/** The daily amount keeps 4 decimals (CLAUDE.md §4.6); the admin sees them all, members see 2. */
const fourDecimals = (units: bigint) => `$${units / 10000n}.${(units % 10000n).toString().padStart(4, '0')}`;
/** Weekly total ÷ 7, rounded to the nearest $0.0001 (e.g. $0.10 → $0.0143). Same as the server. */
const dailyOf = (weekly: bigint) => (weekly * 2n + 7n) / 14n;

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 24, with the Today period (client request).
export default function RewardsPage() {
  const settings = useSettings();
  const stats = useRewardStats();
  return (
    <>
      <PageHeader title="Daily rewards & leaderboard" note="One weekly total for everyone with an active package, split into 7 daily claims" />
      {stats.data ? (
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Claimed today" value={formatUsd(stats.data.today)} tone="gold" />
          <Stat label="Last 7 days" value={formatUsd(stats.data.week)} />
          <Stat label="Last 30 days" value={formatUsd(stats.data.month)} />
        </div>
      ) : null}
      <QueryView query={settings}>
        {(s) => (
          <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
            <div className="flex flex-col gap-4">
              <Daily s={s} />
              <LeaderSettings s={s} />
            </div>
            <Board s={s} />
          </div>
        )}
      </QueryView>
    </>
  );
}

function Daily({ s }: { s: Settings }) {
  const toast = useToast();
  const save = useAction(api.saveSettings);
  const [enabled, setEnabled] = useState(s.daily.enabled);
  const [weekly, setWeekly] = useState(formatUsd(s.daily.weeklyTotal).slice(1));
  const [rule, setRule] = useState(s.daily.missedRule);
  const [error, setError] = useState<string>();
  const units = parseUsd(weekly);

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold">Daily reward</h2>
        <Toggle label="Daily reward on" checked={enabled} onChange={setEnabled} />
      </div>
      <TextInput label="Weekly total per member" prefix="$" inputMode="decimal" value={weekly} onChange={(e) => setWeekly(e.target.value.replace(/[^0-9.]/g, ''))} hint="Applies to everyone, not per package" />
      <div className="rounded-xl bg-bg p-3 text-sm">
        Each day: <b className="font-mono text-gold">{units !== null ? fourDecimals(dailyOf(units)) : '—'}</b>
        <span className="block text-xs text-muted">Weekly total ÷ 7, kept to 4 decimals. Members see it with 2 decimals.</span>
      </div>
      <Pills
        label="Missed day"
        value={rule}
        onChange={setRule}
        options={[
          { key: 'LOSE', label: 'Missed day is lost' },
          { key: 'CLAIM_UNTIL_WEEK_END', label: 'Claim until week ends' },
        ]}
      />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Button
        loading={save.isPending}
        onClick={() => {
          if (units === null) return setError('Type an amount like 0.10');
          setError(undefined);
          save.mutate([{ daily: { enabled, weeklyTotal: units, missedRule: rule } }, 'Daily reward'], {
            onSuccess: () => toast('Daily reward saved. It applies from the next 7-day cycle.'),
            onError: (e) => setError(errorText(e)),
          });
        }}
      >
        Save daily reward
      </Button>
    </Card>
  );
}

function LeaderSettings({ s }: { s: Settings }) {
  const toast = useToast();
  const save = useAction(api.saveSettings);
  const [lb, setLb] = useState(s.leaderboard);
  const toggle = (p: LeaderPeriod) => setLb((x) => ({ ...x, periods: x.periods.includes(p) ? x.periods.filter((y) => y !== p) : PERIODS.map((q) => q.key).filter((k) => k === p || x.periods.includes(k)) }));
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold">Leaderboard</h2>
        <Toggle label="Leaderboard on" checked={lb.enabled} onChange={(v) => setLb({ ...lb, enabled: v })} />
      </div>
      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-muted">Periods members can see</legend>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <label key={p.key} className={cn('flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm', lb.periods.includes(p.key) ? 'border-blue bg-primary/15' : 'border-border')}>
              <input type="checkbox" className="accent-blue" checked={lb.periods.includes(p.key)} onChange={() => toggle(p.key)} />
              {p.label}
            </label>
          ))}
        </div>
      </fieldset>
      <TextInput label="List size" inputMode="numeric" value={String(lb.size)} onChange={(e) => setLb({ ...lb, size: Number(e.target.value.replace(/\D/g, '')) || 0 })} />
      <div className="flex items-center justify-between gap-3 text-sm">
        <span>Hide flagged accounts</span>
        <Toggle label="Hide flagged accounts" checked={lb.hideFlagged} onChange={(v) => setLb({ ...lb, hideFlagged: v })} />
      </div>
      <p className="text-xs text-muted">No prizes or bonuses — the leaderboard only shows who invited the most people.</p>
      <Button
        loading={save.isPending}
        onClick={() =>
          lb.size < 3 || lb.size > 100
            ? toast('List size must be 3–100', 'danger')
            : save.mutate([{ leaderboard: lb }, 'Leaderboard'], { onSuccess: () => toast('Leaderboard saved'), onError: (e) => toast(errorText(e), 'danger') })
        }
      >
        Save leaderboard
      </Button>
    </Card>
  );
}

function Board({ s }: { s: Settings }) {
  const [period, setPeriod] = useState<LeaderPeriod>('week');
  const q = useLeaderboard(period);
  return (
    <Card>
      <CardHeader title="Leaderboard preview" note={s.leaderboard.hideFlagged ? 'Flagged accounts are hidden' : 'Flagged accounts are shown'} right={<Pills label="Period" value={period} onChange={setPeriod} options={PERIODS} />} />
      <QueryView query={q} rows={8}>
        {(rows) =>
          rows.length === 0 ? (
            <Empty>Nobody joined from an invite in this period.</Empty>
          ) : (
            <Table label="Leaderboard">
              <thead>
                <tr>
                  <th className={th}>#</th>
                  <th className={th}>Member</th>
                  <th className={th}>Package</th>
                  <th className={`${th} text-right`}>Joined from link</th>
                  <th className={`${th} text-right`}>Earned from invites</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={cn(td, 'font-bold', r.rank <= 3 ? 'text-gold' : 'text-muted')}>{r.rank}</td>
                    <td className={`${td} font-semibold`}>{r.name}</td>
                    <td className={td}>
                      <Tier tier={r.topTier} />
                    </td>
                    <td className={`${td} text-right font-bold tabular-nums`}>{r.invites}</td>
                    <td className={`${td} text-right tabular-nums text-success`}>{formatUsd(r.earned)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        }
      </QueryView>
    </Card>
  );
}
