export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();

    return Response.json({ success: true, message: "MongoDB conectado" });
  } catch (error) {
    console.error("[api/health] Falha na conexão com o MongoDB", error);
    return Response.json(
      { success: false, message: "Erro na conexão" },
      { status: 500 },
    );
  }
}
