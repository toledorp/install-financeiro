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
  dataRecebimento?: string;
  sourceRow?: number;
}) {
  const identity = [
    input.bankAccountId,
    input.origem,
    input.referencia ? "ref-context" : "content",
    canonical(input.referencia),
    canonical(input.tipo),
    canonical(input.descricao),
    String(toCents(input.valor)),
    canonical(input.status),
    canonical(input.dataMovimento),
    canonical(input.dataVencimento),
    canonical(input.dataPagamento),
    canonical(input.dataRecebimento),
    input.sourceRow === undefined ? "" : String(input.sourceRow),
  ];
  return createHash("sha256").update(identity.join("\u001f")).digest("hex");
}
