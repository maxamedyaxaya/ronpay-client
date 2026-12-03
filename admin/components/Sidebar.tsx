'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  FileClock,
  Gift,
  Hexagon,
  Image as ImageIcon,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Network,
  ReceiptText,
  Settings,
  ShieldCheck,
  Users,
  BarChart3,
  type LucideIcon,
} from 'lucide-react';

import { cn } from '@/components/ui';
import { useBadges } from '@/lib/hooks';
import type { AdminSession } from '@/lib/types';

type Item = { href: string; label: string; icon: LucideIcon; badge?: 'deposits' | 'withdrawals'; soon?: boolean };

export const NAV: Item[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/users', label: 'Users', icon: Users },
  { href: '/referrals', label: 'Referral tree', icon: Network },
  { href: '/packages', label: 'Packages', icon: Hexagon },
  { href: '/purchases', label: 'Purchases & rewards', icon: ReceiptText },
  { href: '/deposits', label: 'Deposits', icon: ArrowDownLeft, badge: 'deposits' },
  { href: '/withdrawals', label: 'Withdrawals', icon: ArrowUpRight, badge: 'withdrawals' },
  { href: '/rewards', label: 'Daily rewards & leaderboard', icon: Gift },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/content', label: 'Content', icon: ImageIcon },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/audit', label: 'Audit log', icon: FileClock },
  { href: '#support', label: 'Support', icon: LifeBuoy, soon: true },
  { href: '#reports', label: 'Reports', icon: BarChart3, soon: true },
  { href: '#staff', label: 'Staff & roles', icon: ShieldCheck, soon: true },
];

export function Sidebar({ admin, onLogout, onNavigate }: { admin: AdminSession; onLogout: () => void; onNavigate?: () => void }) {
  const path = usePathname();
  const badges = useBadges().data;
  const active = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));

  return (
    <nav aria-label="Admin" className="flex h-full flex-col gap-1 overflow-y-auto px-3 py-5">
      <Link href="/" onClick={onNavigate} className="mb-4 flex items-center gap-2.5 px-2">
        <Image src="/logo.png" alt="" width={32} height={32} />
        <span className="text-[17px] font-extrabold">
          Room<span className="text-blue">Pay</span> <span className="text-[11px] font-semibold text-muted">Admin</span>
        </span>
      </Link>
      {NAV.map((item) => {
        const count = item.badge && badges ? badges[item.badge] : 0;
        const Icon = item.icon;
        if (item.soon)
          return (
            <span key={item.href} className="flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] text-muted/60" aria-disabled>
              <Icon className="size-4" aria-hidden />
              <span className="flex-1">{item.label}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider">Soon</span>
            </span>
          );
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active(item.href) ? 'page' : undefined}
            className={cn(
              'flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition',
              active(item.href) ? 'bg-primary/15 font-bold text-ink' : 'text-ink/75 hover:bg-border/50 hover:text-ink',
            )}
          >
            <Icon className={cn('size-4', active(item.href) ? 'text-blue' : 'text-muted')} aria-hidden />
            <span className="flex-1">{item.label}</span>
            {count ? (
              <span className="flex size-5 items-center justify-center rounded-full bg-gold text-[11px] font-bold text-bg" aria-label={`${count} waiting`}>
                {count}
              </span>
            ) : null}
          </Link>
        );
      })}
      <div className="mt-auto flex items-center gap-3 border-t border-border px-2 pt-4">
        <span className="flex size-9 items-center justify-center rounded-xl bg-border text-xs font-bold text-blue">{admin.initials}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{admin.name}</p>
          <p className="truncate text-[11px] text-muted">{admin.role}</p>
        </div>
        <button type="button" onClick={onLogout} aria-label="Log out" className="rounded-lg p-2 text-muted hover:bg-border/60 hover:text-ink">
          <LogOut className="size-4" />
        </button>
      </div>
    </nav>
  );
}
