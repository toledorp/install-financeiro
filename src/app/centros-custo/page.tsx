import { CatalogCrudPage } from "@/components/catalog-crud-page";

export default function CentrosCustoPage() {
  return <CatalogCrudPage endpoint="/api/cost-centers" title="Centros de custo" description="Cadastre e mantenha os centros usados para acompanhar os custos da empresa." itemDescription="Centros disponíveis para novos lançamentos." placeholder="Ex.: Administrativo" />;
}
