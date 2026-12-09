import mongoose from "mongoose";

import Transaction from "@/models/Transaction";

export const runtime = "nodejs";

const transactionTypes = [
  "Receita",
  "Despesa",
  "Transferencia",
  "Emprestimo",
  "Investimento",
] as const;
const transactionStatuses = ["Pago", "Aberto", "Vencido"] as const;
type TransactionType = (typeof transactionTypes)[number];
type TransactionStatus = (typeof transactionStatuses)[number];

type ImportRow = {
  tipo: TransactionType;
  descricao: string;
  fornecedor?: string;
  centroCusto?: string;
  planoContas?: string;
  formaPagamento?: string;
  valor: number;
  status: TransactionStatus;
  dataVencimento?: string;
  dataPagamento?: string;
  observacoes?: string;
};

function validDate(value?: string) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateRow(row: ImportRow) {
  return (
    transactionTypes.includes(row.tipo) &&
    transactionStatuses.includes(row.status) &&
    Boolean(row.descricao?.trim()) &&
    row.descricao.trim().length <= 500 &&
    Number.isFinite(row.valor) &&
    row.valor > 0 &&
    validDate(row.dataVencimento) &&
    validDate(row.dataPagamento)
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, error: "JSON inválido" }, { status: 400 });
  }

  const rows = body && typeof body === "object" && "rows" in body
    ? (body as { rows?: unknown }).rows
    : undefined;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 1000) {
    return Response.json(
      { success: false, error: "Envie entre 1 e 1.000 linhas para importar." },
      { status: 400 },
    );
  }

  const normalizedRows = rows.map((row) => {
    const value = row && typeof row === "object" ? row as Record<string, unknown> : {};
    return {
      ...value,
      descricao: typeof value.descricao === "string" ? value.descricao.trim() : "",
      valor: typeof value.valor === "number" ? value.valor : Number(value.valor),
    } as ImportRow;
  });

  const invalidRow = normalizedRows.findIndex((row) => !validateRow(row));
  if (invalidRow >= 0) {
    return Response.json(
      { success: false, error: `A linha ${invalidRow + 1} contém dados inválidos.` },
      { status: 400 },
    );
  }

  try {
    await import("@/lib/mongodb").then(({ connectDB }) => connectDB());
    const created = await Promise.all(
      normalizedRows.map(async (row) => {
        const transaction = new Transaction({
          ...row,
          dataVencimento: row.dataVencimento
            ? new Date(`${row.dataVencimento}T00:00:00.000Z`)
            : undefined,
          dataPagamento: row.dataPagamento
            ? new Date(`${row.dataPagamento}T00:00:00.000Z`)
            : undefined,
        });
        await transaction.validate();
        return transaction.save();
      }),
    );
    return Response.json({ success: true, count: created.length }, { status: 201 });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      return Response.json({ success: false, error: "Dados inválidos para importação." }, { status: 400 });
    }
    return Response.json({ success: false, error: "Erro ao importar os lançamentos." }, { status: 500 });
  }
}
