import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * The admin panel's own server talks to the RoomPay API (CLAUDE.md §2: server-side calls).
 * The browser calls /api/admin/…; this relay adds the admin's token, which lives only in an
 * httpOnly cookie, so page scripts can never read or leak it. Each API answer carries a fresh
 * token (X-Admin-Token), so the session ends after the idle timeout set in Settings.
 *
 * Login (email + password) sets the session cookie; the browser never sees the token.
 */
const API = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const SESSION = 'rp_admin';
const secure = process.env.NODE_ENV === 'production';
const cookie = (maxAge?: number) => ({ httpOnly: true, secure, sameSite: 'strict' as const, path: '/', ...(maxAge ? { maxAge } : {}) });

async function relay(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const path = (await ctx.params).path.join('/');
  // Only the admin part of the API goes through here.
  if (!/^admin(\/|$)/.test(path)) return NextResponse.json({ error: { code: 'NOT_FOUND', message: 'Not found' } }, { status: 404 });

  const jar = await cookies();

  // Log out: forget the session on this browser.
  if (path === 'admin/logout') {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION);
    return res;
  }

  // Bytes as they came (JSON, or an image upload), so nothing is changed on the way.
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer();

  const headers: Record<string, string> = { 'content-type': req.headers.get('content-type') ?? 'application/json' };
  const token = jar.get(SESSION)?.value;
  if (token) headers.authorization = `Bearer ${token}`;
  // So the API's rate limits count each admin's own address, not this server's (signed with
  // PROXY_KEY, shared with the API, so nobody else can fake it).
  const ip = visitorIp(req.headers);
  if (process.env.PROXY_KEY && ip) {
    headers['x-proxy-key'] = process.env.PROXY_KEY;
    headers['x-client-ip'] = ip;
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API}/${path}${req.nextUrl.search}`, { method: req.method, headers, body, cache: 'no-store' });
  } catch {
    return NextResponse.json({ error: { code: 'SERVER_ERROR', message: 'The RoomPay server is not reachable. Try again in a moment.' } }, { status: 502 });
  }
  const text = await upstream.text();

  // Logged in: the session cookie; the browser gets only the admin's name and role.
  if (path === 'admin/login' && upstream.ok) {
    const { token: t, admin } = JSON.parse(text) as { token: string; admin: unknown };
    const res = NextResponse.json(admin);
    res.cookies.set(SESSION, t, cookie());
    return res;
  }

  const res = new NextResponse(text, { status: upstream.status, headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' } });
  const fresh = upstream.headers.get('x-admin-token');
  if (fresh) res.cookies.set(SESSION, fresh, cookie());
  if (upstream.status === 401 && path !== 'admin/login') res.cookies.delete(SESSION);
  return res;
}

/** The admin's address as the hosting service saw it (its own header, or the last forwarded hop). */
function visitorIp(h: Headers) {
  const direct = h.get('true-client-ip') ?? h.get('cf-connecting-ip') ?? h.get('x-real-ip');
  if (direct) return direct.trim();
  const hops = (h.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return hops.at(-1) ?? '';
}

export { relay as GET, relay as POST, relay as PUT, relay as PATCH, relay as DELETE };
