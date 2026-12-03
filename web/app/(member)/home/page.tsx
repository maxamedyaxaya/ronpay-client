'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Check, DollarSign, Gift, Hexagon, Plus, ReceiptText, UserCheck, UserPlus } from 'lucide-react';

import { EmailBanner } from '@/components/EmailBanner';
import { InviteActions } from '@/components/Share';
import { TxRow } from '@/components/TxRow';
import { Button, ButtonLink, Card, CopyRow, HexBadge, Notice, QueryView, SectionTitle, SlotBar, StatBox } from '@/components/ui';
import { isApiError, type Config, type Home, type Poster } from '@/lib/api';
import { both, useClaimDaily, useConfig, useHome, useIdempotencyKey, useMyInviteCode } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { DAYS_SHORT, TIER_NAMES } from '@/lib/labels';
import { formatUsd, percentOf } from '@/lib/money';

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
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-border text-[15px] font-bold text-blue" aria-hidden>
          {d.member.initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted">Welcome</p>
          <h1 className="truncate text-xl font-bold">{d.member.fullName}</h1>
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

      <EmailBanner />
      <BalanceCard d={d} />
      {d.posters.length > 0 ? <Posters posters={d.posters} /> : null}

      <div className="grid grid-cols-2 gap-3">
        <StatBox label="Total packages" value={d.stats.packages} icon={Hexagon} tone="blue" />
        <StatBox label="Confirmed referrals" value={d.stats.confirmedReferrals} icon={UserCheck} tone="violet" />
        <StatBox label="Referral rewards" value={formatUsd(d.stats.referralRewards)} icon={DollarSign} tone="success" />
        <StatBox label="Total invited" value={d.stats.invited} icon={UserPlus} tone="gold" />
      </div>

      <DailyReward d={d} />

      <SectionTitle title="My packages" note={`${d.packages.length} active`} href="/packages" />
      <div className="grid gap-3 sm:grid-cols-2">
        {d.packages.map((p) => {
          const perSale = percentOf(p.price, settings.packageLinkRewardPercent);
          return (
            <Link key={p.id} href={`/team/${p.id}`} className="flex flex-col gap-4 rounded-3xl border border-border bg-surface p-4 hover:border-muted/50">
              <div className="flex items-center gap-3">
                <HexBadge tier={p.tier} size={40} />
                <div className="flex-1">
                  <p className="font-bold">{TIER_NAMES[p.tier]}</p>
                  <p className="text-xs text-muted">Per referral {formatUsd(perSale)}</p>
                </div>
                <p className="text-xl font-extrabold">{formatUsd(p.price, { whole: true })}</p>
              </div>
              <SlotBar used={p.buyers.length} total={settings.packageLinkSlots} tier={p.tier} />
            </Link>
          );
        })}
        <Link href="/packages" className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border bg-surface/50 p-4 hover:border-muted/50">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-primary/20 text-blue">
            <Plus className="size-5" aria-hidden />
          </span>
          <span className="font-bold">Buy another package</span>
          <span className="text-xs text-muted">Own several packages at once.</span>
        </Link>
      </div>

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

/** Blue → violet card, like the app. */
function BalanceCard({ d }: { d: Home }) {
  const [hidden, setHidden] = useState(false);
  const show = (v: bigint) => (hidden ? HIDDEN : formatUsd(v));
  return (
    <section aria-label="Balance" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-violet p-5 sm:p-6">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-bg/30" aria-hidden />
      <div className="relative">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-white/90">Available balance</p>
          <button type="button" onClick={() => setHidden((h) => !h)} className="min-h-touch rounded-xl bg-white/15 px-3.5 text-[13px] font-semibold text-white hover:bg-white/25">
            {hidden ? 'Show' : 'Hide'}
          </button>
        </div>
        <p className="mt-1 flex items-end gap-1.5">
          <span className="text-[44px] font-extrabold leading-[52px] text-white">{show(d.wallet.available)}</span>
          <span className="mb-2 text-sm font-semibold text-white/85">USD</span>
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {[
            { label: 'Total earned', value: d.wallet.totalEarned },
            { label: 'Pending deposits', value: d.wallet.pendingDeposits },
          ].map((i) => (
            <div key={i.label} className="rounded-2xl bg-bg/25 px-3.5 py-3">
              <p className="text-xs text-white/85">{i.label}</p>
              <p className="mt-1 text-[17px] font-bold text-white">{show(i.value)}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <ButtonLink href="/deposit" variant="light" icon={Plus}>
            Deposit
          </ButtonLink>
          <ButtonLink href="/wallet" variant="glass" icon={ReceiptText}>
            History
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

/** The admin's posters (CLAUDE.md §4.10): a swipeable row, each may link somewhere. */
function Posters({ posters }: { posters: Poster[] }) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" aria-label="News from RoomPay">
      {posters.map((p) => {
        // eslint-disable-next-line @next/next/no-img-element -- admin uploads come from S3 storage later
        const img = <img src={p.imageUrl} alt={p.title} className="aspect-[2/1] w-full rounded-3xl object-cover" />;
        const box = 'w-[85%] shrink-0 snap-start sm:w-[70%]';
        if (!p.link) return <div key={p.id} className={box}>{img}</div>;
        return p.link.startsWith('/') ? (
          <Link key={p.id} href={p.link} className={box}>
            {img}
          </Link>
        ) : (
          <a key={p.id} href={p.link} target="_blank" rel="noopener noreferrer" className={box}>
            {img}
          </a>
        );
      })}
    </div>
  );
}

/** Daily reward (CLAUDE.md §4.6): one claim per day, needs an active package. */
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
          <p className="text-[13px] text-muted">This week’s reward · {formatUsd(r.weeklyTotal)}</p>
        </div>
        <p className="text-sm font-bold">Day {r.todayIndex + 1} / 7</p>
      </div>
      <ol className="flex justify-between px-1">
        {DAYS_SHORT.map((day, i) => {
          const done = r.claimedDays.includes(i);
          const today = i === r.todayIndex && !r.claimedToday;
          return (
            <li key={day} className="flex flex-col items-center gap-1.5" aria-label={`${day}: ${done ? 'claimed' : today ? 'ready to claim' : i < r.todayIndex ? 'not claimed' : 'coming'}`}>
              <HexBadge variant={done ? 'filled' : today ? 'outline' : 'empty'} size={34} className={done || today ? 'fill-gold stroke-gold' : undefined}>
                {done ? <Check className="size-4 text-bg" strokeWidth={3.2} aria-hidden /> : null}
              </HexBadge>
              <span className={cn('text-xs', done || today ? 'font-semibold text-gold' : 'text-muted')}>{day}</span>
            </li>
          );
        })}
      </ol>
      <Button
        variant="gold"
        full
        disabled={r.claimedToday || !r.canClaim}
        loading={claim.isPending}
        onClick={() => claim.mutate({ key: key.get() }, { onSuccess: key.renew })}
      >
        {r.claimedToday ? 'Claimed today · come back tomorrow' : r.canClaim ? `Claim today’s reward · ${formatUsd(r.dailyAmount)}` : 'Buy a package to claim daily rewards'}
      </Button>
      {claim.isError ? (
        <Notice tone="danger" title={isApiError(claim.error) && claim.error.code === 'ALREADY_CLAIMED' ? 'Claimed today · come back tomorrow' : 'Something went wrong. Please try again.'} />
      ) : null}
    </Card>
  );
}
