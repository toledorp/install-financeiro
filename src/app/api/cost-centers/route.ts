import CostCenter, { type CostCenterData } from "@/models/CostCenter";
import { requireAuthenticated } from "@/lib/auth";
import mongoose from "mongoose";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const data = await CostCenter.find({ ativo: true } as mongoose.FilterQuery<CostCenterData>).sort({ nome: 1 }).lean();
  return Response.json({ success: true, count: data.length, data });
}

export async function POST(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const body = (await request.json()) as { nome?: unknown };
  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  if (!nome) return Response.json({ success: false, error: "Informe o centro de custo." }, { status: 400 });
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  try {
    const data = await CostCenter.create({ nome });
    return Response.json({ success: true, data }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000)
      return Response.json({ success: false, error: "Este centro de custo já existe." }, { status: 409 });
    throw error;
  }
}
