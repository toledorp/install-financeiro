import mongoose from "mongoose";

import BankAccount from "@/models/BankAccount";
import Transaction from "@/models/Transaction";
import {
  FinancialValidationError,
  validateBankAccountReferences,
} from "@/lib/financial-validation";
import {
  linkTransferPair,
  selectTransferCandidate,
  TransferLinkConflictError,
  type TransferCandidate,
} from "@/lib/transfer-integrity";
import { civilDateToUtcDate, isValidCivilDate } from "@/lib/financial-date";
import { parseMoneyInput } from "@/lib/money";
import { requireAuthenticated } from "@/lib/auth";
import {
  featureDisabledResponse,
  isMvpFeatureEnabled,
} from "@/lib/mvp-features";
import { buildImportFingerprint } from "@/lib/import-validation";
import {
  classifyImportForReview,
  extractBankReference,
} from "@/lib/import-review";

export const runtime = "nodejs";

const FinancialBankAccount = BankAccount as unknown as mongoose.Model<
  Record<string, unknown>
>;
const FinancialTransaction = Transaction as unknown as mongoose.Model<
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
  dataRecebimento?: string;
  observacoes?: string;
  referencia?: string;
  dataMovimento?: string;
  origem?: "CSV" | "OFX";
  sourceRow?: number;
};

function isDuplicateKeyError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function importResultMessage(
  count: number,
  duplicates: number[],
  failures: Array<{ line: number; error: string }>,
) {
  const duplicateText = duplicates.length
    ? `Linhas duplicadas: ${duplicates.join(", ")}.`
    : "Nenhuma linha duplicada.";
  const failureText = failures.length
    ? `Falhas: ${failures.map((item) => (item.line > 0 ? `linha ${item.line}: ${item.error}` : item.error)).join(" ")}`
    : "Nenhuma falha.";
  return `Importação parcial: ${count} linha(s) gravada(s). ${duplicateText} ${failureText}`;
}

function oppositeTransactionType(type?: string) {
  if (type === "Receita") return "Despesa";
  if (type === "Despesa") return "Receita";
  return undefined;
}

async function detectTransfer(
  transaction: mongoose.HydratedDocument<unknown>,
  bankAccountId: string,
  ownAccountIds: string[],
) {
  const oppositeType = oppositeTransactionType(String(transaction.get("tipo")));
  const date = (transaction.get("dataPagamento") ||
    transaction.get("dataVencimento")) as Date | undefined;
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
    .where("bankAccountId")
    .in(ownAccountIds)
    .where("valor")
    .equals(transaction.get("valor"))
    .where("tipo")
    .equals(oppositeType)
    .where("transferenciaComId")
    .exists(false)
    .or([
      { dataPagamento: { $gte: start, $lte: end } },
      { dataVencimento: { $gte: start, $lte: end } },
    ])
    .sort({ dataPagamento: 1 });
  const source: TransferCandidate = {
    _id: transaction._id,
    tipo: String(transaction.get("tipo")),
    status: String(transaction.get("status")),
    valor: Number(transaction.get("valor")),
    descricao: String(transaction.get("descricao")),
    bankAccountId: transaction.get("bankAccountId"),
    dataPagamento: transaction.get("dataPagamento") as Date | undefined,
    dataVencimento: transaction.get("dataVencimento") as Date | undefined,
  };
  const selected = selectTransferCandidate(
    source,
    candidates.map((item) => ({
      _id: item._id,
      tipo: String(item.get("tipo")),
      status: String(item.get("status")),
      valor: Number(item.get("valor")),
      descricao: String(item.get("descricao")),
      bankAccountId: item.get("bankAccountId"),
      dataPagamento: item.get("dataPagamento") as Date | undefined,
      dataVencimento: item.get("dataVencimento") as Date | undefined,
    })),
  );
  if (!selected) return false;
  const candidate = candidates.find(
    (item) => String(item._id) === String(selected._id),
  );
  if (!candidate) return false;

  const session = await mongoose.startSession();
  try {
    try {
      const currentIsSource = String(transaction.get("tipo")) === "Despesa";
      const sourceMovement = currentIsSource ? transaction : candidate;
      const destinationMovement = currentIsSource ? candidate : transaction;
      return await linkTransferPair(
        Transaction as unknown as {
          updateOne: (
            filter: Record<string, unknown>,
            update: Record<string, unknown>,
            options: { session: unknown },
          ) => Promise<{ matchedCount: number }>;
        },
        session,
        sourceMovement._id,
        destinationMovement.get("bankAccountId"),
        destinationMovement._id,
      );
    } catch (error) {
      if (error instanceof TransferLinkConflictError) return false;
      throw error;
    }
  } finally {
    await session.endSession();
  }
}

function validDate(value?: string) {
  return !value || isValidCivilDate(value);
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
    validDate(row.dataPagamento) &&
    validDate(row.dataRecebimento) &&
    validDate(row.dataMovimento)
  );
}

export async function POST(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  if (!isMvpFeatureEnabled("importacao")) return featureDisabledResponse();
  let body: unknown;
  const created = [];
  const duplicates: number[] = [];
  const failures: Array<{ line: number; error: string }> = [];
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
  if (!bankAccountId) {
    return Response.json(
      {
        success: false,
        error: "Selecione uma conta bancária ativa antes de importar.",
      },
      { status: 400 },
    );
  }
  if (!mongoose.isObjectIdOrHexString(String(bankAccountId))) {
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
      valor: (() => {
        try {
          return parseMoneyInput(value.valor);
        } catch {
          return Number.NaN;
        }
      })(),
      origem: value.origem === "OFX" ? "OFX" : "CSV",
      referencia:
        typeof value.referencia === "string"
          ? value.referencia.trim()
          : extractBankReference(
              typeof value.observacoes === "string"
                ? value.observacoes
                : undefined,
            ),
      dataMovimento:
        typeof value.dataMovimento === "string"
          ? value.dataMovimento
          : undefined,
      sourceRow:
        typeof value.sourceRow === "number" &&
        Number.isInteger(value.sourceRow) &&
        value.sourceRow > 0
          ? value.sourceRow
          : undefined,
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
      [String(bankAccountId)],
      async (id) =>
        (await FinancialBankAccount.findById(id)
          .select("_id ativo")
          .lean()) as {
          _id: unknown;
          ativo?: boolean;
        } | null,
    );
    const ownAccounts = await FinancialBankAccount.find().select("_id").lean();
    const ownAccountIds = ownAccounts.map((account) => String(account._id));
    for (const [index, row] of normalizedRows.entries()) {
      try {
        const classification = classifyImportForReview({
          ...row,
          origem: row.origem,
        });
        const importFingerprint = buildImportFingerprint({
          bankAccountId: String(bankAccountId),
          origem: row.origem ?? "CSV",
          referencia: row.referencia,
          tipo: row.tipo,
          descricao: row.descricao,
          valor: row.valor,
          status: row.status,
          dataMovimento: row.dataMovimento,
          dataVencimento: row.dataVencimento,
          dataPagamento: row.dataPagamento,
          dataRecebimento: row.dataRecebimento,
          sourceRow: row.sourceRow,
        });
        const existing = await FinancialTransaction.findOne({
          importFingerprint,
        })
          .select("_id")
          .lean();
        if (existing) {
          duplicates.push(index + 1);
          continue;
        }
        const transaction = new Transaction({
          ...row,
          bankAccountId: String(bankAccountId),
          importFingerprint,
          revisaoClassificacao: classification.requiresReview,
          revisaoClassificacaoMotivo: classification.reason,
          dataMovimento: civilDateToUtcDate(row.dataMovimento),
          dataVencimento: civilDateToUtcDate(row.dataVencimento),
          dataPagamento: civilDateToUtcDate(row.dataPagamento),
          dataRecebimento: civilDateToUtcDate(row.dataRecebimento),
        });
        await transaction.validate();
        await transaction.save();
        created.push(transaction);
      } catch (error) {
        if (error instanceof mongoose.Error.ValidationError) {
          failures.push({
            line: index + 1,
            error: "Dados inválidos para esta linha.",
          });
        } else if (isDuplicateKeyError(error)) {
          duplicates.push(index + 1);
        } else {
          failures.push({
            line: index + 1,
            error: "Falha ao gravar esta linha.",
          });
        }
      }
    }
    let detectedTransfers = 0;
    try {
      detectedTransfers = (
        await Promise.all(
          created
            .filter((transaction) => transaction.origem === "OFX")
            .map((transaction) =>
              detectTransfer(transaction, String(bankAccountId), ownAccountIds),
            ),
        )
      ).filter(Boolean).length;
    } catch {
      failures.push({
        line: 0,
        error: "Falha ao concluir a análise de transferências após a gravação.",
      });
    }
    return Response.json(
      {
        success: failures.length === 0,
        count: created.length,
        duplicates,
        failures,
        detectedTransfers,
        summary: {
          gravadas: created.length,
          duplicadas: duplicates.length,
          falhas: failures.length,
        },
        message: failures.length
          ? "A importação foi parcialmente concluída; confira as linhas informadas."
          : duplicates.length
            ? "Importação concluída; linhas já importadas foram ignoradas."
            : undefined,
      },
      { status: failures.length ? 207 : 201 },
    );
  } catch (error) {
    if (created.length || duplicates.length || failures.length) {
      return Response.json(
        {
          success: false,
          count: created.length,
          duplicates,
          failures: failures.length
            ? failures
            : [{ line: 0, error: "Falha após o início da gravação." }],
          message: importResultMessage(
            created.length,
            duplicates,
            failures.length
              ? failures
              : [{ line: 0, error: "Falha após o início da gravação." }],
          ),
        },
        { status: 207 },
      );
    }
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
