import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  buildCsvContent,
  computeDailySalesAnalytics,
  downloadTextFile,
  formatCurrencyBRL,
  formatDateDisplay,
  parseSalesCsv,
  todayIsoDate,
} from '../utils/erpLogic';

type PeriodView = 'diario' | 'semanal' | 'mensal' | 'anual' | 'periodo';

export const DailySalesView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    dailySales,
    saveDailySale,
    importDailySalesBulk,
    deleteDailySale,
    hasModuleEdit,
    resolvedTheme,
    settings,
    notify,
  } = useErp();

  const canEdit = hasModuleEdit('faturamento');
  const [period, setPeriod] = useState<PeriodView>('mensal');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return todayIsoDate(d);
  });
  const [dateTo, setDateTo] = useState(() => todayIsoDate());
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);

  // Form state
  const [companyId, setCompanyId] = useState(
    activeSingleCompany?.id || authorizedCompanies[0]?.id || '',
  );
  const [date, setDate] = useState(() => todayIsoDate());
  const [cashAmount, setCashAmount] = useState('0');
  const [pixAmount, setPixAmount] = useState('0');
  const [debitAmount, setDebitAmount] = useState('0');
  const [creditAmount, setCreditAmount] = useState('0');
  const [otherAmount, setOtherAmount] = useState('0');
  const [salesCount, setSalesCount] = useState('1');
  const [notes, setNotes] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  // Import state
  const [importCompanyId, setImportCompanyId] = useState(
    activeSingleCompany?.id || authorizedCompanies[0]?.id || '',
  );
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importPreviewCount, setImportPreviewCount] = useState<number>(0);
  const [pendingImportRows, setPendingImportRows] = useState<ReturnType<typeof parseSalesCsv>['rows']>(
    [],
  );

  const scopedSales = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    const today = todayIsoDate();
    const todayObj = new Date();
    const weekAgo = new Date(todayObj);
    weekAgo.setDate(todayObj.getDate() - 7);
    const weekAgoStr = todayIsoDate(weekAgo);

    return dailySales
      .filter((s) => !s.deleted && idSet.has(s.companyId))
      .filter((s) => {
        if (period === 'diario') return s.date === today;
        if (period === 'semanal') return s.date >= weekAgoStr;
        if (period === 'mensal') return s.date.slice(0, 7) === today.slice(0, 7);
        if (period === 'anual') return s.date.slice(0, 4) === today.slice(0, 4);
        return s.date >= dateFrom && s.date <= dateTo;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [dailySales, effectiveCompanyIds, period, dateFrom, dateTo]);

  const analytics = useMemo(() => computeDailySalesAnalytics(scopedSales), [scopedSales]);

  const computedFormTotal =
    (Number(cashAmount) || 0) +
    (Number(pixAmount) || 0) +
    (Number(debitAmount) || 0) +
    (Number(creditAmount) || 0) +
    (Number(otherAmount) || 0);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetCompany = activeSingleCompany?.id || companyId || authorizedCompanies[0]?.id;
    if (!targetCompany || computedFormTotal <= 0) {
      notify('Selecione a empresa e informe ao menos um valor de venda.', 'warning');
      return;
    }
    await saveDailySale({
      companyId: targetCompany,
      date,
      cashAmount: Number(cashAmount) || 0,
      pixAmount: Number(pixAmount) || 0,
      debitAmount: Number(debitAmount) || 0,
      creditAmount: Number(creditAmount) || 0,
      otherAmount: Number(otherAmount) || 0,
      totalAmount: Number(computedFormTotal.toFixed(2)),
      salesCount: Math.max(1, Math.round(Number(salesCount) || 1)),
      notes: notes.trim(),
      attachmentName: attachmentName || undefined,
    });
    setShowForm(false);
    setCashAmount('0');
    setPixAmount('0');
    setDebitAmount('0');
    setCreditAmount('0');
    setOtherAmount('0');
    setSalesCount('1');
    setNotes('');
    setAttachmentName('');
  };

  const handleCsvFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseSalesCsv(text);
    setImportErrors(parsed.errors);
    setPendingImportRows(parsed.rows);
    setImportPreviewCount(parsed.rows.length);
    event.target.value = '';
  };

  const confirmCsvImport = async () => {
    const targetCompany = activeSingleCompany?.id || importCompanyId || authorizedCompanies[0]?.id;
    if (!targetCompany || pendingImportRows.length === 0) return;
    await importDailySalesBulk(
      pendingImportRows.map((row) => ({
        companyId: targetCompany,
        date: row.date,
        cashAmount: row.cashAmount,
        pixAmount: row.pixAmount,
        debitAmount: row.debitAmount,
        creditAmount: row.creditAmount,
        otherAmount: row.otherAmount,
        totalAmount: row.totalAmount,
        salesCount: row.salesCount,
        notes: row.notes,
        attachmentName: 'importacao_pdv.csv',
      })),
    );
    setShowImport(false);
    setPendingImportRows([]);
    setImportPreviewCount(0);
    setImportErrors([]);
  };

  const downloadCsvTemplate = () => {
    const sample = buildCsvContent(
      ['data', 'dinheiro', 'pix', 'debito', 'credito', 'outros', 'qtd_vendas', 'observacoes'],
      [
        [todayIsoDate(), '1850,00', '4200,00', '2750,00', '5100,00', '350,00', 184, 'Fechamento PDV'],
      ],
    );
    downloadTextFile(sample, 'modelo_importacao_faturamento_gestfarma.csv');
  };

  const exportTableCsv = () => {
    const csv = buildCsvContent(
      ['Data', 'Empresa', 'Dinheiro', 'PIX', 'Débito', 'Crédito', 'Outros', 'Total', 'Qtd Vendas'],
      scopedSales.map((s) => [
        formatDateDisplay(s.date, settings.dateFormat),
        authorizedCompanies.find((c) => c.id === s.companyId)?.tradeName ?? s.companyId,
        s.cashAmount.toFixed(2),
        s.pixAmount.toFixed(2),
        s.debitAmount.toFixed(2),
        s.creditAmount.toFixed(2),
        s.otherAmount.toFixed(2),
        s.totalAmount.toFixed(2),
        s.salesCount,
      ]),
    );
    downloadTextFile(csv, `gestfarma_faturamento_${period}.csv`);
  };

  const isDark = resolvedTheme === 'dark';
  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Faturamento Diário
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Controle de vendas brutas por empresa e meios de pagamento — mantido separado das
            receitas financeiras para evitar duplicidade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportTableCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar Excel/CSV
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowImport((v) => !v);
                  setShowForm(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 text-xs font-semibold text-blue-900 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60"
              >
                <Upload className="h-3.5 w-3.5" />
                Importar PDV (CSV)
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm((v) => !v);
                  setShowImport(false);
                  setCompanyId(activeSingleCompany?.id || authorizedCompanies[0]?.id || '');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Registrar Faturamento
              </button>
            </>
          )}
        </div>
      </div>

      {/* Period selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
          {(
            [
              ['diario', 'Diário'],
              ['semanal', 'Semanal (7d)'],
              ['mensal', 'Mensal'],
              ['anual', 'Anual'],
              ['periodo', 'Período'],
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

        {period === 'periodo' && (
          <div className="flex items-center gap-2 text-xs">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
            />
            <span className="text-slate-400">até</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
            />
          </div>
        )}
      </div>

      {/* CSV Import panel */}
      {showImport && canEdit && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/30 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Importar Faturamento via CSV / Excel (Sistemas PDV)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Colunas aceitas: data; dinheiro; pix; debito; credito; outros; qtd_vendas; observacoes
              </p>
            </div>
            <button
              type="button"
              onClick={downloadCsvTemplate}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline self-start"
            >
              Baixar modelo CSV
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Empresa destino
              </label>
              <select
                value={activeSingleCompany?.id || importCompanyId}
                disabled={Boolean(activeSingleCompany)}
                onChange={(e) => setImportCompanyId(e.target.value)}
                className={inputClass}
              >
                {authorizedCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.tradeName}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Arquivo CSV / TXT exportado do PDV
              </label>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={(e) => void handleCsvFileChange(e)}
                className={inputClass}
              />
            </div>
          </div>

          {importErrors.length > 0 && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-300 space-y-1">
              {importErrors.slice(0, 4).map((err) => (
                <div key={err}>{err}</div>
              ))}
            </div>
          )}

          {importPreviewCount > 0 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {importPreviewCount} linha(s) pronta(s) para importação.
              </span>
              <button
                type="button"
                onClick={() => void confirmCsvImport()}
                className="rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Confirmar Importação
              </button>
            </div>
          )}
        </div>
      )}

      {/* New Daily Sale Form */}
      {showForm && canEdit && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Novo Lançamento de Faturamento Diário
            </h2>
            <span className="text-sm font-bold font-mono-tabular text-blue-800 dark:text-blue-400">
              Total: {formatCurrencyBRL(computedFormTotal)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Empresa *
              </label>
              <select
                value={activeSingleCompany?.id || companyId}
                disabled={Boolean(activeSingleCompany)}
                onChange={(e) => setCompanyId(e.target.value)}
                className={inputClass}
              >
                {authorizedCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.tradeName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Data *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Quantidade de Vendas
              </label>
              <input
                type="number"
                min={1}
                value={salesCount}
                onChange={(e) => setSalesCount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Dinheiro (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                PIX (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={pixAmount}
                onChange={(e) => setPixAmount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cartão de Débito (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={debitAmount}
                onChange={(e) => setDebitAmount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cartão de Crédito (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={creditAmount}
                onChange={(e) => setCreditAmount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Outros Meios (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={otherAmount}
                onChange={(e) => setOtherAmount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Observações
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Fechamento de caixa turno noite"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Comprovante / Fechamento
              </label>
              <input
                type="file"
                onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
                className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-2 file:rounded-md file:border-0 file:bg-blue-50 dark:file:bg-blue-950 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-blue-800 dark:file:text-blue-300"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-semibold text-white"
            >
              Salvar Faturamento
            </button>
          </div>
        </form>
      )}

      {/* Analytics KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Faturamento no Período</div>
          <div className="mt-1 text-lg font-bold font-mono-tabular text-blue-900 dark:text-blue-300">
            {formatCurrencyBRL(analytics.totalGross)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {analytics.totalSalesCount} venda(s) registradas
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Média Diária</div>
          <div className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
            {formatCurrencyBRL(analytics.averageDaily)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Ticket médio: {formatCurrencyBRL(analytics.averageTicket)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Melhor Dia</div>
          <div className="mt-1 text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {analytics.bestDay ? formatCurrencyBRL(analytics.bestDay.amount) : '—'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
            {analytics.bestDay ? formatDateDisplay(analytics.bestDay.date, settings.dateFormat) : 'Sem dados'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pior Dia</div>
          <div className="mt-1 text-lg font-bold font-mono-tabular text-red-600 dark:text-red-400">
            {analytics.worstDay ? formatCurrencyBRL(analytics.worstDay.amount) : '—'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
            {analytics.worstDay ? formatDateDisplay(analytics.worstDay.date, settings.dateFormat) : 'Sem dados'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Meios Predominantes</div>
          <div className="mt-1 text-xs space-y-0.5 font-mono-tabular text-slate-700 dark:text-slate-200">
            <div className="flex justify-between">
              <span>PIX:</span>
              <span>{formatCurrencyBRL(analytics.byMethod.pix)}</span>
            </div>
            <div className="flex justify-between">
              <span>Crédito:</span>
              <span>{formatCurrencyBRL(analytics.byMethod.credit)}</span>
            </div>
            <div className="flex justify-between">
              <span>Débito / Dinh.:</span>
              <span>{formatCurrencyBRL(analytics.byMethod.debit + analytics.byMethod.cash)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Evolution chart */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
          Evolução do Faturamento Diário
        </h2>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={analytics.byDate.map((d) => ({
                ...d,
                label: formatDateDisplay(d.date, settings.dateFormat),
              }))}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isDark ? '#1e293b' : '#e2e8f0'}
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11 }}
                tickLine={false}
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
                formatter={(value: unknown) => [formatCurrencyBRL(Number(value ?? 0)), 'Faturamento']}
              />
              <Area
                type="monotone"
                dataKey="total"
                stroke="#1d4ed8"
                strokeWidth={2}
                fill="#1d4ed8"
                fillOpacity={0.14}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Data</th>
                <th className="py-3 px-4 font-semibold">Empresa</th>
                <th className="py-3 px-4 font-semibold text-right">Dinheiro</th>
                <th className="py-3 px-4 font-semibold text-right">PIX</th>
                <th className="py-3 px-4 font-semibold text-right">Débito</th>
                <th className="py-3 px-4 font-semibold text-right">Crédito</th>
                <th className="py-3 px-4 font-semibold text-right">Total</th>
                <th className="py-3 px-4 font-semibold text-right">Vendas</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedSales.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Nenhum lançamento de faturamento neste período.
                  </td>
                </tr>
              ) : (
                scopedSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-slate-900 dark:text-slate-100">
                      {formatDateDisplay(sale.date, settings.dateFormat)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {authorizedCompanies.find((c) => c.id === sale.companyId)?.tradeName ?? '—'}
                      </div>
                      {sale.notes && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                          {sale.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                      {formatCurrencyBRL(sale.cashAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                      {formatCurrencyBRL(sale.pixAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                      {formatCurrencyBRL(sale.debitAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                      {formatCurrencyBRL(sale.creditAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs font-bold text-blue-900 dark:text-blue-300">
                      {formatCurrencyBRL(sale.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                      {sale.salesCount}
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteDailySale(sale.id)}
                          title="Remover lançamento"
                          className="rounded p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
