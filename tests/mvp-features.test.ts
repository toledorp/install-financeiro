import assert from "node:assert/strict";
import test from "node:test";

import { disabledFeatureForPath, isMvpFeatureEnabled } from "../src/lib/mvp-features.ts";

test("MVP mantém funcionalidades avançadas desabilitadas por padrão", () => {
  delete process.env.MVP_ENABLE_IMPORT;
  delete process.env.MVP_ENABLE_RECONCILIATION;
  delete process.env.MVP_ENABLE_TRANSFERS;
  delete process.env.MVP_ENABLE_DEMO;
  assert.equal(isMvpFeatureEnabled("importacao"), false);
  assert.equal(isMvpFeatureEnabled("conciliacao"), false);
  assert.equal(isMvpFeatureEnabled("transferencias"), false);
  assert.equal(isMvpFeatureEnabled("demonstracao"), false);
});

test("identifica páginas avançadas que devem ser bloqueadas", () => {
  assert.equal(disabledFeatureForPath("/importacao-csv"), "importacao");
  assert.equal(disabledFeatureForPath("/conciliacao"), "conciliacao");
  assert.equal(disabledFeatureForPath("/relatorios/bancos"), "demonstracao");
  assert.equal(disabledFeatureForPath("/lancamentos"), null);
});
