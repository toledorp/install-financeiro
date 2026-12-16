import { createHash } from "node:crypto";

import { toCents } from "./money.ts";
export {
  classifyImportForReview,
  extractBankReference,
} from "./import-review.ts";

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
