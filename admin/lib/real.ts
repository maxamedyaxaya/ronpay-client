import { ApiError } from './errors';
import type * as Mock from './mock/server';
import type { AdminSession, PaymentMethod } from './types';

/**
 * The real RoomPay API, through this panel's own server (app/api/[...path]/route.ts keeps the
 * admin token in an httpOnly cookie). Same functions and shapes as the pretend server in ./mock.
 * Money travels as "$bigint:…" text and comes back as bigint, never a float (CLAUDE.md §5).
 */
const BIG = /^\$bigint:-?\d+$/;
const replacer = (_k: string, v: unknown) => (typeof v === 'bigint' ? `$bigint:${v}` : v);
const reviver = (_k: string, v: unknown) => (typeof v === 'string' && BIG.test(v) ? BigInt(v.slice(8)) : v);

type Fn = typeof Mock;
type R<K extends keyof Fn> = Fn[K] extends (...a: never[]) => infer T ? Awaited<T> : never;

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body, replacer),
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('SERVER_ERROR', 'No connection. Check your internet and try again.');
  }
  const text = await res.text();
  const data = text ? JSON.parse(text, reviver) : null;
  if (!res.ok) {
    if (res.status === 401) signedOut();
    const e = data?.error ?? {};
    throw new ApiError(e.code ?? 'SERVER_ERROR', e.message ?? 'Something went wrong.');
  }
  touch();
  return data as T;
}

const q = encodeURIComponent;
const post = <T = unknown>(path: string, body: unknown = {}) => call<T>(path, 'POST', body);

// ---------- Data ----------

export const getDashboard = () => call<R<'getDashboard'>>('/dashboard');
export const getBadges = () => call<R<'getBadges'>>('/badges');
export const listMembers: Fn['listMembers'] = (filter, text, tier, page) =>
  call(`/members?filter=${filter}&q=${q(text)}&tier=${tier}&page=${page}`);
export const exportMembers = () => call<R<'exportMembers'>>('/members/export');
export const getMember = (id: string) => call<R<'getMember'>>(`/members/${q(id)}`);
export const adjustBalance: Fn['adjustBalance'] = async (id, direction, amount, reason) => void (await post(`/members/${q(id)}/adjust`, { direction, amount, reason }));
export const setMemberStatus: Fn['setMemberStatus'] = async (id, status, reason) => void (await post(`/members/${q(id)}/status`, { status, reason }));
export const clearFlag: Fn['clearFlag'] = async (id, reason) => void (await post(`/members/${q(id)}/clear-flag`, { reason }));
export const logoutAllDevices: Fn['logoutAllDevices'] = async (id) => void (await post(`/members/${q(id)}/log-out`));
export const sendPasswordReset: Fn['sendPasswordReset'] = async (id) => void (await post(`/members/${q(id)}/password-reset`));
/** Test mode (no email service yet): the member's current email codes, to give on WhatsApp. */
export const getTestCodes = (id: string) => call<{ testMode: boolean; confirm: string | null; reset: string | null }>(`/members/${q(id)}/test-codes`);
export const getTree = () => call<R<'getTree'>>('/tree');
export const suspendChain = async (id: string, reason: string) => (await post<{ count: number }>(`/members/${q(id)}/suspend-chain`, { reason })).count;

export const listPackages = () => call<R<'listPackages'>>('/packages');
export const updatePackage: Fn['updatePackage'] = async (tier, change) => void (await call(`/packages/${tier}`, 'PUT', change));
export const listPurchases = (text: string) => call<R<'listPurchases'>>(`/purchases?q=${q(text)}`);
export const listRewards = () => call<R<'listRewards'>>('/rewards');

export const listDeposits: Fn['listDeposits'] = (status) => call(`/deposits?status=${status}`);
export const decideDeposit = async (id: string, decision: 'approve' | 'reject', reason = '') => void (await post(`/deposits/${q(id)}/decide`, { decision, reason }));
export const listMethods = () => call<R<'listMethods'>>('/methods');
export const saveMethod = async (m: PaymentMethod) => void (await call('/methods', 'PUT', m));
export const decideDeposits = async (ids: string[], decision: 'approve' | 'reject', reason = '') => void (await post('/deposits/decide-many', { ids, decision, reason }));

export const listWithdrawals: Fn['listWithdrawals'] = (status) => call(`/withdrawals?status=${status}`);
export const approveWithdrawals = async (ids: string[]) => void (await post('/withdrawals/approve', { ids }));
export const payWithdrawal = async (id: string, payoutRef: string) => void (await post(`/withdrawals/${q(id)}/pay`, { payoutRef }));
export const rejectWithdrawal = async (id: string, reason: string) => void (await post(`/withdrawals/${q(id)}/reject`, { reason }));
export const rejectWithdrawals = async (ids: string[], reason: string) => void (await post('/withdrawals/reject-many', { ids, reason }));
export const listWithdrawMethods = () => call<R<'listWithdrawMethods'>>('/withdraw-methods');
export const saveWithdrawMethod: Fn['saveWithdrawMethod'] = async (m) => void (await call('/withdraw-methods', 'PUT', m));
export const moveWithdrawMethod = async (id: string, dir: -1 | 1) => void (await post(`/withdraw-methods/${q(id)}/move`, { dir }));

export const getSettings = () => call<R<'getSettings'>>('/settings');
export const saveSettings: Fn['saveSettings'] = async (change, label) => void (await call('/settings', 'PATCH', { change, label }));
export const getRewardStats = () => call<R<'getRewardStats'>>('/reward-stats');
export const getLeaderboard: Fn['getLeaderboard'] = (period) => call(`/leaderboard?period=${period}`);

export const audienceSize = async (audience: Parameters<Fn['audienceSize']>[0]) => (await post<{ size: number }>('/audience-size', { audience })).size;
export const searchMembers = (text: string) => call<R<'searchMembers'>>(`/members/search?q=${q(text)}`);
export const sendNotification: Fn['sendNotification'] = (input) => post('/notifications', input);
export const listSent = () => call<R<'listSent'>>('/notifications');

/** Uploads a poster image (to Cloudflare R2, through the API) and returns its public address. */
export async function uploadPoster(file: File): Promise<string> {
  const form = new FormData();
  form.append('image', file);
  let res: Response;
  try {
    res = await fetch('/api/admin/posters/upload', { method: 'POST', body: form, credentials: 'same-origin' });
  } catch {
    throw new ApiError('SERVER_ERROR', 'No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) signedOut();
    throw new ApiError(data?.error?.code ?? 'SERVER_ERROR', data?.error?.message ?? 'The upload failed.');
  }
  touch();
  return data.url as string;
}
export const listPosters = () => call<R<'listPosters'>>('/posters');
export const addPoster: Fn['addPoster'] = async (p) => void (await post('/posters', p));
export const updatePoster: Fn['updatePoster'] = async (id, change) => void (await call(`/posters/${q(id)}`, 'PATCH', change));
export const movePoster: Fn['movePoster'] = async (id, dir) => void (await post(`/posters/${q(id)}/move`, { dir }));
export const deletePoster: Fn['deletePoster'] = async (id) => void (await call(`/posters/${q(id)}`, 'DELETE'));
export const listAudit = (text: string) => call<R<'listAudit'>>(`/audit?q=${q(text)}`);

// ---------- Login ----------

/**
 * Who is logged in, for the sidebar only (name and role: nothing secret). The real proof is the
 * httpOnly cookie; the API also ends the session after the idle timeout.
 */
const KEY = 'roompay-admin';
let session: (AdminSession & { lastActive: number }) | null = null;

function save() {
  try {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* private mode: the name just isn't remembered across reloads */
  }
}

/** Email + password: the session cookie is set by this panel's server; here only the name is kept. */
export async function login(email: string, password: string): Promise<AdminSession> {
  const admin = await post<AdminSession>('/login', { email, password });
  session = { ...admin, lastActive: Date.now() };
  save();
  return admin;
}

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
  void fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
}

/** The API said the session ended (idle timeout, or logged out elsewhere). */
function signedOut() {
  session = null;
  save();
}
