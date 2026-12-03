'use client';

import { create } from 'zustand';

import { authApi, type Session } from '@/lib/api';
import { queryClient } from '@/lib/api/hooks';

/**
 * Who is logged in on the website. With the real API the login survives reloads through an
 * httpOnly cookie (never readable by scripts). With the sample data it lives only in this tab's
 * memory, like the pretend server itself, so a full page reload logs the member out.
 * Tokens are never logged (CLAUDE.md §6).
 */
type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthState = {
  status: Status;
  token: string | null;
  /** True after the member chose to log out (then the log-in page opens without a ?next= page). */
  loggedOut: boolean;
  init: () => void;
  signIn: (session: Session) => void;
  signOut: () => Promise<void>;
};

let restoring = false;

export const useAuth = create<AuthState>((set, get) => ({
  status: 'loading',
  token: null,
  loggedOut: false,

  init() {
    if (get().status !== 'loading' || restoring) return;
    restoring = true;
    authApi
      .restoreSession()
      .then((session) => {
        if (get().status !== 'loading') return;
        if (session) set({ status: 'signedIn', token: session.token, loggedOut: false });
        else set({ status: 'signedOut' });
      })
      .catch(() => get().status === 'loading' && set({ status: 'signedOut' }));
  },

  signIn(session) {
    authApi.setSession(session.token);
    // Never show the previous member's cached data.
    queryClient.clear();
    set({ status: 'signedIn', token: session.token, loggedOut: false });
  },

  async signOut() {
    const { token } = get();
    if (token) await authApi.logOut(token).catch(() => undefined);
    authApi.setSession(null);
    queryClient.clear();
    set({ status: 'signedOut', token: null, loggedOut: true });
  },
}));
