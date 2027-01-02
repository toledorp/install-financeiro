export const supplierDocumentTypes = ["CPF", "CNPJ"] as const;
export type SupplierDocumentType = (typeof supplierDocumentTypes)[number];

export type SupplierPayload = {
  nomeRazaoSocial: string;
  tipoDocumento: SupplierDocumentType;
  documento: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  banco?: string;
  agencia?: string;
  contaCorrente?: string;
  chavePix?: string;
};

export function onlyDigits(value: unknown) {
  return typeof value === "string" ? value.replace(/\D/g, "") : "";
}

function text(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function normalizeSupplierPayload(body: unknown):
  | { ok: true; data: SupplierPayload }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body))
    return { ok: false, error: "Dados do fornecedor inválidos." };

  const input = body as Record<string, unknown>;
  const tipoDocumento = input.tipoDocumento;
  if (tipoDocumento !== "CPF" && tipoDocumento !== "CNPJ")
    return { ok: false, error: "Selecione CPF ou CNPJ." };

  const documento = onlyDigits(input.documento);
  const expectedLength = tipoDocumento === "CPF" ? 11 : 14;
  if (documento.length !== expectedLength)
    return {
      ok: false,
      error: `Informe um ${tipoDocumento} com ${expectedLength} dígitos.`,
    };

  const data: SupplierPayload = {
    nomeRazaoSocial: text(input.nomeRazaoSocial, 180),
    tipoDocumento,
    documento,
    rua: text(input.rua, 180),
    numero: text(input.numero, 30),
    bairro: text(input.bairro, 120),
    cidade: text(input.cidade, 120),
    estado: text(input.estado, 2).toUpperCase(),
    banco: text(input.banco, 120) || undefined,
    agencia: text(input.agencia, 30) || undefined,
    contaCorrente: text(input.contaCorrente, 40) || undefined,
    chavePix: text(input.chavePix, 180) || undefined,
  };

  if (!data.nomeRazaoSocial)
    return { ok: false, error: "Informe o nome ou razão social." };
  if (!data.rua || !data.numero || !data.bairro || !data.cidade)
    return { ok: false, error: "Preencha os dados de endereço obrigatórios." };
  if (!/^[A-Z]{2}$/.test(data.estado))
    return { ok: false, error: "Informe o estado com duas letras." };

  return { ok: true, data };
}
