"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, BarChart3, CheckCircle2, LoaderCircle, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Transaction = { tipo?: string; descricao: string; fornecedor?: string; centroCusto?: string; planoContas?: string; formaPagamento?: string; valor: number; status?: string; dataVencimento?: string; dataPagamento?: string; observacoes?: string };
const inputClass = "h-10 rounded-md border-[#dfe8e2] bg-white text-[#354a3e]";

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div className="space-y-2"><label htmlFor={id} className="text-[13px] font-medium text-[#52675b]">{label}</label>{children}</div>;
}

function dateValue(value?: string) { return value ? value.slice(0, 10) : ""; }

export default function EditarLancamentoPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [transaction, setTransaction] = useState<Transaction>();
  const [tipo, setTipo] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/transactions/${id}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => { const result = await response.json(); if (!response.ok || !result.success) throw new Error(result.error || "Não foi possível carregar o lançamento."); setTransaction(result.data); setTipo(result.data.tipo || ""); setStatus(result.data.status || ""); })
      .catch((error) => { if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Não foi possível carregar o lançamento."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!transaction) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const descricao = String(data.get("descricao") || "").trim();
    const valor = (form.elements.namedItem("valor") as HTMLInputElement).valueAsNumber;
    if (!descricao || !tipo || !status || !Number.isFinite(valor) || valor <= 0) { setMessage("Informe tipo, status, descrição e valor positivo válidos."); return; }
    const optional = (name: string) => String(data.get(name) || "").trim() || undefined;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/transactions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo, status, descricao, valor, fornecedor: optional("fornecedor"), centroCusto: optional("centroCusto"), planoContas: optional("planoContas"), formaPagamento: optional("formaPagamento"), dataVencimento: optional("dataVencimento"), dataPagamento: optional("dataPagamento"), observacoes: optional("observacoes") }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Não foi possível atualizar o lançamento.");
      setSuccess(true); setTimeout(() => router.push("/lancamentos"), 700);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível atualizar o lançamento."); } finally { setSaving(false); }
  }

  return <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]"><header className="border-b border-[#e9eeeb] bg-white"><div className="mx-auto flex h-[68px] max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-9"><Link href="/" className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-md bg-[#205b4f] text-white"><BarChart3 className="size-5" /></span><span><span className="block text-sm font-bold text-[#203c35]">INSTALL</span><span className="block text-[11px] text-[#87938e]">Central Financeira</span></span></Link><Link href="/lancamentos" className="flex items-center gap-2 text-xs font-medium text-[#55796a]"><ArrowLeft className="size-4" /> Lançamentos</Link></div></header><main className="mx-auto max-w-[1000px] px-4 py-8 sm:px-7 lg:py-10"><div className="mb-7"><p className="mb-2 text-[11px] font-semibold text-[#398162]">FINANCEIRO / LANÇAMENTOS</p><h1 className="text-[26px] font-semibold text-[#263b33]">Editar lançamento</h1><p className="mt-2 text-[13px] text-[#718078]">Atualize os dados do lançamento financeiro.</p></div>{loading ? <p role="status" className="text-sm text-[#718078]">Carregando lançamento...</p> : !transaction ? <p role="alert" className="text-sm text-[#a85343]">{message}</p> : <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-5 sm:p-6"><form onSubmit={handleSubmit} className="space-y-6"><div className="grid gap-5 sm:grid-cols-2"><Field id="tipo" label="Tipo"><select id="tipo" value={tipo} onChange={(event) => setTipo(event.target.value)} className={`${inputClass} w-full border px-3 text-sm`}><option value="">Selecione o tipo</option><option value="Receita">Receita</option><option value="Despesa">Despesa</option><option value="Transferencia">Transferência</option><option value="Emprestimo">Empréstimo</option><option value="Investimento">Investimento</option></select></Field><Field id="status" label="Status"><select id="status" value={status} onChange={(event) => setStatus(event.target.value)} className={`${inputClass} w-full border px-3 text-sm`}><option value="">Selecione o status</option><option value="Pago">Pago</option><option value="Aberto">Aberto</option><option value="Vencido">Vencido</option></select></Field><div className="sm:col-span-2"><Field id="descricao" label="Descrição"><Input id="descricao" name="descricao" required maxLength={500} defaultValue={transaction.descricao} className={inputClass} /></Field></div><Field id="valor" label="Valor (R$)"><Input id="valor" name="valor" type="number" step="0.01" min="0.01" required defaultValue={transaction.valor} className={inputClass} /></Field><Field id="fornecedor" label="Fornecedor"><Input id="fornecedor" name="fornecedor" defaultValue={transaction.fornecedor} className={inputClass} /></Field><Field id="dataVencimento" label="Data de vencimento"><Input id="dataVencimento" name="dataVencimento" type="date" defaultValue={dateValue(transaction.dataVencimento)} className={inputClass} /></Field><Field id="dataPagamento" label="Data de pagamento"><Input id="dataPagamento" name="dataPagamento" type="date" defaultValue={dateValue(transaction.dataPagamento)} className={inputClass} /></Field><Field id="centroCusto" label="Centro de custo"><Input id="centroCusto" name="centroCusto" defaultValue={transaction.centroCusto} className={inputClass} /></Field><Field id="planoContas" label="Plano de contas"><Input id="planoContas" name="planoContas" defaultValue={transaction.planoContas} className={inputClass} /></Field><div className="sm:col-span-2"><Field id="formaPagamento" label="Forma de pagamento"><Input id="formaPagamento" name="formaPagamento" defaultValue={transaction.formaPagamento} className={inputClass} /></Field></div><div className="sm:col-span-2"><Field id="observacoes" label="Observações"><Textarea id="observacoes" name="observacoes" rows={4} defaultValue={transaction.observacoes} className="min-h-24 rounded-md border-[#dfe8e2] bg-white text-[#354a3e]" /></Field></div></div>{message && <p role="alert" className="text-sm text-[#a85343]">{message}</p>}{success && <p role="status" className="flex items-center gap-2 text-sm text-[#25815e]"><CheckCircle2 className="size-4" /> Lançamento atualizado com sucesso.</p>}<div className="flex justify-end gap-3 border-t border-[#edf1ee] pt-5"><Link href="/lancamentos" className="px-3 py-2 text-sm text-[#718078]">Cancelar</Link><Button type="submit" disabled={saving || success} className="bg-[#205b4f] hover:bg-[#174b3f]">{saving ? <><LoaderCircle className="animate-spin" /> Salvando...</> : <><Save /> Salvar alterações</>}</Button></div></form></CardContent></Card>}</main></div>;
}
