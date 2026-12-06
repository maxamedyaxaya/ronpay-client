'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ChevronRight, ExternalLink, LogOut } from 'lucide-react';

import { EmailBanner } from '@/components/EmailBanner';
import { Card, Toggle } from '@/components/ui';
import { authApi, type SocialNetwork } from '@/lib/api';
import { useConfig, useProfile, useUpdateProfile } from '@/lib/api/hooks';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';

const SOCIAL: { key: SocialNetwork; name: string }[] = [
  { key: 'facebook', name: 'Facebook' },
  { key: 'tiktok', name: 'TikTok' },
  { key: 'instagram', name: 'Instagram' },
  { key: 'youtube', name: 'YouTube' },
  { key: 'x', name: 'X' },
  { key: 'telegram', name: 'Telegram' },
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-[11px] font-bold uppercase tracking-widest text-muted">{title}</h2>
      <Card className="px-4">{children}</Card>
    </section>
  );
}

const rowBase = 'flex min-h-14 w-full items-center gap-3 py-3 text-left';

function Row({ title, subtitle, href, external, onClick, divider = true }: { title: string; subtitle?: string; href?: string; external?: boolean; onClick?: () => void; divider?: boolean }) {
  const inner = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        {subtitle ? <span className="block truncate text-xs text-muted">{subtitle}</span> : null}
      </span>
      {external ? <ExternalLink className="size-4 text-muted" aria-hidden /> : <ChevronRight className="size-[18px] text-muted" aria-hidden />}
    </>
  );
  const cls = cn(rowBase, divider && 'border-b border-border', 'hover:opacity-85');
  if (href && external)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    );
  if (href)
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

function ToggleRow({ title, subtitle, value, onChange, divider = true }: { title: string; subtitle: string; value: boolean; onChange: (v: boolean) => void; divider?: boolean }) {
  return (
    <div className={cn(rowBase, divider && 'border-b border-border')}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block text-xs text-muted">{subtitle}</span>
      </span>
      <Toggle label={title} checked={value} onChange={onChange} />
    </div>
  );
}

// Same as the app's Profile tab (docs/RoonPay-UI-Design-v1.1.pdf, page 14).
export default function ProfilePage() {
  const router = useRouter();
  const p = useProfile().data;
  const config = useConfig().data;
  const settings = config?.settings;
  // Hidden while the admin has the leaderboard switched off.
  const leaderboardOn = config?.features.leaderboard ?? true;
  const update = useUpdateProfile();
  const signOut = useAuth((a) => a.signOut);
  const [busy, setBusy] = useState(false);

  // Ends every session of this member (all phones and browsers), then this one.
  async function logOutAll() {
    setBusy(true);
    try {
      await authApi.logOutAll();
    } finally {
      await signOut();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-3.5">
        <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-border text-lg font-extrabold" aria-hidden>
          {p?.initials ?? ''}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold">{p?.name ?? ''}</h1>
          <p className="truncate text-[13px] text-muted">{p?.email ?? ''}</p>
        </div>
      </header>

      <EmailBanner />

      <Group title="Account & security">
        <Row title="Personal details" subtitle={p?.nickname ? `Nickname: ${p.nickname}` : undefined} href="/profile/details" />
        <Row title="Withdrawal number" subtitle={p ? (p.withdrawNumber ? `${p.withdrawMethod} · ${p.withdrawNumber}` : 'Not added yet') : undefined} href="/profile/withdraw-number" />
        <Row title="Transaction PIN" subtitle={p ? (p.hasPin ? 'Asked before every withdrawal' : 'Not set yet') : undefined} href="/profile/pin" />
        <Row title="Log out of all devices" onClick={busy ? undefined : () => void logOutAll()} divider={false} />
      </Group>

      <Group title="Preferences">
        <ToggleRow title="Push notifications" subtitle="Money events always notify" value={p?.pushEnabled ?? true} onChange={(v) => update.mutate({ pushEnabled: v })} divider={leaderboardOn} />
        {leaderboardOn ? (
        <ToggleRow
          title="Use nickname on leaderboard"
          subtitle="Hide your real name"
          value={p?.useNickname ?? false}
          // No nickname yet: choose one in Personal details first.
          onChange={(v) => (v && !p?.nickname ? router.push('/profile/details') : update.mutate({ useNickname: v }))}
          divider={false}
        />
        ) : null}
      </Group>

      <Group title="Help">
        <Row title="WhatsApp support" subtitle="Chat with the RoomPay team" href={settings ? `https://wa.me/${settings.supportWhatsApp}` : undefined} external />
        <Row title="Report a payment problem" href="/profile/report" divider={false} />
      </Group>

      {/* Admin-set links; a network with no link is hidden (CLAUDE.md §4.10). */}
      {settings && SOCIAL.some((n) => settings.social[n.key]) ? (
        <Group title="Follow us">
          {SOCIAL.filter((n) => settings.social[n.key]).map((n, i, all) => (
            <Row key={n.key} title={n.name} subtitle={`RoomPay on ${n.name}`} href={settings.social[n.key]} external divider={i < all.length - 1} />
          ))}
        </Group>
      ) : null}

      {/* Official WhatsApp logo asset (CLAUDE.md §7: never redraw it). */}
      <div className="flex items-center gap-3 rounded-3xl border border-success/30 bg-success/10 p-4">
        <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-success/20">
          <Image src="/whatsapp.png" alt="" width={24} height={24} />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-bold">Join the WhatsApp group</span>
          <span className="block text-xs text-muted">News, tips and help from the RoomPay team</span>
        </span>
        {settings ? (
          <a href={settings.whatsappGroupUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center rounded-xl bg-success px-4 text-[13px] font-bold text-bg">
            Join
          </a>
        ) : null}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void signOut();
        }}
        className="flex min-h-touch items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-danger/10 py-3.5 text-[15px] font-bold text-danger hover:bg-danger/20"
      >
        <LogOut className="size-[17px]" aria-hidden /> Log out
      </button>
    </div>
  );
}
