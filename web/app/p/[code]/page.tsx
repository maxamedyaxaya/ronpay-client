'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';

import { LinkPage } from '@/components/site/LinkPage';
import { Avatar, ButtonLink, HexBadge, Loading, Notice, SlotBar } from '@/components/ui';
import { authApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd, percentOf } from '@/lib/money';

/**
 * A package link (CLAUDE.md §4.5.2): …/p/<code>. Anyone can open it. Buying the same package
 * through it pays the owner the package-link reward and uses one of the link's slots; a new member
 * who signs up from here gets the owner as their inviter. When all slots are used it stops working.
 */
export default function PackageLinkPage() {
  const { code: raw } = useParams<{ code: string }>();
  const code = decodeURIComponent(raw ?? '').toUpperCase();
  const status = useAuth((a) => a.status);
  const link = useQuery({ queryKey: ['packageLink', code], queryFn: () => authApi.getPackageLink(code), retry: false });
  const l = link.data;

  if (link.isPending) {
    return (
      <LinkPage>
        <Loading rows={3} />
      </LinkPage>
    );
  }
  if (!l) {
    return (
      <LinkPage>
        <h1 className="text-2xl font-extrabold tracking-tight">Package link not found</h1>
        <Notice tone="warning" title="This link doesn’t exist">
          Check the link with the person who sent it. You can still create an account and buy a package with a member’s code.
        </Notice>
        <ButtonLink href="/sign-up" full>
          Create account
        </ButtonLink>
      </LinkPage>
    );
  }

  const tier = TIER_NAMES[l.tier];
  const price = formatUsd(l.price, { whole: true });
  const full = l.slotsLeft <= 0;
  const checkout = `/checkout?tier=${l.tier}&link=${l.code}`;
  const first = l.owner.name.split(' ')[0];

  return (
    <LinkPage>
      <div className="flex flex-col items-center gap-3 text-center">
        <HexBadge tier={l.tier} size={72} label={`${tier} package`} />
        <h1 className="text-2xl font-extrabold tracking-tight">{tier} package</h1>
        <p className="text-4xl font-extrabold">{price}</p>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-border bg-bg/60 p-3.5">
        <Avatar initials={l.owner.initials} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Shared by {l.owner.name}</p>
          <p className="text-xs text-muted">{full ? 'This link has no slots left' : `${first} earns ${formatUsd(percentOf(l.price, l.rewardPercent))} when you buy through this link`}</p>
        </div>
      </div>
      <SlotBar used={l.slots - l.slotsLeft} total={l.slots} tier={l.tier} />

      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-ink/85">
        <li>Paid from your RoomPay wallet. Top up first if your balance is too low.</li>
        <li>You get your own {tier} link with {l.slots} slots, and earn {l.rewardPercent}% of every sale on it.</li>
      </ul>

      {full ? (
        <Notice tone="warning" title="This link is full">
          All {l.slots} slots are used. Ask {first} for a new link, or buy with another member’s code.
        </Notice>
      ) : null}

      {status === 'signedIn' ? (
        full ? (
          <ButtonLink href="/packages" full>
            See packages
          </ButtonLink>
        ) : (
          <ButtonLink href={checkout} full>
            Buy {tier} · {price}
          </ButtonLink>
        )
      ) : (
        <div className="flex flex-col gap-3">
          <ButtonLink href={full ? '/sign-up' : `/sign-up?link=${l.code}`} full>
            {full ? 'Create account' : 'Create account and buy'}
          </ButtonLink>
          <ButtonLink href={`/log-in?next=${encodeURIComponent(full ? '/packages' : checkout)}`} variant="outline" full>
            I already have an account
          </ButtonLink>
        </div>
      )}
    </LinkPage>
  );
}
