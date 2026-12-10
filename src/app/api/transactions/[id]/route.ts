import mongoose from "mongoose";

import Transaction from "@/models/Transaction";

export const runtime = "nodejs";

function isValidOptionalDate(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidPayload(body: Record<string, unknown>) {
  return (
    typeof body.descricao === "string" && Boolean(body.descricao.trim()) && body.descricao.trim().length <= 500 &&
    typeof body.valor === "number" && Number.isFinite(body.valor) && body.valor > 0 &&
    ["Receita", "Despesa", "Transferencia", "Emprestimo", "Investimento"].includes(String(body.tipo)) &&
    ["Pago", "Aberto", "Vencido"].includes(String(body.status)) &&
    isValidOptionalDate(body.dataVencimento) && isValidOptionalDate(body.dataPagamento)
  );
}

async function getTransactionId(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return mongoose.isValidObjectId(id) ? id : null;
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = await getTransactionId(context);
  if (!id) return Response.json({ success: false, error: "ID inválido." }, { status: 400 });
  try {
    await import("@/lib/mongodb").then(({ connectDB }) => connectDB());
    const transaction = await Transaction.collection.findOne({ _id: new mongoose.Types.ObjectId(id) });
    if (!transaction) return Response.json({ success: false, error: "Lançamento não encontrado." }, { status: 404 });
    return Response.json({ success: true, data: transaction });
  } catch {
    return Response.json({ success: false, error: "Erro ao buscar o lançamento." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const id = await getTransactionId(context);
  if (!id) return Response.json({ success: false, error: "ID inválido." }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ success: false, error: "JSON inválido." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body) || !isValidPayload(body as Record<string, unknown>)) {
    return Response.json({ success: false, error: "Informe tipo, status, descrição, valor positivo e datas válidos." }, { status: 400 });
  }
  const value = body as Record<string, unknown>;
  try {
    await import("@/lib/mongodb").then(({ connectDB }) => connectDB());
    const update = {
      ...value,
      descricao: String(value.descricao).trim(),
      dataVencimento: value.dataVencimento ? new Date(`${value.dataVencimento}T00:00:00.000Z`) : null,
      dataPagamento: value.dataPagamento ? new Date(`${value.dataPagamento}T00:00:00.000Z`) : null,
    };
    const result = await Transaction.collection.updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: update });
    if (!result.matchedCount) return Response.json({ success: false, error: "Lançamento não encontrado." }, { status: 404 });
    const transaction = await Transaction.collection.findOne({ _id: new mongoose.Types.ObjectId(id) });
    return Response.json({ success: true, data: transaction });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) return Response.json({ success: false, error: "Dados do lançamento inválidos." }, { status: 400 });
    return Response.json({ success: false, error: "Erro ao atualizar o lançamento." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = await getTransactionId(context);
  if (!id) return Response.json({ success: false, error: "ID inválido." }, { status: 400 });
  try {
    await import("@/lib/mongodb").then(({ connectDB }) => connectDB());
    const deleted = await Transaction.collection.deleteOne({ _id: new mongoose.Types.ObjectId(id) });
    if (!deleted.deletedCount) return Response.json({ success: false, error: "Lançamento não encontrado." }, { status: 404 });
    return Response.json({ success: true });
  } catch {
    return Response.json({ success: false, error: "Erro ao excluir o lançamento." }, { status: 500 });
  }
}
