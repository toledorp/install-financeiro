import { connectDB } from "@/lib/mongodb";
import {
  authenticate,
  csrfCookie,
  publicAuthConfigurationError,
  sessionCookie,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { username?: unknown; password?: unknown };
    if (typeof body.username !== "string" || typeof body.password !== "string") {
      return Response.json({ success: false, error: "Credenciais inválidas" }, { status: 401 });
    }
    await connectDB();
    const session = await authenticate(request, body.username.trim(), body.password);
    if (!session) return Response.json({ success: false, error: "Credenciais inválidas" }, { status: 401 });
    const response = Response.json({ success: true, data: { username: session.username } });
    response.headers.set("Set-Cookie", sessionCookie(session.token, session.expiresAt));
    response.headers.append("Set-Cookie", csrfCookie(session.csrfToken, session.expiresAt));
    return response;
  } catch (error) {
    return Response.json(
      { success: false, error: publicAuthConfigurationError(error) ? "Autenticação indisponível" : "Não foi possível iniciar a sessão" },
      { status: publicAuthConfigurationError(error) ? 503 : 500 },
    );
  }
}
