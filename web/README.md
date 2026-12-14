# web

RoomPay website (Next.js App Router + Tailwind), port 3002:

- Public pages: landing page `/`, personal invite link `/invite/<code>`, package link `/p/<code>`.
- Members' web area: log in, sign up, Home, Packages, Checkout, Wallet and receipts, Deposit,
  Withdraw, Team and package details, Leaderboard, Notifications, Profile, Confirm email.

Same rules as the app (CLAUDE.md §4). At checkout a code is required: a member's code, the
RoomPay code (`RPAY23` in the sample data), or the package link the member came from.

Until the API exists it runs on a pretend server in `lib/api/mock` that lives in the browser.
**A full page reload resets the sample data and logs you out.** Moving around with the links
keeps everything. Email codes are always `123456` with sample data. Yellow
"Test mode" boxes (only outside production) let you approve deposits or pay withdrawals as the admin.

Test logins (password `Demo1234`, transaction PIN `1234`):

| Email | Invite code | Notes |
|---|---|---|
| `maxamed@roonpay.example` | MXK7Q2 | Owns packages; package links S2D5W7 (Silver, full), G7K2Q9 (Gold), B4M8X1 (Bronze) |
| `ahmed@roonpay.example` | AHM4RC | Second member, to try buying through Maxamed's code or link |

    npm install
    npm run dev        # http://localhost:3002
    npm run typecheck && npm run lint
