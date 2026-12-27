import { NextRequest, NextResponse } from "next/server";
import {
  disabledFeatureForPath,
  isAuthDisabled,
  isMvpFeatureEnabled,
} from "@/lib/mvp-features";

const allowedOrigins = (process.env.FRONTEND_URL ?? "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

function corsHeaders(request: NextRequest) {
  const origin = request.headers.get("origin");
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  });

  if (origin && allowedOrigins.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  return headers;
}

export function middleware(request: NextRequest) {
  const headers = corsHeaders(request);

  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers });
  }

  const pathname = request.nextUrl.pathname;
  const publicPath =
    pathname === "/login" ||
    pathname === "/api/health" ||
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/logout";
  const isApi = pathname.startsWith("/api/");
  const hasSessionCookie = request.cookies.has("install_session");

  const disabledFeature = disabledFeatureForPath(pathname);
  if (disabledFeature && !isMvpFeatureEnabled(disabledFeature)) {
    return new NextResponse("Not Found", { status: 404, headers });
  }

  if (!isAuthDisabled() && !publicPath && !hasSessionCookie) {
    if (isApi) {
      return new NextResponse(
        JSON.stringify({ success: false, error: "Não autenticado" }),
        { status: 401, headers: { "Content-Type": "application/json", ...headers } },
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.next();
  headers.forEach((value, key) => response.headers.set(key, value));
  return response;
}

export const config = {
  matcher: ["/api/:path*", "/((?!_next/static|_next/image|favicon.ico).*)"],
};
