import Transaction from "@/models/Transaction";
import BankAccount from "@/models/BankAccount";
import { fromCents } from "@/lib/money";
import { requireAuthenticated } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DashboardTotals = {
  receitasCentavos: number;
  despesasCentavos: number;
  abertoCentavos: number;
  receitasRecebidasCentavos: number;
  despesasPagasCentavos: number;
  contasReceberCentavos: number;
  contasPagarCentavos: number;
  recebimentosVencidosCentavos: number;
  pagamentosVencidosCentavos: number;
  saldoBancarioMovimentosCentavos: number;
  totalLancamentos: number;
  inconsistentes: number;
};

export async function GET(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();

    const numericValue = {
      $convert: { input: "$valor", to: "double", onError: null, onNull: null },
    };
    const centsValue = { $multiply: [numericValue, 100] };
    const validMoney = {
      $and: [
        { $ne: [numericValue, null] },
        { $eq: [centsValue, { $round: [centsValue, 0] }] },
      ],
    };
    const [totals] = await Transaction.aggregate<DashboardTotals>([
      {
        $set: {
          _movimentos: {
            $cond: [
              {
                $or: [
                  { $ne: [{ $ifNull: ["$totalPagar", null] }, null] },
                  { $ne: [{ $ifNull: ["$totalReceber", null] }, null] },
                ],
              },
              [
                {
                  tipo: "Despesa",
                  valor: { $ifNull: ["$totalPagar", 0] },
                  status: { $cond: [{ $ne: [{ $ifNull: ["$dataPagamento", null] }, null] }, "Pago", { $cond: [{ $eq: ["$status", "Vencido"] }, "Vencido", "Aberto"] }] },
                  contar: true,
                },
                {
                  tipo: "Receita",
                  valor: { $ifNull: ["$totalReceber", 0] },
                  status: { $cond: [{ $ne: [{ $ifNull: ["$dataRecebimento", null] }, null] }, "Pago", { $cond: [{ $eq: ["$status", "Vencido"] }, "Vencido", "Aberto"] }] },
                  contar: false,
                },
              ],
              [{ tipo: "$tipo", valor: "$valor", status: { $cond: [{ $ne: [{ $ifNull: ["$dataPagamento", null] }, null] }, "Pago", { $cond: [{ $eq: ["$status", "Vencido"] }, "Vencido", "Aberto"] }] }, contar: true }],
            ],
          },
        },
      },
      { $unwind: "$_movimentos" },
      {
        $replaceRoot: {
          newRoot: { $mergeObjects: ["$$ROOT", "$_movimentos"] },
        },
      },
      {
        $group: {
          _id: null,
          saldoBancarioMovimentosCentavos: {
            $sum: {
              $cond: [
                { $and: [validMoney, { $eq: ["$status", "Pago"] }, { $ne: [{ $ifNull: ["$bankAccountId", null] }, null] }] },
                { $switch: { branches: [
                  { case: { $eq: ["$tipo", "Receita"] }, then: { $round: [centsValue, 0] } },
                  { case: { $eq: ["$tipo", "Despesa"] }, then: { $multiply: [-1, { $round: [centsValue, 0] }] } },
                ], default: 0 } },
                0,
              ],
            },
          },
          receitasCentavos: {
            $sum: {
              $cond: [
                {
                  $and: [
                    validMoney,
                    { $ne: ["$revisaoClassificacao", true] },
                    { $eq: ["$tipo", "Receita"] },
                  ],
                },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          despesasCentavos: {
            $sum: {
              $cond: [
                {
                  $and: [
                    validMoney,
                    { $ne: ["$revisaoClassificacao", true] },
                    { $eq: ["$tipo", "Despesa"] },
                  ],
                },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          receitasRecebidasCentavos: {
            $sum: {
              $cond: [
                {
                  $and: [
                    validMoney,
                    { $ne: ["$revisaoClassificacao", true] },
                    { $eq: ["$tipo", "Receita"] },
                    { $eq: ["$status", "Pago"] },
                  ],
                },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          despesasPagasCentavos: {
            $sum: {
              $cond: [
                {
                  $and: [
                    validMoney,
                    { $ne: ["$revisaoClassificacao", true] },
                    { $eq: ["$tipo", "Despesa"] },
                    { $eq: ["$status", "Pago"] },
                  ],
                },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          contasReceberCentavos: {
            $sum: {
              $cond: [
                {
                  $and: [
                    validMoney,
                    { $ne: ["$revisaoClassificacao", true] },
                    { $eq: ["$tipo", "Receita"] },
                    { $in: ["$status", ["Aberto", "Vencido"]] },
                  ],
                },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          contasPagarCentavos: {
            $sum: {
              $cond: [
                {
                  $and: [
                    validMoney,
                    { $ne: ["$revisaoClassificacao", true] },
                    { $eq: ["$tipo", "Despesa"] },
                    { $in: ["$status", ["Aberto", "Vencido"]] },
                  ],
                },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          recebimentosVencidosCentavos: {
            $sum: {
              $cond: [
                {
                  $and: [
                    validMoney,
                    { $ne: ["$revisaoClassificacao", true] },
                    { $eq: ["$tipo", "Receita"] },
                    { $eq: ["$status", "Vencido"] },
                  ],
                },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          pagamentosVencidosCentavos: {
            $sum: {
              $cond: [
                {
                  $and: [
                    validMoney,
                    { $ne: ["$revisaoClassificacao", true] },
                    { $eq: ["$tipo", "Despesa"] },
                    { $eq: ["$status", "Vencido"] },
                  ],
                },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          abertoCentavos: {
            $sum: {
              $cond: [
                { $and: [validMoney, { $eq: ["$status", "Aberto"] }] },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          totalLancamentos: { $sum: { $cond: ["$contar", 1, 0] } },
          inconsistentes: { $sum: { $cond: [validMoney, 0, 1] } },
        },
      },
    ]);

    const receitas = fromCents(totals?.receitasCentavos ?? 0);
    const despesas = fromCents(totals?.despesasCentavos ?? 0);
    const receitasRecebidas = fromCents(totals?.receitasRecebidasCentavos ?? 0);
    const despesasPagas = fromCents(totals?.despesasPagasCentavos ?? 0);
    const contasReceber = fromCents(totals?.contasReceberCentavos ?? 0);
    const contasPagar = fromCents(totals?.contasPagarCentavos ?? 0);
    const recebimentosVencidos = fromCents(
      totals?.recebimentosVencidosCentavos ?? 0,
    );
    const pagamentosVencidos = fromCents(
      totals?.pagamentosVencidosCentavos ?? 0,
    );
    const [bankBalance] = await BankAccount.aggregate<{
      saldoInicialCentavos: number;
    }>([
      {
        $group: {
          _id: null,
          saldoInicialCentavos: {
            $sum: {
              $round: [
                {
                  $multiply: [
                    {
                      $convert: {
                        input: "$saldoInicial",
                        to: "double",
                        onError: 0,
                        onNull: 0,
                      },
                    },
                    100,
                  ],
                },
                0,
              ],
            },
          },
        },
      },
    ]);
    const saldoBancarioRealizado = fromCents(
      (bankBalance?.saldoInicialCentavos ?? 0) +
        (totals?.saldoBancarioMovimentosCentavos ?? 0),
    );

    return Response.json({
      success: true,
      data: {
        receitas,
        despesas,
        saldo: receitasRecebidas - despesasPagas,
        receitasRecebidas,
        despesasPagas,
        contasReceber,
        contasPagar,
        recebimentosVencidos,
        pagamentosVencidos,
        resultadoRealizado: receitasRecebidas - despesasPagas,
        saldoPrevisto: receitas - despesas,
        saldoBancarioRealizado,
        aberto: fromCents(totals?.abertoCentavos ?? 0),
        totalLancamentos: totals?.totalLancamentos ?? 0,
        inconsistentes: totals?.inconsistentes ?? 0,
      },
    });
  } catch {
    return Response.json(
      { success: false, error: "Erro ao buscar indicadores do dashboard" },
      { status: 500 },
    );
  }
}
