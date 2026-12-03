import type { ReactNode } from 'react';

import { PanelShell } from '@/components/PanelShell';

// The login check runs in the browser (the session lives in sessionStorage until the real API
// exists), so the panel can't render before that check: opt out of instant-navigation validation.
export const instant = false;

export default function PanelLayout({ children }: { children: ReactNode }) {
  return <PanelShell>{children}</PanelShell>;
}
