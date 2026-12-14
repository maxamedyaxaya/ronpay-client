'use client';

import { useState } from 'react';

import { Avatar, Card, HexBadge, Notice, PageTitle, QueryView, Segmented, TierName } from '@/components/ui';
import type { Leader, Leaderboard, LeaderPeriod } from '@/lib/api';
import { useConfig, useLeaderboard, useProfile } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { formatUsd } from '@/lib/money';
import type { TierKey } from '@/lib/theme';

/** Medal colours for places 1–3. */
const medal: Record<number, TierKey> = { 1: 'gold', 2: 'silver', 3: 'bronze' };
const medalBorder: Record<number, string> = { 1: 'border-tier-gold', 2: 'border-tier-silver', 3: 'border-tier-bronze' };
const podiumHeight: Record<number, string> = { 1: 'h-36', 2: 'h-32', 3: 'h-28' };

const PERIODS: { key: LeaderPeriod; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'all', label: 'All time' },
];

// Ranked by invited friends who bought a package (one paid invite reward each), with that money (CLAUDE.md §4.8).
// Only the periods the admin switched on are shown.
export default function LeaderboardPage() {
  const config = useConfig();
  return (
    <QueryView query={config}>
      {(c) => {
        const shown = c.features.leaderboard ? PERIODS.filter((p) => c.leaderboardPeriods.includes(p.key)) : [];
        if (shown.length === 0) {
          return (
            <div className="flex flex-col gap-5">
              <PageTitle title="Leaderboard" />
              <Notice tone="info" title="The leaderboard is not available right now." />
            </div>
          );
        }
        return <Periods shown={shown} />;
      }}
    </QueryView>
  );
}

function Periods({ shown }: { shown: typeof PERIODS }) {
  // Start on "Month" when it is shown, else the first period the admin allows.
  const [period, setPeriod] = useState<LeaderPeriod>(shown.some((p) => p.key === 'month') ? 'month' : shown[0].key);
  // If the admin hides the chosen period while the page is open, fall back to the first one.
  const current = shown.some((p) => p.key === period) ? period : shown[0].key;
  const query = useLeaderboard(current);
  const initials = useProfile().data?.initials ?? '';
  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Leaderboard" note="Ranked by invited friends who bought a package" />
      {shown.length > 1 ? <Segmented label="Period" value={current} onChange={setPeriod} options={shown} /> : null}
      <QueryView query={query}>{(b) => <Board board={b} initials={initials} />}</QueryView>
    </div>
  );
}

function Podium({ l }: { l: Leader }) {
  return (
    <li className="flex flex-1 flex-col items-center justify-end gap-2">
      <span className="relative">
        <span className={cn('inline-flex size-14 items-center justify-center rounded-2xl border-2 bg-surface text-base font-extrabold', medalBorder[l.rank])}>{l.initials}</span>
        <span className="absolute -bottom-2 -right-2">
          <HexBadge tier={medal[l.rank]} variant="filled" size={24} label={`Rank ${l.rank}`}>
            <span className="text-[11px] font-extrabold text-bg">{l.rank}</span>
          </HexBadge>
        </span>
      </span>
      <span className="max-w-full truncate text-[13px] font-semibold">{l.name}</span>
      <span
        className={cn(
          'flex w-full flex-col items-center justify-center rounded-t-2xl border border-b-0',
          podiumHeight[l.rank],
          l.rank === 1 ? 'border-primary/40 bg-primary/15' : 'border-border bg-surface',
        )}
      >
        <span className="text-2xl font-extrabold">{l.invites}</span>
        <span className="text-[11px] text-muted">invites</span>
        <span className="mt-0.5 text-xs font-bold text-success">{formatUsd(l.earned)}</span>
      </span>
    </li>
  );
}

function Board({ board, initials }: { board: Leaderboard; initials: string }) {
  const byRank = (r: number) => board.leaders.find((l) => l.rank === r);
  const top3 = [byRank(2), byRank(1), byRank(3)].filter((l): l is Leader => Boolean(l));
  const rest = board.leaders.filter((l) => l.rank > 3);
  return (
    <>
      <ol className="mt-2 flex items-end gap-2.5" aria-label="Top 3">
        {top3.map((l) => (
          <Podium key={l.rank} l={l} />
        ))}
      </ol>
      <Card className="px-4">
        <ol>
          {rest.map((l, i) => (
            <li key={l.rank} className={cn('flex items-center gap-3 py-3', i < rest.length - 1 && 'border-b border-border')}>
              <span className="w-6 text-center text-[13px] font-bold text-muted">{l.rank}</span>
              <Avatar initials={l.initials} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{l.name}</span>
                <span className="text-xs text-muted">
                  <TierName tier={l.tier} />
                </span>
              </span>
              <span className="text-right">
                <span className="block text-base font-extrabold">{l.invites}</span>
                <span className="block text-xs font-semibold text-success">{formatUsd(l.earned)}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>
      {/* Your own place, kept in view. */}
      <div className="sticky bottom-20 flex items-center gap-3 rounded-2xl bg-primary px-4 py-3 shadow-2xl lg:bottom-6">
        <span className="text-[15px] font-extrabold text-white">#{board.me.rank}</span>
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-white/20 text-[13px] font-bold text-white" aria-hidden>
          {initials}
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-bold text-white">You</span>
          <span className="block text-xs text-white/80">{board.me.toTop} more invites to reach the top 20</span>
        </span>
        <span className="text-right">
          <span className="block text-base font-extrabold text-white">{board.me.invites}</span>
          <span className="block text-xs font-semibold text-white/90">{formatUsd(board.me.earned)}</span>
        </span>
      </div>
    </>
  );
}
