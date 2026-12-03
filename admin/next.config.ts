import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * API_URL (server setting, e.g. http://localhost:4000): the panel uses the real RoomPay API
 * through its own server (app/api/[...path]/route.ts). Without it, the built-in sample data.
 */
const apiUrl = process.env.API_URL;

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_REAL_API: apiUrl ? '1' : '' },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Every admin page loads its data in the browser (sample data now, the API later), so only
    // check instant navigation where a segment opts in with `export const instant`.
    instantInsights: { validationLevel: 'manual-warning' },
  },
  turbopack: {
    // The repo root, so tsconfig.json can extend ../tsconfig.base.json (CLAUDE.md §1).
    root: path.join(__dirname, '..'),
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
