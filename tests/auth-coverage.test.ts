import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const financialRoutes = [
  "src/app/api/transactions/route.ts",
  "src/app/api/transactions/[id]/route.ts",
  "src/app/api/transactions/import/route.ts",
  "src/app/api/bank-accounts/route.ts",
  "src/app/api/bank-accounts/[id]/route.ts",
  "src/app/api/suppliers/route.ts",
  "src/app/api/suppliers/[id]/route.ts",
  "src/app/api/dashboard/route.ts",
];

test("todas as APIs financeiras exigem sessão", () => {
  for (const relativePath of financialRoutes) {
    const source = readFileSync(resolve(process.cwd(), relativePath), "utf8");
    assert.match(source, /requireAuthenticated/);
  }
});

test("o guard de autenticação exige CSRF nas operações de escrita", () => {
  const source = readFileSync(
    resolve(process.cwd(), "src/lib/auth.ts"),
    "utf8",
  );
  assert.match(source, /x-csrf-token/);
  assert.match(source, /status: 403/);
  assert.match(source, /\["GET", "HEAD", "OPTIONS"\]/);
});
