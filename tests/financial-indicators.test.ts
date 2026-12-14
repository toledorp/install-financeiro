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
