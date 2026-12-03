'use client';

import { useSyncExternalStore } from 'react';

const noSubscribe = () => () => undefined;

/**
 * Reads one ?name= value from the address bar (null on the server and when missing).
 * Used instead of useSearchParams so pages don't need a Suspense boundary just for this.
 */
export function useQueryParam(name: string): string | null {
  return useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get(name),
    () => null,
  );
}

/** Only paths on this site, so a link can never send a member to another website after login. */
export function safeNext(next: string | null, fallback = '/home'): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}
