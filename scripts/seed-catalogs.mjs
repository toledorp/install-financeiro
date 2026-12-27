import dotenv from "dotenv";
import mongoose from "mongoose";
import XLSX from "xlsx";
import dns from "node:dns";

dotenv.config({ path: ".env.local" });
dns.setServers((process.env.MONGODB_DNS_SERVERS ?? "").split(",").filter(Boolean));

function readColumn(filePath) {
  const workbook = XLSX.readFile(filePath);
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
    header: 1,
    defval: "",
  });
  return [...new Set(rows.slice(1).map((row) => String(row[0] ?? "").trim()).filter(Boolean))];
}

async function seedCollection(collectionName, names) {
  const collection = mongoose.connection.collection(collectionName);
  const now = new Date();
  const result = await collection.bulkWrite(
    names.map((nome) => ({
      updateOne: {
        filter: { nome },
        update: { $setOnInsert: { nome, ativo: true, createdAt: now, updatedAt: now } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  return { source: names.length, inserted: result.upsertedCount };
}

await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB });
try {
  const centros = readColumn("E:/CENTRO CUSTO.xlsx");
  const contas = readColumn("E:/plano de contas.xlsx");
  console.log(JSON.stringify({
    centros: await seedCollection("costcenters", centros),
    contas: await seedCollection("chartaccounts", contas),
  }));
} finally {
  await mongoose.disconnect();
}
