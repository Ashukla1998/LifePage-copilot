// The Dream Index report of an advisor story: the student's own guess (sa, 0–100) and the
// score worked out from their ratings (di). Saved to tbl_dr by /n/api/SaveDreamReport, which
// also stores the ratings and calculates di itself from the career's question weights.
// Logged-in members only: logged-out users get their score from /DreamIndex and nothing is saved.
import { API_BASE } from "@/lib/api";

export interface DreamReport {
  sessionid: string;
  /** The student's guess, 0–100 */
  sa: number;
  /** questionid -> rating (1–10) */
  responses: Record<string, number>;
}

export interface SavedDreamReport {
  di: number;
  sa: number;
}

/** Choices offered for the guess */
export const GUESS_CHOICES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

const ID = /^[0-9A-Za-z_.-]{1,64}$/;

function isValid(report: DreamReport): boolean {
  const ratings = Object.entries(report.responses);
  return (
    ID.test(report.sessionid) &&
    Number.isInteger(report.sa) &&
    report.sa >= 0 &&
    report.sa <= 100 &&
    ratings.length > 0 &&
    ratings.length <= 100 &&
    ratings.every(([id, r]) => ID.test(id) && Number.isInteger(r) && r >= 1 && r <= 10)
  );
}

/** Saves the report for a logged-in member. Resolves to the saved scores, or null if not saved. */
export async function saveDreamReport(memberid: string, report: DreamReport): Promise<SavedDreamReport | null> {
  if (!memberid || !isValid(report)) return null;
  try {
    const res = await fetch(`${API_BASE}/SaveDreamReport`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberid,
        sessionid: report.sessionid,
        sa: report.sa,
        responses: Object.entries(report.responses).map(([questionid, response]) => ({ questionid, response })),
      }),
      keepalive: true,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.success !== 1) {
      console.warn("Dream report not saved:", res.status, data?.message);
      return null;
    }
    return { di: Number(data.data.di), sa: Number(data.data.sa) };
  } catch (err) {
    console.error("Save dream report error:", err);
    return null;
  }
}
