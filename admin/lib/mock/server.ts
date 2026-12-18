import { formatUsd, parseUsd, percentOf } from '@/lib/money';
import { TIER_NAMES } from '@/lib/labels';
import { ApiError } from '@/lib/errors';
import type {
  Audience,
  AuditEntry,
  Channel,
  Dashboard,
  DepositRow,
  DepositStatus,
  FraudAlert,
  Leader,
  LeaderPeriod,
  LedgerEntry,
  MemberDetail,
  MemberFilter,
  MemberList,
  MemberRow,
  MemberStatus,
  PackageTier,
  PackageChange,
  PaymentMethod,
  WithdrawMethod,
  Poster,
  PurchaseRow,
  RewardRow,
  SentNotification,
  Settings,
  SettingsChange,
  TierKey,
  TreeNode,
  WithdrawalRow,
  WithdrawalStatus,
} from '@/lib/types';
import { TIERS } from '@/lib/types';
import { currentAdmin } from './auth';
import { db, type MemberRec } from './db';

/**
 * The pretend admin API. Each function behaves like the real endpoint will: it checks
 * everything first and only then writes, and every change is written to the audit log
 * (CLAUDE.md §4.10). Balances are always calculated from the ledger (§4.2).
 */

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms + Math.random() * 150));
const iso = (d: Date) => d.toISOString();
const DAY = 86_400_000;

function audit(action: string, target: string, before: string | null, after: string | null, reason: string | null = null) {
  const entry: AuditEntry = { id: db.nextId('a'), admin: currentAdmin().name, action, target, before, after, reason, at: new Date().toISOString() };
  db.audit.unshift(entry);
}

function member(id: string): MemberRec {
  const m = db.members.find((x) => x.id === id);
  if (!m) throw new ApiError('NOT_FOUND', 'Member not found');
  return m;
}

const balanceOf = (id: string) => db.ledger.filter((l) => l.memberId === id).reduce((s, l) => s + l.amount, 0n);
const ownedBy = (id: string) => db.owned.filter((o) => o.memberId === id);
const topTier = (id: string): TierKey | null => {
  const t = ownedBy(id).map((o) => TIERS.indexOf(o.tier));
  return t.length ? TIERS[Math.max(...t)] : null;
};

function row(m: MemberRec): MemberRow {
  const pk = ownedBy(m.id);
  return {
    id: m.id,
    name: m.name,
    initials: m.initials,
    email: m.email,
    phone: m.phone,
    inviteCode: m.inviteCode,
    topTier: topTier(m.id),
    slotsUsed: pk.reduce((s, p) => s + p.buyers.length, 0),
    slotsTotal: pk.reduce((n, p) => n + p.slots, 0),
    balance: balanceOf(m.id),
    joinedAt: iso(m.joinedAt),
    status: m.status,
    flagged: m.flagged,
  };
}

const mini = (id: string) => ({ id, name: member(id).name });

// ---------------------------------------------------------------- Dashboard

export async function getDashboard(): Promise<Dashboard> {
  await delay();
  const now = Date.now();
  const sum = (xs: bigint[]) => xs.reduce((s, x) => s + x, 0n);
  const ofType = (t: string, since = 0) => db.ledger.filter((l) => l.type === t && l.at.getTime() >= since);
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const t0 = startToday.getTime();

  const revenue = -sum(ofType('PACKAGE_PURCHASE').map((l) => l.amount));
  const rewards = [...ofType('REFERRAL_REWARD'), ...ofType('PACKAGE_LINK_REWARD')];
  const daily = ofType('DAILY_REWARD');
  const pending = db.withdrawals.filter((w) => w.status === 'PENDING' || w.status === 'APPROVED');
  const paid = db.withdrawals.filter((w) => w.status === 'PAID');
  // What the company keeps: money received − everything members can still take out − what was paid out.
  const deposited = sum(db.deposits.filter((d) => d.status === 'APPROVED').map((d) => d.amount));
  const owedToMembers = sum(db.members.map((m) => balanceOf(m.id))) + sum(pending.map((w) => w.amount));
  const paidOut = sum(paid.map((w) => w.amount - w.fee));
  const companyBalance = deposited - owedToMembers - paidOut;

  const chart = Array.from({ length: 14 }, (_, i) => {
    const start = new Date(t0 - (13 - i) * DAY);
    const end = start.getTime() + DAY;
    const inDay = (d: Date) => d.getTime() >= start.getTime() && d.getTime() < end;
    return {
      day: iso(start),
      revenue: -sum(db.ledger.filter((l) => l.type === 'PACKAGE_PURCHASE' && inDay(l.at)).map((l) => l.amount)),
      payouts: sum(db.ledger.filter((l) => ['REFERRAL_REWARD', 'PACKAGE_LINK_REWARD', 'DAILY_REWARD'].includes(l.type) && inDay(l.at)).map((l) => l.amount)),
    };
  });

  const flaggedMembers = db.members.filter((m) => m.flagged && m.status === 'active');
  const flagLead = flaggedMembers.find((m) => !m.name.startsWith('Account'));

  return {
    stats: {
      users: db.members.length,
      usersThisWeek: db.members.filter((m) => m.joinedAt.getTime() > now - 7 * DAY).length,
      revenue,
      rewardsPaid: sum(rewards.map((l) => l.amount)),
      rewardCount: rewards.length,
      dailyPaid: sum(daily.map((l) => l.amount)),
      dailyClaims: daily.length,
      pendingWithdrawals: sum(pending.map((w) => w.amount)),
      pendingWithdrawalCount: pending.length,
      companyBalance,
    },
    chart,
    today: {
      received: -sum(ofType('PACKAGE_PURCHASE', t0).map((l) => l.amount)),
      rewardsOwed: sum([...ofType('REFERRAL_REWARD', t0), ...ofType('PACKAGE_LINK_REWARD', t0)].map((l) => l.amount)),
      dailyOwed: sum(ofType('DAILY_REWARD', t0).map((l) => l.amount)),
      withdrawalsPaid: sum(paid.filter((w) => w.at.getTime() >= t0).map((w) => w.amount - w.fee)),
      commission: sum(paid.filter((w) => w.at.getTime() >= t0).map((w) => w.fee)),
    },
    flagged: flaggedMembers.length
      ? { count: flaggedMembers.length, detail: flagLead ? `Sign-up burst from ${flagLead.name}’s code (${flagLead.inviteCode})` : 'Review in the referral tree' }
      : null,
    pendingWithdrawals: db.withdrawals.filter((w) => w.status === 'PENDING').map(withdrawalRow),
    badges: badges(),
  };
}

export function badges() {
  return {
    deposits: db.deposits.filter((d) => d.status === 'PENDING').length,
    withdrawals: db.withdrawals.filter((w) => w.status === 'PENDING').length,
  };
}

export async function getBadges() {
  await delay(50);
  return badges();
}

// ---------------------------------------------------------------- Members

const PAGE = 12;

export async function listMembers(filter: MemberFilter, q: string, tier: TierKey | 'any', page: number): Promise<MemberList> {
  await delay();
  const all = db.members.map(row);
  const counts = {
    all: all.length,
    active: all.filter((r) => r.status === 'active' && !r.flagged).length,
    withPackage: all.filter((r) => r.topTier).length,
    flagged: all.filter((r) => r.flagged).length,
    suspended: all.filter((r) => r.status === 'suspended').length,
    noPackage: all.filter((r) => !r.topTier).length,
  };
  const needle = q.trim().toLowerCase();
  const rows = all
    .filter((r) =>
      filter === 'all' ? true : filter === 'active' ? r.status === 'active' && !r.flagged : filter === 'flagged' ? !!r.flagged : filter === 'suspended' ? r.status === 'suspended' : !r.topTier,
    )
    .filter((r) => tier === 'any' || ownedBy(r.id).some((o) => o.tier === tier))
    .filter((r) => !needle || [r.name, r.email, r.phone ?? '', r.inviteCode].some((v) => v.toLowerCase().includes(needle)))
    .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
  return { rows: rows.slice(page * PAGE, page * PAGE + PAGE), total: rows.length, counts };
}

/** All members (for the CSV export). */
export async function exportMembers(): Promise<MemberRow[]> {
  await delay();
  audit('Exported members', `${db.members.length} members`, null, null);
  return db.members.map(row);
}

const LEDGER_LABEL: Record<string, string> = {
  DEPOSIT: 'Deposit',
  PACKAGE_PURCHASE: 'Package purchase',
  REFERRAL_REWARD: 'Invite reward',
  PACKAGE_LINK_REWARD: 'Package link reward',
  DAILY_REWARD: 'Daily reward',
  WITHDRAWAL: 'Withdrawal',
  WITHDRAWAL_REVERSAL: 'Withdrawal returned',
  ADMIN_ADJUSTMENT: 'Admin adjustment',
  REFUND: 'Refund',
};

export async function getMember(id: string): Promise<MemberDetail> {
  await delay();
  const m = member(id);
  const mine = db.ledger.filter((l) => l.memberId === id).sort((a, b) => b.at.getTime() - a.at.getTime());
  const earned = mine.filter((l) => ['REFERRAL_REWARD', 'PACKAGE_LINK_REWARD', 'DAILY_REWARD'].includes(l.type)).reduce((s, l) => s + l.amount, 0n);
  const myWithdrawals = db.withdrawals.filter((w) => w.memberId === id);
  const team = db.members
    .filter((x) => x.inviterId === id)
    .sort((a, b) => b.joinedAt.getTime() - a.joinedAt.getTime())
    .map((x) => ({
      id: x.id,
      name: x.name,
      tier: topTier(x.id),
      joinedAt: iso(x.joinedAt),
      reward: db.ledger
        .filter((l) => l.memberId === id && (l.type === 'REFERRAL_REWARD' || l.type === 'PACKAGE_LINK_REWARD'))
        .filter((l) => db.purchases.find((p) => p.id === l.refId)?.memberId === x.id)
        .reduce((s, l) => s + l.amount, 0n),
    }));
  const holdEnds = new Date(m.joinedAt.getTime() + db.settings.withdraw.holdDays * DAY);
  const ledger: LedgerEntry[] = mine.map((l) => ({ id: l.id, type: l.type, amount: l.amount, at: iso(l.at), label: LEDGER_LABEL[l.type], note: l.note }));
  return {
    ...row(m),
    emailConfirmed: m.emailConfirmed,
    inviter: m.inviterId ? mini(m.inviterId) : null,
    totalEarned: earned,
    withdrawn: myWithdrawals.filter((w) => w.status === 'PAID').reduce((s, w) => s + w.amount, 0n),
    locked: myWithdrawals.filter((w) => w.status === 'PENDING' || w.status === 'APPROVED').reduce((s, w) => s + w.amount, 0n),
    withdrawMethod: m.withdrawMethod,
    packages: ownedBy(id)
      .sort((a, b) => b.boughtAt.getTime() - a.boughtAt.getTime())
      // Sample data: a made-up link code, bought with the RoomPay code.
      .map((p) => ({ id: p.id, tier: p.tier, price: p.price, boughtAt: iso(p.boughtAt), used: p.buyers.length, total: p.slots, code: `PK${p.id.replace(/\D/g, '').padStart(4, '0')}`, boughtWith: null })),
    team,
    ledger,
    security: { devices: m.devices, lastLogin: iso(m.lastLogin), sameDeviceAccounts: m.sameDevice, holdEnds: iso(holdEnds) },
  };
}

/**
 * Manual balance change (CLAUDE.md §4.10): a reason is required and saved to the audit log.
 * A deduction can never take the member's available balance below zero (§4.2).
 */
export async function adjustBalance(id: string, direction: 'credit' | 'deduct', amountText: string, reason: string) {
  await delay();
  const m = member(id);
  const amount = parseUsd(amountText);
  if (!amount) throw new ApiError('VALIDATION', 'Enter an amount, for example 1.50');
  if (reason.trim().length < 5) throw new ApiError('VALIDATION', 'Write a reason (at least 5 characters).');
  const before = balanceOf(id);
  if (direction === 'deduct' && amount > before) throw new ApiError('INSUFFICIENT_BALANCE', `The member only has ${formatUsd(before)} available.`);
  const signed = direction === 'credit' ? amount : -amount;
  db.ledger.push({ id: db.nextId('l'), memberId: id, type: 'ADMIN_ADJUSTMENT', amount: signed, at: new Date(), refId: null, note: reason.trim() });
  audit(direction === 'credit' ? 'Added credit' : 'Deducted balance', m.name, formatUsd(before), formatUsd(before + signed), reason.trim());
}

export async function setMemberStatus(id: string, status: MemberStatus, reason: string) {
  await delay();
  const m = member(id);
  if (status === 'suspended' && reason.trim().length < 5) throw new ApiError('VALIDATION', 'Write a reason (at least 5 characters).');
  const before = m.status;
  m.status = status;
  audit(status === 'suspended' ? 'Suspended member' : 'Reactivated member', m.name, before, status, reason.trim() || null);
}

export async function clearFlag(id: string, reason: string) {
  await delay();
  const m = member(id);
  if (reason.trim().length < 5) throw new ApiError('VALIDATION', 'Write a reason (at least 5 characters).');
  const before = m.flagged;
  m.flagged = null;
  audit('Cleared flag', m.name, before, null, reason.trim());
}

export async function logoutAllDevices(id: string) {
  await delay();
  const m = member(id);
  const before = m.devices.length;
  audit('Logged out of all devices', m.name, `${before} device(s)`, '0 devices');
}

export async function sendPasswordReset(id: string) {
  await delay();
  const m = member(id);
  audit('Sent password reset email', m.name, null, null);
}

// ---------------------------------------------------------------- Referral tree

export async function getTree(): Promise<{ roots: TreeNode[]; alerts: FraudAlert[] }> {
  await delay();
  const build = (m: MemberRec): TreeNode => {
    const pk = ownedBy(m.id);
    return {
      id: m.id,
      name: m.name,
      initials: m.initials,
      code: m.inviteCode,
      topTier: topTier(m.id),
      paid: db.members.filter((x) => x.inviterId === m.id && ownedBy(x.id).length > 0).length,
      slots: pk.reduce((n, p) => n + p.slots, 0),
      joinedAt: iso(m.joinedAt),
      flagged: m.flagged,
      status: m.status,
      children: db.members
        .filter((x) => x.inviterId === m.id)
        .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
        .map(build),
    };
  };
  const roots = db.members.filter((m) => !m.inviterId).map(build);
  const lead = db.members.find((m) => m.flagged && !m.name.startsWith('Account') && m.status === 'active');
  const self = db.members.find((m) => m.flagged?.includes('own invite code'));
  const alerts: FraudAlert[] = [
    lead && { id: 'f1', kind: 'burst' as const, title: 'Burst of sign-ups', detail: `${lead.inviteCode} · 11 sign-ups in 6 minutes` },
    lead && { id: 'f2', kind: 'device' as const, title: 'Shared device', detail: `3 accounts on one device under ${lead.name}` },
    self && { id: 'f3', kind: 'self' as const, title: 'Self-invite blocked', detail: `${self.name} tried their own code` },
  ].filter(Boolean) as FraudAlert[];
  return { roots, alerts };
}

/** Suspend a member and everyone below them in the tree (a chain of fake accounts). */
export async function suspendChain(id: string, reason: string) {
  await delay();
  if (reason.trim().length < 5) throw new ApiError('VALIDATION', 'Write a reason (at least 5 characters).');
  const root = member(id);
  const chain: MemberRec[] = [];
  const walk = (m: MemberRec) => {
    chain.push(m);
    db.members.filter((x) => x.inviterId === m.id).forEach(walk);
  };
  walk(root);
  chain.forEach((m) => (m.status = 'suspended'));
  audit('Suspended chain', `${root.name} + ${chain.length - 1} below`, 'active', 'suspended', reason.trim());
  return chain.length;
}

// ---------------------------------------------------------------- Packages & purchases

export async function listPackages(): Promise<PackageTier[]> {
  await delay();
  return db.tiers.map((t) => ({ ...t, owners: new Set(db.owned.filter((o) => o.tier === t.tier).map((o) => o.memberId)).size }));
}

/** Changes apply to new purchases only; existing packages keep the price, % and slots they were bought with. */
export async function updatePackage(tier: TierKey, change: PackageChange) {
  await delay();
  const t = db.tiers.find((x) => x.tier === tier);
  if (!t) throw new ApiError('NOT_FOUND', 'Package not found');
  const price = parseUsd(change.priceText);
  if (!price) throw new ApiError('VALIDATION', 'Enter a price, for example 10.00');
  if (change.name.trim().length < 2) throw new ApiError('VALIDATION', 'Enter a name.');
  if (!(change.rewardPercent >= 0 && change.rewardPercent <= 100)) throw new ApiError('VALIDATION', 'The link reward must be 0–100%, with at most 2 decimals.');
  if (!Number.isInteger(change.slots) || change.slots < 1 || change.slots > 50) throw new ApiError('VALIDATION', 'Slots must be a whole number from 1 to 50.');
  const show = (x: typeof t) => `${x.name} · ${formatUsd(x.price)} · ${x.rewardPercent}% · ${x.slots} slots · ${x.visible ? 'shown' : 'hidden'}`;
  const before = show(t);
  Object.assign(t, { name: change.name.trim(), price, visible: change.visible, rewardPercent: change.rewardPercent, slots: change.slots });
  audit('Changed package', TIER_NAMES[tier], before, show(t));
}

export async function listPurchases(q: string): Promise<PurchaseRow[]> {
  await delay();
  const needle = q.trim().toLowerCase();
  return db.purchases
    .map((p): PurchaseRow => {
      const link = p.linkPackageId ? db.owned.find((o) => o.id === p.linkPackageId) : undefined;
      return {
        id: p.id,
        ref: p.ref,
        member: mini(p.memberId),
        tier: p.tier,
        price: p.price,
        at: iso(p.at),
        linkOwner: link ? { ...mini(link.memberId), reward: percentOf(p.price, link.rewardPercent) } : null,
      };
    })
    .filter((p) => !needle || p.ref.toLowerCase().includes(needle) || p.member.name.toLowerCase().includes(needle))
    .sort((a, b) => b.at.localeCompare(a.at));
}

export async function listRewards(): Promise<RewardRow[]> {
  await delay();
  return db.ledger
    .filter((l) => l.type === 'REFERRAL_REWARD' || l.type === 'PACKAGE_LINK_REWARD')
    .map((l) => ({
      id: l.id,
      kind: l.type as RewardRow['kind'],
      to: mini(l.memberId),
      from: db.purchases.find((p) => p.id === l.refId) ? member(db.purchases.find((p) => p.id === l.refId)!.memberId).name : '—',
      amount: l.amount,
      at: iso(l.at),
    }))
    .sort((a, b) => b.at.localeCompare(a.at));
}

// ---------------------------------------------------------------- Deposits

function depositRow(d: (typeof db.deposits)[number]): DepositRow {
  const pm = db.methods.find((p) => p.id === d.methodId)!;
  return {
    id: d.id,
    member: mini(d.memberId),
    method: pm.name,
    methodShort: pm.short,
    kind: pm.kind,
    amount: d.amount,
    ref: d.ref,
    payer: d.payer,
    payerAccount: d.payerAccount,
    status: d.status,
    reason: d.reason,
    at: iso(d.at),
    decidedAt: d.decidedAt ? iso(d.decidedAt) : null,
  };
}

export async function listDeposits(status: DepositStatus | 'ALL'): Promise<{ rows: DepositRow[]; stats: { waiting: number; waitingTotal: bigint; approvedToday: bigint; approvedTodayCount: number; avgMinutes: number; rejectedToday: number } }> {
  await delay();
  const t0 = new Date().setHours(0, 0, 0, 0);
  const today = db.deposits.filter((d) => d.decidedAt && d.decidedAt.getTime() >= t0);
  const decided = db.deposits.filter((d) => d.decidedAt);
  const waiting = db.deposits.filter((d) => d.status === 'PENDING');
  return {
    rows: db.deposits
      .filter((d) => status === 'ALL' || d.status === status)
      .sort((a, b) => (a.status === 'PENDING' && b.status === 'PENDING' ? a.at.getTime() - b.at.getTime() : b.at.getTime() - a.at.getTime()))
      .slice(0, 60)
      .map(depositRow),
    stats: {
      waiting: waiting.length,
      waitingTotal: waiting.reduce((s, d) => s + d.amount, 0n),
      approvedToday: today.filter((d) => d.status === 'APPROVED').reduce((s, d) => s + d.amount, 0n),
      approvedTodayCount: today.filter((d) => d.status === 'APPROVED').length,
      avgMinutes: decided.length ? Math.round(decided.reduce((s, d) => s + (d.decidedAt!.getTime() - d.at.getTime()), 0) / decided.length / 60_000) : 0,
      rejectedToday: today.filter((d) => d.status === 'REJECTED').length,
    },
  };
}

/** Approving credits the wallet in the same step as the status change (CLAUDE.md §4.3). Only PENDING can be decided. */
export async function decideDeposit(id: string, decision: 'approve' | 'reject', reason = '') {
  await delay();
  const d = db.deposits.find((x) => x.id === id);
  if (!d) throw new ApiError('NOT_FOUND', 'Deposit not found');
  if (d.status !== 'PENDING') throw new ApiError('ALREADY_DECIDED', 'This deposit was already decided.');
  if (decision === 'reject' && reason.trim().length < 5) throw new ApiError('VALIDATION', 'Write a reason (at least 5 characters). The member will see it.');
  const now = new Date();
  if (decision === 'approve') {
    d.status = 'APPROVED';
    db.ledger.push({ id: db.nextId('l'), memberId: d.memberId, type: 'DEPOSIT', amount: d.amount, at: now, refId: d.id, note: d.ref });
  } else {
    d.status = 'REJECTED';
    d.reason = reason.trim();
  }
  d.decidedAt = now;
  audit(decision === 'approve' ? 'Approved deposit' : 'Rejected deposit', `${d.ref} · ${member(d.memberId).name} · ${formatUsd(d.amount)}`, 'PENDING', d.status, d.reason);
}

/** Approve or reject several at once (one reason for all). All or none: each must still be PENDING. */
export async function decideDeposits(ids: string[], decision: 'approve' | 'reject', reason = '') {
  const list = ids.map((id) => db.deposits.find((d) => d.id === id));
  if (list.some((d) => !d || d.status !== 'PENDING')) throw new ApiError('ALREADY_DECIDED', 'One of these was already decided. Refresh and try again.');
  if (decision === 'reject' && reason.trim().length < 5) throw new ApiError('VALIDATION', 'Write a reason (at least 5 characters). The member will see it.');
  for (const d of list) await decideDeposit(d!.id, decision, reason);
}

export async function listMethods(): Promise<PaymentMethod[]> {
  await delay();
  return db.methods.map((m) => ({ ...m }));
}

export async function saveMethod(m: PaymentMethod) {
  await delay();
  if (m.name.trim().length < 2) throw new ApiError('VALIDATION', 'Enter the name.');
  if (m.number.trim().length < 3) throw new ApiError('VALIDATION', m.kind === 'bank' ? 'Enter the account number.' : 'Enter the merchant number.');
  if (m.kind === 'bank' && m.accountName.trim().length < 2) throw new ApiError('VALIDATION', 'Enter the account name.');
  const existing = db.methods.find((x) => x.id === m.id);
  const clean = { ...m, name: m.name.trim(), number: m.number.trim(), accountName: m.accountName.trim(), branch: m.branch.trim(), short: m.short.trim() || m.name.trim().slice(0, 2) };
  if (existing) {
    const before = `${existing.name} · ${existing.number} · ${existing.enabled ? 'on' : 'off'}`;
    Object.assign(existing, clean);
    audit('Changed payment method', clean.name, before, `${clean.name} · ${clean.number} · ${clean.enabled ? 'on' : 'off'}`);
  } else {
    db.methods.push({ ...clean, id: db.nextId('pm') });
    audit('Added payment method', clean.name, null, `${clean.name} · ${clean.number}`);
  }
}

// ---------------------------------------------------------------- Withdrawals

function withdrawalRow(w: (typeof db.withdrawals)[number]): WithdrawalRow {
  return {
    id: w.id,
    member: mini(w.memberId),
    method: w.method,
    number: w.number,
    amount: w.amount,
    fee: w.fee,
    receive: w.amount - w.fee,
    balanceAfter: balanceOf(w.memberId),
    status: w.status,
    payoutRef: w.payoutRef,
    reason: w.reason,
    at: iso(w.at),
  };
}

export async function listWithdrawals(status: WithdrawalStatus): Promise<{ rows: WithdrawalRow[]; counts: Record<WithdrawalStatus, number> }> {
  await delay();
  const counts = { PENDING: 0, APPROVED: 0, PAID: 0, REJECTED: 0 };
  db.withdrawals.forEach((w) => counts[w.status]++);
  return {
    rows: db.withdrawals
      .filter((w) => w.status === status)
      .sort((a, b) => (status === 'PENDING' ? a.at.getTime() - b.at.getTime() : b.at.getTime() - a.at.getTime()))
      .map(withdrawalRow),
    counts,
  };
}

/** Approve several at once (CLAUDE.md §4.7). Each one must still be PENDING. */
export async function approveWithdrawals(ids: string[]) {
  await delay();
  const list = ids.map((id) => db.withdrawals.find((w) => w.id === id));
  if (list.some((w) => !w || w.status !== 'PENDING')) throw new ApiError('ALREADY_DECIDED', 'One of these was already decided. Refresh and try again.');
  for (const w of list) {
    w!.status = 'APPROVED';
    audit('Approved withdrawal', `${member(w!.memberId).name} · ${formatUsd(w!.amount)}`, 'PENDING', 'APPROVED');
  }
}

/** Mark as paid with the payout reference from the mobile-money provider. */
export async function payWithdrawal(id: string, payoutRef: string) {
  await delay();
  const w = db.withdrawals.find((x) => x.id === id);
  if (!w) throw new ApiError('NOT_FOUND', 'Withdrawal not found');
  if (w.status !== 'APPROVED') throw new ApiError('ALREADY_DECIDED', 'Only approved withdrawals can be marked paid.');
  if (!/^[A-Za-z0-9-]{4,30}$/.test(payoutRef.trim())) throw new ApiError('VALIDATION', 'Enter the payout reference (4–30 letters or numbers).');
  w.status = 'PAID';
  w.payoutRef = payoutRef.trim().toUpperCase();
  audit('Paid withdrawal', `${member(w.memberId).name} · ${formatUsd(w.amount - w.fee)} to ${w.method}`, 'APPROVED', `PAID · ${w.payoutRef}`);
}

/** Rejecting gives back the full amount, commission included (CLAUDE.md §4.7). */
export async function rejectWithdrawal(id: string, reason: string) {
  await delay();
  const w = db.withdrawals.find((x) => x.id === id);
  if (!w) throw new ApiError('NOT_FOUND', 'Withdrawal not found');
  if (w.status !== 'PENDING' && w.status !== 'APPROVED') throw new ApiError('ALREADY_DECIDED', 'This withdrawal was already finished.');
  if (reason.trim().length < 5) throw new ApiError('VALIDATION', 'Write a reason (at least 5 characters). The member will see it.');
  const before = w.status;
  w.status = 'REJECTED';
  w.reason = reason.trim();
  db.ledger.push({ id: db.nextId('l'), memberId: w.memberId, type: 'WITHDRAWAL_REVERSAL', amount: w.amount, at: new Date(), refId: w.id, note: 'Withdrawal rejected' });
  audit('Rejected withdrawal', `${member(w.memberId).name} · ${formatUsd(w.amount)}`, before, 'REJECTED', w.reason);
}

/** Reject several at once with one reason; each gets its full amount back. All or none. */
export async function rejectWithdrawals(ids: string[], reason: string) {
  const list = ids.map((id) => db.withdrawals.find((w) => w.id === id));
  if (list.some((w) => !w || (w.status !== 'PENDING' && w.status !== 'APPROVED'))) throw new ApiError('ALREADY_DECIDED', 'One of these was already finished. Refresh and try again.');
  if (reason.trim().length < 5) throw new ApiError('VALIDATION', 'Write a reason (at least 5 characters). The member will see it.');
  for (const w of list) await rejectWithdrawal(w!.id, reason);
}

// ---------------------------------------------------------------- Withdraw methods (§4.7)

export async function listWithdrawMethods(): Promise<WithdrawMethod[]> {
  await delay();
  return db.withdrawMethods.map((m) => ({ ...m }));
}

export async function saveWithdrawMethod(m: { id?: string; name: string; enabled: boolean }) {
  await delay();
  const name = m.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2) throw new ApiError('VALIDATION', 'Enter the name.');
  if (db.withdrawMethods.some((x) => x.id !== m.id && x.name.toLowerCase() === name.toLowerCase())) throw new ApiError('VALIDATION', 'A method with this name already exists.');
  const existing = db.withdrawMethods.find((x) => x.id === m.id);
  if (existing) {
    const before = `${existing.name} · ${existing.enabled ? 'on' : 'off'}`;
    db.members.forEach((x) => x.withdrawMethod === existing.name && (x.withdrawMethod = name));
    Object.assign(existing, { name, enabled: m.enabled });
    audit('Changed withdraw method', name, before, `${name} · ${m.enabled ? 'on' : 'off'}`);
  } else {
    db.withdrawMethods.push({ id: db.nextId('wm'), name, enabled: m.enabled });
    audit('Added withdraw method', name, null, `${name} · ${m.enabled ? 'on' : 'off'}`);
  }
}

export async function moveWithdrawMethod(id: string, dir: -1 | 1) {
  await delay();
  const list = db.withdrawMethods;
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  audit('Moved withdraw method', list[j].name, String(i + 1), String(j + 1));
}

// ---------------------------------------------------------------- Settings

export async function getSettings(): Promise<Settings> {
  await delay();
  return structuredClone(db.settings);
}

const describe = (v: unknown): string =>
  typeof v === 'bigint' ? formatUsd(v) : Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v ? JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? formatUsd(x) : x)) : String(v);

/** Save part of the settings. Each changed value gets its own audit-log line with before/after. */
export async function saveSettings(change: SettingsChange, label: string) {
  await delay();
  const s = db.settings;
  if (change.withdraw) {
    const w = change.withdraw;
    if (w.minimum <= 0n || w.dailyLimit < w.minimum) throw new ApiError('VALIDATION', 'The daily limit must be at least the minimum.');
    if (w.feePercent < 0 || w.feePercent > 50 || Math.round(w.feePercent * 100) !== w.feePercent * 100)
      throw new ApiError('VALIDATION', 'Commission must be between 0 and 50%, with at most 2 decimals.');
    if (!Number.isInteger(w.holdDays) || w.holdDays < 0 || w.holdDays > 90) throw new ApiError('VALIDATION', 'Hold must be 0–90 days.');
  }
  if (change.depositMinimum !== undefined && change.depositMinimum < 100n) throw new ApiError('VALIDATION', 'The minimum deposit must be at least $0.01.');
  if (change.housePurchaseCode !== undefined) {
    if (!/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(change.housePurchaseCode))
      throw new ApiError('VALIDATION', 'The RoomPay code has 6 letters and numbers, without 0, O, 1, I or L.');
    if (db.members.some((m) => m.inviteCode === change.housePurchaseCode))
      throw new ApiError('VALIDATION', 'A member already has this code. Pick another one.');
  }
  if (change.daily && (change.daily.days.length !== 7 || change.daily.days.some((x) => x < 0n))) throw new ApiError('VALIDATION', 'Set an amount (0 or more) for each of the 7 days.');
  if (change.leaderboard && change.leaderboard.periods.length === 0) throw new ApiError('VALIDATION', 'Show at least one period.');
  if (change.supportWhatsApp !== undefined && !/^\d{8,15}$/.test(change.supportWhatsApp))
    throw new ApiError('VALIDATION', 'WhatsApp number: digits only, with the country code (e.g. 252631234567).');
  const il = change.inviteLevels;
  if (il) {
    if (il.levels.length !== 3 || il.levels.some((l) => l.amount < 0n)) throw new ApiError('VALIDATION', 'Set an amount (0 or more) for each of the 3 levels.');
    if (il.reason.trim().length < 3) throw new ApiError('VALIDATION', 'Enter the reason for these changes.');
    const show = (ls: { on: boolean; amount: bigint }[]) => ls.map((l, i) => `L${i + 1} ${l.on ? formatUsd(l.amount) : 'off'}`).join(' · ');
    const before = show(s.inviteLevels);
    s.inviteLevels = il.levels.map((l, i) => ({ level: i + 1, on: l.on, amount: l.amount }));
    s.inviteReward = il.levels[0].amount;
    if (before !== show(s.inviteLevels)) audit('Changed setting', `${label} · invite levels`, before, show(s.inviteLevels), il.reason.trim());
  }
  const dc = change.daily;
  if (dc) {
    const was = dc.week === 'next' ? s.daily.nextDays : s.daily.days;
    if (was.some((x, i) => x !== dc.days[i])) audit('Changed setting', `${label} · ${dc.week === 'next' ? 'next week' : 'this week'}`, describe(was), describe(dc.days));
    const days = [...dc.days];
    // Like the server: this week's amounts carry on into next week unless next week was set on its own.
    const nextSeparate = s.daily.nextDays.some((x, i) => x !== s.daily.days[i]);
    if (dc.week === 'next') s.daily = { ...s.daily, nextDays: days };
    else s.daily = { ...s.daily, days, weeklyTotal: days.reduce((a, b) => a + b, 0n), nextDays: nextSeparate ? s.daily.nextDays : days };
    s.daily.enabled = dc.enabled;
    s.daily.missedRule = dc.missedRule;
  }
  for (const [k, v] of Object.entries(change) as [keyof Settings, unknown][]) {
    if (k === 'daily' || k === 'inviteLevels') continue;
    const before = describe(s[k]);
    const after = describe(v);
    if (before === after) continue;
    (s as Record<string, unknown>)[k] = structuredClone(v);
    audit('Changed setting', `${label} · ${k}`, before, after);
  }
}

// ---------------------------------------------------------------- Daily rewards & leaderboard

export async function getRewardStats() {
  await delay();
  const t0 = new Date().setHours(0, 0, 0, 0);
  const daily = db.ledger.filter((l) => l.type === 'DAILY_REWARD');
  const since = (ms: number) => daily.filter((l) => l.at.getTime() >= ms).reduce((s, l) => s + l.amount, 0n);
  return { today: since(t0), week: since(Date.now() - 7 * DAY), month: since(Date.now() - 30 * DAY) };
}

export async function getLeaderboard(period: LeaderPeriod): Promise<Leader[]> {
  await delay();
  const from = { today: new Date().setHours(0, 0, 0, 0), week: Date.now() - 7 * DAY, month: Date.now() - 30 * DAY, all: 0 }[period];
  const counts = new Map<string, number>();
  db.members.forEach((m) => {
    if (m.inviterId && m.joinedAt.getTime() >= from) counts.set(m.inviterId, (counts.get(m.inviterId) ?? 0) + 1);
  });
  return [...counts.entries()]
    .filter(([id]) => !(db.settings.leaderboard.hideFlagged && member(id).flagged))
    .sort((a, b) => b[1] - a[1])
    .slice(0, db.settings.leaderboard.size)
    .map(([id, invites], i) => ({ rank: i + 1, id, name: member(id).name, topTier: topTier(id), invites, earned: BigInt(invites) * db.settings.inviteReward }));
}

// ---------------------------------------------------------------- Notifications

export function audienceSize(a: Audience) {
  if (a.kind === 'all') return db.members.filter((m) => m.status === 'active').length;
  if (a.kind === 'tier') return new Set(db.owned.filter((o) => o.tier === a.tier).map((o) => o.memberId)).size;
  return 1;
}

export async function searchMembers(q: string) {
  await delay(80);
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return [];
  return db.members.filter((m) => m.name.toLowerCase().includes(needle) || m.email.includes(needle)).slice(0, 6).map((m) => ({ id: m.id, name: m.name, email: m.email }));
}

export async function sendNotification(input: { audience: Audience; title: string; body: string; channels: Channel[] }) {
  await delay();
  if (input.title.trim().length < 3) throw new ApiError('VALIDATION', 'Write a title.');
  if (input.body.trim().length < 5) throw new ApiError('VALIDATION', 'Write the message.');
  if (input.channels.length === 0) throw new ApiError('VALIDATION', 'Pick at least one channel.');
  const label = input.audience.kind === 'all' ? 'All members' : input.audience.kind === 'tier' ? TIER_NAMES[input.audience.tier] : input.audience.name;
  const n: SentNotification = {
    id: db.nextId('n'),
    title: input.title.trim(),
    body: input.body.trim(),
    audience: label,
    reach: audienceSize(input.audience),
    channels: input.channels,
    at: new Date().toISOString(),
  };
  db.sent.unshift(n);
  audit('Sent notification', label, null, n.title);
  return n;
}

export async function listSent(): Promise<SentNotification[]> {
  await delay();
  return [...db.sent];
}

// ---------------------------------------------------------------- Content (posters)

export async function listPosters(): Promise<Poster[]> {
  await delay();
  return [...db.posters].sort((a, b) => a.order - b.order);
}

/** In the real panel the image is uploaded to S3 storage (CLAUDE.md §2); here it stays in the browser. */
export async function addPoster(p: { title: string; imageUrl: string; link: string }) {
  await delay();
  if (p.title.trim().length < 3) throw new ApiError('VALIDATION', 'Write a short description (read aloud by screen readers).');
  if (!p.imageUrl) throw new ApiError('VALIDATION', 'Choose an image.');
  checkLink(p.link);
  const order = Math.max(0, ...db.posters.map((x) => x.order)) + 1;
  db.posters.push({ id: db.nextId('po'), title: p.title.trim(), imageUrl: p.imageUrl, link: p.link.trim(), active: true, order });
  audit('Added poster', p.title.trim(), null, 'shown');
}

function checkLink(link: string) {
  const l = link.trim();
  if (l && !l.startsWith('/') && !/^https:\/\/[^\s]+$/.test(l)) throw new ApiError('VALIDATION', 'The link must be an app path like /packages or a web address starting with https://');
}

export async function updatePoster(id: string, change: Partial<Pick<Poster, 'title' | 'link' | 'active'>>) {
  await delay();
  const p = db.posters.find((x) => x.id === id);
  if (!p) throw new ApiError('NOT_FOUND', 'Poster not found');
  if (change.link !== undefined) checkLink(change.link);
  const before = `${p.title} · ${p.link || 'no link'} · ${p.active ? 'shown' : 'hidden'}`;
  Object.assign(p, change);
  audit('Changed poster', p.title, before, `${p.title} · ${p.link || 'no link'} · ${p.active ? 'shown' : 'hidden'}`);
}

export async function movePoster(id: string, dir: -1 | 1) {
  await delay(80);
  const list = [...db.posters].sort((a, b) => a.order - b.order);
  const i = list.findIndex((p) => p.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i].order, list[j].order] = [list[j].order, list[i].order];
  audit('Reordered posters', list[i].title, String(i + 1), String(j + 1));
}

export async function deletePoster(id: string) {
  await delay();
  const p = db.posters.find((x) => x.id === id);
  if (!p) return;
  db.posters = db.posters.filter((x) => x.id !== id);
  audit('Deleted poster', p.title, 'shown', null);
}

// ---------------------------------------------------------------- Audit log

export async function listAudit(q: string): Promise<AuditEntry[]> {
  await delay();
  const needle = q.trim().toLowerCase();
  return db.audit.filter((a) => !needle || [a.action, a.target, a.admin, a.reason ?? ''].some((v) => v.toLowerCase().includes(needle)));
}

