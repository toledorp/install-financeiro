import mongoose from "mongoose";

import Transaction from "@/models/Transaction";

export const runtime = "nodejs";

export async function GET() {
  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();

    const transactions = await Transaction.find().sort({ createdAt: -1 }).lean();

    return Response.json({
      success: true,
      count: transactions.length,
      data: transactions,
    });
  } catch {
    return Response.json(
      { success: false, error: "Erro ao buscar lançamentos" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { success: false, error: "JSON inválido" },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json(
      { success: false, error: "Dados do lançamento inválidos" },
      { status: 400 },
    );
  }

  const {
    tipo,
    descricao,
    fornecedor,
    centroCusto,
    planoContas,
    formaPagamento,
    valor,
    status,
    dataVencimento,
    dataPagamento,
    observacoes,
  } = body as Record<string, unknown>;

  try {
    const transaction = new Transaction({
      tipo,
      descricao,
      fornecedor,
      centroCusto,
      planoContas,
      formaPagamento,
      valor,
      status,
      dataVencimento,
      dataPagamento,
      observacoes,
    });
    await transaction.validate();

    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    await transaction.save();

    return Response.json({ success: true, data: transaction }, { status: 201 });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      return Response.json(
        { success: false, error: "Dados do lançamento inválidos" },
        { status: 400 },
      );
    }

    return Response.json(
      { success: false, error: "Erro ao salvar o lançamento" },
      { status: 500 },
    );
  }
}