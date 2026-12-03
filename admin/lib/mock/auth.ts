import { ApiError } from '@/lib/errors';
import type { AdminSession } from '@/lib/types';

/**
 * Pretend admin login: email + password, then a 6-digit 2FA code (CLAUDE.md §4.10).
 * The real API will check an authenticator app; here the code is shown in a test-mode box.
 * Test account only, on a reserved test domain. Not a real password.
 */
const ACCOUNT = { email: 'owner@roompay.example', password: 'Admin1234', name: 'Owner', initials: 'OW' };
const KEY = 'roompay-admin-session';
const MAX_TRIES = 5;

let pending: { code: string; tries: number; expires: number } | null = null;
let session: (AdminSession & { lastActive: number }) | null = null;

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

/** Step 1. Same message for a wrong email or password, so nobody can test which emails exist. */
export async function login(email: string, password: string): Promise<{ devCode: string }> {
  await delay();
  if (email.trim().toLowerCase() !== ACCOUNT.email || password !== ACCOUNT.password) {
    throw new ApiError('BAD_LOGIN', 'Wrong email or password.');
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  pending = { code, tries: 0, expires: Date.now() + 5 * 60_000 };
  return { devCode: code };
}

/** Step 2: the 2FA code. Cancelled after 5 wrong tries or 5 minutes. */
export async function verify2fa(code: string): Promise<AdminSession> {
  await delay();
  if (!pending || Date.now() > pending.expires) throw new ApiError('CODE_EXPIRED', 'This code has expired. Log in again.');
  if (code.trim() !== pending.code) {
    pending.tries++;
    if (pending.tries >= MAX_TRIES) {
      pending = null;
      throw new ApiError('TOO_MANY_TRIES', 'Too many wrong codes. Log in again.');
    }
    throw new ApiError('BAD_CODE', 'That code is not right.');
  }
  pending = null;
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
