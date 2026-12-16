// Server-side only (uses next/headers): the Next.js twin of the PHP site's
// `$_SESSION['secret']`. The LifePage API hands out its token as a `secret` cookie at
// login; we keep it in an HttpOnly cookie on our own domain (browser JS never sees it)
// and forward it to protected APIs exactly like the PHP pages do.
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
  (await cookies()).delete(SECRET_COOKIES[scope]);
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
