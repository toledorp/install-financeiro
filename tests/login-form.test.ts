import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

test("botão de login envia o formulário e preserva o estado de processamento", () => {
  const source = readFileSync(
    resolve(process.cwd(), "src/app/login/page.tsx"),
    "utf8",
  );
  assert.match(source, /<form[^>]+onSubmit=\{submit\}/);
  assert.match(source, /<Button type="submit"/);
  assert.match(source, /disabled=\{loading\}/);
  assert.match(source, /setError\(""\)/);
  assert.match(source, /response\.status === 401/);
  assert.match(source, /response\.status === 503/);
  assert.match(source, /Não foi possível iniciar a sessão/);
});
