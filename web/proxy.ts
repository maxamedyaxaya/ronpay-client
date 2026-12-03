import { NextResponse, type NextRequest } from 'next/server';

/**
 * Member pages call /api/… on this website; this sends them on to the RoomPay API (API_URL), so
 * the login cookie stays first-party. It also passes on the visitor's own address, signed with
 * PROXY_KEY (shared with the API), so the API's rate limits count each visitor, not this server.
 * Without API_URL the website uses its sample data and this does nothing.
 */
export function proxy(request: NextRequest) {
  const api = process.env.API_URL?.replace(/\/$/, '');
  if (!api) return NextResponse.next();

  const headers = new Headers(request.headers);
  // Never pass on these from the visitor: only this server may set them.
  headers.delete('x-proxy-key');
  headers.delete('x-client-ip');
  const key = process.env.PROXY_KEY;
  const ip = visitorIp(request.headers);
  if (key && ip) {
    headers.set('x-proxy-key', key);
    headers.set('x-client-ip', ip);
  }
  const target = new URL(`${api}${request.nextUrl.pathname.replace(/^\/api/, '')}${request.nextUrl.search}`);
  return NextResponse.rewrite(target, { request: { headers } });
}

/** The visitor's address as the hosting service saw it (its own header, or the last forwarded hop). */
function visitorIp(h: Headers) {
  const direct = h.get('true-client-ip') ?? h.get('cf-connecting-ip') ?? h.get('x-real-ip');
  if (direct) return direct.trim();
  const hops = (h.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return hops.at(-1) ?? '';
}

export const config = { matcher: '/api/:path*' };
