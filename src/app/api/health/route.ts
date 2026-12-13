import {
  healthResponse,
  logHealthCheckFailure,
  pingMongoDatabase,
} from "@/lib/mongodb-health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await pingMongoDatabase();
    return healthResponse(true);
  } catch {
    logHealthCheckFailure();
    return healthResponse(false);
  }
}
