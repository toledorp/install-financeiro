import test from "node:test";
import assert from "node:assert/strict";
import Transaction from "../src/models/Transaction.ts";

test("a unicidade de importação não restringe lançamentos manuais", () => {
  const index = Transaction.schema.indexes().find(([keys]) =>
    keys.bankAccountId === 1 && keys.importFingerprint === 1,
  );
  assert.ok(index);
  assert.equal(index[1].unique, true);
  assert.deepEqual(index[1].partialFilterExpression, {
    importFingerprint: { $type: "string" },
  });
});
