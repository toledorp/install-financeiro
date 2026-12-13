import Transaction from "@/models/Transaction";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DashboardTotals = {
  receitas: number;
  despesas: number;
  aberto: number;
  totalLancamentos: number;
};

export async function GET() {
  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();

    const [totals] = await Transaction.aggregate<DashboardTotals>([
      {
        $group: {
          _id: null,
          receitas: {
            $sum: { $cond: [{ $eq: ["$tipo", "Receita"] }, "$valor", 0] },
          },
          despesas: {
            $sum: { $cond: [{ $eq: ["$tipo", "Despesa"] }, "$valor", 0] },
          },
          aberto: {
            $sum: { $cond: [{ $eq: ["$status", "Aberto"] }, "$valor", 0] },
          },
          totalLancamentos: { $sum: 1 },
        },
      },
    ]);

    const receitas = totals?.receitas ?? 0;
    const despesas = totals?.despesas ?? 0;

    return Response.json({
      success: true,
      data: {
        receitas,
        despesas,
        saldo: receitas - despesas,
        aberto: totals?.aberto ?? 0,
        totalLancamentos: totals?.totalLancamentos ?? 0,
      },
    });
  } catch {
    return Response.json(
      { success: false, error: "Erro ao buscar indicadores do dashboard" },
      { status: 500 },
    );
  }
}
