"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BarChart3, KeyRound, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";

type UserItem = { username: string; role: "admin" | "viewer"; origem: "configuração" | "cadastro" };
const inputClass = "h-10 rounded-md border-[#dfe8e2] bg-white text-[#354a3e] focus-visible:ring-[#95c3ab]/40";

export default function UsuariosPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadUsers() {
    setLoading(true);
    try {
      const response = await apiFetch("/api/auth/users", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      setUsers(result.data);
      setAuthorized(true);
      setError("");
    } catch (loadError) {
      setAuthorized(false);
      setError(loadError instanceof Error ? loadError.message : "Apenas o administrador pode acessar esta tela.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadUsers(); }, []);

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await apiFetch("/api/auth/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      setUsername(""); setPassword(""); setMessage("Usuário cadastrado com sucesso."); await loadUsers();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Não foi possível cadastrar o usuário."); }
    finally { setBusy(false); }
  }

  async function changePassword(user: UserItem) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await apiFetch(`/api/auth/users/${encodeURIComponent(user.username)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: newPassword }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      setEditing(null); setNewPassword(""); setMessage("Senha alterada com sucesso.");
    } catch (changeError) { setError(changeError instanceof Error ? changeError.message : "Não foi possível alterar a senha."); }
    finally { setBusy(false); }
  }

  async function deleteUser(user: UserItem) {
    if (!window.confirm(`Excluir o usuário ${user.username}? As sessões ativas também serão encerradas.`)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await apiFetch(`/api/auth/users/${encodeURIComponent(user.username)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      setMessage("Usuário excluído com sucesso."); await loadUsers();
    } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "Não foi possível excluir o usuário."); }
    finally { setBusy(false); }
  }

  return <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
    <header className="border-b border-[#e9eeeb] bg-white"><div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between px-4 sm:px-7 lg:px-9">
      <Link href="/" className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-md bg-[#205b4f] text-white"><BarChart3 className="size-5" /></span><span><span className="block text-sm font-bold text-[#203c35]">INSTALL</span><span className="block text-[11px] text-[#87938e]">Central Financeira</span></span></Link>
      <Link href="/" className="flex items-center gap-2 text-xs font-medium text-[#55796a]"><ArrowLeft className="size-4" /> Dashboard</Link>
    </div></header>
    <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-7 lg:px-9 lg:py-10">
      <div className="mb-7"><p className="mb-2 text-[11px] font-semibold text-[#398162]">ADMINISTRAÇÃO</p><h1 className="text-[26px] font-semibold text-[#263b33]">Usuários</h1><p className="mt-2 text-[13px] text-[#718078]">Cadastre usuários de consulta e redefina suas senhas.</p></div>
      {authorized === false && !loading ? <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-6"><p className="text-sm text-[#a85343]">Acesso permitido somente ao administrador.</p><Link href="/" className="mt-4 inline-block text-sm font-semibold text-[#35785b]">Voltar ao dashboard</Link></CardContent></Card> :
      <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.4fr)]">
        <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-5 sm:p-6"><h2 className="text-[15px] font-semibold">Novo usuário</h2><form onSubmit={createUser} className="mt-5 space-y-4"><label className="block space-y-1.5 text-xs font-medium text-[#52675b]">Usuário<Input value={username} onChange={(event) => setUsername(event.target.value)} required pattern="[A-Za-z0-9._-]{3,80}" className={inputClass} placeholder="ex.: financeiro" /></label><label className="block space-y-1.5 text-xs font-medium text-[#52675b]">Senha inicial<Input value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} type="password" autoComplete="new-password" className={inputClass} placeholder="Mínimo de 8 caracteres" /></label><Button type="submit" disabled={busy} className="w-full bg-[#205b4f] hover:bg-[#174b3f]"><Plus className="size-4" /> Cadastrar usuário</Button></form></CardContent></Card>
        <Card className="rounded-lg border border-[#e7ece9] py-0 ring-0"><CardContent className="p-0"><div className="border-b border-[#edf1ee] px-5 py-5 sm:px-6"><h2 className="text-[15px] font-semibold">Usuários cadastrados</h2><p className="mt-1 text-xs text-[#87958d]">Usuários comuns possuem acesso somente para consulta.</p></div>{(message || error) && <p role={error ? "alert" : "status"} className={`px-5 pt-4 text-sm sm:px-6 ${error ? "text-[#a85343]" : "text-[#35785b]"}`}>{error || message}</p>}{loading && <p className="p-6 text-sm text-[#718078]">Carregando...</p>}{!loading && !error && <div className="divide-y divide-[#edf1ee]">{users.map((user) => <div key={user.username} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.username}</p><p className="mt-1 text-xs text-[#87958d]">{user.role === "admin" ? "Administrador" : "Somente consulta"} · {user.origem}</p></div>{user.role === "viewer" && <>{editing === user.username ? <><Input value={newPassword} onChange={(event) => setNewPassword(event.target.value)} type="password" minLength={8} autoComplete="new-password" aria-label={`Nova senha de ${user.username}`} placeholder="Nova senha" className={`${inputClass} w-40`} /><Button type="button" size="sm" disabled={busy} onClick={() => void changePassword(user)}><KeyRound className="size-4" /> Salvar</Button></> : <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setEditing(user.username); setNewPassword(""); }}><KeyRound className="size-4" /> Senha</Button>}<Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => void deleteUser(user)} aria-label={`Excluir ${user.username}`}><Trash2 className="size-4" /></Button></>}</div>)}</div>}</CardContent></Card>
      </div>}
    </main>
  </div>;
}
