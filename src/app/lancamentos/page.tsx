"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  dataPagamento?: string;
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

const dateFormatter = new Intl.DateTimeFormat("pt-BR");

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function formatCalendarDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(date);
}

export default function LancamentosPage() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function deleteTransaction(transaction: Transaction) {
    if (!window.confirm(`Excluir o lançamento "${transaction.descricao}"?`)) return;
    setDeletingId(transaction._id);
    try {
      const response = await fetch(`/api/transactions/${transaction._id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Não foi possível excluir o lançamento.");
      setState((current) => current.status === "success"
        ? { status: "success", transactions: current.transactions.filter((item) => item._id !== transaction._id) }
        : current);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Não foi possível excluir o lançamento.");
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadTransactions() {
      try {
        const response = await fetch("/api/transactions", {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();

        if (!response.ok || !result.success || !Array.isArray(result.data)) {
          throw new Error(
            result.error || "Não foi possível carregar os lançamentos.",
          );
        }

        setState({ status: "success", transactions: result.data });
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
              Lançamentos
            </h1>
            <p className="mt-2 text-[13px] text-[#718078]">
              Acompanhe os lançamentos financeiros da sua empresa.
            </p>
          </div>
          <Link
            href="/lancamentos/novo"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-[#205b4f] px-4 text-sm font-medium text-white hover:bg-[#174b3f]"
          >
            <Plus className="size-4" /> Novo lançamento
          </Link>
        </div>

        <Card className="gap-0 rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-[15px] font-semibold">
                Todos os lançamentos
              </h2>
              <p className="mt-1 text-xs text-[#87958d]">
                Ordenados pelos mais recentes
              </p>
            </div>
            {state.status === "success" && (
              <Badge
                variant="outline"
                className="rounded-md border-[#e5ebe7] text-[#718078]"
              >
                {state.transactions.length}{" "}
                {state.transactions.length === 1 ? "lançamento" : "lançamentos"}
              </Badge>
            )}
          </div>
          <CardContent className="p-0">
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
            {state.status === "success" && state.transactions.length === 0 && (
              <div className="flex min-h-48 flex-col items-center justify-center gap-2 px-6 text-center">
                <ReceiptText className="size-6 text-[#a4b5aa]" />
                <p className="text-sm font-medium text-[#52675b]">
                  Nenhum lançamento encontrado
                </p>
              </div>
            )}
            {state.status === "success" && state.transactions.length > 0 && (
              <Table className="min-w-[760px]">
                <TableHeader className="bg-[#fafbfa]">
                  <TableRow className="border-[#edf1ee] hover:bg-transparent">
                    <TableHead className="px-6 text-xs text-[#87958d]">
                      Tipo
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Descrição
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Centro de Custo
                    </TableHead>
                    <TableHead className="px-4 text-right text-xs text-[#87958d]">
                      Valor
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Status
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Vencimento
                    </TableHead>
                    <TableHead className="px-4 text-xs text-[#87958d]">
                      Pagamento
                    </TableHead>
                    <TableHead className="px-6 text-xs text-[#87958d]">
                      Data de criação
                     </TableHead>
                     <TableHead className="px-6 text-right text-xs text-[#87958d]">
                       Ações
                     </TableHead>
                   </TableRow>
                </TableHeader>
                <TableBody>
                  {state.transactions.map((transaction) => (
                    <TableRow
                      key={transaction._id}
                      className="border-[#f0f3f1]"
                    >
                      <TableCell className="px-6 py-4 text-[#61746a]">
                        {transaction.tipo || "—"}
                      </TableCell>
                      <TableCell
                        className="max-w-[280px] truncate px-4 py-4 font-medium text-[#354a3e]"
                        title={transaction.descricao}
                      >
                        {transaction.descricao}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-[#718078]">
                        {transaction.centroCusto || "—"}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-right font-semibold tabular-nums text-[#354a3e]">
                        {currency.format(transaction.valor)}
                      </TableCell>
                      <TableCell className="px-4 py-4">
                        {transaction.status ? (
                          <Badge
                            className={`rounded-md px-2 font-medium ${transaction.status === "Pago" ? "bg-[#edf6f0] text-[#498362]" : transaction.status === "Vencido" ? "bg-[#fbeeea] text-[#b76552]" : "bg-[#faf3e4] text-[#9b792f]"}`}
                          >
                            {transaction.status}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-[#718078]">
                        {formatCalendarDate(transaction.dataVencimento)}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-[#718078]">
                        {formatCalendarDate(transaction.dataPagamento)}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-[#718078]">
                        {formatDate(transaction.createdAt)}
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <div className="flex justify-end gap-1">
                          <Link
                            href={`/lancamentos/${transaction._id}/editar`}
                            className="inline-flex size-8 items-center justify-center rounded-md text-[#55796a] hover:bg-[#edf6f0]"
                            aria-label={`Editar ${transaction.descricao}`}
                            title="Editar lançamento"
                          >
                            <Pencil className="size-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => void deleteTransaction(transaction)}
                            disabled={deletingId === transaction._id}
                            className="inline-flex size-8 items-center justify-center rounded-md text-[#b76552] hover:bg-[#fbeeea] disabled:opacity-50"
                            aria-label={`Excluir ${transaction.descricao}`}
                            title="Excluir lançamento"
                          >
                            {deletingId === transaction._id ? <RefreshCw className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
