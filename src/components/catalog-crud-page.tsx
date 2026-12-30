"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BarChart3, Check, Pencil, Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { useAuthContext } from "@/lib/use-auth-context";

type CatalogItem = { _id: string; nome: string };

type CatalogCrudPageProps = {
  endpoint: string;
  title: string;
  description: string;
  itemDescription: string;
  placeholder: string;
};

const inputClass = "h-10 rounded-md border-[#dfe8e2] bg-white text-[#354a3e] focus-visible:ring-[#95c3ab]/40";

export function CatalogCrudPage({ endpoint, title, description, itemDescription, placeholder }: CatalogCrudPageProps) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { canEdit } = useAuthContext();

  async function loadItems() {
    setLoading(true);
    try {
      const response = await apiFetch(endpoint, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      setItems(result.data);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar os registros.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadItems(); }, []);

  async function createItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await apiFetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome: name }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      setName(""); setMessage(`${title} cadastrado com sucesso.`); await loadItems();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível cadastrar.");
    } finally { setSaving(false); }
  }

  function startEditing(item: CatalogItem) {
    setEditingId(item._id); setEditingName(item.nome); setMessage(""); setError("");
  }

  async function updateItem(item: CatalogItem) {
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await apiFetch(`${endpoint}/${item._id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome: editingName }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      setEditingId(null); setMessage(`${title} atualizado com sucesso.`); await loadItems();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Não foi possível atualizar.");
    } finally { setSaving(false); }
  }

  async function deleteItem(item: CatalogItem) {
    if (!window.confirm(`Excluir ${item.nome}? Essa ação não pode ser desfeita.`)) return;
    setDeletingId(item._id); setMessage(""); setError("");
    try {
      const response = await apiFetch(`${endpoint}/${item._id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      setMessage(`${title} excluído com sucesso.`); await loadItems();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Não foi possível excluir.");
    } finally { setDeletingId(null); }
  }

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <header className="border-b border-[#e9eeeb] bg-white"><div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between px-4 sm:px-7 lg:px-9">
        <Link href="/" className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-md bg-[#205b4f] text-white"><BarChart3 className="size-5" /></span><span><span className="block text-sm font-bold text-[#203c35]">INSTALL</span><span className="block text-[11px] text-[#87938e]">Central Financeira</span></span></Link>
        <Link href="/" className="flex items-center gap-2 text-xs font-medium text-[#55796a]"><ArrowLeft className="size-4" /> Dashboard</Link>
      </div></header>
      <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-7 lg:px-9 lg:py-10">
        <div className="mb-7"><p className="mb-2 text-[11px] font-semibold text-[#398162]">CONFIGURAÇÕES</p><h1 className="text-[26px] font-semibold text-[#263b33]">{title}</h1><p className="mt-2 text-[13px] text-[#718078]">{description}</p></div>
        <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.4fr)]">
          {canEdit ? <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-5 sm:p-6"><h2 className="text-[15px] font-semibold">Novo cadastro</h2><form onSubmit={createItem} className="mt-5 space-y-4"><label className="block space-y-1.5 text-xs font-medium text-[#52675b]">Nome<Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={160} className={inputClass} placeholder={placeholder} /></label><Button type="submit" disabled={saving} className="w-full bg-[#205b4f] hover:bg-[#174b3f]"><Plus className="size-4" /> {saving ? "Salvando..." : "Cadastrar"}</Button></form></CardContent></Card> : <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-6"><p className="text-sm text-[#718078]">Acesso somente para consulta.</p></CardContent></Card>}
          <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-0"><div className="border-b border-[#edf1ee] px-5 py-5 sm:px-6"><h2 className="text-[15px] font-semibold">Cadastros ativos</h2><p className="mt-1 text-xs text-[#87958d]">{itemDescription}</p></div>
            {(message || error) && <p role={error ? "alert" : "status"} className={`px-5 pt-4 text-sm sm:px-6 ${error ? "text-[#a85343]" : "text-[#35785b]"}`}>{error || message}</p>}
            {loading && <p className="p-6 text-sm text-[#718078]">Carregando...</p>}
            {!loading && items.length === 0 && <p className="p-6 text-sm text-[#718078]">Nenhum cadastro encontrado.</p>}
            {!loading && items.length > 0 && <div className="divide-y divide-[#edf1ee]">{items.map((item) => <div key={item._id} className="flex items-center gap-3 px-5 py-4 sm:px-6">
              {editingId === item._id && canEdit ? <><Input value={editingName} onChange={(event) => setEditingName(event.target.value)} maxLength={160} aria-label={`Nome de ${item.nome}`} className={inputClass} autoFocus /><Button type="button" size="sm" disabled={saving} onClick={() => void updateItem(item)} aria-label="Salvar edição"><Check className="size-4" /></Button><Button type="button" size="sm" variant="outline" onClick={() => setEditingId(null)} aria-label="Cancelar edição"><X className="size-4" /></Button></> : <><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.nome}</p><p className="mt-1 text-xs text-[#87958d]">Ativo</p></div>{canEdit && <><Button type="button" size="sm" variant="outline" onClick={() => startEditing(item)} aria-label={`Editar ${item.nome}`}><Pencil className="size-4" /><span className="hidden sm:inline">Editar</span></Button><Button type="button" size="sm" variant="destructive" disabled={deletingId === item._id} onClick={() => void deleteItem(item)} aria-label={`Excluir ${item.nome}`}><Trash2 className="size-4" /><span className="hidden sm:inline">Excluir</span></Button></>}</>}
            </div>)}</div>}
          </CardContent></Card>
        </div>
      </main>
    </div>
  );
}
