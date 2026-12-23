import React, { useMemo, useState } from 'react';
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
import { useErp } from '../context/ErpContext';
import { computeDashboardKpis, formatCurrencyBRL, todayIsoDate } from '../utils/erpLogic';

type FinancialPeriod = 'diario' | 'mensal' | 'anual' | 'geral';

export const FinancialPanelView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    dailySales,
    revenues,
    expenses,
    clients,
    employees,
    suppliers,
    documents,
    resolvedTheme,
  } = useErp();

  const [period, setPeriod] = useState<FinancialPeriod>('geral');

  const filteredData = useMemo(() => {
    const today = todayIsoDate();
    const monthPrefix = today.slice(0, 7);
    const yearPrefix = today.slice(0, 4);

    const matchDate = (iso: string) => {
      if (period === 'geral') return true;
      if (period === 'diario') return iso === today;
      if (period === 'mensal') return iso.startsWith(monthPrefix);
      return iso.startsWith(yearPrefix);
    };

    return computeDashboardKpis({
      companies: authorizedCompanies,
      effectiveCompanyIds,
      dailySales: dailySales.filter((s) => matchDate(s.date)),
      revenues: revenues.filter((r) => matchDate(r.competenceDate)),
      expenses: expenses.filter((e) => matchDate(e.competenceDate)),
      clients,
      employees,
      suppliers,
      documents,
    });
  }, [
    authorizedCompanies,
    effectiveCompanyIds,
    dailySales,
    revenues,
    expenses,
    clients,
    employees,
    suppliers,
    documents,
    period,
  ]);

  const expenseByCategory = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    const map = new Map<string, number>();
    for (const e of expenses) {
      if (e.deleted || e.status === 'cancelada' || !idSet.has(e.companyId)) continue;
      map.set(e.category, (map.get(e.category) ?? 0) + e.expectedAmount);
    }
    return Array.from(map.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [expenses, effectiveCompanyIds]);

  const compareChart = useMemo(
    () =>
      filteredData.companyRows.map((r, idx) => ({
        name: r.company.tradeName.split('·')[0]?.trim() || `Emp ${idx + 1}`,
        'Receitas Recebidas': Number(r.receivedRevenues.toFixed(2)),
        'Despesas Pagas': Number(r.paidExpenses.toFixed(2)),
        Resultado: Number(r.netResult.toFixed(2)),
      })),
    [filteredData.companyRows],
  );

  const isDark = resolvedTheme === 'dark';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Painel Financeiro Consolidado
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Visão integrada de caixa e resultado com separação rigorosa entre faturamento bruto de
            PDV e receitas recebidas.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
          {(
            [
              ['diario', 'Diário'],
              ['mensal', 'Mensal'],
              ['anual', 'Anual'],
              ['geral', 'Consolidado'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                period === key
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Explicit anti-duplicity summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Faturamento Bruto (PDV)</div>
          <div className="mt-1 text-lg font-bold font-mono-tabular text-blue-800 dark:text-blue-400">
            {formatCurrencyBRL(filteredData.annualSales)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Indicador comercial separado
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Receitas Recebidas</div>
          <div className="mt-1 text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {formatCurrencyBRL(filteredData.receivedRevenues)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            A receber: {formatCurrencyBRL(filteredData.pendingRevenues)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Despesas Pagas</div>
          <div className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
            {formatCurrencyBRL(filteredData.paidExpenses)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Saídas quitadas</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Despesas Pendentes</div>
          <div className="mt-1 text-lg font-bold font-mono-tabular text-amber-700 dark:text-amber-400">
            {formatCurrencyBRL(filteredData.pendingExpenses)}
          </div>
          <div className="text-[11px] text-red-600 dark:text-red-400">
            Vencidas: {formatCurrencyBRL(filteredData.overdueExpenses)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Resultado Realizado</div>
          <div
            className={`mt-1 text-lg font-bold font-mono-tabular ${
              filteredData.netResult >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatCurrencyBRL(filteredData.netResult)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Recebidas − pagas
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Saldo Estimado Projetado</div>
          <div
            className={`mt-1 text-lg font-bold font-mono-tabular ${
              filteredData.estimatedBalance >= 0
                ? 'text-blue-800 dark:text-blue-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatCurrencyBRL(filteredData.estimatedBalance)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Considerando títulos pendentes
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Resultado Financeiro por Empresa
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compareChart}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1e293b' : '#e2e8f0'}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11 }}
                />
                <YAxis
                  tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `R$ ${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    color: isDark ? '#f8fafc' : '#0f172a',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => formatCurrencyBRL(Number(value ?? 0))}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Receitas Recebidas" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Despesas Pagas" fill="#dc2626" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Resultado" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Principais Categorias de Despesas
          </h2>
          <div className="space-y-3">
            {expenseByCategory.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">Sem despesas lançadas.</p>
            ) : (
              expenseByCategory.map((item) => {
                const maxVal = expenseByCategory[0]?.total || 1;
                const pct = Math.max(6, Math.round((item.total / maxVal) * 100));
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {item.category}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {formatCurrencyBRL(item.total)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-700 dark:bg-blue-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
