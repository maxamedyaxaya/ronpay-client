'use client';

import { useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';

import { cn } from '@/lib/cn';

/**
 * "Download the Android app" for visitors on an Android phone only (iPhone and computers never see
 * it). The file is the APK on R2, replaced on each release, so the address never changes.
 * Android asks once to allow installs from the browser, because the app is not on the Play Store yet.
 */
const noChange = () => () => {};

export function AndroidDownload({ url, className }: { url?: string | null; className?: string }) {
  // The server can't know the visitor's phone, so the page it sends shows nothing; the browser decides.
  const android = useSyncExternalStore(noChange, () => /android/i.test(navigator.userAgent), () => false);
  if (!url || !android) return null;
  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <a
        href={url}
        download="RoomPay.apk"
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-success px-6 text-[15px] font-bold text-bg hover:brightness-110 sm:w-auto"
      >
        <Download className="size-5" aria-hidden /> Download the Android app
      </a>
      <p className="max-w-sm text-center text-xs leading-5 text-muted">
        After it downloads, tap the file to install. If Android asks, allow installing from your browser.
      </p>
    </div>
  );
}
