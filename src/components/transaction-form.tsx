"use client";

import Link from "next/link";
import BankAccountSelect from "@/components/bank-account-select";
import CatalogSelect from "@/components/catalog-select";
import LegacyTransactionForm from "@/components/legacy-transaction-form";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { useAuthContext } from "@/lib/use-auth-context";
import { parseMoneyInput } from "@/lib/money";
import { dateToCivilDate } from "@/lib/financial-date";

type Entry = {
  descricao?: string;
  fornecedor?: string;
  tipoDespesa?: string;
  operacao?: string | null;
  observacoes?: string | null;
  centroCusto?: string;
  planoContas?: string;
  formaPagamento?: string;
  dataVencimento?: string;
  dataPagamento?: string;
  dataRecebimento?: string;
  semana?: number;
  totalPagar?: number;
  totalReceber?: number;
  bankAccountId?: string | null;
  tipo?: string;
  valor?: number;
  status?: string;
};

const fields = [
  ["descricao", "Item / Fornecedor", "text"],
  ["tipoDespesa", "Tipo de Despesa", "text"],
  ["centroCusto", "Centro de Custo", "text"],
  ["operacao", "Operação", "text"],
  ["planoContas", "Plano de Contas", "text"],
  ["dataVencimento", "Data de Vencimento", "date"],
  ["totalPagar", "Total a Pagar", "number"],
  ["totalReceber", "Total a Receber", "number"],
  ["formaPagamento", "Forma de Pagamento", "text"],
  ["dataPagamento", "Data de Pagamento", "date"],
  ["dataRecebimento", "Data de Recebimento", "date"],
] as const;

export default function TransactionForm({
  transactionId,
  payment = false,
}: {
  transactionId?: string;
  payment?: boolean;
}) {
  const router = useRouter();
  const [entry, setEntry] = useState<Entry | null>(transactionId ? null : {});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const { canEdit, loading: authLoading } = useAuthContext();

  useEffect(() => {
    if (!transactionId) return;
    const controller = new AbortController();
    apiFetch(`/api/transactions/${encodeURIComponent(transactionId)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success)
          throw new Error(result.error || "Erro ao carregar lançamento.");
        setEntry(result.data);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [transactionId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    try {
      const value = (key: string) => String(data.get(key) ?? "").trim();
      const money = (key: string) =>
        value(key) ? parseMoneyInput(value(key)) : 0;
      if (!data.has("bankAccountId")) throw new Error("Recarregue as contas bancárias antes de salvar.");
      const payload = {
        descricao: value("descricao"),
        tipoDespesa: value("tipoDespesa"),
        operacao: String(data.get("operacao") ?? ""),
        observacoes: String(data.get("observacoes") ?? ""),
        centroCusto: value("centroCusto"),
        planoContas: value("planoContas"),
        dataVencimento: value("dataVencimento") || null,
        dataPagamento: value("dataPagamento") || null,
        ...(data.has("dataRecebimento") ? { dataRecebimento: value("dataRecebimento") || null } : {}),
        formaPagamento: value("formaPagamento"),
        totalPagar: money("totalPagar"),
        ...(data.has("totalReceber") ? { totalReceber: money("totalReceber") } : {}),
        bankAccountId: value("bankAccountId") || null,
        semana: Number(value("semana")),
        status: value("status"),
      };
      setSaving(true);
      setError("");
      const response = await apiFetch(
        transactionId
          ? `/api/transactions/${encodeURIComponent(transactionId)}`
          : "/api/transactions",
        {
          method: transactionId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.error || "Erro ao salvar lançamento.");
      router.push("/lancamentos");
      router.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Erro ao salvar lançamento.",
      );
      setSaving(false);
    }
  }

  const defaultValue = (name: (typeof fields)[number][0]) => {
    if (!entry) return "";
    if (name === "totalPagar")
      return (
        entry.totalPagar ?? (entry.tipo === "Despesa" ? entry.valor : "") ?? ""
      );
    if (name === "totalReceber") return entry.totalReceber ?? (entry.tipo === "Receita" ? entry.valor : "") ?? "";
    const value = entry[name];
    if ((name === "dataVencimento" || name === "dataPagamento" || name === "dataRecebimento") && value) {
      try {
        return dateToCivilDate(String(value));
      } catch {
        return "";
      }
    }
    return value ?? (name === "descricao" ? entry.fornecedor : "") ?? "";
  };

  if (legacy || (transactionId && entry && entry.totalPagar == null && entry.totalReceber == null)) return <LegacyTransactionForm transactionId={transactionId} />;

  if (!authLoading && !canEdit) {
    return <main className="mx-auto max-w-3xl px-4 py-10 text-[#293d35]"><p className="text-sm text-[#a85343]">Acesso somente para consulta.</p><Link href="/lancamentos" className="mt-4 inline-block text-sm font-semibold text-[#35785b]">Voltar aos lançamentos</Link></main>;
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 text-[#293d35]">
      <Link href="/lancamentos" className="text-sm text-[#35785b]">
        ← Lançamentos
      </Link>
      <h1 className="my-6 text-2xl font-semibold">
        {transactionId ? "Editar lançamento" : "Novo lançamento"}
      </h1>
      {!transactionId && <button type="button" onClick={() => setLegacy(true)}>Outros tipos de lançamento, incluindo transferências</button>}
      {entry && (
        <form
          onSubmit={submit}
          className="grid gap-5 rounded-lg border bg-white p-6 sm:grid-cols-2"
        >
          {payment && <BankAccountSelect initialId={entry.bankAccountId} className="sm:col-span-2" />}
          {fields.filter(([name]) => !payment || (name !== "totalReceber" && name !== "dataRecebimento")).map(([name, label, type]) => name === "centroCusto" || name === "planoContas" ? (
            <CatalogSelect key={name} name={name} label={label} endpoint={name === "centroCusto" ? "/api/cost-centers" : "/api/chart-accounts"} initialValue={String(defaultValue(name))} />
          ) : (
            <label key={name} className={`grid gap-2 text-sm font-medium ${payment && name === "descricao" ? "sm:col-span-2" : ""}`}>
              {label}
              {name === "descricao" && " *"}
              <input
                className="h-10 rounded-md border px-3"
                name={name}
                type={type}
                required={name === "descricao"}
                min={type === "number" ? "0" : undefined}
                step={type === "number" ? "0.01" : undefined}
                defaultValue={defaultValue(name)}
                maxLength={name === "descricao" ? 500 : undefined}
              />
            </label>
          ))}
          {!payment && <BankAccountSelect initialId={entry.bankAccountId} />}
          <label className="grid gap-2 text-sm font-medium">
            Semana *
            <select
              name="semana"
              required
              defaultValue={entry.semana ?? ""}
              className="h-10 rounded-md border px-3"
            >
              <option value="">Selecione</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Situação *
            <select
              name="status"
              required
              defaultValue={
                entry.status === "Vencido"
                  ? "Atrasado"
                  : entry.status === "Pago"
                    ? "Pago"
                    : ""
              }
              className="h-10 rounded-md border px-3"
            >
              <option value="">Selecione</option>
              <option value="Atrasado">Atrasado</option>
              <option value="Pago">Pago</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium sm:col-span-2">
            Observação
            <textarea className="min-h-24 rounded-md border p-3" name="observacoes" defaultValue={entry.observacoes ?? ""} />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-700 sm:col-span-2">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-4 sm:col-span-2">
            <Link href="/lancamentos">Cancelar</Link>
            <button
              disabled={saving}
              className="rounded bg-[#205b4f] px-4 py-2 text-white"
            >
              {saving ? "Salvando..." : "Salvar lançamento"}
            </button>
          </div>
        </form>
      )}
      {!entry && (
        <p role={error ? "alert" : "status"}>
          {error || "Carregando lançamento..."}
        </p>
      )}
    </main>
  );
}
