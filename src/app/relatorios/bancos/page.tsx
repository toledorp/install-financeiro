"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Download,
  RefreshCw,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import {
  calculateBankSummary,
  getBankMovements,
  type BankReportAccount,
  type BankReportTransaction,
} from "@/lib/bank-report";
import { formatCivilDate } from "@/lib/financial-date";
import { formatMoney } from "@/lib/money";

type Account = BankReportAccount;
type Transaction = BankReportTransaction;

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const demoAccounts: Account[] = [
  {
    _id: "demo-itau",
    banco: "Itaú",
    nome: "Conta principal",
    saldoInicial: 5000,
  },
  {
    _id: "demo-bb",
    banco: "Banco do Brasil",
    nome: "Conta operacional",
    saldoInicial: 2500,
  },
];

const demoTransactions: Transaction[] = [
  {
    _id: "demo-1",
    descricao: "Recebimento de cliente",
    tipo: "Receita",
    valor: 3200,
    dataPagamento: "2026-12-02",
    bankAccountId: "demo-itau",
  },
  {
    _id: "demo-2",
    descricao: "Pagamento fornecedor",
    tipo: "Despesa",
    valor: 850,
    dataPagamento: "2026-12-05",
    bankAccountId: "demo-itau",
  },
  {
    _id: "demo-3",
    descricao: "Transferência entre contas",
    tipo: "Transferencia",
    valor: 1000,
    dataPagamento: "2026-12-08",
    bankAccountId: "demo-itau",
    bankAccountDestinoId: "demo-bb",
  },
  {
    _id: "demo-4",
    descricao: "Folha de pagamento",
    tipo: "Despesa",
    valor: 1800,
    dataPagamento: "2026-12-10",
    bankAccountId: "demo-bb",
  },
];

export default function BankReportPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accountId, setAccountId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState("");
  const [usingDemo, setUsingDemo] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [accountsResponse, transactionsResponse] = await Promise.all([
        apiFetch("/api/bank-accounts", { cache: "no-store" }),
        apiFetch("/api/transactions", { cache: "no-store" }),
      ]);
      const [accountsResult, transactionsResult] = await Promise.all([
        accountsResponse.json(),
        transactionsResponse.json(),
      ]);
      if (
        !accountsResponse.ok ||
        !accountsResult.success ||
        !Array.isArray(accountsResult.data) ||
        !transactionsResponse.ok ||
        !transactionsResult.success ||
        !Array.isArray(transactionsResult.data)
      )
        throw new Error();
      setAccounts(accountsResult.data);
      setTransactions(transactionsResult.data);
      setError("");
    } catch {
      setError("Não foi possível carregar o relatório.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function useDemoData() {
    setAccounts(demoAccounts);
    setTransactions(demoTransactions);
    setAccountId("");
    setStartDate("");
    setEndDate("");
    setError("");
    setUsingDemo(true);
    setLoading(false);
  }

  function useRealData() {
    setUsingDemo(false);
    void load();
  }

  const movements = useMemo(
    () => getBankMovements(transactions, accountId, startDate, endDate),
    [accountId, endDate, startDate, transactions],
  );

  const summary = useMemo(
    () => calculateBankSummary(accounts, movements, accountId),
    [accountId, accounts, movements],
  );

  function exportCsv() {
    const rows = [
      ["Data", "Descrição", "Tipo", "Direção", "Valor"],
      ...movements.map((item) => [
        formatCivilDate(item.date),
        item.descricao,
        item.tipo || "",
        item.direction,
        formatMoney(Math.abs(item.signedValue)),
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(";"),
      )
      .join("\n");
    const url = URL.createObjectURL(
      new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "relatorio-bancario.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <header className="border-b border-[#e9eeeb] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between px-4 sm:px-7">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-md bg-[#205b4f] text-white">
              <BarChart3 className="size-5" />
            </span>
            <span>
              <strong className="block text-sm text-[#203c35]">INSTALL</strong>
              <small className="text-[11px] text-[#87938e]">
                Central Financeira
              </small>
            </span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2 text-xs font-medium text-[#55796a]"
          >
            <ArrowLeft className="size-4" /> Dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-7">
        <p className="mb-2 text-[11px] font-semibold text-[#398162]">
          RELATÓRIOS
        </p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-semibold text-[#263b33]">
              Relatório por banco
            </h1>
            <p className="mt-1 text-sm text-[#718078]">
              Movimentação e saldo das contas bancárias.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={usingDemo ? useRealData : useDemoData}
            >
              {usingDemo ? "Usar dados reais" : "Usar demonstração"}
            </Button>
            <Button variant="outline" onClick={() => void load()}>
              <RefreshCw className="size-4" /> Atualizar
            </Button>
            <Button
              onClick={exportCsv}
              disabled={loading || movements.length === 0}
              className="bg-[#205b4f] hover:bg-[#174b3f]"
            >
              <Download className="size-4" /> Exportar CSV
            </Button>
          </div>
        </div>
        {usingDemo && (
          <p className="mt-4 rounded-md border border-[#d8eadf] bg-[#edf8f1] px-4 py-3 text-xs text-[#35785b]">
            Modo demonstração ativo. Nenhum dado foi salvo.
          </p>
        )}
        <Card className="mt-7 rounded-lg border-[#e7ece9] py-0 ring-0">
          <CardContent className="grid gap-4 p-5 md:grid-cols-3">
            <label className="text-xs font-medium text-[#52675b]">
              Banco
              <select
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[#dfe8e2] bg-white px-3 text-sm"
              >
                <option value="">Todos os bancos (consolidado)</option>
                {accounts.map((account) => (
                  <option key={account._id} value={account._id}>
                    {account.banco} · {account.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-[#52675b]">
              De
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[#dfe8e2] bg-white px-3 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-[#52675b]">
              Até
              <input
                type="date"
                min={startDate || undefined}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[#dfe8e2] bg-white px-3 text-sm"
              />
            </label>
          </CardContent>
        </Card>
        {(accountId || startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setAccountId("");
              setStartDate("");
              setEndDate("");
            }}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#55796a] hover:text-[#205b4f]"
          >
            <X className="size-3.5" /> Limpar filtros
          </button>
        )}
        {error && <p className="mt-4 text-sm text-[#a85343]">{error}</p>}
        {loading && (
          <p className="mt-5 text-sm text-[#718078]">Carregando movimentações...</p>
        )}
        <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Saldo inicial", summary.saldoInicial],
            ["Entradas", summary.entradas],
            ["Saídas", summary.saidas],
            ["Saldo final", summary.saldoFinal],
          ].map(([label, value]) => (
            <Card
              key={label}
              className="rounded-lg border-[#e7ece9] py-0 ring-0"
            >
              <CardContent className="p-5">
                <p className="text-xs text-[#718078]">{label}</p>
                <p className="mt-3 text-xl font-semibold text-[#2e7055]">
                  {currency.format(Number(value))}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>
        <section className="mt-5 overflow-hidden rounded-lg border border-[#e7ece9] bg-white">
          <div className="border-b border-[#edf1ee] p-5">
            <h2 className="text-[15px] font-semibold">Movimentações</h2>
            <p className="mt-1 text-xs text-[#718078]">
              {movements.length} lançamento(s) no filtro atual
            </p>
          </div>
          {movements.length === 0 ? (
            <p className="p-6 text-sm text-[#718078]">
              Nenhuma movimentação encontrada.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="bg-[#fafbfa] text-xs text-[#718078]">
                  <tr>
                    <th className="p-4">Data</th>
                    <th>Descrição</th>
                    <th>Tipo</th>
                    <th>Direção</th>
                    <th className="p-4 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((item) => (
                    <tr key={`${item._id}-${item.direction}`} className="border-t border-[#edf1ee]">
                      <td className="p-4">
                        {formatCivilDate(item.date)}
                      </td>
                      <td>{item.descricao}</td>
                      <td>{item.tipo || "—"}</td>
                      <td
                        className={
                          item.signedValue >= 0
                            ? "text-[#35785b]"
                            : "text-[#b45f4a]"
                        }
                      >
                        {item.direction}
                      </td>
                      <td className="p-4 text-right font-medium">
                        {formatMoney(Math.abs(item.signedValue))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
