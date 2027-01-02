"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  LogOut,
  BookOpen,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  FileBarChart2,
  FolderKanban,
  LayoutDashboard,
  ListFilter,
  Menu,
  ReceiptText,
  RefreshCw,
  Settings2,
  WalletCards,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import logoImage from "../../logo.png";
import { fromCents, sumCents, subtractCents, toCents } from "@/lib/money";
import {
  dateToCivilDate,
  formatCivilDate,
  isCivilDateInRange,
} from "@/lib/financial-date";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  { label: "Relatórios", icon: FileBarChart2 },
  { label: "Centros de Custo", icon: FolderKanban },
  { label: "Plano de Contas", icon: BookOpen },
  { label: "Fornecedores", icon: Users },
  { label: "Contas Bancárias", icon: WalletCards },
];

interface DashboardData {
  receitas: number;
  despesas: number;
  saldo: number;
  aberto: number;
  receitasRecebidas: number;
  despesasPagas: number;
  contasReceber: number;
  contasPagar: number;
  recebimentosVencidos: number;
  pagamentosVencidos: number;
  resultadoRealizado: number;
  saldoPrevisto: number;
  saldoBancarioRealizado: number;
  totalLancamentos: number;
  inconsistentes: number;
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

function subtractDashboardCents(
  items: Array<{ tipo?: string; valor: number }>,
) {
  return subtractCents(
    sumCents(
      items
        .filter((item) => item.tipo === "Receita")
        .map((item) => toCents(item.valor)),
    ),
    sumCents(
      items
        .filter((item) => item.tipo === "Despesa")
        .map((item) => toCents(item.valor)),
    ),
  );
}

const metrics: {
  label: string;
  key: keyof DashboardData;
  detail: string;
  icon: LucideIcon;
  iconClass: string;
}[] = [
  {
    label: "Receitas recebidas",
    key: "receitasRecebidas",
    detail: "Lançamentos pagos",
    icon: ArrowDownLeft,
    iconClass: "bg-[#e6f4ee] text-[#26815f]",
  },
  {
    label: "Despesas pagas",
    key: "despesasPagas",
    detail: "Lançamentos pagos",
    icon: ArrowUpRight,
    iconClass: "bg-[#fceee9] text-[#c66b4e]",
  },
  {
    label: "Resultado realizado",
    key: "resultadoRealizado",
    detail: "Receitas recebidas menos despesas pagas",
    icon: CircleDollarSign,
    iconClass: "bg-[#e8f1f0] text-[#357f78]",
  },
  {
    label: "Contas a receber",
    key: "contasReceber",
    detail: "Pendências abertas ou vencidas",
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
  {
    label: "Contas a pagar",
    key: "contasPagar",
    detail: "Pendências abertas ou vencidas",
    icon: WalletCards,
    iconClass: "bg-[#fbf2df] text-[#b6812c]",
  },
  {
    label: "Saldo previsto",
    key: "saldoPrevisto",
    detail: "Receitas menos despesas previstas",
    icon: CircleDollarSign,
    iconClass: "bg-[#e8f1f0] text-[#357f78]",
  },
  {
    label: "Recebimentos vencidos",
    key: "recebimentosVencidos",
    detail: "Contas a receber em atraso",
    icon: ArrowDownLeft,
    iconClass: "bg-[#fceee9] text-[#c66b4e]",
  },
  {
    label: "Pagamentos vencidos",
    key: "pagamentosVencidos",
    detail: "Contas a pagar em atraso",
    icon: ArrowUpRight,
    iconClass: "bg-[#fceee9] text-[#c66b4e]",
  },
];
type DashboardTransaction = {
  _id: string;
  tipo?: string;
  descricao: string;
  centroCusto?: string;
  planoContas?: string;
  valor: number;
  status?: string;
  createdAt?: string;
  dataPagamento?: string | null;
  dataRecebimento?: string | null;
  dataVencimento?: string | null;
  bankAccountId?: string | null;
  totalPagar?: number | null;
  totalReceber?: number | null;
  revisaoClassificacao?: boolean;
};

type DashboardBankAccount = {
  _id: string;
  banco: string;
  nome: string;
  saldoAtual: number;
};

type AuthContext = {
  username: string;
  role: "admin" | "viewer";
};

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

function SidebarContent({
  onLogout,
  loggingOut,
}: {
  onLogout: () => void;
  loggingOut: boolean;
}) {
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
          ) : label === "Listagem Financeira" ? (
            <Link
              key={label}
              href="/listagem-financeira"
              className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f]"
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
            </Link>
          ) : label === "Importação CSV" ? (
            <Link
              key={label}
              href="/importacao-csv"
              className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f]"
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
            </Link>
          ) : label === "Conciliação" ? (
            <Link
              key={label}
              href="/conciliacao"
              className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f]"
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
            </Link>
          ) : label === "Relatórios" ? (
            <Link
              key={label}
              href="/relatorios/bancos"
              className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f]"
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
            </Link>
          ) : label === "Contas Bancárias" ? (
            <Link
              key={label}
              href="/contas-bancarias"
              className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f]"
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
            </Link>
          ) : label === "Fornecedores" ? (
            <Link
              key={label}
              href="/fornecedores"
              className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f]"
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
            </Link>
          ) : label === "Centros de Custo" ? (
            <Link
              key={label}
              href="/centros-custo"
              className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f]"
            >
              <Icon className="size-[17px] shrink-0" strokeWidth={1.7} />
              {label}
            </Link>
          ) : label === "Plano de Contas" ? (
            <Link
              key={label}
              href="/plano-contas"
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
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="mt-1 flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[13px] font-medium text-[#697872] hover:bg-[#f4f8f5] hover:text-[#21694f] disabled:cursor-wait disabled:opacity-60"
        >
          <LogOut className="size-[17px]" strokeWidth={1.7} />
          {loggingOut ? "Saindo..." : "Sair"}
        </button>
      </div>
      <div className="mt-auto px-5 pt-10">
        <div className="flex items-center gap-3 border-t border-[#edf0ee] pt-5">
          <Image
            src={logoImage}
            alt="Logo INSTALL"
            width={36}
            height={36}
            className="size-9 rounded-md object-contain"
          />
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

function compactCurrency(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000)
    return `R$ ${(value / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  if (absolute >= 1_000)
    return `R$ ${(value / 1_000).toFixed(0).replace(".", ",")} mil`;
  return currency.format(value);
}

function FinancialCharts({
  transactions,
  state,
}: {
  transactions: DashboardTransaction[];
  state: DashboardState;
}) {
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    const entries = transactions.filter((item) => {
      const financialDate = item.status === "Pago" ? item.dataPagamento : item.dataVencimento;
      if (!financialDate) return false;
      try {
        const [year, month] = dateToCivilDate(financialDate).split("-").map(Number);
        return year === date.getFullYear() && month === date.getMonth() + 1;
      } catch { return false; }
    });
    return {
      label: date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""),
      receitas: entries.filter((item) => item.tipo === "Receita").reduce((sum, item) => sum + item.valor, 0),
      despesas: entries.filter((item) => item.tipo === "Despesa").reduce((sum, item) => sum + item.valor, 0),
    };
  });
  const maxMonthValue = Math.max(...months.flatMap((month) => [month.receitas, month.despesas]), 1);
  const statuses = [
    { label: "Pagos", value: transactions.filter((item) => item.status === "Pago").reduce((sum, item) => sum + item.valor, 0), color: "#2d8b68" },
    { label: "Em aberto", value: transactions.filter((item) => item.status === "Aberto").reduce((sum, item) => sum + item.valor, 0), color: "#d6a44b" },
    { label: "Vencidos", value: transactions.filter((item) => item.status === "Vencido").reduce((sum, item) => sum + item.valor, 0), color: "#cf7258" },
  ];
  const statusTotal = statuses.reduce((sum, item) => sum + item.value, 0);
  let statusOffset = 0;
  const donutStops = statuses.map((item) => {
    const start = statusTotal ? (statusOffset / statusTotal) * 100 : 0;
    statusOffset += item.value;
    const end = statusTotal ? (statusOffset / statusTotal) * 100 : 100;
    return `${item.color} ${start}% ${end}%`;
  });
  const kpis = state.status === "success" ? [
    ["Receitas recebidas", state.data.receitasRecebidas, "text-[#2d8b68]"],
    ["Despesas pagas", state.data.despesasPagas, "text-[#c66b4e]"],
    ["Resultado realizado", state.data.resultadoRealizado, "text-[#357f78]"],
    ["Lançamentos", state.data.totalLancamentos, "text-[#557895]"],
  ] as const : [];

  return (
    <section aria-label="Gráficos financeiros" className="mt-4 space-y-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
        <section className="rounded-lg border border-[#e7ece9] bg-white p-5 shadow-[0_2px_8px_rgba(27,54,43,0.025)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><h2 className="text-[15px] font-semibold text-[#263b33]">Fluxo financeiro</h2><p className="mt-1 text-xs text-[#718078]">Receitas e despesas dos últimos 6 meses</p></div>
            <div className="flex gap-4 text-[11px] text-[#718078]"><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#2d8b68]" /> Receitas</span><span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#cf7258]" /> Despesas</span></div>
          </div>
          <div className="mt-6 grid grid-cols-[42px_1fr] gap-3">
            <div className="flex h-[220px] flex-col justify-between pb-6 text-[10px] text-[#9aa69f]"><span>{compactCurrency(maxMonthValue)}</span><span>{compactCurrency(maxMonthValue / 2)}</span><span>R$ 0</span></div>
            <div className="relative h-[220px]"><div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-[#e9efeb]" /><div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[#e9efeb]" /><div className="pointer-events-none absolute inset-x-0 bottom-6 border-t border-[#dfe8e2]" />
              <div className="relative flex h-full items-end justify-around gap-2 sm:gap-5">{months.map((month) => <div key={month.label} className="relative flex h-full flex-1 items-end justify-center gap-1.5 sm:gap-2"><div title={`Receitas: ${currency.format(month.receitas)}`} className="w-1/2 max-w-7 rounded-t-sm bg-[#2d8b68] transition-all" style={{ height: `${Math.max((month.receitas / maxMonthValue) * 176, month.receitas ? 4 : 0)}px` }} /><div title={`Despesas: ${currency.format(month.despesas)}`} className="w-1/2 max-w-7 rounded-t-sm bg-[#cf7258] transition-all" style={{ height: `${Math.max((month.despesas / maxMonthValue) * 176, month.despesas ? 4 : 0)}px` }} /><span className="absolute bottom-0 translate-y-full text-[10px] capitalize text-[#89968f]">{month.label}</span></div>)}</div>
            </div>
          </div>
        </section>
        <section className="rounded-lg border border-[#e7ece9] bg-white p-5 shadow-[0_2px_8px_rgba(27,54,43,0.025)] sm:p-6">
          <h2 className="text-[15px] font-semibold text-[#263b33]">Situação financeira</h2><p className="mt-1 text-xs text-[#718078]">Distribuição por status dos lançamentos</p>
          <div className="mt-6 flex items-center gap-5"><div className="relative size-32 shrink-0 rounded-full" style={{ background: statusTotal ? `conic-gradient(${donutStops.join(", ")})` : "#edf2ef" }} aria-label="Gráfico de situação financeira"><div className="absolute inset-[22px] flex flex-col items-center justify-center rounded-full bg-white"><span className="text-lg font-semibold text-[#263b33]">{transactions.length}</span><span className="text-[10px] text-[#89968f]">lançamentos</span></div></div><div className="min-w-0 space-y-3">{statuses.map((item) => <div key={item.label} className="flex items-center justify-between gap-4 text-xs"><span className="flex items-center gap-2 text-[#718078]"><i className="size-2 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</span><strong className="text-right text-[#354a3e]">{currency.format(item.value)}</strong></div>)}</div></div>
        </section>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{kpis.map(([label, value, color]) => <div key={label} className="rounded-lg border border-[#e7ece9] bg-white px-4 py-3"><p className="text-[11px] text-[#87958d]">{label}</p><p className={`mt-1 truncate text-base font-semibold ${color}`}>{label === "Lançamentos" ? numberFormatter.format(value) : currency.format(value)}</p></div>)}</div>
    </section>
  );
}

export default function Home() {
  const router = useRouter();
  const [state, setState] = useState<DashboardState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [transactions, setTransactions] = useState<DashboardTransaction[]>([]);
  const [accounts, setAccounts] = useState<DashboardBankAccount[]>([]);
  const [selectedBankId, setSelectedBankId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [authContext, setAuthContext] = useState<AuthContext | null>(null);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      const response = await apiFetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Não foi possível sair agora.");
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Não foi possível sair agora.",
      );
    } finally {
      setLoggingOut(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const [response, transactionsResponse, accountsResponse, authResponse] =
          await Promise.all([
            apiFetch("/api/dashboard", {
              cache: "no-store",
              signal: controller.signal,
            }),
            apiFetch("/api/transactions", {
              cache: "no-store",
              signal: controller.signal,
            }),
            apiFetch("/api/bank-accounts", {
              cache: "no-store",
              signal: controller.signal,
            }),
            apiFetch("/api/auth/me", {
              cache: "no-store",
              signal: controller.signal,
            }),
          ]);
        const [result, transactionsResult, accountsResult, authResult] = await Promise.all([
          response.json(),
          transactionsResponse.json(),
          accountsResponse.json(),
          authResponse.json(),
        ]);
        if (
          response.status === 401 ||
          transactionsResponse.status === 401 ||
          accountsResponse.status === 401
        ) {
          router.replace(`/login?next=${encodeURIComponent("/")}`);
          return;
        }
        if (authResponse.ok && authResult.success && authResult.data) {
          setAuthContext(authResult.data as AuthContext);
        }
        if (
          !transactionsResponse.ok ||
          !transactionsResult.success ||
          !Array.isArray(transactionsResult.data)
        ) {
          throw new Error("Não foi possível carregar os lançamentos.");
        }
        setTransactions((transactionsResult.data as DashboardTransaction[]).flatMap((item) => {
          if (item.revisaoClassificacao) return [];
          const status = (date: string | null | undefined) => date ? "Pago" : item.status === "Vencido" ? "Vencido" : "Aberto";
          if (item.totalPagar == null && item.totalReceber == null)
            return [{ ...item, status: status(item.dataPagamento) }];
          return [
            ...(item.totalPagar ? [{ ...item, tipo: "Despesa", valor: item.totalPagar, status: status(item.dataPagamento) }] : []),
            ...(item.totalReceber ? [{ ...item, tipo: "Receita", valor: item.totalReceber, dataPagamento: item.dataRecebimento, status: status(item.dataRecebimento) }] : []),
          ];
        }));
        if (
          accountsResponse.ok &&
          accountsResult.success &&
          Array.isArray(accountsResult.data)
        ) {
          setAccounts(accountsResult.data);
        }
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

  const visibleTransactions = useMemo(
    () =>
      transactions.filter((item) => {
        if (selectedBankId && item.bankAccountId !== selectedBankId)
          return false;
        const referenceDate =
          item.status === "Pago" ? item.dataPagamento : item.dataVencimento;
        if (!referenceDate) return !startDate && !endDate;
        let normalizedDate: string;
        try {
          normalizedDate = dateToCivilDate(referenceDate);
        } catch {
          return !startDate && !endDate;
        }
        if (!isCivilDateInRange(normalizedDate, startDate, endDate))
          return false;
        return true;
      }),
    [endDate, selectedBankId, startDate, transactions],
  );
  const visibleState = useMemo<DashboardState>(() => {
    if (state.status !== "success")
      return state;
    return {
      status: "success",
      data: {
        receitas: fromCents(
          sumCents(
            visibleTransactions
              .filter((item) => item.tipo === "Receita")
              .map((item) => toCents(item.valor)),
          ),
        ),
        despesas: fromCents(
          sumCents(
            visibleTransactions
              .filter((item) => item.tipo === "Despesa")
              .map((item) => toCents(item.valor)),
          ),
        ),
        saldo: fromCents(subtractDashboardCents(visibleTransactions.filter((item) => item.status === "Pago"))),
        aberto: fromCents(
          sumCents(
            visibleTransactions
              .filter((item) => item.status === "Aberto")
              .map((item) => toCents(item.valor)),
          ),
        ),
        totalLancamentos: new Set(visibleTransactions.map((item) => item._id)).size,
        inconsistentes: 0,
        receitasRecebidas: fromCents(
          sumCents(
            visibleTransactions
              .filter(
                (item) => item.tipo === "Receita" && item.status === "Pago",
              )
              .map((item) => toCents(item.valor)),
          ),
        ),
        despesasPagas: fromCents(
          sumCents(
            visibleTransactions
              .filter(
                (item) => item.tipo === "Despesa" && item.status === "Pago",
              )
              .map((item) => toCents(item.valor)),
          ),
        ),
        contasReceber: fromCents(
          sumCents(
            visibleTransactions
              .filter(
                (item) =>
                  item.tipo === "Receita" &&
                  ["Aberto", "Vencido"].includes(item.status || ""),
              )
              .map((item) => toCents(item.valor)),
          ),
        ),
        contasPagar: fromCents(
          sumCents(
            visibleTransactions
              .filter(
                (item) =>
                  item.tipo === "Despesa" &&
                  ["Aberto", "Vencido"].includes(item.status || ""),
              )
              .map((item) => toCents(item.valor)),
          ),
        ),
        recebimentosVencidos: fromCents(
          sumCents(
            visibleTransactions
              .filter(
                (item) => item.tipo === "Receita" && item.status === "Vencido",
              )
              .map((item) => toCents(item.valor)),
          ),
        ),
        pagamentosVencidos: fromCents(
          sumCents(
            visibleTransactions
              .filter(
                (item) => item.tipo === "Despesa" && item.status === "Vencido",
              )
              .map((item) => toCents(item.valor)),
          ),
        ),
        resultadoRealizado: fromCents(
          subtractDashboardCents(
            visibleTransactions.filter((item) => item.status === "Pago"),
          ),
        ),
        saldoPrevisto: fromCents(subtractDashboardCents(visibleTransactions)),
        saldoBancarioRealizado: state.data.saldoBancarioRealizado,
      },
    };
  }, [endDate, selectedBankId, startDate, state, visibleTransactions]);
  const consolidatedBalance = fromCents(
    sumCents(accounts.map((account) => toCents(account.saldoAtual))),
  );

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-[#293d35]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] border-r border-[#e9eeeb] lg:block">
        <SidebarContent onLogout={handleLogout} loggingOut={loggingOut} />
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
                <SidebarContent
                  onLogout={handleLogout}
                  loggingOut={loggingOut}
                />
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
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    className="h-10 gap-2.5 px-2"
                    aria-label="Menu Administrador"
                  />
                }
              >
                <div className="flex size-9 items-center justify-center rounded-full bg-[#dcece4] text-xs font-semibold text-[#36765d]">
                  {(authContext?.username.slice(0, 2).toUpperCase() || "US")}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold text-[#33463c]">
                    {authContext?.role === "admin" ? "Administrador" : authContext?.username || "Usuário"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#98a49d]">
                    {authContext?.role === "admin" ? "Conta principal" : "Somente consulta"}
                  </p>
                </div>
                <ChevronDown className="size-4 text-[#a4aea8]" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                {authContext?.role === "admin" && (
                  <DropdownMenuItem onClick={() => router.push("/usuarios")}>
                    <Users /> Usuários
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handleLogout} disabled={loggingOut}>
                  <LogOut /> {loggingOut ? "Saindo..." : "Sair"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
          {logoutError && (
            <p role="alert" className="mt-2 text-sm text-[#a85343]">
              {logoutError}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-[#718078]">
              Banco
              <select
                value={selectedBankId}
                onChange={(event) => setSelectedBankId(event.target.value)}
                className="h-9 min-w-[220px] rounded-md border border-[#dfe8e2] bg-white px-3 text-sm font-normal text-[#354a3e]"
              >
                <option value="">Todos os bancos</option>
                {accounts.map((account) => (
                  <option key={account._id} value={account._id}>
                    {account.banco} · {account.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-[#718078]">
              De
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="h-9 rounded-md border border-[#dfe8e2] bg-white px-3 text-sm font-normal text-[#354a3e]"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-[#718078]">
              Até
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
                className="h-9 rounded-md border border-[#dfe8e2] bg-white px-3 text-sm font-normal text-[#354a3e]"
              />
            </label>
            {(startDate || endDate || selectedBankId) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedBankId("");
                  setStartDate("");
                  setEndDate("");
                }}
                className="text-[#43876b]"
              >
                Limpar filtros
              </Button>
            )}
            <div className="rounded-md border border-[#dfe8e2] bg-white px-4 py-2 text-right">
              <p className="text-[11px] text-[#87958d]">Saldo consolidado</p>
              <p className="text-sm font-semibold text-[#2e7055]">
                {state.status === "success"
                  ? currency.format(consolidatedBalance)
                  : "—"}
              </p>
            </div>
          </div>
          <FinancialCharts
            transactions={visibleTransactions}
            state={visibleState}
          />
          <p className="mt-3 text-xs text-[#718078]">
            Receitas, despesas e resultado consideram apenas lançamentos desses
            O resultado realizado considera apenas pagamentos e recebimentos
            confirmados. O saldo previsto inclui pendências por vencer ou
            vencidas; transferências não são receitas ou despesas externas.
          </p>
          {state.status === "success" && (
            <DashboardDetails transactions={visibleTransactions} />
          )}
        </main>
      </div>
    </div>
  );
}

function DashboardDetails({
  transactions,
}: {
  transactions: DashboardTransaction[];
}) {
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    const entries = transactions.filter((item) => {
      const financialDate =
        item.status === "Pago" ? item.dataPagamento : item.dataVencimento;
      if (!financialDate) return false;
      let civilDate: string;
      try {
        civilDate = dateToCivilDate(financialDate);
      } catch {
        // No month can be assigned without a valid financial date.
        // The transaction remains visible in the details with its date warning.
        return false;
      }
      const [year, month] = civilDate.split("-").map(Number);
      return year === date.getFullYear() && month === date.getMonth() + 1;
    });
    return {
      label: date.toLocaleDateString("pt-BR", {
        month: "short",
        year: "2-digit",
      }),
      receitas: entries
        .filter((item) => item.tipo === "Receita")
        .reduce((sum, item) => sum + item.valor, 0),
      despesas: entries
        .filter((item) => item.tipo === "Despesa")
        .reduce((sum, item) => sum + item.valor, 0),
    };
  });
  const categories = new Map<string, number>();
  for (const item of transactions) {
    if (item.tipo === "Despesa") {
      const category = item.planoContas || item.centroCusto || "Sem categoria";
      categories.set(category, (categories.get(category) || 0) + item.valor);
    }
  }
  const expenses = [...categories.entries()].sort((a, b) => b[1] - a[1]);
  return (
    <>
      <div className="mt-7 grid gap-5 xl:grid-cols-2">
        <section className="rounded-lg border border-[#e7ece9] bg-white p-6">
          <h2 className="text-[15px] font-semibold">Fluxo financeiro</h2>
          <p className="mt-1 text-xs text-[#718078]">
            Fluxo por data de pagamento/recebimento ou vencimento, últimos 6
            meses
          </p>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-[#718078]">
                  <th>Mês</th>
                  <th className="text-right">Receitas</th>
                  <th className="text-right">Despesas</th>
                </tr>
              </thead>
              <tbody>
                {months.map((month) => (
                  <tr key={month.label} className="border-t border-[#edf1ee]">
                    <td className="py-3">{month.label}</td>
                    <td className="text-right">
                      {currency.format(month.receitas)}
                    </td>
                    <td className="text-right">
                      {currency.format(month.despesas)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="rounded-lg border border-[#e7ece9] bg-white p-6">
          <h2 className="text-[15px] font-semibold">Despesas por categoria</h2>
          <p className="mt-1 text-xs text-[#718078]">
            Agrupadas por plano de contas ou centro de custo
          </p>
          {expenses.length === 0 ? (
            <p className="mt-6 text-sm text-[#718078]">
              Nenhuma despesa registrada.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-[#edf1ee]">
              {expenses.map(([name, value]) => (
                <li
                  key={name}
                  className="flex justify-between gap-4 py-3 text-sm"
                >
                  <span>{name}</span>
                  <span>{currency.format(value)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="mt-5 overflow-hidden rounded-lg border border-[#e7ece9] bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-[#edf1ee] p-6">
          <div>
            <h2 className="text-[15px] font-semibold">Últimas movimentações</h2>
            <p className="mt-1 text-xs text-[#718078]">
              Lançamentos mais recentes
            </p>
          </div>
          <Link
            href="/lancamentos"
            className="flex items-center gap-1 text-xs font-medium text-[#43876b]"
          >
            Ver lançamentos <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {transactions.length === 0 ? (
          <p className="p-6 text-sm text-[#718078]">
            Nenhum lançamento registrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-[#fafbfa] text-xs text-[#718078]">
                <tr>
                  <th className="p-4">Descrição</th>
                  <th>Data financeira</th>
                  <th>Status</th>
                  <th className="p-4 text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 5).map((item) => (
                  <tr key={`${item._id}-${item.tipo}`} className="border-t border-[#edf1ee]">
                    <td className="p-4">
                      {item.descricao}
                      <span className="block text-xs text-[#718078]">
                        {item.tipo || "Sem tipo"}
                      </span>
                    </td>
                    <td>
                      {formatCivilDate(
                        item.status === "Pago"
                          ? item.dataPagamento
                          : item.dataVencimento,
                      )}
                    </td>
                    <td>{item.status || "?"}</td>
                    <td className="p-4 text-right">
                      {currency.format(item.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
