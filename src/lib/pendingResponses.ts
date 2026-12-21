// Self-assessment ratings given while logged out. Kept in sessionStorage (so they vanish when
// the browser session ends) until the user logs in, then sent to /n/api/SaveResponses and removed.
// Browser-only: call these from event handlers/effects, never during server rendering.
import { API_BASE } from "@/lib/api";

const STORAGE_KEY = "lp_pending_responses";

type PendingResponses = Record<string, number>; // questionid -> rating (1–10)

function read(): PendingResponses {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function write(pending: PendingResponses) {
  if (Object.keys(pending).length) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  else sessionStorage.removeItem(STORAGE_KEY);
}

/** Remember a rating until the user logs in (a newer rating for the same question replaces it) */
export function storePendingResponse(questionid: string, response: number) {
  write({ ...read(), [questionid]: response });
}

export function clearPendingResponses() {
  sessionStorage.removeItem(STORAGE_KEY);
}

const QUESTION_ID = /^[0-9A-Za-z_.-]{1,50}$/;
const MAX_PER_REQUEST = 100; // the API's limit per call

let flushing = false;

/**
 * Sends all stored ratings for the now-logged-in user in one request (or a few, past 100),
 * removing them once saved. Keeps them if the session isn't valid yet. Safe to call repeatedly.
 */
export async function flushPendingResponses(memberid: string) {
  if (flushing || !memberid) return;
  flushing = true;
  try {
    const all = Object.entries(read());
    // Drop entries that could never be saved (e.g. tampered storage) instead of retrying forever
    const valid = all.filter(
      ([questionid, response]) => QUESTION_ID.test(questionid) && Number.isInteger(response) && response >= 1 && response <= 10
    );
    if (valid.length !== all.length) write(Object.fromEntries(valid));

    for (let i = 0; i < valid.length; i += MAX_PER_REQUEST) {
      const batch = valid.slice(i, i + MAX_PER_REQUEST);
      const res = await fetch(`${API_BASE}/SaveResponses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberid,
          responses: batch.map(([questionid, response]) => ({ questionid, response })),
        }),
      }).catch(() => null);

      if (!res?.ok) {
        // Backend down or rejected: keep them for the next login / page load
        const data = await res?.json().catch(() => null);
        console.warn("Pending responses not saved yet:", res?.status, data?.message);
        return;
      }

      // Remove what was saved, unless re-rated while this request was running
      const rest = read();
      for (const [questionid, response] of batch) {
        if (rest[questionid] === response) delete rest[questionid];
      }
      write(rest);
    }
  } finally {
    flushing = false;
  }
}
