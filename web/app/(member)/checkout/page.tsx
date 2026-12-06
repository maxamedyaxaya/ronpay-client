'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Check, Gift, Lock, Plus, WalletCards } from 'lucide-react';

import { Avatar, Button, ButtonLink, Card, HexBadge, Loading, Notice, PageTitle, QueryView, TextInput } from '@/components/ui';
import { authApi, isApiError, type Config, type PackageLinkInfo } from '@/lib/api';
import { both, useBuyPackage, useConfig, useIdempotencyKey, useWallet } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { cleanInviteCode, INVITE_CODE_PATTERN } from '@/lib/invite';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd, percentOf } from '@/lib/money';
import { TIERS, type TierKey } from '@/lib/theme';
import { useQueryParam } from '@/lib/useQueryParam';

/** Message for a code or package link that can't be used (undefined = not that kind of error). */
function codeErrorText(e: unknown, tier: TierKey, viaLink: boolean): string | undefined {
  if (!isApiError(e)) return undefined;
  const name = String(e.details.name ?? 'This member');
  if (viaLink) {
    if (e.code === 'SELF_INVITE') return 'This is your own package link. You can’t buy through it.';
    if (e.code === 'NO_FREE_SLOTS') return `${name}’s link is full. Ask for a new link, or buy with another member’s code.`;
    if (e.code === 'NOT_FOUND' || e.code === 'INVALID_INPUT') return 'This package link can’t be used for this package.';
    return undefined;
  }
  if (e.code === 'CODE_REQUIRED') return 'Enter a member code to buy a package.';
  if (e.code === 'INVITE_NOT_FOUND') return 'No member has this code. Check it and try again.';
  if (e.code === 'SELF_INVITE') return 'This is your own code. You can’t use it on your own purchase.';
  if (e.code === 'NO_FREE_SLOTS') return `${name} has no ${TIER_NAMES[tier]} package with free slots. Ask another member for their code.`;
  return undefined;
}

/**
 * Checkout (CLAUDE.md §4.4): paid only from the wallet, and a code is required (Dec 2026).
 * Either a member's code typed here, or the package link the member came from (?link=…).
 */
export default function CheckoutPage() {
  const tierParam = useQueryParam('tier');
  const linkCode = useQueryParam('link');
  const config = useConfig();
  const wallet = useWallet();
  const link = useQuery({ queryKey: ['packageLink', linkCode], queryFn: () => authApi.getPackageLink(linkCode ?? ''), enabled: !!linkCode, retry: false });

  if (linkCode && link.isPending) return <Loading />;
  // A package link decides the tier: it only pays for the same package.
  const tier: TierKey = link.data?.tier ?? (TIERS.includes(tierParam as TierKey) ? (tierParam as TierKey) : 'bronze');
  return (
    <QueryView query={both(config, wallet)}>
      {([c, w]) => <Body key={tier} tier={tier} config={c} balance={w.available} link={link.data} linkMissing={!!linkCode && link.isError} />}
    </QueryView>
  );
}

function Line({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'danger' | 'success' }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className={cn('text-[13px]', strong ? 'font-bold' : 'text-muted')}>{label}</span>
      <span className={cn('font-bold', strong ? 'text-base' : 'text-[13px]', tone === 'danger' ? 'text-danger' : tone === 'success' ? 'text-success' : 'text-ink')}>{value}</span>
    </div>
  );
}

function Body({ tier, config, balance: liveBalance, link, linkMissing }: { tier: TierKey; config: Config; balance: bigint; link?: PackageLinkInfo; linkMissing: boolean }) {
  const router = useRouter();
  const pkg = config.catalog.find((p) => p.tier === tier) ?? config.catalog[0];
  // The new link gets this tier's current reward % and slots (§4.5.2).
  const { rewardPercent: percent, slots } = pkg;
  const buy = useBuyPackage();
  const key = useIdempotencyKey();
  const paid = buy.isSuccess;

  const [code, setCode] = useState('');
  const codeComplete = INVITE_CODE_PATTERN.test(code);
  const owner = useQuery({
    queryKey: ['codeOwner', code, tier],
    queryFn: () => authApi.getCodeOwner(code, tier),
    enabled: !link && codeComplete && !paid,
    retry: false,
    staleTime: 0,
  });
  const viaLink = !!link;
  const codeError = viaLink
    ? codeErrorText(buy.error, tier, true)
    : codeComplete
      ? (codeErrorText(owner.error, tier, false) ?? codeErrorText(buy.error, tier, false))
      : undefined;
  // A code is required: a checked member code, the RoomPay code, or a package link with free slots.
  const codeBlocks = viaLink ? link.slotsLeft <= 0 || !!codeError : !(codeComplete && owner.data);
  const linkReward = formatUsd(percentOf(pkg.price, percent));

  // After paying, keep the balance from the moment of payment so the lines still add up.
  const [paidFrom, setPaidFrom] = useState<bigint | null>(null);
  const balance = paid && paidFrom !== null ? paidFrom : liveBalance;
  const enough = balance >= pkg.price;
  const missing = enough ? 0n : pkg.price - balance;
  const covered = Number(enough ? 100n : (balance * 100n) / pkg.price);
  const price = formatUsd(pkg.price);
  const serverMissing = isApiError(buy.error) && buy.error.code === 'INSUFFICIENT_BALANCE' ? (buy.error.details.missing as bigint) : null;
  const otherError = buy.isError && serverMissing === null && !codeErrorText(buy.error, tier, viaLink);
  const back = link ? `/p/${link.code}` : '/packages';

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Checkout" back={back} />

      <Card className="flex items-center gap-3 p-4">
        <HexBadge tier={tier} size={44} />
        <div className="flex-1">
          <p className="font-bold">{TIER_NAMES[tier]} package</p>
          <p className="text-xs text-muted">
            {slots} link slots · earn {linkReward} per referral
          </p>
        </div>
        <p className="text-xl font-extrabold">{formatUsd(pkg.price, { whole: true })}</p>
      </Card>

      <Card className="p-4">
        <div className="mb-3 flex items-center gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-blue/15 text-blue">
            <WalletCards className="size-[18px]" aria-hidden />
          </span>
          <div>
            <p className="text-[15px] font-bold">Pay from wallet</p>
            <p className="text-xs text-muted">Packages are paid from your RoomPay balance</p>
          </div>
        </div>
        <Line label="Wallet balance" value={formatUsd(balance)} />
        <Line label="Package price" value={`-${price}`} />
        <div className="my-1.5 h-px bg-border" />
        {enough ? <Line label="Balance after" value={formatUsd(balance - pkg.price)} strong tone="success" /> : <Line label="Missing" value={formatUsd(missing)} strong tone="danger" />}
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-border" role="img" aria-label={`Your balance covers ${covered}% of the price`}>
          <div className={cn('h-full rounded-full', enough ? 'bg-success' : 'bg-gold')} style={{ width: `${covered}%` }} />
        </div>
      </Card>

      {!paid && link ? (
        <div className={cn('flex items-center gap-3 rounded-2xl border p-3.5', codeError || link.slotsLeft <= 0 ? 'border-danger/30 bg-danger/10' : 'border-success/30 bg-success/10')}>
          <Avatar initials={link.owner.initials} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Buying through {link.owner.name}’s package link</p>
            <p className="text-xs text-muted">
              {codeError ??
                (link.slotsLeft <= 0
                  ? 'This link is full.'
                  : `${link.owner.name.split(' ')[0]} earns ${linkReward} · ${link.slotsLeft} of ${link.slots} slots left`)}
            </p>
          </div>
          {!codeError && link.slotsLeft > 0 ? <Check className="size-[18px] text-success" aria-hidden /> : null}
        </div>
      ) : null}
      {!paid && linkMissing ? <Notice tone="warning" title="That package link doesn’t exist. Enter a member code instead." /> : null}

      {!paid && !link ? (
        <div className="flex flex-col gap-3">
          <TextInput
            label="Member code"
            icon={Gift}
            mono
            value={code}
            onChange={(e) => {
              setCode(cleanInviteCode(e.target.value));
              if (buy.isError) buy.reset();
            }}
            placeholder="e.g. K7Q2MX"
            autoCapitalize="characters"
            autoCorrect="off"
            maxLength={6}
            hint={code ? (codeComplete ? undefined : 'Codes have 6 letters and numbers') : 'Required. Ask the member who invited you, or message support on WhatsApp for a code.'}
            error={codeError}
          />
          {owner.data && codeComplete && !codeError ? (
            <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-success/10 p-3.5">
              <Avatar initials={owner.data.initials} />
              <div className="min-w-0 flex-1">
                {owner.data.house ? (
                  <>
                    <p className="text-sm font-bold">RoomPay code</p>
                    <p className="text-xs text-muted">No member earns from this purchase</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-bold">Buying through {owner.data.name}</p>
                    <p className="text-xs text-muted">
                      {owner.data.name.split(' ')[0]} earns {linkReward} · {owner.data.slotsLeft} of {slots} slots left
                    </p>
                  </>
                )}
              </div>
              <Check className="size-[18px] text-success" aria-hidden />
            </div>
          ) : null}
        </div>
      ) : null}

      {paid ? (
        <Notice tone="success" title={`${TIER_NAMES[tier]} is now active`}>
          Your package link with {slots} slots is ready on the Team page.
        </Notice>
      ) : !enough || serverMissing !== null ? (
        <Notice tone="danger" title="Not enough balance">
          Deposit at least {formatUsd(serverMissing ?? missing)} to buy this package.
        </Notice>
      ) : otherError ? (
        <Notice
          tone="danger"
          title={
            isApiError(buy.error) && buy.error.code === 'PACKAGE_NOT_FULL'
              ? `You already have an active ${TIER_NAMES[tier]} package. Buy it again when its link is full.`
              : 'Something went wrong. Please try again.'
          }
        />
      ) : null}

      {paid ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <ButtonLink href="/team" variant="secondary">
            See my package link
          </ButtonLink>
          <Button onClick={() => router.push('/home')}>Back to Home</Button>
        </div>
      ) : enough && serverMissing === null ? (
        <Button
          icon={Lock}
          full
          loading={buy.isPending || (!viaLink && codeComplete && owner.isFetching)}
          disabled={codeBlocks && !owner.isFetching}
          onClick={() => {
            if (codeBlocks) return;
            setPaidFrom(liveBalance);
            buy.mutate({ tier, key: key.get(), code, linkCode: link?.code }, { onSuccess: key.renew, onError: key.renew });
          }}
        >
          Pay {price} from wallet
        </Button>
      ) : (
        <ButtonLink href="/deposit" icon={Plus} full>
          Make a deposit
        </ButtonLink>
      )}
    </div>
  );
}
