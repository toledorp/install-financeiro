import { connectDB } from "@/lib/mongodb";
import { clearedCsrfCookie, clearedSessionCookie, requireAuthenticated, revokeSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  try {
    await connectDB();
    await revokeSession(request);
  } catch {
    // The cookie is cleared even if the backing store is temporarily unavailable.
  }
  const response = Response.json({ success: true });
  response.headers.set("Set-Cookie", clearedSessionCookie());
  response.headers.append("Set-Cookie", clearedCsrfCookie());
  return response;
}
