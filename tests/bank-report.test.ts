import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateBankSummary,
  getBankMovements,
} from "../src/lib/bank-report.ts";

const accounts = [
  { _id: "a", banco: "Itaú", nome: "Principal", saldoInicial: 1000 },
  {
    _id: "b",
    banco: "Banco do Brasil",
    nome: "Operacional",
    saldoInicial: 500,
  },
];

const transactions = [
  {
    _id: "1",
    descricao: "Receita",
    tipo: "Receita",
    valor: 300,
    dataPagamento: "2026-12-01",
    bankAccountId: "a",
  },
  {
    _id: "2",
    descricao: "Despesa",
    tipo: "Despesa",
    valor: 120,
    dataPagamento: "2026-12-02",
    bankAccountId: "a",
  },
  {
    _id: "3",
    descricao: "Transferência",
    tipo: "Transferencia",
    valor: 200,
    dataPagamento: "2026-12-03",
    bankAccountId: "a",
    bankAccountDestinoId: "b",
  },
];

test("cada lado do lançamento manual entra no relatório somente na data correspondente", () => {
  const entry = { _id: "manual", descricao: "Exemplo", tipo: "Despesa", valor: 100, totalPagar: 100, totalReceber: 40, bankAccountId: "a" };
  assert.equal(getBankMovements([entry], "a", "", "").length, 0);
  const movements = getBankMovements([{ ...entry, dataPagamento: "2026-12-01", dataRecebimento: "2026-12-02" }], "a", "", "");
  assert.deepEqual(movements.map((item) => item.signedValue), [-100, 40]);
  assert.equal(calculateBankSummary(accounts, movements, "a").saldoFinal, 940);
});

test("calcula saldo do banco com receitas, despesas e transferência de saída", () => {
  const movements = getBankMovements(transactions, "a", "", "");
  assert.deepEqual(calculateBankSummary(accounts, movements, "a"), {
    saldoInicial: 1000,
    entradas: 300,
    saidas: 320,
    saldoFinal: 980,
    invalidValues: 0,
  });
});

test("calcula transferência como entrada no banco de destino", () => {
  const movements = getBankMovements(transactions, "b", "", "");
  const summary = calculateBankSummary(accounts, movements, "b");
  assert.equal(summary.entradas, 200);
  assert.equal(summary.saidas, 0);
  assert.equal(summary.saldoFinal, 700);
});

test("filtra movimentações pelo período informado", () => {
  const movements = getBankMovements(
    transactions,
    "a",
    "2026-12-02",
    "2026-12-02",
  );
  assert.equal(movements.length, 1);
  assert.equal(movements[0].descricao, "Despesa");
});

test("não deixa um valor histórico inválido interromper o relatório", () => {
  const movements = getBankMovements(
    [...transactions, { ...transactions[0], _id: "invalid", valor: 1.005 }],
    "a",
    "",
    "",
  );
  assert.equal(
    movements.some((item) => item._id === "invalid"),
    false,
  );
});
