// Roadmap checkboxes on the certificate page. The member id comes from the signed login
// cookie (never from the browser), and the Node backend only accepts these calls with
// our private INTERNAL_API_KEY, so nobody can read or change another member's progress.
import { callMemberBackend } from "@/lib/memberBackend";

const ROADMAP_TYPES = new Set(["education", "career"]);
const CERTIFICATE_ID = /^\d{1,18}$/;
const STAGE_KEY = /^[0-9A-Za-z+.\u2013\- ]{1,20}$/; // "17", "22-25", "22–25", "50+"

/** GET /api/roadmap-progress?certificate_id=42 → this member's ticked stages */
export async function GET(request: Request) {
  const certificateId = new URL(request.url).searchParams.get("certificate_id") ?? "";
  if (!CERTIFICATE_ID.test(certificateId)) {
    return Response.json({ success: 0, message: "Invalid certificate_id" }, { status: 400 });
  }
  return callMemberBackend("GetRoadmapProgress", { certificate_id: Number(certificateId) });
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

  return callMemberBackend("UpdateRoadmapProgress", {
    certificate_id: Number(certificateId),
    roadmap_type,
    stage_key,
    checked,
  });
}
