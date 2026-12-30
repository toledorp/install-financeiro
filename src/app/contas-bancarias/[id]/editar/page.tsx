"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, BarChart3, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { useAuthContext } from "@/lib/use-auth-context";
import { Input } from "@/components/ui/input";

type Account = {
  banco: string;
  codigoBanco?: string;
  nome: string;
  agencia?: string;
  numero: string;
  tipo: string;
  saldoInicial: number;
  ativo: boolean;
};
const fields = [
  ["banco", "Banco"],
  ["codigoBanco", "Código do banco"],
  ["nome", "Nome da conta"],
  ["agencia", "Agência"],
  ["numero", "Número da conta"],
  ["saldoInicial", "Saldo inicial"],
] as const;

export default function EditarContaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [id, setId] = useState("");
  const [account, setAccount] = useState<Account | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const { canEdit, loading: authLoading } = useAuthContext();
  useEffect(() => {
    void params.then(({ id: value }) => {
      setId(value);
      return apiFetch(`/api/bank-accounts/${value}`)
        .then(async (response) => {
          const result = await response.json();
          if (response.ok) setAccount(result);
          else setMessage(result.error);
        })
        .catch(() => setMessage("Não foi possível carregar a conta."));
    });
  }, [params]);

  if (!authLoading && !canEdit) {
    return <main className="mx-auto max-w-3xl px-4 py-10 text-[#293d35]"><Link href="/contas-bancarias" className="text-sm text-[#35785b]">← Contas bancárias</Link><Card className="mt-6"><CardContent className="p-6"><p className="text-sm text-[#a85343]">Acesso somente para consulta.</p></CardContent></Card></main>;
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    setSaving(true);
    setMessage("");
    try {
      const response = await apiFetch(`/api/bank-accounts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          saldoInicial: Number(data.saldoInicial),
          ativo: data.ativo === "on",
        }),
      });
      const result = await response.json();
      setMessage(
        response.ok
          ? "Conta atualizada com sucesso."
          : result.error || "Não foi possível atualizar a conta.",
      );
      if (response.ok) setAccount(result);
    } catch {
      setMessage("Não foi possível atualizar a conta. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <header className="border-b border-[#e9eeeb] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1000px] items-center justify-between px-4 sm:px-7">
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
            href="/contas-bancarias"
            className="flex items-center gap-2 text-xs font-medium text-[#55796a]"
          >
            <ArrowLeft className="size-4" /> Contas bancárias
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[700px] px-4 py-8 sm:px-7 lg:py-10">
        <p className="mb-2 text-[11px] font-semibold text-[#398162]">
          CONFIGURAÇÕES / CONTAS
        </p>
        <h1 className="text-[26px] font-semibold text-[#263b33]">
          Editar conta bancária
        </h1>
        {account ? (
          <Card className="mt-7 rounded-lg border border-[#e7ece9] py-0 ring-0">
            <CardContent className="p-5 sm:p-6">
              <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
                {fields.map(([name, label]) => (
                  <label
                    key={name}
                    className="space-y-1.5 text-xs font-medium text-[#52675b]"
                  >
                    {label}
                    <Input
                      name={name}
                      type={name === "saldoInicial" ? "number" : "text"}
                      step={name === "saldoInicial" ? "0.01" : undefined}
                      defaultValue={String(account[name] ?? "")}
                      required={
                        name === "banco" || name === "nome" || name === "numero"
                      }
                      className="h-10 border-[#dfe8e2]"
                    />
                  </label>
                ))}
                <label className="space-y-1.5 text-xs font-medium text-[#52675b]">
                  Tipo
                  <select
                    name="tipo"
                    defaultValue={account.tipo}
                    className="h-10 w-full rounded-md border border-[#dfe8e2] bg-white px-3 text-sm"
                  >
                    <option>Corrente</option>
                    <option>Poupança</option>
                    <option>Investimento</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 pt-6 text-sm text-[#52675b]">
                  <input
                    type="checkbox"
                    name="ativo"
                    defaultChecked={account.ativo}
                  />{" "}
                  Conta ativa
                </label>
                <div className="sm:col-span-2 flex items-center justify-between border-t border-[#edf1ee] pt-5">
                  <span role="status" className="text-sm text-[#35785b]">
                    {message}
                  </span>
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-[#205b4f] hover:bg-[#174b3f]"
                  >
                    <Save className="size-4" />{" "}
                    {saving ? "Salvando..." : "Salvar"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : (
          <p className="mt-7 text-sm text-[#a85343]">
            {message || "Carregando..."}
          </p>
        )}
      </main>
    </div>
  );
}
