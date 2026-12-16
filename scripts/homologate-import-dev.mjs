import nextEnv from "@next/env";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";

import { connectDB } from "../src/lib/mongodb.ts";
import { hashAuthToken } from "../src/lib/auth-crypto.ts";
import BankAccount from "../src/models/BankAccount.ts";
import AuthSession from "../src/models/AuthSession.ts";
import Transaction from "../src/models/Transaction.ts";
import { parseMoneyInput } from "../src/lib/money.ts";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
process.env.MVP_ENABLE_IMPORT = "true";

const file = process.argv[2];
if (!file) throw new Error("Informe o caminho do CSV.");

const text = await (await import("node:fs/promises")).readFile(file, "utf8");
function splitCsv(value) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (const char of value.replace(/^\uFEFF/, "")) {
    if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n" && !quoted) {
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

const rows = splitCsv(text);
const header = rows[0];
const importedRows = rows.slice(1).map((values) => {
  const data = Object.fromEntries(
    header.map((name, index) => [name, values[index] || ""]),
  );
  return {
    ...data,
    valor: parseMoneyInput(data.valor),
    origem: "CSV",
    dataMovimento: data.dataPagamento || undefined,
  };
});

let account;
let session;
const result = {};
try {
  await connectDB();
  account = await BankAccount.create({
    banco: "Banco Ficticio",
    nome: `HOMOLOGACAO-${Date.now()}`,
    numero: "HOMO-2026",
    saldoInicial: -7956.43,
    ativo: true,
  });
  const token = randomBytes(32).toString("base64url");
  const csrf = randomBytes(32).toString("base64url");
  const secret = process.env.MVP_AUTH_SESSION_SECRET;
  session = await AuthSession.create({
    tokenHash: hashAuthToken(token, secret),
    csrfTokenHash: hashAuthToken(csrf, secret),
    username: "homologacao-import",
    expiresAt: new Date(Date.now() + 3600000),
    revokedAt: null,
  });
  const cookie = `install_session=${encodeURIComponent(token)}; install_csrf=${encodeURIComponent(csrf)}`;
  const headers = {
    "content-type": "application/json",
    cookie,
    "x-csrf-token": csrf,
  };
  const importRequest = (body) =>
    fetch("http://127.0.0.1:3000/api/transactions/import", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(300000),
    });
  const first = await importRequest({
    bankAccountId: String(account._id),
    rows: importedRows,
  });
  const firstBody = await first.json();
  const persisted = await Transaction.find({
    bankAccountId: account._id,
  }).lean();
  let entryCents = 0;
  let exitCents = 0;
  for (const item of persisted) {
    const cents = Math.round(Number(item.valor) * 100);
    if (item.tipo === "Receita") entryCents += cents;
    if (item.tipo === "Despesa") exitCents += cents;
  }
  const duplicate = await importRequest({
    bankAccountId: String(account._id),
    rows: importedRows,
  });
  const duplicateBody = await duplicate.json();
  const sameBatch = await importRequest({
    bankAccountId: String(account._id),
    rows: [importedRows[0], importedRows[0]],
  });
  const sameBatchBody = await sameBatch.json();
  const invalidBatch = await importRequest({
    bankAccountId: String(account._id),
    rows: [importedRows[0], { ...importedRows[1], valor: "valor-invalido" }],
  });
  const invalidBatchBody = await invalidBatch.json();
  const dashboardResponse = await fetch("http://127.0.0.1:3000/api/dashboard", {
    headers: { cookie },
    signal: AbortSignal.timeout(300000),
  });
  const dashboard = await dashboardResponse.json();
  const accountResponse = await fetch(
    "http://127.0.0.1:3000/api/bank-accounts",
    {
      headers: { cookie },
      signal: AbortSignal.timeout(300000),
    },
  );
  const accounts = await accountResponse.json();
  const accountSummary = accounts.data?.find(
    (item) => String(item._id) === String(account._id),
  );
  result.first = {
    status: first.status,
    success: firstBody.success,
    count: firstBody.count,
    duplicates: firstBody.duplicates?.length ?? 0,
    failures: firstBody.failures?.length ?? 0,
  };
  result.persisted = {
    count: persisted.length,
    entryCents,
    exitCents,
    balanceCents: -795643 + entryCents - exitCents,
    accountLinked: persisted.every(
      (item) => String(item.bankAccountId) === String(account._id),
    ),
    reviewPending: persisted.filter((item) => item.revisaoClassificacao).length,
  };
  result.duplicate = {
    status: duplicate.status,
    count: duplicateBody.count,
    duplicates: duplicateBody.duplicates?.length ?? 0,
    totalAfter: await Transaction.countDocuments({
      bankAccountId: account._id,
    }),
  };
  result.sameBatch = {
    status: sameBatch.status,
    count: sameBatchBody.count,
    duplicates: sameBatchBody.duplicates?.length ?? 0,
    totalAfter: await Transaction.countDocuments({
      bankAccountId: account._id,
    }),
  };
  result.invalidBatch = {
    status: invalidBatch.status,
    error:
      typeof invalidBatchBody.error === "string" ? invalidBatchBody.error : "",
    totalAfter: await Transaction.countDocuments({
      bankAccountId: account._id,
    }),
  };
  result.dashboard = {
    status: dashboardResponse.status,
    receitas: dashboard.data?.receitas,
    despesas: dashboard.data?.despesas,
    saldo: dashboard.data?.saldo,
  };
  result.account = { saldoAtual: accountSummary?.saldoAtual };
  console.log(JSON.stringify(result));
} finally {
  if (account) {
    await Transaction.deleteMany({ bankAccountId: account._id });
    await BankAccount.deleteOne({ _id: account._id });
  }
  if (session) await AuthSession.deleteOne({ _id: session._id });
  await mongoose.disconnect();
}
