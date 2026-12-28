# RoomPay — project guide for Claude

RoomPay (formerly RoonPay, then Ronpay) is a membership + referral app. Members top up a wallet,
buy a package from their wallet balance, share a personal invite link, earn a fixed reward when
an invited friend makes a deposit, and claim a small daily reward. The owner runs everything from
a web admin panel. The app is in **English only**. The code folder, package names and URL scheme keep the old `roonpay` spelling; only the name members see is **RoomPay** (capital R and P).

Read this whole file before making changes. When a rule here conflicts with older docs or code,
this file wins. If something is unclear, ask instead of guessing — especially anything that moves money.

---

## 1. Repository layout

```
roonpay/            # root: only scripts (package.json), docs and tsconfig.base.json. NO node_modules here.
├── mobile/         # Member app: React Native + Expo + NativeWind (Tailwind), Android & iOS
├── api/            # Backend: Node.js + TypeScript + Express, Prisma (api/prisma: schema + migrations), PostgreSQL on Neon
├── admin/          # Admin web panel: Next.js (App Router) + TypeScript + Tailwind (port 3001)
├── web/            # Website: landing page, invite & package link pages, members' web area. Next.js + Tailwind (port 3002)
└── docs/           # Specs, decisions (ADRs), design export (PDF)
```

Package manager: **npm** (no pnpm, no yarn, **no npm workspaces**). Node 20+, npm 10+.
- **Every app folder (`mobile`, `api`, `admin`) is its own npm project** with its own `package.json`, `package-lock.json` and `node_modules`. The root has **no** `node_modules` and no dependencies; never install packages at the root.
- **There are no shared folders.** Each app keeps everything it needs inside its own folder:
  - `<app>/tailwind-preset.js` — the design tokens from §7 (mobile: `mobile/tailwind-preset.js`). When `admin` is created it gets its own copy with the **same values**; change both together.
  - Money helpers (`lib/money.ts`), Zod schemas, types and constants live inside each app that needs them. Copies of money helpers must behave identically in every app.
- Each app has its own lint setup (e.g. `mobile/eslint.config.js`). The admin and web tsconfigs extend the root `tsconfig.base.json`; `api` and `mobile` have the same options written in their own tsconfig, so they stand alone (an EAS build uploads only `mobile/`).
- **Three GitHub repositories** (Dec 2026): `api/` is **ronpay-server** (with a short `api/CLAUDE.md`), `mobile/` is **ronpay-app**, and the root with `admin/`, `web/` and `docs/` is **ronpay-client** (it ignores `api/` and `mobile/`). Each is its own git repository; on a developer's computer they sit in this one folder as shown above.

## 2. Stack

| Layer | Choice |
|---|---|
| Database | **PostgreSQL 18 on Neon** (hosted on the client's account; `DATABASE_URL` pooled for the API, `DIRECT_URL` for migrations). Tests use a separate `test` schema in the same database. |
| ORM / migrations | **Prisma** — every schema change is a migration, never edit the DB by hand |
| API | **Node.js + Express** + TypeScript. **Zod** validation middleware on every route, `helmet` + `cors` for security headers, `express-rate-limit` for rate limits, `multer` for poster uploads, one central error handler |
| Auth | **Email + password only** (no Google sign-in, no phone-number login). JWT access (15 min) + refresh token (30 days, rotated). No SMS step; email codes only for password reset and email confirmation (§4.1). |
| Jobs / scheduling | **No Redis for now** (Dec 2026): the weekly reward cycle is worked out from the date, notifications are written in the same transaction as the money change, rate limits are kept in memory. Add BullMQ + Redis later only if traffic needs it. |
| Push notifications | Firebase Cloud Messaging (Android + iOS) |
| File uploads | **Cloudflare R2** (owner's choice, Dec 2026; Cloudinary was used for a while) for admin home posters. The API shrinks each upload to WebP, at most 1200 px wide, before saving it. Never store files in the DB. |
| Admin web | Next.js + Tailwind, server-side calls to the API |
| Mobile | **React Native + Expo** (managed workflow, EAS Build), Expo Router, **NativeWind v4** (Tailwind CSS for React Native), React Query, Zustand for small UI state |
| Tests | Vitest (unit), Supertest against a real Postgres test DB (integration) |

## 2.1 Mobile app rules (React Native + Expo + NativeWind)
- Style **only with NativeWind `className`**, e.g. `<View className="rounded-2xl bg-surface p-4">`. Don't use `StyleSheet.create` or inline `style` unless NativeWind can't do it (for example, animated values).
- Design tokens live in `mobile/tailwind-preset.js` (admin keeps an identical copy), so the app and admin panel always match. See §7.
- NativeWind setup: `nativewind` + `tailwindcss`, `global.css` with `@tailwind` directives imported in the root layout, `withNativeWind` in `metro.config.js`, the `nativewind/babel` preset, and `nativewind-env.d.ts` for `className` types.
- Navigation with **Expo Router**: `(auth)` group (welcome, sign-up, log-in) and a `(tabs)` group (home, packages, team, wallet, profile). Other screens (deposit, withdraw, checkout, leaderboard, notifications) are stack routes.
- Use Expo modules where possible: `expo-notifications` for push, `expo-secure-store` for tokens and the PIN, `expo-clipboard` and `expo-sharing` for the invite link, `react-native-qrcode-svg` for the QR code.
- Fonts with `expo-font` (Plus Jakarta Sans, JetBrains Mono). Icons with `lucide-react-native`. SVGs (logo, hexagons) with `react-native-svg`.
- Build reusable UI components in `mobile/components/ui` (Button, Card, Input, Pill, HexBadge, NoticeBox, StatBox, PackageCard, SlotBar, BottomTabBar) before building screens.
- Every touch target is at least 44×44, every icon-only button has an `accessibilityLabel`, and every text uses tokens (no raw hex in screens).

## 2.2 Backend rules (Node.js + Express)
- Folder layout in `api/src`: `routes/` (only HTTP: parse, validate, call a service), `services/` (business logic and money rules), `middleware/` (auth, validate, idempotency, audit log, errors), `jobs/` (weekly reward, notifications), `lib/` (prisma client, logger).
- Routes never touch Prisma directly: they call a service. Every money action lives in a service function that runs inside `prisma.$transaction`.
- Use `async` handlers with one error-handling middleware. Return errors as `{ error: { code, message } }`, e.g. `INSUFFICIENT_BALANCE`, `BELOW_MINIMUM`.
- Admin routes live under `/admin/*` with their own auth middleware (email + password admin login) and the audit-log middleware.

## 3. Commands

```
npm run install:all                  # runs npm install inside every folder (each gets its own node_modules)
npm run dev                          # starts the mobile app
npm run dev:admin                    # admin panel on http://localhost:3001 (sample data, test login in admin/README.md)
npm run dev:web                      # website on http://localhost:3002 (sample data, test logins in web/README.md)
npm run dev:api                      # API on http://localhost:4000 (setup in api/README.md)
npm run test:api                     # API integration tests (Neon "test" schema; several minutes)
# Real API instead of sample data: web → API_URL=http://localhost:4000 (server setting);
# mobile → EXPO_PUBLIC_USE_MOCKS=false + EXPO_PUBLIC_API_URL in mobile/.env
npm start --prefix mobile            # Expo dev server (press a / i for Android / iOS)
npx eas build -p all                 # EAS build (run inside mobile/)
npm run dev --prefix admin
npm run dev --prefix api
npm test --prefix api
npx prisma migrate dev               # create/apply a migration (inside api)
npm run lint && npm run typecheck
cd <folder> && npm install <pkg>     # add a package to one folder (use npx expo install for Expo packages)
```

Always run `npm run typecheck` and the tests before saying a task is done. For Expo packages use `npx expo install <pkg>` inside `mobile`, so versions match the Expo SDK.

---

## 4. Business rules (source of truth)

### 4.1 Accounts
- Sign up and log in with **email + password only**. One account per email address. There is no Google sign-in and no phone-number login.
- **Email confirmation is required** (owner's choice, Dec 2026): right after sign-up a 6-digit code is emailed, and **Confirm your email is the only member screen** until it is entered (app and website; also after logging in again). That screen has Send a new code, Contact admin (WhatsApp) and Log out. The API refuses deposits, package purchases, daily claims and withdrawals with `EMAIL_NOT_CONFIRMED`. The rule covers every member, old accounts included.
- **Forgot password:** a 6-digit code is emailed, valid 15 minutes, cancelled after 5 wrong tries, rate limited. The screen always says "If this email is registered, we sent a code". After a reset the member is logged out on all devices.
- Emails are sent with **Brevo** (Dec 2026: works without owning a domain, using one verified sender address). **There is no test mode** (owner's choice, Dec 2026): codes are always emailed and **never shown on screen** anywhere (apps, website or admin). The automatic tests send nothing; with sample data (no API) every code is `123456`.
- A member gets an **inviter** only at sign-up: from the **invite code** entered on Create account (filled in by itself when they opened an invite link), or from the package link they signed up through (§4.5.2). It is set once at sign-up and **can never be changed**.
- The invite code field is optional. A code that belongs to no member **blocks sign-up** until it is fixed or cleared, so nobody signs up thinking they were invited.
- No self-invites: block the member's own link or code. **Other accounts on the same phone may use each other's links and codes** (owner's choice, Dec 2026); the admin still sees a "Shared device" alert.

### 4.2 Wallet & ledger
- The wallet balance is **always calculated from the `transactions` ledger**. Never store or edit a balance directly.
- Transaction types: `DEPOSIT`, `PACKAGE_PURCHASE`, `REFERRAL_REWARD`, `PACKAGE_LINK_REWARD`, `DAILY_REWARD`, `WITHDRAWAL`, `WITHDRAWAL_REVERSAL`, `ADMIN_ADJUSTMENT`, `REFUND`.
- Every money change happens inside **one database transaction** together with its side effects (status change, reward, audit log).
- A member's available balance can never go below zero. Amounts locked by pending withdrawals are not available.

### 4.3 Deposits (money in)
- Methods: **mobile money** (Zaad, EVC Plus, eDahab, Sahal) or **bank transfer** (Salaam Bank, plus other banks the admin adds).
- The app shows the account details for the method the member picks: merchant number, or bank, account name, account number and branch.
- The member submits the amount, the **transaction reference**, and who paid: for mobile money their **phone number**; for a bank transfer their **name on the account and account number** (both required). There is **no receipt upload**.
- Every deposit and withdrawal has a **receipt screen** (status, amounts, method, references, date), opened from the history and shown right after sending.
- Status: `PENDING` → `APPROVED` or `REJECTED` (with a reason). **Only an admin approves.** Approving credits the wallet. The admin can **approve all** or **reject all** waiting deposits at once (one reason for all; all or none).
- **Pause switch** (admin Settings → Deposit & withdraw pages, Dec 2026): while deposits are paused the API refuses new ones (`DEPOSITS_PAUSED`) and the apps and website show "Deposits are paused right now" with a **Contact admin** button (WhatsApp support). Deposits already waiting can still be approved.
- **Minimum deposit** (admin setting `deposit_minimum`, starting $1.00, Dec 2026): smaller deposits are refused with `BELOW_MINIMUM`.
- `(method, reference)` is unique, so the same payment can never be credited twice.
- The time note shown to members ("Deposits are confirmed in less than 30 minutes…") is an **admin-editable setting**; the apps and website always show the admin’s current text.

### 4.4 Packages
- Tiers: Bronze $1, Silver $5, Gold $10, Platinum $25, Diamond $50, Royal Diamond $100. Price, names, visibility, link reward % and slots are admin-editable per tier. A hidden tier disappears from the apps and the website (landing page included) and can’t be bought.
- Home → **My packages** is never empty (owner's request, Dec 2026): after the member's own packages it shows every visible tier they don't own yet, dimmed with a **Buy** button that opens checkout.
- Packages are paid **only from the wallet balance**. There is no card payment and no Stripe.
- If the balance is too low, the API returns `INSUFFICIENT_BALANCE` with the missing amount, and the app shows **"Make a deposit"**.
- A member can own several packages, but can buy a tier **again only when every package they own of that tier is full** (all slots used; owner's request, Dec 2026). Until then the apps show the package as **Active** with the Buy button off, and the API refuses with `PACKAGE_NOT_FULL` (`{ used, slots }`).
- Every package a member buys comes with its own **package link** with that tier's slots (see §4.5.2).
- At checkout the member **must** type **another member's code** (their 6-character invite code; required since Dec 2026, client request); it works like buying through that member's package link (§4.5.2). The app shows whose code it is before paying. A purchase without a code is refused (`CODE_REQUIRED`).
- **RoomPay code** (admin setting `house_purchase_code`, placeholder `RPAY23`): always accepted at checkout, for buyers who have no member code with free slots (e.g. the first buyers of a tier). It pays no package-link reward and uses no slot; the §4.5.1 invite reward still applies as usual. It can never equal a member's invite code.
- **Getting a code** (client, Dec 2026): a buyer without a code (e.g. the very first one) contacts the admin (WhatsApp support), who gives them a code: another member's invite code or the RoomPay code. The RoomPay code is **never shown in the apps** and the public `/config` doesn't send it.

### 4.5 Invite links and rewards
There are **two kinds of links**. The personal invite also has a **code** that can be typed at sign-up; package links work by link (share link + QR code), or by typing the owner's code at checkout (§4.5.2).

#### 4.5.1 Personal invite link and code ($0.05, no limit)
- Every member has one personal **invite code** and one invite link that carries it (`…/invite/<code>`). There is no limit on how many people can join with it.
- The code is 6 characters, letters and numbers, without look-alikes (no 0/O, 1/I/L), random, unique and never changes. Upper or lower case both work.
- Opening the invite link fills in the code on Create account; the member can still change or clear it before signing up.
- The inviter gets **$0.05** (admin-editable setting `invite_reward_amount`) only after the invited member has **made a deposit and bought a package**. A deposit alone pays nothing.
- Because packages are paid only from the wallet, the reward is paid when the invited member **buys their first package**. It is paid **once per invited member**; later purchases pay nothing more.
- The reward is created in the same database transaction as that first package purchase (transaction type `REFERRAL_REWARD`).
- **Referral levels** (client request, Dec 2026): that same first purchase pays up to **3 people above** the buyer. Level 1 = the buyer's inviter (the $0.05 above), Level 2 = who invited them, Level 3 = one more step up. Each level has its own admin amount and **on/off switch** (`inviteReward`, `inviteRewardL2`, `inviteRewardL3`, `inviteL1On`…`inviteL3On`); they start as **L1 $0.05 on, L2 and L3 off**. A level that is off pays nothing; a shorter chain pays only the levels that exist; nothing is paid past Level 3. Each is paid once per buyer, as `REFERRAL_REWARD` with `level` 1–3, and held while that member is flagged (§4.10). Saving the levels in the admin needs a **reason**, written to the audit log. Team shows members the people and money at each level (Levels 2–3 as counts, no names).

#### 4.5.2 Package link (% of the price, slots per tier)
- Each package a member buys has its **own package link**. Buying the same tier again (allowed once the old link is full, §4.4) gives a new package with a new link and new slots.
- When someone opens a package link and buys **the same package tier** through it, the link owner earns a **percentage of that package's price** (set **per package tier** by the admin, owner's request Dec 2026; starting value **90%** from the client's design, e.g. Bronze $1 → $0.90), credited as `PACKAGE_LINK_REWARD`. The amount is rounded **down** to whole $0.0001 units.
- On the Team page, a **full** package link is hidden once the member owns a newer package of the same tier (client request, Dec 2026). It still exists and its history stays in the wallet.
- Each package link has the **slots of its tier** (set per tier by the admin, 1–50, starting **5**). Each purchase through the link uses one slot. When all slots are used, **the link stops working**.
- A tier's reward % and slots apply to **new purchases only**: each package keeps the % and slots it was bought with (`packages.rewardBp`, `packages.slots`), so a member's existing link never changes.
- **New and existing members** can use a package link. For an existing member it does **not** change their inviter.
- A new member who signs up through a package link gets the link owner as their inviter. If their first package is bought through that package link, the owner gets **both** the package-link reward and the $0.05 invite reward (owner's choice, Dec 2026; it used to be only the link reward).
- A member can never use their own package link (same account; other accounts on the same phone may, see §4.1).
- **Package code** (Dec 2026): each package's link code (tier letter + 5 characters, e.g. `G7KX2M`) is shown on its Package details as "Package code", with the full `https://` link. Typed at checkout it buys through **that exact package** (same checks as its link). Invite codes, package codes and the RoomPay code never repeat each other.
- The reward and the slot use are written in the same database transaction as the purchase. Two buyers can never take the same last slot (row lock on the package link).
- While the link owner is flagged, package-link rewards are held like invite rewards.
- **Member code at checkout** (client request, Nov 2026; required since Dec 2026, see §4.4): typing a member's invite code at checkout counts as buying through their package link of **that tier**: the owner earns the package-link reward and one slot is used on their **oldest package of that tier with free slots**. Refused (and nothing is written) if the code is unknown (`INVITE_NOT_FOUND`), is the buyer's own (`SELF_INVITE`), or the owner has no package of that tier with free slots (`NO_FREE_SLOTS`). It never changes the buyer's inviter. If the code owner is also the buyer's inviter and it is the buyer's first package, the owner gets both rewards (same rule as above).

### 4.6 Daily reward
- For each week the admin sets a **weekly total** (e.g. $0.10) that applies to everyone, not per package. It is split evenly into the 7 days (÷ 7, **4 decimals**, e.g. $0.0143), and the admin can then **change each day (Day 1 – Day 7) on its own** (owner's request, Dec 2026); the weekly total is then the sum of the 7 days.
- The admin saves the days for **this week** (applies at once) or **next week**. A week's amounts carry on to the following weeks until new ones are set (`weekly_rewards.dayAmounts`; old rows without days pay total ÷ 7).
- **Days are Day 1 … Day 7, not weekdays** (owner's choice, Dec 2026). Each member gets **one round of 7 days, ever**. **The day only moves on when the member collects**: their next day is Day (claims so far + 1), so a missed calendar day is never lost and never skipped (collect Day 2, miss 4 days → still Day 3). A day pays the amount set for that day number in the admin's amounts for the current calendar week.
- **After Day 7 is collected the daily reward is finished** for that member: the apps hide it and claims are refused.
- **Every member can claim**, with or without a package (owner's choice, Dec 2026; it used to need an active package). One claim per member per calendar day (unique key).
- There are no missed days any more, so the old missed-day setting (`missed_day_rule`) has no effect and is no longer shown in the admin.
- The admin can **switch the daily reward off**: the apps hide it and claims are refused.

### 4.7 Withdrawals (money out)
- Paid to the member's chosen number on one of the **withdraw methods** the admin manages (add, rename, turn off, reorder; starts with Zaad, EVC Plus, eDahab, Sahal; client request Dec 2026). A method that is turned off can't be chosen, and withdrawals to it are refused (`METHOD_OFF`) until the member picks another one.
- Admin settings: **minimum amount**, **daily limit per member**, **new-account hold (days)**, **commission %** (`withdraw_fee_percent`).
- **Commission** (client request, Nov 2026): a percentage of the withdrawal amount, admin-editable, **starting value 5%** (placeholder until the client confirms; up to 2 decimals). It is rounded **down** to whole **cents** (Dec 2026, so every number the member sees has 2 decimals). The member sees *Amount · Commission · You receive* before confirming, and on the receipt. The minimum and daily limit count the **full** amount; the member receives amount − commission.
- On request, the **full** amount is **locked** until it is paid or rejected. A rejection gives back the full amount, commission included.
- Status: `PENDING` → `APPROVED` → `PAID` (with a payout reference), or `REJECTED` (with a reason, which unlocks the amount). Admins can approve several requests at once, and reject several at once with one reason (each gets the full amount back).
- **Pause switch** (admin Settings → Deposit & withdraw pages, Dec 2026): while withdrawals are paused the API refuses new requests (`WITHDRAWALS_PAUSED`) and the apps and website show "Withdrawals are paused right now" with a **Contact admin** button (WhatsApp support). Requests already waiting can still be handled.
- The time note ("Withdrawals are reviewed and sent within 24 hours…") is admin-editable.
- Withdrawals require the member's transaction PIN and a **confirmed email** (§4.1).

### 4.8 Leaderboard
- Ranks members by **how many invited friends bought a package**, i.e. how many invite rewards they were paid (owner's choice, Dec 2026; friends who only signed up don't count), and shows that invite money. Counted by when the reward was paid. **Only Level 1** counts: Level 2–3 rewards (§4.5.1) don't.
- Periods: **today**, this week, this month, all time (client request, Dec 2026). The admin chooses which periods show, the list size and whether flagged accounts are hidden, and can **switch the leaderboard off** (the apps hide it and the rank).
- Names show as **first name + last initial** (e.g. "Ahmed M."). There are no nicknames (removed Dec 2026, owner's choice).
- No prizes or bonuses.

### 4.9 Notifications
- Push and in-app for every money event: deposit approved/rejected, invite reward, daily reward ready, withdrawal paid/rejected, package purchased. Security alerts (new login, PIN or withdrawal number changed) also go out as push and in-app. **No SMS** is sent by RoomPay (Dec 2026).
- Always in English. The admin can send announcements to all members, one package group or one member.

### 4.10 Admin panel
Pages: Dashboard, Users, User detail, Referral tree, Packages, Purchases, Deposits, Withdrawals, Daily rewards & leaderboard, Notifications, Content, Settings, Audit log. **No Support, Reports or Staff & roles pages** (owner's choice, Dec 2026); members' help goes through WhatsApp support.
- **Home posters** (Content): the admin uploads images (2:1, e.g. 1200×600), orders them, switches each on/off and may give each a link (an app path like `/packages` or a web address). Members see them as a swipeable banner on Home.
- Settings also hold the member-facing links: WhatsApp support number, WhatsApp group link, and **Follow us** links (Facebook, TikTok, Instagram, YouTube, X, Telegram; an empty link hides that network).
- Login with **email + password only** (owner's choice, Dec 2026: no authenticator app or 2FA), rate-limited tries, session timeout, role-based staff permissions.
- **Every admin action is written to `audit_log`** (who, what, when, before/after). Manual balance adjustments require a reason.
- Accounts can be **flagged** automatically (many sign-ups from one link in minutes, shared device). A **self-invite attempt is not flagged** (owner's choice, Dec 2026): it is only refused (§4.1). While flagged, invite rewards are held and the account is hidden from the leaderboard.

---

## 5. Money rules for code

- **Never use JavaScript floats for money.** Store amounts as integers in **units of $0.0001** (`BigInt` / Postgres `BIGINT`). Example: $0.05 = 500, $0.0143 = 143, $10 = 100000.
- All formatting and parsing goes through the app's `lib/money.ts` helpers (one per app, same behaviour everywhere).
- **Display: always 2 decimals** (client request, Dec 2026): `$12.3715` is shown as `$12.37`. Extra digits are cut off, never rounded up, so a balance is never shown higher than it is. Members type amounts in whole cents. Storage stays in $0.0001 units.
- Every money endpoint is **idempotent**: clients send an `Idempotency-Key` header and the API stores it.
- Use row-level locks (`SELECT … FOR UPDATE`) when checking a balance before debiting it.
- Write integration tests for every money flow: deposit approve/reject, purchase with enough and too little balance, invite reward paid exactly once, package-link reward and slot limit (including two buyers racing for the last slot), daily claim twice in one day, withdrawal lock/reject/pay, and concurrent requests.

## 6. Security
- HTTPS only. Hash passwords with argon2. Encrypt secrets.
- Rate limit login, sign-up, deposit submit and withdrawal endpoints.
- Validate every input with Zod, both at the API edge and in the app before sending.
- Never log tokens, passwords, PINs or full account numbers. Members see their own withdrawal number in full, and admins see it in full, as well as the phone or account number a deposit was paid from (owner's choice, Dec 2026).
- Back up the database every day automatically.

## 7. Design system (match the approved design)
These values belong in each app's `tailwind-preset.js` as named colors: `bg`, `surface`, `border`, `ink`, `muted`, `primary`, `blue`, `violet`, `purple`, `success`, `gold`, `danger`, and `tier-bronze` … `tier-royal`. Use the names in `className`, never the hex codes.
- Dark theme. Background `#070B18`, surface `#0E1630`, border `#1F2A4A`, text `#EEF2FF`, muted `#8E9AC0`.
- Primary `#2563EB`, blue `#3B82F6`, violet `#8B5CF6`, purple `#9900FB` (the logo's ribbon; welcome-screen aurora), success `#34D399`, reward gold `#F5C451`, error `#FCA5A5`.
- Tier colors: Bronze `#D08A4E`, Silver `#C3CBDB`, Gold `#F5C451`, Platinum `#7DD3FC`, Diamond `#60A5FA`, Royal Diamond `#B794FF`.
- Fonts: **Plus Jakarta Sans** (UI), **JetBrains Mono** (references and numbers in codes).
- Corner radius 14–24 px, touch targets ≥ 44 px, text contrast ≥ 4.5:1.
- The hexagon is the brand shape (logo, package badges, reward days, medals).
- Reference: `docs/RoonPay-UI-Design-v1.1.pdf` and the Claude Design canvas "RoonPay App Design".
- For WhatsApp, use the **official brand assets**; never redraw the logo.

## 8. Working rules for Claude
- Plan first for anything touching money, auth or the schema. Show the plan before writing code.
- Keep changes small. Run typecheck and tests before you finish.
- Never change a business rule in section 4 unless the user says so, then update this file in the same change.
- All text is English only and is written directly in the screen or component that shows it. There is no `i18n` folder or translation setup. Tier, month and day names live in `lib/labels.ts`; use `lib/format.ts` to fill `{placeholders}`.
- No real secrets, keys or customer data in code, tests or commits. Use `.env` + `.env.example`.
- Explain technical choices to the user in simple English.