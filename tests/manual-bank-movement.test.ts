import test from "node:test";
import assert from "node:assert/strict";
import { manualBankBalanceDelta } from "../src/lib/manual-bank-movement.ts";

test("cada valor afeta o saldo apenas com sua própria data", () => {
  assert.equal(manualBankBalanceDelta({ totalPagar: 100 }), 0);
  assert.equal(manualBankBalanceDelta({ totalPagar: 100, dataPagamento: "2026-01-01" }), -10000);
  assert.equal(manualBankBalanceDelta({ totalReceber: 40 }), 0);
  assert.equal(manualBankBalanceDelta({ totalReceber: 40, dataRecebimento: "2026-01-02" }), 4000);
  assert.equal(manualBankBalanceDelta({ totalPagar: 100, totalReceber: 40, dataPagamento: "2026-01-01" }), -10000);
  assert.equal(manualBankBalanceDelta({ totalPagar: 100, totalReceber: 40, dataRecebimento: "2026-01-02" }), 4000);
  assert.equal(manualBankBalanceDelta({ totalPagar: 100, totalReceber: 40, dataPagamento: "2026-01-01", dataRecebimento: "2026-01-02" }), -6000);
});
