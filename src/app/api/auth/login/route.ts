import { connectDB } from "@/lib/mongodb";
import {
  authenticate,
  csrfCookie,
  publicAuthConfigurationError,
  sessionCookie,
} from "@/lib/auth";

export const runtime = "nodejs";

function diagnosticErrorKind(error: unknown) {
  if (publicAuthConfigurationError(error)) return "configuration";
  if (error && typeof error === "object") {
    const code = (error as { code?: unknown }).code;
    if (code === 13 || code === 8000) return "authorization";
    if (code === 11000) return "duplicate-key";
    if (code === 121) return "validation";
  }
  if (error instanceof Error) return error.name || "error";
  return "unknown";
}

export async function POST(request: Request) {
  let stage = "request-body";
  try {
    const body = (await request.json()) as {
      username?: unknown;
      password?: unknown;
    };
    if (
      typeof body.username !== "string" ||
      typeof body.password !== "string"
    ) {
      return Response.json(
        { success: false, error: "Credenciais inválidas" },
        { status: 401 },
      );
    }
    stage = "database-connection";
    await connectDB();
    stage = "authentication";
    const session = await authenticate(
      request,
      body.username.trim(),
      body.password,
    );
    if (!session)
      return Response.json(
        { success: false, error: "Credenciais inválidas" },
        { status: 401 },
      );
    const response = Response.json({
      success: true,
      data: { username: session.username, role: session.role },
    });
    response.headers.set(
      "Set-Cookie",
      sessionCookie(session.token, session.expiresAt),
    );
    response.headers.append(
      "Set-Cookie",
      csrfCookie(session.csrfToken, session.expiresAt),
    );
    return response;
  } catch (error) {
    const configurationError = publicAuthConfigurationError(error);
    console.error("[auth/login] request failed", {
      stage,
      kind: diagnosticErrorKind(error),
    });
    return Response.json(
      {
        success: false,
        error: configurationError
          ? "Autenticação indisponível"
          : "Não foi possível iniciar a sessão",
      },
      { status: configurationError ? 503 : 500 },
    );
  }
}
