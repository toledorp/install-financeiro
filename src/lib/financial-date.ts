const CIVIL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export class FinancialDateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FinancialDateError";
  }
}

function parts(value: string) {
  const match = CIVIL_DATE_PATTERN.exec(value);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function isValidCivilDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parsed = parts(value);
  if (!parsed || parsed.month < 1 || parsed.month > 12 || parsed.day < 1)
    return false;
  const lastDay = new Date(Date.UTC(parsed.year, parsed.month, 0)).getUTCDate();
  return parsed.day <= lastDay;
}

export function normalizeCivilDate(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (value instanceof Date) return dateToCivilDate(value);
  if (typeof value !== "string" || !isValidCivilDate(value)) {
    throw new FinancialDateError("A data financeira é inválida.");
  }
  return value;
}

export function assertCivilDate(value: unknown): string {
  const normalized = normalizeCivilDate(value);
  if (!normalized)
    throw new FinancialDateError("A data financeira é obrigatória.");
  return normalized;
}

export function dateToCivilDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new FinancialDateError("A data financeira é inválida.");
  return `${date.getUTCFullYear().toString().padStart(4, "0")}-${(date.getUTCMonth() + 1).toString().padStart(2, "0")}-${date.getUTCDate().toString().padStart(2, "0")}`;
}

export function civilDateToUtcDate(value: unknown): Date | undefined {
  const normalized = normalizeCivilDate(value);
  return normalized ? new Date(`${normalized}T00:00:00.000Z`) : undefined;
}

export function formatCivilDate(value: unknown): string {
  const normalized = normalizeCivilDate(value);
  if (!normalized) return "";
  const parsed = parts(normalized)!;
  return `${parsed.day.toString().padStart(2, "0")}/${parsed.month.toString().padStart(2, "0")}/${parsed.year}`;
}

export function compareCivilDates(left: unknown, right: unknown): -1 | 0 | 1 {
  const a = assertCivilDate(left);
  const b = assertCivilDate(right);
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isCivilDateInRange(
  value: unknown,
  start?: unknown,
  end?: unknown,
) {
  const date = assertCivilDate(value);
  const normalizedStart = normalizeCivilDate(start);
  const normalizedEnd = normalizeCivilDate(end);
  return (
    (!normalizedStart || date >= normalizedStart) &&
    (!normalizedEnd || date <= normalizedEnd)
  );
}

export function civilDateDistanceInDays(left: unknown, right: unknown) {
  const a = civilDateToUtcDate(left)!.getTime();
  const b = civilDateToUtcDate(right)!.getTime();
  return Math.abs(a - b) / 86_400_000;
}

export function formatTimestamp(value: Date | string, timeZone = "UTC") {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value));
}
