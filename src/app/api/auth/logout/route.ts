// Like PHP's session_destroy(): drops the stored `secret` token
import { clearSecret } from "@/lib/lifepageSession";

export async function POST() {
  await clearSecret();
  return Response.json({ success: 1 });
}
