import mongooseInstance from "mongoose";
import { promises as dnsPromises, setServers } from "node:dns";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error(
    "Por favor defina a variável MONGODB_URI no arquivo .env.local",
  );
}

const mongodbUri: string = MONGODB_URI;

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = {
    conn: null,
    promise: null,
  };
}

export async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const dnsServers = process.env.MONGODB_DNS_SERVERS?.split(",")
      .map((server) => server.trim())
      .filter(Boolean);

    if (dnsServers?.length) {
      setServers(dnsServers);
      dnsPromises.setServers(dnsServers);
    }

    cached.promise = mongooseInstance.connect(mongodbUri, {
      bufferCommands: false,
      // Render is a long-running web service with short OLTP operations.
      // Fail fast on infrastructure/DNS outages instead of holding requests
      // for the driver's much longer default server-selection period.
      connectTimeoutMS: 10_000,
      serverSelectionTimeoutMS: 10_000,
      socketTimeoutMS: 30_000,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

declare global {
  var mongoose: {
    conn: typeof mongooseInstance | null;
    promise: Promise<typeof mongooseInstance> | null;
  };
}
