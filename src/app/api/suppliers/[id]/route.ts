import mongoose from "mongoose";
import Supplier from "@/models/Supplier";
import { requireAuthenticated } from "@/lib/auth";
import { normalizeSupplierPayload } from "@/lib/supplier-validation";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

function validId(id: string) {
  return mongoose.isObjectIdOrHexString(id);
}

export async function PUT(request: Request, { params }: RouteContext) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const { id } = await params;
  if (!validId(id))
    return Response.json({ success: false, error: "Fornecedor inválido." }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, error: "JSON inválido." }, { status: 400 });
  }
  const payload = normalizeSupplierPayload(body);
  if (!payload.ok)
    return Response.json({ success: false, error: payload.error }, { status: 400 });

  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const data = await Supplier.findByIdAndUpdate(
      id,
      { $set: payload.data },
      { new: true, runValidators: true },
    ).lean();
    if (!data)
      return Response.json({ success: false, error: "Fornecedor não encontrado." }, { status: 404 });
    return Response.json({ success: true, data });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000)
      return Response.json(
        { success: false, error: "Este CPF/CNPJ já está cadastrado." },
        { status: 409 },
      );
    return Response.json(
      { success: false, error: "Não foi possível atualizar o fornecedor." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const { id } = await params;
  if (!validId(id))
    return Response.json({ success: false, error: "Fornecedor inválido." }, { status: 400 });

  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const result = await Supplier.deleteOne({ _id: id });
  if (result.deletedCount === 0)
    return Response.json({ success: false, error: "Fornecedor não encontrado." }, { status: 404 });
  return Response.json({ success: true });
}
