import assert from "node:assert/strict";
import test from "node:test";

import { normalizeSupplierPayload, onlyDigits } from "../src/lib/supplier-validation.ts";

const validSupplier = {
  nomeRazaoSocial: "Fornecedor de Teste Ltda.",
  tipoDocumento: "CNPJ",
  documento: "12.345.678/0001-90",
  rua: "Rua das Flores",
  numero: "100",
  bairro: "Centro",
  cidade: "São Paulo",
  estado: "sp",
};

test("normaliza documento e estado do fornecedor", () => {
  const result = normalizeSupplierPayload(validSupplier);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.data.documento, "12345678000190");
  assert.equal(result.data.estado, "SP");
});

test("exige o tamanho correto para CPF e CNPJ", () => {
  const result = normalizeSupplierPayload({
    ...validSupplier,
    tipoDocumento: "CPF",
    documento: "123.456.789-0",
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.error, /CPF/);
});

test("remove caracteres não numéricos sem alterar o valor original", () => {
  assert.equal(onlyDigits("12.345.678/0001-90"), "12345678000190");
  assert.equal(onlyDigits(123), "");
});
