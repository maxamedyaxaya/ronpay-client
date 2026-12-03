'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft, FlaskConical, KeyRound, LogOut, ShieldOff, ShieldCheck, Flag } from 'lucide-react';

import { MemberBadge } from '@/components/MemberBadge';
import { Avatar, Button, Card, CardHeader, Empty, Notice, Pills, PromptDialog, QueryView, SlotBar, Stat, TextArea, TextInput, Tier, cn, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, longDate, shortDate, when } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { useAction, useMember } from '@/lib/hooks';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd } from '@/lib/money';
import type { MemberDetail } from '@/lib/types';

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 18.
export default function UserPage() {
  const { id } = useParams<{ id: string }>();
  const q = useMember(id);
  return (
    <>
      <Link href="/users" className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-blue hover:underline">
        <ChevronLeft className="size-4" aria-hidden /> All users
      </Link>
      <QueryView query={q} rows={8}>
        {(m) => <Body m={m} />}
      </QueryView>
    </>
  );
}

const dotFor: Record<string, string> = {
  DEPOSIT: 'bg-blue',
  PACKAGE_PURCHASE: 'bg-tier-platinum',
  REFERRAL_REWARD: 'bg-success',
  PACKAGE_LINK_REWARD: 'bg-success',
  DAILY_REWARD: 'bg-gold',
  WITHDRAWAL: 'bg-violet',
  WITHDRAWAL_REVERSAL: 'bg-muted',
  ADMIN_ADJUSTMENT: 'bg-danger',
  REFUND: 'bg-muted',
};

function Body({ m }: { m: MemberDetail }) {
  const toast = useToast();
  const [dialog, setDialog] = useState<'suspend' | 'reactivate' | 'clearFlag' | null>(null);
  const [showAll, setShowAll] = useState(false);
  const logoutAll = useAction(api.logoutAllDevices);
  const reset = useAction(api.sendPasswordReset);
  const ledger = showAll ? m.ledger : m.ledger.slice(0, 12);

  return (
    <>
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <Avatar initials={m.initials} className="size-14 rounded-2xl border-2 border-gold/70 text-base text-ink" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold">{m.name}</h1>
            <MemberBadge m={m} />
            {!m.emailConfirmed ? <span className="text-xs text-gold">Email not confirmed · can’t withdraw</span> : null}
          </div>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span>{m.email}</span>
            {m.phone ? <span>{`${m.withdrawMethod ?? ''} ${m.phone}`}</span> : null}
            <span>Joined {longDate(m.joinedAt)}</span>
            <span>
              Invited by{' '}
              {m.inviter ? (
                <Link href={`/users/${m.inviter.id}`} className="font-semibold text-blue hover:underline">
                  {m.inviter.name}
                </Link>
              ) : (
                'nobody'
              )}
            </span>
            <span>
              Code <b className="font-mono text-ink">{m.inviteCode}</b>
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={KeyRound}
            loading={reset.isPending}
            onClick={() => reset.mutate([m.id], { onSuccess: () => toast('Password reset email sent'), onError: (e) => toast(errorText(e), 'danger') })}
          >
            Reset password
          </Button>
          {m.flagged ? (
            <Button variant="secondary" size="sm" icon={Flag} onClick={() => setDialog('clearFlag')}>
              Clear flag
            </Button>
          ) : null}
          {m.status === 'active' ? (
            <Button variant="danger" size="sm" icon={ShieldOff} onClick={() => setDialog('suspend')}>
              Suspend
            </Button>
          ) : (
            <Button size="sm" icon={ShieldCheck} onClick={() => setDialog('reactivate')}>
              Reactivate
            </Button>
          )}
        </div>
      </Card>

      {m.flagged ? (
        <Notice>
          <b>Why it’s flagged:</b> {m.flagged}
        </Notice>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Balance" value={formatUsd(m.balance)} note={m.locked > 0n ? `${formatUsd(m.locked)} locked in withdrawals` : 'Available'} />
            <Stat label="Total earned" value={formatUsd(m.totalEarned)} note="Rewards" />
            <Stat label="Withdrawn" value={formatUsd(m.withdrawn)} note="Paid out" />
            <Stat label="Link slots used" value={`${m.slotsUsed} / ${m.slotsTotal}`} note={`${m.packages.length} package${m.packages.length === 1 ? '' : 's'}`} />
          </div>

          <Card>
            <CardHeader title={`Packages · ${m.packages.length}`} />
            {m.packages.length === 0 ? (
              <Empty>No package yet.</Empty>
            ) : (
              <ul>
                {m.packages.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-4 border-t border-border px-5 py-3 text-sm first:border-t-0">
                    <span className="w-36">
                      <Tier tier={p.tier} />
                    </span>
                    <span className="w-20 font-bold tabular-nums">{formatUsd(p.price)}</span>
                    <span className="flex-1 text-muted">Bought {shortDate(p.boughtAt)}</span>
                    <SlotBar used={p.used} total={p.total} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title={`Team · ${m.team.length} invited`}
              right={
                <Link href={`/referrals?focus=${m.id}`} className="text-sm font-bold text-blue hover:underline">
                  Open in referral tree
                </Link>
              }
            />
            {m.team.length === 0 ? (
              <Empty>Nobody has joined from this member’s link yet.</Empty>
            ) : (
              <ul>
                {m.team.map((t) => (
                  <li key={t.id} className="flex items-center gap-4 border-t border-border px-5 py-3 text-sm first:border-t-0">
                    <Link href={`/users/${t.id}`} className="flex-1 font-semibold hover:text-blue">
                      {t.name}
                    </Link>
                    <span className="w-36 text-muted">{t.tier ? `Bought ${TIER_NAMES[t.tier]}` : 'No package yet'}</span>
                    <span className="w-16 text-muted">{shortDate(t.joinedAt)}</span>
                    <span className={cn('w-20 text-right font-bold tabular-nums', t.reward > 0n ? 'text-success' : 'text-muted')}>{t.reward > 0n ? `+${formatUsd(t.reward)}` : '—'}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Transactions" note="Every change to this member’s balance" />
            {ledger.length === 0 ? (
              <Empty>No transactions yet.</Empty>
            ) : (
              <ul>
                {ledger.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 border-t border-border px-5 py-3 text-sm first:border-t-0">
                    <span className={cn('size-2 shrink-0 rounded-full', dotFor[l.type])} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{l.label}</p>
                      <p className="truncate text-xs text-muted">
                        {when(l.at)} · {l.note}
                      </p>
                    </div>
                    <span className={cn('font-bold tabular-nums', l.amount > 0n ? 'text-success' : 'text-ink')}>{formatUsd(l.amount, { sign: true })}</span>
                  </li>
                ))}
              </ul>
            )}
            {m.ledger.length > 12 ? (
              <div className="border-t border-border p-3 text-center">
                <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? 'Show fewer' : `Show all ${m.ledger.length}`}
                </Button>
              </div>
            ) : null}
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <AdjustBalance m={m} />
          <Card className="p-5">
            <h2 className="mb-3 text-[15px] font-bold">Security</h2>
            <dl className="flex flex-col gap-2.5 text-sm">
              {[
                ['Signs in with', 'Email + password'],
                ['Devices', `${m.security.devices.length} (${m.security.devices.join(', ')})`],
                ['Last login', dateTime(m.security.lastLogin)],
                ['Same-device accounts', m.security.sameDeviceAccounts ? String(m.security.sameDeviceAccounts) : 'None'],
                ['Withdrawal hold', new Date(m.security.holdEnds) < new Date() ? `Ended ${shortDate(m.security.holdEnds)}` : `Until ${shortDate(m.security.holdEnds)}`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-muted">{k}</dt>
                  <dd className={cn('text-right font-semibold', k === 'Same-device accounts' && m.security.sameDeviceAccounts ? 'text-gold' : '')}>{v}</dd>
                </div>
              ))}
            </dl>
            <Button
              variant="secondary"
              icon={LogOut}
              className="mt-4 w-full"
              loading={logoutAll.isPending}
              onClick={() => logoutAll.mutate([m.id], { onSuccess: () => toast('Logged out of all devices'), onError: (e) => toast(errorText(e), 'danger') })}
            >
              Log out of all devices
            </Button>
          </Card>
          <TestCodes id={m.id} />
        </div>
      </div>

      <PromptDialog
        open={dialog === 'suspend'}
        onClose={() => setDialog(null)}
        title={`Suspend ${m.name}`}
        intro="They can’t log in, buy, claim or withdraw while suspended. Their balance stays as it is."
        label="Reason (saved to the audit log)"
        confirm="Suspend"
        danger
        run={(reason) => api.setMemberStatus(m.id, 'suspended', reason)}
      />
      <PromptDialog
        open={dialog === 'reactivate'}
        onClose={() => setDialog(null)}
        title={`Reactivate ${m.name}`}
        label="Note (optional)"
        confirm="Reactivate"
        run={(reason) => api.setMemberStatus(m.id, 'active', reason)}
      />
      <PromptDialog
        open={dialog === 'clearFlag'}
        onClose={() => setDialog(null)}
        title="Clear the flag"
        intro="Held rewards are released and the member shows on the leaderboard again."
        label="Why it’s safe (saved to the audit log)"
        confirm="Clear flag"
        run={(reason) => api.clearFlag(m.id, reason)}
      />
    </>
  );
}

/**
 * Test mode (no email service yet): the member's current confirm and password-reset codes, so
 * support can give them on WhatsApp. Shown only on request; viewing them is written to the audit log.
 */
function TestCodes({ id }: { id: string }) {
  const [codes, setCodes] = useState<{ testMode: boolean; confirm: string | null; reset: string | null }>();
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const show = async () => {
    setBusy(true);
    try {
      setCodes(await api.getTestCodes(id));
    } catch (e) {
      toast(errorText(e), 'danger');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center gap-2">
        <FlaskConical className="size-4 text-violet" aria-hidden />
        <h2 className="text-[15px] font-bold">Email codes (test mode)</h2>
      </div>
      <p className="text-xs text-muted">Until emails are switched on, members get their codes from support. Only give a code to the member themselves.</p>
      {codes && !codes.testMode ? <p className="text-sm text-muted">Emails are switched on, so codes go straight to the member.</p> : null}
      {codes?.testMode ? (
        <dl className="flex flex-col gap-2 text-sm">
          {([['Confirm email', codes.confirm], ['Password reset', codes.reset]] as const).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-muted">{k}</dt>
              <dd className={cn('font-mono font-bold tracking-widest', v ? '' : 'font-sans font-normal tracking-normal text-muted')}>{v ?? 'None in the last 15 min'}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <Button variant="secondary" loading={busy} onClick={() => void show()}>
        {codes ? 'Refresh codes' : 'Show codes'}
      </Button>
    </Card>
  );
}

/** Manual balance change; the reason is required and saved to the audit log (CLAUDE.md §4.10). */
function AdjustBalance({ m }: { m: MemberDetail }) {
  const toast = useToast();
  const [dir, setDir] = useState<'credit' | 'deduct'>('credit');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const adjust = useAction(api.adjustBalance);

  return (
    <Card className="flex flex-col gap-4 p-5">
      <h2 className="text-[15px] font-bold">Adjust balance</h2>
      <Pills
        label="Add or deduct"
        value={dir}
        onChange={setDir}
        options={[
          { key: 'credit', label: 'Add credit' },
          { key: 'deduct', label: 'Deduct' },
        ]}
      />
      <TextInput label="Amount (USD)" prefix="$" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} />
      <TextArea label="Reason (required, saved to the audit log)" placeholder="e.g. Reward missed after a provider delay" value={reason} onChange={(e) => setReason(e.target.value)} error={error} />
      <Button
        loading={adjust.isPending}
        variant={dir === 'deduct' ? 'danger' : 'primary'}
        onClick={() =>
          adjust.mutate([m.id, dir, amount, reason], {
            onSuccess: () => {
              toast(dir === 'credit' ? `Added $${amount} to ${m.name}` : `Deducted $${amount} from ${m.name}`);
              setAmount('');
              setReason('');
              setError(undefined);
            },
            onError: (e) => setError(errorText(e)),
          })
        }
      >
        Apply adjustment
      </Button>
    </Card>
  );
}
