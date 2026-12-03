# admin

RoomPay admin panel (Next.js App Router + Tailwind). See CLAUDE.md §4.10.

Until the API exists it runs on a pretend server in `lib/mock` (sample data, resets on reload).
Test login (sample data): `owner@roompay.example` / `Admin1234`.

    npm install
    npm run dev        # http://localhost:3001
    npm run typecheck && npm run lint
