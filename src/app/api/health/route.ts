import { healthResponse, pingMongoDatabase } from "@/lib/mongodb-health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await pingMongoDatabase();
    return healthResponse(true);
  } catch (error) {
    console.error("[api/health] Falha na conexão com o MongoDB", error);
    return healthResponse(false);
  }
}
