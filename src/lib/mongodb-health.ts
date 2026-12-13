import { connectDB } from "./mongodb.ts";

type PingableConnection = {
  connection: {
    db?: {
      command(command: { ping: number }): Promise<unknown>;
    };
  };
};

export async function pingMongoDatabase(connection?: PingableConnection) {
  const activeConnection = connection ?? (await connectDB());
  const database = activeConnection.connection.db;
  if (!database) {
    throw new Error("Conexão MongoDB sem banco selecionado");
  }

  await database.command({ ping: 1 });
}

export function healthResponse(available: boolean) {
  return Response.json(
    {
      success: available,
      message: available ? "MongoDB conectado" : "MongoDB indisponível",
    },
    { status: available ? 200 : 503 },
  );
}

export function logHealthCheckFailure() {
  console.error("[api/health] MongoDB indisponível");
}
