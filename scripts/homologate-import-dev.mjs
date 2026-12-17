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
const baseUrl = process.env.HOMOLOGATION_BASE_URL ?? "http://127.0.0.1:3000";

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
const importedRows = rows.slice(1).map((values, index) => {
  const data = Object.fromEntries(
    header.map((name, index) => [name, values[index] || ""]),
  );
  return {
    ...data,
    valor: parseMoneyInput(data.valor),
    origem: "CSV",
    sourceRow: index + 2,
    dataMovimento: data.dataPagamento || undefined,
  };
});

let account;
let session;
const result = {};
let cleanup;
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
    fetch(`${baseUrl}/api/transactions/import`, {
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
    rows: [
      { ...importedRows[0], sourceRow: 9001 },
      { ...importedRows[0], sourceRow: 9001 },
    ],
  });
  const sameBatchBody = await sameBatch.json();
  const invalidBatch = await importRequest({
    bankAccountId: String(account._id),
    rows: [importedRows[0], { ...importedRows[1], valor: "valor-invalido" }],
  });
  const invalidBatchBody = await invalidBatch.json();
  const dashboardBeforeResponse = await fetch(`${baseUrl}/api/dashboard`, {
    headers: { cookie },
    signal: AbortSignal.timeout(300000),
  });
  const dashboardBefore = await dashboardBeforeResponse.json();
  const accountBeforeResponse = await fetch(`${baseUrl}/api/bank-accounts`, {
    headers: { cookie },
    signal: AbortSignal.timeout(300000),
  });
  const accountsBefore = await accountBeforeResponse.json();
  const accountBefore = accountsBefore.data?.find(
    (item) => String(item._id) === String(account._id),
  );
  const pending = await Transaction.find({
    bankAccountId: account._id,
    revisaoClassificacao: true,
  })
    .select("_id")
    .lean();
  const reviewed = [];
  for (const item of pending) {
    const response = await fetch(
      `${baseUrl}/api/transactions/${String(item._id)}`,
      {
        method: "PUT",
        headers,
        body: JSON.stringify({
          revisaoClassificacao: false,
          revisaoClassificacaoMotivo: null,
          revisaoClassificacaoEm: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(300000),
      },
    );
    reviewed.push({ status: response.status, ok: response.ok });
  }
  const dashboardAfterResponse = await fetch(`${baseUrl}/api/dashboard`, {
    headers: { cookie },
    signal: AbortSignal.timeout(300000),
  });
  const dashboardAfter = await dashboardAfterResponse.json();
  const accountAfterResponse = await fetch(`${baseUrl}/api/bank-accounts`, {
    headers: { cookie },
    signal: AbortSignal.timeout(300000),
  });
  const accountsAfter = await accountAfterResponse.json();
  const accountAfter = accountsAfter.data?.find(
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
    before: {
      status: dashboardBeforeResponse.status,
      receitas: dashboardBefore.data?.receitas,
      despesas: dashboardBefore.data?.despesas,
      saldo: dashboardBefore.data?.saldo,
    },
    after: {
      status: dashboardAfterResponse.status,
      receitas: dashboardAfter.data?.receitas,
      despesas: dashboardAfter.data?.despesas,
      saldo: dashboardAfter.data?.saldo,
    },
  };
  result.review = {
    pendingBefore: pending.length,
    reviewed,
    pendingAfter: await Transaction.countDocuments({
      bankAccountId: account._id,
      revisaoClassificacao: true,
    }),
    accountSaldoBefore: accountBefore?.saldoAtual,
    accountSaldoAfter: accountAfter?.saldoAtual,
  };
} finally {
  if (account) {
    const deletedTransactions = await Transaction.deleteMany({
      bankAccountId: account._id,
    });
    const deletedAccount = await BankAccount.deleteOne({ _id: account._id });
    cleanup = {
      accountId: String(account._id),
      sessionId: session ? String(session._id) : null,
      deletedTransactions: deletedTransactions.deletedCount,
      deletedAccount: deletedAccount.deletedCount,
    };
  }
  if (session) {
    const deletedSession = await AuthSession.deleteOne({ _id: session._id });
    cleanup = {
      ...cleanup,
      deletedSession: deletedSession.deletedCount,
    };
  }
  if (account) {
    cleanup = {
      ...cleanup,
      remainingTransactions: await Transaction.countDocuments({
        bankAccountId: account._id,
      }),
      remainingAccount: await BankAccount.countDocuments({
        _id: account._id,
      }),
    };
  }
  result.cleanup = cleanup;
  console.log(JSON.stringify(result));
  await mongoose.disconnect();
}
