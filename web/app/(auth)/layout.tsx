import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';

/** Log in, Create account and Forgot password: one centred card on the purple sky. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div className="aurora pointer-events-none absolute inset-0" aria-hidden />
      <header className="relative mx-auto w-full max-w-6xl px-4 py-4 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-blue">
          <Image src="/brand/ronpay-logo.png" alt="" width={40} height={40} priority />
          <span className="text-lg font-extrabold tracking-tight">RoomPay</span>
        </Link>
      </header>
      <main className="relative flex flex-1 items-start justify-center px-4 pb-16 pt-4 sm:items-center">
        <div className="w-full max-w-md rounded-3xl border border-border bg-surface/95 p-6 shadow-2xl backdrop-blur sm:p-8">{children}</div>
      </main>
    </div>
  );
}
