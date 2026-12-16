// The logged-in member's reports (what user.php shows), fetched with the stored token
import { lifepageAuthedFetch, sessionExpiredResponse } from "@/lib/lifepageSession";

export async function GET() {
  let upstream: Response | null;
  try {
    upstream = await lifepageAuthedFetch("getmember_reports");
  } catch (err) {
    console.error("getmember_reports unreachable:", err);
    return Response.json({ success: 0, message: "Error connecting to API" }, { status: 502 });
  }
  if (!upstream) return sessionExpiredResponse();

  let data: unknown;
  try {
    data = await upstream.json();
  } catch {
    return Response.json({ success: 0, message: "Unexpected response from reports API" }, { status: 502 });
  }

  return Response.json(data, { status: upstream.status === 401 || upstream.status === 403 ? 401 : 200 });
}
