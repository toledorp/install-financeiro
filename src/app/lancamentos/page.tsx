"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  LoaderCircle,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Trash2,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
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
  createdAt: string;
  revisaoClassificacao?: boolean;
  revisaoClassificacaoMotivo?: string;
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

export default function LancamentosPage() {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteSuccess, setDeleteSuccess] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewMessage, setReviewMessage] = useState("");
  const deleteRequest = useRef<AbortController | null>(null);

  useEffect(() => () => deleteRequest.current?.abort(), []);

  async function deleteTransaction() {
    if (!selected || deleteRequest.current) return;
    const controller = new AbortController();
    deleteRequest.current = controller;
    setDeleting(true);
    setDeleteError("");
    try {
      const response = await apiFetch(
        `/api/transactions/${encodeURIComponent(selected._id)}`,
        {
          method: "DELETE",
          signal: controller.signal,
        },
      );
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || !result.success) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Não foi possível excluir o lançamento.",
        );
      }
      setState((current) =>
        current.status === "success"
          ? {
              ...current,
              transactions: current.transactions.filter(
                (transaction) => transaction._id !== selected._id,
              ),
            }
          : current,
      );
      setSelected(null);
      setDeleteSuccess(true);
      router.replace("/lancamentos");
      router.refresh();
    } catch (error) {
      if (!controller.signal.aborted)
        setDeleteError(
          error instanceof Error
            ? error.message
            : "Não foi possível excluir o lançamento.",
        );
    } finally {
      if (!controller.signal.aborted) setDeleting(false);
      if (deleteRequest.current === controller) deleteRequest.current = null;
    }
  }

  async function completeReview(transaction: Transaction) {
    if (reviewingId) return;
    setReviewingId(transaction._id);
    setReviewMessage("");
    try {
      const response = await apiFetch(
        `/api/transactions/${encodeURIComponent(transaction._id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            revisaoClassificacao: false,
            revisaoClassificacaoMotivo: null,
            revisaoClassificacaoEm: new Date().toISOString(),
          }),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.error || "Não foi possível concluir a revisão.");
      setState((current) =>
        current.status === "success"
          ? {
              ...current,
              transactions: current.transactions.map((item) =>
                item._id === transaction._id
                  ? {
                      ...item,
                      revisaoClassificacao: false,
                      revisaoClassificacaoMotivo: undefined,
                    }
                  : item,
              ),
            }
          : current,
      );
      setReviewMessage(
        "Revisão concluída; dashboard e indicadores serão recalculados.",
      );
    } catch (error) {
      setReviewMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível concluir a revisão.",
      );
    } finally {
      setReviewingId(null);
    }
  }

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

        {deleteSuccess && (
          <p
            role="status"
            className="mb-5 flex items-center gap-2 text-sm text-[#25815e]"
          >
            <CheckCircle2 className="size-4" /> Lançamento excluído com sucesso.
          </p>
        )}
        {state.status === "success" && (
          <Card className="mb-6 gap-0 rounded-lg border border-[#eadfbe] bg-[#fffdf5] py-0 ring-0">
            <div className="border-b border-[#f0e8ce] px-5 py-5 sm:px-6">
              <h2 className="text-[15px] font-semibold text-[#6f5b27]">
                Pendentes de revisão (
                {
                  state.transactions.filter((item) => item.revisaoClassificacao)
                    .length
                }
                )
              </h2>
              <p className="mt-1 text-xs text-[#8d7a46]">
                Edite o tipo e as contas quando necessário. Só conclua após
                confirmar a natureza financeira.
              </p>
              {reviewMessage && (
                <p role="status" className="mt-2 text-xs text-[#35785b]">
                  {reviewMessage}
                </p>
              )}
            </div>
            <CardContent className="p-0">
              {state.transactions
                .filter((item) => item.revisaoClassificacao)
                .map((transaction) => (
                  <div
                    key={transaction._id}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0e8ce] px-5 py-4 last:border-b-0 sm:px-6"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#4f4325]">
                        {transaction.descricao}
                      </p>
                      <p className="mt-1 text-xs text-[#8d7a46]">
                        {transaction.tipo} ·{" "}
                        {currency.format(transaction.valor)}
                      </p>
                      {transaction.revisaoClassificacaoMotivo && (
                        <p className="mt-1 text-xs text-[#8d7a46]">
                          {transaction.revisaoClassificacaoMotivo}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/lancamentos/${encodeURIComponent(transaction._id)}/editar`}
                        className="inline-flex h-8 items-center rounded-md border border-[#dfe8e2] px-2.5 text-xs font-medium text-[#35785b]"
                      >
                        Editar classificação
                      </Link>
                      <Button
                        size="sm"
                        onClick={() => void completeReview(transaction)}
                        disabled={reviewingId !== null}
                        className="bg-[#8b742f] hover:bg-[#735f24]"
                      >
                        Concluir revisão
                      </Button>
                    </div>
                  </div>
                ))}
            </CardContent>
          </Card>
        )}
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
                      <TableCell className="px-6 py-4 text-[#718078]">
                        {formatDate(transaction.createdAt)}
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/lancamentos/${encodeURIComponent(transaction._id)}/editar`}
                            title="Editar lançamento"
                            aria-label={`Editar ${transaction.descricao}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#dfe8e2] px-2.5 text-xs font-medium text-[#35785b] hover:bg-[#edf6f0]"
                          >
                            <Pencil className="size-3.5" /> Editar
                          </Link>
                          <Button
                            variant="outline"
                            size="sm"
                            title="Excluir lançamento"
                            aria-label={`Excluir ${transaction.descricao}`}
                            className="h-8 border-[#ecd9d3] text-xs text-[#a85343] hover:bg-[#fbeeea] hover:text-[#a85343]"
                            onClick={() => {
                              setSelected(transaction);
                              setDeleteError("");
                              setDeleteSuccess(false);
                            }}
                          >
                            <Trash2 className="size-3.5" /> Excluir
                          </Button>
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
      <AlertDialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setSelected(null);
        }}
      >
        <AlertDialogContent
          className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-md"
          aria-busy={deleting}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento?</AlertDialogTitle>
            <AlertDialogDescription className="break-words [overflow-wrap:anywhere]">
              O lançamento “{selected?.descricao}” será excluído
              permanentemente. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <p role="alert" className="text-sm text-[#a85343]">
              {deleteError}
            </p>
          )}
          <AlertDialogFooter className="rounded-b-lg">
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={() => void deleteTransaction()}
              className="bg-[#a85343] text-white hover:bg-[#8f4436]"
            >
              {deleting ? (
                <>
                  <LoaderCircle className="animate-spin" /> Excluindo...
                </>
              ) : (
                <>
                  <Trash2 /> Excluir
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
