import mongoose from "mongoose";

import Transaction from "@/models/Transaction";

export const runtime = "nodejs";

function isValidOptionalDate(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export async function GET() {
  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();

    const transactions = await Transaction.find()
      .sort({ createdAt: -1 })
      .lean();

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

  if (
    typeof descricao !== "string" ||
    !descricao.trim() ||
    descricao.trim().length > 500 ||
    typeof valor !== "number" ||
    !Number.isFinite(valor) ||
    valor <= 0 ||
    ![
      "Receita",
      "Despesa",
      "Transferencia",
      "Emprestimo",
      "Investimento",
    ].includes(String(tipo)) ||
    !["Pago", "Aberto", "Vencido"].includes(String(status)) ||
    !isValidOptionalDate(dataVencimento) ||
    !isValidOptionalDate(dataPagamento)
  ) {
    return Response.json(
      {
        success: false,
        error:
          "Informe tipo, status, descrição, valor positivo e datas válidos.",
      },
      { status: 400 },
    );
  }

  try {
    const transaction = new Transaction({
      tipo,
      descricao: descricao.trim(),
      fornecedor,
      centroCusto,
      planoContas,
      formaPagamento,
      valor,
      status,
      dataVencimento: dataVencimento || undefined,
      dataPagamento: dataPagamento || undefined,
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
