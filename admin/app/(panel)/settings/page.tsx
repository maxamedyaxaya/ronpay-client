'use client';

import { useState } from 'react';
import Link from 'next/link';

import { Button, Card, PageHeader, QueryView, TextInput, Toggle, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { useAction, useSettings } from '@/lib/hooks';
import { formatUsd, parseUsd } from '@/lib/money';
import type { Settings, SettingsChange, SocialNetwork } from '@/lib/types';

const NETWORKS: { key: SocialNetwork; label: string }[] = [
  { key: 'facebook', label: 'Facebook' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'x', label: 'X' },
  { key: 'telegram', label: 'Telegram' },
];

export default function SettingsPage() {
  const q = useSettings();
  return (
    <>
      <PageHeader title="Settings" note="Every change is written to the audit log with the old and new value" />
      <QueryView query={q} rows={6}>
        {(s) => (
          <div className="grid gap-4 xl:grid-cols-2">
            <InviteLevels s={s} />
            <Pages s={s} />
            <Rewards s={s} />
            <Contact s={s} />
            <Security s={s} />
            <Card className="flex flex-col gap-2 p-5 text-sm">
              <h2 className="text-[15px] font-bold">Elsewhere</h2>
              <p className="text-muted">
                Withdraw methods, minimum, daily limit, hold and commission: <Link className="font-semibold text-blue hover:underline" href="/withdrawals">Withdrawals</Link>
              </p>
              <p className="text-muted">
                Deposit methods, minimum deposit and member messages: <Link className="font-semibold text-blue hover:underline" href="/deposits">Deposits</Link>
              </p>
              <p className="text-muted">
                Daily reward and leaderboard: <Link className="font-semibold text-blue hover:underline" href="/rewards">Daily rewards & leaderboard</Link>
              </p>
              <p className="text-muted">
                Package prices, names, link reward % and slots: <Link className="font-semibold text-blue hover:underline" href="/packages">Packages</Link>
              </p>
            </Card>
          </div>
        )}
      </QueryView>
    </>
  );
}

function useSave(label: string) {
  const toast = useToast();
  const save = useAction(api.saveSettings);
  const [error, setError] = useState<string>();
  const run = (change: SettingsChange, onDone?: () => void) => {
    setError(undefined);
    save.mutate([change, label], {
      onSuccess: () => {
        toast(`${label} saved`);
        onDone?.();
      },
      onError: (e) => setError(errorText(e)),
    });
  };
  return { run, error, setError, pending: save.isPending };
}

const Err = ({ e }: { e?: string }) =>
  e ? (
    <p role="alert" className="text-sm text-danger">
      {e}
    </p>
  ) : null;

const LEVEL_NOTE = ['The friend’s inviter (direct)', 'Who invited the inviter', 'One more step up'];

/**
 * Referral levels (§4.5.1): when a friend buys their first package, up to 3 people above them are
 * paid. Each level has its own amount and switch; saving needs a reason (audit log).
 */
function InviteLevels({ s }: { s: Settings }) {
  const [levels, setLevels] = useState(s.inviteLevels.map((l) => ({ on: l.on, amount: formatUsd(l.amount).slice(1) })));
  const [reason, setReason] = useState('');
  const save = useSave('Invite levels');
  const amounts = levels.map((l) => parseUsd(l.amount));
  const enabled = levels.flatMap((l, i) => (l.on && amounts[i] !== null ? [{ level: i + 1, amount: amounts[i] as bigint }] : []));
  const total = enabled.reduce((sum, l) => sum + l.amount, 0n);
  const set = (i: number, v: Partial<(typeof levels)[number]>) => setLevels(levels.map((l, j) => (j === i ? { ...l, ...v } : l)));
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div>
        <h2 className="text-[15px] font-bold">Invite levels</h2>
        <p className="mt-1 text-xs text-muted">Paid once, when an invited friend buys their first package. Nothing is paid past Level 3.</p>
      </div>
      {levels.map((l, i) => (
        <div key={i} className="flex items-end gap-3">
          <div className="flex-1">
            <TextInput label={`Level ${i + 1}`} prefix="$" inputMode="decimal" value={l.amount} disabled={!l.on} onChange={(e) => set(i, { amount: e.target.value })} hint={LEVEL_NOTE[i]} />
          </div>
          <label className="mb-7 flex items-center gap-2 text-[13px] font-semibold">
            <Toggle checked={l.on} onChange={(on) => set(i, { on })} label={`Enable Level ${i + 1}`} />
            {l.on ? 'On' : 'Off'}
          </label>
        </div>
      ))}
      <div className="rounded-2xl border border-border bg-bg px-4 py-3 text-sm">
        <p className="text-xs text-muted">Total per qualified referral</p>
        <p className="mt-1 font-semibold tabular-nums">
          {enabled.length ? `${enabled.map((l) => `L${l.level} ${formatUsd(l.amount)}`).join(' + ')} = ` : 'No level on = '}
          <span className="text-gold">{formatUsd(total)}</span>
        </p>
      </div>
      <TextInput label="Reason for changes" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Client asked to turn on Level 2" hint="Required. Saved to the audit log." />
      <Err e={save.error} />
      <Button
        loading={save.pending}
        onClick={() => {
          if (amounts.some((a) => a === null)) return save.setError('Enter an amount like 0.05 for each level.');
          if (reason.trim().length < 3) return save.setError('Enter the reason for these changes.');
          save.run({ inviteLevels: { levels: levels.map((l, i) => ({ on: l.on, amount: amounts[i] as bigint })), reason: reason.trim() } }, () => setReason(''));
        }}
      >
        Save invite levels
      </Button>
    </Card>
  );
}

/**
 * Pause new deposits or withdrawal requests. While paused, members see "paused right now" with a
 * Contact admin button (WhatsApp); requests already waiting can still be approved here.
 */
function Pages({ s }: { s: Settings }) {
  const [pages, setPages] = useState(s.pages);
  const save = useSave('Deposit & withdraw pages');
  const rows = [
    { key: 'deposits', label: 'Deposits', note: 'Members can send new deposits' },
    { key: 'withdrawals', label: 'Withdrawals', note: 'Members can ask for new withdrawals' },
  ] as const;
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div>
        <h2 className="text-[15px] font-bold">Deposit & withdraw pages</h2>
        <p className="mt-1 text-xs text-muted">Turn one off to pause it. Members then see that it isn’t working right now, with a button to contact you on WhatsApp.</p>
      </div>
      {rows.map((r) => (
        <div key={r.key} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg px-4 py-3">
          <div>
            <p className="text-sm font-semibold">{r.label}</p>
            <p className={pages[r.key] ? 'text-xs text-muted' : 'text-xs font-semibold text-danger'}>{pages[r.key] ? r.note : 'Paused: members can’t send new ones'}</p>
          </div>
          <Toggle checked={pages[r.key]} onChange={(on) => setPages({ ...pages, [r.key]: on })} label={`${r.label} open`} />
        </div>
      ))}
      <Err e={save.error} />
      <Button loading={save.pending} onClick={() => save.run({ pages })}>
        Save pages
      </Button>
    </Card>
  );
}

/** The RoomPay code (§4.4). Link reward % and slots are set per package. */
function Rewards({ s }: { s: Settings }) {
  const [house, setHouse] = useState(s.housePurchaseCode);
  const save = useSave('RoomPay code');
  return (
    <Card className="flex flex-col gap-4 p-5">
      <h2 className="text-[15px] font-bold">RoomPay code</h2>
      <p className="-mt-1 text-xs text-muted">
        Package link reward % and slots are set for each package in{' '}
        <Link className="font-semibold text-blue hover:underline" href="/packages">
          Packages
        </Link>
        .
      </p>
      <TextInput
        label="RoomPay code at checkout"
        className="font-mono"
        maxLength={6}
        value={house}
        onChange={(e) => setHouse(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        hint="Members must enter a code to buy a package. This code always works, pays nobody and uses no slot. Give it to buyers who have no member code with free slots."
      />
      <Err e={save.error} />
      <Button
        loading={save.pending}
        onClick={() => {
          save.run({ housePurchaseCode: house });
        }}
      >
        Save RoomPay code
      </Button>
    </Card>
  );
}

/** WhatsApp support, WhatsApp group and Follow us links (§4.10). An empty link hides that network. */
function Contact({ s }: { s: Settings }) {
  const [wa, setWa] = useState(s.supportWhatsApp);
  const [group, setGroup] = useState(s.whatsappGroupUrl);
  const [social, setSocial] = useState(s.social);
  const save = useSave('Member links');
  return (
    <Card className="flex flex-col gap-4 p-5 xl:row-span-2">
      <h2 className="text-[15px] font-bold">Member links</h2>
      <TextInput label="WhatsApp support number" inputMode="numeric" value={wa} onChange={(e) => setWa(e.target.value.replace(/\D/g, ''))} hint="Digits with the country code, e.g. 252631234567. Used by the Contact button on Home." />
      <TextInput label="WhatsApp group link" value={group} onChange={(e) => setGroup(e.target.value)} placeholder="https://chat.whatsapp.com/…" />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-[13px] font-bold">Follow us</legend>
        <p className="-mt-1 text-xs text-muted">Leave a link empty to hide that network in the app.</p>
        {NETWORKS.map((n) => (
          <TextInput key={n.key} label={n.label} value={social[n.key]} onChange={(e) => setSocial({ ...social, [n.key]: e.target.value })} placeholder="https://…" />
        ))}
      </fieldset>
      <Err e={save.error} />
      <Button
        loading={save.pending}
        onClick={() => {
          const bad = [group, ...Object.values(social)].find((u) => u.trim() && !/^https:\/\/\S+$/.test(u.trim()));
          if (bad) return save.setError(`Links must start with https:// (${bad})`);
          save.run({ supportWhatsApp: wa, whatsappGroupUrl: group.trim(), social: Object.fromEntries(Object.entries(social).map(([k, v]) => [k, v.trim()])) as Settings['social'] });
        }}
      >
        Save member links
      </Button>
    </Card>
  );
}

function Security({ s }: { s: Settings }) {
  const [timeout, setTimeoutMin] = useState(String(s.sessionTimeoutMinutes));
  const save = useSave('Admin security');
  return (
    <Card className="flex flex-col gap-4 p-5">
      <h2 className="text-[15px] font-bold">Admin security</h2>
      <TextInput label="Log out after inactivity" suffix="minutes" inputMode="numeric" value={timeout} onChange={(e) => setTimeoutMin(e.target.value.replace(/\D/g, ''))} hint="5–240 minutes" />
      <p className="text-xs text-muted">Every admin logs in with email and password.</p>
      <Err e={save.error} />
      <Button
        loading={save.pending}
        onClick={() => {
          const n = Number(timeout);
          if (!(n >= 5 && n <= 240)) return save.setError('Pick 5–240 minutes.');
          save.run({ sessionTimeoutMinutes: n });
        }}
      >
        Save security
      </Button>
    </Card>
  );
}
