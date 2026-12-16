// Like PHP's session_destroy(): drops the stored `secret` token.
// Body `{ scope: "aka" }` ends the AKA admin session; otherwise the main website session.
import { clearSecret, parseScope } from "@/lib/lifepageSession";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  await clearSecret(parseScope(body?.scope));
  return Response.json({ success: 1 });
}
