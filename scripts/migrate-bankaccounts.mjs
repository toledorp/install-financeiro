import dotenv from "dotenv";
import mongoose from "mongoose";
import dns from "node:dns";

dotenv.config({ path: ".env.local" });
dns.setServers((process.env.MONGODB_DNS_SERVERS ?? "").split(",").filter(Boolean));

const sourceUri = process.env.MONGODB_SOURCE_URI ?? process.env.MONGODB_URI;
const targetUri = process.env.MONGODB_TARGET_URI ?? process.env.MONGODB_URI;
const sourceDbName = process.env.MONGODB_SOURCE_DB ?? "install_financeiro_dev";
const targetDbName = process.env.MONGODB_DB ?? "install_financeiro_prod";
const dryRun = process.env.MIGRATE_DRY_RUN === "true";

if (!sourceUri || !targetUri)
  throw new Error("Configure MONGODB_SOURCE_URI e MONGODB_TARGET_URI.");
if (sourceDbName === targetDbName)
  throw new Error("O banco de origem e o banco de destino não podem ser iguais.");

const source = await mongoose.createConnection(sourceUri, { dbName: sourceDbName }).asPromise();
const target = await mongoose.createConnection(targetUri, { dbName: targetDbName }).asPromise();

try {
  const documents = await source.collection("bankaccounts").find({}).toArray();
  const operations = documents.map((document) => ({
    replaceOne: {
      filter: { _id: document._id },
      replacement: document,
      upsert: true,
    },
  }));

  if (!dryRun && operations.length > 0)
    await target.collection("bankaccounts").bulkWrite(operations, { ordered: false });

  const targetCount = await target.collection("bankaccounts").countDocuments();
  console.log(JSON.stringify({
    sourceDbName,
    targetDbName,
    sourceCount: documents.length,
    targetCount,
    migrated: dryRun ? 0 : documents.length,
    dryRun,
  }));
} finally {
  await source.close();
  await target.close();
}
