import mongoose from "mongoose";

import BankAccount from "@/models/BankAccount";
import Transaction from "@/models/Transaction";
import {
  FinancialValidationError,
  validateBankAccountReferences,
} from "@/lib/financial-validation";

export const runtime = "nodejs";

const FinancialBankAccount = BankAccount as unknown as mongoose.Model<
  Record<string, unknown>
>;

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
  bankAccountId?: string;
};

function oppositeTransactionType(type?: string) {
  if (type === "Receita") return "Despesa";
  if (type === "Despesa") return "Receita";
  return undefined;
}

function sharedDescriptionWords(first: string, second: string) {
  const words = (value: string) =>
    new Set(
      value
        .toLocaleLowerCase("pt-BR")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length >= 3),
    );
  const secondWords = words(second);
  return [...words(first)].filter((word) => secondWords.has(word)).length;
}

async function detectTransfer(
  transaction: mongoose.HydratedDocument<unknown>,
  bankAccountId: string,
) {
  const oppositeType = oppositeTransactionType(String(transaction.get("tipo")));
  const date = transaction.get("dataPagamento") as Date | undefined;
  if (!oppositeType || !date) return false;
  const start = new Date(date);
  start.setUTCDate(start.getUTCDate() - 3);
  const end = new Date(date);
  end.setUTCDate(end.getUTCDate() + 3);
  const accountObjectId = new mongoose.Types.ObjectId(bankAccountId);
  const candidates = await Transaction.find()
    .where("_id")
    .ne(transaction._id)
    .where("bankAccountId")
    .ne(accountObjectId)
    .where("valor")
    .equals(transaction.get("valor"))
    .where("tipo")
    .equals(oppositeType)
    .where("transferenciaComId")
    .exists(false)
    .where("dataPagamento")
    .gte(start as never)
    .lte(end as never)
    .sort({ dataPagamento: 1 })
    .limit(10);
  const candidate = candidates.find(
    (item) =>
      sharedDescriptionWords(
        String(transaction.get("descricao")),
        item.descricao,
      ) > 0,
  );
  if (!candidate) return false;
  await Promise.all([
    Transaction.updateOne(
      { _id: transaction._id },
      {
        $set: {
          tipo: "Transferencia",
          bankAccountDestinoId: candidate.bankAccountId,
          transferenciaComId: candidate._id,
        },
      },
    ),
    Transaction.updateOne(
      { _id: candidate._id },
      {
        $set: {
          tipo: "Transferencia",
          bankAccountDestinoId: transaction.get("bankAccountId"),
          transferenciaComId: transaction._id,
        },
      },
    ),
  ]);
  return true;
}

function validDate(value?: string) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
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
    return Response.json(
      { success: false, error: "JSON inválido" },
      { status: 400 },
    );
  }

  const rows =
    body && typeof body === "object" && "rows" in body
      ? (body as { rows?: unknown }).rows
      : undefined;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 1000) {
    return Response.json(
      { success: false, error: "Envie entre 1 e 1.000 linhas para importar." },
      { status: 400 },
    );
  }
  const bankAccountId =
    body && typeof body === "object" && "bankAccountId" in body
      ? (body as { bankAccountId?: unknown }).bankAccountId
      : undefined;
  if (bankAccountId && !mongoose.isObjectIdOrHexString(String(bankAccountId))) {
    return Response.json(
      { success: false, error: "Conta bancária inválida." },
      { status: 400 },
    );
  }

  const normalizedRows = rows.map((row) => {
    const value =
      row && typeof row === "object" ? (row as Record<string, unknown>) : {};
    return {
      ...value,
      descricao:
        typeof value.descricao === "string" ? value.descricao.trim() : "",
      valor:
        typeof value.valor === "number" ? value.valor : Number(value.valor),
    } as ImportRow;
  });

  const invalidRow = normalizedRows.findIndex((row) => !validateRow(row));
  if (invalidRow >= 0) {
    return Response.json(
      {
        success: false,
        error: `A linha ${invalidRow + 1} contém dados inválidos.`,
      },
      { status: 400 },
    );
  }

  try {
    await import("@/lib/mongodb").then(({ connectDB }) => connectDB());
    await validateBankAccountReferences(
      [bankAccountId ? String(bankAccountId) : undefined],
      async (id) =>
        (await FinancialBankAccount.findById(id)
          .select("_id ativo")
          .lean()) as {
          _id: unknown;
          ativo?: boolean;
        } | null,
    );
    const created = await Promise.all(
      normalizedRows.map(async (row) => {
        const transaction = new Transaction({
          ...row,
          origem: row.observacoes?.toUpperCase().startsWith("OFX:")
            ? "OFX"
            : "CSV",
          bankAccountId: bankAccountId || undefined,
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
    const detectedTransfers = bankAccountId
      ? (
          await Promise.all(
            created
              .filter((transaction) => transaction.origem === "OFX")
              .map((transaction) =>
                detectTransfer(transaction, String(bankAccountId)),
              ),
          )
        ).filter(Boolean).length
      : 0;
    return Response.json(
      { success: true, count: created.length, detectedTransfers },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof FinancialValidationError) {
      return Response.json(
        { success: false, error: error.message },
        { status: error.status },
      );
    }
    if (error instanceof mongoose.Error.ValidationError) {
      return Response.json(
        { success: false, error: "Dados inválidos para importação." },
        { status: 400 },
      );
    }
    return Response.json(
      { success: false, error: "Erro ao importar os lançamentos." },
      { status: 500 },
    );
  }
}
