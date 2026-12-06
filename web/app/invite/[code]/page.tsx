'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Gift, Link2, UserPlus } from 'lucide-react';

import { LinkPage } from '@/components/site/LinkPage';
import { Avatar, ButtonLink, Loading, Notice } from '@/components/ui';
import { authApi } from '@/lib/api';
import { useConfig } from '@/lib/api/hooks';
import { useAuth } from '@/lib/auth';
import { cleanInviteCode } from '@/lib/invite';
import { formatUsd } from '@/lib/money';

/**
 * A personal invite link (CLAUDE.md §4.5.1): …/invite/<code>. Shows who invited the visitor and
 * fills the code in on Create account. The inviter is set only at sign-up, so a member who is
 * already logged in is just sent on to their Home.
 */
export default function InvitePage() {
  const { code: raw } = useParams<{ code: string }>();
  const code = cleanInviteCode(decodeURIComponent(raw ?? ''));
  const status = useAuth((a) => a.status);
  const inviter = useQuery({ queryKey: ['inviter', code], queryFn: () => authApi.getInviter(code), retry: false });
  const config = useConfig().data;
  const catalog = config?.catalog ?? [];
  const top = Math.max(0, ...catalog.map((c) => c.rewardPercent));

  return (
    <LinkPage>
      {inviter.isPending ? (
        <Loading rows={3} />
      ) : inviter.data ? (
        <>
          <div className="flex flex-col items-center gap-3 text-center">
            <Avatar initials={inviter.data.initials} className="size-16 rounded-2xl text-xl" />
            <h1 className="text-2xl font-extrabold tracking-tight">{inviter.data.name} invited you to RoomPay</h1>
            <p className="text-sm text-muted">
              Invite code <span className="font-mono font-bold tracking-wider text-ink">{code}</span> is filled in for you.
            </p>
          </div>
          <ul className="flex flex-col gap-3 text-sm">
            <li className="flex gap-3">
              <UserPlus className="mt-0.5 size-[18px] shrink-0 text-blue" aria-hidden />
              <span>Join {inviter.data.name.split(' ')[0]}’s team and get your own invite link.</span>
            </li>
            <li className="flex gap-3">
              <Gift className="mt-0.5 size-[18px] shrink-0 text-success" aria-hidden />
              <span>Earn {config ? formatUsd(config.settings.inviteReward) : 'a reward'} for every friend who joins and buys a package.</span>
            </li>
            <li className="flex gap-3">
              <Link2 className="mt-0.5 size-[18px] shrink-0 text-gold" aria-hidden />
              <span>Each package you buy gives you a link that earns {top ? `up to ${top}%` : 'a share'} of the price per sale.</span>
            </li>
          </ul>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-extrabold tracking-tight">Join RoomPay</h1>
          <Notice tone="warning" title="This invite link doesn’t work">
            No member has the code {code || 'in this link'}. Ask your friend for their code, or create an account without one.
          </Notice>
        </>
      )}

      {status === 'signedIn' ? (
        <>
          <Notice title="You already have an account">Who invited you was set when you signed up and can’t be changed.</Notice>
          <ButtonLink href="/home" full>
            Go to Home
          </ButtonLink>
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <ButtonLink href={inviter.data ? `/sign-up?invite=${code}` : '/sign-up'} full>
            Create account
          </ButtonLink>
          <ButtonLink href="/log-in" variant="outline" full>
            Log in
          </ButtonLink>
        </div>
      )}
    </LinkPage>
  );
}
