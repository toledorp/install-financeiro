import mongoose from "mongoose";

import BankAccount from "@/models/BankAccount";
import Transaction from "@/models/Transaction";
import {
  FinancialValidationError,
  validateTransactionAccounts,
  validateTransactionData,
  normalizeManualEntry,
} from "@/lib/financial-validation";
import { civilDateToUtcDate } from "@/lib/financial-date";
import { requireAuthenticated } from "@/lib/auth";
import {
  featureDisabledResponse,
  isMvpFeatureEnabled,
} from "@/lib/mvp-features";

export const runtime = "nodejs";

const FinancialBankAccount = BankAccount as unknown as mongoose.Model<
  Record<string, unknown>
>;

export async function GET(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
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
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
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

  let input = body as Record<string, unknown>;
  try {
    if (
      Object.hasOwn(input, "totalPagar") ||
      Object.hasOwn(input, "totalReceber")
    )
      input = normalizeManualEntry(input);
  } catch (error) {
    if (error instanceof FinancialValidationError)
      return Response.json(
        { success: false, error: error.message },
        { status: error.status },
      );
    throw error;
  }
  if (
    !isMvpFeatureEnabled("transferencias") &&
    (input.tipo === "Transferencia" ||
      input.bankAccountDestinoId ||
      input.transferenciaComId)
  ) {
    return featureDisabledResponse();
  }

  const { fornecedor, centroCusto, planoContas, formaPagamento } =
    input;

  try {
    const validated = validateTransactionData(input);
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    await validateTransactionAccounts(
      validated,
      async (id) =>
        (await FinancialBankAccount.findById(id)
          .select("_id ativo")
          .lean()) as {
          _id: unknown;
          ativo?: boolean;
        } | null,
    );

    const transaction = new Transaction({
      tipo: validated.tipo,
      descricao: validated.descricao,
      fornecedor,
      centroCusto,
      planoContas,
      formaPagamento,
      tipoDespesa: input.tipoDespesa,
      operacao: validated.operacao,
      totalPagar: input.totalPagar,
      totalReceber: input.totalReceber,
      semana: input.semana,
      valor: validated.valor,
      status: validated.status,
      dataVencimento: civilDateToUtcDate(validated.dataVencimento),
      dataPagamento: civilDateToUtcDate(validated.dataPagamento),
      dataRecebimento: civilDateToUtcDate(validated.dataRecebimento),
      observacoes: validated.observacoes,
      bankAccountId: validated.bankAccountId || undefined,
      bankAccountDestinoId: validated.bankAccountDestinoId || undefined,
    });
    await transaction.validate();
    await transaction.save();

    return Response.json({ success: true, data: transaction }, { status: 201 });
  } catch (error) {
    console.error("[api/transactions POST] request failed", error);
    if (error instanceof FinancialValidationError) {
      return Response.json(
        { success: false, error: error.message },
        { status: error.status },
      );
    }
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
