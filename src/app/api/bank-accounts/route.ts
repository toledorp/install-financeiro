import mongoose from "mongoose";

import BankAccount from "@/models/BankAccount";
import Transaction from "@/models/Transaction";
import { isCanonicalTransfer } from "@/lib/transfer-integrity";

export const runtime = "nodejs";

export async function GET() {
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
            "_id tipo status valor bankAccountId bankAccountDestinoId transferenciaComId dataPagamento dataVencimento",
          )
          .lean()
      : [];
    const balances = new Map(
      accounts.map((account) => [
        String(account._id),
        Number(account.saldoInicial || 0),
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
      const value = Number(transaction.valor || 0);
      if (transaction.tipo === "Receita" && sourceId) {
        balances.set(sourceId, (balances.get(sourceId) || 0) + value);
      } else if (transaction.tipo === "Despesa" && sourceId) {
        balances.set(sourceId, (balances.get(sourceId) || 0) - value);
      } else if (transaction.tipo === "Transferencia") {
        if (sourceId)
          balances.set(sourceId, (balances.get(sourceId) || 0) - value);
        if (destinationId) {
          balances.set(
            destinationId,
            (balances.get(destinationId) || 0) + value,
          );
        }
      }
    }
    const data = accounts.map((account) => ({
      ...account,
      saldoAtual: balances.get(String(account._id)) || 0,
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
  const saldoInicial = Number(input.saldoInicial ?? 0);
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
