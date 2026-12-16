import assert from "node:assert/strict";
import test from "node:test";
import {
  civilDateDistanceInDays,
  civilDateToUtcDate,
  compareCivilDates,
  formatCivilDate,
  isCivilDateInRange,
  isValidCivilDate,
  normalizeCivilDate,
  FinancialDateError,
} from "../src/lib/financial-date.ts";

test("formata o contrato JSON real de Date BSON sem deslocamento de fuso", async () => {
  const response = Response.json({ data: [
    { dataPagamento: new Date("2026-12-01T00:00:00.000Z") },
    { dataVencimento: new Date("2026-12-31T23:59:59.999Z") },
    { dataPagamento: "2028-02-29" },
    { dataPagamento: null },
    {},
    { dataPagamento: "2026-02-30T00:00:00.000Z" },
  ] });
  const { data } = await response.json();
  assert.equal(data[0].dataPagamento, "2026-12-01T00:00:00.000Z");
  const originalTz = process.env.TZ;
  try {
    for (const tz of ["UTC", "America/Sao_Paulo", "Pacific/Kiritimati"]) {
      process.env.TZ = tz;
      assert.deepEqual(data.map((item: Record<string, unknown>) =>
        formatCivilDate(item.dataPagamento ?? item.dataVencimento)), [
        "01/12/2026", "31/12/2026", "29/02/2028",
        "Data não informada", "Data não informada", "Data inválida",
      ]);
    }
  } finally {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  }
});

test("exibição sinaliza datas ausentes e inválidas sem lançar ou normalizar calendário", () => {
  for (const value of [undefined, null, ""])
    assert.equal(formatCivilDate(value), "Data não informada");
  for (const value of ["2026-02-29", "2026-04-31T00:00:00.000Z",
    "2026-12-01T24:00:00.000Z", "2026-12-01T00:60:00Z",
    "01/12/2026", "invalida", 123, {}, new Date(NaN)])
    assert.equal(formatCivilDate(value), "Data inválida");
  assert.equal(formatCivilDate("2026-12-01T03:00:00Z"), "01/12/2026");
  assert.equal(formatCivilDate(new Date("2026-12-01T00:00:00Z")), "01/12/2026");
});

test("compatibilidade de exibição não flexibiliza normalização financeira", () => {
  for (const value of ["2026-12-01T00:00:00.000Z", "2026-02-30", "01/12/2026"])
    assert.throws(() => normalizeCivilDate(value), FinancialDateError);
  assert.equal(normalizeCivilDate("2026-12-01"), "2026-12-01");
});

test("preserva datas civis e valida calendários bissextos", () => {
  assert.equal(isValidCivilDate("2026-12-01"), true);
  assert.equal(formatCivilDate("2026-12-01"), "01/12/2026");
  assert.equal(isValidCivilDate("2026-02-29"), false);
  assert.equal(isValidCivilDate("2028-02-29"), true);
  assert.equal(isValidCivilDate("2026-04-31"), false);
  assert.equal(isValidCivilDate("2026-13-01"), false);
  assert.equal(isValidCivilDate(""), false);
});

test("usa intervalo inclusivo e comparação independente do fuso local", () => {
  assert.equal(
    isCivilDateInRange("2026-12-01", "2026-12-01", "2026-12-31"),
    true,
  );
  assert.equal(
    isCivilDateInRange("2026-12-31", "2026-12-01", "2026-12-31"),
    true,
  );
  assert.equal(compareCivilDates("2026-01-01", "2025-12-31"), 1);
  assert.equal(
    civilDateToUtcDate("2026-12-01")?.toISOString(),
    "2026-12-01T00:00:00.000Z",
  );
  assert.equal(civilDateDistanceInDays("2026-12-01", "2026-12-04"), 3);
});

test("mantém a data civil nos fusos homologados", () => {
  const originalTz = process.env.TZ;
  for (const timeZone of ["UTC", "America/Sao_Paulo"]) {
    process.env.TZ = timeZone;
    assert.equal(formatCivilDate("2026-12-15"), "15/12/2026");
    assert.equal(formatCivilDate("2026-12-30"), "30/12/2026");
  }
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});
