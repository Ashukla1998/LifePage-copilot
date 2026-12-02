import type { UserData } from "@/app/context/AuthContext";

/**
 * Pulls the logged-in user out of a login response. The user may come back as `data` or
 * `user`, as an object or a one-row array. Returns null unless it's a real user (has a
 * memberid), so a malformed success response can't create a broken session.
 */
export function extractLoginUser(response: unknown): UserData | null {
  if (!response || typeof response !== "object") return null;
  const { success, data, user } = response as { success?: unknown; data?: unknown; user?: unknown };
  if (success !== 1) return null;

  const raw = data ?? user;
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (!candidate || typeof candidate !== "object") return null;

  const memberid = (candidate as { memberid?: unknown }).memberid;
  return typeof memberid === "string" && memberid.trim() ? (candidate as UserData) : null;
}
