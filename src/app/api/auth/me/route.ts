import { getAuthenticatedContext, requireAuthenticated } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const context = await getAuthenticatedContext(request);
  if (!context) return Response.json({ success: false, error: "Não autenticado" }, { status: 401 });
  return Response.json({ success: true, data: context });
}
