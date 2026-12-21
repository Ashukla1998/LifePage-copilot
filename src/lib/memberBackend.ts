// Server-side only. Calls a member-specific endpoint on our Node backend (/n/api) as the
// logged-in member. The member id comes from the signed login cookie (never from the
// browser), and the backend only accepts these calls with our private INTERNAL_API_KEY
// (checked by resolveMemberId.js there), so nobody can act as another member.
import { API_BASE } from "@/lib/api";
import {
  isMemberSessionConfigured,
  readMemberId,
  readSecret,
  sessionExpiredResponse,
} from "@/lib/lifepageSession";

export async function callMemberBackend(path: string, payload: Record<string, unknown>): Promise<Response> {
  // Missing keys are a setup problem: report it as such, never as an expired login
  const internalKey = process.env.INTERNAL_API_KEY;
  if (!internalKey || !isMemberSessionConfigured()) {
    console.error(`INTERNAL_API_KEY / SESSION_SIGNING_KEY not set: ${path} is disabled`);
    return Response.json({ success: 0, message: "This feature is not configured" }, { status: 503 });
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
