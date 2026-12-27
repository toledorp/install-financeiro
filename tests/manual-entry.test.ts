import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeManualEntry,
  validateTransactionData,
} from "../src/lib/financial-validation.ts";

test("lançamento manual preserva os dois valores e situação informada", () => {
  const entry = normalizeManualEntry({
    descricao: "Fornecedor",
    totalPagar: 120.5,
    totalReceber: 20.25,
    semana: 5,
    status: "Atrasado",
  });
  assert.equal(entry.totalPagar, 120.5);
  assert.equal(entry.totalReceber, 20.25);
  assert.equal(entry.status, "Vencido");
  assert.equal(validateTransactionData(entry).valor, 120.5);
});

test("lançamento manual valida semana, situação e valores", () => {
  const entry = {
    descricao: "Item",
    totalPagar: 0,
    totalReceber: 10,
    semana: 1,
    status: "Pago",
  };
  assert.equal(
    validateTransactionData(normalizeManualEntry(entry)).tipo,
    "Receita",
  );
  for (const changes of [
    { semana: 0 },
    { semana: 6 },
    { semana: 1.5 },
    { status: "Aberto" },
    { totalReceber: -1 },
    { totalReceber: 1.001 },
    { totalReceber: 0 },
  ]) {
    assert.throws(() => normalizeManualEntry({ ...entry, ...changes }));
  }
});


test("normaliza valores isolados sem inventar destino bancario", () => {
  for (const [pagar, receber, tipo, valor] of [[100, 0, "Despesa", 100], [0, 40, "Receita", 40]] as const) {
    const entry = normalizeManualEntry({ descricao: "Exemplo", totalPagar: pagar, totalReceber: receber, semana: 1, status: "Pago" });
    assert.equal(entry.tipo, tipo);
    assert.equal(entry.valor, valor);
    assert.equal(validateTransactionData(entry).bankAccountId, undefined);
  }
});
