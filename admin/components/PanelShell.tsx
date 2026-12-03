'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';

import { Sidebar } from '@/components/Sidebar';
import { auth } from '@/lib/api';
import { useSettings } from '@/lib/hooks';
import type { AdminSession } from '@/lib/types';

/**
 * Every admin page sits inside this: it sends anyone who isn't logged in to /login and logs the
 * admin out after the inactivity timeout from Settings (CLAUDE.md §4.10).
 */
export function PanelShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [menu, setMenu] = useState(false);
  const timeout = useSettings().data?.sessionTimeoutMinutes ?? 30;

  useEffect(() => {
    const check = () => {
      const s = auth.readSession(timeout);
      if (!s) router.replace(admin ? '/login?expired=1' : '/login');
      else setAdmin(s);
    };
    check();
    const onActivity = () => auth.touch();
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('keydown', onActivity);
    const t = setInterval(check, 30_000);
    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      clearInterval(t);
    };
  }, [router, timeout, admin]);

  if (!admin) return null;

  const logout = () => {
    auth.logout();
    router.replace('/login');
  };

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-bg lg:block">
        <Sidebar admin={admin} onLogout={logout} />
      </aside>

      {/* Small screens: top bar with a menu button. */}
      <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-bg/95 px-4 py-3 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setMenu(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-border/60">
          <Menu className="size-5" />
        </button>
        <span className="font-extrabold">
          Room<span className="text-blue">Pay</span> <span className="text-xs text-muted">Admin</span>
        </span>
      </div>
      {menu ? (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setMenu(false)}>
          <aside className="h-full w-72 border-r border-border bg-bg" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setMenu(false)} aria-label="Close menu" className="absolute left-60 top-4 rounded-lg p-2 hover:bg-border/60">
              <X className="size-5" />
            </button>
            <Sidebar admin={admin} onLogout={logout} onNavigate={() => setMenu(false)} />
          </aside>
        </div>
      ) : null}

      <main className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
