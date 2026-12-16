import { fromCents, subtractCents, sumCents, toCents } from "./money.ts";

export type IndicatorTransaction = {
  tipo?: string;
  status?: string;
  valor: number;
  revisaoClassificacao?: boolean;
};

export function calculateFinancialIndicators(
  transactions: IndicatorTransaction[],
) {
  const amount = (items: IndicatorTransaction[]) =>
    fromCents(sumCents(items.map((item) => toCents(item.valor))));
  const receitas = transactions.filter(
    (item) => item.tipo === "Receita" && !item.revisaoClassificacao,
  );
  const despesas = transactions.filter(
    (item) => item.tipo === "Despesa" && !item.revisaoClassificacao,
  );
  const realizedRevenue = receitas.filter((item) => item.status === "Pago");
  const realizedExpense = despesas.filter((item) => item.status === "Pago");
  return {
    receitasRecebidas: amount(realizedRevenue),
    despesasPagas: amount(realizedExpense),
    contasReceber: amount(
      receitas.filter((item) =>
        ["Aberto", "Vencido"].includes(item.status || ""),
      ),
    ),
    contasPagar: amount(
      despesas.filter((item) =>
        ["Aberto", "Vencido"].includes(item.status || ""),
      ),
    ),
    recebimentosVencidos: amount(
      receitas.filter((item) => item.status === "Vencido"),
    ),
    pagamentosVencidos: amount(
      despesas.filter((item) => item.status === "Vencido"),
    ),
    resultadoRealizado: fromCents(
      subtractCents(
        sumCents(realizedRevenue.map((item) => toCents(item.valor))),
        sumCents(realizedExpense.map((item) => toCents(item.valor))),
      ),
    ),
    saldoPrevisto: fromCents(
      subtractCents(
        sumCents(receitas.map((item) => toCents(item.valor))),
        sumCents(despesas.map((item) => toCents(item.valor))),
      ),
    ),
  };
}
