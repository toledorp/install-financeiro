"use client";

import Link from "next/link";
import BankAccountSelect from "@/components/bank-account-select";
import CatalogSelect from "@/components/catalog-select";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { useAuthContext } from "@/lib/use-auth-context";
import { parseMoneyInput } from "@/lib/money";

export default function ReceivableTransactionForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const { canEdit, loading: authLoading } = useAuthContext();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();

    try {
      if (!data.has("bankAccountId")) throw new Error("Recarregue as contas bancárias antes de salvar.");
      setSaving(true);
      setError("");
      const response = await apiFetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          descricao: value("descricao"),
          centroCusto: value("centroCusto"),
          dataRecebimento: value("dataRecebimento") || null,
          bankAccountId: value("bankAccountId") || null,
          totalPagar: 0,
          totalReceber: value("valorRecebido")
            ? parseMoneyInput(value("valorRecebido"))
            : 0,
          semana: Number(value("semana")),
          status: "Pago",
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.error || "Erro ao salvar recebimento.");
      router.push("/lancamentos");
      router.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Erro ao salvar recebimento.",
      );
      setSaving(false);
    }
  }

  if (!authLoading && !canEdit) {
    return <main className="mx-auto max-w-3xl px-4 py-10 text-[#293d35]"><p className="text-sm text-[#a85343]">Acesso somente para consulta.</p><a href="/lancamentos" className="mt-4 inline-block text-sm font-semibold text-[#35785b]">Voltar aos lançamentos</a></main>;
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-[#293d35]">
      <Link href="/lancamentos" className="text-sm text-[#35785b]">
        ← Lançamentos
      </Link>
      <h1 className="my-6 text-2xl font-semibold">Novo recebimento</h1>
      <form
        onSubmit={submit}
        className="grid gap-5 rounded-lg border bg-white p-6 sm:grid-cols-2"
      >
        <label className="grid gap-2 text-sm font-medium sm:col-span-2">
          Descrição *
          <input
            className="h-10 rounded-md border px-3"
            name="descricao"
            type="text"
            required
            maxLength={500}
          />
        </label>
        <div className="sm:col-span-2"><CatalogSelect name="centroCusto" label="Centro de Custo" endpoint="/api/cost-centers" /></div>
        <label className="grid gap-2 text-sm font-medium">
          Data de Recebimento
          <input
            className="h-10 rounded-md border px-3"
            name="dataRecebimento"
            type="date"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Valor Recebido *
          <input
            className="h-10 rounded-md border px-3"
            name="valorRecebido"
            type="number"
            required
            min="0.01"
            step="0.01"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Semana *
          <select
            name="semana"
            required
            defaultValue=""
            className="h-10 rounded-md border px-3"
          >
            <option value="">Selecione</option>
            {[1, 2, 3, 4, 5].map((week) => (
              <option key={week} value={week}>
                {week}
              </option>
            ))}
          </select>
        </label>
        <BankAccountSelect />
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
            {saving ? "Salvando..." : "Salvar recebimento"}
          </button>
        </div>
      </form>
    </main>
  );
}
