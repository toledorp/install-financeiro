export type MvpFeature =
  | "importacao"
  | "conciliacao"
  | "transferencias"
  | "demonstracao";

const envByFeature: Record<MvpFeature, string> = {
  importacao: "MVP_ENABLE_IMPORT",
  conciliacao: "MVP_ENABLE_RECONCILIATION",
  transferencias: "MVP_ENABLE_TRANSFERS",
  demonstracao: "MVP_ENABLE_DEMO",
};

export function isMvpFeatureEnabled(feature: MvpFeature) {
  return process.env[envByFeature[feature]]?.toLowerCase() === "true";
}

export function featureDisabledResponse() {
  return Response.json(
    { success: false, error: "Funcionalidade indisponível nesta versão." },
    { status: 404 },
  );
}

export function disabledFeatureForPath(pathname: string): MvpFeature | null {
  if (pathname === "/importacao-csv") return "importacao";
  if (pathname === "/conciliacao") return "conciliacao";
  if (pathname === "/relatorios/bancos") return "demonstracao";
  return null;
}
