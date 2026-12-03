import Link from 'next/link';
import Image from 'next/image';

/** Top bar of the public pages: logo, then Log in and Create account. */
export function SiteHeader() {
  return (
    <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-blue">
        <Image src="/brand/ronpay-logo.png" alt="" width={40} height={40} priority />
        <span className="text-lg font-extrabold tracking-tight">RoomPay</span>
      </Link>
      <nav aria-label="Account" className="flex shrink-0 items-center gap-1 sm:gap-2">
        <Link href="/log-in" className="inline-flex min-h-touch items-center whitespace-nowrap rounded-2xl px-3 text-sm font-bold text-ink hover:bg-surface sm:px-4">
          Log in
        </Link>
        <Link href="/sign-up" className="inline-flex min-h-touch items-center whitespace-nowrap rounded-2xl bg-primary px-3 text-sm font-bold text-white hover:brightness-110 sm:px-4">
          {/* Shorter on phones so the top bar stays on one line. */}
          <span className="sm:hidden">Sign up</span>
          <span className="hidden sm:inline">Create account</span>
        </Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>© RoomPay · Somaliland & Somalia</p>
        <p>By using RoomPay you agree to the Terms and Privacy Policy.</p>
      </div>
    </footer>
  );
}
