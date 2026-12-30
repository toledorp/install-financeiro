"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Landmark,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { useAuthContext } from "@/lib/use-auth-context";

type BankAccount = {
  _id: string;
  banco: string;
  codigoBanco?: string;
  nome: string;
  agencia?: string;
  numero: string;
  tipo: string;
  saldoInicial: number;
  saldoAtual: number;
};

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const inputClass =
  "h-10 rounded-md border-[#dfe8e2] bg-white text-[#354a3e] focus-visible:ring-[#95c3ab]/40";

export default function ContasBancariasPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [state, setState] = useState<"loading" | "success" | "error">(
    "loading",
  );
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const { canEdit } = useAuthContext();

  async function loadAccounts() {
    setState("loading");
    try {
      const response = await apiFetch("/api/bank-accounts", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error();
      setAccounts(result.data);
      setState("success");
    } catch {
      setState("error");
    }
  }

  useEffect(() => {
    void loadAccounts();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setMessage("");
    const data = new FormData(form);
    try {
      const response = await apiFetch("/api/bank-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data.entries())),
      });
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.error || "Não foi possível salvar a conta.");
      form.reset();
      setMessage("Conta bancária cadastrada com sucesso.");
      await loadAccounts();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar a conta.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount(account: BankAccount) {
    if (
      !window.confirm(
        `Excluir a conta ${account.banco} - ${account.nome}? Essa ação não pode ser desfeita.`,
      )
    ) {
      return;
    }

    setDeletingId(account._id);
    setMessage("");
    try {
      const response = await apiFetch(`/api/bank-accounts/${account._id}`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Não foi possível excluir a conta.");
      }
      setMessage("Conta bancária excluída com sucesso.");
      await loadAccounts();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível excluir a conta.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <header className="border-b border-[#e9eeeb] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1400px] items-center justify-between px-4 sm:px-7 lg:px-9">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-md bg-[#205b4f] text-white">
              <BarChart3 className="size-5" />
            </span>
            <span>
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
            className="flex items-center gap-2 text-xs font-medium text-[#55796a]"
          >
            <ArrowLeft className="size-4" /> Dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-7 lg:px-9 lg:py-10">
        <div className="mb-7">
          <p className="mb-2 text-[11px] font-semibold text-[#398162]">
            CONFIGURAÇÕES / CONTAS
          </p>
          <h1 className="text-[26px] font-semibold text-[#263b33]">
            Contas bancárias
          </h1>
          <p className="mt-2 text-[13px] text-[#718078]">
            Cadastre as contas usadas pela empresa para organizar lançamentos e
            conciliações.
          </p>
        </div>
        <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
          {canEdit ? <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0">
            <CardContent className="p-5 sm:p-6">
              <h2 className="text-[15px] font-semibold">Nova conta</h2>
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                  <label className="space-y-1.5 text-xs font-medium text-[#52675b]">
                    Banco
                    <Input
                      name="banco"
                      required
                      className={inputClass}
                      placeholder="Ex.: Itaú"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-[#52675b]">
                    Código do banco
                    <Input
                      name="codigoBanco"
                      className={inputClass}
                      placeholder="Ex.: 341"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-[#52675b]">
                    Nome da conta
                    <Input
                      name="nome"
                      required
                      className={inputClass}
                      placeholder="Conta principal"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-[#52675b]">
                    Agência
                    <Input
                      name="agencia"
                      className={inputClass}
                      placeholder="0001"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-[#52675b]">
                    Número da conta
                    <Input
                      name="numero"
                      required
                      className={inputClass}
                      placeholder="12345-6"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-[#52675b]">
                    Tipo
                    <select
                      name="tipo"
                      defaultValue="Corrente"
                      className={`${inputClass} w-full px-3`}
                    >
                      <option>Corrente</option>
                      <option>Poupança</option>
                      <option>Investimento</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-[#52675b]">
                    Saldo inicial
                    <Input
                      name="saldoInicial"
                      type="number"
                      step="0.01"
                      defaultValue="0"
                      className={inputClass}
                    />
                  </label>
                </div>
                {message && (
                  <p role="status" className="text-sm text-[#35785b]">
                    {message}
                  </p>
                )}
                <Button
                  type="submit"
                  disabled={saving}
                  className="w-full bg-[#205b4f] hover:bg-[#174b3f]"
                >
                  <Plus className="size-4" />{" "}
                  {saving ? "Salvando..." : "Cadastrar conta"}
                </Button>
              </form>
            </CardContent>
          </Card> : <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-6"><p className="text-sm text-[#718078]">Acesso somente para consulta.</p></CardContent></Card>}
          <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b border-[#edf1ee] px-5 py-5 sm:px-6">
                <div>
                  <h2 className="text-[15px] font-semibold">
                    Contas cadastradas
                  </h2>
                  <p className="mt-1 text-xs text-[#87958d]">
                    Disponíveis para novos lançamentos.
                  </p>
                </div>
                <Landmark className="size-5 text-[#398162]" />
              </div>
              {state === "loading" && (
                <p className="p-6 text-sm text-[#718078]">
                  Carregando contas...
                </p>
              )}
              {state === "error" && (
                <div className="flex items-center gap-3 p-6 text-sm text-[#a85343]">
                  Erro ao carregar contas.
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void loadAccounts()}
                  >
                    <RefreshCw className="size-4" /> Tentar
                  </Button>
                </div>
              )}
              {state === "success" && accounts.length === 0 && (
                <p className="p-6 text-sm text-[#718078]">
                  Nenhuma conta cadastrada.
                </p>
              )}
              {accounts.length > 0 && (
                <div className="divide-y divide-[#edf1ee]">
                  {accounts.map((account) => (
                    <div
                      key={account._id}
                      className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#e8f3ee] text-[#35785b]">
                          <Landmark className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {account.banco} · {account.nome}
                          </p>
                          <p className="mt-1 text-xs text-[#87958d]">
                            Ag. {account.agencia || "—"} · Conta{" "}
                            {account.numero} · {account.tipo}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-3 text-right">
                        {canEdit && <Link
                          href={`/contas-bancarias/${account._id}/editar`}
                          className="text-xs font-semibold text-[#35785b] hover:underline"
                        >
                          Editar
                        </Link>}
                        {canEdit && <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          aria-label={`Excluir ${account.nome}`}
                          disabled={deletingId === account._id}
                          onClick={() => void handleDeleteAccount(account)}
                        >
                          <Trash2 className="size-4" />
                          <span className="sr-only sm:not-sr-only">
                            Excluir
                          </span>
                        </Button>}
                        <p className="text-sm font-semibold text-[#2e7055]">
                          {currency.format(account.saldoAtual || 0)}
                        </p>
                        <p className="mt-1 text-[11px] text-[#87958d]">
                          Saldo atual
                        </p>
                        <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[#35785b]">
                          <CheckCircle2 className="size-3" /> Ativa
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
