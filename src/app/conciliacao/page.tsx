"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  CircleAlert,
  FileCheck2,
  RefreshCw,
  Upload,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import {
  civilDateDistanceInDays,
  isCivilDateInRange,
} from "@/lib/financial-date";
import { compareMoney, fromCents, sumCents, toCents } from "@/lib/money";

type Transaction = {
  _id: string;
  tipo?: string;
  descricao: string;
  valor: number;
  dataPagamento?: string;
  observacoes?: string;
  origem?: "Manual" | "CSV" | "OFX";
  conciliacaoStatus?: "Pendente" | "Conciliado" | "Divergente" | "Ignorado";
  conciliadoComId?: string;
  bankAccountId?: string;
};

type Suggestion = {
  imported: Transaction;
  internal: Transaction;
  score: number;
  reasons: string[];
};

type StatusFilter =
  "Todos" | "Pendente" | "Conciliado" | "Divergente" | "Ignorado";
type OriginFilter = "Todos" | "OFX" | "CSV" | "Manual";
type BankAccount = { _id: string; banco: string; nome: string; numero: string };

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const demoTransactions: Transaction[] = [
  {
    _id: "mock-ofx-1",
    tipo: "Despesa",
    descricao: "Café Central",
    valor: 125.5,
    dataPagamento: "2026-12-08",
    observacoes: "OFX: FIT-DEMO-001",
    origem: "OFX",
    conciliacaoStatus: "Pendente",
  },
  {
    _id: "mock-ofx-2",
    tipo: "Despesa",
    descricao: "Transferência fornecedor Beta",
    valor: 890.0,
    dataPagamento: "2026-12-09",
    observacoes: "OFX: FIT-DEMO-002",
    origem: "OFX",
    conciliacaoStatus: "Pendente",
  },
  {
    _id: "mock-ofx-3",
    tipo: "Receita",
    descricao: "Recebimento cliente Alfa",
    valor: 2500.0,
    dataPagamento: "2026-12-10",
    observacoes: "OFX: FIT-DEMO-003",
    origem: "OFX",
    conciliacaoStatus: "Pendente",
  },
  {
    _id: "mock-internal-1",
    tipo: "Despesa",
    descricao: "Café Central - reunião",
    valor: 125.5,
    dataPagamento: "2026-12-08",
    origem: "Manual",
    conciliacaoStatus: "Pendente",
  },
  {
    _id: "mock-internal-2",
    tipo: "Despesa",
    descricao: "Fornecedor Beta serviços",
    valor: 890.0,
    dataPagamento: "2026-12-07",
    origem: "Manual",
    conciliacaoStatus: "Pendente",
  },
];

function isMockTransaction(transaction: Transaction) {
  return transaction._id.startsWith("mock-");
}

function isImported(transaction: Transaction) {
  return (
    transaction.origem === "OFX" ||
    transaction.observacoes?.toUpperCase().startsWith("OFX:")
  );
}

function dateDifferenceInDays(first?: string, second?: string) {
  if (!first || !second) return null;
  return civilDateDistanceInDays(first, second);
}

function totalValue(items: Transaction[]) {
  return fromCents(
    sumCents(items.map((transaction) => toCents(transaction.valor))),
  );
}

function descriptionWords(value: string) {
  return new Set(
    value
      .toLocaleLowerCase("pt-BR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 3),
  );
}

function buildSuggestion(imported: Transaction, internal: Transaction) {
  let score = 0;
  const reasons: string[] = [];
  if (compareMoney(imported.valor, internal.valor) === 0) {
    score += 60;
    reasons.push("mesmo valor");
  }
  const days = dateDifferenceInDays(
    imported.dataPagamento,
    internal.dataPagamento,
  );
  if (days !== null && days <= 3) {
    score += days === 0 ? 25 : 15;
    reasons.push(days === 0 ? "mesma data" : `${days}d de diferença`);
  }
  const importedWords = descriptionWords(imported.descricao);
  const internalWords = descriptionWords(internal.descricao);
  const sharedWords = [...importedWords].filter((word) =>
    internalWords.has(word),
  );
  if (sharedWords.length > 0) {
    score += Math.min(sharedWords.length * 5, 15);
    reasons.push("descrição semelhante");
  }
  return { imported, internal, score, reasons };
}

export default function ConciliacaoPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [reconciled, setReconciled] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading",
  );
  const [actionError, setActionError] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Todos");
  const [originFilter, setOriginFilter] = useState<OriginFilter>("Todos");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [mockMode, setMockMode] = useState(false);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [accountFilter, setAccountFilter] = useState("Todos");
  const [manualMatches, setManualMatches] = useState<Record<string, string>>(
    {},
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadTransactions() {
      setStatus("loading");
      try {
        const response = await apiFetch("/api/transactions", {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data))
          throw new Error();
        setTransactions(result.data);
        setMockMode(false);
        setReconciled(
          Object.fromEntries(
            result.data
              .filter(
                (transaction: Transaction) =>
                  transaction.conciliacaoStatus === "Conciliado",
              )
              .map((transaction: Transaction) => [transaction._id, true]),
          ),
        );
        setStatus("success");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    void loadTransactions();
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    apiFetch("/api/bank-accounts", { cache: "no-store" })
      .then((response) => response.json())
      .then((result) => {
        if (result.success && Array.isArray(result.data))
          setAccounts(result.data);
      })
      .catch(() => undefined);
  }, []);

  const importedCount = useMemo(
    () => transactions.filter(isImported).length,
    [transactions],
  );
  const reconciledCount = transactions.filter(
    (transaction) => reconciled[transaction._id],
  ).length;
  const pendingCount = transactions.length - reconciledCount;
  const internalTransactions = useMemo(
    () => transactions.filter((transaction) => !isImported(transaction)),
    [transactions],
  );
  const filteredTransactions = useMemo(
    () =>
      transactions.filter((transaction) => {
        const transactionStatus = transaction.conciliacaoStatus || "Pendente";
        const transactionOrigin =
          transaction.origem || (isImported(transaction) ? "OFX" : "Manual");
        const transactionDate = transaction.dataPagamento?.slice(0, 10) || "";
        return (
          (statusFilter === "Todos" || transactionStatus === statusFilter) &&
          (originFilter === "Todos" || transactionOrigin === originFilter) &&
          (accountFilter === "Todos" ||
            transaction.bankAccountId === accountFilter) &&
          (!transactionDate ||
            isCivilDateInRange(transactionDate, startDate, endDate))
        );
      }),
    [
      accountFilter,
      endDate,
      originFilter,
      startDate,
      statusFilter,
      transactions,
    ],
  );
  const importedValue = totalValue(filteredTransactions.filter(isImported));
  const reconciledValue = totalValue(
    filteredTransactions.filter(
      (transaction) => transaction.conciliacaoStatus === "Conciliado",
    ),
  );
  const pendingValue = totalValue(
    filteredTransactions.filter(
      (transaction) =>
        (transaction.conciliacaoStatus || "Pendente") === "Pendente",
    ),
  );
  const divergentValue = totalValue(
    filteredTransactions.filter(
      (transaction) => transaction.conciliacaoStatus === "Divergente",
    ),
  );
  const suggestions = useMemo(() => {
    const imported = transactions.filter(isImported);
    const internal = transactions.filter(
      (transaction) => !isImported(transaction),
    );
    return imported
      .map(
        (item) =>
          internal
            .filter(
              (candidate) =>
                !item.conciliadoComId && !candidate.conciliadoComId,
            )
            .map((candidate) => buildSuggestion(item, candidate))
            .filter((suggestion) => suggestion.score >= 60)
            .sort((first, second) => second.score - first.score)[0],
      )
      .filter((suggestion): suggestion is Suggestion => Boolean(suggestion));
  }, [transactions]);

  async function toggleReconciliation(transaction: Transaction) {
    const wasReconciled = Boolean(reconciled[transaction._id]);
    const nextReconciled = !wasReconciled;
    setActionError("");
    setReconciled((current) => ({
      ...current,
      [transaction._id]: nextReconciled,
    }));

    if (mockMode || isMockTransaction(transaction)) {
      setTransactions((current) =>
        current.map((item) =>
          item._id === transaction._id
            ? {
                ...item,
                conciliacaoStatus: nextReconciled ? "Conciliado" : "Pendente",
                conciliadoComId: nextReconciled
                  ? item.conciliadoComId
                  : undefined,
              }
            : item,
        ),
      );
      return;
    }

    try {
      const response = await apiFetch(
        `/api/transactions/${encodeURIComponent(transaction._id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conciliacaoStatus: nextReconciled ? "Conciliado" : "Pendente",
            conciliadoEm: nextReconciled ? new Date().toISOString() : null,
            conciliadoComId: nextReconciled
              ? transaction.conciliadoComId
              : null,
          }),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error();
      if (!nextReconciled && transaction.conciliadoComId) {
        const counterpartResponse = await apiFetch(
          `/api/transactions/${encodeURIComponent(transaction.conciliadoComId)}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              conciliacaoStatus: "Pendente",
              conciliadoEm: null,
              conciliadoComId: null,
            }),
          },
        );
        if (!counterpartResponse.ok) throw new Error();
      }
      setTransactions((current) =>
        current.map((item) =>
          item._id === transaction._id
            ? {
                ...item,
                conciliacaoStatus: nextReconciled ? "Conciliado" : "Pendente",
                conciliadoComId: nextReconciled
                  ? item.conciliadoComId
                  : undefined,
              }
            : !nextReconciled && item._id === transaction.conciliadoComId
              ? {
                  ...item,
                  conciliacaoStatus: "Pendente",
                  conciliadoComId: undefined,
                }
              : item,
        ),
      );
    } catch {
      setReconciled((current) => ({
        ...current,
        [transaction._id]: wasReconciled,
      }));
      setActionError("Não foi possível salvar a conciliação.");
    }
  }

  async function linkSuggestion(suggestion: Suggestion) {
    setActionError("");
    if (mockMode || isMockTransaction(suggestion.imported)) {
      setReconciled((current) => ({
        ...current,
        [suggestion.imported._id]: true,
        [suggestion.internal._id]: true,
      }));
      setTransactions((current) =>
        current.map((item) =>
          item._id === suggestion.imported._id
            ? {
                ...item,
                conciliacaoStatus: "Conciliado",
                conciliadoComId: suggestion.internal._id,
              }
            : item._id === suggestion.internal._id
              ? {
                  ...item,
                  conciliacaoStatus: "Conciliado",
                  conciliadoComId: suggestion.imported._id,
                }
              : item,
        ),
      );
      return;
    }
    try {
      const updates = [
        [suggestion.imported._id, suggestion.internal._id],
        [suggestion.internal._id, suggestion.imported._id],
      ] as const;
      const responses = await Promise.all(
        updates.map(([id, counterpartId]) =>
          apiFetch(`/api/transactions/${encodeURIComponent(id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              conciliacaoStatus: "Conciliado",
              conciliadoEm: new Date().toISOString(),
              conciliadoComId: counterpartId,
            }),
          }),
        ),
      );
      const results = await Promise.all(
        responses.map((response) => response.json()),
      );
      if (
        responses.some((response) => !response.ok) ||
        results.some((result) => !result.success)
      )
        throw new Error();
      setReconciled((current) => ({
        ...current,
        [suggestion.imported._id]: true,
        [suggestion.internal._id]: true,
      }));
      setTransactions((current) =>
        current.map((item) =>
          item._id === suggestion.imported._id
            ? {
                ...item,
                conciliacaoStatus: "Conciliado",
                conciliadoComId: suggestion.internal._id,
              }
            : item._id === suggestion.internal._id
              ? {
                  ...item,
                  conciliacaoStatus: "Conciliado",
                  conciliadoComId: suggestion.imported._id,
                }
              : item,
        ),
      );
    } catch {
      setActionError("Não foi possível vincular os lançamentos sugeridos.");
    }
  }

  async function markDivergent(transaction: Transaction) {
    setActionError("");
    if (mockMode || isMockTransaction(transaction)) {
      setReconciled((current) => ({ ...current, [transaction._id]: false }));
      setTransactions((current) =>
        current.map((item) =>
          item._id === transaction._id
            ? {
                ...item,
                conciliacaoStatus: "Divergente",
                conciliadoComId: undefined,
              }
            : item,
        ),
      );
      return;
    }
    try {
      const response = await apiFetch(
        `/api/transactions/${encodeURIComponent(transaction._id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conciliacaoStatus: "Divergente",
            conciliadoEm: null,
            conciliadoComId: null,
          }),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error();
      setReconciled((current) => ({ ...current, [transaction._id]: false }));
      setTransactions((current) =>
        current.map((item) =>
          item._id === transaction._id
            ? {
                ...item,
                conciliacaoStatus: "Divergente",
                conciliadoComId: undefined,
              }
            : item,
        ),
      );
    } catch {
      setActionError("Não foi possível marcar o movimento como divergente.");
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <header className="border-b border-[#e9eeeb] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-9">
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

      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-7 lg:px-9 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold text-[#398162]">
              FINANCEIRO / CONCILIAÇÃO
            </p>
            <h1 className="text-[26px] font-semibold text-[#263b33]">
              Conciliação bancária
            </h1>
            <p className="mt-2 text-[13px] text-[#718078]">
              Confira os movimentos importados do banco contra os lançamentos do
              sistema.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setTransactions(demoTransactions);
                setReconciled({});
                setMockMode(true);
                setStatus("success");
                setActionError("");
              }}
              className="border-[#c9e1d4] text-[#35785b]"
            >
              Usar dados de demonstração
            </Button>
            <Link
              href="/importacao-csv"
              className="inline-flex h-10 items-center gap-2 rounded-md bg-[#205b4f] px-4 text-sm font-medium text-white hover:bg-[#174b3f]"
            >
              <Upload className="size-4" /> Importar extrato
            </Link>
          </div>
        </div>
        {mockMode && (
          <p className="mt-3 rounded-md bg-[#fff8e8] px-4 py-3 text-xs text-[#8d6b2d]">
            Modo demonstração ativo: as alterações ficam apenas nesta tela e não
            são salvas no banco.
          </p>
        )}

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <SummaryCard
            label="Movimentos importados"
            value={importedCount}
            detail="Identificados via OFX"
          />
          <SummaryCard
            label="Conciliados"
            value={reconciledCount}
            detail="Conferidos nesta sessão"
            tone="success"
          />
          <SummaryCard
            label="Pendentes"
            value={pendingCount}
            detail="Aguardando conferência"
            tone="warning"
          />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MoneySummaryCard
            label="Valor importado"
            value={importedValue}
            tone="default"
          />
          <MoneySummaryCard
            label="Valor conciliado"
            value={reconciledValue}
            tone="success"
          />
          <MoneySummaryCard
            label="Valor pendente"
            value={pendingValue}
            tone="warning"
          />
          <MoneySummaryCard
            label="Valor divergente"
            value={divergentValue}
            tone="danger"
          />
        </div>

        {suggestions.length > 0 && (
          <Card className="mt-6 rounded-lg border border-[#d9e9de] bg-[#fbfefc] py-0 ring-0">
            <CardContent className="p-0">
              <div className="border-b border-[#e5f0e8] px-5 py-5 sm:px-6">
                <h2 className="text-[15px] font-semibold">
                  Sugestões de vinculação
                </h2>
                <p className="mt-1 text-xs text-[#718078]">
                  Encontramos possíveis correspondências por valor, data e
                  descrição.
                </p>
              </div>
              <div className="divide-y divide-[#e5f0e8]">
                {suggestions.map((suggestion) => (
                  <div
                    key={suggestion.imported._id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6"
                  >
                    <div className="min-w-0 text-sm">
                      <p className="font-medium text-[#354c40]">
                        {suggestion.imported.descricao}{" "}
                        <span className="px-1 text-[#a6b5ac]">→</span>{" "}
                        {suggestion.internal.descricao}
                      </p>
                      <p className="mt-1 text-xs text-[#718078]">
                        {currency.format(suggestion.imported.valor)} ·{" "}
                        {suggestion.reasons.join(" · ")} · confiança{" "}
                        {suggestion.score}%
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => void linkSuggestion(suggestion)}
                      className="bg-[#205b4f] hover:bg-[#174b3f]"
                    >
                      <CheckCircle2 className="size-4" /> Vincular
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="mt-6 rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
          <CardContent className="p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] px-5 py-5 sm:px-6">
              <div>
                <h2 className="text-[15px] font-semibold">
                  Movimentos para conferir
                </h2>
                <p className="mt-1 text-xs text-[#87958d]">
                  Marque cada lançamento após validar valor, data e descrição no
                  extrato.
                </p>
              </div>
              <Badge
                variant="outline"
                className="border-[#dfe8e2] bg-white text-[#55796a]"
              >
                {transactions.length} lançamento(s)
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-b border-[#edf1ee] px-5 py-3 sm:px-6">
              <label
                htmlFor="conciliation-status"
                className="text-xs font-medium text-[#718078]"
              >
                Filtrar por status
              </label>
              <select
                id="conciliation-status"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as StatusFilter)
                }
                className="h-9 rounded-md border border-[#dfe8e2] bg-white px-3 text-xs text-[#55796a] outline-none focus:border-[#78a58d]"
              >
                <option value="Todos">Todos</option>
                <option value="Pendente">Pendentes</option>
                <option value="Conciliado">Conciliados</option>
                <option value="Divergente">Divergentes</option>
                <option value="Ignorado">Ignorados</option>
              </select>
              <span className="text-xs text-[#87958d]">
                {filteredTransactions.length} exibido(s)
              </span>
            </div>
            <div className="flex flex-wrap items-end gap-3 border-b border-[#edf1ee] px-5 py-3 sm:px-6">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#718078]">
                De
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="h-9 rounded-md border border-[#dfe8e2] bg-white px-3 text-xs font-normal text-[#55796a] outline-none focus:border-[#78a58d]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#718078]">
                Até
                <input
                  type="date"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="h-9 rounded-md border border-[#dfe8e2] bg-white px-3 text-xs font-normal text-[#55796a] outline-none focus:border-[#78a58d]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#718078]">
                Origem
                <select
                  value={originFilter}
                  onChange={(event) =>
                    setOriginFilter(event.target.value as OriginFilter)
                  }
                  className="h-9 rounded-md border border-[#dfe8e2] bg-white px-3 text-xs font-normal text-[#55796a] outline-none focus:border-[#78a58d]"
                >
                  <option value="Todos">Todas</option>
                  <option value="OFX">OFX</option>
                  <option value="CSV">CSV</option>
                  <option value="Manual">Manual</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#718078]">
                Conta bancária
                <select
                  value={accountFilter}
                  onChange={(event) => setAccountFilter(event.target.value)}
                  className="h-9 min-w-[190px] rounded-md border border-[#dfe8e2] bg-white px-3 text-xs font-normal text-[#55796a] outline-none focus:border-[#78a58d]"
                >
                  <option value="Todos">Todas as contas</option>
                  {accounts.map((account) => (
                    <option key={account._id} value={account._id}>
                      {account.banco} · {account.nome}
                    </option>
                  ))}
                </select>
              </label>
              {(startDate ||
                endDate ||
                originFilter !== "Todos" ||
                statusFilter !== "Todos" ||
                accountFilter !== "Todos") && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                    setOriginFilter("Todos");
                    setStatusFilter("Todos");
                    setAccountFilter("Todos");
                  }}
                  className="h-9 text-xs text-[#55796a]"
                >
                  Limpar filtros
                </Button>
              )}
            </div>
            {status === "loading" && (
              <p className="p-6 text-sm text-[#718078]">
                Carregando movimentos...
              </p>
            )}
            {status === "error" && (
              <div className="flex flex-wrap items-center gap-3 p-6 text-sm text-[#a85343]">
                <span>Não foi possível carregar os movimentos.</span>
                <Button
                  variant="outline"
                  onClick={() => setAttempt((value) => value + 1)}
                >
                  <RefreshCw className="size-4" /> Tentar novamente
                </Button>
              </div>
            )}
            {actionError && (
              <p
                role="alert"
                className="border-t border-[#f0d8d2] bg-[#fdf4f1] px-6 py-3 text-sm text-[#a85343]"
              >
                {actionError}
              </p>
            )}
            {status === "success" && transactions.length === 0 && (
              <div className="flex flex-col items-center px-6 py-14 text-center">
                <FileCheck2 className="size-10 text-[#78a58d]" />
                <h3 className="mt-4 text-sm font-semibold text-[#40594c]">
                  Nenhum movimento para conciliar
                </h3>
                <p className="mt-2 max-w-md text-xs leading-5 text-[#87958d]">
                  Importe um extrato OFX na tela de importação para começar a
                  conferência bancária.
                </p>
              </div>
            )}
            {status === "success" &&
              transactions.length > 0 &&
              (filteredTransactions.length === 0 ? (
                <p className="p-6 text-sm text-[#718078]">
                  Nenhum movimento corresponde aos filtros selecionados.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-[780px] w-full text-left text-sm">
                    <thead className="bg-[#fafbfa] text-xs text-[#87958d]">
                      <tr>
                        <th className="px-5 py-3">Origem</th>
                        <th className="px-4 py-3">Descrição</th>
                        <th className="px-4 py-3">Data</th>
                        <th className="px-4 py-3 text-right">Valor</th>
                        <th className="px-5 py-3 text-right">Conferência</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTransactions.map((transaction) => {
                        const done = Boolean(reconciled[transaction._id]);
                        const imported = isImported(transaction);
                        const transactionStatus =
                          transaction.conciliacaoStatus || "Pendente";
                        return (
                          <tr
                            key={transaction._id}
                            className="border-t border-[#edf1ee]"
                          >
                            <td className="px-5 py-4">
                              <Badge
                                variant="outline"
                                className={
                                  imported
                                    ? "border-[#c9e1d4] bg-[#f1f9f3] text-[#35785b]"
                                    : "border-[#e3e8ed] bg-[#f7f9fb] text-[#61778a]"
                                }
                              >
                                {imported ? "Extrato OFX" : "Sistema"}
                              </Badge>
                            </td>
                            <td className="max-w-[340px] px-4 py-4">
                              <span className="block truncate font-medium">
                                {transaction.descricao}
                              </span>
                              <span className="text-xs text-[#87958d]">
                                {transaction.tipo || "Sem tipo"}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-[#718078]">
                              {transaction.dataPagamento
                                ? transaction.dataPagamento
                                    .slice(0, 10)
                                    .split("-")
                                    .reverse()
                                    .join("/")
                                : "—"}
                            </td>
                            <td className="px-4 py-4 text-right font-medium">
                              {currency.format(transaction.valor)}
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <Badge
                                  variant="outline"
                                  className={
                                    transactionStatus === "Conciliado"
                                      ? "border-[#b9dcc7] text-[#35785b]"
                                      : transactionStatus === "Divergente"
                                        ? "border-[#f0cfc5] text-[#a85343]"
                                        : "border-[#e3e8ed] text-[#718078]"
                                  }
                                >
                                  {transactionStatus}
                                </Badge>
                                {imported && !transaction.conciliadoComId && (
                                  <select
                                    aria-label={`Lançamento para ${transaction.descricao}`}
                                    value={manualMatches[transaction._id] || ""}
                                    onChange={(event) =>
                                      setManualMatches((current) => ({
                                        ...current,
                                        [transaction._id]: event.target.value,
                                      }))
                                    }
                                    className="h-8 max-w-[180px] rounded-md border border-[#dfe8e2] bg-white px-2 text-xs text-[#55796a]"
                                  >
                                    <option value="">
                                      Vincular manualmente
                                    </option>
                                    {internalTransactions
                                      .filter(
                                        (candidate) =>
                                          !candidate.conciliadoComId,
                                      )
                                      .map((candidate) => (
                                        <option
                                          key={candidate._id}
                                          value={candidate._id}
                                        >
                                          {candidate.descricao} ·{" "}
                                          {currency.format(candidate.valor)}
                                        </option>
                                      ))}
                                  </select>
                                )}
                                {imported && manualMatches[transaction._id] && (
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      const internal =
                                        internalTransactions.find(
                                          (candidate) =>
                                            candidate._id ===
                                            manualMatches[transaction._id],
                                        );
                                      if (internal)
                                        void linkSuggestion({
                                          imported: transaction,
                                          internal,
                                          score: 0,
                                          reasons: ["vínculo manual"],
                                        });
                                    }}
                                    className="bg-[#205b4f] hover:bg-[#174b3f]"
                                  >
                                    Vincular
                                  </Button>
                                )}
                                <Button
                                  variant={done ? "outline" : "default"}
                                  size="sm"
                                  onClick={() =>
                                    void toggleReconciliation(transaction)
                                  }
                                  className={
                                    done
                                      ? "border-[#b9dcc7] text-[#35785b]"
                                      : "bg-[#205b4f] hover:bg-[#174b3f]"
                                  }
                                >
                                  {done ? (
                                    <CheckCircle2 className="size-4" />
                                  ) : (
                                    <CircleAlert className="size-4" />
                                  )}
                                  {done ? "Desfazer" : "Conciliar"}
                                </Button>
                                {transactionStatus !== "Conciliado" && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      void markDivergent(transaction)
                                    }
                                    className="text-[#a85343] hover:bg-[#fdf4f1]"
                                  >
                                    Divergente
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
          </CardContent>
        </Card>
        <p className="mt-4 text-xs text-[#87958d]">
          As conciliações e vínculos são persistidos no banco. Sugestões
          automáticas dependem da qualidade do valor, data e descrição
          importados.
        </p>
      </main>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: number;
  detail: string;
  tone?: "default" | "success" | "warning";
}) {
  const valueClass = {
    default: "text-[#557895]",
    success: "text-[#35785b]",
    warning: "text-[#b6812c]",
  }[tone];
  return (
    <Card className="rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
      <CardContent className="p-5">
        <p className="text-[13px] font-medium text-[#718078]">{label}</p>
        <p className={`mt-3 text-[26px] font-semibold ${valueClass}`}>
          {value}
        </p>
        <p className="mt-1 text-[11px] text-[#858b88]">{detail}</p>
      </CardContent>
    </Card>
  );
}

function MoneySummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "default" | "success" | "warning" | "danger";
}) {
  const valueClass = {
    default: "text-[#557895]",
    success: "text-[#35785b]",
    warning: "text-[#b6812c]",
    danger: "text-[#a85343]",
  }[tone];
  return (
    <Card className="rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
      <CardContent className="p-5">
        <p className="text-[13px] font-medium text-[#718078]">{label}</p>
        <p className={`mt-3 text-lg font-semibold ${valueClass}`}>
          {currency.format(value)}
        </p>
        <p className="mt-1 text-[11px] text-[#858b88]">
          Considerando os filtros ativos
        </p>
      </CardContent>
    </Card>
  );
}
