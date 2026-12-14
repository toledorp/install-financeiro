import mongoose from "mongoose";
import { NextResponse } from "next/server";
import BankAccount from "@/models/BankAccount";
import Transaction from "@/models/Transaction";
import { parseMoneyInput } from "@/lib/money";
import { requireAuthenticated } from "@/lib/auth";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function validId(id: string) {
  return mongoose.isObjectIdOrHexString(id);
}

export async function GET(_request: Request, { params }: RouteContext) {
  const unauthorized = await requireAuthenticated(_request);
  if (unauthorized) return unauthorized;
  const { id } = await params;
  if (!validId(id))
    return NextResponse.json({ error: "Conta inválida." }, { status: 400 });
  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const account = await (
    BankAccount as unknown as mongoose.Model<Record<string, unknown>>
  )
    .findById(id)
    .lean();
  if (!account)
    return NextResponse.json(
      { error: "Conta não encontrada." },
      { status: 404 },
    );
  return NextResponse.json(account);
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const unauthorized = await requireAuthenticated(_request);
  if (unauthorized) return unauthorized;
  const { id } = await params;
  if (!validId(id))
    return NextResponse.json({ error: "Conta inválida." }, { status: 400 });

  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const linkedTransactions = await Transaction.countDocuments({
    $or: [{ bankAccountId: id }, { bankAccountDestinoId: id }],
  });

  if (linkedTransactions > 0) {
    return NextResponse.json(
      {
        error:
          "Não é possível excluir uma conta vinculada a lançamentos. Desative-a ou remova os vínculos primeiro.",
      },
      { status: 409 },
    );
  }

  const result = await BankAccount.deleteOne({ _id: id });
  if (result.deletedCount === 0)
    return NextResponse.json(
      { error: "Conta não encontrada." },
      { status: 404 },
    );

  return NextResponse.json({ success: true });
}

export async function PUT(request: Request, { params }: RouteContext) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  const { id } = await params;
  if (!validId(id))
    return NextResponse.json({ error: "Conta inválida." }, { status: 400 });

  const body = await request.json();
  const updates: Record<string, unknown> = {};
  for (const field of [
    "banco",
    "codigoBanco",
    "nome",
    "agencia",
    "numero",
    "tipo",
    "saldoInicial",
    "ativo",
  ]) {
    if (body[field] !== undefined) updates[field] = body[field];
  }
  for (const field of ["banco", "codigoBanco", "nome", "agencia", "numero"]) {
    if (updates[field] !== undefined && typeof updates[field] === "string")
      updates[field] = updates[field].trim();
  }
  if (!updates.banco || !updates.nome || !updates.numero) {
    return NextResponse.json(
      { error: "Informe banco, nome e número da conta." },
      { status: 400 },
    );
  }
  if (
    updates.saldoInicial !== undefined &&
    (() => {
      try {
        updates.saldoInicial = parseMoneyInput(updates.saldoInicial);
        return false;
      } catch {
        return true;
      }
    })()
  ) {
    return NextResponse.json(
      { error: "Saldo inicial inválido." },
      { status: 400 },
    );
  }

  const { connectDB } = await import("@/lib/mongodb");
  await connectDB();
  const account = await (
    BankAccount as unknown as mongoose.Model<Record<string, unknown>>
  )
    .findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true },
    )
    .lean();
  if (!account)
    return NextResponse.json(
      { error: "Conta não encontrada." },
      { status: 404 },
    );
  return NextResponse.json(account);
}
