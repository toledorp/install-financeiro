"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BarChart3,
  Building2,
  CreditCard,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { useAuthContext } from "@/lib/use-auth-context";

type DocumentType = "CPF" | "CNPJ";
type Supplier = {
  _id: string;
  nomeRazaoSocial: string;
  tipoDocumento: DocumentType;
  documento: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  banco?: string;
  agencia?: string;
  contaCorrente?: string;
  chavePix?: string;
};

type SupplierForm = Omit<Supplier, "_id">;

const emptyForm: SupplierForm = {
  nomeRazaoSocial: "",
  tipoDocumento: "CNPJ",
  documento: "",
  rua: "",
  numero: "",
  bairro: "",
  cidade: "",
  estado: "",
  banco: "",
  agencia: "",
  contaCorrente: "",
  chavePix: "",
};

const inputClass =
  "h-10 rounded-md border-[#dfe8e2] bg-white text-[#354a3e] focus-visible:ring-[#95c3ab]/40";

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

function maskDocument(value: string, type: DocumentType) {
  const digits = onlyDigits(value).slice(0, type === "CPF" ? 11 : 14);
  if (type === "CPF")
    return digits
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  return digits
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

function displayDocument(supplier: Supplier) {
  return maskDocument(supplier.documento, supplier.tipoDocumento);
}

export default function FornecedoresPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [state, setState] = useState<"loading" | "success" | "error">("loading");
  const [form, setForm] = useState<SupplierForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const { canEdit } = useAuthContext();

  async function loadSuppliers() {
    setState("loading");
    try {
      const response = await apiFetch("/api/suppliers", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success || !Array.isArray(result.data)) throw new Error();
      setSuppliers(result.data);
      setState("success");
    } catch {
      setState("error");
    }
  }

  useEffect(() => {
    void loadSuppliers();
  }, []);

  function updateField(name: keyof SupplierForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function editSupplier(supplier: Supplier) {
    setEditingId(supplier._id);
    setForm({
      nomeRazaoSocial: supplier.nomeRazaoSocial,
      tipoDocumento: supplier.tipoDocumento,
      documento: displayDocument(supplier),
      rua: supplier.rua,
      numero: supplier.numero,
      bairro: supplier.bairro,
      cidade: supplier.cidade,
      estado: supplier.estado,
      banco: supplier.banco || "",
      agencia: supplier.agencia || "",
      contaCorrente: supplier.contaCorrente || "",
      chavePix: supplier.chavePix || "",
    });
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await apiFetch(
        editingId ? `/api/suppliers/${editingId}` : "/api/suppliers",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.error || "Não foi possível salvar o fornecedor.");
      setMessage(editingId ? "Fornecedor atualizado com sucesso." : "Fornecedor cadastrado com sucesso.");
      resetForm();
      await loadSuppliers();
    } catch (error) {
      setMessageType("error");
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar o fornecedor.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(supplier: Supplier) {
    if (!window.confirm(`Excluir o fornecedor ${supplier.nomeRazaoSocial}?`)) return;
    setDeletingId(supplier._id);
    setMessage("");
    try {
      const response = await apiFetch(`/api/suppliers/${supplier._id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.error || "Não foi possível excluir o fornecedor.");
      setMessageType("success");
      setMessage("Fornecedor excluído com sucesso.");
      if (editingId === supplier._id) resetForm();
      await loadSuppliers();
    } catch (error) {
      setMessageType("error");
      setMessage(error instanceof Error ? error.message : "Não foi possível excluir o fornecedor.");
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
              <span className="block text-sm font-bold text-[#203c35]">INSTALL</span>
              <span className="block text-[11px] text-[#87938e]">Central Financeira</span>
            </span>
          </Link>
          <Link href="/" className="flex items-center gap-2 text-xs font-medium text-[#55796a]">
            <ArrowLeft className="size-4" /> Dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-7 lg:px-9 lg:py-10">
        <div className="mb-7">
          <p className="mb-2 text-[11px] font-semibold text-[#398162]">CADASTROS / FORNECEDORES</p>
          <h1 className="text-[26px] font-semibold text-[#263b33]">Fornecedores</h1>
          <p className="mt-2 text-[13px] text-[#718078]">Cadastre fornecedores, documentos, endereço e dados bancários.</p>
        </div>
        <div className="grid gap-6 xl:grid-cols-[1fr_1.25fr]">
          {canEdit ? (
            <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[15px] font-semibold">{editingId ? "Editar fornecedor" : "Novo fornecedor"}</h2>
                  {editingId && <Button type="button" variant="outline" size="sm" onClick={resetForm}>Cancelar</Button>}
                </div>
                <form onSubmit={handleSubmit} className="mt-5 space-y-5">
                  <section>
                    <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#398162]"><Building2 className="size-4" /> Identificação</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b] sm:col-span-2">Nome / Razão Social<Input required name="nomeRazaoSocial" value={form.nomeRazaoSocial} onChange={(event) => updateField("nomeRazaoSocial", event.target.value)} className={inputClass} placeholder="Nome completo ou razão social" /></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Documento<select name="tipoDocumento" value={form.tipoDocumento} onChange={(event) => { const type = event.target.value as DocumentType; setForm((current) => ({ ...current, tipoDocumento: type, documento: maskDocument(current.documento, type) })); }} className={`${inputClass} w-full px-3`}><option value="CNPJ">CNPJ</option><option value="CPF">CPF</option></select></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Número do documento<Input required name="documento" value={form.documento} onChange={(event) => updateField("documento", maskDocument(event.target.value, form.tipoDocumento))} className={inputClass} placeholder={form.tipoDocumento === "CPF" ? "000.000.000-00" : "00.000.000/0000-00"} inputMode="numeric" /></label>
                    </div>
                  </section>
                  <section>
                    <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#398162]"><MapPin className="size-4" /> Endereço</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b] sm:col-span-2">Rua<Input required name="rua" value={form.rua} onChange={(event) => updateField("rua", event.target.value)} className={inputClass} /></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Número<Input required name="numero" value={form.numero} onChange={(event) => updateField("numero", event.target.value)} className={inputClass} /></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Bairro<Input required name="bairro" value={form.bairro} onChange={(event) => updateField("bairro", event.target.value)} className={inputClass} /></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Cidade<Input required name="cidade" value={form.cidade} onChange={(event) => updateField("cidade", event.target.value)} className={inputClass} /></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Estado<Input required maxLength={2} value={form.estado} onChange={(event) => updateField("estado", event.target.value.replace(/[^a-z]/gi, "").toUpperCase())} className={inputClass} placeholder="SP" /></label>
                    </div>
                  </section>
                  <section>
                    <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#398162]"><CreditCard className="size-4" /> Dados bancários</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Banco<Input value={form.banco} onChange={(event) => updateField("banco", event.target.value)} className={inputClass} /></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Agência<Input value={form.agencia} onChange={(event) => updateField("agencia", event.target.value)} className={inputClass} /></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Conta Corrente<Input value={form.contaCorrente} onChange={(event) => updateField("contaCorrente", event.target.value)} className={inputClass} /></label>
                      <label className="space-y-1.5 text-xs font-medium text-[#52675b]">Chave Pix<Input value={form.chavePix} onChange={(event) => updateField("chavePix", event.target.value)} className={inputClass} /></label>
                    </div>
                  </section>
                  {message && <p role={messageType === "error" ? "alert" : "status"} className={messageType === "error" ? "text-sm text-[#a85343]" : "text-sm text-[#35785b]"}>{message}</p>}
                  <Button type="submit" disabled={saving} className="w-full bg-[#205b4f] hover:bg-[#174b3f]"><Plus className="size-4" /> {saving ? "Salvando..." : editingId ? "Salvar alterações" : "Cadastrar fornecedor"}</Button>
                </form>
              </CardContent>
            </Card>
          ) : (
            <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-6"><p className="text-sm text-[#718078]">Acesso somente para consulta.</p></CardContent></Card>
          )}
          <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b border-[#edf1ee] px-5 py-5 sm:px-6"><div><h2 className="text-[15px] font-semibold">Fornecedores cadastrados</h2><p className="mt-1 text-xs text-[#87958d]">Dados disponíveis para os lançamentos.</p></div><Building2 className="size-5 text-[#398162]" /></div>
              {state === "loading" && <p className="p-6 text-sm text-[#718078]">Carregando fornecedores...</p>}
              {state === "error" && <div className="flex items-center gap-3 p-6 text-sm text-[#a85343]">Erro ao carregar fornecedores.<Button variant="outline" size="sm" onClick={() => void loadSuppliers()}><RefreshCw className="size-4" /> Tentar</Button></div>}
              {state === "success" && suppliers.length === 0 && <p className="p-6 text-sm text-[#718078]">Nenhum fornecedor cadastrado.</p>}
              {suppliers.length > 0 && <div className="divide-y divide-[#edf1ee]">{suppliers.map((supplier) => <div key={supplier._id} className="px-5 py-4 sm:px-6"><div className="flex items-start justify-between gap-4"><div className="flex min-w-0 items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#e8f3ee] text-[#35785b]"><Building2 className="size-4" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold">{supplier.nomeRazaoSocial}</p><p className="mt-1 text-xs text-[#718078]">{supplier.tipoDocumento}: {displayDocument(supplier)}</p><p className="mt-1 text-xs text-[#87958d]">{supplier.rua}, {supplier.numero} · {supplier.bairro} · {supplier.cidade}/{supplier.estado}</p>{(supplier.banco || supplier.agencia || supplier.contaCorrente || supplier.chavePix) && <p className="mt-1 text-xs text-[#87958d]">{supplier.banco || "Banco não informado"} · Ag. {supplier.agencia || "—"} · Conta {supplier.contaCorrente || "—"}{supplier.chavePix ? ` · Pix: ${supplier.chavePix}` : ""}</p>}</div></div>{canEdit && <div className="flex shrink-0 gap-2"><Button type="button" variant="outline" size="sm" aria-label={`Editar ${supplier.nomeRazaoSocial}`} onClick={() => editSupplier(supplier)}><Pencil className="size-4" /><span className="sr-only sm:not-sr-only">Editar</span></Button><Button type="button" variant="destructive" size="sm" aria-label={`Excluir ${supplier.nomeRazaoSocial}`} disabled={deletingId === supplier._id} onClick={() => void handleDelete(supplier)}><Trash2 className="size-4" /><span className="sr-only sm:not-sr-only">Excluir</span></Button></div>}</div></div>)}</div>}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
