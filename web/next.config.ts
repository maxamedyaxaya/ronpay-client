import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * API_URL (server setting, e.g. http://localhost:4000): the member pages call /api/…, which is
 * forwarded to the RoomPay API. Same address as the website, so the login cookie is first-party.
 * Without API_URL the website keeps using its built-in sample data (lib/api/mock).
 */
const apiUrl = process.env.API_URL?.replace(/\/$/, '');

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_REAL_API: apiUrl ? '1' : '' },
  async rewrites() {
    return apiUrl ? [{ source: '/api/:path*', destination: `${apiUrl}/:path*` }] : [];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Member pages load their data in the browser (sample data now, the API later), so only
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
