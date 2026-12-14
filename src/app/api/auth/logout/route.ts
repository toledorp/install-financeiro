import { connectDB } from "@/lib/mongodb";
import { clearedSessionCookie, revokeSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await connectDB();
    await revokeSession(request);
  } catch {
    // The cookie is cleared even if the backing store is temporarily unavailable.
  }
  const response = Response.json({ success: true });
  response.headers.set("Set-Cookie", clearedSessionCookie());
  return response;
}
