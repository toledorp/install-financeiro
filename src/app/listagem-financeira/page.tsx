"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Filter,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  WalletCards,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { fromCents, sumCents, subtractCents, toCents } from "@/lib/money";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Transaction = {
  _id: string;
  tipo?: string;
  descricao: string;
  centroCusto?: string;
  valor: number;
  status?: string;
  dataVencimento?: string;
  createdAt: string;
};

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; transactions: Transaction[] };

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function typeLabel(value?: string) {
  return value === "Transferencia" ? "Transferência" : value || "—";
}

function statusClass(status?: string) {
  if (status === "Pago") return "bg-[#edf6f0] text-[#498362]";
  if (status === "Vencido") return "bg-[#fbeeea] text-[#b76552]";
  return "bg-[#faf3e4] text-[#9b792f]";
}

const summaryCards = [
  {
    label: "Receitas",
    icon: ArrowDownLeft,
    tone: "bg-[#e6f4ee] text-[#26815f]",
  },
  {
    label: "Despesas",
    icon: ArrowUpRight,
    tone: "bg-[#fceee9] text-[#c66b4e]",
  },
  {
    label: "Registros filtrados",
    icon: ReceiptText,
    tone: "bg-[#eaf0f6] text-[#557895]",
  },
  { label: "Saldo", icon: WalletCards, tone: "bg-[#e8f1f0] text-[#357f78]" },
];

export default function ListagemFinanceiraPage() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState("Todos");
  const [status, setStatus] = useState("Todos");

  useEffect(() => {
    const controller = new AbortController();
    async function loadTransactions() {
      try {
        const response = await apiFetch("/api/transactions", {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data)) {
          throw new Error(
            result.error || "Não foi possível carregar os lançamentos.",
          );
        }
        const transactions = result.data.flatMap(
          (
            item: Transaction & { totalPagar?: number; totalReceber?: number; dataPagamento?: string | null; dataRecebimento?: string | null },
          ) => {
            if (item.totalPagar == null && item.totalReceber == null)
              return [{ ...item, status: item.dataPagamento ? "Pago" : item.status === "Vencido" ? "Vencido" : "Aberto" }];
            return [
              ...(item.totalPagar
                ? [{ ...item, tipo: "Despesa", valor: item.totalPagar, status: item.dataPagamento ? "Pago" : item.status === "Vencido" ? "Vencido" : "Aberto" }]
                : []),
              ...(item.totalReceber
                ? [{ ...item, tipo: "Receita", valor: item.totalReceber, status: item.dataRecebimento ? "Pago" : item.status === "Vencido" ? "Vencido" : "Aberto" }]
                : []),
            ];
          },
        );
        setState({ status: "success", transactions });
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Não foi possível carregar os lançamentos.",
          });
        }
      }
    }
    void loadTransactions();
    return () => controller.abort();
  }, [attempt]);

  const transactions = useMemo(
    () => (state.status === "success" ? state.transactions : []),
    [state],
  );
  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    return transactions.filter((transaction) => {
      const matchesSearch =
        !query ||
        [transaction.descricao, transaction.centroCusto].some((value) =>
          value?.toLocaleLowerCase("pt-BR").includes(query),
        );
      return (
        matchesSearch &&
        (tipo === "Todos" || transaction.tipo === tipo) &&
        (status === "Todos" || transaction.status === status)
      );
    });
  }, [search, status, tipo, transactions]);

  const totals = useMemo(
    () =>
      filteredTransactions.reduce(
        (summary, transaction) => {
          if (transaction.tipo === "Receita")
            summary.receitas = fromCents(
              sumCents([toCents(summary.receitas), toCents(transaction.valor)]),
            );
          if (transaction.tipo === "Despesa")
            summary.despesas = fromCents(
              sumCents([toCents(summary.despesas), toCents(transaction.valor)]),
            );
          return summary;
        },
        { receitas: 0, despesas: 0 },
      ),
    [filteredTransactions],
  );

  const summaryValues = [
    currency.format(totals.receitas),
    currency.format(totals.despesas),
    filteredTransactions.length.toString(),
    currency.format(
      fromCents(
        subtractCents(toCents(totals.receitas), toCents(totals.despesas)),
      ),
    ),
  ];

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <header className="border-b border-[#e9eeeb] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-9">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3"
            aria-label="INSTALL Central Financeira - dashboard"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#205b4f] text-white">
              <BarChart3 className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-[#203c35]">
                INSTALL
              </span>
              <span className="block text-[11px] text-[#87938e]">
                Central Financeira
              </span>
            </span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2 text-xs font-medium text-[#55796a] hover:text-[#205b4f]"
          >
            <ArrowLeft className="size-4" /> Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-7 lg:px-9 lg:py-10">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold text-[#398162]">
              FINANCEIRO
            </p>
            <h1 className="text-[26px] leading-tight font-semibold text-[#263b33]">
              Listagem Financeira
            </h1>
            <p className="mt-2 text-[13px] text-[#718078]">
              Consulte, filtre e acompanhe todos os movimentos financeiros.
            </p>
          </div>
          <Link
            href="/lancamentos/pagamentos"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-[#205b4f] px-4 text-sm font-medium text-white hover:bg-[#174b3f]"
          >
            <Plus className="size-4" /> Novo lançamento
          </Link>
        </div>

        <section
          aria-label="Resumo da listagem"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          {summaryCards.map(({ label, icon: Icon, tone }, index) => (
            <Card
              key={label}
              className="rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0"
            >
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-[12px] font-medium text-[#718078]">
                    {label}
                  </p>
                  <p className="mt-2 text-lg font-semibold text-[#263b33]">
                    {summaryValues[index]}
                  </p>
                </div>
                <span
                  className={`flex size-9 items-center justify-center rounded-md ${tone}`}
                >
                  <Icon className="size-[18px]" strokeWidth={1.8} />
                </span>
              </CardContent>
            </Card>
          ))}
        </section>

        <Card className="mt-6 gap-0 rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
          <CardContent className="border-b border-[#edf1ee] p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <Filter className="size-4 text-[#398162]" />
              <h2 className="text-[15px] font-semibold">Filtros</h2>
              <span className="text-xs text-[#87958d]">
                Refine os resultados da listagem
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px_auto]">
              <label className="relative block">
                <span className="sr-only">Buscar lançamento</span>
                <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-[#9aa9a0]" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar por descrição, centro de custo..."
                  className="h-10 rounded-md border-[#dfe8e2] bg-white pl-9 text-sm"
                />
              </label>
              <select
                value={tipo}
                onChange={(event) => setTipo(event.target.value)}
                className="h-10 rounded-md border border-[#dfe8e2] bg-white px-3 text-sm text-[#52675b]"
              >
                <option>Todos</option>
                <option>Receita</option>
                <option>Despesa</option>
                <option>Transferencia</option>
                <option>Emprestimo</option>
                <option>Investimento</option>
              </select>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="h-10 rounded-md border border-[#dfe8e2] bg-white px-3 text-sm text-[#52675b]"
              >
                <option>Todos</option>
                <option>Pago</option>
                <option>Aberto</option>
                <option>Vencido</option>
              </select>
              <Button
                variant="outline"
                className="h-10 border-[#dfe8e2] text-[#55796a]"
                onClick={() => {
                  setSearch("");
                  setTipo("Todos");
                  setStatus("Todos");
                }}
              >
                Limpar
              </Button>
            </div>
          </CardContent>

          {state.status === "loading" && (
            <div
              role="status"
              className="flex min-h-48 items-center justify-center gap-2 px-6 text-sm text-[#718078]"
            >
              <RefreshCw className="size-4 animate-spin" /> Carregando
              lançamentos...
            </div>
          )}
          {state.status === "error" && (
            <div
              role="alert"
              className="flex min-h-48 flex-col items-center justify-center gap-3 px-6 text-center"
            >
              <p className="text-sm font-medium text-[#a85343]">
                {state.message}
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  setState({ status: "loading" });
                  setAttempt((value) => value + 1);
                }}
                className="border-[#dfe8e2] text-[#35785b]"
              >
                <RefreshCw /> Tentar novamente
              </Button>
            </div>
          )}
          {state.status === "success" && filteredTransactions.length === 0 && (
            <div className="flex min-h-48 flex-col items-center justify-center gap-2 px-6 text-center">
              <ReceiptText className="size-6 text-[#a4b5aa]" />
              <p className="text-sm font-medium text-[#52675b]">
                Nenhum lançamento encontrado
              </p>
              <p className="text-xs text-[#87958d]">
                Tente ajustar os filtros ou cadastre um novo lançamento.
              </p>
            </div>
          )}
          {state.status === "success" && filteredTransactions.length > 0 && (
            <div className="overflow-x-auto">
              <Table className="min-w-[880px]">
                <TableHeader className="bg-[#fafbfa]">
                  <TableRow className="border-[#edf1ee] hover:bg-transparent">
                    <TableHead className="px-6 text-xs text-[#87958d]">
                      Data
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Descrição
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Tipo
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Centro de custo
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Status
                    </TableHead>
                    <TableHead className="px-6 text-right text-xs text-[#87958d]">
                      Valor
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.map((transaction) => (
                    <TableRow
                      key={`${transaction._id}-${transaction.tipo}`}
                      className="border-[#f0f3f1]"
                    >
                      <TableCell className="px-6 py-4 text-[#718078]">
                        {formatDate(
                          transaction.dataVencimento || transaction.createdAt,
                        )}
                      </TableCell>
                      <TableCell
                        className="max-w-[300px] truncate px-4 py-4 font-medium text-[#354a3e]"
                        title={transaction.descricao}
                      >
                        {transaction.descricao}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-[#61746a]">
                        {typeLabel(transaction.tipo)}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-[#718078]">
                        {transaction.centroCusto || "—"}
                      </TableCell>
                      <TableCell className="px-4 py-4">
                        {transaction.status ? (
                          <Badge
                            className={`rounded-md px-2 font-medium ${statusClass(transaction.status)}`}
                          >
                            {transaction.status}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell
                        className={`px-6 py-4 text-right font-semibold tabular-nums ${transaction.tipo === "Despesa" ? "text-[#b76552]" : "text-[#35785b]"}`}
                      >
                        {currency.format(transaction.valor)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
