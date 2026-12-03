# admin

RoomPay admin panel (Next.js App Router + Tailwind). See CLAUDE.md §4.10.

Until the API exists it runs on a pretend server in `lib/mock` (sample data, resets on reload).
Test login: `owner@roompay.example` / `Admin1234`; the 2FA code is shown in a test-mode box.

    npm install
    npm run dev        # http://localhost:3001
    npm run typecheck && npm run lint
