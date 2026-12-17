import assert from "node:assert/strict";
import test from "node:test";

import {
  buildImportFingerprint,
  classifyImportForReview,
  extractBankReference,
} from "../src/lib/import-validation.ts";

const base = {
  bankAccountId: "507f1f77bcf86cd799439011",
  origem: "CSV" as const,
  tipo: "Despesa",
  descricao: "Fornecedor ABC",
  valor: 100.5,
  status: "Pago",
  dataMovimento: "2026-01-10",
};

test("a impressão digital não deduplica movimentos legítimos apenas por data e valor", () => {
  assert.notEqual(
    buildImportFingerprint(base),
    buildImportFingerprint({ ...base, descricao: "Fornecedor XYZ" }),
  );
});

test("referência externa reforça a identidade sem ocultar movimento diferente", () => {
  const first = buildImportFingerprint({ ...base, referencia: "FIT-123" });
  const repeated = buildImportFingerprint({
    ...base,
    referencia: " FIT-123 ",
  });
  assert.equal(first, repeated);
  assert.notEqual(
    first,
    buildImportFingerprint({
      ...base,
      referencia: "FIT-123",
      descricao: "Outro movimento",
    }),
  );
  assert.notEqual(
    buildImportFingerprint({ ...base, sourceRow: 10 }),
    buildImportFingerprint({ ...base, sourceRow: 11 }),
  );
  assert.equal(
    buildImportFingerprint({ ...base, sourceRow: 10 }),
    buildImportFingerprint({ ...base, sourceRow: 10 }),
  );
});

test("movimentos sensíveis ficam pendentes de revisão sem inventar classificação", () => {
  const review = classifyImportForReview({
    tipo: "Receita",
    descricao: "Resgate CDB",
  });
  assert.equal(review.requiresReview, true);
  assert.match(review.reason ?? "", /classificação/);
  assert.equal(
    classifyImportForReview({ tipo: "Despesa", descricao: "Aluguel" })
      .requiresReview,
    false,
  );
});

test("rótulo Documento não é confundido com operação DOC", () => {
  assert.equal(extractBankReference("Documento: 123456"), "123456");
  assert.equal(
    classifyImportForReview({
      tipo: "Despesa",
      descricao: "Pagamento fornecedor",
      observacoes: "Documento: 123456",
      origem: "CSV",
    }).requiresReview,
    false,
  );
  assert.equal(
    classifyImportForReview({
      tipo: "Despesa",
      descricao: "Transferência entre contas",
      origem: "CSV",
    }).requiresReview,
    true,
  );
});
