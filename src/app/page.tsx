"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  FileBarChart2,
  FolderKanban,
  LayoutDashboard,
  ListFilter,
  Menu,
  ReceiptText,
  RefreshCw,
  Settings2,
  Upload,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Lançamentos", icon: ReceiptText },
  { label: "Listagem Financeira", icon: ListFilter },
  { label: "Importação CSV", icon: Upload },
  { label: "Conciliação", icon: CheckCircle2 },
  { label: "Relatórios", icon: FileBarChart2 },
  { label: "Centros de Custo", icon: FolderKanban },
  { label: "Plano de Contas", icon: BookOpen },
];

interface DashboardData {
  receitas: number;
  despesas: number;
  saldo: number;
  aberto: number;
  totalLancamentos: number;
}

type DashboardState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: DashboardData };

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const numberFormatter = new Intl.NumberFormat("pt-BR");

const metrics: {
  label: string;
  key: keyof DashboardData;
  detail: string;
  icon: LucideIcon;
  iconClass: string;
}[] = [
  {
    label: "Receitas",
    key: "receitas",
    detail: "Total de receitas",
    icon: ArrowDownLeft,
    iconClass: "bg-[#e6f4ee] text-[#26815f]",
  },
  {
    label: "Despesas",
    key: "despesas",
    detail: "Total de despesas",
    icon: ArrowUpRight,
    iconClass: "bg-[#fceee9] text-[#c66b4e]",
  },
  {
    label: "Resultado",
    key: "saldo",
    detail: "Receitas menos despesas",
    icon: CircleDollarSign,
    iconClass: "bg-[#e8f1f0] text-[#357f78]",
  },
  {
    label: "Em aberto",
    key: "aberto",
    detail: "Total de lançamentos em aberto",
    icon: WalletCards,
    iconClass: "bg-[#fbf2df] text-[#b6812c]",
  },
  {
    label: "Total de Lançamentos",
    key: "totalLancamentos",
    detail: "Todos os lançamentos",
    icon: ReceiptText,
    iconClass: "bg-[#eaf0f6] text-[#557895]",
  },
];
const chartData = [
  { month: "Jul", income: 52, expense: 38 },
  { month: "Ago", income: 65, expense: 44 },
  { month: "Set", income: 59, expense: 38 },
  { month: "Out", income: 76, expense: 52 },
  { month: "Nov", income: 70, expense: 46 },
  { month: "Dez", income: 85.63, expense: 50.88 },
];
const transactions = [
  {
    name: "Projeto de instalação",
    category: "Receita de serviços",
    date: "02 dez, 2026",
    value: "+ R$ 12.500,00",
    status: "Recebido",
    income: true,
  },
  {
    name: "Fornecedor de materiais",
    category: "Fornecedores",
    date: "02 dez, 2026",
    value: "− R$ 4.280,00",
    status: "Pago",
    income: false,
  },
  {
    name: "Serviços de manutenção",
    category: "Receita de serviços",
    date: "01 dez, 2026",
    value: "+ R$ 8.750,00",
    status: "Recebido",
    income: true,
  },
  {
    name: "Despesas operacionais",
    category: "Administrativo",
    date: "01 dez, 2026",
    value: "− R$ 2.150,00",
    status: "Pago",
    income: false,
  },
];

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#205b4f] text-white">
        <BarChart3 className="size-5" strokeWidth={2.5} />
      </div>
      <div>
        <div className="text-[15px] leading-5 font-bold tracking-[0.08em] text-[#203c35]">
          INSTALL
        </div>
        <div className="text-[11px] text-[#87938e]">Central Financeira</div>
      </div>
    </div>
  );
}

function SidebarContent() {
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-white py-6">
      <Brand />
      <div className="mt-11 px-5 text-[10px] font-semibold tracking-[0.12em] text-[#a2aaa6]">
        MENU PRINCIPAL
      </div>
      <nav
        aria-label="Menu principal"
        className="mt-3 flex flex-col gap-1 px-3"
      >
        {navigation.map(({ label, icon: Icon, active }) =>
          label === "Lançamentos" ? (
            <Link
              key={label}
              href="/lancamentos"
              className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f]"
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
            </Link>
          ) : (
            <button
              key={label}
              type="button"
              disabled={!active}
              aria-current={active ? "page" : undefined}
              title={active ? label : `${label} - em breve`}
              className={`flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium ${active ? "bg-[#e8f3ee] text-[#21694f]" : "text-[#697872] disabled:cursor-not-allowed"}`}
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
              {active && (
                <span className="ml-auto h-4 w-[3px] rounded-full bg-[#2b8a65]" />
              )}
            </button>
          ),
        )}
      </nav>
      <div className="mt-8 px-5 text-[10px] font-semibold tracking-[0.12em] text-[#a2aaa6]">
        GERAL
      </div>
      <div className="mt-3 px-3">
        <button
          type="button"
          disabled
          title="Configurações - em breve"
          className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] disabled:cursor-not-allowed"
        >
          <Settings2 className="size-[17px]" strokeWidth={1.7} /> Configurações
        </button>
      </div>
      <div className="mt-auto px-5 pt-10">
        <div className="flex items-center gap-3 border-t border-[#edf0ee] pt-5">
          <div className="flex size-9 items-center justify-center rounded-md bg-[#e8f1ed] text-xs font-bold text-[#31735b]">
            IN
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#35463f]">
              INSTALL
            </p>
            <p className="text-[11px] text-[#9aa39e]">Área financeira</p>
          </div>
          <ChevronDown className="size-4 text-[#a2aaa6]" />
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  metric,
  state,
}: {
  metric: (typeof metrics)[number];
  state: DashboardState;
}) {
  const Icon = metric.icon;
  return (
    <Card className="rounded-lg border border-[#e7ece9] py-0 shadow-[0_2px_8px_rgba(27,54,43,0.025)] ring-0">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-[#718078]">
            {metric.label}
          </span>
          <span
            className={`flex size-9 items-center justify-center rounded-md ${metric.iconClass}`}
          >
            <Icon className="size-[18px]" strokeWidth={1.8} />
          </span>
        </div>
        <div className="mt-4 break-words text-[22px] font-semibold tracking-normal text-[#263b33]">
          {state.status === "success"
            ? metric.key === "totalLancamentos"
              ? numberFormatter.format(state.data[metric.key])
              : currency.format(state.data[metric.key])
            : "—"}
        </div>
        <p className="mt-2 text-[11px] text-[#858b88]">{metric.detail}</p>
      </CardContent>
    </Card>
  );
}

export default function Home() {
  const [state, setState] = useState<DashboardState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const response = await fetch("/api/dashboard", {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success || !result.data) {
          throw new Error(
            typeof result.error === "string"
              ? result.error
              : "Não foi possível carregar os indicadores.",
          );
        }
        setState({ status: "success", data: result.data });
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Não foi possível carregar os indicadores.",
          });
        }
      }
    }

    void loadDashboard();
    return () => controller.abort();
  }, [attempt]);

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] border-r border-[#e9eeeb] lg:block">
        <SidebarContent />
      </aside>
      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#e9eeeb] bg-white px-4 sm:px-7 lg:px-9">
          <div className="flex items-center gap-3">
            <Sheet>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden"
                    aria-label="Abrir menu"
                  />
                }
              >
                <Menu />
              </SheetTrigger>
              <SheetContent side="left" className="w-[260px] gap-0 p-0">
                <SheetTitle className="sr-only">Menu principal</SheetTitle>
                <SidebarContent />
              </SheetContent>
            </Sheet>
            <div className="text-sm font-semibold text-[#30443a]">
              Dashboard{" "}
              <span className="mx-2 font-normal text-[#c3cbc6]">/</span>{" "}
              <span className="font-normal text-[#96a29b]">Visão geral</span>
            </div>
          </div>
          <div className="flex items-center gap-3 sm:gap-5">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notificações indisponíveis"
              title="Notificações em breve"
              disabled
              className="text-[#708078]"
            >
              <Bell className="size-[19px]" />
            </Button>
            <div className="h-7 w-px bg-[#edf0ee]" />
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-full bg-[#dcece4] text-xs font-semibold text-[#36765d]">
                AD
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold text-[#33463c]">
                  Administrador
                </p>
                <p className="mt-0.5 text-[11px] text-[#98a49d]">
                  Conta principal
                </p>
              </div>
              <ChevronDown className="hidden size-4 text-[#a4aea8] sm:block" />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 py-7 sm:px-7 lg:px-9 lg:py-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-[#398162]">
                <span className="size-1.5 rounded-full bg-[#48a678]" /> VISÃO
                GERAL
              </div>
              <h1 className="text-[26px] leading-tight font-semibold text-[#263b33]">
                Dashboard financeiro
              </h1>
              <p className="mt-2 text-[13px] text-[#8a9790]">
                Acompanhe os principais indicadores do seu negócio.
              </p>
            </div>
            <div className="flex h-9 items-center gap-2 rounded-md border border-[#e3eae6] bg-white px-3 text-xs font-medium text-[#66786e]">
              <CalendarDays className="size-4 text-[#779086]" /> Todos os
              períodos
            </div>
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-b border-[#e5ebe7] pb-3">
            <h2 className="text-sm font-semibold">
              Resumo financeiro{" "}
              <span className="ml-2 text-xs font-normal text-[#9aa69f]">
                / Todos os períodos
              </span>
            </h2>
            {state.status === "success" && (
              <Badge
                variant="outline"
                className="rounded-md border-[#e5ebe7] bg-white text-[10px] font-medium text-[#8b9991]"
              >
                {state.data.totalLancamentos}{" "}
                {state.data.totalLancamentos === 1
                  ? "lançamento"
                  : "lançamentos"}
              </Badge>
            )}
          </div>
          {state.status === "loading" && (
            <p role="status" className="mt-4 text-sm text-[#718078]">
              Carregando indicadores...
            </p>
          )}
          {state.status === "error" && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center gap-3 text-sm text-[#a85343]"
            >
              <span>{state.message}</span>
              <Button
                variant="outline"
                className="border-[#dfe8e2] text-[#35785b]"
                onClick={() => {
                  setState({ status: "loading" });
                  setAttempt((value) => value + 1);
                }}
              >
                <RefreshCw /> Tentar novamente
              </Button>
            </div>
          )}
          <section
            aria-label="Indicadores financeiros"
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5"
          >
            {metrics.map((metric) => (
              <MetricCard key={metric.label} metric={metric} state={state} />
            ))}
          </section>
          <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
            <section className="min-w-0 rounded-lg border border-[#e7ece9] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold">
                    Fluxo financeiro
                  </h2>
                  <p className="mt-1 text-xs text-[#99a59e]">
                    Receitas e despesas ao longo do tempo · Dados demonstrativos
                  </p>
                </div>
                <span className="rounded-md border border-[#e8edea] px-2.5 py-1.5 text-[11px] text-[#77867d]">
                  Últimos 6 meses
                </span>
              </div>
              <div className="mt-7 flex items-center gap-5 text-[11px] text-[#829087]">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#448e70]" /> Receitas
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#c4d9ce]" /> Despesas
                </span>
              </div>
              <div
                className="mt-5 flex h-[210px] gap-3"
                role="img"
                aria-label="Gráfico demonstrativo de receitas e despesas entre julho e dezembro de 2026"
              >
                <div className="flex h-[180px] flex-col justify-between text-[10px] text-[#a2ada7]">
                  <span>150k</span>
                  <span>100k</span>
                  <span>50k</span>
                  <span>0</span>
                </div>
                <div className="relative flex-1">
                  <div className="absolute inset-x-0 top-0 flex h-[180px] flex-col justify-between">
                    <span className="border-t border-dashed border-[#edf1ee]" />
                    <span className="border-t border-dashed border-[#edf1ee]" />
                    <span className="border-t border-dashed border-[#edf1ee]" />
                    <span className="border-t border-[#edf1ee]" />
                  </div>
                  <div className="relative grid h-full grid-cols-6 gap-2">
                    {chartData.map((item) => (
                      <div
                        key={item.month}
                        className="flex min-w-0 flex-col items-center"
                      >
                        <div className="flex h-[180px] w-full items-end justify-center gap-1 sm:gap-2">
                          <div
                            className="w-full max-w-[23px] rounded-t-sm bg-[#448e70]"
                            style={{ height: `${item.income}%` }}
                          />
                          <div
                            className="w-full max-w-[23px] rounded-t-sm bg-[#c4d9ce]"
                            style={{ height: `${item.expense}%` }}
                          />
                        </div>
                        <span className="mt-3 text-[10px] text-[#9ba8a0]">
                          {item.month}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
            <section className="rounded-lg border border-[#e7ece9] bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold">
                    Despesas por categoria
                  </h2>
                  <p className="mt-1 text-xs text-[#99a59e]">
                    Distribuição demonstrativa
                  </p>
                </div>
                <span className="rounded-md bg-[#f4f7f5] p-2 text-[#91a198]">
                  <BarChart3 className="size-4" />
                </span>
              </div>
              <div className="flex flex-col items-center pt-6">
                <div
                  className="flex size-[150px] items-center justify-center rounded-full"
                  style={{
                    background:
                      "conic-gradient(#4b9073 0% 40%, #96bbaa 40% 68%, #e5bf74 68% 87%, #e5ebe7 87% 100%)",
                  }}
                  role="img"
                  aria-label="Despesas demonstrativas: fornecedores 40%, pessoal 28%, operacional 19%, outros 13%"
                >
                  <div className="flex size-[112px] flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-[10px] text-[#9aa69f]">
                      Total de despesas
                    </span>
                    <span className="mt-1 text-[17px] font-semibold">
                      R$ 76.320
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-3 text-[11px] text-[#718078]">
                {[
                  { name: "Fornecedores", value: "40%", color: "bg-[#4b9073]" },
                  { name: "Pessoal", value: "28%", color: "bg-[#96bbaa]" },
                  { name: "Operacional", value: "19%", color: "bg-[#e5bf74]" },
                  { name: "Outros", value: "13%", color: "bg-[#dce5df]" },
                ].map((item) => (
                  <div key={item.name} className="flex items-center gap-2">
                    <span
                      className={`size-2 shrink-0 rounded-full ${item.color}`}
                    />
                    <span className="min-w-0 flex-1">{item.name}</span>
                    <span className="font-semibold text-[#52645a]">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <section className="mt-5 overflow-hidden rounded-lg border border-[#e7ece9] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] px-5 py-5 sm:px-6">
              <div>
                <h2 className="text-[15px] font-semibold">
                  Últimas movimentações
                </h2>
                <p className="mt-1 text-xs text-[#99a59e]">
                  Movimentações demonstrativas
                </p>
              </div>
              <span className="flex items-center gap-1 text-xs font-medium text-[#43876b]">
                Atividade recente <ArrowRight className="size-3.5" />
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left">
                <thead className="bg-[#fafbfa] text-[10px] font-semibold tracking-[0.04em] text-[#a0aca5]">
                  <tr>
                    <th className="px-6 py-3">DESCRIÇÃO</th>
                    <th className="px-4 py-3">DATA</th>
                    <th className="px-4 py-3">STATUS</th>
                    <th className="px-6 py-3 text-right">VALOR</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr
                      key={transaction.name}
                      className="border-t border-[#f0f3f1]"
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex size-9 shrink-0 items-center justify-center rounded-md ${transaction.income ? "bg-[#eaf5ef] text-[#4c9975]" : "bg-[#fcf1ec] text-[#d18c6f]"}`}
                          >
                            {transaction.income ? (
                              <ArrowDownLeft className="size-4" />
                            ) : (
                              <ArrowUpRight className="size-4" />
                            )}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-[#46584d]">
                              {transaction.name}
                            </p>
                            <p className="mt-1 text-[11px] text-[#a1aca5]">
                              {transaction.category}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 text-xs text-[#8a9890]">
                        {transaction.date}
                      </td>
                      <td className="px-4">
                        <Badge className="rounded-md bg-[#edf6f0] px-2 text-[10px] font-medium text-[#599675]">
                          {transaction.status}
                        </Badge>
                      </td>
                      <td
                        className={`px-6 text-right text-xs font-semibold ${transaction.income ? "text-[#438b69]" : "text-[#53635a]"}`}
                      >
                        {transaction.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#a3aea7]">
            <span>INSTALL Central Financeira</span>
            <span className="flex items-center gap-1.5">
              <Clock3 className="size-3" /> Visão demonstrativa
            </span>
          </div>
        </main>
      </div>
    </div>
  );
}
