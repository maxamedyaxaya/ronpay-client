import { floorToCents, percentOf, usd } from '@/lib/money';
import type {
  AuditEntry,
  LedgerType,
  MemberStatus,
  PaymentMethod,
  Poster,
  SentNotification,
  Settings,
  TierKey,
  WithdrawalStatus,
  DepositStatus,
} from '@/lib/types';

/**
 * Sample data for the pretend server. Everything money-related is built through the ledger,
 * exactly like the real database will be (CLAUDE.md §4.2): balances are never stored.
 * All names and numbers are made up. Resets when the page reloads.
 */

export type MemberRec = {
  id: string;
  name: string;
  initials: string;
  email: string;
  phone: string | null;
  withdrawMethod: string | null;
  inviteCode: string;
  inviterId: string | null;
  joinedAt: Date;
  status: MemberStatus;
  flagged: string | null;
  emailConfirmed: boolean;
  devices: string[];
  lastLogin: Date;
  sameDevice: number;
};

export type OwnedRec = { id: string; memberId: string; tier: TierKey; price: bigint; boughtAt: Date; buyers: string[]; slots: number; rewardPercent: number };
export type PurchaseRec = { id: string; ref: string; memberId: string; packageId: string; tier: TierKey; price: bigint; at: Date; linkPackageId: string | null };
export type LedgerRec = { id: string; memberId: string; type: LedgerType; amount: bigint; at: Date; refId: string | null; note: string };
export type DepositRec = {
  id: string;
  memberId: string;
  methodId: string;
  amount: bigint;
  ref: string;
  payer: string;
  payerAccount: string | null;
  status: DepositStatus;
  reason: string | null;
  at: Date;
  decidedAt: Date | null;
};
export type WithdrawalRec = {
  id: string;
  memberId: string;
  method: string;
  number: string;
  amount: bigint;
  fee: bigint;
  status: WithdrawalStatus;
  payoutRef: string | null;
  reason: string | null;
  at: Date;
};

const NAMES = [
  'Cabdi Rashiid', 'Hodan Jaamac', 'Yuusuf Aadan', 'Najma Faarax', 'Ahmed Cali', 'Bashiir Xuseen', 'Ifrah Nuur', 'Khadar Muuse',
  'Maxamed Yaxaye', 'Ubah Cilmi', 'Mustafe Siciid', 'Sahra Maxamuud', 'Farhan Cumar', 'Layla Xasan', 'Guuleed Xirsi', 'Deeqa Warsame',
  'Ayaan Ismaaciil', 'Khaalid Warsame', 'Yaasiin Cabdi', 'Farxiya Ismaaciil', 'Hamda Aadan', 'Saciid Faarax', 'Nimco Jaamac', 'Abdirahman Nuur',
  'Fartuun Cali', 'Liibaan Maxamed', 'Hibo Xuseen', 'Cumar Bile', 'Ruqiya Yuusuf', 'Mahad Cilmi', 'Shukri Axmed', 'Daahir Muuse',
  'Ilhaan Siciid', 'Zakariye Xasan', 'Hinda Cabdi', 'Sharmarke Aw', 'Kaltuun Barre', 'Jibriil Haybe', 'Sagal Warsame', 'Abshir Dool',
  'Muna Faysal', 'Ismaaciil Geedi', 'Nasra Cumar', 'Cabdiqani Rooble', 'Amaal Xirsi', 'Bilaal Jaamac',
];
const FIRST = ['Cabdi', 'Hodan', 'Yuusuf', 'Najma', 'Ahmed', 'Ifrah', 'Khadar', 'Ubah', 'Sahra', 'Farhan', 'Layla', 'Deeqa', 'Ayaan', 'Hamda', 'Nimco', 'Liibaan', 'Hibo', 'Cumar', 'Mahad', 'Shukri', 'Ilhaan', 'Sagal', 'Abshir', 'Muna', 'Nasra', 'Bilaal', 'Amaal', 'Jibriil', 'Kaltuun', 'Zakariye'];
const LAST = ['Cali', 'Jaamac', 'Aadan', 'Faarax', 'Nuur', 'Muuse', 'Cilmi', 'Xasan', 'Warsame', 'Xirsi', 'Siciid', 'Barre', 'Yuusuf', 'Rooble', 'Geedi', 'Dool', 'Haybe', 'Bile'];
/** How many members the sample has. */
const MEMBER_COUNT = 150;
const METHODS = ['Zaad', 'EVC Plus', 'eDahab', 'Sahal'];
const PREFIX: Record<string, string> = { Zaad: '063', 'EVC Plus': '061', eDahab: '065', Sahal: '090' };
const PRICES: Record<TierKey, number> = { bronze: 1, silver: 5, gold: 10, platinum: 25, diamond: 50, royal: 100 };
const DEVICES = ['Samsung A54', 'iPhone 12', 'Tecno Spark 10', 'Redmi Note 12', 'iPhone 13', 'Infinix Hot 30'];

/** Same numbers every time, so the sample looks the same on each reload. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function seed() {
  const rand = seeded(42);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const now = Date.now();
  const DAY = 86_400_000;
  const at = (daysAgo: number, jitterHours = 20) => new Date(now - daysAgo * DAY - Math.floor(rand() * jitterHours * 3_600_000));
  let n = 0;
  const nextId = (p: string) => `${p}${(++n).toString(36)}`;
  const code = () => Array.from({ length: 6 }, () => pick(CODE_CHARS.split(''))).join('');
  const initials = (name: string) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const settings: Settings = {
    inviteReward: 500n,
    // Levels 2 and 3 start off (owner's choice, Dec 2026).
    inviteLevels: [
      { level: 1, on: true, amount: 500n },
      { level: 2, on: false, amount: 0n },
      { level: 3, on: false, amount: 0n },
    ],
    depositMinimum: usd(1),
    // Placeholder until the owner picks one. Never the same as a member's code.
    housePurchaseCode: 'RPAY23',
    // Commission 5%: placeholder until the client confirms (CLAUDE.md §4.7).
    withdraw: { minimum: usd(10), dailyLimit: usd(200), holdDays: 7, feePercent: 5 },
    pages: { deposits: true, withdrawals: true },
    notes: {
      deposit: 'Deposits are confirmed in less than 30 minutes after our team checks your payment.',
      withdraw: 'Withdrawals are reviewed and sent within 24 hours. You’ll get a notification with the reference.',
    },
    daily: { enabled: true, weeklyTotal: 1001n, days: Array<bigint>(7).fill(143n), nextDays: Array<bigint>(7).fill(143n), thisWeekStart: '2026-11-30', missedRule: 'LOSE' },
    leaderboard: { enabled: true, periods: ['today', 'week', 'month', 'all'], size: 20, hideFlagged: true },
    supportWhatsApp: '252630000000',
    whatsappGroupUrl: 'https://chat.whatsapp.com/REPLACE-WITH-GROUP-LINK',
    social: {
      facebook: 'https://www.facebook.com/',
      tiktok: 'https://www.tiktok.com/',
      instagram: 'https://www.instagram.com/',
      youtube: 'https://www.youtube.com/',
      x: 'https://x.com/',
      telegram: 'https://t.me/',
    },
    sessionTimeoutMinutes: 30,
  };

  const tiers = (['bronze', 'silver', 'gold', 'platinum', 'diamond', 'royal'] as TierKey[]).map((tier) => ({
    tier,
    name: { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', diamond: 'Diamond', royal: 'Royal Diamond' }[tier],
    price: usd(PRICES[tier]),
    visible: true,
    rewardPercent: 90,
    slots: 5,
  }));

  const methods: PaymentMethod[] = [
    { id: 'pm-salaam', kind: 'bank', name: 'Salaam Bank', short: 'SB', accountName: 'RoomPay Ltd', number: '0000 0000 0000', branch: 'Hargeisa main branch', enabled: true },
    { id: 'pm-zaad', kind: 'mobile', name: 'Zaad', short: 'Z', accountName: 'RoomPay Ltd', number: '000 000', branch: '', enabled: true },
    { id: 'pm-evc', kind: 'mobile', name: 'EVC Plus', short: 'E', accountName: 'RoomPay Ltd', number: '000 001', branch: '', enabled: true },
    { id: 'pm-edahab', kind: 'mobile', name: 'eDahab', short: 'eD', accountName: 'RoomPay Ltd', number: '000 002', branch: '', enabled: true },
    { id: 'pm-sahal', kind: 'mobile', name: 'Sahal', short: 'S', accountName: 'RoomPay Ltd', number: '000 003', branch: '', enabled: true },
  ];

  // ---- Members: the first 6 started on their own; everyone else was invited by an earlier member.
  // The named sample people first, then made-up first + last name pairs.
  const names = [...NAMES];
  while (names.length < MEMBER_COUNT) {
    const n2 = `${pick(FIRST)} ${pick(LAST)}`;
    if (!names.includes(n2)) names.push(n2);
  }
  const members: MemberRec[] = names.map((name, i) => {
    const method = pick(METHODS);
    // Growth: more people joined recently than at the start (about a quarter in the last 2 weeks).
    const daysAgo = Math.round(95 * (1 - i / names.length) ** 1.6);
    const joined = at(daysAgo);
    return {
      id: nextId('m'),
      name,
      initials: initials(name),
      // Made-up addresses on a reserved test domain.
      email: `${name.split(' ')[0].toLowerCase()}${i}@roompay.example`,
      phone: rand() < 0.9 ? `${PREFIX[method]} ${100 + Math.floor(rand() * 899)} ${1000 + Math.floor(rand() * 8999)}` : null,
      withdrawMethod: method,
      inviteCode: code(),
      inviterId: null,
      joinedAt: joined,
      status: 'active',
      flagged: null,
      emailConfirmed: rand() < 0.85,
      devices: [pick(DEVICES)],
      lastLogin: at(rand() * 3),
      sameDevice: 0,
    };
  });
  members.forEach((m, i) => {
    if (i < 6) return;
    // Earlier members invite more: favour the first few so the tree has some big teams.
    const r = rand();
    const j = r < 0.45 ? Math.floor(rand() * 6) : Math.floor(rand() * i);
    m.inviterId = members[j].id;
  });

  // A suspicious burst: 4 accounts from Najma's code within minutes, 3 on one device.
  const najma = members[3];
  const burstAt = new Date(now - 4 * DAY);
  for (let k = 0; k < 4; k++) {
    members.push({
      id: nextId('m'),
      name: `Account 4882${k + 1}`,
      initials: '#',
      email: `acct4882${k + 1}@roompay.example`,
      phone: null,
      withdrawMethod: null,
      inviteCode: code(),
      inviterId: najma.id,
      joinedAt: new Date(burstAt.getTime() + k * 90_000),
      status: 'active',
      flagged: '11 sign-ups from this code in 6 minutes, and 3 of them share one device. Rewards are on hold until reviewed.',
      emailConfirmed: false,
      devices: ['Tecno Spark 10'],
      lastLogin: burstAt,
      sameDevice: 3,
    });
  }
  najma.flagged = '11 sign-ups from this code in 6 minutes, and 3 of them share one device. Rewards are on hold until reviewed.';
  najma.sameDevice = 3;
  members[14].status = 'suspended'; // Guuleed: tried to use his own code.
  members[14].flagged = 'Tried to use his own invite code on a second account.';
  members[30].status = 'suspended';

  // ---- Money, built through the ledger.
  const ledger: LedgerRec[] = [];
  const owned: OwnedRec[] = [];
  const purchases: PurchaseRec[] = [];
  const deposits: DepositRec[] = [];
  const withdrawals: WithdrawalRec[] = [];
  const add = (memberId: string, type: LedgerType, amount: bigint, when: Date, refId: string | null, note: string) =>
    ledger.push({ id: nextId('l'), memberId, type, amount, at: when, refId, note });
  const methodFor = (m: MemberRec) => methods.find((p) => p.name === m.withdrawMethod) ?? methods[1];
  let depRef = 70000;
  let purRef = 1;

  const tierWeights: TierKey[] = ['bronze', 'bronze', 'silver', 'silver', 'silver', 'gold', 'gold', 'gold', 'platinum', 'diamond', 'royal'];
  const byId = new Map(members.map((m) => [m.id, m]));
  // Members in join order, so an inviter always buys before the people they invited.
  const ordered = [...members].sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime());

  for (const m of ordered) {
    const isBurst = m.name.startsWith('Account');
    const buys = isBurst ? (rand() < 0.3 ? 1 : 0) : rand() < 0.12 ? 0 : 1 + Math.floor(rand() * 2.4);
    if (buys === 0) continue;
    const plan: TierKey[] = Array.from({ length: buys }, () => (isBurst ? 'bronze' : pick(tierWeights)));
    const total = plan.reduce((s, t) => s + usd(PRICES[t]), 0n);
    const extra = usd(Math.floor(rand() * 4)) * (rand() < 0.5 ? 1n : 5n);
    const method = rand() < 0.2 ? methods[0] : methodFor(m);
    const depAt = new Date(m.joinedAt.getTime() + 3_600_000);
    const dep: DepositRec = {
      id: nextId('d'),
      memberId: m.id,
      methodId: method.id,
      amount: total + extra,
      ref: `${method.short.toUpperCase().slice(0, 3)}${depRef++}`,
      payer: method.kind === 'bank' ? m.name : (m.phone ?? '063 000 0000'),
      payerAccount: method.kind === 'bank' ? `•••• ${1000 + Math.floor(rand() * 8999)}` : null,
      status: 'APPROVED',
      reason: null,
      at: depAt,
      decidedAt: new Date(depAt.getTime() + 15 * 60_000),
    };
    deposits.push(dep);
    add(m.id, 'DEPOSIT', dep.amount, dep.decidedAt!, dep.id, `${method.name} · ${dep.ref}`);

    plan.forEach((tier, k) => {
      // The first package soon after the deposit; later ones spread over the following weeks.
      const when = new Date(depAt.getTime() + (k + 1) * 2 * 3_600_000 + Math.floor(rand() * DAY * (k === 0 ? 2 : 20)));
      if (when.getTime() > now) return;
      const price = usd(PRICES[tier]);
      const pkg: OwnedRec = { id: nextId('p'), memberId: m.id, tier, price, boughtAt: when, buyers: [], slots: 5, rewardPercent: 90 };
      // First package bought through the inviter's package link of the same tier, if it has a free slot.
      const inviter = m.inviterId ? byId.get(m.inviterId) : undefined;
      const link =
        inviter && k === 0
          ? owned.find((o) => o.memberId === inviter.id && o.tier === tier && o.buyers.length < o.slots && o.boughtAt < when)
          : undefined;
      const purchase: PurchaseRec = { id: nextId('u'), ref: `PUR-${String(purRef++).padStart(4, '0')}`, memberId: m.id, packageId: pkg.id, tier, price, at: when, linkPackageId: link?.id ?? null };
      purchases.push(purchase);
      owned.push(pkg);
      add(m.id, 'PACKAGE_PURCHASE', -price, when, purchase.id, `${tier} package`);
      if (link) {
        link.buyers.push(m.id);
        add(link.memberId, 'PACKAGE_LINK_REWARD', percentOf(price, link.rewardPercent), when, purchase.id, `${m.name} bought through your link`);
      } else if (inviter && k === 0 && !inviter.flagged) {
        add(inviter.id, 'REFERRAL_REWARD', settings.inviteReward, when, purchase.id, `${m.name} bought a first package`);
      }
    });
  }

  // Daily rewards: members with a package claim most days of the last 3 weeks.
  const dailyAmount = settings.daily.days[0];
  for (const m of members) {
    const first = owned.filter((o) => o.memberId === m.id).sort((a, b) => a.boughtAt.getTime() - b.boughtAt.getTime())[0];
    if (!first) continue;
    for (let d = 20; d >= 0; d--) {
      const when = at(d, 10);
      if (when < first.boughtAt || rand() < 0.35) continue;
      add(m.id, 'DAILY_REWARD', dailyAmount, when, null, 'Daily reward');
    }
  }

  const balanceOf = (id: string) => ledger.filter((l) => l.memberId === id).reduce((s, l) => s + l.amount, 0n);

  // Withdrawals: some paid long ago, plus a few waiting today.
  const withdrawStatuses: { status: WithdrawalStatus; daysAgo: number }[] = [
    { status: 'PAID', daysAgo: 30 }, { status: 'PAID', daysAgo: 22 }, { status: 'PAID', daysAgo: 15 }, { status: 'PAID', daysAgo: 9 },
    { status: 'PAID', daysAgo: 4 }, { status: 'PAID', daysAgo: 0.3 }, { status: 'REJECTED', daysAgo: 2 }, { status: 'APPROVED', daysAgo: 0.6 },
    { status: 'PENDING', daysAgo: 0.08 }, { status: 'PENDING', daysAgo: 0.12 }, { status: 'PENDING', daysAgo: 0.2 }, { status: 'PENDING', daysAgo: 0.25 },
  ];
  const rich = [...members].filter((m) => m.status === 'active' && !m.flagged && m.phone).sort((a, b) => Number(balanceOf(b.id) - balanceOf(a.id)));
  let next = 0;
  withdrawStatuses.forEach((w) => {
    // The next member who can afford at least the minimum.
    let m = rich[next++ % rich.length];
    for (let tries = 0; balanceOf(m.id) < settings.withdraw.minimum && tries < rich.length; tries++) m = rich[next++ % rich.length];
    const bal = balanceOf(m.id);
    if (bal < settings.withdraw.minimum) return;
    const cap = bal < settings.withdraw.dailyLimit ? bal : settings.withdraw.dailyLimit;
    let amount = floorToCents(settings.withdraw.minimum + ((cap - settings.withdraw.minimum) * BigInt(Math.floor(rand() * 70))) / 100n);
    if (amount > cap) amount = floorToCents(cap);
    const fee = floorToCents(percentOf(amount, settings.withdraw.feePercent));
    const when = new Date(now - w.daysAgo * DAY);
    const rec: WithdrawalRec = {
      id: nextId('w'),
      memberId: m.id,
      method: m.withdrawMethod ?? 'Zaad',
      number: m.phone ?? '',
      amount,
      fee,
      status: w.status,
      payoutRef: w.status === 'PAID' ? `TX${100000 + Math.floor(rand() * 899999)}` : null,
      reason: w.status === 'REJECTED' ? 'The number does not match the account name.' : null,
      at: when,
    };
    withdrawals.push(rec);
    add(m.id, 'WITHDRAWAL', -amount, when, rec.id, `${rec.method} · ${rec.number}`);
    if (w.status === 'REJECTED') add(m.id, 'WITHDRAWAL_REVERSAL', amount, new Date(when.getTime() + 3_600_000), rec.id, 'Withdrawal rejected');
  });

  // Deposits waiting for the admin, plus one rejected today.
  const waiting = [
    { m: members[11], method: methods[0], amount: usd(25), minutes: 6, payer: members[11].name },
    { m: members[12], method: methods[1], amount: usd(10), minutes: 14, payer: members[12].phone ?? '063 552 0199' },
    { m: members[6], method: methods[2], amount: usd(50), minutes: 41, payer: members[6].phone ?? '061 330 8812' },
    { m: members[7], method: methods[0], amount: usd(100), minutes: 65, payer: members[7].name },
  ];
  for (const w of waiting) {
    deposits.push({
      id: nextId('d'),
      memberId: w.m.id,
      methodId: w.method.id,
      amount: w.amount,
      ref: `${w.method.short.toUpperCase().slice(0, 3)}${depRef++}`,
      payer: w.payer,
      payerAccount: w.method.kind === 'bank' ? `•••• ${1000 + Math.floor(rand() * 8999)}` : null,
      status: 'PENDING',
      reason: null,
      at: new Date(now - w.minutes * 60_000),
      decidedAt: null,
    });
  }
  deposits.push({
    id: nextId('d'),
    memberId: members[9].id,
    methodId: methods[3].id,
    amount: usd(5),
    ref: `ED${depRef++}`,
    payer: members[9].phone ?? '065 118 2290',
    payerAccount: null,
    status: 'REJECTED',
    reason: 'Reference not found in eDahab statement.',
    at: new Date(now - 3 * 3_600_000),
    decidedAt: new Date(now - 2.5 * 3_600_000),
  });

  const posters: Poster[] = [
    { id: 'po1', order: 1, active: true, title: 'Invite friends, earn together. Share your code and get rewarded when they join.', imageUrl: '/posters/poster-invite.jpg', link: '/team' },
    { id: 'po2', order: 2, active: true, title: 'A reward every single day. Own a package and claim your reward daily.', imageUrl: '/posters/poster-daily.jpg', link: '' },
    { id: 'po3', order: 3, active: true, title: 'Royal Diamond: the top package for top earners.', imageUrl: '/posters/poster-royal.jpg', link: '/packages' },
  ];

  const sent: SentNotification[] = [
    { id: 'n1', title: 'Weekend bonus: claim your daily reward', body: 'Don’t miss today’s reward. Open RoomPay and claim it now.', audience: 'All members', reach: members.length, channels: ['push', 'inApp'], at: new Date(now - 1 * DAY).toISOString() },
    { id: 'n2', title: 'Diamond members: thank you', body: 'Your package link has 5 slots. Share it to earn 90% of every sale.', audience: 'Diamond', reach: 6, channels: ['push', 'inApp'], at: new Date(now - 4 * DAY).toISOString() },
    { id: 'n3', title: 'App update available', body: 'A new version of RoomPay is ready. Update for the newest features.', audience: 'All members', reach: members.length, channels: ['push'], at: new Date(now - 9 * DAY).toISOString() },
  ];

  const audit: AuditEntry[] = [
    { id: nextId('a'), admin: 'Owner', action: 'Approved deposit', target: deposits[0].ref, before: 'PENDING', after: 'APPROVED', reason: null, at: new Date(now - 2 * DAY).toISOString() },
    { id: nextId('a'), admin: 'Owner', action: 'Changed setting', target: 'Withdrawal commission', before: '0%', after: '5%', reason: 'Client request', at: new Date(now - 5 * DAY).toISOString() },
  ];

  // Where members can be paid (§4.7); the admin manages this list.
  const withdrawMethods = methods.filter((m) => m.kind === 'mobile').map((m, i) => ({ id: `wm-${i}`, name: m.name, enabled: true }));

  return { settings, tiers, methods, withdrawMethods, members, owned, purchases, ledger, deposits, withdrawals, posters, sent, audit, nextId };
}

export type Db = ReturnType<typeof seed>;

/** One shared copy for this browser tab. */
export const db: Db = seed();
