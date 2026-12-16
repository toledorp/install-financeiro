export type ImportClassification = {
  requiresReview: boolean;
  reason?: string;
};

export function extractBankReference(value?: string) {
  const match = value?.match(/(?:^|[;|\s])documento:\s*([^;|\s]+)/i);
  return match?.[1]?.trim() || undefined;
}

const reviewTerms = [
  "resgate",
  "resgat",
  "emprest",
  "estorno",
  "reembolso",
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
        "OFX informa direção bancária, mas não confirma classificação operacional.",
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
  const contextualTransfer =
    /\b(?:transferência|transfer|ted|pix)\b.*\b(?:conta|entre|própria)\b/i.test(
      searchable,
    );
  if (!term && !contextualTransfer) return { requiresReview: false };
  return {
    requiresReview: true,
    reason: `Descrição contém indício de ${term ?? "operação entre contas"}; confirme a classificação financeira antes de usar os indicadores operacionais.`,
  };
}
