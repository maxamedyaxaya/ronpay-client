import type { TierKey } from '@/lib/theme';

import { ApiError, type ApiErrorCode } from './errors';
import type {
  AppNotification,
  CodeOwner,
  Config,
  DailyReward,
  DepositRequest,
  Home,
  Inviter,
  LeaderPeriod,
  Leaderboard,
  OwnedPackage,
  PackageLinkInfo,
  PaymentReport,
  Profile,
  ProfileUpdate,
  Session,
  SetPinRequest,
  SignUpRequest,
  Team,
  Tx,
  Wallet,
  WithdrawNumberRequest,
  WithdrawRequest,
  WithdrawResult,
} from './types';

/**
 * The real RoomPay API (api/). Same functions and shapes as the sample-data server in ./mock,
 * so no page changes. Calls go to /api/… on the website's own address (next.config.ts forwards
 * them), so the login cookie is first-party.
 *
 * Login: the access token (15 minutes) is kept only in memory. The refresh token is an httpOnly
 * cookie that page scripts can't read; when the access token runs out it is renewed by itself.
 * Money travels as "$bigint:…" text and comes back as bigint (never a float, CLAUDE.md §5).
 */
const BASE = '/api';
const BIG = /^\$bigint:-?\d+$/;
const replacer = (_k: string, v: unknown) => (typeof v === 'bigint' ? `$bigint:${v}` : v);
const reviver = (_k: string, v: unknown) => (typeof v === 'string' && BIG.test(v) ? BigInt(v.slice(8)) : v);

let accessToken: string | null = null;

/** A random id for this browser, for the API's same-device checks (CLAUDE.md §4.1). */
function deviceId() {
  try {
    let id = localStorage.getItem('roompay-device');
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, '');
      localStorage.setItem('roompay-device', id);
    }
    return id;
  } catch {
    return undefined;
  }
}

type Opts = { method?: string; body?: unknown; key?: string; auth?: boolean };

async function send(path: string, o: Opts) {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-client': 'web' };
  const device = deviceId();
  if (device) headers['x-device-id'] = device;
  if (o.key) headers['idempotency-key'] = o.key;
  if (o.auth !== false && accessToken) headers.authorization = `Bearer ${accessToken}`;
  return fetch(`${BASE}${path}`, {
    method: o.method ?? (o.body === undefined ? 'GET' : 'POST'),
    headers,
    body: o.body === undefined ? undefined : JSON.stringify(o.body, replacer),
    credentials: 'same-origin',
  });
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  const data = text ? JSON.parse(text, reviver) : null;
  if (!res.ok) {
    const e = data?.error ?? {};
    throw new ApiError((e.code ?? 'SERVER_ERROR') as ApiErrorCode, e.message ?? 'Something went wrong', e.details ?? {});
  }
  return data as T;
}

let refreshing: Promise<boolean> | null = null;

/** Gets a new access token from the refresh cookie. One at a time, however many calls need it. */
function renew(): Promise<boolean> {
  refreshing ??= send('/auth/refresh', { body: {}, auth: false })
    .then(async (res) => {
      if (!res.ok) {
        accessToken = null;
        return false;
      }
      accessToken = (await parse<{ token: string }>(res)).token;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function call<T>(path: string, o: Opts = {}): Promise<T> {
  let res = await send(path, o);
  // The access token ran out: renew it once and try again (same Idempotency-Key, so never twice).
  if (res.status === 401 && o.auth !== false && (await renew())) res = await send(path, o);
  return parse<T>(res);
}

const q = encodeURIComponent;

// ---------- Member data ----------

export const getConfig = () => call<Config>('/config', { auth: false });
export const getProfile = () => call<Profile>('/me/profile');
export const getHome = () => call<Home>('/me/home');
export const getWallet = () => call<Wallet>('/me/wallet');
export const getTransaction = (id: string) => call<Tx>(`/me/transactions/${q(id)}`);
export const getPackages = () => call<OwnedPackage[]>('/me/packages');
export const getPackage = (id: string) => call<OwnedPackage>(`/me/packages/${q(id)}`);
export const getDaily = () => call<DailyReward>('/me/daily');
export const getTeam = () => call<Team>('/me/team');
export const getLeaderboard = (period: LeaderPeriod) => call<Leaderboard>(`/me/leaderboard?period=${period}`);
export const getNotifications = () => call<AppNotification[]>('/me/notifications');
export const markNotificationRead = async (id: string) => void (await call(`/me/notifications/${q(id)}/read`, { body: {} }));
export const markAllNotificationsRead = async () => void (await call('/me/notifications/read-all', { body: {} }));

export const buyPackage = (tier: TierKey, key: string, code: string, linkCode?: string) =>
  call<OwnedPackage>('/me/packages', { body: { tier, code, linkCode }, key });
export const submitDeposit = (req: DepositRequest, key: string) => call<{ id: string }>('/me/deposits', { body: req, key });
export const requestWithdrawal = (req: WithdrawRequest, key: string) => call<WithdrawResult>('/me/withdrawals', { body: req, key });
/** `day` (0 = Monday): an earlier day of this week, when the admin lets missed days be claimed (§4.6). */
export const claimDaily = (key: string, day?: number) => call<{ amount: bigint }>('/me/daily/claim', { body: day === undefined ? {} : { day }, key });
export const updateProfile = (u: ProfileUpdate) => call<Profile>('/me/profile', { method: 'PATCH', body: u });
export const setWithdrawNumber = (req: WithdrawNumberRequest) => call<Profile>('/me/withdraw-number', { method: 'PUT', body: req });
export const setPin = (req: SetPinRequest) => call<Profile>('/me/pin', { method: 'PUT', body: req });
export const reportProblem = (req: PaymentReport) => call<{ id: string }>('/me/reports', { body: req });
/** Development only (the API refuses it in production). */
export const devAdminAction = async (id: string, action: 'approve' | 'reject' | 'pay') => void (await call('/me/dev/admin-action', { body: { id, action } }));

// ---------- Accounts ----------

/** The website keeps the access token itself; the page's session store only mirrors it. */
export function setActiveSession(token: string | null) {
  accessToken = token;
}

/** After a page reload: logs back in from the refresh cookie, if there is one. */
export async function restoreSession(): Promise<Session | null> {
  return (await renew()) && accessToken ? { token: accessToken } : null;
}

export async function checkSession(token: string) {
  accessToken = token;
  try {
    await call('/auth/session');
    return true;
  } catch {
    return false;
  }
}

async function tokens(res: Promise<{ token: string }>): Promise<Session> {
  const { token } = await res;
  accessToken = token;
  return { token };
}

export const getInviter = (code: string) => call<Inviter>(`/invites/${q(code)}`, { auth: false });
export const getPackageLink = (code: string) => call<PackageLinkInfo>(`/links/${q(code)}`, { auth: false });
export const signUp = (req: SignUpRequest) => tokens(call('/auth/sign-up', { body: req, auth: false }));
export const logIn = (email: string, password: string) => tokens(call('/auth/log-in', { body: { email, password }, auth: false }));
export async function logOut(_token: string) {
  await call('/auth/log-out', { body: {}, auth: false });
  accessToken = null;
}
export async function logOutAll() {
  await call('/auth/log-out-all', { body: {} });
  accessToken = null;
}
export const requestPasswordReset = async (email: string) => void (await call('/auth/password-reset', { body: { email }, auth: false }));
export const resetPassword = async (email: string, code: string, password: string) =>
  void (await call('/auth/password-reset/confirm', { body: { email, code, password }, auth: false }));
export const sendEmailCode = async () => void (await call('/auth/email-code', { body: {} }));
export const confirmEmail = async (code: string) => void (await call('/auth/confirm-email', { body: { code } }));
export const getMyInviteCode = async () => (await call<{ code: string }>('/me/invite-code')).code;
export const getCodeOwner = (code: string, tier: TierKey) => call<CodeOwner>(`/code-owner?code=${q(code)}&tier=${tier}`);
export const resetPin = async (password: string, newPin: string) => void (await call('/auth/reset-pin', { body: { password, newPin } }));
/** Development only: the code the API "emailed" in console mode (null in production). */
export async function devGetCode(purpose: 'confirm' | 'reset', email?: string): Promise<string | null> {
  try {
    return (await call<{ code: string | null }>(`/dev/code?purpose=${purpose}${email ? `&email=${q(email)}` : ''}`)).code;
  } catch {
    return null;
  }
}
