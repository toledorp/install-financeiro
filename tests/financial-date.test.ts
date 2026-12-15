import assert from "node:assert/strict";
import test from "node:test";
import {
  civilDateDistanceInDays,
  civilDateToUtcDate,
  compareCivilDates,
  formatCivilDate,
  isCivilDateInRange,
  isValidCivilDate,
} from "../src/lib/financial-date.ts";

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
