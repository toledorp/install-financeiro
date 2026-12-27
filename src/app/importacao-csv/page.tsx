"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  FileUp,
  Upload,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { dateToCivilDate, isValidCivilDate } from "@/lib/financial-date";
import { parseMoneyInput } from "@/lib/money";
import * as XLSX from "xlsx";
import {
  classifyImportForReview,
  extractBankReference,
} from "@/lib/import-review";

type ImportRow = {
  tipo: string;
  descricao: string;
  fornecedor?: string;
  tipoDespesa?: string;
  centroCusto?: string;
  operacao?: string;
  planoContas?: string;
  formaPagamento?: string;
  valor: number;
  totalPagar?: number;
  totalReceber?: number;
  semana?: number;
  status: string;
  dataVencimento?: string;
  dataPagamento?: string;
  dataRecebimento?: string;
  observacoes?: string;
  referencia?: string;
  dataMovimento?: string;
  origem?: "CSV" | "OFX";
  sourceRow?: number;
};

type PreviewRow = ImportRow & { line: number; error?: string };
type BankAccount = { _id: string; banco: string; nome: string; numero: string };

const requiredHeaders = ["tipo", "descricao", "valor", "status"];

function splitCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (const char of text.replace(/^\uFEFF/, "")) {
    if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n" && !quoted) {
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function parseNumber(value: string) {
  try {
    return parseMoneyInput(value);
  } catch {
    return Number.NaN;
  }
}

function parseCsv(text: string): PreviewRow[] {
  const rows = splitCsv(text);
  if (rows.length < 2)
    throw new Error("O CSV precisa ter cabeçalho e pelo menos uma linha.");
  const header = rows[0].map((value) => value.replace(/^"|"$/g, ""));
  const missing = requiredHeaders.filter((name) => !header.includes(name));
  if (missing.length)
    throw new Error(`Colunas obrigatórias ausentes: ${missing.join(", ")}.`);
  return rows.slice(1).map((values, index) => {
    const data = Object.fromEntries(
      header.map((name, column) => [name, values[column] || ""]),
    );
    const item = {
      ...data,
      sourceRow: index + 2,
      valor: parseNumber(data.valor || ""),
      referencia: data.referencia || extractBankReference(data.observacoes),
      dataMovimento: data.dataMovimento || data.dataPagamento || undefined,
      origem: "CSV" as const,
    } as ImportRow;
    const error =
      !item.tipo ||
      !item.descricao ||
      !Number.isFinite(item.valor) ||
      item.valor <= 0 ||
      !item.status ||
      (item.dataVencimento && !isValidCivilDate(item.dataVencimento)) ||
      (item.dataPagamento && !isValidCivilDate(item.dataPagamento))
        ? "Preencha tipo, descrição, valor positivo e status."
        : undefined;
    return { ...item, line: index + 2, error };
  });
}

function normalizeHeader(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

function spreadsheetDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime()))
    return dateToCivilDate(value);
  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) {
      return `${String(parsed.y).padStart(4, "0")}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }
  const text = String(value ?? "").trim();
  if (!text) return "";
  const brazilian = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brazilian) return `${brazilian[3]}-${brazilian[2]}-${brazilian[1]}`;
  return isValidCivilDate(text) ? text : "";
}

function spreadsheetText(value: unknown) {
  return value instanceof Date ? spreadsheetDate(value) : String(value ?? "").trim();
}

function spreadsheetStatus(value: unknown): string {
  const status = normalizeHeader(value);
  if (status === "PAGO") return "Pago";
  if (status === "ATRASADO" || status === "VENCIDO") return "Vencido";
  if (status === "ABERTO") return "Aberto";
  return "";
}

function parseXlsx(data: ArrayBuffer): PreviewRow[] {
  const workbook = XLSX.read(data, { type: "array", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("A planilha não possui uma aba válida.");
  const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    defval: "",
    raw: true,
  });
  if (rows.length < 2) throw new Error("A planilha precisa ter cabeçalho e pelo menos uma linha.");
  const headers = rows[0].map(normalizeHeader);
  const column = (name: string) => headers.indexOf(normalizeHeader(name));
  const receiptDescriptionColumn =
    column("DESCRICAO") >= 0 ? column("DESCRICAO") : column("DESCRIÇÃO");
  const receiptDateColumn = column("DATA RECEBIMENTO");
  const receiptValueColumn = column("VALOR");
  if (receiptDescriptionColumn >= 0 && receiptDateColumn >= 0 && receiptValueColumn >= 0) {
    const receiptColumn = (name: string) => column(name);
    return rows.slice(1).flatMap((values, index) => {
      if (!values.some((value) => String(value ?? "").trim())) return [];
      const rawDate = spreadsheetText(values[receiptDateColumn]);
      const dataRecebimento = spreadsheetDate(rawDate);
      const descricao = spreadsheetText(values[receiptDescriptionColumn]);
      const centroCusto = spreadsheetText(values[receiptColumn("CENTRO CUSTO")]);
      const valor = parseNumber(spreadsheetText(values[receiptValueColumn]));
      const row: ImportRow = {
        tipo: "Receita",
        descricao: descricao || centroCusto,
        centroCusto,
        valor,
        totalReceber: valor,
        dataRecebimento: dataRecebimento || undefined,
        dataMovimento: dataRecebimento || undefined,
        observacoes:
          rawDate && !dataRecebimento
            ? `Período informado na planilha: ${rawDate}`
            : undefined,
        semana: Number(values[receiptColumn("SEMANA")]),
        status: spreadsheetStatus(values[receiptColumn("SITUACAO")]),
        origem: "CSV",
        sourceRow: index + 2,
      };
      const error =
        !row.descricao ||
        !Number.isFinite(row.valor) ||
        row.valor <= 0 ||
        !row.status
          ? "Preencha descrição, valor positivo e situação válida."
          : undefined;
      return [{ ...row, line: index + 2, error }];
    });
  }
  const required = [
    "ITEM/FORNECEDOR",
    "TIPO DESPESA",
    "CENTRO CUSTO",
    "OPERAÇÃO",
    "PLANO DE CONTAS",
    "DATA VENCIMENTO",
    "DATA DE PAGAMENTO",
    "TOTAL A PAGAR",
    "FORMA DE PAGAMENTO",
    "SEMANA",
    "SITUAÇÃO",
  ];
  const missing = required.filter((name) => column(name) < 0);
  if (missing.length)
    throw new Error(`Colunas ausentes na planilha: ${missing.join(", ")}.`);

  return rows.slice(1).flatMap((values, index) => {
    if (!values.some((value) => String(value ?? "").trim())) return [];
    const at = (name: string) => values[column(name)];
    const totalPagar = parseNumber(spreadsheetText(at("TOTAL A PAGAR")));
    const row: ImportRow = {
      tipo: "Despesa",
      descricao: spreadsheetText(at("ITEM/FORNECEDOR")),
      fornecedor: spreadsheetText(at("ITEM/FORNECEDOR")),
      tipoDespesa: spreadsheetText(at("TIPO DESPESA")),
      centroCusto: spreadsheetText(at("CENTRO CUSTO")),
      operacao: spreadsheetText(at("OPERAÇÃO")),
      planoContas: spreadsheetText(at("PLANO DE CONTAS")),
      formaPagamento: spreadsheetText(at("FORMA DE PAGAMENTO")),
      valor: totalPagar,
      totalPagar,
      dataVencimento: spreadsheetDate(at("DATA VENCIMENTO")),
      dataPagamento: spreadsheetDate(at("DATA DE PAGAMENTO")),
      semana: Number(at("SEMANA")),
      status: spreadsheetStatus(at("SITUAÇÃO")),
      origem: "CSV",
      sourceRow: index + 2,
    };
    const error =
      !row.descricao ||
      !Number.isFinite(row.valor) ||
      row.valor <= 0 ||
      !row.status ||
      !row.dataVencimento ||
      !isValidCivilDate(row.dataVencimento) ||
      (row.dataPagamento && !isValidCivilDate(row.dataPagamento))
        ? "Preencha item, valor positivo, data de vencimento e situação válida."
        : undefined;
    return [{ ...row, line: index + 2, error }];
  });
}

function readOfxTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([^<\\r\\n]*)`, "i"));
  return match?.[1]?.trim() || "";
}

function ofxDate(value: string) {
  const match = value.match(/^(\d{4})(\d{2})(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
}

function parseOfx(text: string): PreviewRow[] {
  const blocks = text
    .split(/<STMTTRN\b/i)
    .slice(1)
    .map((block) => block.split(/<STMTTRN\b|<\/BANKTRANLIST>/i)[0]);
  if (!/<OFX[\s>]/i.test(text) || !blocks.length) {
    throw new Error("O arquivo OFX não contém transações bancárias.");
  }

  return blocks.map((block, index) => {
    const amount = parseNumber(readOfxTag(block, "TRNAMT"));
    const date = ofxDate(readOfxTag(block, "DTPOSTED"));
    const type = readOfxTag(block, "TRNTYPE").toUpperCase();
    const description =
      readOfxTag(block, "NAME") ||
      readOfxTag(block, "MEMO") ||
      readOfxTag(block, "FITID");
    const item: ImportRow = {
      sourceRow: index + 1,
      tipo: type === "CREDIT" || amount >= 0 ? "Receita" : "Despesa",
      descricao: description,
      valor: Math.abs(amount),
      status: "Pago",
      dataPagamento: date,
      dataMovimento: date,
      referencia: readOfxTag(block, "FITID") || undefined,
      origem: "OFX",
      observacoes: readOfxTag(block, "FITID")
        ? `OFX: ${readOfxTag(block, "FITID")}`
        : undefined,
    };
    const error =
      !item.descricao ||
      !Number.isFinite(item.valor) ||
      item.valor <= 0 ||
      !date
        ? "Transação OFX sem descrição, valor ou data válida."
        : undefined;
    return { ...item, line: index + 1, error };
  });
}

function parseImportFile(data: string | ArrayBuffer, fileName: string) {
  if (fileName.toLowerCase().endsWith(".xlsx")) {
    if (typeof data === "string") throw new Error("Formato de planilha inválido.");
    return parseXlsx(data);
  }
  const text = String(data);
  return fileName.toLowerCase().endsWith(".ofx") || /<OFX[\s>]/i.test(text)
    ? parseOfx(text)
    : parseCsv(text);
}

export default function ImportacaoCsvPage() {
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  }>();
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [bankAccountId, setBankAccountId] = useState("");
  const [confirmationOpen, setConfirmationOpen] = useState(false);

  useEffect(() => {
    apiFetch("/api/bank-accounts", { cache: "no-store" })
      .then((response) => response.json())
      .then((result) => {
        if (result.success && Array.isArray(result.data))
          setAccounts(result.data);
      })
      .catch(() => undefined);
  }, []);

  async function handleFile(file?: File) {
    if (!file) return;
    setMessage(undefined);
    try {
      setFileName(file.name);
      const data = file.name.toLowerCase().endsWith(".xlsx")
        ? await file.arrayBuffer()
        : await file.text();
      setPreview(parseImportFile(data, file.name));
    } catch (error) {
      setPreview([]);
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Não foi possível ler o CSV.",
      });
    }
  }

  async function importRows() {
    if (!bankAccountId) {
      setMessage({
        type: "error",
        text: "Selecione uma conta bancária ativa antes de confirmar a importação.",
      });
      return;
    }
    const validRows = preview
      .filter((row) => !row.error)
      .map(
        (row) =>
          Object.fromEntries(
            Object.entries(row).filter(
              ([key]) => key !== "line" && key !== "error",
            ),
          ) as ImportRow,
      );
    if (!validRows.length) return;
    setLoading(true);
    setMessage(undefined);
    try {
      const response = await apiFetch("/api/transactions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: validRows,
          bankAccountId: bankAccountId || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok && response.status !== 207)
        throw new Error(result.error || "Não foi possível importar o arquivo.");
      if (response.status === 207) {
        const duplicateText = result.duplicates?.length
          ? `Linhas duplicadas: ${result.duplicates.join(", ")}.`
          : "Nenhuma linha duplicada.";
        const failureText = result.failures?.length
          ? `Falhas: ${result.failures.map((item: { line: number; error: string }) => (item.line > 0 ? `linha ${item.line}: ${item.error}` : item.error)).join(" ")}`
          : "Nenhuma falha.";
        setMessage({
          type: "error",
          text: `Importação parcial: ${result.count ?? 0} linha(s) gravada(s). ${duplicateText} ${failureText}`,
        });
        setConfirmationOpen(false);
        setPreview([]);
        setFileName("");
        return;
      }
      setMessage({
        type: "success",
        text: `${result.count} lançamento(s) gravado(s). ${result.duplicates?.length ?? 0} repetido(s) ignorado(s).${result.failures?.length ? ` ${result.failures.length} falha(s).` : ""}`,
      });
      setConfirmationOpen(false);
      setPreview([]);
      setFileName("");
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Não foi possível importar o arquivo.",
      });
    } finally {
      setLoading(false);
    }
  }

  const invalidCount = preview.filter((row) => row.error).length;
  const selectedAccount = accounts.find(
    (account) => account._id === bankAccountId,
  );
  const entriesTotal = preview
    .filter((row) => row.tipo === "Receita" && !row.error)
    .reduce(
      (sum, row) => sum + (Number.isFinite(row.valor) ? row.valor : 0),
      0,
    );
  const exitsTotal = preview
    .filter((row) => row.tipo === "Despesa" && !row.error)
    .reduce(
      (sum, row) => sum + (Number.isFinite(row.valor) ? row.valor : 0),
      0,
    );
  const reviewCount = preview.filter(
    (row) =>
      !row.error &&
      classifyImportForReview({
        descricao: row.descricao,
        observacoes: row.observacoes,
        tipo: row.tipo,
        origem: row.origem,
      }).requiresReview,
  ).length;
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
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold text-[#398162]">
              FINANCEIRO
            </p>
            <h1 className="text-[26px] font-semibold text-[#263b33]">
              Importação de extratos
            </h1>
            <p className="mt-2 text-[13px] text-[#718078]">
              Importe extratos em OFX, CSV ou planilhas Excel no formato de lançamentos.
            </p>
          </div>
          <a
            href="data:text/csv;charset=utf-8,tipo,descricao,valor,status%0ADespesa,Exemplo,100.00,Pago"
            download="modelo-importacao.csv"
            className="inline-flex h-10 items-center gap-2 rounded-md border border-[#dfe8e2] bg-white px-4 text-sm font-medium text-[#55796a]"
          >
            <Download className="size-4" /> Baixar modelo CSV
          </a>
        </div>
        <Card className="rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
          <CardContent className="p-5 sm:p-7">
            <div className="mb-5 max-w-md">
              <label
                htmlFor="import-bank-account"
                className="mb-1.5 block text-xs font-medium text-[#52675b]"
              >
                Conta bancária do extrato
              </label>
              <select
                id="import-bank-account"
                value={bankAccountId}
                onChange={(event) => setBankAccountId(event.target.value)}
                className="h-10 w-full rounded-md border border-[#dfe8e2] bg-white px-3 text-sm text-[#354a3e]"
              >
                <option value="">
                  Selecione uma conta ativa (obrigatório)
                </option>
                {accounts.map((account) => (
                  <option key={account._id} value={account._id}>
                    {account.banco} · {account.nome} · {account.numero}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[#87958d]">
                A conta será aplicada a todos os movimentos deste arquivo.
              </p>
            </div>
            <label
              htmlFor="statement-file"
              className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#cfe0d6] bg-[#fbfdfb] px-6 py-12 text-center hover:border-[#8fbea4]"
            >
              <FileUp className="size-8 text-[#398162]" />
              <span className="mt-3 text-sm font-semibold text-[#40594c]">
                Selecione um arquivo Excel, OFX ou CSV
              </span>
              <span className="mt-1 text-xs text-[#87958d]">
                Excel (.xlsx) no formato de lançamentos · CSV com vírgula e UTF-8
              </span>
              <input
                id="statement-file"
                type="file"
                accept=".xlsx,.ofx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/x-ofx,text/csv"
                className="sr-only"
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
            </label>
            {fileName && (
              <p className="mt-3 text-xs text-[#55796a]">
                Arquivo selecionado: <strong>{fileName}</strong>
              </p>
            )}
            {message && (
              <div
                role={message.type === "error" ? "alert" : "status"}
                className={`mt-5 flex items-center gap-2 rounded-md px-4 py-3 text-sm ${message.type === "error" ? "bg-[#fbeeea] text-[#a85343]" : "bg-[#edf6f0] text-[#35785b]"}`}
              >
                {message.type === "error" ? (
                  <XCircle className="size-4" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
                {message.text}
              </div>
            )}
            {selectedAccount && (
              <p className="mt-4 rounded-md bg-[#edf6f0] px-4 py-3 text-sm text-[#35785b]">
                Conta escolhida:{" "}
                <strong>
                  {selectedAccount.banco} · {selectedAccount.nome} ·{" "}
                  {selectedAccount.numero}
                </strong>
                . Todos os lançamentos serão vinculados a ela.
              </p>
            )}
          </CardContent>
        </Card>
        {preview.length > 0 && (
          <Card className="mt-6 gap-0 rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] px-5 py-5">
              <div>
                <h2 className="text-[15px] font-semibold">Pré-visualização</h2>
                <p className="mt-1 text-xs text-[#87958d]">
                  {preview.length} linha(s) encontrada(s)
                  {invalidCount ? ` · ${invalidCount} inválida(s)` : ""}
                </p>
              </div>
              <Button
                onClick={() => {
                  if (!bankAccountId) {
                    setMessage({
                      type: "error",
                      text: "Selecione uma conta bancária ativa para continuar.",
                    });
                    return;
                  }
                  setConfirmationOpen(true);
                }}
                disabled={loading || invalidCount > 0 || !selectedAccount}
                className="bg-[#205b4f] hover:bg-[#174b3f]"
              >
                <Upload className="size-4" />{" "}
                {loading ? "Importando..." : "Revisar e confirmar"}
              </Button>
            </div>
            {confirmationOpen && selectedAccount && (
              <div className="border-b border-[#edf1ee] bg-[#fffdf5] px-5 py-4 text-sm text-[#52675b]">
                <p className="font-semibold text-[#354a3e]">
                  Confirme antes de gravar
                </p>
                <p className="mt-1">
                  Conta:{" "}
                  <strong>
                    {selectedAccount.banco} · {selectedAccount.nome} ·{" "}
                    {selectedAccount.numero}
                  </strong>
                </p>
                <p className="mt-1">
                  {preview.length} linha(s) válidas · Entradas:{" "}
                  <strong>
                    {entriesTotal.toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </strong>{" "}
                  · Saídas:{" "}
                  <strong>
                    {exitsTotal.toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </strong>
                </p>
                {reviewCount > 0 && (
                  <p className="mt-1 text-[#a85343]">
                    {reviewCount} movimento(s) contém indicação de resgate,
                    transferência, empréstimo, estorno ou investimento e
                    ficará(ão) marcado(s) para revisão.
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setConfirmationOpen(false)}
                  >
                    Voltar
                  </Button>
                  <Button
                    onClick={() => void importRows()}
                    disabled={loading}
                    className="bg-[#205b4f] hover:bg-[#174b3f]"
                  >
                    Confirmar gravação
                  </Button>
                </div>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="min-w-[900px] w-full text-left text-sm">
                <thead className="bg-[#fafbfa] text-xs text-[#87958d]">
                  <tr>
                    <th className="px-5 py-3">Linha</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Descrição</th>
                    <th className="px-4 py-3">Valor</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Conta</th>
                    <th className="px-4 py-3">Validação</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row) => (
                    <tr key={row.line} className="border-t border-[#f0f3f1]">
                      <td className="px-5 py-3 text-[#718078]">{row.line}</td>
                      <td className="px-4 py-3">{row.tipo || "—"}</td>
                      <td className="px-4 py-3">
                        {row.dataMovimento ||
                          row.dataPagamento ||
                          row.dataVencimento ||
                          "—"}
                      </td>
                      <td className="max-w-[300px] truncate px-4 py-3 font-medium">
                        {row.descricao || "—"}
                      </td>
                      <td className="px-4 py-3">
                        {Number.isFinite(row.valor)
                          ? row.valor.toLocaleString("pt-BR", {
                              style: "currency",
                              currency: "BRL",
                            })
                          : "—"}
                      </td>
                      <td className="px-4 py-3">{row.status || "—"}</td>
                      <td className="max-w-[220px] truncate px-4 py-3">
                        {selectedAccount
                          ? `${selectedAccount.banco} · ${selectedAccount.nome} · ${selectedAccount.numero}`
                          : "Selecione uma conta"}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs ${row.error ? "text-[#b76552]" : "text-[#498362]"}`}
                      >
                        {row.error || "Pronta para importar"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
        <p className="mt-5 text-xs text-[#87958d]">
          Colunas obrigatórias: <strong>tipo</strong>,{" "}
          <strong>descricao</strong>, <strong>valor</strong> e{" "}
          <strong>status</strong>. Datas devem estar no formato AAAA-MM-DD.
        </p>
      </main>
    </div>
  );
}
