import assert from "node:assert/strict";
import test from "node:test";

import { getMongoConnectionOptions, getMongoUri } from "../src/lib/mongodb.ts";
import {
  healthResponse,
  pingMongoDatabase,
} from "../src/lib/mongodb-health.ts";

test("usa MONGODB_DB quando o ambiente informa um banco explícito", () => {
  const options = getMongoConnectionOptions({
    MONGODB_DB: "install_financeiro_dev",
  });

  assert.equal(options.dbName, "install_financeiro_dev");
});

test("preserva a seleção da URI quando MONGODB_DB não está configurada", () => {
  const options = getMongoConnectionOptions({});

  assert.equal(options.dbName, undefined);
});

test("exige MONGODB_URI somente quando a conexão é solicitada", () => {
  assert.throws(() => getMongoUri({}), /MONGODB_URI/);
  assert.equal(
    getMongoUri({ MONGODB_URI: "mongodb+srv://example.invalid/test" }),
    "mongodb+srv://example.invalid/test",
  );
});

test("executa ping real no banco selecionado", async () => {
  let pingCommand: unknown;
  await pingMongoDatabase({
    connection: {
      db: {
        command: async (command) => {
          pingCommand = command;
          return { ok: 1 };
        },
      },
    },
  });

  assert.deepEqual(pingCommand, { ping: 1 });
});

test("propaga falha do ping para o health check", async () => {
  await assert.rejects(
    pingMongoDatabase({
      connection: {
        db: {
          command: async () => {
            throw new Error("temporariamente indisponível");
          },
        },
      },
    }),
  );
});

test("retorna 200/503 sem expor detalhes sensíveis", async () => {
  const available = await healthResponse(true).json();
  const unavailableResponse = healthResponse(false);
  const unavailable = await unavailableResponse.json();

  assert.equal(available.success, true);
  assert.equal(unavailableResponse.status, 503);
  assert.deepEqual(unavailable, {
    success: false,
    message: "MongoDB indisponível",
  });
});
