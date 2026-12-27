import { addCents, subtractCents, tryToCents } from "./money.ts";

export function manualBankBalanceDelta(input: {
  totalPagar?: unknown;
  totalReceber?: unknown;
  dataPagamento?: unknown;
  dataRecebimento?: unknown;
}): number | null {
  const payable = tryToCents(Number(input.totalPagar || 0));
  const receivable = tryToCents(Number(input.totalReceber || 0));
  if (payable === null || receivable === null) return null;
  let delta = 0;
  if (input.dataPagamento) delta = subtractCents(delta, payable);
  if (input.dataRecebimento) delta = addCents(delta, receivable);
  return delta;
}
