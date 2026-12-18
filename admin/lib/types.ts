/**
 * What the admin panel receives from the API. The pretend server (lib/mock) returns exactly
 * these shapes, so switching to the real API later doesn't change any page.
 * Money is always bigint in $0.0001 units (CLAUDE.md §5). Times are ISO strings.
 */

export type TierKey = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'royal';
export const TIERS: TierKey[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'royal'];

export type MemberStatus = 'active' | 'suspended';
export type SocialNetwork = 'facebook' | 'tiktok' | 'instagram' | 'youtube' | 'x' | 'telegram';
export type LeaderPeriod = 'today' | 'week' | 'month' | 'all';
export type MissedDayRule = 'LOSE' | 'CLAIM_UNTIL_WEEK_END';

export type LedgerType =
  | 'DEPOSIT'
  | 'PACKAGE_PURCHASE'
  | 'REFERRAL_REWARD'
  | 'PACKAGE_LINK_REWARD'
  | 'DAILY_REWARD'
  | 'WITHDRAWAL'
  | 'WITHDRAWAL_REVERSAL'
  | 'ADMIN_ADJUSTMENT'
  | 'REFUND';

export type AdminSession = { name: string; email: string; initials: string; role: 'Owner' };

export type MemberRow = {
  id: string;
  name: string;
  initials: string;
  email: string;
  phone: string | null;
  inviteCode: string;
  /** Highest tier the member owns, or null. */
  topTier: TierKey | null;
  /** Slots used / total on the member's packages. */
  slotsUsed: number;
  slotsTotal: number;
  balance: bigint;
  joinedAt: string;
  status: MemberStatus;
  flagged: string | null;
};

export type MemberList = {
  rows: MemberRow[];
  total: number;
  counts: { all: number; active: number; withPackage: number; flagged: number; suspended: number; noPackage: number };
};

export type MemberFilter = 'all' | 'active' | 'flagged' | 'suspended' | 'noPackage';

export type LedgerEntry = { id: string; type: LedgerType; amount: bigint; at: string; label: string; note: string };

export type MemberDetail = MemberRow & {
  emailConfirmed: boolean;
  inviter: { id: string; name: string } | null;
  totalEarned: bigint;
  withdrawn: bigint;
  locked: bigint;
  withdrawMethod: string | null;
  /** code: the package link's own code. boughtWith: whose code was used at checkout (null = the RoomPay code). */
  packages: { id: string; tier: TierKey; price: bigint; boughtAt: string; used: number; total: number; code: string; boughtWith: { name: string; code: string } | null }[];
  team: { id: string; name: string; tier: TierKey | null; joinedAt: string; reward: bigint }[];
  ledger: LedgerEntry[];
  security: { devices: string[]; lastLogin: string; sameDeviceAccounts: number; holdEnds: string };
};

export type TreeNode = {
  id: string;
  name: string;
  initials: string;
  code: string;
  topTier: TierKey | null;
  paid: number;
  slots: number;
  joinedAt: string;
  flagged: string | null;
  status: MemberStatus;
  children: TreeNode[];
};

export type FraudAlert = { id: string; kind: 'burst' | 'device' | 'self'; title: string; detail: string };

export type PackageTier = { tier: TierKey; name: string; price: bigint; visible: boolean; /** Link reward % and slots for NEW purchases of this tier (§4.5.2). */ rewardPercent: number; slots: number; owners: number };
export type PackageChange = { name: string; priceText: string; visible: boolean; rewardPercent: number; slots: number };
/** A way members can be paid (§4.7), managed by the admin. */
export type WithdrawMethod = { id: string; name: string; enabled: boolean };

export type PurchaseRow = {
  id: string;
  ref: string;
  member: { id: string; name: string };
  tier: TierKey;
  price: bigint;
  at: string;
  /** Who earned from it: package-link owner (via link or member code), or null. */
  linkOwner: { id: string; name: string; reward: bigint } | null;
};

export type RewardRow = {
  id: string;
  kind: 'REFERRAL_REWARD' | 'PACKAGE_LINK_REWARD';
  to: { id: string; name: string };
  from: string;
  amount: bigint;
  at: string;
};

export type DepositStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type DepositRow = {
  id: string;
  member: { id: string; name: string };
  method: string;
  methodShort: string;
  kind: 'mobile' | 'bank';
  amount: bigint;
  ref: string;
  payer: string;
  /** Last 4 digits only for bank accounts (CLAUDE.md §6: never show full account numbers in logs). */
  payerAccount: string | null;
  status: DepositStatus;
  reason: string | null;
  at: string;
  decidedAt: string | null;
};

export type PaymentMethod = {
  id: string;
  kind: 'mobile' | 'bank';
  name: string;
  short: string;
  accountName: string;
  /** Merchant number (mobile) or account number (bank). */
  number: string;
  branch: string;
  enabled: boolean;
};

export type WithdrawalStatus = 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED';
export type WithdrawalRow = {
  id: string;
  member: { id: string; name: string };
  method: string;
  number: string;
  amount: bigint;
  fee: bigint;
  receive: bigint;
  balanceAfter: bigint;
  status: WithdrawalStatus;
  payoutRef: string | null;
  reason: string | null;
  at: string;
};

export type Settings = {
  /** Level 1 amount (same as inviteLevels[0].amount). */
  inviteReward: bigint;
  /** Referral levels (§4.5.1): 1 = the direct inviter, 2–3 = the people above. */
  inviteLevels: InviteLevel[];
  /** Smallest deposit a member can send (§4.3). */
  depositMinimum: bigint;
  /** Always accepted at checkout (a code is required); pays no reward and uses no slot. */
  housePurchaseCode: string;
  withdraw: { minimum: bigint; dailyLimit: bigint; holdDays: number; feePercent: number };
  notes: { deposit: string; withdraw: string };
  /** Open = members can send new deposits / withdrawal requests; the admin can pause each. */
  pages: { deposits: boolean; withdrawals: boolean };
  /**
   * Daily reward (CLAUDE.md §4.6): days / nextDays are Mon–Sun of this week and next week (next is
   * this week's unless set on its own); weeklyTotal is the sum of this week's days.
   */
  daily: { enabled: boolean; missedRule: MissedDayRule; weeklyTotal: bigint; days: bigint[]; nextDays: bigint[]; thisWeekStart: string };
  leaderboard: { enabled: boolean; periods: LeaderPeriod[]; size: number; hideFlagged: boolean };
  supportWhatsApp: string;
  whatsappGroupUrl: string;
  social: Record<SocialNetwork, string>;
  sessionTimeoutMinutes: number;
};

/** What the admin saves for the daily reward: 7 day amounts (Mon–Sun) and which week they are for. */
export type DailyChange = { enabled: boolean; missedRule: MissedDayRule; days: bigint[]; week: 'this' | 'next' };
export type InviteLevel = { level: number; on: boolean; amount: bigint };
/** The 3 levels are saved together, with the admin's required reason (audit log). */
export type InviteLevelsChange = { levels: { on: boolean; amount: bigint }[]; reason: string };
export type SettingsChange = Partial<Omit<Settings, 'daily' | 'inviteLevels'>> & { daily?: DailyChange; inviteLevels?: InviteLevelsChange };

export type Poster = { id: string; title: string; imageUrl: string; link: string; active: boolean; order: number };

export type Leader = { rank: number; id: string; name: string; topTier: TierKey | null; invites: number; earned: bigint };

export type Audience = { kind: 'all' } | { kind: 'tier'; tier: TierKey } | { kind: 'member'; id: string; name: string };
export type Channel = 'push' | 'inApp';
export type SentNotification = { id: string; title: string; body: string; audience: string; reach: number; channels: Channel[]; at: string };

export type AuditEntry = {
  id: string;
  admin: string;
  action: string;
  target: string;
  before: string | null;
  after: string | null;
  reason: string | null;
  at: string;
};

export type DayPoint = { day: string; revenue: bigint; payouts: bigint };

export type Dashboard = {
  stats: {
    users: number;
    usersThisWeek: number;
    revenue: bigint;
    rewardsPaid: bigint;
    rewardCount: number;
    dailyPaid: bigint;
    dailyClaims: number;
    pendingWithdrawals: bigint;
    pendingWithdrawalCount: number;
    companyBalance: bigint;
  };
  chart: DayPoint[];
  today: { received: bigint; rewardsOwed: bigint; dailyOwed: bigint; withdrawalsPaid: bigint; commission: bigint };
  flagged: { count: number; detail: string } | null;
  pendingWithdrawals: WithdrawalRow[];
  badges: { deposits: number; withdrawals: number };
};
