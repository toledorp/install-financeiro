export const MONEY_SCALE = 100;
export const MAX_SAFE_CENTS = Math.floor(Number.MAX_SAFE_INTEGER);

export class MoneyValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyValidationError";
  }
}

function assertSafeCents(value: number) {
  if (!Number.isSafeInteger(value)) {
    throw new MoneyValidationError("O valor monetário excede o limite seguro.");
  }
  return value;
}

function parseDecimalString(value: string) {
  const text = value.trim().replace(/^R\$\s*/i, "");
  const normalized = text.includes(",")
    ? text.replace(/\./g, "").replace(",", ".")
    : text;
  const match = normalized.match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) throw new MoneyValidationError("invalid monetary value");
  const whole = BigInt(`${match[1]}${match[2]}`);
  const fraction = BigInt((match[3] ?? "").padEnd(2, "0"));
  const cents =
    whole * BigInt(MONEY_SCALE) +
    (whole < BigInt(0) ? -fraction : fraction);
  if (cents > BigInt(MAX_SAFE_CENTS) || cents < BigInt(-MAX_SAFE_CENTS))
    throw new MoneyValidationError("safe monetary limit exceeded");
  return Number(cents) / MONEY_SCALE;
}

/** Converts a real-denominated value to integer cents without implicit rounding. */
export function toCents(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new MoneyValidationError("O valor monetário deve ser finito.");
  }
  const cents = value * MONEY_SCALE;
  const rounded = Math.round(cents);
  const floatingPointTolerance = Math.max(
    1e-9,
    Number.EPSILON * Math.max(1, Math.abs(cents)) * 4,
  );
  if (Math.abs(cents - rounded) > floatingPointTolerance) {
    throw new MoneyValidationError(
      "O valor monetário deve ter no máximo duas casas decimais.",
    );
  }
  return assertSafeCents(rounded);
}

export function tryToCents(value: unknown): number | null {
  try {
    return toCents(value);
  } catch {
    return null;
  }
}

export function fromCents(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new MoneyValidationError("Os centavos devem ser um inteiro seguro.");
  }
  return value / MONEY_SCALE;
}

export function addCents(left: number, right: number): number {
  return assertSafeCents(assertSafeCents(left) + assertSafeCents(right));
}

export function subtractCents(left: number, right: number): number {
  return assertSafeCents(assertSafeCents(left) - assertSafeCents(right));
}

export function sumCents(values: Iterable<number>): number {
  let total = 0;
  for (const value of values) total = addCents(total, assertSafeCents(value));
  return total;
}

export function compareMoney(left: number, right: number): -1 | 0 | 1 {
  const leftCents = toCents(left);
  const rightCents = toCents(right);
  return leftCents < rightCents ? -1 : leftCents > rightCents ? 1 : 0;
}

export function normalizeMoney(value: number): number {
  return fromCents(toCents(value));
}

/** Parses the Brazilian or invariant decimal notation used by CSV/OFX imports. */
export function parseMoneyInput(value: unknown): number {
  if (typeof value === "number") return normalizeMoney(value);
  if (typeof value !== "string" || !value.trim()) {
    throw new MoneyValidationError("O valor monetário é inválido.");
  }
  const text = value.trim().replace(/^R\$\s*/i, "");
  const normalized = text.includes(",")
    ? text.replace(/\./g, "").replace(",", ".")
    : text;
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    throw new MoneyValidationError("O valor monetário é inválido.");
  }
  return parseDecimalString(value);
}

export function formatMoney(value: number, locale = "pt-BR") {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "BRL",
  }).format(normalizeMoney(value));
}
