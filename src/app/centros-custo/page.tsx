"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Item = { _id: string; nome: string };

export default function CentrosCustoPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [nome, setNome] = useState("");
  const [error, setError] = useState("");
  async function load() {
    const result = await (await apiFetch("/api/cost-centers", { cache: "no-store" })).json();
    if (result.success) setItems(result.data);
  }
  useEffect(() => { void load(); }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const response = await apiFetch("/api/cost-centers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome }) });
    const result = await response.json();
    if (!response.ok) { setError(result.error || "Não foi possível cadastrar."); return; }
    setNome(""); void load();
  }
  return <main className="mx-auto max-w-3xl px-4 py-10 text-[#293d35]">
    <Link href="/" className="text-sm text-[#35785b]">← Dashboard</Link>
    <h1 className="my-6 text-2xl font-semibold">Centros de custo</h1>
    <form onSubmit={submit} className="mb-6 flex gap-3 rounded border bg-white p-4">
      <input value={nome} onChange={(event) => setNome(event.target.value)} required placeholder="Novo centro de custo" className="h-10 flex-1 rounded border px-3" />
      <button className="rounded bg-[#205b4f] px-4 py-2 text-white">Adicionar</button>
    </form>
    {error && <p className="mb-4 text-red-700">{error}</p>}
    <ul className="divide-y rounded border bg-white">{items.map((item) => <li key={item._id} className="p-3">{item.nome}</li>)}</ul>
  </main>;
}
