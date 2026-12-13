import mongooseInstance from "mongoose";
import type { ConnectOptions } from "mongoose";
import { promises as dnsPromises, setServers } from "node:dns";

type MongooseCache = {
  conn: typeof mongooseInstance | null;
  promise: Promise<typeof mongooseInstance> | null;
};

let cached: MongooseCache = global.mongoose;

if (!cached) {
  cached = global.mongoose = {
    conn: null,
    promise: null,
  };
}

type MongoEnvironment = Record<string, string | undefined>;
type MongoConnector = typeof mongooseInstance.connect;

export function getMongoUri(env: MongoEnvironment = process.env) {
  const uri = env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI não configurada");
  }
  return uri;
}

export function getMongoConnectionOptions(
  env: MongoEnvironment = process.env,
): ConnectOptions {
  const options: ConnectOptions = {
    bufferCommands: false,
    // Render is a long-running web service with short OLTP operations.
    // These limits fail fast on transient DNS/network outages without
    // changing the driver's connection-pool sizing defaults.
    connectTimeoutMS: 10_000,
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 30_000,
  };

  const dbName = env.MONGODB_DB?.trim();
  if (dbName) {
    options.dbName = dbName;
  }

  return options;
}

function configureDns(env: MongoEnvironment = process.env) {
  const dnsServers = env.MONGODB_DNS_SERVERS?.split(",")
    .map((server) => server.trim())
    .filter(Boolean);

  if (dnsServers?.length) {
    setServers(dnsServers);
    dnsPromises.setServers(dnsServers);
  }
}

export async function connectDB(
  connect: MongoConnector = mongooseInstance.connect.bind(mongooseInstance),
) {
  if (cached.conn?.connection.readyState === 1) {
    return cached.conn;
  }

  if (cached.promise) {
    const pendingPromise = cached.promise;

    try {
      const connection = await pendingPromise;
      if (connection.connection.readyState === 1) {
        if (cached.promise === pendingPromise) {
          cached.conn = connection;
          cached.promise = null;
        }
        return connection;
      }
    } catch {
      // Clear the failed promise below so the next request can retry.
    }

    if (cached.promise !== pendingPromise) {
      return connectDB(connect);
    }

    cached.promise = null;
    cached.conn = null;
  }

  cached.conn = null;
  configureDns();
  const connectionPromise = connect(
    getMongoUri(),
    getMongoConnectionOptions(),
  );
  cached.promise = connectionPromise;

  try {
    const connection = await connectionPromise;
    if (cached.promise === connectionPromise) {
      cached.conn = connection;
      cached.promise = null;
    }
    return connection;
  } catch (error) {
    if (cached.promise === connectionPromise) {
      cached.promise = null;
      cached.conn = null;
    }
    throw error;
  }
}

declare global {
  var mongoose: MongooseCache;
}
