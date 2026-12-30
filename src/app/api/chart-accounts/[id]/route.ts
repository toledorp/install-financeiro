import mongoose from "mongoose";

import { requireAuthenticated } from "@/lib/auth";
import ChartAccount from "@/models/ChartAccount";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function invalidId(id: string) {
  return !mongoose.isObjectIdOrHexString(id);
}

async function readName(request: Request) {
  try {
    const body = (await request.json()) as { nome?: unknown };
    return typeof body.nome === "string" ? body.nome.trim() : "";
  } catch {
    return "";
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const { id } = await params;
  if (invalidId(id)) return Response.json({ success: false, error: "Plano de contas inválido." }, { status: 400 });
  const nome = await readName(request);
  if (!nome) return Response.json({ success: false, error: "Informe o plano de contas." }, { status: 400 });
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  try {
    const data = await ChartAccount.findOneAndUpdate({ _id: id, ativo: true }, { $set: { nome } }, { new: true, runValidators: true }).lean();
    if (!data) return Response.json({ success: false, error: "Plano de contas não encontrado." }, { status: 404 });
    return Response.json({ success: true, data });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return Response.json({ success: false, error: "Este plano de contas já existe." }, { status: 409 });
    return Response.json({ success: false, error: "Não foi possível atualizar o plano de contas." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const { id } = await params;
  if (invalidId(id)) return Response.json({ success: false, error: "Plano de contas inválido." }, { status: 400 });
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const result = await ChartAccount.updateOne({ _id: id, ativo: true }, { $set: { ativo: false } });
  if (!result.matchedCount) return Response.json({ success: false, error: "Plano de contas não encontrado." }, { status: 404 });
  return Response.json({ success: true });
}
