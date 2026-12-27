import mongoose from "mongoose";

import BankAccount from "@/models/BankAccount";
import Transaction, { type TransactionData } from "@/models/Transaction";
import {
  FinancialValidationError,
  validateTransactionAccounts,
  validateTransactionData,
  normalizeManualEntry,
} from "@/lib/financial-validation";
import { civilDateToUtcDate } from "@/lib/financial-date";
import {
  isReciprocalTransferPair,
  isTransferPairDeletionSafe,
  isSourceTransferMovement,
} from "@/lib/transfer-integrity";
import { requireAuthenticated } from "@/lib/auth";
import {
  featureDisabledResponse,
  isMvpFeatureEnabled,
} from "@/lib/mvp-features";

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
  "tipoDespesa",
  "operacao",
  "totalPagar",
  "totalReceber",
  "semana",
  "valor",
  "status",
  "dataVencimento",
  "dataPagamento",
  "dataRecebimento",
  "observacoes",
  "origem",
  "conciliacaoStatus",
  "conciliadoEm",
  "conciliadoComId",
  "bankAccountId",
  "bankAccountDestinoId",
  "transferenciaComId",
  "revisaoClassificacao",
  "revisaoClassificacaoMotivo",
  "revisaoClassificacaoEm",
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

function transferConflict() {
  return Response.json(
    {
      success: false,
      error: "A transferência relacionada está inconsistente ou indisponível.",
    },
    { status: 409 },
  );
}

class TransferConflictError extends Error {}

export async function GET(_request: Request, { params }: RouteContext) {
  const unauthorized = await requireAuthenticated(_request);
  if (unauthorized) return unauthorized;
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
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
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
  const updateInput = body as Record<string, unknown>;
  if (
    !isMvpFeatureEnabled("transferencias") &&
    (updateInput.tipo === "Transferencia" ||
      updateInput.bankAccountDestinoId ||
      updateInput.transferenciaComId)
  ) {
    return featureDisabledResponse();
  }
  if (
    !isMvpFeatureEnabled("conciliacao") &&
    ("conciliacaoStatus" in updateInput ||
      "conciliadoEm" in updateInput ||
      "conciliadoComId" in updateInput)
  ) {
    return featureDisabledResponse();
  }

  let input = body as Record<string, unknown>;
  if (!editableFields.some((field) => Object.hasOwn(input, field))) {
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

    if (Object.hasOwn(input, "totalPagar") || Object.hasOwn(input, "totalReceber")) {
      const status = input.status ?? (current.status === "Vencido" ? "Atrasado" : current.status);
      const normalized = normalizeManualEntry({ ...current, ...input, status });
      input = {
        ...input,
        totalPagar: normalized.totalPagar,
        totalReceber: normalized.totalReceber,
        tipo: normalized.tipo,
        valor: normalized.valor,
        status: normalized.status,
      };
    }
    const updates = Object.fromEntries(
      editableFields
        .filter((field) => Object.hasOwn(input, field))
        .map((field) => [field, input[field]]),
    );

    const counterpart = current.transferenciaComId
      ? await TransactionModel.findById(current.transferenciaComId).lean()
      : null;
    if (
      current.transferenciaComId &&
      (!counterpart || !isReciprocalTransferPair(current, counterpart))
    ) {
      return transferConflict();
    }
    const currentIsSource = counterpart
      ? isSourceTransferMovement(current, counterpart)
      : true;
    const validationBase =
      counterpart && !currentIsSource
        ? {
            ...current,
            bankAccountId: counterpart.bankAccountId,
            bankAccountDestinoId: current.bankAccountId,
          }
        : current;
    const validationUpdates = { ...updates };
    if (
      counterpart &&
      !currentIsSource &&
      (Object.hasOwn(updates, "bankAccountId") ||
        Object.hasOwn(updates, "bankAccountDestinoId"))
    ) {
      validationUpdates.bankAccountDestinoId = Object.hasOwn(
        updates,
        "bankAccountId",
      )
        ? updates.bankAccountId
        : updates.bankAccountDestinoId;
      delete validationUpdates.bankAccountId;
    }
    const merged = { ...validationBase, ...validationUpdates };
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
    if (Object.hasOwn(normalizedUpdates, "dataVencimento"))
      normalizedUpdates.dataVencimento = civilDateToUtcDate(
        validated.dataVencimento,
      );
    if (Object.hasOwn(normalizedUpdates, "dataPagamento"))
      normalizedUpdates.dataPagamento = civilDateToUtcDate(
        validated.dataPagamento,
      );
    if (Object.hasOwn(normalizedUpdates, "dataRecebimento"))
      normalizedUpdates.dataRecebimento = civilDateToUtcDate(validated.dataRecebimento);

    if (current.transferenciaComId) {
      if (
        Object.hasOwn(updates, "transferenciaComId") &&
        String(validated.transferenciaComId) !==
          String(current.transferenciaComId)
      ) {
        return transferConflict();
      }
      if (validated.tipo !== "Transferencia") return transferConflict();
    }

    if (counterpart) {
      const session = await mongoose.startSession();
      try {
        if (!currentIsSource) {
          if (
            Object.hasOwn(updates, "bankAccountId") ||
            Object.hasOwn(updates, "bankAccountDestinoId")
          )
            normalizedUpdates.bankAccountId = validated.bankAccountDestinoId;
          delete normalizedUpdates.bankAccountDestinoId;
        }
        let updated;
        await session.withTransaction(async () => {
          updated = await TransactionModel.findOneAndUpdate(
            { _id: id, transferenciaComId: counterpart._id },
            { $set: normalizedUpdates },
            { new: true, runValidators: true, session },
          );
          if (!updated) throw new TransferConflictError();

          const mirroredUpdates: Record<string, unknown> = {};
          const financialFields = [
            "tipo",
            "valor",
            "status",
            "dataVencimento",
            "dataPagamento",
            "bankAccountId",
            "bankAccountDestinoId",
          ];
          if (financialFields.some((field) => Object.hasOwn(updates, field))) {
            mirroredUpdates.tipo = "Transferencia";
            mirroredUpdates.valor = validated.valor;
            mirroredUpdates.status = validated.status;
            if (Object.hasOwn(updates, "dataVencimento"))
              mirroredUpdates.dataVencimento = validated.dataVencimento;
            if (Object.hasOwn(updates, "dataPagamento"))
              mirroredUpdates.dataPagamento = validated.dataPagamento;
            if (currentIsSource) {
              mirroredUpdates.bankAccountId = validated.bankAccountDestinoId;
            } else {
              mirroredUpdates.bankAccountId = validated.bankAccountId;
              mirroredUpdates.bankAccountDestinoId =
                validated.bankAccountDestinoId;
            }
          }
          if (Object.keys(mirroredUpdates).length > 0) {
            const mirroredUpdate: {
              $set: Record<string, unknown>;
              $unset?: Record<string, string>;
            } = { $set: mirroredUpdates };
            if (currentIsSource) {
              mirroredUpdate.$unset = { bankAccountDestinoId: "" };
            }
            const mirrored = await TransactionModel.findOneAndUpdate(
              { _id: counterpart._id, transferenciaComId: id },
              mirroredUpdate,
              { new: true, runValidators: true, session },
            );
            if (!mirrored) throw new TransferConflictError();
          }
        });
        if (!updated) return transferConflict();
        return Response.json({ success: true, data: updated });
      } finally {
        await session.endSession();
      }
    }

    const transaction = await TransactionModel.findByIdAndUpdate(
      id,
      { $set: normalizedUpdates },
      { new: true, runValidators: true },
    );
    if (!transaction) return notFound();

    return Response.json({ success: true, data: transaction });
  } catch (error) {
    if (error instanceof TransferConflictError) return transferConflict();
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
  const unauthorized = await requireAuthenticated(_request);
  if (unauthorized) return unauthorized;
  const { id } = await params;
  if (!mongoose.isObjectIdOrHexString(id)) return invalidId();

  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const transaction = await TransactionModel.findById(id).lean();
    if (!transaction) return notFound();

    if (transaction.transferenciaComId) {
      const counterpart = await TransactionModel.findById(
        transaction.transferenciaComId,
      ).lean();
      if (!counterpart || !isReciprocalTransferPair(transaction, counterpart))
        return transferConflict();
      if (!isTransferPairDeletionSafe(transaction, counterpart))
        return Response.json(
          {
            success: false,
            error:
              "Desconcilie a transferência e preserve os movimentos importados antes de removê-la.",
          },
          { status: 409 },
        );

      const session = await mongoose.startSession();
      try {
        let deleted = false;
        await session.withTransaction(async () => {
          const result = await TransactionModel.deleteOne(
            { _id: id, transferenciaComId: counterpart._id },
            { session },
          );
          if (result.deletedCount !== 1) throw new TransferConflictError();
          const counterpartResult = await TransactionModel.deleteOne(
            { _id: counterpart._id, transferenciaComId: id },
            { session },
          );
          if (counterpartResult.deletedCount !== 1)
            throw new TransferConflictError();
          deleted = true;
        });
        if (!deleted) return transferConflict();
        return Response.json({
          success: true,
          message: "Lançamentos removidos",
        });
      } finally {
        await session.endSession();
      }
    }

    await TransactionModel.deleteOne({ _id: id });

    return Response.json({ success: true, message: "Lançamento removido" });
  } catch (error) {
    if (error instanceof TransferConflictError) return transferConflict();
    return Response.json(
      { success: false, error: "Erro ao remover lançamento" },
      { status: 500 },
    );
  }
}
