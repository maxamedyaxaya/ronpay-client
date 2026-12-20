'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, Hexagon, Home, LogOut, Trophy, User, Users, Wallet, type LucideIcon } from 'lucide-react';

import { ConfirmEmail } from '@/components/ConfirmEmail';
import { Avatar, QueryView } from '@/components/ui';
import { useNotifications, useProfile } from '@/lib/api/hooks';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';

type NavItem = { href: string; label: string; icon: LucideIcon; tab?: boolean };
const NAV: NavItem[] = [
  { href: '/home', label: 'Home', icon: Home, tab: true },
  { href: '/packages', label: 'Packages', icon: Hexagon, tab: true },
  { href: '/team', label: 'Team', icon: Users, tab: true },
  { href: '/wallet', label: 'Wallet', icon: Wallet, tab: true },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/profile', label: 'Profile', icon: User, tab: true },
];

/** Which nav item a page belongs to (e.g. /wallet/d3 → Wallet, /checkout → Packages). */
function section(path: string) {
  if (path.startsWith('/checkout')) return '/packages';
  if (path.startsWith('/deposit') || path.startsWith('/withdraw')) return '/wallet';
  return NAV.find((n) => path === n.href || path.startsWith(`${n.href}/`))?.href ?? '';
}

/**
 * The members' web area: a sidebar on wide screens, a top bar and bottom tabs on phones
 * (like the app). Pages need a logged-in member; anyone else goes to Log in and comes back after.
 */
export function MemberShell({ children }: { children: ReactNode }) {
  const status = useAuth((a) => a.status);
  const loggedOut = useAuth((a) => a.loggedOut);
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (status !== 'signedOut') return;
    // Logged out on purpose: plain log-in page, so the next person doesn't land on this member's page.
    router.replace(loggedOut ? '/log-in' : `/log-in?next=${encodeURIComponent(path + window.location.search)}`);
  }, [status, loggedOut, path, router]);

  if (status !== 'signedIn') {
    return (
      <div className="flex min-h-screen items-center justify-center" aria-busy aria-label="Loading">
        <Image src="/brand/ronpay-logo.png" alt="" width={56} height={56} className="animate-pulse" priority />
      </div>
    );
  }
  return <ConfirmedOnly frame={(page) => <Frame active={section(path)}>{page}</Frame>}>{children}</ConfirmedOnly>;
}

/** No member page opens until the email is confirmed (CLAUDE.md §4.1). */
function ConfirmedOnly({ frame, children }: { frame: (page: ReactNode) => ReactNode; children: ReactNode }) {
  const profile = useProfile();
  if (profile.data && !profile.data.emailConfirmed) return <ConfirmEmail email={profile.data.email} />;
  // The page itself waits too, so nothing of it shows before we know.
  return frame(<QueryView query={profile}>{() => children}</QueryView>);
}

function Frame({ active, children }: { active: string; children: ReactNode }) {
  const profile = useProfile().data;
  const unread = useNotifications().data?.some((n) => n.unread) ?? false;
  const signOut = useAuth((a) => a.signOut);
  const [leaving, setLeaving] = useState(false);

  const item = (n: NavItem, compact = false) => {
    const on = active === n.href;
    const dot = n.href === '/notifications' && unread;
    return (
      <Link
        key={n.href}
        href={n.href}
        aria-current={on ? 'page' : undefined}
        aria-label={dot ? `${n.label}, unread messages` : undefined}
        className={cn(
          compact
            ? 'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold'
            : 'flex min-h-touch items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold',
          on ? (compact ? 'text-blue' : 'bg-primary/15 text-ink') : 'text-muted hover:text-ink',
          !compact && !on && 'hover:bg-surface',
        )}
      >
        <span className="relative">
          <n.icon className={cn('size-5', on && 'text-blue')} aria-hidden />
          {dot ? <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-danger" aria-hidden /> : null}
        </span>
        {n.label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen lg:flex">
      {/* Wide screens: sidebar. */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-border px-4 py-5 lg:flex">
        <Link href="/home" className="flex items-center gap-2 px-2">
          <Image src="/brand/ronpay-logo.png" alt="" width={36} height={36} priority />
          <span className="text-lg font-extrabold tracking-tight">RoomPay</span>
        </Link>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
          {NAV.map((n) => item(n))}
        </nav>
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
          <Avatar initials={profile?.initials ?? ''} className="text-blue" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{profile?.name ?? ''}</p>
            <p className="truncate text-xs text-muted">{profile?.email ?? ''}</p>
          </div>
          <button
            type="button"
            aria-label="Log out"
            disabled={leaving}
            onClick={() => {
              setLeaving(true);
              void signOut();
            }}
            className="inline-flex size-11 items-center justify-center rounded-xl text-muted hover:bg-border/60 hover:text-ink"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </aside>

      {/* Phones: top bar with logo and bell. */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-bg/90 px-4 py-2 backdrop-blur lg:hidden">
        <Link href="/home" className="flex items-center gap-2">
          <Image src="/brand/ronpay-logo.png" alt="" width={32} height={32} priority />
          <span className="font-extrabold">RoomPay</span>
        </Link>
        <div className="flex items-center gap-1">
          <Link href="/leaderboard" aria-label="Leaderboard" className="inline-flex size-11 items-center justify-center rounded-xl text-muted hover:text-ink">
            <Trophy className="size-5" aria-hidden />
          </Link>
          <Link
            href="/notifications"
            aria-label={unread ? 'Notifications, you have unread messages' : 'Notifications'}
            className="relative inline-flex size-11 items-center justify-center rounded-xl text-muted hover:text-ink"
          >
            <Bell className="size-5" aria-hidden />
            {unread ? <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-danger" aria-hidden /> : null}
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-8">{children}</main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-bg/95 backdrop-blur lg:hidden">
        {NAV.filter((n) => n.tab).map((n) => item(n, true))}
      </nav>
    </div>
  );
}
