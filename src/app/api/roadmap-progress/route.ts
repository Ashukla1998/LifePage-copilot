// Roadmap checkboxes on the certificate page. The member id comes from the signed login
// cookie (never from the browser), and the Node backend only accepts these calls with
// our private INTERNAL_API_KEY, so nobody can read or change another member's progress.
import { API_BASE } from "@/lib/api";
import {
  isMemberSessionConfigured,
  readMemberId,
  readSecret,
  sessionExpiredResponse,
} from "@/lib/lifepageSession";

const ROADMAP_TYPES = new Set(["education", "career"]);
const CERTIFICATE_ID = /^\d{1,18}$/;
const STAGE_KEY = /^[0-9A-Za-z+.\u2013\- ]{1,20}$/; // "17", "22-25", "22–25", "50+"

async function callBackend(path: string, payload: Record<string, unknown>) {
  // Missing keys are a setup problem: report it as such, never as an expired login
  const internalKey = process.env.INTERNAL_API_KEY;
  if (!internalKey || !isMemberSessionConfigured()) {
    console.error("INTERNAL_API_KEY / SESSION_SIGNING_KEY not set: roadmap progress is disabled");
    return Response.json({ success: 0, message: "Progress tracking is not configured" }, { status: 503 });
  }

  // Both must be present: the member id expires together with the LifePage token. A login
  // made before member ids were stored has the token but no member id: also "log in again".
  const [memberId, secret] = await Promise.all([readMemberId(), readSecret()]);
  if (!memberId || !secret) return sessionExpiredResponse();

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE}/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-key": internalKey,
        "x-member-id": memberId,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch (err) {
    console.error(`${path} unreachable:`, err);
    return Response.json({ success: 0, message: "Error connecting to API" }, { status: 502 });
  }

  const data = await upstream.json().catch(() => null);
  if (!data) return Response.json({ success: 0, message: `Unexpected response from ${path}` }, { status: 502 });
  return Response.json(data, { status: upstream.ok ? 200 : upstream.status });
}

/** GET /api/roadmap-progress?certificate_id=42 → this member's ticked stages */
export async function GET(request: Request) {
  const certificateId = new URL(request.url).searchParams.get("certificate_id") ?? "";
  if (!CERTIFICATE_ID.test(certificateId)) {
    return Response.json({ success: 0, message: "Invalid certificate_id" }, { status: 400 });
  }
  return callBackend("GetRoadmapProgress", { certificate_id: Number(certificateId) });
}

/** POST { certificate_id, roadmap_type, stage_key, checked } → tick or untick one stage */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const certificateId = String(body?.certificate_id ?? "");
  const { roadmap_type, stage_key, checked } = body ?? {};

  if (
    !CERTIFICATE_ID.test(certificateId) ||
    !ROADMAP_TYPES.has(roadmap_type) ||
    typeof stage_key !== "string" ||
    !STAGE_KEY.test(stage_key) ||
    typeof checked !== "boolean"
  ) {
    return Response.json({ success: 0, message: "Invalid progress update" }, { status: 400 });
  }

  return callBackend("UpdateRoadmapProgress", {
    certificate_id: Number(certificateId),
    roadmap_type,
    stage_key,
    checked,
  });
}
