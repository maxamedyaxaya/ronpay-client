import { Suspense, type ReactNode } from 'react';

// The page reads its code from the URL, so it renders inside <Suspense> (Next 16 cacheComponents).
export default function CodeLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="min-h-dvh bg-bg" />}>{children}</Suspense>;
}
