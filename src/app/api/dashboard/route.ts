import Transaction from "@/models/Transaction";
import { fromCents } from "@/lib/money";
import { requireAuthenticated } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DashboardTotals = {
  receitasCentavos: number;
  despesasCentavos: number;
  abertoCentavos: number;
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
        $group: {
          _id: null,
          receitasCentavos: {
            $sum: {
              $cond: [
                { $and: [validMoney, { $eq: ["$tipo", "Receita"] }] },
                { $round: [centsValue, 0] },
                0,
              ],
            },
          },
          despesasCentavos: {
            $sum: {
              $cond: [
                { $and: [validMoney, { $eq: ["$tipo", "Despesa"] }] },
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
          totalLancamentos: { $sum: 1 },
          inconsistentes: { $sum: { $cond: [validMoney, 0, 1] } },
        },
      },
    ]);

    const receitas = fromCents(totals?.receitasCentavos ?? 0);
    const despesas = fromCents(totals?.despesasCentavos ?? 0);

    return Response.json({
      success: true,
      data: {
        receitas,
        despesas,
        saldo: receitas - despesas,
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
