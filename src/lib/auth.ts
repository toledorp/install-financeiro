import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import type { NextRequest } from "next/server";

import AuthRateLimit from "@/models/AuthRateLimit";
import AuthSession from "@/models/AuthSession";
import { hashAuthToken, verifyCsrfToken, verifyPassword } from "@/lib/auth-crypto";

export const SESSION_COOKIE = "install_session";
export const CSRF_COOKIE = "install_csrf";
const DEFAULT_SESSION_TTL_SECONDS = 8 * 60 * 60;
const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
const DEFAULT_RATE_LIMIT_MAX_ATTEMPTS = 5;

type AuthUser = { username: string; passwordHash: string };
type RateLimitRecord = {
  keyHash: string;
  windowStartedAt: Date;
  attempts: number;
  blockedUntil?: Date | null;
};
type SessionRecord = {
  tokenHash: string;
  csrfTokenHash: string;
  username: string;
  expiresAt: Date;
  revokedAt?: Date | null;
};

const RateLimitModel = AuthRateLimit as unknown as mongoose.Model<RateLimitRecord>;
const SessionModel = AuthSession as unknown as mongoose.Model<SessionRecord>;

export class AuthConfigurationError extends Error {}

function requiredSecret() {
  const secret = process.env.MVP_AUTH_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new AuthConfigurationError(
      "A autenticação não está configurada com segurança.",
    );
  }
  return secret;
}

function configuredUsers(): AuthUser[] {
  const raw = process.env.MVP_AUTH_USERS?.trim();
  if (!raw) throw new AuthConfigurationError("Usuários autorizados não configurados.");
  try {
    const users = JSON.parse(raw) as unknown;
    if (!Array.isArray(users) || users.length === 0) throw new Error();
    return users.filter(
      (user): user is AuthUser =>
        Boolean(
          user &&
            typeof user === "object" &&
            typeof (user as AuthUser).username === "string" &&
            typeof (user as AuthUser).passwordHash === "string",
        ),
    );
  } catch {
    throw new AuthConfigurationError("Usuários autorizados inválidos.");
  }
}

function numberEnv(name: string, fallback: number, minimum: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= minimum ? Math.floor(value) : fallback;
}

function hashKey(value: string) {
  return hashAuthToken(value, requiredSecret());
}

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown-client";
}

async function isRateLimited(request: Request) {
  const now = new Date();
  const keyHash = hashKey(clientKey(request));
  const record = await RateLimitModel.findOne({ keyHash }).lean();
  if (!record) return false;
  return Boolean(record.blockedUntil && record.blockedUntil > now);
}

async function recordFailedLogin(request: Request) {
  const now = new Date();
  const windowMs = numberEnv(
    "MVP_AUTH_RATE_LIMIT_WINDOW_SECONDS",
    DEFAULT_RATE_LIMIT_WINDOW_SECONDS,
    60,
  ) * 1000;
  const maxAttempts = numberEnv(
    "MVP_AUTH_RATE_LIMIT_MAX_ATTEMPTS",
    DEFAULT_RATE_LIMIT_MAX_ATTEMPTS,
    1,
  );
  const keyHash = hashKey(clientKey(request));
  const current = await RateLimitModel.findOne({ keyHash }).lean();
  const inWindow =
    current && now.getTime() - new Date(current.windowStartedAt).getTime() < windowMs;
  const attempts = inWindow ? current.attempts + 1 : 1;
  await RateLimitModel.findOneAndUpdate(
    { keyHash },
    {
      $set: {
        windowStartedAt: inWindow ? current.windowStartedAt : now,
        attempts,
        blockedUntil:
          attempts >= maxAttempts ? new Date(now.getTime() + windowMs) : null,
      },
      $setOnInsert: { keyHash },
    },
    { upsert: true },
  );
}

async function clearFailedLogins(request: Request) {
  await RateLimitModel.deleteOne({ keyHash: hashKey(clientKey(request)) });
}

export async function authenticate(request: Request, username: string, password: string) {
  requiredSecret();
  if (await isRateLimited(request)) return null;
  const user = configuredUsers().find((candidate) => candidate.username === username);
  const valid = Boolean(user && verifyPassword(password, user.passwordHash));
  if (!valid) {
    await recordFailedLogin(request);
    return null;
  }
  await clearFailedLogins(request);
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(
    Date.now() +
      numberEnv("MVP_AUTH_SESSION_TTL_SECONDS", DEFAULT_SESSION_TTL_SECONDS, 300) *
        1000,
  );
  await SessionModel.create({ tokenHash: hashKey(token), csrfTokenHash: hashKey(csrfToken), username, expiresAt });
  return { token, csrfToken, username, expiresAt };
}

function cookieValue(request: Request | NextRequest) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim().split("="))
    .find(([name]) => name === SESSION_COOKIE)?.[1];
}

function cookieValueByName(request: Request | NextRequest, name: string) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim().split("="))
    .find(([cookieName]) => cookieName === name)?.[1];
}

async function getSession(request: Request | NextRequest) {
  const token = cookieValue(request);
  if (!token) return null;
  return SessionModel.findOne({
    tokenHash: hashKey(token),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();
}

export async function getAuthenticatedUser(request: Request | NextRequest) {
  const session = await getSession(request);
  return session?.username ?? null;
}

export async function requireAuthenticated(request: Request | NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) return Response.json({ success: false, error: "Não autenticado" }, { status: 401 });
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      const csrfCookie = cookieValueByName(request, CSRF_COOKIE);
      const csrfHeader = request.headers.get("x-csrf-token");
      if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader || !verifyCsrfToken(csrfHeader, session.csrfTokenHash, requiredSecret())) {
        return Response.json({ success: false, error: "Requisição inválida" }, { status: 403 });
      }
    }
    return null;
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return Response.json({ success: false, error: "Autenticação indisponível" }, { status: 503 });
    }
    return Response.json({ success: false, error: "Não foi possível validar a sessão" }, { status: 503 });
  }
  return Response.json({ success: false, error: "Não autenticado" }, { status: 401 });
}

export async function revokeSession(request: Request | NextRequest) {
  const token = cookieValue(request);
  if (token) await SessionModel.updateOne({ tokenHash: hashKey(token) }, { $set: { revokedAt: new Date() } });
}

export function sessionCookie(token: string, expiresAt: Date) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000))}${secure}`;
}

export function csrfCookie(token: string, expiresAt: Date) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${CSRF_COOKIE}=${encodeURIComponent(token)}; Path=/; SameSite=Lax; Max-Age=${Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000))}${secure}`;
}

export function clearedSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export function clearedCsrfCookie() {
  return `${CSRF_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export function publicAuthConfigurationError(error: unknown) {
  return error instanceof AuthConfigurationError;
}
