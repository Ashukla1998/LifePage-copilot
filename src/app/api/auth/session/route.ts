// Is the server-side login (LifePage token + signed member id) still valid? The browser keeps
// `user_data` in sessionStorage with no expiry, while these cookies end after 15 min idle, so
// AuthContext asks here and logs out locally when the server session is gone.
// Checking counts as activity: it pushes both cookies' expiry back, like any other request.
import { isMemberSessionConfigured, readMemberId, readSecret } from "@/lib/lifepageSession";

export async function GET() {
  const secret = await readSecret();
  // Without SESSION_SIGNING_KEY there are no member ids: judge by the token alone
  // (a setup problem must not log everyone out)
  const memberid = isMemberSessionConfigured() ? await readMemberId() : null;
  const loggedIn = !!secret && (!isMemberSessionConfigured() || !!memberid);

  return Response.json({ loggedIn, memberid: loggedIn ? memberid : null }, {
    headers: { "Cache-Control": "no-store" },
  });
}
