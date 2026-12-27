import assert from "node:assert/strict";
import test from "node:test";

import mongoose from "mongoose";

import {
  FinancialValidationError,
  validateBankAccountReferences,
  validateTransactionAccounts,
  validateTransactionData,
} from "../src/lib/financial-validation.ts";

const activeId = new mongoose.Types.ObjectId().toString();
const inactiveId = new mongoose.Types.ObjectId().toString();
const missingId = new mongoose.Types.ObjectId().toString();

const lookup = async (id: string) => {
  if (id === activeId) return { _id: activeId, ativo: true };
  if (id === inactiveId) return { _id: inactiveId, ativo: false };
  return null;
};

const validTransaction = {
  tipo: "Receita",
  status: "Pago",
  descricao: "Recebimento válido",
  valor: 100.5,
  dataPagamento: "2026-12-13",
  bankAccountId: activeId,
};

function assertInvalid(input: unknown) {
  assert.throws(
    () => validateTransactionData(input),
    (error) =>
      error instanceof FinancialValidationError && error.status === 400,
  );
}

test("aceita receita e despesa válidas", () => {
  assert.equal(validateTransactionData(validTransaction).tipo, "Receita");
  assert.equal(
    validateTransactionData({ ...validTransaction, tipo: "Despesa" }).tipo,
    "Despesa",
  );
});

test("operação e observação aceitam texto e rejeitam valores não textuais", () => {
  const result = validateTransactionData({
    ...validTransaction,
    operacao: "Operação fictícia",
    observacoes: "Observação fictícia",
  });
  assert.equal(result.operacao, "Operação fictícia");
  assert.equal(result.observacoes, "Observação fictícia");
  assert.throws(() => validateTransactionData({ ...validTransaction, operacao: 42 }));
  assert.throws(() => validateTransactionData({ ...validTransaction, observacoes: {} }));
});

test("rejeita valor negativo, zero, NaN, Infinity e coerção", () => {
  for (const valor of [-1, 0, Number.NaN, Number.POSITIVE_INFINITY, "100"]) {
    assertInvalid({ ...validTransaction, valor });
  }
});

test("rejeita tipo, status, descrição e data inválidos", () => {
  assertInvalid({ ...validTransaction, tipo: "Outro" });
  assertInvalid({ ...validTransaction, status: "Cancelado" });
  assertInvalid({ ...validTransaction, descricao: "   " });
  assertInvalid({ ...validTransaction, descricao: "a".repeat(501) });
  assertInvalid({ ...validTransaction, dataPagamento: "2026-02-30" });
});

test("rejeita identificadores MongoDB inválidos", () => {
  assertInvalid({ ...validTransaction, bankAccountId: "conta-inválida" });
  assertInvalid({
    ...validTransaction,
    conciliadoComId: "lançamento-inválido",
  });
});

test("valida existência e estado ativo das contas", async () => {
  const transaction = validateTransactionData(validTransaction);

  await assert.rejects(
    validateTransactionAccounts(
      { ...transaction, bankAccountId: missingId },
      lookup,
    ),
    (error) =>
      error instanceof FinancialValidationError && error.status === 404,
  );
  await assert.rejects(
    validateTransactionAccounts(
      { ...transaction, bankAccountId: inactiveId },
      lookup,
    ),
    (error) =>
      error instanceof FinancialValidationError && error.status === 409,
  );
});

test("rejeita transferências sem origem, destino ou com a mesma conta", () => {
  assertInvalid({ ...validTransaction, tipo: "Transferencia" });
  assertInvalid({
    ...validTransaction,
    tipo: "Transferencia",
    bankAccountDestinoId: activeId,
  });
  assertInvalid({
    ...validTransaction,
    tipo: "Transferencia",
    bankAccountId: activeId,
    bankAccountDestinoId: activeId,
  });
});

test("aceita transferência válida com duas contas distintas", async () => {
  const transaction = validateTransactionData({
    ...validTransaction,
    tipo: "Transferencia",
    bankAccountDestinoId: inactiveId,
  });

  await assert.rejects(validateTransactionAccounts(transaction, lookup));
  await assert.doesNotReject(
    validateTransactionAccounts(transaction, lookup, [inactiveId]),
  );
});

test("permite manter vínculo histórico com conta inativa", async () => {
  const transaction = validateTransactionData({
    ...validTransaction,
    bankAccountId: inactiveId,
  });

  await assert.doesNotReject(
    validateTransactionAccounts(transaction, lookup, [inactiveId]),
  );
});

test("permite edição parcial válida após combinar o estado existente", async () => {
  const current = validateTransactionData(validTransaction);
  const merged = { ...current, valor: 250 };
  const validated = validateTransactionData(merged);

  await assert.doesNotReject(validateTransactionAccounts(validated, lookup));
  assert.equal(validated.valor, 250);
});

test("rejeita edição parcial que resulta em estado inválido", () => {
  const current = validateTransactionData(validTransaction);
  assertInvalid({ ...current, valor: -10 });
  assertInvalid({
    ...current,
    tipo: "Transferencia",
    bankAccountDestinoId: null,
  });
});

test("valida conta de importação antes do lote", async () => {
  await assert.doesNotReject(validateBankAccountReferences([activeId], lookup));
  await assert.rejects(
    validateBankAccountReferences([inactiveId], lookup),
    (error) =>
      error instanceof FinancialValidationError && error.status === 409,
  );
});
