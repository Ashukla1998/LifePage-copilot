// Login runs on our server (like login.php) so we can keep the API's `secret` cookie,
// which browser JavaScript could never read or forward itself.
import { LIFEPAGE_BASE, parseScope, saveMemberId, saveSecret, secretFromResponse } from "@/lib/lifepageSession";
import { extractLoginUser } from "@/lib/loginUser";

interface LoginBody {
  username?: unknown;
  password?: unknown;
  countrycode?: unknown;
  /** "aka" for the separate AKA admin login; anything else is the main website login */
  scope?: unknown;
}

export async function POST(request: Request) {
  let body: LoginBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: 0, message: "Invalid request" }, { status: 400 });
  }

  const { username, password, countrycode } = body;
  if (typeof username !== "string" || typeof password !== "string") {
    return Response.json({ success: 0, message: "Missing mobile number or PIN" }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${LIFEPAGE_BASE}/login_enccjjj`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        username,
        password,
        countrycode: typeof countrycode === "string" && countrycode ? countrycode : "+91",
      }),
      cache: "no-store",
    });
  } catch (err) {
    console.error("login_enccjjj unreachable:", err);
    return Response.json({ success: 0, message: "Error connecting to API. Please try again." }, { status: 502 });
  }

  let data: unknown;
  try {
    data = await upstream.json();
  } catch {
    return Response.json({ success: 0, message: "Unexpected response from login API" }, { status: 502 });
  }

  if ((data as { success?: unknown })?.success === 1) {
    const scope = parseScope(body.scope);
    const secret = secretFromResponse(upstream);
    if (secret) await saveSecret(secret, scope);
    else console.error("login_enccjjj succeeded but sent no `secret` cookie");

    // Main-site login: remember who this is (signed) for member-specific features
    const user = extractLoginUser(data);
    if (scope === "main" && user) await saveMemberId(user.memberid);
  }

  // Same JSON the API returned (the token itself stays server-side)
  return Response.json(data, { status: upstream.ok ? 200 : upstream.status });
}
