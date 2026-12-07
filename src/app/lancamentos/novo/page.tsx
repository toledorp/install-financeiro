"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  LoaderCircle,
  Save,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type SubmitState = "idle" | "loading" | "success" | "error";

const inputClass =
  "h-10 rounded-md border-[#dfe8e2] bg-white text-[#354a3e] focus-visible:ring-[#95c3ab]/40";

function Field({
  id,
  label,
  required,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-[13px] font-medium text-[#52675b]">
        {label}
        {required && (
          <span className="ml-1 text-[#a85343]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
    </div>
  );
}

export default function NovoLancamentoPage() {
  const router = useRouter();
  const [tipo, setTipo] = useState("");
  const [status, setStatus] = useState("");
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestController = useRef<AbortController | null>(null);
  const submitting = useRef(false);

  useEffect(
    () => () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
      requestController.current?.abort();
    },
    [],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const descricao = String(data.get("descricao") ?? "").trim();
    const valor = (form.elements.namedItem("valor") as HTMLInputElement)
      .valueAsNumber;

    if (
      !descricao ||
      !tipo ||
      !status ||
      !Number.isFinite(valor) ||
      valor <= 0
    ) {
      setErrorMessage(
        "Informe tipo, status, descrição e valor positivo válidos.",
      );
      setSubmitState("error");
      return;
    }

    const optionalValue = (name: string) =>
      String(data.get(name) ?? "").trim() || undefined;
    submitting.current = true;
    setSubmitState("loading");
    setErrorMessage("");
    const controller = new AbortController();
    requestController.current = controller;

    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          tipo: tipo || undefined,
          descricao,
          fornecedor: optionalValue("fornecedor"),
          centroCusto: optionalValue("centroCusto"),
          planoContas: optionalValue("planoContas"),
          formaPagamento: optionalValue("formaPagamento"),
          valor,
          status: status || undefined,
          dataVencimento: optionalValue("dataVencimento"),
          dataPagamento: optionalValue("dataPagamento"),
          observacoes: optionalValue("observacoes"),
        }),
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || !result.success) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Não foi possível salvar o lançamento.",
        );
      }

      setSubmitState("success");
      redirectTimer.current = setTimeout(
        () => router.push("/lancamentos"),
        1200,
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar o lançamento.",
      );
      setSubmitState("error");
      submitting.current = false;
    } finally {
      if (requestController.current === controller) {
        requestController.current = null;
      }
    }
  }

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
            Novo lançamento
          </h1>
          <p className="mt-2 text-[13px] text-[#718078]">
            Registre uma movimentação financeira.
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
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="tipo" label="Tipo" required>
                  <select
                    id="tipo"
                    value={tipo}
                    onChange={(event) => setTipo(event.target.value)}
                    required
                    className={`${inputClass} w-full border px-3 text-sm`}
                  >
                    <option value="">Selecione o tipo</option>
                    <option value="Receita">Receita</option>
                    <option value="Despesa">Despesa</option>
                    <option value="Transferencia">Transferência</option>
                    <option value="Emprestimo">Empréstimo</option>
                    <option value="Investimento">Investimento</option>
                  </select>
                </Field>
                <Field id="status" label="Status" required>
                  <select
                    id="status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                    required
                    className={`${inputClass} w-full border px-3 text-sm`}
                  >
                    <option value="">Selecione o status</option>
                    <option value="Pago">Pago</option>
                    <option value="Aberto">Aberto</option>
                    <option value="Vencido">Vencido</option>
                  </select>
                </Field>
                <div className="sm:col-span-2">
                  <Field id="descricao" label="Descrição" required>
                    <Input
                      id="descricao"
                      name="descricao"
                      required
                      maxLength={500}
                      className={inputClass}
                      placeholder="Descrição do lançamento"
                    />
                  </Field>
                </div>
                <Field id="valor" label="Valor (R$)" required>
                  <Input
                    id="valor"
                    name="valor"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    className={inputClass}
                    placeholder="0,00"
                  />
                </Field>
                <Field id="fornecedor" label="Fornecedor">
                  <Input
                    id="fornecedor"
                    name="fornecedor"
                    className={inputClass}
                    placeholder="Nome do fornecedor"
                  />
                </Field>
                <Field id="dataVencimento" label="Data de vencimento">
                  <Input
                    id="dataVencimento"
                    name="dataVencimento"
                    type="date"
                    className={inputClass}
                  />
                </Field>
                <Field id="dataPagamento" label="Data de pagamento">
                  <Input
                    id="dataPagamento"
                    name="dataPagamento"
                    type="date"
                    className={inputClass}
                  />
                </Field>
                <Field id="centroCusto" label="Centro de custo">
                  <Input
                    id="centroCusto"
                    name="centroCusto"
                    className={inputClass}
                    placeholder="Centro de custo"
                  />
                </Field>
                <Field id="planoContas" label="Plano de contas">
                  <Input
                    id="planoContas"
                    name="planoContas"
                    className={inputClass}
                    placeholder="Conta contábil"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field id="formaPagamento" label="Forma de pagamento">
                    <Input
                      id="formaPagamento"
                      name="formaPagamento"
                      className={inputClass}
                      placeholder="Forma de pagamento"
                    />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field id="observacoes" label="Observações">
                    <Textarea
                      id="observacoes"
                      name="observacoes"
                      rows={4}
                      className="min-h-24 rounded-md border-[#dfe8e2] bg-white text-[#354a3e] focus-visible:ring-[#95c3ab]/40"
                      placeholder="Observações sobre o lançamento"
                    />
                  </Field>
                </div>
              </div>
              {submitState === "error" && (
                <p role="alert" className="text-sm text-[#a85343]">
                  {errorMessage}
                </p>
              )}
              {submitState === "success" && (
                <p
                  role="status"
                  className="flex items-center gap-2 text-sm text-[#25815e]"
                >
                  <CheckCircle2 className="size-4" /> Lançamento salvo com
                  sucesso.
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
                  disabled={
                    submitState === "loading" || submitState === "success"
                  }
                  className="h-10 rounded-md bg-[#205b4f] px-4 text-white hover:bg-[#174b3f]"
                >
                  {submitState === "loading" ? (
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
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
