'use client';

import { useState } from 'react';

import { Button, Card, CardHeader, Empty, PageHeader, Pills, QueryView, Stat, Table, TextInput, Tier, Toggle, cn, td, th, tr, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { useAction, useLeaderboard, useRewardStats, useSettings } from '@/lib/hooks';
import { formatUsd, parseUsd } from '@/lib/money';
import type { LeaderPeriod, Settings } from '@/lib/types';
import { shortDate } from '@/lib/dates';
import { WEEKDAYS } from '@/lib/labels';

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
const sum = (xs: bigint[]) => xs.reduce((a, b) => a + b, 0n);
/** "0.0143" for a typing box (4 decimals, no $). */
const plain = (units: bigint) => fourDecimals(units).slice(1);
/** A typed day amount: 0 is allowed (no reward that day). */
const toUnits = (text: string) => (/^0*.?0*$/.test(text.trim()) && text.trim() !== '' ? 0n : parseUsd(text));
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

const MISSED = [
  { key: 'LOSE', title: 'Day is lost', note: 'The missed day is gone. Members must open the app daily.' },
  { key: 'CLAIM_UNTIL_WEEK_END', title: 'Claim until week ends', note: 'Missed days can still be claimed before the 7-day cycle ends.' },
] as const;

/** A selectable option card (title + short note), like the design's missed-day choice. */
function Choice({ checked, onSelect, title, note }: { checked: boolean; onSelect: () => void; title: string; note: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        'flex min-h-14 flex-col justify-center rounded-2xl border px-4 py-3 text-left transition-colors',
        checked ? 'border-primary bg-primary/10' : 'border-border bg-bg hover:border-muted',
      )}
    >
      <span className="text-[13px] font-semibold">{title}</span>
      <span className="mt-0.5 text-xs text-muted">{note}</span>
    </button>
  );
}

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 24, with the Today period (client request).
export default function RewardsPage() {
  const settings = useSettings();
  const stats = useRewardStats();
  return (
    <>
      <PageHeader title="Daily rewards & leaderboard" note="Rules that keep members coming back every day" />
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
  const [rule, setRule] = useState(s.daily.missedRule);
  const [week, setWeek] = useState<'this' | 'next'>('this');
  // Each day as typed, 4 decimals (e.g. "0.0143").
  const [days, setDays] = useState(() => s.daily.days.map(plain));
  const [total, setTotal] = useState(() => plain(sum(s.daily.days)));
  const [error, setError] = useState<string>();

  const monday = new Date(s.daily.thisWeekStart);
  const range = (offset: number) => `${shortDate(addDays(monday, offset).toISOString())} – ${shortDate(addDays(monday, offset + 6).toISOString())}`;
  const units = days.map(toUnits);
  const ok = units.every((u) => u !== null);

  const pickWeek = (w: 'this' | 'next') => {
    const next = (w === 'next' ? s.daily.nextDays : s.daily.days).map(plain);
    setWeek(w);
    setDays(next);
    setTotal(plain(sum(next.map((d) => toUnits(d) ?? 0n))));
  };
  // A new total is split evenly into the 7 days (total ÷ 7, 4 decimals); the days can then be changed one by one.
  const typeTotal = (text: string) => {
    setTotal(text);
    const t = toUnits(text);
    if (t !== null) setDays(Array<string>(7).fill(plain(dailyOf(t))));
  };
  const typeDay = (i: number, text: string) => {
    const next = days.map((d, j) => (j === i ? text : d));
    setDays(next);
    const u = next.map(toUnits);
    if (u.every((x) => x !== null)) setTotal(plain(sum(u as bigint[])));
  };

  const weekStart = addDays(monday, week === 'next' ? 7 : 0);
  const evenSplit = () => {
    const t = toUnits(total);
    if (t !== null) setDays(Array<string>(7).fill(plain(dailyOf(t))));
  };

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-bold">Daily rewards</h2>
          <p className="text-xs text-muted">One weekly total, split into 7 daily claims you can change one by one</p>
        </div>
        <Toggle label="Daily reward on" checked={enabled} onChange={setEnabled} />
      </div>

      <section className="flex flex-col gap-2" aria-labelledby="missed-day">
        <h3 id="missed-day" className="text-[13px] font-semibold">If a member misses a day</h3>
        <div role="radiogroup" aria-labelledby="missed-day" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {MISSED.map((o) => (
            <Choice key={o.key} checked={rule === o.key} onSelect={() => setRule(o.key)} title={o.title} note={o.note} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="applies-to">
        <h3 id="applies-to" className="text-[13px] font-semibold">Applies to</h3>
        <div role="radiogroup" aria-labelledby="applies-to" className="grid grid-cols-2 gap-2.5">
          <Choice checked={week === 'this'} onSelect={() => pickWeek('this')} title="This week" note={range(0)} />
          <Choice checked={week === 'next'} onSelect={() => pickWeek('next')} title="Next week" note={range(7)} />
        </div>
      </section>

      <TextInput label="Total for the week (USD)" prefix="$" inputMode="decimal" value={total} onChange={(e) => typeTotal(e.target.value.replace(/[^0-9.]/g, ''))} hint="Typing a total splits it evenly into the 7 days" />

      <section className="flex flex-col gap-2" aria-labelledby="each-day">
        <h3 id="each-day" className="text-[13px] font-semibold">Each day</h3>
        <div className="flex flex-col gap-2">
          {WEEKDAYS.map((name, i) => (
            <label
              key={name}
              className={cn('flex h-14 items-center gap-3 rounded-2xl border bg-bg pl-4 pr-2 focus-within:border-primary', units[i] === null ? 'border-danger' : 'border-border')}
            >
              <span className="w-10 text-[13px] font-semibold">{name}</span>
              <span className="flex-1 text-xs text-muted">{shortDate(addDays(weekStart, i).toISOString())}</span>
              <span className="text-sm text-muted">$</span>
              <input
                inputMode="decimal"
                aria-label={`${name} amount in dollars`}
                value={days[i]}
                onChange={(e) => typeDay(i, e.target.value.replace(/[^0-9.]/g, ''))}
                className="h-10 w-28 rounded-xl border border-border bg-surface px-3 text-right font-mono text-sm font-bold text-ink outline-none focus:border-primary"
              />
            </label>
          ))}
          <button
            type="button"
            onClick={evenSplit}
            className="flex h-11 items-center justify-center rounded-2xl border border-dashed border-border px-4 text-[13px] font-semibold text-muted hover:border-primary hover:text-ink"
          >
            Split the total evenly again
          </button>
        </div>
        <p className="text-xs text-muted">
          Every member can claim that day’s amount once, with or without a package. Amounts keep 4 decimals here; members see 2. They carry on to the next weeks until you set new ones.
        </p>
      </section>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Button
        loading={save.isPending}
        onClick={() => {
          if (!ok) return setError('Each day needs an amount like 0.0143 (0 for no reward that day).');
          setError(undefined);
          save.mutate([{ daily: { enabled, missedRule: rule, days: units as bigint[], week } }, 'Daily reward'], {
            onSuccess: () => toast(week === 'this' ? 'Daily reward saved. It applies from today.' : 'Daily reward saved for next week.'),
            onError: (e) => setError(errorText(e)),
          });
        }}
      >
        Save daily rewards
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
