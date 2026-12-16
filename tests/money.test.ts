import assert from "node:assert/strict";
import test from "node:test";
import {
  addCents,
  compareMoney,
  fromCents,
  parseMoneyInput,
  subtractCents,
  sumCents,
  tryToCents,
  toCents,
} from "../src/lib/money.ts";

test("calcula em centavos sem erro de ponto flutuante", () => {
  for (const value of [0.01, 0.1, 0.29, 0.57, 1.01, 1.15]) {
    assert.equal(fromCents(toCents(value)), value);
  }
  assert.equal(fromCents(addCents(toCents(0.1), toCents(0.2))), 0.3);
  assert.equal(fromCents(subtractCents(toCents(0.3), toCents(0.1))), 0.2);
  assert.equal(toCents(1234.56), 123456);
  assert.equal(fromCents(123456), 1234.56);
  assert.equal(sumCents(Array.from({ length: 100 }, () => toCents(0.01))), 100);
});

test("aceita formato brasileiro e compara valores normalizados", () => {
  assert.equal(parseMoneyInput("R$ 1.234,56"), 1234.56);
  assert.equal(compareMoney(10.1, 10.1), 0);
  assert.equal(compareMoney(-1, 0), -1);
});

test("preserva centavos em valores grandes na notação decimal invariável", () => {
  assert.equal(parseMoneyInput("1226597.59"), 1226597.59);
  assert.equal(toCents(parseMoneyInput("1226597.59")), 122659759);
});

test("rejeita valores não finitos, frações de centavo e overflow", () => {
  assert.throws(() => toCents(Number.NaN));
  assert.throws(() => toCents(Number.POSITIVE_INFINITY));
  assert.throws(() => toCents(1.001));
  assert.throws(() => toCents(Number.MAX_SAFE_INTEGER));
  assert.equal(tryToCents(1.005), null);
  assert.throws(() => sumCents([Number.MAX_SAFE_INTEGER, 1]));
});
