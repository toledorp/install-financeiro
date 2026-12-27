"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Account = { _id: string; banco: string; nome: string; numero: string };

export default function BankAccountSelect({ initialId, className = "" }: { initialId?: string | null; className?: string }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    apiFetch("/api/bank-accounts", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data))
          throw new Error("Não foi possível carregar as contas bancárias.");
        setAccounts(result.data);
      })
      .catch(() => { if (!controller.signal.aborted) setError("Não foi possível carregar as contas bancárias."); });
    return () => controller.abort();
  }, []);
  return (
    <label className={`grid gap-2 text-sm font-medium ${className}`}>
      Conta bancária
      <select className="h-10 rounded-md border px-3" name="bankAccountId" defaultValue={initialId ?? ""} disabled={!!error}>
        <option value="">Sem conta vinculada</option>
        {initialId && !accounts.some((account) => account._id === initialId) && <option value={initialId}>Conta vinculada (pode estar inativa)</option>}
        {accounts.map((account) => <option key={account._id} value={account._id}>{account.banco} - {account.nome} - {account.numero}</option>)}
      </select>
      {error && <span role="alert">{error} Recarregue a página antes de salvar.</span>}
    </label>
  );
}
