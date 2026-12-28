import ChartAccount, { type ChartAccountData } from "@/models/ChartAccount";
import { requireAuthenticated } from "@/lib/auth";
import mongoose from "mongoose";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const data = await ChartAccount.find({ ativo: true } as mongoose.FilterQuery<ChartAccountData>).sort({ nome: 1 }).lean();
  return Response.json({ success: true, count: data.length, data });
}

export async function POST(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const body = (await request.json()) as { nome?: unknown };
  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  if (!nome) return Response.json({ success: false, error: "Informe o plano de contas." }, { status: 400 });
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  try {
    const data = await ChartAccount.create({ nome });
    return Response.json({ success: true, data }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000)
      return Response.json({ success: false, error: "Este plano de contas já existe." }, { status: 409 });
    throw error;
  }
}
