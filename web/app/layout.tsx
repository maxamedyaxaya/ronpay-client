import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'RoomPay · Invite, earn, grow', template: '%s · RoomPay' },
  description: 'Top up your wallet, buy a package, share your invite link and earn when friends join.',
};

export const viewport: Viewport = { themeColor: '#070B18' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        {/* Same fonts as the app (CLAUDE.md §7). Loaded by name so the shared preset's font names work. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      {/* suppressHydrationWarning: browser extensions add attributes to <body>. */}
      <body className="min-h-full bg-bg text-ink" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
