"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(
          response.status === 401
            ? "Usuário ou senha inválidos."
            : response.status === 503
              ? "A autenticação está temporariamente indisponível."
              : "Não foi possível iniciar a sessão. Tente novamente.",
        );
        return;
      }
      const next = new URLSearchParams(window.location.search).get("next");
      const requestedPath = next?.startsWith("/") && !next.startsWith("//") ? next : "/";
      const isAdmin = result?.data?.role === "admin";
      router.replace(!isAdmin && requestedPath === "/usuarios" ? "/" : requestedPath);
      router.refresh();
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7f6] p-6">
      <Card className="w-full max-w-md border-[#dbe6e1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl text-[#24433f]">
            INSTALL Central Financeira
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Entre para acessar seus lançamentos.
          </p>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={submit}>
            <label className="block text-sm font-medium">
              Usuário
              <input
                className="mt-1 w-full rounded-md border p-2"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
            </label>
            <label className="block text-sm font-medium">
              Senha
              <input
                className="mt-1 w-full rounded-md border p-2"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {error && (
              <p className="text-sm text-red-700" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Entrando..." : "Entrar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
