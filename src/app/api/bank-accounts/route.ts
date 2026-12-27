import mongoose from "mongoose";

import BankAccount from "@/models/BankAccount";
import Transaction from "@/models/Transaction";
import { isCanonicalTransfer } from "@/lib/transfer-integrity";
import {
  addCents,
  fromCents,
  parseMoneyInput,
  subtractCents,
  tryToCents,
} from "@/lib/money";
import { requireAuthenticated } from "@/lib/auth";
import { manualBankBalanceDelta } from "@/lib/manual-bank-movement";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const accounts = await BankAccount.find()
      .where("ativo")
      .equals(true)
      .sort({ banco: 1, nome: 1 })
      .lean();
    const accountIds = accounts.map((account) => account._id);
    const TransactionModel = Transaction as unknown as mongoose.Model<
      Record<string, unknown>
    >;
    const transactions = accountIds.length
      ? await TransactionModel.find({
          $or: [
            { bankAccountId: { $in: accountIds } },
            { bankAccountDestinoId: { $in: accountIds } },
          ],
        })
          .select(
            "_id tipo status valor totalPagar totalReceber bankAccountId bankAccountDestinoId transferenciaComId dataPagamento dataRecebimento dataVencimento",
          )
          .lean()
      : [];
    const balances = new Map<string, number | null>(
      accounts.map((account) => [
        String(account._id),
        tryToCents(Number(account.saldoInicial || 0)),
      ]),
    );
    for (const transaction of transactions) {
      if (!isCanonicalTransfer(transaction, transactions)) continue;
      const sourceId = transaction.bankAccountId
        ? String(transaction.bankAccountId)
        : "";
      const destinationId = transaction.bankAccountDestinoId
        ? String(transaction.bankAccountDestinoId)
        : "";
      if (transaction.totalPagar != null || transaction.totalReceber != null) {
        const current = balances.get(sourceId);
        if (current === null || current === undefined) continue;
        const delta = manualBankBalanceDelta({
          totalPagar: transaction.totalPagar,
          totalReceber: transaction.totalReceber,
          dataPagamento: transaction.dataPagamento,
          dataRecebimento: transaction.dataRecebimento,
        });
        if (delta === null) continue;
        balances.set(sourceId, addCents(current, delta));
        continue;
      }
      if (!transaction.dataPagamento) continue;
      const value = tryToCents(Number(transaction.valor || 0));
      if (value === null) continue;
      if (transaction.tipo === "Receita" && sourceId) {
        const current = balances.get(sourceId);
        if (current !== null && current !== undefined)
          balances.set(sourceId, addCents(current, value));
      } else if (transaction.tipo === "Despesa" && sourceId) {
        const current = balances.get(sourceId);
        if (current === null || current === undefined) continue;
        balances.set(sourceId, subtractCents(current, value));
      } else if (transaction.tipo === "Transferencia") {
        if (
          sourceId &&
          balances.get(sourceId) !== null &&
          balances.get(sourceId) !== undefined
        )
          balances.set(sourceId, subtractCents(balances.get(sourceId)!, value));
        if (
          destinationId &&
          balances.get(destinationId) !== null &&
          balances.get(destinationId) !== undefined
        ) {
          balances.set(
            destinationId,
            addCents(balances.get(destinationId)!, value),
          );
        }
      }
    }
    const data = accounts.map((account) => ({
      ...account,
      saldoAtual:
        balances.get(String(account._id)) === null
          ? null
          : fromCents(balances.get(String(account._id)) || 0),
    }));
    return Response.json({
      success: true,
      count: data.length,
      data,
    });
  } catch {
    return Response.json(
      { success: false, error: "Erro ao buscar contas bancárias" },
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
      { success: false, error: "Dados da conta inválidos" },
      { status: 400 },
    );
  }
  const input = body as Record<string, unknown>;
  const banco = typeof input.banco === "string" ? input.banco.trim() : "";
  const nome = typeof input.nome === "string" ? input.nome.trim() : "";
  const numero = typeof input.numero === "string" ? input.numero.trim() : "";
  let saldoInicial = 0;
  try {
    saldoInicial = parseMoneyInput(input.saldoInicial ?? 0);
  } catch {
    saldoInicial = Number.NaN;
  }
  if (!banco || !nome || !numero || !Number.isFinite(saldoInicial)) {
    return Response.json(
      {
        success: false,
        error: "Informe banco, nome, número e saldo inicial válidos.",
      },
      { status: 400 },
    );
  }

  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const account = await BankAccount.create({
      banco,
      codigoBanco:
        typeof input.codigoBanco === "string" ? input.codigoBanco : undefined,
      nome,
      agencia: typeof input.agencia === "string" ? input.agencia : undefined,
      numero,
      tipo:
        input.tipo === "Corrente" ||
        input.tipo === "Poupança" ||
        input.tipo === "Investimento"
          ? input.tipo
          : undefined,
      saldoInicial,
    });
    return Response.json({ success: true, data: account }, { status: 201 });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      return Response.json(
        { success: false, error: "Dados da conta inválidos" },
        { status: 400 },
      );
    }
    return Response.json(
      { success: false, error: "Erro ao salvar conta bancária" },
      { status: 500 },
    );
  }
}
