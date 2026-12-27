"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  Save,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { parseMoneyInput } from "@/lib/money";
import { dateToCivilDate, isValidCivilDate } from "@/lib/financial-date";
import { apiFetch } from "@/lib/api";
import CatalogSelect from "@/components/catalog-select";

type Transaction = {
  tipo?: string | null;
  status?: string | null;
  descricao: string;
  valor: number;
  fornecedor?: string | null;
  centroCusto?: string | null;
  planoContas?: string | null;
  formaPagamento?: string | null;
  observacoes?: string | null;
  dataVencimento?: string | null;
  dataPagamento?: string | null;
  bankAccountId?: string | null;
  bankAccountDestinoId?: string | null;
};

type BankAccount = { _id: string; banco: string; nome: string; numero: string };

const inputClass =
  "h-10 rounded-md border-[#dfe8e2] bg-white text-[#354a3e] focus-visible:ring-[#95c3ab]/40";
const textFields = [
  ["descricao", "Descrição", "Descrição do lançamento"],
  ["valor", "Valor (R$)", "0,00"],
  ["fornecedor", "Fornecedor", "Nome do fornecedor"],
  ["centroCusto", "Centro de custo", "Centro de custo"],
  ["planoContas", "Plano de contas", "Conta contábil"],
  ["formaPagamento", "Forma de pagamento", "Forma de pagamento"],
] as const;

function Editor({
  transactionId,
  initial,
}: {
  transactionId?: string;
  initial?: Transaction;
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState<string | null>(initial?.tipo ?? null);
  const [status, setStatus] = useState<string | null>(initial?.status ?? null);
  const [bankAccountId, setBankAccountId] = useState(
    String(initial?.bankAccountId ?? ""),
  );
  const [bankAccountDestinoId, setBankAccountDestinoId] = useState(
    String(initial?.bankAccountDestinoId ?? ""),
  );
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const selectedAccount = accounts.find(
    (account) => account._id === bankAccountId,
  );
  const [state, setState] = useState<"idle" | "loading" | "error" | "success">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState("");
  const submitting = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const request = useRef<AbortController | null>(null);
  const dateValue = (value: string | null | undefined) => {
    if (!value) return "";
    try {
      return dateToCivilDate(value);
    } catch {
      return "";
    }
  };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      request.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    apiFetch("/api/bank-accounts", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((result) => {
        if (result.success && Array.isArray(result.data))
          setAccounts(result.data);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const descricao = String(data.get("descricao") ?? "").trim();
    let valor = Number.NaN;
    try {
      valor = parseMoneyInput(
        (form.elements.namedItem("valor") as HTMLInputElement).value,
      );
    } catch {
      valor = Number.NaN;
    }
    if (!descricao || !Number.isFinite(valor)) {
      setErrorMessage("Informe uma descrição e um valor válidos.");
      setState("error");
      return;
    }
    const optionalValue = (name: string) =>
      String(data.get(name) ?? "").trim() || null;
    const dataVencimento = optionalValue("dataVencimento");
    const dataPagamento = optionalValue("dataPagamento");
    if (
      (dataVencimento && !isValidCivilDate(dataVencimento)) ||
      (dataPagamento && !isValidCivilDate(dataPagamento))
    ) {
      setErrorMessage("Informe datas financeiras válidas.");
      setState("error");
      return;
    }
    if (status === "Pago" && !dataPagamento) {
      setErrorMessage(
        "Informe a data de pagamento ou recebimento para lançamentos pagos.",
      );
      setState("error");
      return;
    }
    submitting.current = true;
    setState("loading");
    setErrorMessage("");
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await apiFetch(
        transactionId
          ? `/api/transactions/${encodeURIComponent(transactionId)}`
          : "/api/transactions",
        {
          method: transactionId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            tipo,
            status,
            descricao,
            valor,
            fornecedor: optionalValue("fornecedor"),
            centroCusto: optionalValue("centroCusto"),
            planoContas: optionalValue("planoContas"),
            formaPagamento: optionalValue("formaPagamento"),
            dataVencimento,
            dataPagamento,
            observacoes: optionalValue("observacoes"),
            bankAccountId: bankAccountId || null,
            bankAccountDestinoId: bankAccountDestinoId || null,
          }),
        },
      );
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || !result.success) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Não foi possível salvar o lançamento.",
        );
      }
      setState("success");
      timer.current = setTimeout(() => router.push("/lancamentos"), 1200);
    } catch (error) {
      if (controller.signal.aborted) return;
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar o lançamento.",
      );
      setState("error");
      submitting.current = false;
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <fieldset
        disabled={state === "loading" || state === "success"}
        className="grid min-w-0 gap-5 sm:grid-cols-2"
      >
        {[
          {
            id: "tipo",
            label: "Tipo",
            value: tipo,
            change: setTipo,
            options: [
              ["Receita", "Receita"],
              ["Despesa", "Despesa"],
            ],
          },
          {
            id: "status",
            label: "Status",
            value: status,
            change: setStatus,
            options: [
              ["Pago", "Pago"],
              ["Aberto", "Aberto"],
              ["Vencido", "Vencido"],
            ],
          },
        ].map((field) => (
          <div key={field.id} className="space-y-2">
            <label
              htmlFor={field.id}
              className="text-[13px] font-medium text-[#52675b]"
            >
              {field.label}
            </label>
            <Select
              value={field.value}
              onValueChange={(value) =>
                field.change(value === "__empty" ? null : value)
              }
              disabled={state === "loading" || state === "success"}
            >
              <SelectTrigger id={field.id} className={`${inputClass} w-full`}>
                <SelectValue
                  placeholder={`Selecione ${field.id === "tipo" ? "o tipo" : "o status"}`}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__empty">Não informado</SelectItem>
                {field.options.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
        <div className="space-y-2 sm:col-span-2">
          <label
            htmlFor="bankAccountId"
            className="text-[13px] font-medium text-[#52675b]"
          >
            Conta bancária
          </label>
          <Select
            value={bankAccountId || "__empty"}
            onValueChange={(value) =>
              setBankAccountId(value === "__empty" ? "" : (value ?? ""))
            }
          >
            <SelectTrigger
              id="bankAccountId"
              className={`${inputClass} w-full`}
            >
              <span className="flex-1 truncate text-left">
                {selectedAccount
                  ? `${selectedAccount.banco} · ${selectedAccount.nome} · ${selectedAccount.numero}`
                  : "Selecione a conta bancária"}
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__empty">Não informado</SelectItem>
              {accounts.map((account) => (
                <SelectItem key={account._id} value={account._id}>
                  {account.banco} · {account.nome} · {account.numero}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {accounts.length === 0 && (
            <p className="text-xs text-[#87958d]">
              Cadastre uma conta em Contas bancárias para vinculá-la ao
              lançamento.
            </p>
          )}
        </div>
        {false && tipo === "Transferencia" && (
          <div className="space-y-2 sm:col-span-2">
            <label
              htmlFor="bankAccountDestinoId"
              className="text-[13px] font-medium text-[#52675b]"
            >
              Conta de destino
            </label>
            <Select
              value={bankAccountDestinoId || "__empty"}
              onValueChange={(value) =>
                setBankAccountDestinoId(
                  value === "__empty" ? "" : (value ?? ""),
                )
              }
            >
              <SelectTrigger
                id="bankAccountDestinoId"
                className={`${inputClass} w-full`}
              >
                <SelectValue placeholder="Selecione a conta de destino" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__empty">
                  Selecione a conta de destino
                </SelectItem>
                {accounts
                  .filter((account) => account._id !== bankAccountId)
                  .map((account) => (
                    <SelectItem key={account._id} value={account._id}>
                      {account.banco} · {account.nome} · {account.numero}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-[#87958d]">
              A transferência será registrada entre duas contas próprias e não
              entrará como receita ou despesa.
            </p>
          </div>
        )}
        {textFields.map(([name, label, placeholder]) => name === "centroCusto" || name === "planoContas" ? (
          <CatalogSelect
            key={name}
            name={name}
            label={label}
            endpoint={name === "centroCusto" ? "/api/cost-centers" : "/api/chart-accounts"}
            initialValue={String(initial?.[name] ?? "")}
          />
        ) : (
          <div
            key={name}
            className={`space-y-2 ${name === "descricao" || name === "formaPagamento" ? "sm:col-span-2" : ""}`}
          >
            <label
              htmlFor={name}
              className="text-[13px] font-medium text-[#52675b]"
            >
              {label}
              {(name === "descricao" || name === "valor") && (
                <span className="ml-1 text-[#a85343]" aria-hidden="true">
                  *
                </span>
              )}
            </label>
            <Input
              id={name}
              name={name}
              defaultValue={initial?.[name] ?? ""}
              required={name === "descricao" || name === "valor"}
              type={name === "valor" ? "number" : "text"}
              step={name === "valor" ? "0.01" : undefined}
              maxLength={name === "descricao" ? 500 : undefined}
              className={inputClass}
              placeholder={placeholder}
            />
          </div>
        ))}
        {[
          ["dataVencimento", "Data de vencimento"],
          [
            "dataPagamento",
            tipo === "Receita" ? "Data de recebimento" : "Data de pagamento",
          ],
        ].map(([name, label]) => (
          <div key={name} className="space-y-2">
            <label
              htmlFor={name}
              className="text-[13px] font-medium text-[#52675b]"
            >
              {label}
            </label>
            <Input
              id={name}
              name={name}
              type="date"
              defaultValue={dateValue(
                initial?.[name as "dataVencimento" | "dataPagamento"],
              )}
              className={inputClass}
            />
          </div>
        ))}
        <div className="space-y-2 sm:col-span-2">
          <label
            htmlFor="observacoes"
            className="text-[13px] font-medium text-[#52675b]"
          >
            Observações
          </label>
          <Textarea
            id="observacoes"
            name="observacoes"
            defaultValue={initial?.observacoes ?? ""}
            rows={4}
            className="min-h-24 rounded-md border-[#dfe8e2] bg-white text-[#354a3e] focus-visible:ring-[#95c3ab]/40"
            placeholder="Observações sobre o lançamento"
          />
        </div>
      </fieldset>
      {state === "error" && (
        <p role="alert" className="text-sm text-[#a85343]">
          {errorMessage}
        </p>
      )}
      {state === "success" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-[#25815e]"
        >
          <CheckCircle2 className="size-4" />
          Lançamento {transactionId ? "atualizado" : "salvo"} com sucesso.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#edf1ee] pt-5">
        <Link
          href="/lancamentos"
          className="px-3 py-2 text-sm font-medium text-[#718078] hover:text-[#354a3e]"
        >
          Cancelar
        </Link>
        <Button
          type="submit"
          disabled={state === "loading" || state === "success"}
          className="h-10 rounded-md bg-[#205b4f] px-4 text-white hover:bg-[#174b3f]"
        >
          {state === "loading" ? (
            <>
              <LoaderCircle className="animate-spin" /> Salvando...
            </>
          ) : (
            <>
              <Save /> Salvar lançamento
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export default function TransactionForm({
  transactionId,
}: {
  transactionId?: string;
}) {
  const [load, setLoad] = useState<
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "success"; data: Transaction }
  >({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!transactionId) return;
    const controller = new AbortController();
    async function loadTransaction() {
      try {
        const response = await apiFetch(
          `/api/transactions/${encodeURIComponent(transactionId!)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const result = await response.json();
        if (!response.ok || !result.success || !result.data)
          throw new Error(
            typeof result.error === "string"
              ? result.error
              : "Não foi possível carregar o lançamento.",
          );
        if (!controller.signal.aborted)
          setLoad({ status: "success", data: result.data });
      } catch (error) {
        if (!controller.signal.aborted)
          setLoad({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Não foi possível carregar o lançamento.",
          });
      }
    }
    void loadTransaction();
    return () => controller.abort();
  }, [transactionId, attempt]);

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <header className="border-b border-[#e9eeeb] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-9">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3"
            aria-label="INSTALL Central Financeira - dashboard"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#205b4f] text-white">
              <BarChart3 className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-[#203c35]">
                INSTALL
              </span>
              <span className="block text-[11px] text-[#87938e]">
                Central Financeira
              </span>
            </span>
          </Link>
          <Link
            href="/lancamentos"
            className="flex items-center gap-2 text-xs font-medium text-[#55796a] hover:text-[#205b4f]"
          >
            <ArrowLeft className="size-4" /> Lançamentos
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1000px] px-4 py-8 sm:px-7 lg:py-10">
        <div className="mb-7">
          <p className="mb-2 text-[11px] font-semibold text-[#398162]">
            FINANCEIRO / LANÇAMENTOS
          </p>
          <h1 className="text-[26px] leading-tight font-semibold text-[#263b33]">
            {transactionId ? "Editar lançamento" : "Novo lançamento"}
          </h1>
          <p className="mt-2 text-[13px] text-[#718078]">
            {transactionId
              ? "Atualize os dados da movimentação financeira."
              : "Registre uma movimentação financeira."}
          </p>
        </div>
        <Card className="gap-0 rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
          <div className="border-b border-[#edf1ee] px-5 py-5 sm:px-6">
            <h2 className="text-[15px] font-semibold">Dados do lançamento</h2>
            <p className="mt-1 text-xs text-[#87958d]">
              Campos com * são obrigatórios
            </p>
          </div>
          <CardContent className="p-5 sm:p-6">
            {transactionId && load.status === "loading" ? (
              <div
                role="status"
                className="flex min-h-48 items-center justify-center gap-2 text-sm text-[#718078]"
              >
                <LoaderCircle className="size-4 animate-spin" /> Carregando
                lançamento...
              </div>
            ) : transactionId && load.status === "error" ? (
              <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
                <p role="alert" className="text-sm text-[#a85343]">
                  {load.message}
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setLoad({ status: "loading" });
                    setAttempt((value) => value + 1);
                  }}
                >
                  <RefreshCw /> Tentar novamente
                </Button>
              </div>
            ) : (
              <Editor
                key={transactionId ?? "new"}
                transactionId={transactionId}
                initial={load.status === "success" ? load.data : undefined}
              />
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
