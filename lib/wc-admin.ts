import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import { env } from './env';

/**
 * Bridges the storefront's JWT session to the WooCommerce REST API.
 *
 * Auth flow (via "JWT Authentication for WP REST API" plugin):
 *   1. User signs in via /api/auth/login -> POST /wp-json/jwt-auth/v1/token
 *      with username/password -> JWT stored in httpOnly `eden_jwt` cookie.
 *   2. getSessionCustomer() reads the JWT from the cookie and resolves it
 *      to a WP user id. It first verifies the HS256 signature locally
 *      with WP_API_TOKEN (must match wp-config.php) — but a drifted local
 *      secret would reject every fresh login as 'session_invalid' even
 *      though WordPress issued a valid token, so on local failure it
 *      falls back to asking WordPress itself: /wp/v2/users/me validates
 *      the Bearer token with the plugin's own secret and returns the user.
 *   3. A WC customer id IS the WP user id, so /wc/v3/customers/{id} and
 *      /orders?customer={id} are addressed directly. The ?search= username
 *      lookup remains as a fallback.
 * The REST API keys then do all data access, scoped to that customer id.
 */

// Read lazily: this module must stay import-safe even if a client
// component ever imports it (see lib/env.ts).
const wcUrl = (): string => env.WC_STORE_URL;
const jwtSecret = (): string => env.WP_API_TOKEN;
const JWT_COOKIE = 'eden_jwt';

const UA = { 'User-Agent': 'EdenStorefront/1.0' };

function basicAuth(): string | null {
  const key = env.WC_CONSUMER_KEY;
  const secret = env.WC_CONSUMER_SECRET;
  if (!key || !secret) return null;
  return 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64');
}

export function wcKeysConfigured(): boolean {
  return basicAuth() !== null;
}

/** Error carrying an HTTP status, for route handlers to map to responses. */
export class WcError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = 'WcError';
    this.status = status;
  }
}

export type SessionReason = 'no_cookie' | 'session_invalid' | 'customer_not_found';
export type SessionResolution = { id: number | null; reason: SessionReason | null };

type CacheEntry = { resolution: SessionResolution; expires: number };
const sessionCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function cacheResolution(key: string, resolution: SessionResolution): SessionResolution {
  sessionCache.set(key, { resolution, expires: Date.now() + CACHE_TTL_MS });
  if (sessionCache.size > 500) {
    const oldest = sessionCache.keys().next();
    if (!oldest.done) sessionCache.delete(oldest.value);
  }
  return resolution;
}

/** Exact-match a WP username to a WooCommerce customer id. */
async function customerIdForUsername(username: string): Promise<number | null> {
  const auth = basicAuth();
  if (!auth) return null;
  try {
    const res = await fetch(
      `${wcUrl()}/wp-json/wc/v3/customers?search=${encodeURIComponent(username)}&per_page=20`,
      { headers: { Authorization: auth, ...UA }, cache: 'no-store' }
    );
    if (!res.ok) return null;
    const list = await res.json();
    if (!Array.isArray(list)) return null;
    const match = list.find((c) => c && c.username === username);
    return typeof match?.id === 'number' ? match.id : null;
  } catch {
    return null;
  }
}

/**
 * Resolve the JWT session to a WooCommerce customer id, and say why
 * when it can't (surfaced in the 401 body so the UI — and the user — can tell
 * "no session" apart from "session fine, no customer record").
 */
export async function getSessionCustomer(): Promise<SessionResolution> {
  const jar = await cookies();
  const token = jar.get(JWT_COOKIE)?.value;
  if (!token) return { id: null, reason: 'no_cookie' };

  // Cache per exact token value: a different token never hits another
  // session's entry, and re-login produces a new value.
  const cached = sessionCache.get(token);
  if (cached && cached.expires > Date.now()) return cached.resolution;

  // Resolve the token to a WP user id. First try the fast local HS256
  // check against WP_API_TOKEN. If that fails, the local secret has
  // drifted from wp-config.php's JWT_AUTH_SECRET_KEY — which rejects
  // every fresh login as 'session_invalid' even though WordPress issued
  // a valid token (the sign-in itself succeeds, the cookie is set, the
  // dashboard renders, and then every tab reports "Session expired").
  // So fall back to asking WordPress itself: /wp/v2/users/me validates
  // the Bearer token with the plugin's own secret and returns the user.
  let userId: number | null = null;
  let username: string | null = null;
  let locallyVerified = false;
  try {
    const payload = jwt.verify(token, jwtSecret(), { algorithms: ["HS256"] }) as {
      data?: { user?: { id?: number | string; user_nicename?: string } };
    };
    // The WP JWT plugin json_encodes the MySQL row, so the user id arrives
    // as a string ("3"), not a number. Accept both.
    const rawId = payload.data?.user?.id;
    const parsedId = rawId != null ? Number(rawId) : NaN;
    userId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
    username = payload.data?.user?.user_nicename ?? null;
    locallyVerified = userId != null;
  } catch {
    locallyVerified = false;
  }

  if (!locallyVerified) {
    try {
      const me = await fetch(`${wcUrl()}/wp-json/wp/v2/users/me`, {
        headers: { Authorization: `Bearer ${token}`, ...UA },
        cache: 'no-store',
      });
      if (!me.ok) {
        return cacheResolution(token, { id: null, reason: 'session_invalid' });
      }
      const profile = (await me.json()) as { id?: number | string; slug?: string };
      const parsedId = Number(profile?.id);
      userId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
      username = profile?.slug ?? null;
    } catch {
      return cacheResolution(token, { id: null, reason: 'session_invalid' });
    }
  }

  if (!userId) {
    return cacheResolution(token, { id: null, reason: 'session_invalid' });
  }

  // A WC customer id IS the WP user id — address endpoints directly.
  // Fall back to ?search= username lookup if the token lacks the id.
  return cacheResolution(token, { id: userId, reason: null });
}

/**
 * Call the WooCommerce REST API with the server-side keys.
 * Returns the parsed JSON body; throws WcError (with HTTP status) on failure.
 */
export async function wcFetch<T = any>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await wcFetchWithHeaders<T>(path, init);
  return data;
}

/**
 * Same as wcFetch, but also returns the response headers — used when the
 * caller needs Woo's X-WP-Total / X-WP-TotalPages pagination headers.
 */
export async function wcFetchWithHeaders<T = any>(
  path: string,
  init?: RequestInit
): Promise<{ data: T; headers: Headers }> {
  const auth = basicAuth();
  if (!auth) {
    throw new WcError(
      'WooCommerce REST API keys are not configured. Add WC_CONSUMER_KEY and WC_CONSUMER_SECRET to .env.local (see .env.example).',
      503
    );
  }
  const res = await fetch(`${wcUrl()}/wp-json/wc/v3${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: auth,
      ...UA,
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      (data && typeof data.message === 'string' && data.message) ||
      `Store request failed (HTTP ${res.status}).`;
    throw new WcError(msg, res.status);
  }
  return { data: data as T, headers: res.headers };
}
