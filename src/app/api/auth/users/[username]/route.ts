import mongoose from "mongoose";

import { hashPassword } from "@/lib/auth-crypto";
import { requireAdmin } from "@/lib/auth";
import AuthUser from "@/models/AuthUser";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ username: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  const { username } = await params;
  if (!/^[A-Za-z0-9._-]{3,80}$/.test(username)) return Response.json({ success: false, error: "Usuário inválido." }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ success: false, error: "Dados inválidos." }, { status: 400 }); }
  const password = body && typeof body === "object" && typeof (body as { password?: unknown }).password === "string" ? (body as { password: string }).password : "";
  if (password.length < 8) return Response.json({ success: false, error: "A senha deve ter pelo menos 8 caracteres." }, { status: 400 });
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const data = await AuthUser.findOneAndUpdate({ username, ativo: true }, { $set: { passwordHash: hashPassword(password) } }, { new: true }).select("username role ativo").lean();
  if (!data) return Response.json({ success: false, error: "Usuário não encontrado." }, { status: 404 });
  return Response.json({ success: true, data: { username: data.username, role: "viewer", origem: "cadastro", ativo: true } });
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;
  const { username } = await params;
  if (!/^[A-Za-z0-9._-]{3,80}$/.test(username)) return Response.json({ success: false, error: "Usuário inválido." }, { status: 400 });
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const result = await AuthUser.updateOne({ username, ativo: true }, { $set: { ativo: false } });
  if (!result.matchedCount) return Response.json({ success: false, error: "Usuário não encontrado." }, { status: 404 });
  await AuthUser.db.model("AuthSession").updateMany({ username, revokedAt: null }, { $set: { revokedAt: new Date() } });
  return Response.json({ success: true });
}
