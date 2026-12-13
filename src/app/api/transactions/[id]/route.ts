import mongoose from "mongoose";

import BankAccount from "@/models/BankAccount";
import Transaction, { type TransactionData } from "@/models/Transaction";
import {
  FinancialValidationError,
  validateTransactionAccounts,
  validateTransactionData,
} from "@/lib/financial-validation";

export const runtime = "nodejs";

const FinancialBankAccount = BankAccount as unknown as mongoose.Model<
  Record<string, unknown>
>;

type RouteContext = { params: Promise<{ id: string }> };

const TransactionModel = Transaction as mongoose.Model<TransactionData>;

const editableFields = [
  "tipo",
  "descricao",
  "fornecedor",
  "centroCusto",
  "planoContas",
  "formaPagamento",
  "valor",
  "status",
  "dataVencimento",
  "dataPagamento",
  "observacoes",
  "origem",
  "conciliacaoStatus",
  "conciliadoEm",
  "conciliadoComId",
  "bankAccountId",
  "bankAccountDestinoId",
  "transferenciaComId",
] as const;

function invalidId() {
  return Response.json(
    { success: false, error: "ID de lançamento inválido" },
    { status: 400 },
  );
}

function notFound() {
  return Response.json(
    { success: false, error: "Lançamento não encontrado" },
    { status: 404 },
  );
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!mongoose.isObjectIdOrHexString(id)) return invalidId();

  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const transaction = await TransactionModel.findById(id);
    if (!transaction) return notFound();

    return Response.json({ success: true, data: transaction });
  } catch {
    return Response.json(
      { success: false, error: "Erro ao buscar lançamento" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!mongoose.isObjectIdOrHexString(id)) return invalidId();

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

  const input = body as Record<string, unknown>;
  const updates = Object.fromEntries(
    editableFields
      .filter((field) => Object.hasOwn(input, field))
      .map((field) => [field, input[field]]),
  );
  if (Object.keys(updates).length === 0) {
    return Response.json(
      { success: false, error: "Nenhum campo válido para atualizar" },
      { status: 400 },
    );
  }

  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const current = await TransactionModel.findById(id).lean();
    if (!current) return notFound();

    const merged = { ...current, ...updates };
    const validated = validateTransactionData(merged);
    await validateTransactionAccounts(
      validated,
      async (accountId) =>
        (await FinancialBankAccount.findById(accountId)
          .select("_id ativo")
          .lean()) as { _id: unknown; ativo?: boolean } | null,
      [current.bankAccountId, current.bankAccountDestinoId].map((accountId) =>
        accountId ? String(accountId) : accountId,
      ),
    );

    const normalizedUpdates = { ...updates };
    if (Object.hasOwn(normalizedUpdates, "descricao"))
      normalizedUpdates.descricao = validated.descricao;
    if (Object.hasOwn(normalizedUpdates, "valor"))
      normalizedUpdates.valor = validated.valor;
    if (Object.hasOwn(normalizedUpdates, "bankAccountId"))
      normalizedUpdates.bankAccountId = validated.bankAccountId;
    if (Object.hasOwn(normalizedUpdates, "bankAccountDestinoId"))
      normalizedUpdates.bankAccountDestinoId = validated.bankAccountDestinoId;
    if (Object.hasOwn(normalizedUpdates, "conciliadoComId"))
      normalizedUpdates.conciliadoComId = validated.conciliadoComId;
    if (Object.hasOwn(normalizedUpdates, "transferenciaComId"))
      normalizedUpdates.transferenciaComId = validated.transferenciaComId;

    const transaction = await TransactionModel.findByIdAndUpdate(
      id,
      { $set: normalizedUpdates },
      { new: true, runValidators: true },
    );
    if (!transaction) return notFound();

    return Response.json({ success: true, data: transaction });
  } catch (error) {
    if (error instanceof FinancialValidationError) {
      return Response.json(
        { success: false, error: error.message },
        { status: error.status },
      );
    }
    if (
      error instanceof mongoose.Error.ValidationError ||
      error instanceof mongoose.Error.CastError
    ) {
      return Response.json(
        { success: false, error: "Dados do lançamento inválidos" },
        { status: 400 },
      );
    }

    return Response.json(
      { success: false, error: "Erro ao atualizar lançamento" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!mongoose.isObjectIdOrHexString(id)) return invalidId();

  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const transaction = await TransactionModel.findByIdAndDelete(id);
    if (!transaction) return notFound();

    return Response.json({ success: true, message: "Lançamento removido" });
  } catch {
    return Response.json(
      { success: false, error: "Erro ao remover lançamento" },
      { status: 500 },
    );
  }
}
