import assert from "node:assert/strict";
import test from "node:test";

import { calculateFinancialIndicators } from "../src/lib/financial-indicators.ts";

test("separa realizado, previsto e vencido sem dupla contagem", () => {
  const result = calculateFinancialIndicators([
    { tipo: "Receita", status: "Pago", valor: 1000 },
    { tipo: "Despesa", status: "Pago", valor: 250 },
    { tipo: "Receita", status: "Vencido", valor: 300 },
    { tipo: "Despesa", status: "Aberto", valor: 80 },
  ]);
  assert.deepEqual(result, {
    receitasRecebidas: 1000,
    despesasPagas: 250,
    contasReceber: 300,
    contasPagar: 80,
    recebimentosVencidos: 300,
    pagamentosVencidos: 0,
    resultadoRealizado: 750,
    saldoPrevisto: 970,
  });
});

test("calcula os indicadores do cenário de homologação do MVP", () => {
  const result = calculateFinancialIndicators([
    { tipo: "Receita", status: "Pago", valor: 1000 },
    { tipo: "Despesa", status: "Pago", valor: 250 },
    { tipo: "Receita", status: "Aberto", valor: 500 },
    { tipo: "Despesa", status: "Aberto", valor: 200 },
  ]);

  assert.equal(result.receitasRecebidas, 1000);
  assert.equal(result.despesasPagas, 250);
  assert.equal(result.resultadoRealizado, 750);
  assert.equal(result.contasReceber, 500);
  assert.equal(result.contasPagar, 200);
  assert.equal(result.saldoPrevisto, 1050);
});

test("não contabiliza pendentes de revisão nos indicadores operacionais", () => {
  const result = calculateFinancialIndicators([
    { tipo: "Receita", status: "Pago", valor: 100, revisaoClassificacao: true },
    { tipo: "Despesa", status: "Pago", valor: 40 },
  ]);
  assert.equal(result.receitasRecebidas, 0);
  assert.equal(result.despesasPagas, 40);
  assert.equal(result.resultadoRealizado, -40);
});
