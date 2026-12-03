import { ApiError } from '@/lib/errors';
import type { AdminSession } from '@/lib/types';

/**
 * Pretend admin login: email + password (CLAUDE.md §4.10). Test account only, on a reserved
 * test domain. Not a real password.
 */
const ACCOUNT = { email: 'owner@roompay.example', password: 'Admin1234', name: 'Owner', initials: 'OW' };
const KEY = 'roompay-admin-session';
let session: (AdminSession & { lastActive: number }) | null = null;

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

/** Same message for a wrong email or password, so nobody can test which emails exist. */
export async function login(email: string, password: string): Promise<AdminSession> {
  await delay();
  if (email.trim().toLowerCase() !== ACCOUNT.email || password !== ACCOUNT.password) {
    throw new ApiError('BAD_LOGIN', 'Wrong email or password.');
  }
  session = { name: ACCOUNT.name, email: ACCOUNT.email, initials: ACCOUNT.initials, role: 'Owner', lastActive: Date.now() };
  save();
  return session;
}

function save() {
  try {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* private mode: the session just lasts until reload */
  }
}

/** The logged-in admin, or null. Logs out after the inactivity timeout. */
export function readSession(timeoutMinutes: number): AdminSession | null {
  if (!session) {
    try {
      const raw = sessionStorage.getItem(KEY);
      session = raw ? JSON.parse(raw) : null;
    } catch {
      session = null;
    }
  }
  if (session && Date.now() - session.lastActive > timeoutMinutes * 60_000) logout();
  return session;
}

export function touch() {
  if (!session) return;
  session.lastActive = Date.now();
  save();
}

export function logout() {
  session = null;
  save();
}

/** Who is acting, for the audit log. */
export function currentAdmin(): AdminSession {
  if (!session) throw new ApiError('UNAUTHENTICATED', 'Please log in again.');
  return session;
}
