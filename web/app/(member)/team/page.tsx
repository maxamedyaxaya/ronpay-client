'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, DollarSign, Hexagon, Trophy, UserCheck, UserPlus } from 'lucide-react';

import { InviteActions, ShareButton } from '@/components/Share';
import { Avatar, Card, CopyRow, HexBadge, PageTitle, Pill, QueryView, Segmented, SlotBar, StatBox } from '@/components/ui';
import type { OwnedPackage, Team, TeamLevel, TeamMember } from '@/lib/api';
import { both, useMyInviteCode, usePackages, useTeam } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { shortDate } from '@/lib/dates';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd } from '@/lib/money';
import { TIER_BG } from '@/lib/theme';

type Filter = 'all' | 'bought' | 'notYet';

// Same as the app's Team tab, with "My package links" (CLAUDE.md §4.5).
export default function TeamPage() {
  const team = useTeam();
  const packages = usePackages();
  return <QueryView query={both(team, packages)}>{([t, p]) => <Body team={t} owned={p} />}</QueryView>;
}

function MemberRow({ m }: { m: TeamMember }) {
  const sub = m.tier ? `Bought ${TIER_NAMES[m.tier]} · ${shortDate(m.joinedAt)}` : `Joined · ${shortDate(m.joinedAt)}`;
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3">
      <Avatar initials={m.initials} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">{m.name}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <span className={cn('size-2 rounded-full', m.tier ? TIER_BG[m.tier] : 'bg-border')} aria-hidden />
          {sub}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className={cn('text-[15px] font-bold', m.tier ? 'text-success' : 'text-muted')}>{m.reward > 0n ? formatUsd(m.reward, { sign: true }) : '—'}</span>
        <Pill tone={m.tier ? 'success' : 'gold'}>{m.tier ? 'Bought' : 'No package yet'}</Pill>
      </div>
    </li>
  );
}

/** Referral levels (§4.5.1): people and money per level; a level that is off is dimmed. */
function Levels({ levels }: { levels: TeamLevel[] }) {
  return (
    <Card className="p-4">
      <h2 className="text-[15px] font-bold">Your levels</h2>
      <p className="mt-0.5 text-xs text-muted">You earn when people in your levels buy their first package.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {levels.map((l) => (
          <div key={l.level} className={cn('rounded-2xl border border-border bg-bg p-3', !l.on && 'opacity-50')}>
            <p className="text-xs font-semibold text-muted">Level {l.level}</p>
            <p className="mt-1 text-lg font-bold tabular-nums">{l.people}</p>
            <p className="text-[11px] text-muted">{l.people === 1 ? 'person' : 'people'}</p>
            <p className="mt-2 text-sm font-bold tabular-nums text-success">{formatUsd(l.earned)}</p>
            <p className="text-[11px] text-muted">{l.on ? `${formatUsd(l.amount)} each` : 'Off'}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Body({ team, owned: allOwned }: { team: Team; owned: OwnedPackage[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  // Client request (Dec 2026): a full package link is hidden once the member owns a newer
  // package of the same tier (CLAUDE.md §4.5.2).
  const owned = allOwned.filter(
    (p) => p.buyers.length < p.slots || !allOwned.some((o) => o.tier === p.tier && o.id !== p.id && Date.parse(o.boughtAt) > Date.parse(p.boughtAt)),
  );
  const inviteCode = useMyInviteCode().data;
  const boughtCount = team.members.filter((m) => m.tier).length;
  const earned = team.members.reduce((sum, m) => sum + m.reward, 0n);
  const slotsLeft = owned.reduce((sum, p) => sum + Math.max(0, p.slots - p.buyers.length), 0);
  const slotsTotal = owned.reduce((sum, p) => sum + p.slots, 0);
  const members = team.members.filter((m) => (filter === 'all' ? true : filter === 'bought' ? m.tier : !m.tier));

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="My team" note="People who joined from your links" />

      <div className="grid grid-cols-2 gap-3">
        <StatBox label="Bought a package" value={boughtCount} icon={UserCheck} tone="violet" />
        <StatBox label="Earned from invites" value={formatUsd(earned)} icon={DollarSign} tone="success" />
        <StatBox label="Total sign-ups" value={team.members.length} icon={UserPlus} tone="gold" />
        <StatBox label="Slots left" value={`${slotsLeft} of ${slotsTotal}`} icon={Hexagon} tone="blue" />
      </div>

      {team.levels ? <Levels levels={team.levels} /> : null}

      {inviteCode ? (
        <Card className="flex flex-col gap-3 px-4 pb-4 pt-1">
          <CopyRow label="Your invite code" value={inviteCode} mono divider={false} />
          <p className="-mt-1 text-xs text-muted">Friends can type this code when they create an account, or open your link.</p>
          <InviteActions code={inviteCode} />
        </Card>
      ) : null}

      {/* Hidden while the admin has the leaderboard switched off (rank is null). */}
      {team.rank ? (
      <Link href="/leaderboard" className="flex min-h-touch items-center gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 hover:bg-gold/15">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-gold/20 text-gold">
          <Trophy className="size-[18px]" aria-hidden />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-bold">You’re #{team.rank.rank} this month</span>
          <span className="block text-xs text-muted">
            {team.rank.toTop} more invites to reach the top {team.rank.top}
          </span>
        </span>
        <ChevronRight className="size-[18px] text-muted" aria-hidden />
      </Link>
      ) : null}

      <h2 className="mt-2 text-[17px] font-bold">My package links</h2>
      {owned.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted">
          Buy a package to get your first package link.{' '}
          <Link href="/packages" className="font-semibold text-blue hover:underline">
            See packages
          </Link>
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {owned.map((p) => {
            const used = p.buyers.length;
            const total = p.slots;
            const full = used >= total;
            return (
              <div key={p.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
                <Link href={`/team/${p.id}`} className="flex items-center gap-3 rounded-xl hover:opacity-90">
                  <HexBadge tier={p.tier} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold">{TIER_NAMES[p.tier]}</span>
                    <span className="block truncate font-mono text-xs text-muted">{p.url.replace('https://', '')}</span>
                  </span>
                  <ChevronRight className="size-[18px] text-muted" aria-hidden />
                </Link>
                <SlotBar used={used} total={total} tier={p.tier} />
                {full ? (
                  <p className="text-xs text-muted">All slots used. Buy {TIER_NAMES[p.tier]} again to get a new link.</p>
                ) : (
                  <ShareButton size="sm" variant="secondary" label={`Share ${TIER_NAMES[p.tier]} link`} text={`Join me on RoomPay and get the ${TIER_NAMES[p.tier]} package: ${p.url}`} />
                )}
              </div>
            );
          })}
        </div>
      )}

      <Segmented
        label="Show"
        value={filter}
        onChange={setFilter}
        options={[
          { key: 'all', label: `All · ${team.members.length}` },
          { key: 'bought', label: `Bought · ${boughtCount}` },
          { key: 'notYet', label: `No package · ${team.members.length - boughtCount}` },
        ]}
      />
      {members.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">No one here yet.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {members.map((m) => (
            <MemberRow key={m.id} m={m} />
          ))}
        </ul>
      )}
    </div>
  );
}
