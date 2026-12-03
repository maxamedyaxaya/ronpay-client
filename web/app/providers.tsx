'use client';

import { useEffect, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';

import { ToastProvider } from '@/components/ui';
import { queryClient } from '@/lib/api/hooks';
import { useAuth } from '@/lib/auth';

export function Providers({ children }: { children: ReactNode }) {
  const init = useAuth((a) => a.init);
  // Nobody is logged in when a tab opens (see lib/auth.ts).
  useEffect(() => init(), [init]);
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
