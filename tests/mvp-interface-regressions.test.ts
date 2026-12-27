import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

function source(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

test("os formulários preservam a seleção de conta e a revisão de importados", () => {
  const selector = source("src/components/bank-account-select.tsx");
  const manual = source("src/components/transaction-form.tsx");
  const recebimento = source("src/components/receivable-transaction-form.tsx");
  const page = source("src/app/lancamentos/page.tsx");
  assert.match(selector, /name="bankAccountId"/);
  assert.match(selector, /account\.banco/);
  assert.match(manual, /bankAccountId: value\("bankAccountId"\)/);
  assert.match(recebimento, /bankAccountId: value\("bankAccountId"\)/);
  assert.match(page, /Pendentes de revisão/);
  assert.match(page, /revisaoClassificacao: false/);
});

test("o menu do administrador executa logout pela API e redireciona", () => {
  const page = source("src/app/page.tsx");
  assert.match(page, /apiFetch\("\/api\/auth\/logout", \{ method: "POST" \}\)/);
  assert.match(page, /router\.replace\("\/login"\)/);
  assert.match(page, /DropdownMenuItem onClick=\{handleLogout\}/);
});

test("o dashboard identifica datas financeiras sem usar createdAt", () => {
  const page = source("src/app/page.tsx");
  assert.match(page, /<th>Data financeira<\/th>/);
  assert.match(page, /formatCivilDate\(/);
  assert.doesNotMatch(page, /Receitas e despesas por mês de criação/);
});

test("a importação exige conta, mostra a conta na confirmação e vincula o lote", () => {
  const page = source("src/app/importacao-csv/page.tsx");
  const route = source("src/app/api/transactions/import/route.ts");
  assert.match(page, /Selecione uma conta ativa/);
  assert.match(page, /Confirme antes de gravar/);
  assert.match(page, /selectedAccount\.banco/);
  assert.match(route, /Selecione uma conta bancária ativa antes de importar/);
  assert.match(route, /bankAccountId: String\(bankAccountId\)/);
  assert.match(route, /importFingerprint/);
  assert.doesNotMatch(route, /from "mongodb"/);
  assert.match(route, /isDuplicateKeyError/);
  assert.match(route, /const existing = await FinancialTransaction\.findOne/);
  assert.match(page, /classifyImportForReview/);
  assert.doesNotMatch(page, /resgat\|transfer\|ted\|doc\|pix entre/);
  assert.match(page, /Importação parcial/);
  assert.match(route, /summary:/);
  assert.match(
    route,
    /created\.length \|\| duplicates\.length \|\| failures\.length/,
  );
  assert.match(route, /status: 207/);
});
