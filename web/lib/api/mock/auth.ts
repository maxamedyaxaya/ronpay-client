import { INVITE_CODE_CHARS, INVITE_CODE_LENGTH, INVITE_CODE_PATTERN, cleanInviteCode } from '@/lib/invite';

import { percentOf } from '@/lib/money';
import type { TierKey } from '@/lib/theme';

import { ApiError } from '../errors';
import type { CodeOwner, Inviter, PackageLinkInfo, Session, SignUpRequest } from '../types';
import { seed, session, type Db, type PackageRow } from './db';

/**
 * Pretend accounts server (CLAUDE.md §4.1): email + password only, one account per email.
 * Everything lives in memory and is gone after an app reload (the demo accounts come back).
 * The real API hashes passwords with argon2 and emails the codes; here the code is only
 * printed in the Expo log (development only) so the flow can be tried.
 */

const CODE_MINUTES = 15;
const MAX_TRIES = 5;
const RESEND_SECONDS = 60;

type Code = { code: string; expires: number; tries: number; sentAt: number };

type Account = {
  id: string;
  email: string;
  /** Mock only. The real server stores an argon2 hash and never the password itself. */
  password: string;
  inviteCode: string;
  /** Set once at sign-up from the invite link; never changed (CLAUDE.md §4.1). */
  inviterId?: string;
  data: Db;
  sessions: Set<string>;
  emailCode?: Code;
  resetCode?: Code;
};

const accounts: Account[] = [];
let nextAccount = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const delay = () => sleep(300 + Math.floor(Math.random() * 300));
const normalEmail = (email: string) => email.trim().toLowerCase();
const randomToken = () => `${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
const sixDigits = () => String(Math.floor(100000 + Math.random() * 900000));

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** A new random code that no other member has. */
function newInviteCode() {
  let code: string;
  do {
    code = Array.from({ length: INVITE_CODE_LENGTH }, () => INVITE_CODE_CHARS[Math.floor(Math.random() * INVITE_CODE_CHARS.length)]).join('');
  } while (accounts.some((a) => a.inviteCode === code || a.data.settings.housePurchaseCode === code));
  return code;
}

const byInviteCode = (typed: string) => {
  const code = cleanInviteCode(typed);
  return INVITE_CODE_PATTERN.test(code) ? accounts.find((a) => a.inviteCode === code) : undefined;
};

function addAccount(email: string, password: string, data: Db, inviteCode: string, inviterId?: string): Account {
  const account: Account = { id: `u${++nextAccount}`, email: normalEmail(email), password, inviteCode, inviterId, data, sessions: new Set() };
  accounts.push(account);
  return account;
}

// Made-up demo accounts on a reserved test domain — not real people.
addAccount('maxamed@roonpay.example', 'Demo1234', seed(), 'MXK7Q2');
addAccount('ahmed@roonpay.example', 'Demo1234', seed({ name: 'Ahmed Cali', initials: 'AC', email: 'ahmed@roonpay.example' }), 'AHM4RC');
Object.assign(accounts[1].data.profile, { emailConfirmed: true, pin: '1234', withdrawMethod: 'EVC Plus', withdrawNumber: '061 555 0142' });

function newSession(account: Account): Session {
  const token = randomToken();
  account.sessions.add(token);
  return { token };
}

const byToken = (token: string) => accounts.find((a) => a.sessions.has(token));
let activeToken: string | null = null;

/** Called by the app whenever its saved session changes; picks whose data the server functions see. */
export function setActiveSession(token: string | null) {
  activeToken = token;
  session.current = token ? (byToken(token)?.data ?? null) : null;
}

function current(): Account {
  const account = activeToken ? byToken(activeToken) : undefined;
  if (!account) throw new ApiError('UNAUTHENTICATED', 'Please log in again');
  return account;
}

/** Development only: stands in for the email the real server sends. Never runs in a release build. */
function pretendEmail(to: string, what: string, code: string) {
  if ((process.env.NODE_ENV !== "production")) console.log(`[pretend email] to ${to}: your RoomPay ${what} code is ${code}`);
}

function issueCode(email: string, what: string): Code {
  const code: Code = { code: sixDigits(), expires: Date.now() + CODE_MINUTES * 60_000, tries: 0, sentAt: Date.now() };
  pretendEmail(email, what, code.code);
  return code;
}

/** Checks a code; wrong tries count, and after 5 the code is cancelled. */
function checkCode(code: Code | undefined, typed: string) {
  if (!code) throw new ApiError('INVALID_CODE', 'Ask for a new code');
  if (Date.now() > code.expires) throw new ApiError('CODE_EXPIRED', 'This code has expired');
  if (code.tries >= MAX_TRIES) throw new ApiError('TOO_MANY_TRIES', 'Too many wrong tries');
  if (typed !== code.code) {
    code.tries += 1;
    if (code.tries >= MAX_TRIES) throw new ApiError('TOO_MANY_TRIES', 'Too many wrong tries');
    throw new ApiError('INVALID_CODE', 'Wrong code', { left: MAX_TRIES - code.tries });
  }
}

// ---------- Auth endpoints ----------

export async function getInviter(code: string): Promise<Inviter> {
  await delay();
  const a = byInviteCode(code);
  if (!a) throw new ApiError('INVITE_NOT_FOUND', 'No member has this invite code');
  return { name: a.data.profile.name, initials: a.data.profile.initials };
}

export async function signUp(req: SignUpRequest): Promise<Session> {
  await delay();
  const email = normalEmail(req.email);
  if (accounts.some((a) => a.email === email)) throw new ApiError('EMAIL_TAKEN', 'This email is already registered');
  const name = req.name.trim().replace(/\s+/g, ' ');
  // Signing up through a package link makes its owner the inviter (CLAUDE.md §4.5.2).
  const viaLink = req.packageLink ? byPackageLink(req.packageLink)?.owner : undefined;
  // A code that doesn't exist is refused, so nobody signs up thinking they were invited.
  const inviter = viaLink ?? (req.inviteCode ? byInviteCode(req.inviteCode) : undefined);
  if (!viaLink && req.inviteCode && !inviter) throw new ApiError('INVITE_NOT_FOUND', 'No member has this invite code');
  const data = seed({ name, initials: initialsOf(name), email });
  const account = addAccount(email, req.password, data, newInviteCode(), inviter?.id);
  // The inviter sees the new member in their team right away; the $0.05 comes with the first package.
  inviter?.data.team.unshift({ id: account.id, name, initials: initialsOf(name), joinedAt: new Date(), reward: 0n });
  account.emailCode = issueCode(email, 'email confirmation');
  return newSession(account);
}

export async function logIn(email: string, password: string): Promise<Session> {
  await delay();
  const account = accounts.find((a) => a.email === normalEmail(email));
  // Same answer for an unknown email and a wrong password, so nobody can test which emails exist.
  if (!account || account.password !== password) throw new ApiError('INVALID_CREDENTIALS', 'Email or password is incorrect');
  return newSession(account);
}

/** Is this saved session still valid? (After an app reload the pretend server forgets new accounts.) */
export async function checkSession(token: string): Promise<boolean> {
  await sleep(150);
  return Boolean(byToken(token));
}

export async function logOut(token: string): Promise<void> {
  await sleep(150);
  byToken(token)?.sessions.delete(token);
}

export async function logOutAll(): Promise<void> {
  await delay();
  current().sessions.clear();
}

/** Always "succeeds", so the screen can't reveal whether an email is registered. */
export async function requestPasswordReset(email: string): Promise<void> {
  await delay();
  const account = accounts.find((a) => a.email === normalEmail(email));
  if (!account) return;
  if (account.resetCode && Date.now() - account.resetCode.sentAt < RESEND_SECONDS * 1000) return;
  account.resetCode = issueCode(account.email, 'password reset');
}

export async function resetPassword(email: string, code: string, password: string): Promise<void> {
  await delay();
  const account = accounts.find((a) => a.email === normalEmail(email));
  if (!account) throw new ApiError('INVALID_CODE', 'Wrong code');
  checkCode(account.resetCode, code);
  account.password = password;
  account.resetCode = undefined;
  // After a reset the member is logged out on all devices (CLAUDE.md §4.1).
  account.sessions.clear();
}

export async function sendEmailCode(): Promise<void> {
  await delay();
  const account = current();
  if (account.data.profile.emailConfirmed) return;
  const last = account.emailCode;
  if (last && Date.now() - last.sentAt < RESEND_SECONDS * 1000) {
    throw new ApiError('RATE_LIMITED', 'Wait before asking for a new code', {
      seconds: Math.ceil(RESEND_SECONDS - (Date.now() - last.sentAt) / 1000),
    });
  }
  account.emailCode = issueCode(account.email, 'email confirmation');
}

export async function confirmEmail(code: string): Promise<void> {
  await delay();
  const account = current();
  if (account.data.profile.emailConfirmed) return;
  checkCode(account.emailCode, code);
  account.data.profile.emailConfirmed = true;
  account.emailCode = undefined;
}

/** Forgot PIN: the account password proves it is the member. Also clears a PIN lock. */
export async function resetPin(password: string, newPin: string): Promise<void> {
  await delay();
  const account = current();
  if (account.password !== password) throw new ApiError('INVALID_CREDENTIALS', 'Wrong password');
  if (!/^\d{4}$/.test(newPin)) throw new ApiError('INVALID_INPUT', 'The PIN has 4 digits');
  const p = account.data.profile;
  Object.assign(p, { pin: newPin, pinTries: 0, pinLockedUntil: null });
  account.data.notifications.unshift({ id: account.data.nextId('n'), kind: 'pinChanged', values: {}, at: new Date(), unread: true });
}

/**
 * Development only: the last code the pretend server "emailed", so it can be shown on screen while
 * testing. Always null in a release build. The real API has no such endpoint.
 */
export async function devGetCode(purpose: 'confirm' | 'reset', email?: string): Promise<string | null> {
  if (!(process.env.NODE_ENV !== "production")) return null;
  await sleep(100);
  const account = purpose === 'confirm' ? current() : accounts.find((x) => x.email === normalEmail(email ?? ''));
  const code = purpose === 'confirm' ? account?.emailCode : account?.resetCode;
  if (!code || Date.now() > code.expires) return null;
  return code.code;
}

export async function getMyInviteCode(): Promise<string> {
  await sleep(100);
  return current().inviteCode;
}

/**
 * Invite reward (CLAUDE.md §4.5.1): paid to the inviter once, when the invited member buys
 * their first package. Called by the purchase in the same step as the purchase itself.
 */
export function payInviteRewardOnFirstPurchase(buyer: Db, tier: TierKey, linkOwnerId?: string) {
  const account = accounts.find((a) => a.data === buyer);
  if (!account?.inviterId || buyer.packages.length !== 1) return;
  const inviter = accounts.find((a) => a.id === account.inviterId);
  if (!inviter) return;
  const row = inviter.data.team.find((m) => m.id === account.id);
  // First package bought through the inviter's own package link (or code): the inviter gets
  // only the package-link reward, not the $0.05 as well (CLAUDE.md §4.5.2).
  if (linkOwnerId === inviter.id) {
    if (row) row.tier = tier;
    return;
  }
  const reward = inviter.data.settings.inviteReward;
  if (row) {
    row.tier = tier;
    row.reward = reward;
  }
  const firstName = buyer.profile.name.split(' ')[0];
  inviter.data.ledger.push({ id: inviter.data.nextId('l'), type: 'REFERRAL_REWARD', amount: reward, at: new Date(), name: firstName });
  inviter.data.notifications.unshift({
    id: inviter.data.nextId('n'),
    kind: 'inviteReward',
    values: { name: firstName },
    amount: reward,
    at: new Date(),
    unread: true,
  });
}

// ---------- Member code at checkout (works like a package link, CLAUDE.md §4.5.2) ----------

type CodeLink = { owner: Account; pkg: PackageRow; slotsLeft: number } | { house: true };

/**
 * Finds the package link a code at checkout points to: the code owner's OLDEST package of the
 * same tier that still has free slots, or the admin's house code (no reward, no slot).
 * A code is required for every purchase. Throws when the code can't be used, so nothing is written.
 */
export function findCodeLink(buyer: Db, typed: string, tier: TierKey): CodeLink {
  if (!cleanInviteCode(typed)) throw new ApiError('CODE_REQUIRED', 'Enter a member code');
  if (cleanInviteCode(typed) === buyer.settings.housePurchaseCode) return { house: true };
  const owner = byInviteCode(typed);
  if (!owner) throw new ApiError('INVITE_NOT_FOUND', 'No member has this code');
  // A member can never use their own link or code (same account; the real API also checks the device).
  if (owner.data === buyer) throw new ApiError('SELF_INVITE', 'This is your own code');
  const slots = owner.data.settings.packageLinkSlots;
  const pkg = [...owner.data.packages]
    .sort((a, b) => a.boughtAt.getTime() - b.boughtAt.getTime())
    .find((p) => p.tier === tier && p.buyers.length < slots);
  if (!pkg) {
    throw new ApiError('NO_FREE_SLOTS', 'This member has no package of this tier with free slots', {
      name: owner.data.profile.name.split(' ')[0],
    });
  }
  return { owner, pkg, slotsLeft: slots - pkg.buyers.length };
}

/** The package with this link code, and its owner (package links: CLAUDE.md §4.5.2). */
function byPackageLink(typed: string): { owner: Account; pkg: PackageRow } | undefined {
  const code = typed.trim().toUpperCase();
  for (const owner of accounts) {
    const pkg = owner.data.packages.find((p) => p.code === code);
    if (pkg) return { owner, pkg };
  }
  return undefined;
}

/** A package link opened from outside: whose it is and how many slots are left. No login needed. */
export async function getPackageLink(code: string): Promise<PackageLinkInfo> {
  await delay();
  const found = byPackageLink(code);
  if (!found) throw new ApiError('NOT_FOUND', 'This package link does not exist');
  const { owner, pkg } = found;
  const s = owner.data.settings;
  return {
    code: pkg.code,
    tier: pkg.tier,
    price: owner.data.catalog.find((c) => c.tier === pkg.tier)?.price ?? pkg.price,
    owner: { name: owner.data.profile.name, initials: owner.data.profile.initials },
    ownerInviteCode: owner.inviteCode,
    slotsLeft: Math.max(0, s.packageLinkSlots - pkg.buyers.length),
    slots: s.packageLinkSlots,
    rewardPercent: s.packageLinkRewardPercent,
  };
}

/**
 * Buying through a specific package link (it counts as the required code at checkout). Same
 * checks as a member code: not the buyer's own, the same tier, and a free slot left.
 */
export function findPackageLink(buyer: Db, linkCode: string, tier: TierKey): CodeLink {
  const found = byPackageLink(linkCode);
  if (!found) throw new ApiError('NOT_FOUND', 'This package link does not exist');
  const { owner, pkg } = found;
  if (owner.data === buyer) throw new ApiError('SELF_INVITE', 'This is your own package link');
  if (pkg.tier !== tier) throw new ApiError('INVALID_INPUT', 'This link is for another package');
  const slots = owner.data.settings.packageLinkSlots;
  if (pkg.buyers.length >= slots) {
    throw new ApiError('NO_FREE_SLOTS', 'This package link has no free slots', { name: owner.data.profile.name.split(' ')[0] });
  }
  return { owner, pkg, slotsLeft: slots - pkg.buyers.length };
}

/** Shows who a code belongs to on Checkout, before paying. */
export async function getCodeOwner(code: string, tier: TierKey): Promise<CodeOwner> {
  await delay();
  const buyer = current().data;
  const link = findCodeLink(buyer, code, tier);
  if ('house' in link) return { name: 'RoomPay', initials: 'RP', slotsLeft: 0, house: true };
  return { name: link.owner.data.profile.name, initials: link.owner.data.profile.initials, slotsLeft: link.slotsLeft };
}

/**
 * Pays the code owner the package-link reward and uses one slot. Called by the purchase in the
 * same step, after findCodeLink() checked everything (the real API locks the package-link row,
 * so two buyers can never take the same last slot). Returns the owner's account id.
 */
export function payCodeLinkReward(buyer: Db, link: CodeLink, tier: TierKey, price: bigint): string | undefined {
  if ('house' in link) return undefined;
  const { owner, pkg } = link;
  const o = owner.data;
  const reward = percentOf(price, o.settings.packageLinkRewardPercent);
  const now = new Date();
  const name = buyer.profile.name;
  pkg.buyers.push({ name, initials: buyer.profile.initials, at: now });
  o.ledger.push({ id: o.nextId('l'), type: 'PACKAGE_LINK_REWARD', amount: reward, at: now, name, tier, refId: pkg.id });
  o.notifications.unshift({ id: o.nextId('n'), kind: 'linkSale', values: { name: name.split(' ')[0] }, amount: reward, tier, at: now, unread: true });
  const left = o.settings.packageLinkSlots - pkg.buyers.length;
  if (left > 0 && left <= 2) {
    o.notifications.unshift({ id: o.nextId('n'), kind: 'slotsLow', values: { count: left }, tier, at: now, unread: true });
  }
  return owner.id;
}
