import { CatalogCrudPage } from "@/components/catalog-crud-page";

export default function PlanoContasPage() {
  return <CatalogCrudPage endpoint="/api/chart-accounts" title="Plano de contas" description="Cadastre e mantenha as contas usadas para classificar seus lançamentos." itemDescription="Contas disponíveis para novos lançamentos." placeholder="Ex.: Receita de serviços" />;
}
