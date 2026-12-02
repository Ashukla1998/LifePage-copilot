// Base URL for the LifePage backend; override with NEXT_PUBLIC_API_BASE (e.g. for staging)
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "https://www.lifepage.in/n/api";

/** Default time limit for backend calls, so a stalled backend fails instead of hanging the page */
export const API_TIMEOUT_MS = 10_000;

/**
 * Calls `${API_BASE}/${path}` and parses the JSON. Throws on network errors, timeouts
 * and non-2xx responses, so callers can show an error state.
 */
export async function apiJson<T = unknown>(
  path: string,
  init: Omit<RequestInit, "body"> & { body?: unknown; timeoutMs?: number } = {}
): Promise<T> {
  const { body, timeoutMs = API_TIMEOUT_MS, headers, ...rest } = init;
  const res = await fetch(`${API_BASE}/${path}`, {
    ...rest,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    signal: rest.signal ?? AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

/**
 * Fire-and-forget analytics call. Never blocks navigation, and `keepalive` lets it finish
 * even if the page is navigating away.
 */
export function trackUserEvent(body: Record<string, unknown>) {
  fetch(`${API_BASE}/update_user_event`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch((err) => console.error("Tracking error:", err));
}
