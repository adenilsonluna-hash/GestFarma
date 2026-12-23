import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Repeat, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Periodicity, RevenueStatus } from '../types/erp';
import {
  formatCurrencyBRL,
  formatDateDisplay,
  PERIODICITY_LABELS,
  todayIsoDate,
} from '../utils/erpLogic';

export const RevenuesView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    revenues,
    saveRevenue,
    markRevenueReceived,
    deleteRevenue,
    hasModuleEdit,
    settings,
  } = useErp();

  const canEdit = hasModuleEdit('receitas');
  const [statusFilter, setStatusFilter] = useState<'todas' | RevenueStatus>('todas');
  const [showForm, setShowForm] = useState(false);

  const [companyId, setCompanyId] = useState(
    activeSingleCompany?.id || authorizedCompanies[0]?.id || '',
  );
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(settings.revenueCategories[0] || 'Outras Receitas');
  const [periodicity, setPeriodicity] = useState<Periodicity>('mensal');
  const [expectedAmount, setExpectedAmount] = useState('');
  const [receivedAmount, setReceivedAmount] = useState('0');
  const [competenceDate, setCompetenceDate] = useState(() => todayIsoDate());
  const [receiptDate, setReceiptDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Transferência');
  const [status, setStatus] = useState<RevenueStatus>('pendente');
  const [recurring, setRecurring] = useState(true);
  const [notes, setNotes] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  const scopedRevenues = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    return revenues
      .filter((r) => !r.deleted && idSet.has(r.companyId))
      .filter((r) => (statusFilter === 'todas' ? true : r.status === statusFilter))
      .sort((a, b) => b.competenceDate.localeCompare(a.competenceDate));
  }, [revenues, effectiveCompanyIds, statusFilter]);

  const totals = useMemo(() => {
    const expected = scopedRevenues.reduce((acc, r) => acc + r.expectedAmount, 0);
    const received = scopedRevenues.reduce((acc, r) => acc + r.receivedAmount, 0);
    const pending = scopedRevenues
      .filter((r) => r.status === 'pendente' || r.status === 'parcial')
      .reduce((acc, r) => acc + Math.max(0, r.expectedAmount - r.receivedAmount), 0);
    return { expected, received, pending };
  }, [scopedRevenues]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetCompany = activeSingleCompany?.id || companyId || authorizedCompanies[0]?.id;
    if (!targetCompany || !description.trim()) return;
    const exp = Number(expectedAmount) || 0;
    const rec = status === 'recebida' ? exp : Number(receivedAmount) || 0;

    await saveRevenue({
      companyId: targetCompany,
      description: description.trim(),
      category,
      periodicity,
      expectedAmount: exp,
      receivedAmount: rec,
      competenceDate,
      receiptDate: status === 'recebida' ? receiptDate || todayIsoDate() : receiptDate,
      paymentMethod,
      status,
      recurring: periodicity !== 'avulsa' && recurring,
      notes: notes.trim(),
      attachmentName: attachmentName || undefined,
    });

    setShowForm(false);
    setDescription('');
    setExpectedAmount('');
    setReceivedAmount('0');
    setNotes('');
    setAttachmentName('');
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Receitas
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Controle de entradas previstas, recebidas e recorrentes (convênios, cartões, Farmácia
            Popular e outros repasses).
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setShowForm((v) => !v);
              setCompanyId(activeSingleCompany?.id || authorizedCompanies[0]?.id || '');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-semibold text-white shrink-0"
          >
            <Plus className="h-4 w-4" />
            Nova Receita
          </button>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Valor Previsto</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {formatCurrencyBRL(totals.expected)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Recebido em Caixa</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {formatCurrencyBRL(totals.received)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">A Receber / Pendente</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-blue-800 dark:text-blue-400">
            {formatCurrencyBRL(totals.pending)}
          </div>
        </div>
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Cadastrar Receita</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Descrição *
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex.: Repasse Farmácia Popular"
                className={inputClass}
              />
            </div>
            <div>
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
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {settings.revenueCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Periodicidade
              </label>
              <select
                value={periodicity}
                onChange={(e) => setPeriodicity(e.target.value as Periodicity)}
                className={inputClass}
              >
                {(Object.keys(PERIODICITY_LABELS) as Periodicity[]).map((p) => (
                  <option key={p} value={p}>
                    {PERIODICITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Valor Previsto (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                required
                value={expectedAmount}
                onChange={(e) => setExpectedAmount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Valor Recebido (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={receivedAmount}
                onChange={(e) => setReceivedAmount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Situação
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RevenueStatus)}
                className={inputClass}
              >
                <option value="pendente">Pendente</option>
                <option value="recebida">Recebida</option>
                <option value="parcial">Parcial</option>
                <option value="cancelada">Cancelada</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Competência *
              </label>
              <input
                type="date"
                required
                value={competenceDate}
                onChange={(e) => setCompetenceDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Data de Recebimento
              </label>
              <input
                type="date"
                value={receiptDate}
                onChange={(e) => setReceiptDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Forma de Recebimento
              </label>
              <input
                type="text"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Comprovante
              </label>
              <input
                type="file"
                onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
                className="w-full text-xs text-slate-600 dark:text-slate-300"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Observações
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex items-end">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 pb-2">
                <input
                  type="checkbox"
                  checked={recurring}
                  disabled={periodicity === 'avulsa'}
                  onChange={(e) => setRecurring(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                Gerar próxima recorrência ao baixar
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2">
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
              Salvar Receita
            </button>
          </div>
        </form>
      )}

      {/* Filter tabs */}
      <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
        {(['todas', 'recebida', 'pendente', 'parcial', 'cancelada'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
              statusFilter === st
                ? 'bg-blue-800 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Descrição & Categoria</th>
                <th className="py-3 px-4 font-semibold">Empresa</th>
                <th className="py-3 px-4 font-semibold">Competência</th>
                <th className="py-3 px-4 font-semibold text-right">Previsto</th>
                <th className="py-3 px-4 font-semibold text-right">Recebido</th>
                <th className="py-3 px-4 font-semibold">Situação</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedRevenues.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Nenhuma receita encontrada.
                  </td>
                </tr>
              ) : (
                scopedRevenues.map((rev) => (
                  <tr key={rev.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                        {rev.description}
                        {rev.recurring && (
                          <Repeat
                            className="h-3 w-3 text-blue-600 dark:text-blue-400"
                            aria-label="Recorrente"
                          />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rev.category} · {PERIODICITY_LABELS[rev.periodicity]} · {rev.paymentMethod}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                      {authorizedCompanies.find((c) => c.id === rev.companyId)?.tradeName ?? '—'}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
                      {formatDateDisplay(rev.competenceDate, settings.dateFormat)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-mono-tabular text-slate-900 dark:text-slate-100">
                      {formatCurrencyBRL(rev.expectedAmount)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatCurrencyBRL(rev.receivedAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold capitalize ${
                          rev.status === 'recebida'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : rev.status === 'pendente'
                              ? 'text-amber-700 dark:text-amber-400'
                              : rev.status === 'parcial'
                                ? 'text-blue-700 dark:text-blue-400'
                                : 'text-slate-400'
                        }`}
                      >
                        {rev.status}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {rev.status !== 'recebida' && rev.status !== 'cancelada' && (
                            <button
                              type="button"
                              onClick={() => void markRevenueReceived(rev.id, true)}
                              title="Marcar como recebida"
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 dark:border-emerald-800 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Receber
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteRevenue(rev.id)}
                            title="Remover receita"
                            className="rounded p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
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
