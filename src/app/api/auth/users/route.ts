import mongoose from "mongoose";

import { hashPassword } from "@/lib/auth-crypto";
import { requireAdmin } from "@/lib/auth";
import AuthUser from "@/models/AuthUser";

export const runtime = "nodejs";

const MIN_PASSWORD_LENGTH = 8;

function configuredUsers() {
  try {
    const parsed = JSON.parse(process.env.MVP_AUTH_USERS || "[]") as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((user): user is { username: string } => Boolean(user && typeof user === "object" && typeof (user as { username?: unknown }).username === "string"))
      : [];
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const storedUsers = await AuthUser.find({ ativo: true }).select("username role ativo").sort({ username: 1 }).lean();
  const adminUsername = process.env.MVP_AUTH_ADMIN_USERNAME?.trim() || configuredUsers()[0]?.username;
  const configured = configuredUsers().map((user) => ({ username: user.username, role: user.username === adminUsername ? "admin" : "viewer", origem: "configuração" as const, ativo: true }));
  const stored = storedUsers.map((user) => ({ username: user.username, role: "viewer" as const, origem: "cadastro" as const, ativo: user.ativo }));
  return Response.json({ success: true, data: [...configured, ...stored.filter((user) => !configured.some((item) => item.username === user.username))] });
}

export async function POST(request: Request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ success: false, error: "Dados inválidos." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const username = typeof input.username === "string" ? input.username.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!/^[A-Za-z0-9._-]{3,80}$/.test(username)) return Response.json({ success: false, error: "Informe um usuário válido (3 a 80 caracteres)." }, { status: 400 });
  if (password.length < MIN_PASSWORD_LENGTH) return Response.json({ success: false, error: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` }, { status: 400 });
  const configured = configuredUsers();
  if (configured.some((user) => user.username === username)) return Response.json({ success: false, error: "Este usuário já está configurado." }, { status: 409 });
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  try {
    const data = await AuthUser.create({ username, passwordHash: hashPassword(password), role: "viewer" });
    return Response.json({ success: true, data: { username: data.username, role: "viewer", origem: "cadastro", ativo: true } }, { status: 201 });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError || (typeof error === "object" && error !== null && "code" in error && error.code === 11000)) return Response.json({ success: false, error: "Este usuário já existe ou é inválido." }, { status: 409 });
    return Response.json({ success: false, error: "Não foi possível cadastrar o usuário." }, { status: 500 });
  }
}
