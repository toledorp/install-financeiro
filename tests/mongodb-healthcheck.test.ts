import assert from "node:assert/strict";
import test from "node:test";

import mongoose from "mongoose";

import {
  connectDB,
  getMongoConnectionOptions,
  getMongoUri,
} from "../src/lib/mongodb.ts";
import {
  healthResponse,
  logHealthCheckFailure,
  pingMongoDatabase,
} from "../src/lib/mongodb-health.ts";

type Deferred<T> = {
  promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });

  return { promise, resolve, reject };
}

function connection(readyState = 1) {
  return {
    connection: { readyState },
  } as typeof mongoose;
}

function resetConnectionCache() {
  global.mongoose.conn = null;
  global.mongoose.promise = null;
}

async function withConnectMock(
  implementation: typeof mongoose.connect,
  callback: (connect: typeof mongoose.connect) => Promise<void>,
) {
  const originalUri = process.env.MONGODB_URI;
  process.env.MONGODB_URI = "mongodb://example.invalid/test";
  resetConnectionCache();

  try {
    await callback(implementation);
  } finally {
    if (originalUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = originalUri;
    }
    resetConnectionCache();
  }
}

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

test("compartilha uma única tentativa entre chamadas simultâneas", async () => {
  const pending = deferred<typeof mongoose>();
  let attempts = 0;

  await withConnectMock(
    (() => {
      attempts += 1;
      return pending.promise;
    }) as typeof mongoose.connect,
    async (connect) => {
      const first = connectDB(connect);
      const second = connectDB(connect);

      assert.equal(attempts, 1);
      pending.resolve(connection());

      assert.equal(await first, await second);
    },
  );
});

test("reutiliza uma conexão ativa sem criar nova tentativa", async () => {
  let attempts = 0;

  await withConnectMock(
    (() => {
      attempts += 1;
      return Promise.resolve(connection());
    }) as typeof mongoose.connect,
    async (connect) => {
      const first = await connectDB(connect);
      const second = await connectDB(connect);

      assert.equal(first, second);
      assert.equal(attempts, 1);
    },
  );
});

test("recupera após a falha da tentativa inicial", async () => {
  let attempts = 0;

  await withConnectMock(
    (() => {
      attempts += 1;
      return attempts === 1
        ? Promise.reject(new Error("falha transitória"))
        : Promise.resolve(connection());
    }) as typeof mongoose.connect,
    async (connect) => {
      await assert.rejects(connectDB(connect));
      await connectDB(connect);

      assert.equal(attempts, 2);
    },
  );
});

test("recupera após uma conexão ficar desconectada", async () => {
  const connectionState = { readyState: 1 };
  const firstConnection = {
    connection: connectionState,
  } as unknown as typeof mongoose;
  let attempts = 0;

  await withConnectMock(
    (() => {
      attempts += 1;
      return Promise.resolve(attempts === 1 ? firstConnection : connection());
    }) as typeof mongoose.connect,
    async (connect) => {
      await connectDB(connect);
      connectionState.readyState = 0;

      await connectDB(connect);

      assert.equal(attempts, 2);
    },
  );
});

test("não sobrescreve uma tentativa nova ao concluir uma promise antiga", async () => {
  const oldAttempt = deferred<typeof mongoose>();
  const newAttempt = deferred<typeof mongoose>();
  let attempts = 0;

  await withConnectMock(
    (() => {
      attempts += 1;
      return attempts === 1 ? oldAttempt.promise : newAttempt.promise;
    }) as typeof mongoose.connect,
    async (connect) => {
      const first = connectDB(connect);
      const second = connectDB(connect);

      oldAttempt.resolve(connection(0));
      for (let index = 0; index < 10 && attempts < 2; index += 1) {
        await Promise.resolve();
      }

      assert.equal(attempts, 2);
      newAttempt.resolve(connection());

      await Promise.all([first, second]);
      assert.equal(attempts, 2);
    },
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

test("registra apenas uma mensagem fixa no log do health check", () => {
  const originalError = console.error;
  const messages: unknown[][] = [];
  console.error = (...args) => messages.push(args);

  try {
    logHealthCheckFailure();
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(messages, [["[api/health] MongoDB indisponível"]]);
});
