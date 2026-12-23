import React, { useMemo, useState } from 'react';
import { Paperclip, Plus, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { ObligationCategory, ObligationStatus } from '../types/erp';
import {
  formatCurrencyBRL,
  formatDateDisplay,
  getGraduatedAlert,
  OBLIGATION_CATEGORY_LABELS,
  todayIsoDate,
} from '../utils/erpLogic';

export const ObligationsView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    obligations,
    saveObligation,
    deleteObligation,
    hasModuleEdit,
    settings,
  } = useErp();

  const canEdit = hasModuleEdit('obrigacoes');
  const [catFilter, setCatFilter] = useState<'todas' | ObligationCategory>('todas');
  const [showForm, setShowForm] = useState(false);

  const [companyId, setCompanyId] = useState(
    activeSingleCompany?.id || authorizedCompanies[0]?.id || '',
  );
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ObligationCategory>('aluguel');
  const [counterparty, setCounterparty] = useState('');
  const [amount, setAmount] = useState('');
  const [startDate, setStartDate] = useState(() => todayIsoDate());
  const [dueDate, setDueDate] = useState(() => todayIsoDate());
  const [status, setStatus] = useState<ObligationStatus>('vigente');
  const [attachmentName, setAttachmentName] = useState('');
  const [notes, setNotes] = useState('');

  const scopedObligations = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    return obligations
      .filter((o) => !o.deleted && idSet.has(o.companyId))
      .filter((o) => (catFilter === 'todas' ? true : o.category === catFilter))
      .map((o) => ({ item: o, alert: getGraduatedAlert(o.dueDate) }))
      .sort((a, b) => a.alert.daysRemaining - b.alert.daysRemaining);
  }, [obligations, effectiveCompanyIds, catFilter]);

  const totalMonthlyValue = useMemo(
    () =>
      scopedObligations
        .filter(({ item }) => item.status !== 'encerrado')
        .reduce((acc, { item }) => acc + item.amount, 0),
    [scopedObligations],
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetCompany = activeSingleCompany?.id || companyId || authorizedCompanies[0]?.id;
    if (!targetCompany || !title.trim()) return;

    await saveObligation({
      companyId: targetCompany,
      title: title.trim(),
      category,
      counterparty: counterparty.trim() || 'Contraparte não informada',
      amount: Number(amount) || 0,
      startDate,
      dueDate,
      status,
      attachmentName: attachmentName || undefined,
      notes: notes.trim(),
    });

    setShowForm(false);
    setTitle('');
    setCounterparty('');
    setAmount('');
    setAttachmentName('');
    setNotes('');
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Contratos e Obrigações
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Controle de contratos de aluguel, fornecedores, serviços, seguros, licenças e taxas com
            alertas de renovação por empresa.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setShowForm((v) => !v);
              setCompanyId(activeSingleCompany?.id || authorizedCompanies[0]?.id || '');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Novo Contrato / Obrigação
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Contratos Vigentes</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {scopedObligations.filter(({ item }) => item.status !== 'encerrado').length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Valor Comprometido Ativo</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-blue-900 dark:text-blue-300">
            {formatCurrencyBRL(totalMonthlyValue)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Renovação em até 30 dias</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-amber-700 dark:text-amber-400">
            {
              scopedObligations.filter(
                ({ item, alert }) => item.status !== 'encerrado' && alert.daysRemaining <= 30,
              ).length
            }
          </div>
        </div>
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Cadastrar Contrato ou Obrigação
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Título *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Contrato de Locação Comercial"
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
                onChange={(e) => setCategory(e.target.value as ObligationCategory)}
                className={inputClass}
              >
                {(Object.keys(OBLIGATION_CATEGORY_LABELS) as ObligationCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {OBLIGATION_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Contraparte / Fornecedor
              </label>
              <input
                type="text"
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Valor (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Situação
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ObligationStatus)}
                className={inputClass}
              >
                <option value="vigente">Vigente</option>
                <option value="em_renovacao">Em renovação</option>
                <option value="encerrado">Encerrado</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Início da Vigência *
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Vencimento / Renovação *
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Anexo
              </label>
              <input
                type="file"
                onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
                className="w-full text-xs text-slate-600 dark:text-slate-300"
              />
            </div>
            <div>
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
              Salvar Obrigação
            </button>
          </div>
        </form>
      )}

      <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setCatFilter('todas')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium ${
            catFilter === 'todas'
              ? 'bg-blue-800 text-white'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Todas
        </button>
        {(Object.keys(OBLIGATION_CATEGORY_LABELS) as ObligationCategory[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setCatFilter(k)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              catFilter === k
                ? 'bg-blue-800 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {OBLIGATION_CATEGORY_LABELS[k]}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Contrato / Obrigação</th>
                <th className="py-3 px-4 font-semibold">Empresa</th>
                <th className="py-3 px-4 font-semibold">Vigência</th>
                <th className="py-3 px-4 font-semibold text-right">Valor</th>
                <th className="py-3 px-4 font-semibold">Renovação</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedObligations.map(({ item, alert }) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                      {item.title}
                      {item.attachmentName && <Paperclip className="h-3 w-3 text-slate-400" />}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {OBLIGATION_CATEGORY_LABELS[item.category]} · {item.counterparty}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                    {authorizedCompanies.find((c) => c.id === item.companyId)?.tradeName ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
                    {formatDateDisplay(item.startDate, settings.dateFormat)} →{' '}
                    {formatDateDisplay(item.dueDate, settings.dateFormat)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs font-semibold text-slate-900 dark:text-white">
                    {formatCurrencyBRL(item.amount)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs font-semibold font-mono-tabular ${
                        alert.level === 'vencido' || alert.level === '7d'
                          ? 'text-red-600 dark:text-red-400'
                          : alert.level === '15d' || alert.level === '30d'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {alert.label}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteObligation(item.id)}
                        title="Arquivar obrigação"
                        className="rounded p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
