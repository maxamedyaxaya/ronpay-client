'use client';

import { useState } from 'react';
import Link from 'next/link';

import { Button, Card, PageHeader, QueryView, TextInput, useToast } from '@/components/ui';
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
            <Rewards s={s} />
            <Contact s={s} />
            <Security s={s} />
            <Card className="flex flex-col gap-2 p-5 text-sm">
              <h2 className="text-[15px] font-bold">Elsewhere</h2>
              <p className="text-muted">
                Withdrawal minimum, daily limit, hold and commission: <Link className="font-semibold text-blue hover:underline" href="/withdrawals">Withdrawals</Link>
              </p>
              <p className="text-muted">
                Deposit methods and member messages: <Link className="font-semibold text-blue hover:underline" href="/deposits">Deposits</Link>
              </p>
              <p className="text-muted">
                Daily reward and leaderboard: <Link className="font-semibold text-blue hover:underline" href="/rewards">Daily rewards & leaderboard</Link>
              </p>
              <p className="text-muted">
                Package prices and names: <Link className="font-semibold text-blue hover:underline" href="/packages">Packages</Link>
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
  const run = (change: SettingsChange) => {
    setError(undefined);
    save.mutate([change, label], { onSuccess: () => toast(`${label} saved`), onError: (e) => setError(errorText(e)) });
  };
  return { run, error, setError, pending: save.isPending };
}

const Err = ({ e }: { e?: string }) =>
  e ? (
    <p role="alert" className="text-sm text-danger">
      {e}
    </p>
  ) : null;

/** Invite reward (§4.5.1) and package link reward % and slots (§4.5.2). */
function Rewards({ s }: { s: Settings }) {
  const [invite, setInvite] = useState(formatUsd(s.inviteReward).slice(1));
  const [percent, setPercent] = useState(String(s.packageLinkRewardPercent));
  const [slots, setSlots] = useState(String(s.packageLinkSlots));
  const [house, setHouse] = useState(s.housePurchaseCode);
  const save = useSave('Invite rewards');
  return (
    <Card className="flex flex-col gap-4 p-5">
      <h2 className="text-[15px] font-bold">Invite rewards</h2>
      <TextInput label="Personal invite reward" prefix="$" inputMode="decimal" value={invite} onChange={(e) => setInvite(e.target.value)} hint="Paid once, when the invited friend buys their first package" />
      <div className="grid grid-cols-2 gap-3">
        <TextInput label="Package link reward" suffix="%" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} hint="Of the package price, rounded down" />
        <TextInput label="Slots per package link" inputMode="numeric" value={slots} onChange={(e) => setSlots(e.target.value)} hint="Purchases before the link stops" />
      </div>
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
          const reward = parseUsd(invite);
          if (reward === null || !/^\d{1,3}(\.\d{1,2})?$/.test(percent) || !/^\d+$/.test(slots)) return save.setError('Check the numbers: an amount like 0.05, a percent like 90, whole slots.');
          save.run({ inviteReward: reward, packageLinkRewardPercent: Number(percent), packageLinkSlots: Number(slots), housePurchaseCode: house });
        }}
      >
        Save invite rewards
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
      <p className="text-xs text-muted">Every admin logs in with email, password and a 6-digit code from an authenticator app. Staff roles come later.</p>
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
