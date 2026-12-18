'use client';

import { ArrowDownLeft, ArrowUpRight, Clock, Gift, Hash, Hexagon, KeyRound, Link2, Megaphone, ShieldAlert, Smartphone, TriangleAlert, Undo2, UserPlus, XCircle, type LucideIcon } from 'lucide-react';

import { Button, Loading, PageTitle, toneBox } from '@/components/ui';
import type { AppNotification, NotificationKind } from '@/lib/api';
import { useMarkAllRead, useMarkRead, useNotifications } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { isToday, shortDate, timeOf } from '@/lib/dates';
import { format } from '@/lib/format';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd } from '@/lib/money';

/** Icon, colour and words for each kind (same as the app; CLAUDE.md §4.9). */
const look: Record<NotificationKind, { icon: LucideIcon; tone: keyof typeof toneBox; title: string; body: string }> = {
  inviteReward: { icon: UserPlus, tone: 'success', title: 'New invite reward', body: '{name} joined from your link and bought a package. You earned {amount}.' },
  inviteRewardLevel: { icon: UserPlus, tone: 'success', title: 'Team level reward', body: 'Level {level}: {name}, invited by {via}, bought a package. You earned {amount}.' },
  linkSale: { icon: Link2, tone: 'success', title: 'Package link sale', body: '{name} bought {tier} from your package link. You earned {amount}.' },
  dailyReady: { icon: Gift, tone: 'gold', title: 'Daily reward ready', body: 'Your daily reward ({amount}) is ready. Claim it now!' },
  slotsLow: { icon: TriangleAlert, tone: 'gold', title: 'Slots running low', body: 'You have {count} package link slots left on {tier}.' },
  rank: { icon: Hash, tone: 'violet', title: 'Leaderboard', body: 'You moved up to #{rank} this month.' },
  withdrawalPaid: { icon: ArrowUpRight, tone: 'violet', title: 'Withdrawal paid', body: '{amount} sent to {number}. Ref: {ref}.' },
  withdrawalRequested: { icon: Clock, tone: 'gold', title: 'Withdrawal requested', body: '{amount} is locked. You’ll receive {receive} by {method} after review.' },
  depositApproved: { icon: ArrowDownLeft, tone: 'success', title: 'Deposit approved', body: '{amount} by {method} was added to your wallet.' },
  newLogin: { icon: ShieldAlert, tone: 'danger', title: 'New login', body: 'Your account was opened on a new device: {device}.' },
  packageActive: { icon: Hexagon, tone: 'blue', title: 'Package active', body: 'Your {tier} package is active. Start sharing your link!' },
  withdrawNumberChanged: {
    icon: Smartphone,
    tone: 'danger',
    title: 'Withdrawal number changed',
    body: 'Withdrawals now go to {method} {number}. If this wasn’t you, contact support right away.',
  },
  pinChanged: { icon: KeyRound, tone: 'danger', title: 'Transaction PIN changed', body: 'Your PIN was changed. If this wasn’t you, contact support right away.' },
  depositRejected: { icon: XCircle, tone: 'danger', title: 'Deposit not approved', body: 'Your {amount} deposit by {method} was not approved: {reason}' },
  withdrawalRejected: { icon: Undo2, tone: 'gold', title: 'Withdrawal rejected', body: 'Your {amount} withdrawal was rejected and the full amount is back in your wallet: {reason}' },
  announcement: { icon: Megaphone, tone: 'blue', title: '{title}', body: '{body}' },
};

export default function NotificationsPage() {
  const query = useNotifications();
  const markOne = useMarkRead();
  const markAll = useMarkAllRead();
  const items = query.data ?? [];
  const anyUnread = items.some((i) => i.unread);

  const text = (n: AppNotification) => {
    const values = { ...n.values, amount: n.amount !== undefined ? formatUsd(n.amount) : '', tier: n.tier ? TIER_NAMES[n.tier] : '' };
    return { title: format(look[n.kind].title, values), body: format(look[n.kind].body, values) };
  };
  const sections = [
    { title: 'Today', list: items.filter((i) => isToday(i.at)) },
    { title: 'Earlier', list: items.filter((i) => !isToday(i.at)) },
  ].filter((s) => s.list.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        title="Notifications"
        right={
          anyUnread ? (
            <Button variant="ghost" size="sm" onClick={() => markAll.mutate()}>
              Mark all read
            </Button>
          ) : null
        }
      />
      {query.data === undefined ? <Loading /> : null}
      {query.data !== undefined && sections.length === 0 ? <p className="py-10 text-center text-sm text-muted">No notifications yet.</p> : null}
      {sections.map((sec) => (
        <section key={sec.title} className="flex flex-col gap-2.5">
          <h2 className="px-1 text-[11px] font-bold uppercase tracking-widest text-muted">{sec.title}</h2>
          {sec.list.map((n) => {
            const { title, body } = text(n);
            const l = look[n.kind];
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => n.unread && markOne.mutate(n.id)}
                aria-label={[n.unread ? 'Unread' : '', title, body].filter(Boolean).join('. ')}
                className={cn('flex gap-3 rounded-2xl border p-3.5 text-left', n.unread ? 'border-primary/40 bg-primary/10' : 'border-border bg-surface')}
              >
                <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-xl', toneBox[l.tone])}>
                  <l.icon className="size-[18px]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold">{title}</span>
                  <span className="block text-[13px] leading-5 text-muted">{body}</span>
                  <span className="mt-0.5 block text-[11px] text-muted">{isToday(n.at) ? timeOf(n.at) : shortDate(n.at)}</span>
                </span>
                {n.unread ? <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-blue" aria-hidden /> : null}
              </button>
            );
          })}
        </section>
      ))}
    </div>
  );
}
