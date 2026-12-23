import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CloudUpload,
  FileWarning,
  Plus,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  computeDashboardKpis,
  formatCurrencyBRL,
  formatDateDisplay,
  getGraduatedAlert,
} from '../utils/erpLogic';
import { BrandMark } from './BrandMark';

interface DashboardViewProps {
  onAddCompany: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onAddCompany }) => {
  const {
    mode,
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    dailySales,
    revenues,
    expenses,
    clients,
    employees,
    suppliers,
    documents,
    resolvedTheme,
    settings,
    setScope,
    setActiveModule,
    seedCloudStarterData,
    isSeedingCloud,
    hasModuleEdit,
  } = useErp();

  const kpis = useMemo(
    () =>
      computeDashboardKpis({
        companies: authorizedCompanies,
        effectiveCompanyIds,
        dailySales,
        revenues,
        expenses,
        clients,
        employees,
        suppliers,
        documents,
      }),
    [
      authorizedCompanies,
      effectiveCompanyIds,
      dailySales,
      revenues,
      expenses,
      clients,
      employees,
      suppliers,
      documents,
    ],
  );

  const chartData = useMemo(
    () =>
      kpis.companyRows.map((row, idx) => {
        const shortLabel =
          row.company.tradeName.split('·')[0]?.trim() ||
          row.company.tradeName.slice(0, 14) ||
          `Emp ${idx + 1}`;
        return {
          name: shortLabel,
          fullName: row.company.tradeName,
          Faturamento: Number(row.monthlySales.toFixed(2)),
          Receitas: Number(row.receivedRevenues.toFixed(2)),
          Despesas: Number(row.paidExpenses.toFixed(2)),
        };
      }),
    [kpis.companyRows],
  );

  const urgentDocs = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    return documents
      .filter((d) => !d.deleted && idSet.has(d.companyId))
      .map((d) => ({
        doc: d,
        company: authorizedCompanies.find((c) => c.id === d.companyId),
        alert: getGraduatedAlert(d.expirationDate),
      }))
      .filter((item) => item.alert.level !== 'regular')
      .sort((a, b) => a.alert.daysRemaining - b.alert.daysRemaining)
      .slice(0, 5);
  }, [documents, effectiveCompanyIds, authorizedCompanies]);

  const isDark = resolvedTheme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#94a3b8' : '#475569';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    color: isDark ? '#f8fafc' : '#0f172a',
    borderRadius: '8px',
    fontSize: '12px',
  };

  if (mode === 'cloud' && authorizedCompanies.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center max-w-2xl mx-auto mt-8 space-y-4">
        <BrandMark logoDataUrl={settings.systemLogoDataUrl} size="lg" className="mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Bem-vindo ao GestFarma em Nuvem
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Seu banco de dados Firebase Firestore está pronto. Cadastre sua primeira empresa ou
          carregue uma base inicial de 3 farmácias para testar todos os módulos imediatamente.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onAddCompany}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Cadastrar Primeira Empresa
          </button>
          <button
            type="button"
            disabled={isSeedingCloud}
            onClick={() => void seedCloudStarterData()}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 px-4 py-2.5 text-sm font-semibold text-blue-900 dark:text-blue-200 disabled:opacity-50"
          >
            <CloudUpload className="h-4 w-4" />
            {isSeedingCloud ? 'Gravando base inicial...' : 'Carregar 3 Empresas Iniciais no Firestore'}
          </button>
        </div>
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Empresas Cadastradas',
      value: `${kpis.companiesCount}`,
      sub: `${kpis.activeCompaniesCount} ativas no escopo`,
      accent: 'text-blue-800 dark:text-blue-400',
      onClick: () => setActiveModule('empresas'),
    },
    {
      label: 'Faturamento do Dia',
      value: formatCurrencyBRL(kpis.dailySalesToday),
      sub: 'Vendas brutas registradas hoje',
      accent: 'text-slate-900 dark:text-white',
      onClick: () => setActiveModule('faturamento'),
    },
    {
      label: 'Faturamento Mensal',
      value: formatCurrencyBRL(kpis.monthlySales),
      sub: 'Acumulado no mês corrente',
      accent: 'text-blue-900 dark:text-blue-300',
      onClick: () => setActiveModule('faturamento'),
    },
    {
      label: 'Faturamento Anual',
      value: formatCurrencyBRL(kpis.annualSales),
      sub: 'Acumulado no ano corrente',
      accent: 'text-slate-900 dark:text-white',
      onClick: () => setActiveModule('faturamento'),
    },
    {
      label: 'Receitas Recebidas',
      value: formatCurrencyBRL(kpis.receivedRevenues),
      sub: `Pendente: ${formatCurrencyBRL(kpis.pendingRevenues)}`,
      accent: 'text-emerald-700 dark:text-emerald-400',
      onClick: () => setActiveModule('receitas'),
    },
    {
      label: 'Despesas Pagas',
      value: formatCurrencyBRL(kpis.paidExpenses),
      sub: 'Quitadas no período',
      accent: 'text-slate-900 dark:text-white',
      onClick: () => setActiveModule('despesas'),
    },
    {
      label: 'Despesas Pendentes',
      value: formatCurrencyBRL(kpis.pendingExpenses),
      sub:
        kpis.overdueExpenses > 0
          ? `Vencidas: ${formatCurrencyBRL(kpis.overdueExpenses)}`
          : 'Sem títulos vencidos',
      accent: kpis.overdueExpenses > 0 ? 'text-red-600 dark:text-red-400' : 'text-amber-700 dark:text-amber-400',
      onClick: () => setActiveModule('despesas'),
    },
    {
      label: 'Resultado Financeiro',
      value: formatCurrencyBRL(kpis.netResult),
      sub: 'Receitas recebidas − despesas pagas',
      accent: kpis.netResult >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
      onClick: () => setActiveModule('financeiro'),
    },
    {
      label: 'Clientes Cadastrados',
      value: `${kpis.clientsCount}`,
      sub: 'Base administrativa sem duplicidade',
      accent: 'text-slate-900 dark:text-white',
      onClick: () => setActiveModule('clientes'),
    },
    {
      label: 'Funcionários Ativos',
      value: `${kpis.activeEmployeesCount}`,
      sub: 'Vinculados às empresas selecionadas',
      accent: 'text-slate-900 dark:text-white',
      onClick: () => setActiveModule('funcionarios'),
    },
    {
      label: 'Fornecedores Cadastrados',
      value: `${kpis.suppliersCount}`,
      sub: 'Parceiros ativos no escopo',
      accent: 'text-slate-900 dark:text-white',
      onClick: () => setActiveModule('fornecedores'),
    },
    {
      label: 'Documentos Próximos do Vencimento',
      value: `${kpis.expiringDocumentsCount + kpis.expiredDocumentsCount}`,
      sub: `${kpis.expiredDocumentsCount} vencido(s) · ${kpis.expiringDocumentsCount} em alerta`,
      accent:
        kpis.expiredDocumentsCount > 0
          ? 'text-red-600 dark:text-red-400'
          : 'text-amber-700 dark:text-amber-400',
      onClick: () => setActiveModule('documentos'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Contextual Identity Header (Single Company Logo OR GestFarma General Identity) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3.5 min-w-0">
          {activeSingleCompany ? (
            <BrandMark
              logoDataUrl={activeSingleCompany.logoDataUrl}
              logoFit={activeSingleCompany.logoFit}
              label={activeSingleCompany.tradeName}
              size="lg"
            />
          ) : (
            <BrandMark logoDataUrl={settings.systemLogoDataUrl} size="lg" />
          )}
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-blue-800 dark:text-blue-400">
              {activeSingleCompany ? 'Painel Individual da Empresa' : 'Painel Consolidado Multiempresa'}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {activeSingleCompany ? activeSingleCompany.tradeName : `${settings.platformName} · Dashboard Geral`}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {activeSingleCompany
                ? `${activeSingleCompany.legalName} · CNPJ ${activeSingleCompany.cnpj} · RT: ${activeSingleCompany.technicalResponsibleName || '—'}`
                : `Consolidando ${kpis.companiesCount} empresa(s) cadastrada(s) · Faturamento separado de receitas para evitar duplicidade`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('faturamento')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            Lançar Faturamento
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('relatorios')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
          >
            Relatórios
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 12 KPI Grid — clean hairline matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 p-4 transition-colors"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</div>
            <div className={`mt-1.5 text-xl font-bold font-mono-tabular tracking-tight ${card.accent}`}>
              {card.value}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {card.sub}
            </div>
          </button>
        ))}
      </div>

      {/* Charts + Document Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Comparativo por Empresa (Faturamento × Receitas × Despesas)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adapta-se automaticamente a todas as empresas cadastradas no escopo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('financeiro')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline self-start sm:self-auto"
            >
              Abrir Painel Financeiro
            </button>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={{ fill: axisTick, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisTick, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `R$ ${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => formatCurrencyBRL(Number(value ?? 0))}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Faturamento" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Receitas" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Despesas" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FileWarning className="h-4 w-4 text-red-600 dark:text-red-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Alertas Documentais (90 a 7 dias)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('documentos')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
            >
              Ver todos
            </button>
          </div>

          <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
            {urgentDocs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Todos os documentos estão vigentes acima de 90 dias.
              </div>
            ) : (
              urgentDocs.map(({ doc, company, alert }) => (
                <div key={doc.id} className="py-3 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {doc.title}
                    </div>
                    <span
                      className={`shrink-0 text-[11px] font-bold font-mono-tabular ${
                        alert.level === 'vencido' || alert.level === '7d'
                          ? 'text-red-600 dark:text-red-400'
                          : alert.level === '15d' || alert.level === '30d'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      {alert.label}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {company?.tradeName ?? 'Empresa'} · Vencimento:{' '}
                    <span className="font-mono-tabular">
                      {formatDateDisplay(doc.expirationDate, settings.dateFormat)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Per-Company Performance Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Desempenho Individual por Empresa
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Clique em uma empresa para isolar seu painel
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Empresa</th>
                <th className="py-3 px-4 font-semibold text-right">Fat. Mês</th>
                <th className="py-3 px-4 font-semibold text-right">Receitas</th>
                <th className="py-3 px-4 font-semibold text-right">Despesas</th>
                <th className="py-3 px-4 font-semibold text-right">Resultado</th>
                <th className="py-3 px-4 font-semibold text-right">Equipe</th>
                <th className="py-3 px-4 font-semibold text-right">Alertas Doc.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {kpis.companyRows.map((row) => (
                <tr
                  key={row.company.id}
                  onClick={() => setScope({ mode: 'single', companyId: row.company.id })}
                  className="cursor-pointer hover:bg-blue-50/50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <BrandMark
                        logoDataUrl={row.company.logoDataUrl}
                        logoFit={row.company.logoFit}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[240px]">
                          {row.company.tradeName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                          {row.company.cnpj}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                    {formatCurrencyBRL(row.monthlySales)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700 dark:text-emerald-400">
                    {formatCurrencyBRL(row.receivedRevenues)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-red-600 dark:text-red-400">
                    {formatCurrencyBRL(row.paidExpenses)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono-tabular font-semibold ${
                      row.netResult >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatCurrencyBRL(row.netResult)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {row.activeEmployees}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    {row.expiredDocs > 0 ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {row.expiredDocs} venc. / {row.expiringDocs} al.
                      </span>
                    ) : (
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        {row.expiringDocs} em alerta
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
