import type { ReactNode } from 'react';

import { SiteFooter, SiteHeader } from '@/components/site/SiteHeader';

/** Frame of the pages people open from a shared link: site header, purple sky, one card. */
export function LinkPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="relative flex flex-1 flex-col overflow-hidden">
        <div className="aurora pointer-events-none absolute inset-0" aria-hidden />
        <SiteHeader />
        <main className="relative flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:items-center">
          <div className="flex w-full max-w-md flex-col gap-5 rounded-3xl border border-border bg-surface/95 p-6 shadow-2xl backdrop-blur sm:p-8">{children}</div>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
