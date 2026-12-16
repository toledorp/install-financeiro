import { createHash } from "node:crypto";

import { toCents } from "./money.ts";

export type ImportClassification = {
  requiresReview: boolean;
  reason?: string;
};

const reviewTerms = [
  "resgate",
  "resgat",
  "transfer",
  "ted",
  "doc",
  "pix entre",
  "emprest",
  "estorno",
  "reembolso",
  "aplicação",
  "aplicacao",
  "investimento",
];

export function classifyImportForReview(input: {
  descricao: string;
  observacoes?: string;
  tipo: string;
  origem?: string;
}): ImportClassification {
  if (input.origem === "OFX") {
    return {
      requiresReview: true,
      reason:
        "OFX informa a direção bancária, mas não confirma a classificação operacional.",
    };
  }
  if (input.tipo !== "Receita" && input.tipo !== "Despesa") {
    return {
      requiresReview: true,
      reason:
        "Transferências, empréstimos e investimentos exigem revisão antes dos indicadores operacionais.",
    };
  }
  const searchable =
    `${input.descricao} ${input.observacoes ?? ""}`.toLocaleLowerCase("pt-BR");
  const term = reviewTerms.find((candidate) => searchable.includes(candidate));
  if (!term) return { requiresReview: false };
  return {
    requiresReview: true,
    reason: `Descrição contém indício de ${term}; confirme a classificação financeira antes de usar os indicadores operacionais.`,
  };
}

function canonical(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("pt-BR");
}

export function buildImportFingerprint(input: {
  bankAccountId: string;
  origem: "CSV" | "OFX";
  referencia?: string;
  tipo: string;
  descricao: string;
  valor: number;
  status: string;
  dataMovimento?: string;
  dataVencimento?: string;
  dataPagamento?: string;
}) {
  const identity = input.referencia
    ? [input.bankAccountId, input.origem, "ref", canonical(input.referencia)]
    : [
        input.bankAccountId,
        input.origem,
        "content",
        canonical(input.tipo),
        canonical(input.descricao),
        String(toCents(input.valor)),
        canonical(input.status),
        canonical(input.dataMovimento),
        canonical(input.dataVencimento),
        canonical(input.dataPagamento),
      ];
  return createHash("sha256").update(identity.join("\u001f")).digest("hex");
}
