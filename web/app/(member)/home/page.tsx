'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Check, DollarSign, Gift, Hexagon, Plus, ReceiptText, UserCheck, UserPlus } from 'lucide-react';

import { PackageSlider } from '@/components/PackageCards';
import { AndroidDownload } from '@/components/AndroidDownload';
import { PosterCarousel } from '@/components/PosterCarousel';
import { InviteActions } from '@/components/Share';
import { TxRow } from '@/components/TxRow';
import { Button, ButtonLink, Card, CopyRow, HexBadge, Notice, QueryView, SectionTitle, StatBox } from '@/components/ui';
import { isApiError, type Config, type Home } from '@/lib/api';
import { both, useClaimDaily, useConfig, useHome, useIdempotencyKey, useMyInviteCode } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { DAYS_SHORT } from '@/lib/labels';
import { formatUsd } from '@/lib/money';

// Same content as the app's Home (docs/RoonPay-UI-Design-v1.1.pdf, page 9).
export default function HomePage() {
  const home = useHome();
  const config = useConfig();
  return <QueryView query={both(home, config)} rows={6}>{([d, c]) => <HomeBody d={d} config={c} />}</QueryView>;
}

function HomeBody({ d, config }: { d: Home; config: Config }) {
  const { settings } = config;
  const inviteCode = useMyInviteCode().data;
  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-border text-sm font-bold text-blue sm:size-12 sm:rounded-2xl sm:text-[15px]" aria-hidden>
          {d.member.initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted sm:text-[13px]">Welcome</p>
          <h1 className="truncate text-base font-bold sm:text-xl">{d.member.fullName}</h1>
        </div>
        {/* Contact admin on WhatsApp (support number from settings). Official logo asset, never redrawn (CLAUDE.md §7). */}
        <a
          href={`https://wa.me/${settings.supportWhatsApp}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contact admin on WhatsApp"
          className="inline-flex size-12 items-center justify-center rounded-2xl border border-border bg-surface hover:border-muted/50"
        >
          <Image src="/whatsapp.png" alt="" width={24} height={24} />
        </a>
      </header>

      <BalanceCard d={d} />
      <AndroidDownload url={settings.androidAppUrl} />
      <PosterCarousel posters={d.posters} />

      <div className="grid grid-cols-2 gap-3">
        <StatBox label="Total packages" value={d.stats.packages} icon={Hexagon} tone="blue" />
        <StatBox label="Confirmed referrals" value={d.stats.confirmedReferrals} icon={UserCheck} tone="violet" />
        <StatBox label="Referral rewards" value={formatUsd(d.stats.referralRewards)} icon={DollarSign} tone="success" />
        <StatBox label="Total invited" value={d.stats.invited} icon={UserPlus} tone="gold" />
      </div>

      {/* Hidden while the admin has the daily reward switched off. */}
      {d.daily.enabled && !d.daily.finished ? <DailyReward d={d} /> : null}

      <SectionTitle title="My packages" note={`${d.packages.length} active`} href="/packages" />
      {/* Swipe between packages, like the app's Home. */}
      <PackageSlider packages={d.packages} available={config.catalog.filter((t) => !d.packages.some((p) => p.tier === t.tier))} />

      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Invite & earn</h2>
          <Link href="/team" className="py-2 text-sm font-semibold text-blue hover:underline">
            My team
          </Link>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-success/30 bg-success/10 px-4 py-3.5">
          <span className="text-2xl font-extrabold text-success">{formatUsd(settings.inviteReward)}</span>
          <span className="text-[13px] leading-5 text-ink/85">for every friend who joins with your link or code and buys a package</span>
        </div>
        {inviteCode ? (
          <>
            <CopyRow label="Your invite code" value={inviteCode} mono divider={false} />
            <InviteActions code={inviteCode} />
          </>
        ) : null}
      </Card>

      <SectionTitle title="Recent activity" href="/wallet" />
      <Card className="px-4">
        {d.activity.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No activity yet. Start with a deposit.</p>
        ) : (
          d.activity.map((t, i) => <TxRow key={t.id} tx={t} divider={i < d.activity.length - 1} />)
        )}
      </Card>
    </div>
  );
}

const HIDDEN = '••••';

/** Blue → violet card, like the app: the same height as the Wallet card (one line under the balance). */
function BalanceCard({ d }: { d: Home }) {
  const [hidden, setHidden] = useState(false);
  const show = (v: bigint) => (hidden ? HIDDEN : formatUsd(v));
  return (
    <section aria-label="Balance" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-violet p-4 sm:p-6">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-bg/30" aria-hidden />
      <div className="relative">
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-medium text-white/90 sm:text-sm">Available balance</p>
          <button type="button" onClick={() => setHidden((h) => !h)} className="-my-2 min-h-touch px-1 text-xs font-semibold text-white">
            <span className="rounded-lg bg-white/15 px-3 py-1 hover:bg-white/25">{hidden ? 'Show' : 'Hide'}</span>
          </button>
        </div>
        <p className="mt-1 flex items-end gap-1.5">
          <span className="text-[30px] font-extrabold leading-[38px] text-white sm:text-[40px] sm:leading-[48px]">{show(d.wallet.available)}</span>
          <span className="mb-1.5 text-xs font-semibold text-white/85 sm:mb-2 sm:text-sm">USD</span>
        </p>
        <p className="text-xs text-white/80">Total earned {show(d.wallet.totalEarned)}</p>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3">
          <ButtonLink href="/deposit" variant="light" icon={Plus} size="sm" className="sm:min-h-12 sm:text-[15px]">
            Deposit
          </ButtonLink>
          <ButtonLink href="/wallet" variant="glass" icon={ReceiptText} size="sm" className="sm:min-h-12 sm:text-[15px]">
            History
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

/** Daily reward (CLAUDE.md §4.6): one claim per day, open to every member. */
function DailyReward({ d }: { d: Home }) {
  const claim = useClaimDaily();
  const key = useIdempotencyKey();
  const r = d.daily;
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-11 items-center justify-center rounded-xl bg-gold/15 text-gold">
          <Gift className="size-5" aria-hidden />
        </span>
        <div className="flex-1">
          <h2 className="text-[17px] font-bold">Daily reward</h2>
          <p className="text-[13px] text-muted">7-day reward · {formatUsd(r.weeklyTotal)}</p>
        </div>
        <p className="text-sm font-bold">Day {r.todayIndex + 1} / 7</p>
      </div>
      <ol className="flex justify-between px-1">
        {DAYS_SHORT.map((day, i) => {
          const done = r.claimedDays.includes(i);
          const today = i === r.todayIndex && !r.claimedToday;
          // A missed day that can still be claimed (admin rule, §4.6): click it.
          const missed = r.missedClaimable.includes(i);
          const badge = (
            <>
              {/* A missed day that can still be collected gets a plus and a pulsing dot. */}
              <span className="relative">
                <HexBadge variant={done ? 'filled' : today || missed ? 'outline' : 'empty'} size={34} className={done || today || missed ? 'fill-gold stroke-gold' : undefined}>
                  {done ? <Check className="size-4 text-bg" strokeWidth={3.2} aria-hidden /> : missed ? <Plus className="size-4 text-gold" strokeWidth={3} aria-hidden /> : null}
                </HexBadge>
                {missed ? <span className="absolute -right-0.5 -top-0.5 size-2.5 animate-pulse rounded-full border-2 border-surface bg-gold" aria-hidden /> : null}
              </span>
              <span className={cn('text-xs', done || today || missed ? 'font-semibold text-gold' : 'text-muted')}>{missed ? 'Collect' : day}</span>
            </>
          );
          return (
            <li key={day} className="flex flex-col items-center gap-1.5" aria-label={missed ? undefined : `${day}: ${done ? 'claimed' : today ? 'ready to claim' : i < r.todayIndex ? 'not claimed' : 'coming'}`}>
              {missed ? (
                <button
                  type="button"
                  disabled={claim.isPending}
                  onClick={() => claim.mutate({ key: key.get(), day: i }, { onSuccess: key.renew })}
                  aria-label={`${day}: missed, claim ${formatUsd(r.dayAmounts[i] ?? 0n)}`}
                  className="flex flex-col items-center gap-1.5 rounded-xl hover:opacity-80"
                >
                  {badge}
                </button>
              ) : (
                badge
              )}
            </li>
          );
        })}
      </ol>
      {/* A missed day that can still be collected (admin rule, §4.6): a clear button for the first one. */}
      {r.missedClaimable.length > 0 ? (
        <button
          type="button"
          disabled={claim.isPending}
          onClick={() => claim.mutate({ key: key.get(), day: r.missedClaimable[0] }, { onSuccess: key.renew })}
          className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold/10 px-3.5 py-2.5 text-left transition hover:bg-gold/15"
        >
          <Gift className="size-[18px] shrink-0 text-gold" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-gold">
              {r.missedClaimable.length === 1 ? 'You missed a day, it’s still yours' : `You missed ${r.missedClaimable.length} days, they’re still yours`}
            </span>
            <span className="block text-xs text-ink/80">
              {DAYS_SHORT[r.missedClaimable[0]]} · {formatUsd(r.dayAmounts[r.missedClaimable[0]] ?? 0n)} waiting to be collected
            </span>
          </span>
          <span className="rounded-full bg-gold px-3 py-1.5 text-xs font-bold text-bg">Collect</span>
        </button>
      ) : null}
      <Button
        variant="gold"
        full
        disabled={r.claimedToday || !r.canClaim}
        loading={claim.isPending}
        onClick={() => claim.mutate({ key: key.get() }, { onSuccess: key.renew })}
      >
        {r.claimedToday ? 'Claimed today · come back tomorrow' : r.canClaim ? `Claim today’s reward · ${formatUsd(r.dailyAmount)}` : 'No reward today'}
      </Button>
      {claim.isError ? (
        <Notice tone="danger" title={isApiError(claim.error) && claim.error.code === 'ALREADY_CLAIMED' ? 'Claimed today · come back tomorrow' : 'Something went wrong. Please try again.'} />
      ) : null}
    </Card>
  );
}
