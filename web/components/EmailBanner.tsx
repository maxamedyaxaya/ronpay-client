'use client';

import Link from 'next/link';
import { MailWarning } from 'lucide-react';

import { useProfile } from '@/lib/api/hooks';

/** Reminder shown until the member confirms their email (withdrawals stay locked until then, CLAUDE.md §4.1). */
export function EmailBanner() {
  const profile = useProfile().data;
  if (!profile || profile.emailConfirmed) return null;
  return (
    <Link href="/confirm-email" className="flex min-h-touch items-center gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 hover:bg-gold/15">
      <MailWarning className="size-[18px] text-gold" aria-hidden />
      <span className="flex-1 text-[13px] font-semibold">Confirm your email to unlock withdrawals</span>
      <span className="rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-bg">Confirm</span>
    </Link>
  );
}
