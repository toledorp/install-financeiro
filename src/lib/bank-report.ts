import { isCanonicalTransfer } from "./transfer-integrity.ts";

export type BankReportAccount = {
  _id: string;
  banco: string;
  nome: string;
  saldoInicial: number;
};

export type BankReportTransaction = {
  _id: string;
  descricao: string;
  tipo?: string;
  status?: string | null;
  valor: number;
  dataPagamento?: string | null;
  dataVencimento?: string | null;
  createdAt?: string;
  bankAccountId?: string | null;
  bankAccountDestinoId?: string | null;
  transferenciaComId?: string | null;
};

export type BankReportMovement = BankReportTransaction & {
  date: string;
  direction: string;
  signedValue: number;
};

function referenceDate(item: BankReportTransaction) {
  return item.dataPagamento || item.dataVencimento || item.createdAt || "";
}

export function getBankMovements(
  transactions: BankReportTransaction[],
  accountId: string,
  startDate: string,
  endDate: string,
): BankReportMovement[] {
  return transactions.flatMap((item) => {
    if (!isCanonicalTransfer(item, transactions)) return [];
    const date = referenceDate(item);
    const normalizedDate = date
      ? new Date(date).toISOString().slice(0, 10)
      : "";
    if (
      (startDate && normalizedDate < startDate) ||
      (endDate && normalizedDate > endDate)
    )
      return [];
    if (
      accountId &&
      item.bankAccountId !== accountId &&
      item.bankAccountDestinoId !== accountId
    )
      return [];
    let direction =
      item.tipo === "Receita"
        ? "Entrada"
        : item.tipo === "Despesa"
          ? "Saída"
          : item.tipo || "Movimentação";
    let signedValue = item.tipo === "Despesa" ? -item.valor : item.valor;
    if (item.tipo === "Transferencia") {
      direction = item.bankAccountDestinoId === accountId ? "Entrada" : "Saída";
      signedValue = direction === "Saída" ? -item.valor : item.valor;
    }
    return [{ ...item, date, direction, signedValue }];
  });
}

export function calculateBankSummary(
  accounts: BankReportAccount[],
  movements: BankReportMovement[],
  accountId: string,
) {
  const entradas = movements
    .filter((item) => item.signedValue > 0)
    .reduce((sum, item) => sum + item.signedValue, 0);
  const saidas = movements
    .filter((item) => item.signedValue < 0)
    .reduce((sum, item) => sum + Math.abs(item.signedValue), 0);
  const account = accounts.find((item) => item._id === accountId);
  const saldoInicial = account
    ? account.saldoInicial
    : accounts.reduce((sum, item) => sum + item.saldoInicial, 0);
  return {
    saldoInicial,
    entradas,
    saidas,
    saldoFinal: saldoInicial + entradas - saidas,
  };
}
