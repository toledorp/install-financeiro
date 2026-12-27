import mongoose from "mongoose";
import { MoneyValidationError, toCents } from "./money.ts";

export const transactionTypes = [
  "Receita",
  "Despesa",
  "Transferencia",
  "Emprestimo",
  "Investimento",
] as const;

export const transactionStatuses = ["Pago", "Aberto", "Vencido"] as const;

// The manual spreadsheet-style entry has two independent monetary columns.
export function normalizeManualEntry(input: Record<string, unknown>) {
  const pagar =
    input.totalPagar === null || input.totalPagar === undefined
      ? 0
      : input.totalPagar;
  const receber =
    input.totalReceber === null || input.totalReceber === undefined
      ? 0
      : input.totalReceber;
  for (const value of [pagar, receber]) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
      invalid("Informe valores monetários não negativos.");
    try {
      toCents(value);
    } catch {
      invalid(
        "Informe valores monetários válidos com até duas casas decimais.",
      );
    }
  }
  if ((pagar as number) === 0 && (receber as number) === 0)
    invalid("Informe um valor a pagar ou a receber.");
  if (
    !Number.isInteger(input.semana) ||
    Number(input.semana) < 1 ||
    Number(input.semana) > 5
  )
    invalid("Informe uma semana de 1 a 5.");
  if (input.status !== "Pago" && input.status !== "Atrasado")
    invalid("Selecione a situação Pago ou Atrasado.");
  return {
    ...input,
    totalPagar: pagar,
    totalReceber: receber,
    tipo: (pagar as number) > 0 ? "Despesa" : "Receita",
    valor: (pagar as number) || receber,
    status: input.status === "Atrasado" ? "Vencido" : "Pago",
  };
}

export type TransactionType = (typeof transactionTypes)[number];
export type TransactionStatus = (typeof transactionStatuses)[number];

export type ValidatedTransaction = {
  tipo: TransactionType;
  status: TransactionStatus;
  descricao: string;
  valor: number;
  dataVencimento?: unknown;
  dataPagamento?: unknown;
  dataRecebimento?: unknown;
  operacao?: string | null;
  observacoes?: string | null;
  bankAccountId?: string | null;
  bankAccountDestinoId?: string | null;
  conciliadoComId?: string | null;
  transferenciaComId?: string | null;
};

export type FinancialAccount = {
  _id: unknown;
  ativo?: boolean;
};

export type AccountLookup = (
  id: string,
) => Promise<FinancialAccount | null | undefined>;

type ValidationStatus = 400 | 404 | 409;

export class FinancialValidationError extends Error {
  readonly status: ValidationStatus;

  constructor(message: string, status: ValidationStatus) {
    super(message);
    this.name = "FinancialValidationError";
    this.status = status;
  }
}

function invalid(message: string): never {
  throw new FinancialValidationError(message, 400);
}

function normalizeId(value: unknown, field: string) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;

  const id = String(value);
  if (!mongoose.isObjectIdOrHexString(id)) {
    invalid(`${field} inválido.`);
  }
  return id;
}

function validateDate(value: unknown, field: string) {
  if (value === undefined || value === null || value === "") return value;

  if (value instanceof Date) {
    if (!Number.isNaN(value.getTime())) return value;
    invalid(`${field} inválida.`);
  }

  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    invalid(`${field} inválida.`);
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    invalid(`${field} inválida.`);
  }
  return value;
}

export function validateTransactionData(input: unknown): ValidatedTransaction {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    invalid("Dados do lançamento inválidos.");
  }

  const data = input as Record<string, unknown>;
  const tipo = data.tipo;
  const status = data.status;
  const descricao =
    typeof data.descricao === "string" ? data.descricao.trim() : "";
  const valor = data.valor;

  for (const field of ["operacao", "observacoes"] as const) {
    if (data[field] != null && typeof data[field] !== "string") {
      invalid(`O campo ${field} deve ser texto.`);
    }
  }

  if (!transactionTypes.includes(tipo as TransactionType)) {
    invalid("Tipo de lançamento inválido.");
  }
  if (!transactionStatuses.includes(status as TransactionStatus)) {
    invalid("Status de lançamento inválido.");
  }
  if (!descricao || descricao.length > 500) {
    invalid("Descrição do lançamento inválida.");
  }
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
    invalid("O valor deve ser numérico, finito e positivo.");
  }

  const bankAccountId = normalizeId(data.bankAccountId, "Conta bancária");
  const bankAccountDestinoId = normalizeId(
    data.bankAccountDestinoId,
    "Conta bancária de destino",
  );
  const conciliadoComId = normalizeId(
    data.conciliadoComId,
    "Lançamento conciliado",
  );
  const transferenciaComId = normalizeId(
    data.transferenciaComId,
    "Transferência relacionada",
  );

  try {
    toCents(valor);
  } catch (error) {
    if (error instanceof MoneyValidationError) invalid(error.message);
    throw error;
  }

  if (tipo === "Transferencia") {
    if (!bankAccountId)
      invalid("Transferências precisam de uma conta de origem.");
    if (!bankAccountDestinoId)
      invalid("Transferências precisam de uma conta de destino.");
    if (bankAccountId === bankAccountDestinoId) {
      invalid("A origem e o destino da transferência devem ser diferentes.");
    }
  } else if (bankAccountDestinoId) {
    invalid("A conta de destino só pode ser usada em transferências.");
  }

  return {
    tipo: tipo as TransactionType,
    status: status as TransactionStatus,
    descricao,
    valor,
    dataVencimento: validateDate(data.dataVencimento, "Data de vencimento"),
    dataPagamento: validateDate(data.dataPagamento, "Data de pagamento"),
    dataRecebimento: validateDate(data.dataRecebimento, "Data de recebimento"),
    operacao: data.operacao as string | null | undefined,
    observacoes: data.observacoes as string | null | undefined,
    bankAccountId,
    bankAccountDestinoId,
    conciliadoComId,
    transferenciaComId,
  };
}

export async function validateBankAccountReferences(
  ids: Array<string | null | undefined>,
  lookup: AccountLookup,
  existingIds: Array<string | null | undefined> = [],
) {
  const historicalIds = new Set(
    existingIds.filter((id): id is string => Boolean(id)),
  );
  const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))];

  for (const id of uniqueIds) {
    const account = await lookup(id);
    if (!account) {
      throw new FinancialValidationError("Conta bancária não encontrada.", 404);
    }

    // Existing links may remain when an account was later deactivated. A new
    // link must always target an active account.
    if (account.ativo === false && !historicalIds.has(id)) {
      throw new FinancialValidationError(
        "A conta bancária está inativa para novos lançamentos.",
        409,
      );
    }
  }
}

export async function validateTransactionAccounts(
  transaction: ValidatedTransaction,
  lookup: AccountLookup,
  existingIds: Array<string | null | undefined> = [],
) {
  await validateBankAccountReferences(
    [transaction.bankAccountId, transaction.bankAccountDestinoId],
    lookup,
    existingIds,
  );
}
