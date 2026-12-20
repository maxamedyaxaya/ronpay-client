import type { TierKey } from '@/lib/theme';

import { ApiError } from '../errors';
import type {
  AppNotification,
  Config,
  DailyReward,
  DepositRequest,
  Home,
  LeaderPeriod,
  Leaderboard,
  OwnedPackage,
  PaymentReport,
  Profile,
  ProfileUpdate,
  SetPinRequest,
  Team,
  Tx,
  Wallet,
  WithdrawNumberRequest,
  WithdrawRequest,
  WithdrawResult,
} from '../types';
import { formatUsd, withdrawFee } from '@/lib/money';

import { findCodeLink, findPackageLink, payCodeLinkReward, payInviteRewardOnFirstPurchase } from './auth';
import { db, dayKey, session, type DepositRow, type LedgerEntry, type PackageRow, type WithdrawalRow } from './db';

/**
 * Pretend server. Each function follows the money rules of CLAUDE.md §4–§5 the same way the
 * real API will, so screens behave the same when the backend arrives:
 *  - the balance is the sum of the ledger, never a stored number;
 *  - every money action checks first, then writes all its changes together;
 *  - money actions take an Idempotency-Key and never run twice for the same key.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Fake network delay so loading states can be seen. */
const delay = () => sleep(250 + Math.floor(Math.random() * 350));

const iso = (d: Date) => d.toISOString();
const sum = (xs: bigint[]) => xs.reduce((a, b) => a + b, 0n);

/** Ledger total = what the member can spend. Withdrawals are written when requested, so locked money is already out. */
const balance = () => sum(db.ledger.map((e) => e.amount));
const sumType = (type: LedgerEntry['type']) => sum(db.ledger.filter((e) => e.type === type).map((e) => e.amount));

/** Runs a money action at most once per Idempotency-Key (a repeated key returns the first result). */
async function once<T>(key: string, run: () => T): Promise<T> {
  const saved = db.idempotency.get(key) as Promise<T> | undefined;
  if (saved) return saved;
  const p = delay().then(run);
  db.idempotency.set(key, p);
  // A failed request may be tried again with the same key.
  p.catch(() => db.idempotency.delete(key));
  return p;
}

function notify(n: Omit<AppNotification, 'id' | 'at' | 'unread'>) {
  db.notifications.unshift({ ...n, id: db.nextId('n'), at: new Date(), unread: true });
}

function newCode(tier: TierKey) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = tier[0].toUpperCase();
  for (let i = 0; i < 5; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}

// ---------- Mapping rows → API shapes ----------

const toPackage = (p: PackageRow): OwnedPackage => ({
  id: p.id,
  tier: p.tier,
  price: p.price,
  boughtAt: iso(p.boughtAt),
  slots: db.settings.packageLinkSlots,
  rewardPercent: db.settings.packageLinkRewardPercent,
  // Placeholder domain until the real one is chosen.
  url: `https://roonpay.example/p/${p.code}`,
  code: p.code,
  buyers: p.buyers.map((b) => ({ name: b.name, initials: b.initials, at: iso(b.at) })),
});

const withdrawalStatus: Record<WithdrawalRow['status'], Tx['status']> = {
  PENDING: 'pending',
  APPROVED: 'approved',
  PAID: 'paid',
  REJECTED: 'rejected',
};

/** A deposit as one history line. Its id is the deposit's id, so it stays the same once approved. */
const depositTx = (d: DepositRow): Tx & { sort: Date } => ({
  id: d.id,
  kind: 'deposit',
  amount: d.amount,
  status: d.status === 'APPROVED' ? 'approved' : d.status === 'PENDING' ? 'pending' : 'rejected',
  at: iso(d.at),
  sort: d.at,
  method: d.methodName,
  ref: d.reference,
  payer: d.payer,
  payerAccount: d.payerAccount,
});

function history(): Tx[] {
  const rows: (Tx & { sort: Date })[] = [];
  for (const e of db.ledger) {
    const base = { id: e.id, amount: e.amount, at: iso(e.at), sort: e.at };
    switch (e.type) {
      case 'DEPOSIT':
        // Listed from db.deposits below (every status), so the line keeps its id after approval.
        break;
      case 'PACKAGE_PURCHASE':
        rows.push({ ...base, kind: 'purchase', status: 'credited', tier: e.tier });
        break;
      case 'REFERRAL_REWARD':
        rows.push({ ...base, kind: 'invite', status: 'credited', name: e.name });
        break;
      case 'PACKAGE_LINK_REWARD':
        rows.push({ ...base, kind: 'link', status: 'credited', name: e.name?.split(' ')[0], tier: e.tier });
        break;
      case 'DAILY_REWARD':
        rows.push({ ...base, kind: 'daily', status: 'credited', day: e.day });
        break;
      case 'WITHDRAWAL': {
        const w = db.withdrawals.find((x) => x.id === e.refId);
        rows.push({
          ...base,
          // The withdrawal's own id, so the receipt can be opened from the history and after sending.
          id: w?.id ?? e.id,
          kind: 'withdrawal',
          status: w ? withdrawalStatus[w.status] : 'pending',
          method: w?.method,
          ref: w?.payoutRef,
          number: w?.number,
          fee: w?.fee,
          receive: w ? w.amount - w.fee : undefined,
        });
        break;
      }
      case 'WITHDRAWAL_REVERSAL':
        // Shown through the withdrawal line itself ("Rejected"), not as its own line.
        break;
    }
  }
  // Every deposit, whatever its status (a pending one has no ledger entry yet, but the member still sees it).
  for (const d of db.deposits) rows.push(depositTx(d));
  rows.sort((a, b) => b.sort.getTime() - a.sort.getTime());
  return rows.map(({ sort: _sort, ...tx }) => tx);
}

function daily(): DailyReward {
  // Like the server (§4.6): one round of 7 days; the next day is Day (claims so far + 1).
  const count = Math.min(db.dailyClaims.length, 7);
  const claimedToday = db.dailyClaims.includes(dayKey(new Date()));
  const finished = count >= 7;
  return {
    enabled: true,
    finished,
    missedClaimable: [],
    dayAmounts: Array<bigint>(7).fill(db.dailyAmount),
    weeklyTotal: db.weeklyTotal,
    dailyAmount: db.dailyAmount,
    todayIndex: Math.min(claimedToday ? count - 1 : count, 6),
    claimedToday,
    claimedDays: Array.from({ length: count }, (_x, i) => i),
    canClaim: !finished && !claimedToday,
  };
}

function wallet(): Wallet {
  const open = db.withdrawals.filter((w) => w.status === 'PENDING' || w.status === 'APPROVED');
  return {
    available: balance(),
    locked: sum(open.map((w) => w.amount)),
    pendingDeposits: sum(db.deposits.filter((d) => d.status === 'PENDING').map((d) => d.amount)),
    inviteRewards: sumType('REFERRAL_REWARD'),
    linkRewards: sumType('PACKAGE_LINK_REWARD'),
    dailyRewards: sumType('DAILY_REWARD'),
    withdrawn: sum(db.withdrawals.filter((w) => w.status === 'PAID').map((w) => w.amount)),
    history: history(),
  };
}

// ---------- Reads ----------

export async function getConfig(): Promise<Config> {
  await delay();
  return { settings: db.settings, catalog: db.catalog, depositAccounts: db.depositAccounts, withdraw: db.withdraw,
    withdrawMethods: db.depositAccounts.mobile.map((a) => ({ key: a.key, name: a.name })),
    deposit: { minimum: 10000n },
    notes: {
      deposit: 'Deposits are confirmed in less than 30 minutes after our team checks your payment.',
      withdraw: 'Withdrawals are reviewed and sent within 24 hours. You’ll get a notification with the reference.',
    },
    features: { daily: true, leaderboard: true, deposits: true, withdrawals: true },
    leaderboardPeriods: ['today', 'week', 'month', 'all'],
  };
}

export async function getProfile(): Promise<Profile> {
  await delay();
  return profileOut();
}

/** The profile as the app sees it: never the PIN itself. */
function profileOut(): Profile {
  const { pin, pinTries: _tries, pinLockedUntil: _lock, ...rest } = db.profile;
  return { ...rest, hasPin: pin !== null };
}

// ---------- Account & security (Profile tab) ----------

const PIN_TRIES = 5;
const PIN_LOCK_MINUTES = 15;

/** Checks the transaction PIN. 5 wrong in a row lock it for 15 minutes. */
function checkPin(pin: string) {
  const p = db.profile;
  if (!p.pin) throw new ApiError('PIN_NOT_SET', 'Set a transaction PIN first');
  if (p.pinLockedUntil && p.pinLockedUntil > new Date()) {
    throw new ApiError('PIN_LOCKED', 'Too many wrong PINs', { until: p.pinLockedUntil.toISOString() });
  }
  if (pin !== p.pin) {
    p.pinTries += 1;
    if (p.pinTries >= PIN_TRIES) {
      p.pinTries = 0;
      p.pinLockedUntil = new Date(Date.now() + PIN_LOCK_MINUTES * 60_000);
      throw new ApiError('PIN_LOCKED', 'Too many wrong PINs', { until: p.pinLockedUntil.toISOString() });
    }
    throw new ApiError('WRONG_PIN', 'Wrong PIN', { left: PIN_TRIES - p.pinTries });
  }
  p.pinTries = 0;
  p.pinLockedUntil = null;
}

const initialsOf = (name: string) => {
  const parts = name.split(' ');
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

export async function updateProfile(update: ProfileUpdate): Promise<Profile> {
  await delay();
  const p = db.profile;
  if (update.name !== undefined) {
    const name = update.name.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 60) throw new ApiError('INVALID_INPUT', 'Enter your full name');
    p.name = name;
    p.initials = initialsOf(name);
  }
  if (update.pushEnabled !== undefined) p.pushEnabled = update.pushEnabled;
  return profileOut();
}

/** Where withdrawals are sent. Needs the PIN, and the member is told (security notice). */
export async function setWithdrawNumber(req: WithdrawNumberRequest): Promise<Profile> {
  await delay();
  checkPin(req.pin);
  const method = db.depositAccounts.mobile.find((m) => m.key === req.method);
  const digits = req.number.replace(/\D/g, '');
  if (!method || digits.length < 7 || digits.length > 15) throw new ApiError('INVALID_INPUT', 'Enter a valid number');
  db.profile.withdrawMethod = method.name;
  db.profile.withdrawNumber = req.number.trim().replace(/\s+/g, ' ');
  notify({ kind: 'withdrawNumberChanged', values: { method: method.name, number: db.profile.withdrawNumber ?? digits } });
  return profileOut();
}

/** Set the first PIN, or change it (then the current PIN is needed). */
export async function setPin(req: SetPinRequest): Promise<Profile> {
  await delay();
  if (db.profile.pin) checkPin(req.currentPin ?? '');
  if (!/^\d{4}$/.test(req.newPin)) throw new ApiError('INVALID_INPUT', 'The PIN has 4 digits');
  const changed = db.profile.pin !== null;
  db.profile.pin = req.newPin;
  if (changed) notify({ kind: 'pinChanged', values: {} });
  return profileOut();
}

/** "Report a payment problem": kept for the admin's Support page. */
export async function reportProblem(req: PaymentReport): Promise<{ id: string }> {
  await delay();
  const message = req.message.trim();
  if (message.length < 10 || message.length > 1000) throw new ApiError('INVALID_INPUT', 'Describe the problem in a few words');
  const id = db.nextId('r');
  db.reports.push({ id, kind: req.kind, reference: req.reference?.trim() || undefined, message, at: new Date() });
  return { id };
}

export async function getWallet(): Promise<Wallet> {
  await delay();
  return wallet();
}

/** One history line, for the transaction receipt screen. */
export async function getTransaction(id: string): Promise<Tx> {
  await delay();
  const tx = history().find((t) => t.id === id);
  if (!tx) throw new ApiError('NOT_FOUND', 'Transaction not found');
  return tx;
}

export async function getPackages(): Promise<OwnedPackage[]> {
  await delay();
  return [...db.packages].sort((a, b) => b.boughtAt.getTime() - a.boughtAt.getTime()).map(toPackage);
}

export async function getPackage(id: string): Promise<OwnedPackage> {
  await delay();
  const p = db.packages.find((x) => x.id === id);
  if (!p) throw new ApiError('NOT_FOUND', 'Package not found');
  return toPackage(p);
}

export async function getDaily(): Promise<DailyReward> {
  await delay();
  return daily();
}

export async function getHome(): Promise<Home> {
  await delay();
  const w = wallet();
  return {
    member: { fullName: db.profile.name, initials: db.profile.initials },
    unreadNotifications: db.notifications.some((n) => n.unread),
    wallet: {
      available: w.available,
      pendingDeposits: w.pendingDeposits,
      totalEarned: w.inviteRewards + w.linkRewards + w.dailyRewards,
    },
    stats: {
      packages: db.packages.length,
      confirmedReferrals: db.team.filter((m) => m.tier).length,
      referralRewards: w.inviteRewards,
      invited: db.team.length,
    },
    daily: daily(),
    posters: [...db.posters]
      .filter((p) => p.active)
      .sort((a, b) => a.order - b.order)
      .map(({ id, imageUrl, title, link }) => ({ id, imageUrl, title, link })),
    packages: [...db.packages].sort((a, b) => b.boughtAt.getTime() - a.boughtAt.getTime()).map(toPackage),
    activity: w.history.slice(0, 3),
  };
}

export async function getTeam(): Promise<Team> {
  await delay();
  return {
    members: [...db.team]
      .sort((a, b) => b.joinedAt.getTime() - a.joinedAt.getTime())
      .map((m) => ({ id: m.id, name: m.name, initials: m.initials, tier: m.tier, joinedAt: iso(m.joinedAt), reward: m.reward })),
    rank: { rank: 27, toTop: 3, top: 20 },
    // Sample data: Levels 2 and 3 start off (owner's choice, Dec 2026).
    levels: [
      { level: 1, on: true, amount: 500n, people: db.team.length, earned: db.team.reduce((s, m) => s + m.reward, 0n) },
      { level: 2, on: false, amount: 0n, people: 4, earned: 0n },
      { level: 3, on: false, amount: 0n, people: 1, earned: 0n },
    ],
  };
}

export async function getLeaderboard(period: LeaderPeriod): Promise<Leaderboard> {
  await delay();
  // Sample only: today, week and all-time reuse the month list with other counts.
  const scale = (n: number) =>
    period === 'today' ? Math.max(1, Math.round(n / 20)) : period === 'week' ? Math.max(1, Math.round(n / 4)) : period === 'all' ? n * 5 : n;
  const reward = db.settings.inviteReward;
  const leaders = db.leaders.map((l) => {
    const invites = scale(l.invites);
    return { ...l, invites, earned: BigInt(invites) * reward };
  });
  const confirmed = db.team.filter((m) => m.tier).length;
  const mine = period === 'today' ? 0 : period === 'week' ? 1 : confirmed;
  const me = { today: { rank: 63, toTop: 1 }, week: { rank: 41, toTop: 2 }, month: { rank: 27, toTop: 3 }, all: { rank: 88, toTop: 51 } }[period];
  return { leaders, me: { ...me, invites: mine, earned: BigInt(mine) * reward } };
}

export async function getNotifications(): Promise<AppNotification[]> {
  await delay();
  return db.notifications.map((n) => ({ ...n, at: iso(n.at) }));
}

export async function markNotificationRead(id: string): Promise<void> {
  await delay();
  const n = db.notifications.find((x) => x.id === id);
  if (n) n.unread = false;
}

export async function markAllNotificationsRead(): Promise<void> {
  await delay();
  for (const n of db.notifications) n.unread = false;
}

// ---------- Money actions ----------

/** No money action before the email is confirmed (CLAUDE.md §4.1). */
function needConfirmedEmail(member: { profile: { emailConfirmed: boolean } }) {
  if (!member.profile.emailConfirmed) throw new ApiError('EMAIL_NOT_CONFIRMED', 'Confirm your email first');
}

/**
 * Buy a package from the wallet (CLAUDE.md §4.4). A code is required: another member's code makes
 * the purchase work like buying through their package link (§4.5.2); the admin's house code pays nobody.
 */
export function buyPackage(tier: TierKey, idempotencyKey: string, code: string, linkCode?: string): Promise<OwnedPackage> {
  return once(idempotencyKey, () => {
    const buyer = session.current;
    if (!buyer) throw new ApiError('UNAUTHENTICATED', 'Please log in again');
    needConfirmedEmail(buyer);
    const item = db.catalog.find((c) => c.tier === tier);
    if (!item) throw new ApiError('NOT_FOUND', 'Package not found');
    // No buying a tier again while a package of it still has free slots (§4.4).
    const open = db.packages.find((p) => p.tier === tier && p.buyers.length < db.settings.packageLinkSlots);
    if (open) throw new ApiError('PACKAGE_NOT_FULL', 'You can buy this package again when all its slots are used', { used: open.buyers.length, slots: db.settings.packageLinkSlots });
    // Every check first, so a refused code or a low balance writes nothing.
    // Website: buying from a package link (/p/<code>) uses that exact link instead of a typed code.
    const link = linkCode ? findPackageLink(buyer, linkCode, tier) : findCodeLink(buyer, code, tier);
    const available = balance();
    if (available < item.price) {
      throw new ApiError('INSUFFICIENT_BALANCE', 'Not enough balance', { missing: item.price - available });
    }
    const now = new Date();
    const row: PackageRow = { id: db.nextId('p'), tier, price: item.price, boughtAt: now, code: newCode(tier), buyers: [] };
    // Purchase, new package (with its 5-slot link), rewards and notifications are written together.
    db.ledger.push({ id: db.nextId('l'), type: 'PACKAGE_PURCHASE', amount: -item.price, at: now, tier, refId: row.id });
    db.packages.push(row);
    notify({ kind: 'packageActive', values: {}, tier });
    const linkOwnerId = payCodeLinkReward(buyer, link, tier, item.price);
    // First package of an invited member pays the inviter $0.05, in this same step (CLAUDE.md §4.5.1).
    payInviteRewardOnFirstPurchase(buyer, tier, linkOwnerId);
    return toPackage(row);
  });
}

/** Send a deposit for review (CLAUDE.md §4.3). It stays PENDING until an admin approves it. */
export function submitDeposit(req: DepositRequest, idempotencyKey: string): Promise<{ id: string }> {
  return once(idempotencyKey, () => {
    needConfirmedEmail(db);
    const reference = req.reference.trim().toUpperCase();
    if (req.amount <= 0n || !req.payer.trim() || !reference) throw new ApiError('INVALID_INPUT', 'Missing details');
    const payerAccount = req.payerAccount?.trim().replace(/\s+/g, ' ') || undefined;
    // Bank transfers need the account number the member paid from, so the admin can match it.
    if (req.method.startsWith('bank:') && !payerAccount) throw new ApiError('INVALID_INPUT', 'Enter your account number');
    // (method, reference) is unique, so one payment can never be credited twice.
    if (db.deposits.some((d) => d.method === req.method && d.reference === reference)) {
      throw new ApiError('DUPLICATE_REFERENCE', 'This reference was already sent');
    }
    const [group, key] = req.method.split(':');
    const accounts = group === 'bank' ? db.depositAccounts.banks : db.depositAccounts.mobile;
    const methodName = accounts.find((a) => a.key === key)?.name ?? req.method;
    const id = db.nextId('d');
    db.deposits.push({ id, method: req.method, methodName, amount: req.amount, payer: req.payer.trim(), payerAccount, reference, status: 'PENDING', at: new Date() });
    return { id };
  });
}

/**
 * Ask for a withdrawal (CLAUDE.md §4.7). The full amount leaves the available balance at once
 * (locked). A commission (admin % of the amount, rounded down) is kept; the member receives the rest.
 * The minimum and the daily limit count the full amount.
 */
export function requestWithdrawal(req: WithdrawRequest, idempotencyKey: string): Promise<WithdrawResult> {
  return once(idempotencyKey, () => {
    needConfirmedEmail(db);
    if (!db.profile.withdrawNumber || !db.profile.withdrawMethod) throw new ApiError('NO_WITHDRAW_NUMBER', 'Add a withdrawal number first');
    checkPin(req.pin);
    if (req.amount < db.withdraw.minimum) throw new ApiError('BELOW_MINIMUM', 'Below the minimum', { minimum: db.withdraw.minimum });
    const today = dayKey(new Date());
    const usedToday = sum(
      db.withdrawals.filter((w) => w.status !== 'REJECTED' && dayKey(w.at) === today).map((w) => w.amount),
    );
    if (usedToday + req.amount > db.withdraw.dailyLimit) {
      throw new ApiError('ABOVE_DAILY_LIMIT', 'Above the daily limit', { left: db.withdraw.dailyLimit - usedToday });
    }
    const available = balance();
    if (available < req.amount) {
      throw new ApiError('INSUFFICIENT_BALANCE', 'Not enough balance', { missing: req.amount - available });
    }
    const now = new Date();
    const id = db.nextId('w');
    const method = db.profile.withdrawMethod;
    const fee = withdrawFee(req.amount, db.withdraw.feePercent);
    const receive = req.amount - fee;
    db.withdrawals.push({ id, method, number: db.profile.withdrawNumber, amount: req.amount, fee, status: 'PENDING', at: now });
    db.ledger.push({ id: db.nextId('l'), type: 'WITHDRAWAL', amount: -req.amount, at: now, refId: id });
    notify({ kind: 'withdrawalRequested', values: { method, receive: formatUsd(receive) }, amount: req.amount });
    return { id, fee, receive };
  });
}

/** Claim today's daily reward (CLAUDE.md §4.6): one per member per calendar day. */
/** Sample data: the next day of the member's one round of 7 (`day` is ignored). */
export function claimDaily(idempotencyKey: string, _day?: number): Promise<{ amount: bigint }> {
  return once(idempotencyKey, () => {
    needConfirmedEmail(db);
    const now = new Date();
    const key = dayKey(now);
    if (db.dailyClaims.length >= 7) throw new ApiError('NOT_AVAILABLE', 'All 7 days are collected');
    if (db.dailyClaims.includes(key)) throw new ApiError('ALREADY_CLAIMED', 'Already claimed today');
    db.dailyClaims.push(key);
    db.ledger.push({ id: db.nextId('l'), type: 'DAILY_REWARD', amount: db.dailyAmount, at: now, day: db.dailyClaims.length });
    return { amount: db.dailyAmount };
  });
}

// ---------- Pretend admin (for trying flows in the app; not part of the member API) ----------

export const mockAdmin = {
  /** Approving credits the wallet (DEPOSIT ledger entry) in the same step as the status change. */
  approveDeposit(id: string) {
    const d = db.deposits.find((x) => x.id === id && x.status === 'PENDING');
    if (!d) return;
    d.status = 'APPROVED';
    db.ledger.push({ id: db.nextId('l'), type: 'DEPOSIT', amount: d.amount, at: new Date(), refId: d.id });
    notify({ kind: 'depositApproved', values: { method: d.methodName }, amount: d.amount });
  },
  rejectDeposit(id: string) {
    const d = db.deposits.find((x) => x.id === id && x.status === 'PENDING');
    if (d) d.status = 'REJECTED';
  },
  payWithdrawal(id: string, payoutRef: string) {
    const w = db.withdrawals.find((x) => x.id === id && (x.status === 'PENDING' || x.status === 'APPROVED'));
    if (!w) return;
    w.status = 'PAID';
    w.payoutRef = payoutRef;
    // The notification shows what was actually sent (after the commission).
    notify({ kind: 'withdrawalPaid', values: { number: w.number, ref: payoutRef }, amount: w.amount - w.fee });
  },
  /** Rejecting unlocks the money with a WITHDRAWAL_REVERSAL entry. */
  rejectWithdrawal(id: string) {
    const w = db.withdrawals.find((x) => x.id === id && (x.status === 'PENDING' || x.status === 'APPROVED'));
    if (!w) return;
    w.status = 'REJECTED';
    db.ledger.push({ id: db.nextId('l'), type: 'WITHDRAWAL_REVERSAL', amount: w.amount, at: new Date(), refId: w.id });
  },
  pendingDeposits: () => db.deposits.filter((d) => d.status === 'PENDING').map((d) => d.id),
  openWithdrawals: () => db.withdrawals.filter((w) => w.status === 'PENDING' || w.status === 'APPROVED').map((w) => w.id),
};

/**
 * Development only: lets the "Test mode" buttons on a transaction receipt play the admin, so the
 * money flows can be tried before the admin panel exists. Does nothing in a release build.
 */
export async function devAdminAction(id: string, action: 'approve' | 'reject' | 'pay'): Promise<void> {
  if (!(process.env.NODE_ENV !== "production")) return;
  await delay();
  if (id.startsWith('d')) {
    if (action === 'approve') mockAdmin.approveDeposit(id);
    if (action === 'reject') mockAdmin.rejectDeposit(id);
  } else if (id.startsWith('w')) {
    if (action === 'pay') mockAdmin.payWithdrawal(id, `TX${Math.floor(100000 + Math.random() * 900000)}`);
    if (action === 'reject') mockAdmin.rejectWithdrawal(id);
  }
}
