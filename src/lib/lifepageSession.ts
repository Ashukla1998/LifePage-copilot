// Server-side only (uses next/headers): the Next.js twin of the PHP site's
// `$_SESSION['secret']`. The LifePage API hands out its token as a `secret` cookie at
// login; we keep it in an HttpOnly cookie on our own domain (browser JS never sees it)
// and forward it to protected APIs exactly like the PHP pages do.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const LIFEPAGE_BASE = "https://www.lifepage.in";

/** Main website login vs the separate AKA admin login: each keeps its own token cookie */
export type SessionScope = "main" | "aka";
const SECRET_COOKIES: Record<SessionScope, string> = { main: "lp_secret", aka: "lp_aka_secret" };

export function parseScope(value: unknown): SessionScope {
  return value === "aka" ? "aka" : "main";
}
// Same 15-minute inactivity timeout as the PHP session
const SESSION_MAX_AGE_SECONDS = 15 * 60;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};

/** Reads the token out of the API's `Set-Cookie: secret=…` response header(s) */
export function secretFromResponse(res: Response): string | null {
  for (const header of res.headers.getSetCookie()) {
    const match = /^\s*secret=([^;]*)/.exec(header);
    if (match?.[1]) return match[1];
  }
  return null;
}

export async function saveSecret(secret: string, scope: SessionScope = "main") {
  (await cookies()).set(SECRET_COOKIES[scope], secret, cookieOptions);
}

export async function clearSecret(scope: SessionScope = "main") {
  const store = await cookies();
  store.delete(SECRET_COOKIES[scope]);
  if (scope === "main") store.delete(MEMBER_COOKIE);
}

// ---------------------------------------------------------------------------------------
// Logged-in member id, for our own backend calls (e.g. roadmap progress). Set at login from
// the verified login response and HMAC-signed, so editing the cookie can't impersonate
// another member. Needs SESSION_SIGNING_KEY (server-only env var).
// ---------------------------------------------------------------------------------------
const MEMBER_COOKIE = "lp_member";

/** False when SESSION_SIGNING_KEY is missing: a setup problem, not an expired login */
export function isMemberSessionConfigured(): boolean {
  return !!process.env.SESSION_SIGNING_KEY;
}

function signingKey(): string | null {
  const key = process.env.SESSION_SIGNING_KEY;
  if (!key) console.error("SESSION_SIGNING_KEY is not set: member-specific features are disabled");
  return key || null;
}

function sign(value: string, key: string) {
  return createHmac("sha256", key).update(value).digest("base64url");
}

export async function saveMemberId(memberid: string) {
  const key = signingKey();
  if (!key) return;
  (await cookies()).set(MEMBER_COOKIE, `${memberid}.${sign(memberid, key)}`, cookieOptions);
}

/** The signed-in member id, or null if missing, expired or tampered with. Refreshes the expiry. */
export async function readMemberId(): Promise<string | null> {
  const key = signingKey();
  if (!key) return null;

  const store = await cookies();
  const raw = store.get(MEMBER_COOKIE)?.value;
  if (!raw) return null;

  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const memberid = raw.slice(0, dot);
  const given = Buffer.from(raw.slice(dot + 1));
  const expected = Buffer.from(sign(memberid, key));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  store.set(MEMBER_COOKIE, raw, cookieOptions);
  return memberid;
}

/**
 * Returns the stored token, or null when logged out / timed out. Each use pushes the
 * expiry back another 15 minutes (like PHP's LAST_ACTIVITY), so only idle sessions end.
 * Call it from a Route Handler or Server Function: it refreshes the cookie.
 */
export async function readSecret(scope: SessionScope = "main"): Promise<string | null> {
  const store = await cookies();
  const secret = store.get(SECRET_COOKIES[scope])?.value;
  if (!secret) return null;
  store.set(SECRET_COOKIES[scope], secret, cookieOptions);
  return secret;
}

/**
 * Calls a protected LifePage API with the token, the same way the PHP pages do
 * (`Set-Cookie: secret=<token>` as a request header). Returns null when there's no token.
 */
export async function lifepageAuthedFetch(
  path: string,
  init: RequestInit = {},
  scope: SessionScope = "main"
): Promise<Response | null> {
  const secret = await readSecret(scope);
  if (!secret) return null;

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Set-Cookie", `secret=${secret}`);

  return fetch(`${LIFEPAGE_BASE}/${path}`, { ...init, headers, cache: "no-store" });
}

/** Standard reply for a missing/expired token; the client logs the user out on 401 */
export function sessionExpiredResponse() {
  return Response.json({ success: 0, message: "Session expired. Please log in again." }, { status: 401 });
}
