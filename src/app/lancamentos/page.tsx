"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { fromCents, sumCents, toCents } from "@/lib/money";
import { dateToCivilDate } from "@/lib/financial-date";
import { useAuthContext } from "@/lib/use-auth-context";

type Entry = {
  _id: string;
  descricao: string;
  revisaoClassificacao?: boolean;
  revisaoClassificacaoMotivo?: string;
  tipoDespesa?: string;
  centroCusto?: string;
  operacao?: string;
  planoContas?: string;
  dataVencimento?: string;
  dataPagamento?: string;
  dataRecebimento?: string;
  totalPagar?: number;
  totalReceber?: number;
  formaPagamento?: string;
  semana?: number;
  status?: string;
  tipo?: string;
  valor: number;
};
const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const date = (value?: string) => {
  if (!value) return "—";
  try {
    return dateToCivilDate(value).split("-").reverse().join("/");
  } catch {
    return "—";
  }
};
const payable = (item: Entry) =>
  item.totalPagar ?? (item.tipo === "Despesa" ? item.valor : 0);
const receivable = (item: Entry) =>
  item.totalReceber ?? (item.tipo === "Receita" ? item.valor : 0);
const paid = (item: Entry) => Boolean(item.dataPagamento);
const received = (item: Entry) => Boolean(item.totalReceber != null ? item.dataRecebimento : item.dataPagamento);
const amount = (items: Entry[], get: (item: Entry) => number) =>
  currency.format(fromCents(sumCents(items.map((item) => toCents(get(item))))));
const financialDate = (item: Entry) =>
  item.status === "Pago"
    ? item.totalReceber != null
      ? item.dataRecebimento
      : item.dataPagamento
    : item.dataVencimento;

export default function LancamentosPage() {
  const [items, setItems] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [entryType, setEntryType] = useState<"ambos" | "pagamento" | "recebimento">("ambos");
  const { canEdit } = useAuthContext();

  useEffect(() => {
    const controller = new AbortController();
    apiFetch("/api/transactions", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success)
          throw new Error(result.error || "Erro ao carregar lançamentos.");
        setItems(result.data);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, []);

  const visibleItems = items?.filter((item) => {
    if (entryType === "pagamento" && item.tipo === "Receita") return false;
    if (entryType === "recebimento" && item.tipo !== "Receita") return false;
    if (!dateFrom && !dateTo) return true;
    const value = financialDate(item);
    if (!value) return false;
    let normalized: string;
    try {
      normalized = dateToCivilDate(value);
    } catch {
      return false;
    }
    return (!dateFrom || normalized >= dateFrom) && (!dateTo || normalized <= dateTo);
  });

  async function remove() {
    if (!selected || deleting) return;
    setDeleting(true);
    setError("");
    try {
      const response = await apiFetch(
        `/api/transactions/${encodeURIComponent(selected._id)}`,
        { method: "DELETE" },
      );
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.error || "Erro ao excluir lançamento.");
      setItems(
        (current) =>
          current?.filter((item) => item._id !== selected._id) ?? null,
      );
      setSelected(null);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Erro ao excluir lançamento.",
      );
    } finally {
      setDeleting(false);
    }
  }
  async function completeReview(item: Entry) {
    if (reviewingId) return;
    setReviewingId(item._id);
    setError("");
    try {
      const response = await apiFetch(`/api/transactions/${encodeURIComponent(item._id)}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revisaoClassificacao: false, revisaoClassificacaoMotivo: null, revisaoClassificacaoEm: new Date().toISOString() }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Falha ao concluir revisão.");
      setItems((current) => current?.map((entry) => entry._id === item._id ? { ...entry, revisaoClassificacao: false } : entry) ?? null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha ao concluir revisão.");
    } finally { setReviewingId(null); }
  }
  const headings = [
    "Item / Fornecedor",
    "Tipo de Despesa",
    "Centro de Custo",
    "Plano de Contas",
    "Data de Vencimento",
    "Total a Pagar",
    "Total a Receber",
    "Forma de Pagamento",
    "Data de Pagamento",
    "Data de Recebimento",
    "Semana",
    "Situação",
    "Ações",
  ];
  return (
    <main className="mx-auto max-w-[1600px] px-4 py-10 text-[#293d35]">
      <Link href="/" className="text-sm text-[#35785b]">
        ← Dashboard
      </Link>
      <div className="my-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Lançamentos</h1>
        <div className="flex flex-wrap gap-3">
          {canEdit && <Link
            href="/importacao-csv"
            className="inline-flex items-center gap-2 rounded border border-[#205b4f] px-4 py-2 text-[#205b4f]"
          >
            <Upload className="size-4" />
            Importar planilha
          </Link>}
          {canEdit && <Link
            href="/lancamentos/pagamentos"
            className="rounded bg-[#205b4f] px-4 py-2 text-white"
          >
            Novo pagamento
          </Link>}
          {canEdit && <Link
            href="/lancamentos/recebimentos/novo"
            className="rounded border border-[#205b4f] px-4 py-2 text-[#205b4f]"
          >
            Novo recebimento
          </Link>}
        </div>
      </div>
      {error && (
        <p role="alert" className="mb-4 text-red-700">
          {error}
        </p>
      )}
      {!items && !error && <p role="status">Carregando lançamentos...</p>}
      {items && (
        <>
          {canEdit && items.some((item) => item.revisaoClassificacao) && (
            <section className="mb-6 rounded border bg-white p-4" aria-label="Pendentes de revisão">
              <h2 className="font-semibold">Pendentes de revisão</h2>
              {items.filter((item) => item.revisaoClassificacao).map((item) => (
                <div key={item._id} className="my-3 flex flex-wrap items-center gap-3">
                  <span>{item.descricao} {item.revisaoClassificacaoMotivo && `- ${item.revisaoClassificacaoMotivo}`}</span>
                  {canEdit && <>
                  <Link href={`/lancamentos/${encodeURIComponent(item._id)}/editar`}>Editar classificação</Link>
                  <button disabled={!!reviewingId} onClick={() => void completeReview(item)}>Concluir revisão</button>
                  </>}
                </div>
              ))}
            </section>
          )}
          <section className="mb-6 rounded border bg-white p-4" aria-label="Filtro de período">
            <h2 className="mb-3 font-semibold">Período</h2>
            <div className="flex flex-wrap items-end gap-4">
              <label className="grid gap-1 text-sm font-medium">
                Tipo
                <select
                  value={entryType}
                  onChange={(event) =>
                    setEntryType(event.target.value as "ambos" | "pagamento" | "recebimento")
                  }
                  className="h-10 rounded-md border px-3"
                >
                  <option value="ambos">Ambos</option>
                  <option value="pagamento">Pagamento</option>
                  <option value="recebimento">Recebimento</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                De
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className="h-10 rounded-md border px-3"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Até
                <input
                  type="date"
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                  className="h-10 rounded-md border px-3"
                />
              </label>
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  className="h-10 rounded border px-4"
                  onClick={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                >
                  Limpar período
                </button>
              )}
            </div>
          </section>
          <div className="mb-6 overflow-x-auto rounded border bg-white">
            <h2 className="p-4 font-semibold">Totais por semana</h2>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th>Semana</th>
                  <th>Total Pago</th>
                  <th>Total a pagar</th>
                  <th>Total Recebido</th>
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5].map((n) => {
                  const list = (visibleItems ?? []).filter((x) => x.semana === n);
                  const totalPago = list.filter((x) => x.tipo === "Despesa" && x.status === "Pago");
                  const totalAPagar = list.filter(
                    (x) => x.tipo === "Despesa" && (x.status === "Vencido" || x.status === "Atrasado"),
                  );
                  const totalRecebido = list.filter((x) => x.tipo === "Receita");
                  return (
                    <tr key={n} className="border-t text-center">
                      <td className="p-2">{n}</td>
                      <td>{amount(totalPago, payable)}</td>
                      <td>{amount(totalAPagar, payable)}</td>
                      <td>{amount(totalRecebido, receivable)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="overflow-x-auto rounded border bg-white">
            <table className="w-full min-w-[1500px] text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {headings.map((h) => (
                    <th key={h} className="p-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(visibleItems ?? []).map((item) => (
                  <tr key={item._id} className="border-t">
                    <td className="p-3">{item.descricao}</td>
                    <td className="p-3">{item.tipoDespesa || "—"}</td>
                    <td className="p-3">{item.centroCusto || "—"}</td>
                    <td className="p-3">{item.planoContas || "—"}</td>
                    <td className="p-3">{date(item.dataVencimento)}</td>
                    <td className="p-3">{currency.format(payable(item))}</td>
                    <td className="p-3">{currency.format(receivable(item))}</td>
                    <td className="p-3">{item.formaPagamento || "—"}</td>
                    <td className="p-3">{date(item.dataPagamento)}</td>
                    <td className="p-3">{date(item.dataRecebimento)}</td>
                    <td className="p-3">{item.semana ?? "—"}</td>
                    <td className="p-3">
                      {item.status === "Pago" && !paid(item) && !received(item)
                        ? "Previsto"
                        : item.status === "Vencido"
                        ? "Atrasado"
                        : item.status || "—"}
                    </td>
                    {canEdit && <td className="p-3 whitespace-nowrap">
                      <Link
                        className="text-[#35785b]"
                        href={`/lancamentos/${encodeURIComponent(item._id)}/editar`}
                      >
                        Editar
                      </Link>
                      {" · "}
                      <button
                        className="text-red-700"
                        onClick={() => setSelected(item)}
                      >
                        Excluir
                      </button>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {(visibleItems ?? []).length === 0 && (
              <p className="p-6">Nenhum lançamento encontrado.</p>
            )}
          </div>
        </>
      )}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded bg-white p-6">
            <h2 id="delete-title" className="font-semibold">
              Excluir lançamento?
            </h2>
            <p className="my-4">
              O lançamento “{selected.descricao}” será excluído permanentemente.
            </p>
            <div className="flex justify-end gap-4">
              <button disabled={deleting} onClick={() => setSelected(null)}>
                Cancelar
              </button>
              <button
                disabled={deleting}
                onClick={() => void remove()}
                className="rounded bg-red-700 px-4 py-2 text-white"
              >
                {deleting ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
