import { isCanonicalTransfer } from "./transfer-integrity.ts";
import { dateToCivilDate, isCivilDateInRange } from "./financial-date.ts";
import {
  addCents,
  fromCents,
  subtractCents,
  toCents,
  tryToCents,
} from "./money.ts";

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
  dataRecebimento?: string | null;
  totalPagar?: number | null;
  totalReceber?: number | null;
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
    if (item.totalPagar != null || item.totalReceber != null) {
      if (
        accountId &&
        String(item.bankAccountId ?? "") !== String(accountId)
      )
        return [];
      return [
        { date: item.dataPagamento, value: item.totalPagar, direction: "Saída", sign: -1 },
        { date: item.dataRecebimento, value: item.totalReceber, direction: "Entrada", sign: 1 },
      ].flatMap(({ date, value, direction, sign }) => {
        if (!date || !value) return [];
        try {
          if (!isCivilDateInRange(dateToCivilDate(date), startDate, endDate)) return [];
          const cents = tryToCents(value);
          if (cents === null) return [];
          return [{ ...item, date, direction, signedValue: fromCents(cents * sign) }];
        } catch { return []; }
      });
    }
    if (!item.dataPagamento) return [];
    const date = referenceDate(item);
    let normalizedDate = "";
    try {
      normalizedDate = date ? dateToCivilDate(date) : "";
    } catch {
      return [];
    }
    if (
      normalizedDate &&
      !isCivilDateInRange(normalizedDate, startDate, endDate)
    )
      return [];
    if (
      accountId &&
      String(item.bankAccountId ?? "") !== String(accountId) &&
      String(item.bankAccountDestinoId ?? "") !== String(accountId)
    )
      return [];
    const valueCents = tryToCents(item.valor);
    if (valueCents === null) return [];

    if (
      !accountId &&
      item.tipo === "Transferencia" &&
      item.bankAccountId &&
      item.bankAccountDestinoId
    ) {
      return [
        {
          ...item,
          date,
          direction: "Saída",
          signedValue: fromCents(-valueCents),
        },
        {
          ...item,
          date,
          direction: "Entrada",
          signedValue: fromCents(valueCents),
        },
      ];
    }

    let direction =
      item.tipo === "Receita"
        ? "Entrada"
        : item.tipo === "Despesa"
          ? "Saída"
          : item.tipo || "Movimentação";
    let signedCents = item.tipo === "Despesa" ? -valueCents : valueCents;
    if (item.tipo === "Transferencia") {
      direction =
        String(item.bankAccountDestinoId ?? "") === String(accountId)
          ? "Entrada"
          : "Saída";
      signedCents = direction === "Saída" ? -valueCents : valueCents;
    }
    return [{ ...item, date, direction, signedValue: fromCents(signedCents) }];
  });
}

export function calculateBankSummary(
  accounts: BankReportAccount[],
  movements: BankReportMovement[],
  accountId: string,
) {
  const entradas = movements
    .filter((item) => item.signedValue > 0)
    .reduce((sum, item) => addCents(sum, toCents(item.signedValue)), 0);
  const saidas = movements
    .filter((item) => item.signedValue < 0)
    .reduce(
      (sum, item) => addCents(sum, toCents(Math.abs(item.signedValue))),
      0,
    );
  const account = accounts.find((item) => item._id === accountId);
  const initialValues = (account ? [account] : accounts).map((item) =>
    tryToCents(item.saldoInicial),
  );
  const saldoInicialCents = initialValues.reduce<number>((sum, value) => {
    if (value === null) return sum;
    return addCents(sum, value!);
  }, 0);
  const invalidValues = initialValues.filter((value) => value === null).length;
  return {
    saldoInicial: fromCents(saldoInicialCents),
    entradas: fromCents(entradas),
    saidas: fromCents(saidas),
    saldoFinal: fromCents(
      subtractCents(addCents(saldoInicialCents, entradas), saidas),
    ),
    invalidValues,
  };
}
