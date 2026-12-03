# Ronpay — build prompt

> Paste this into Claude Code in the empty `roonpay/` repo, after adding `CLAUDE.md`
> and copying `RoonPay-UI-Design-v1.1.pdf` into `docs/`.

---

You are building **Ronpay** (formerly RoonPay), a membership + referral app with a wallet, for Somaliland/Somalia.
Read `CLAUDE.md` first. It holds the stack, the business rules (section 4), the money rules
(section 5) and the design tokens (section 7). Treat it as the source of truth.

Work in the **phases below, in order**. At the start of each phase, show me a short plan
(files, tables, endpoints) and wait for my OK. At the end of each phase, run
`pnpm typecheck` and the tests, then give me a short summary in simple English:
what was built, how to run it, and what is left.

If any rule is unclear — especially about money — **stop and ask**. Don't guess.

## Phase 0 — Project setup
- Create the folders from `CLAUDE.md` §1: `api`, `admin`, `mobile` — each its own npm project, no shared packages.
- Set up TypeScript, ESLint, Prettier, Vitest, `.env.example` and a `docker-compose.yml` with Postgres 16 + Redis for local development.
- Create `mobile` with **Expo (latest SDK) + Expo Router + TypeScript**, and set up **NativeWind v4** (tailwindcss, `global.css`, `metro.config.js` with `withNativeWind`, the babel preset, `nativewind-env.d.ts`).
- Create `packages/shared/tailwind-preset.js` with the design tokens from `CLAUDE.md` §7, used by both the mobile app and the admin panel.
- Load the fonts with `expo-font`. Make one test screen that shows a `bg-surface rounded-2xl` card, to prove NativeWind works on Android and iOS.
- Add `packages/shared/money.ts`: integer units of $0.0001, parse/format helpers, tests.

**Done when:** `pnpm dev` starts every app, the Expo test screen shows the styled card in Expo Go, and `pnpm test` passes.

## Phase 1 — Database (Prisma + PostgreSQL)
Design `schema.prisma` with migrations for:
`users`, `devices`, `auth_providers`, `refresh_tokens`, `packages`, `user_packages`,
`transactions` (the ledger), `deposit_methods`, `deposits`, `withdrawals`,
`reward_weeks`, `reward_claims`, `invite_rewards`, `notifications`, `settings`,
`admin_users`, `admin_roles`, `audit_log`, `flags`.

Must include:
- money columns as `BIGINT` (units of $0.0001)
- `UNIQUE(email)`, `UNIQUE(method_id, reference)` on deposits, `UNIQUE(user_id, claim_date)` on reward claims, `UNIQUE(invitee_id)` on invite rewards
- `users.invited_by_id`, which cannot change after sign-up
- seed data: the 6 packages, the deposit methods (Zaad, EVC Plus, eDahab, Sahal, Salaam Bank), default settings (invite reward $0.05, withdrawal minimum $10, daily limit $200, hold 7 days, weekly reward $0.10, missed-day rule `LOSE`) and the default messages (English)

**Done when:** migrations apply on an empty DB, the seed runs, and I've reviewed an ER diagram of the schema.

## Phase 2 — API: auth and member features
- Auth: sign up / log in with **email + password only** (no Google, no phone login), refresh-token rotation, logout from all devices, transaction PIN. Invite link `/i/:inviteCode` stores the inviter at sign-up.
- Wallet: balance (from the ledger), history with filters.
- Deposits: list methods with account details, submit a deposit (with an optional receipt upload), see its status.
- Packages: list, buy from the wallet (`INSUFFICIENT_BALANCE` returns the missing amount).
- Daily reward: current week, today's status, claim.
- Withdrawals: request (minimum, daily limit, hold and balance lock), cancel while pending, history.
- Team and leaderboard endpoints. Notifications list / mark as read.

Integration tests for every money flow listed in `CLAUDE.md` §5, including concurrent requests.

## Phase 3 — API: admin
- Admin auth with 2FA, roles and permissions, and an audit-log middleware.
- Deposits: list, approve (credit the wallet + invite reward on the first deposit, in one DB transaction), reject with a reason.
- Withdrawals: list, approve, bulk approve, mark paid with a reference, reject with a reason (unlocks the amount).
- Users: search, detail, suspend, reset password, manual balance adjustment with a reason.
- Referral tree, packages CRUD, the weekly reward amount, withdrawal rules, deposit methods, editable messages (English), leaderboard settings, announcements.
- Dashboard numbers and a daily money check (received vs owed vs paid).

## Phase 4 — Admin web panel (Next.js)
Build the 10 admin pages from the design PDF (pages 16–25), using the tokens in `CLAUDE.md` §7.
Use the same layout, sidebar and components. Show working loading, empty and error states.

## Phase 5 — Mobile app (React Native + Expo + NativeWind)
First build the UI kit in `mobile/components/ui` with NativeWind `className` only: Button, Card, Input, Pill, HexBadge, SlotBar, NoticeBox, StatBox, PackageCard (for the slider), BottomTabBar. Show them all on a `/dev/ui` screen for review.
Then build the screens:
Build the member screens from the design PDF (pages 7–14): Welcome, Create account, Log in, Home (balance, Deposit, 4 stats, daily reward, package slider, invite card), Packages, Checkout (enough / not enough), My team, Leaderboard, Wallet, Deposit, Withdraw, Notifications, Profile (with Join WhatsApp group).
- Routes with Expo Router: `(auth)` and `(tabs)` groups as in `CLAUDE.md` §2.1. Data with React Query against the API.
- The Home package slider uses a horizontal `FlatList` with `pagingEnabled`-style snapping and dot indicators.
- English only (no language switch). Push notifications with `expo-notifications` + FCM. Tokens and the PIN in `expo-secure-store`.
- Build Android and iOS test builds with EAS.
- Use the official WhatsApp assets.

## Phase 6 — Hardening and launch
- Rate limits, flags/fraud rules (`CLAUDE.md` §4.10), daily backups, error monitoring.
- Seed a staging environment and write a short `docs/RUNBOOK.md` (deploy, rollback, how to approve deposits and pay withdrawals).

---

### Open questions to confirm with the client before Phase 2
1. ~~Do packages keep referral slots?~~ **Answered:** each package has its own package link with 5 slots (CLAUDE.md §4.5.2). **Answered:** the reward starts at 90% of the price (client design: $1 → $0.90); admin-editable.
2. ~~When is the $0.05 invite reward paid?~~ **Answered:** once, when the invited member buys their first package (CLAUDE.md §4.5.1).
3. Does the weekly daily reward go to every member with an active package (assumed), or does it depend on the package?
4. Login is email-only now. Which phone-number formats are accepted for **withdrawal numbers** (+252 only?), and where do SMS alerts (§4.9) go if members don't log in with a phone?
5. Email-only login: is email verification needed, and how does "forgot password" work (email reset link)?
