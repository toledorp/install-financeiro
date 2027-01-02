import Supplier from "@/models/Supplier";
import { requireAuthenticated } from "@/lib/auth";
import { normalizeSupplierPayload } from "@/lib/supplier-validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;
  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const data = await Supplier.find({ ativo: true }).sort({ nomeRazaoSocial: 1 }).lean();
    return Response.json({ success: true, count: data.length, data });
  } catch (error) {
    console.error("[api/suppliers GET] request failed", error);
    return Response.json(
      { success: false, error: "Não foi possível carregar os fornecedores." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const unauthorized = await requireAuthenticated(request);
  if (unauthorized) return unauthorized;

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    console.error("[api/suppliers POST] invalid JSON", error);
    return Response.json(
      { success: false, error: "JSON inválido." },
      { status: 400 },
    );
  }

  const payload = normalizeSupplierPayload(body);
  if (!payload.ok)
    return Response.json({ success: false, error: payload.error }, { status: 400 });

  try {
    const { connectDB } = await import("@/lib/mongodb");
    await connectDB();
    const data = await Supplier.create(payload.data);
    return Response.json({ success: true, data }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000)
      return Response.json(
        { success: false, error: "Este CPF/CNPJ já está cadastrado." },
        { status: 409 },
      );
    return Response.json(
      { success: false, error: "Não foi possível salvar o fornecedor." },
      { status: 500 },
    );
  }
}
