import { Suspense, type ReactNode } from 'react';

import { MemberShell } from '@/components/MemberShell';

// The shell reads the URL (active tab, page id), so it renders inside <Suspense> (Next 16 cacheComponents).
export default function MemberLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <MemberShell>{children}</MemberShell>
    </Suspense>
  );
}
