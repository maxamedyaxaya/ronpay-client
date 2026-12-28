import type { TierKey } from '@/lib/theme';

/**
 * What the app receives from the API. The mock server (lib/api/mock) returns exactly these
 * shapes, so swapping in the real backend later does not change any screen.
 * Money is always bigint in $0.0001 units (CLAUDE.md §5). Times are ISO strings.
 */

export type Settings = {
  /**
   * `house_purchase_code`: the admin's code that is always accepted at checkout, for a buyer who
   * has no member code with free slots (e.g. the first buyers of a tier). Pays no link reward.
   */
  /** Sample data only. The real API never sends the RoomPay code: members get it from the admin. */
  housePurchaseCode?: string;
  /** `invite_reward_amount`. */
  inviteReward: bigint;
  /** WhatsApp number for member support, international format without + (admin-editable). */
  supportWhatsApp: string;
  /** Invite link of the members' WhatsApp group (admin-editable). */
  whatsappGroupUrl: string;
  /** "Follow us" links in Profile (admin-editable). Empty string = hidden. */
  social: Record<SocialNetwork, string>;
  /** Download address of the Android app (APK on R2); null or missing = no download button. */
  androidAppUrl?: string | null;
};

export type SocialNetwork = 'facebook' | 'tiktok' | 'instagram' | 'youtube' | 'x' | 'telegram';

/** A home-screen poster, uploaded and ordered by the admin (CLAUDE.md §4.10). */
export type Poster = {
  id: string;
  imageUrl: string;
  /** Read aloud by screen readers. */
  title: string;
  /** Optional: opens when tapped (a web link, or an app path like /packages). */
  link?: string;
};

/** rewardPercent and slots: what a package link of this tier gets when bought now (§4.5.2). */
export type CatalogItem = { tier: TierKey; price: bigint; rewardPercent: number; slots: number };

/** Key of a payment method; the admin manages the list (§4.3, §4.7). */
export type MobileMethod = string;
export type DepositAccounts = {
  mobile: { key: MobileMethod; name: string; merchant: string; merchantName: string }[];
  banks: { key: string; name: string; short: string; accountName: string; accountNumber: string; branch: string }[];
};

/** feePercent: the withdrawal commission (admin-editable, CLAUDE.md §4.7). */
export type WithdrawSettings = { minimum: bigint; dailyLimit: bigint; feePercent: number };

export type Config = {
  settings: Settings;
  catalog: CatalogItem[];
  depositAccounts: DepositAccounts;
  withdraw: WithdrawSettings;
  /** Where members can be paid, set by the admin (§4.7). */
  withdrawMethods: { key: string; name: string }[];
  deposit: { minimum: bigint };
  /** The small time notes under the Deposit and Withdraw forms (admin-editable). */
  notes: { deposit: string; withdraw: string };
  /** Admin switches: hide these parts while they are off. */
  /** deposits / withdrawals false = paused by the admin: the page shows "paused" + Contact admin. */
  features: { daily: boolean; leaderboard: boolean; deposits?: boolean; withdrawals?: boolean };
  leaderboardPeriods: LeaderPeriod[];
  /** The member website; invite links point here (sent by the API since Dec 2026). */
  siteUrl?: string;
};

export type Profile = {
  name: string;
  initials: string;
  email: string;
  emailConfirmed: boolean;
  pushEnabled: boolean;
  /** Mobile money name, e.g. "Zaad". Both null until the member adds a withdrawal number. */
  withdrawMethod: string | null;
  withdrawNumber: string | null;
  /** Whether a transaction PIN is set. The PIN itself never leaves the server. */
  hasPin: boolean;
};

export type ProfileUpdate = Partial<Pick<Profile, 'name' | 'pushEnabled'>>;

export type WithdrawNumberRequest = { method: MobileMethod; number: string; pin: string };

/** Change the PIN (`currentPin` needed when one is already set). */
export type SetPinRequest = { currentPin?: string; newPin: string };

export type PaymentReport = { kind: 'deposit' | 'withdrawal'; reference?: string; message: string };

export type OwnedPackage = {
  id: string;
  tier: TierKey;
  price: bigint;
  boughtAt: string;
  url: string;
  /** This package's own code: typed at checkout it buys through this exact link. */
  code?: string;
  /** This link's own slots and reward %, kept from when it was bought (§4.5.2). */
  slots: number;
  rewardPercent: number;
  /** One buyer per used slot of the package link. */
  buyers: { name: string; initials: string; at: string }[];
};

/** `adjustment`: a correction by the admin (with their reason in `name`). */
export type TxKind = 'invite' | 'link' | 'daily' | 'purchase' | 'deposit' | 'withdrawal' | 'adjustment';
export type TxStatus = 'credited' | 'pending' | 'paid' | 'approved' | 'rejected';

/** One line in the wallet history. */
export type Tx = {
  id: string;
  kind: TxKind;
  /** Signed: money in > 0, money out < 0. */
  amount: bigint;
  status: TxStatus;
  at: string;
  name?: string;
  tier?: TierKey;
  day?: number;
  /** Invite rewards: 1 = direct, 2–3 = from further down the invite chain (§4.5.1). */
  level?: number;
  method?: string;
  ref?: string;
  number?: string;
  /** Withdrawals: the commission, and what the member receives (amount − commission). */
  fee?: bigint;
  receive?: bigint;
  /** Deposits: the phone number or account the member paid from, and their name on it. */
  payer?: string;
  payerAccount?: string;
};

export type Wallet = {
  /** Spendable now (ledger total). */
  available: bigint;
  /** Held by withdrawals that are not paid or rejected yet. */
  locked: bigint;
  pendingDeposits: bigint;
  inviteRewards: bigint;
  linkRewards: bigint;
  dailyRewards: bigint;
  withdrawn: bigint;
  history: Tx[];
};

export type DailyReward = {
  /** False while the admin has the daily reward switched off. */
  enabled: boolean;
  /** Earlier days of this week that can still be claimed (admin rule "claim until week end"). */
  missedClaimable: number[];
  /** Mon–Sun amounts of this week. */
  dayAmounts: bigint[];
  weeklyTotal: bigint;
  dailyAmount: bigint;
  /** 0 = Monday … 6 = Sunday. */
  todayIndex: number;
  claimedToday: boolean;
  /** Days of this week already claimed (0–6). */
  claimedDays: number[];
  /** Needs at least one active package (CLAUDE.md §4.6). */
  canClaim: boolean;
  /** All 7 days collected (one round per member, §4.6): the daily reward is hidden. */
  finished?: boolean;
};

export type TeamMember = {
  id: string;
  name: string;
  initials: string;
  /** Tier of the first package they bought, if any. */
  tier?: TierKey;
  joinedAt: string;
  reward: bigint;
};

export type Team = {
  members: TeamMember[];
  /** null while the admin has the leaderboard switched off. */
  rank: { rank: number; toTop: number; top: number } | null;
  /** Referral levels (§4.5.1): people at each level and what they earned the member. */
  levels?: TeamLevel[];
};

/** Level 1 = friends the member invited, 2–3 = the people those friends invited, and so on. */
export type TeamLevel = { level: number; on: boolean; amount: bigint; people: number; earned: bigint };

export type Home = {
  member: { fullName: string; initials: string };
  unreadNotifications: boolean;
  wallet: Pick<Wallet, 'available' | 'pendingDeposits'> & { totalEarned: bigint };
  stats: { packages: number; confirmedReferrals: number; referralRewards: bigint; invited: number };
  daily: DailyReward;
  /** Admin posters, in the admin's order (only the switched-on ones). */
  posters: Poster[];
  packages: OwnedPackage[];
  activity: Tx[];
};

export type LeaderPeriod = 'today' | 'week' | 'month' | 'all';
export type Leader = { rank: number; name: string; initials: string; tier: TierKey; invites: number; earned: bigint };
export type Leaderboard = { leaders: Leader[]; me: { rank: number; invites: number; earned: bigint; toTop: number } };

export type NotificationKind =
  | 'inviteReward'
  | 'inviteRewardLevel'
  | 'linkSale'
  | 'dailyReady'
  | 'slotsLow'
  | 'rank'
  | 'withdrawalPaid'
  | 'withdrawalRequested'
  | 'depositApproved'
  | 'newLogin'
  | 'packageActive'
  | 'withdrawNumberChanged'
  | 'pinChanged'
  | 'depositRejected'
  | 'withdrawalRejected'
  /** A message from RoomPay; `values.title` and `values.body` hold its text. */
  | 'announcement';

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  /** Values for the message template of this kind (see app/notifications.tsx). */
  values: Record<string, string | number>;
  amount?: bigint;
  tier?: TierKey;
  at: string;
  unread: boolean;
};

// ---- Requests ----

export type DepositRequest = {
  /** e.g. "mobile:zaad" or "bank:salaam". */
  method: string;
  amount: bigint;
  payer: string;
  /** Bank transfers: the account number the member paid from (required for banks). */
  payerAccount?: string;
  reference: string;
};

export type WithdrawRequest = { amount: bigint; pin: string };
export type WithdrawResult = { id: string; fee: bigint; receive: bigint };

/** Who owns a code typed at checkout, and how many slots their package link of that tier has left. */
/** Who a code at checkout belongs to. `house` = the admin's RoomPay code (no reward, no slot). */
export type CodeOwner = { name: string; initials: string; slotsLeft: number; house?: boolean };

/** `packageLink`: the package link the member signed up through; its owner becomes the inviter. */
export type SignUpRequest = { name: string; email: string; password: string; inviteCode?: string; packageLink?: string };

/** A package link as anyone who opens it sees it (website /p/<code>). */
export type PackageLinkInfo = {
  code: string;
  tier: TierKey;
  price: bigint;
  owner: { name: string; initials: string };
  /** So signing up through the link can show who invited them. */
  ownerInviteCode: string;
  slotsLeft: number;
  slots: number;
  rewardPercent: number;
};

/** What the app keeps (in expo-secure-store) after logging in. The real API adds a refresh token. */
export type Session = { token: string };

/** Who invited a new member, shown on Create account. */
export type Inviter = { name: string; initials: string };
