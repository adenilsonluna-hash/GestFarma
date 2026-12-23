import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Repeat, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { ExpenseStatus, Periodicity } from '../types/erp';
import {
  formatCurrencyBRL,
  formatDateDisplay,
  getDaysUntil,
  PERIODICITY_LABELS,
  todayIsoDate,
} from '../utils/erpLogic';

export const ExpensesView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    expenses,
    saveExpense,
    markExpensePaid,
    deleteExpense,
    hasModuleEdit,
    settings,
  } = useErp();

  const canEdit = hasModuleEdit('despesas');
  const [statusFilter, setStatusFilter] = useState<'todas' | ExpenseStatus>('todas');
  const [categoryFilter, setCategoryFilter] = useState<string>('todas');
  const [showForm, setShowForm] = useState(false);

  const [companyId, setCompanyId] = useState(
    activeSingleCompany?.id || authorizedCompanies[0]?.id || '',
  );
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(settings.expenseCategories[0] || 'Outras despesas');
  const [beneficiary, setBeneficiary] = useState('');
  const [periodicity, setPeriodicity] = useState<Periodicity>('mensal');
  const [expectedAmount, setExpectedAmount] = useState('');
  const [competenceDate, setCompetenceDate] = useState(() => todayIsoDate());
  const [dueDate, setDueDate] = useState(() => todayIsoDate());
  const [paymentMethod, setPaymentMethod] = useState('Boleto');
  const [status, setStatus] = useState<ExpenseStatus>('pendente');
  const [recurring, setRecurring] = useState(true);
  const [notes, setNotes] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  const scopedExpenses = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    return expenses
      .filter((e) => !e.deleted && idSet.has(e.companyId))
      .filter((e) => (statusFilter === 'todas' ? true : e.status === statusFilter))
      .filter((e) => (categoryFilter === 'todas' ? true : e.category === categoryFilter))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [expenses, effectiveCompanyIds, statusFilter, categoryFilter]);

  const totals = useMemo(() => {
    const paid = scopedExpenses.reduce((acc, e) => acc + e.paidAmount, 0);
    const pending = scopedExpenses
      .filter((e) => e.status === 'pendente' || e.status === 'vencida')
      .reduce((acc, e) => acc + Math.max(0, e.expectedAmount - e.paidAmount), 0);
    const overdue = scopedExpenses
      .filter((e) => e.status === 'vencida' || (e.status === 'pendente' && getDaysUntil(e.dueDate) < 0))
      .reduce((acc, e) => acc + Math.max(0, e.expectedAmount - e.paidAmount), 0);
    return { paid, pending, overdue };
  }, [scopedExpenses]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetCompany = activeSingleCompany?.id || companyId || authorizedCompanies[0]?.id;
    if (!targetCompany || !description.trim()) return;
    const exp = Number(expectedAmount) || 0;

    await saveExpense({
      companyId: targetCompany,
      description: description.trim(),
      category,
      beneficiary: beneficiary.trim() || 'Beneficiário não informado',
      periodicity,
      expectedAmount: exp,
      paidAmount: status === 'paga' ? exp : 0,
      competenceDate,
      dueDate,
      paymentDate: status === 'paga' ? todayIsoDate() : '',
      paymentMethod,
      status,
      recurring: periodicity !== 'avulsa' && recurring,
      notes: notes.trim(),
      attachmentName: attachmentName || undefined,
    });

    setShowForm(false);
    setDescription('');
    setBeneficiary('');
    setExpectedAmount('');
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
            Despesas
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Controle de contas a pagar, categorias operacionais, vencimentos e recorrência
            automática por empresa.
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
            Nova Despesa
          </button>
        )}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Despesas Pagas</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {formatCurrencyBRL(totals.paid)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pendentes / A Pagar</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-amber-700 dark:text-amber-400">
            {formatCurrencyBRL(totals.pending)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Em Atraso / Vencidas</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-red-600 dark:text-red-400">
            {formatCurrencyBRL(totals.overdue)}
          </div>
        </div>
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Cadastrar Despesa</h2>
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
                placeholder="Ex.: Aluguel imóvel comercial"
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
                Categoria *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {settings.expenseCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Beneficiário / Fornecedor
              </label>
              <input
                type="text"
                value={beneficiary}
                onChange={(e) => setBeneficiary(e.target.value)}
                placeholder="Nome ou razão social"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Valor (R$) *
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
                Situação
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ExpenseStatus)}
                className={inputClass}
              >
                <option value="pendente">Pendente</option>
                <option value="paga">Paga</option>
                <option value="vencida">Vencida</option>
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
                Vencimento *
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
                Forma de Pagamento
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
                Gerar próxima recorrência ao pagar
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
              Salvar Despesa
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
          {(['todas', 'paga', 'pendente', 'vencida', 'cancelada'] as const).map((st) => (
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

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
        >
          <option value="todas">Todas as categorias</option>
          {settings.expenseCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Despesa & Beneficiário</th>
                <th className="py-3 px-4 font-semibold">Empresa</th>
                <th className="py-3 px-4 font-semibold">Vencimento</th>
                <th className="py-3 px-4 font-semibold text-right">Previsto</th>
                <th className="py-3 px-4 font-semibold text-right">Pago</th>
                <th className="py-3 px-4 font-semibold">Situação</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedExpenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Nenhuma despesa encontrada.
                  </td>
                </tr>
              ) : (
                scopedExpenses.map((exp) => {
                  const isLate = exp.status === 'vencida' || (exp.status === 'pendente' && getDaysUntil(exp.dueDate) < 0);
                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                          {exp.description}
                          {exp.recurring && (
                            <Repeat className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {exp.category} · {exp.beneficiary} · {PERIODICITY_LABELS[exp.periodicity]}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {authorizedCompanies.find((c) => c.id === exp.companyId)?.tradeName ?? '—'}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-mono-tabular ${
                          isLate
                            ? 'font-bold text-red-600 dark:text-red-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {formatDateDisplay(exp.dueDate, settings.dateFormat)}
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono-tabular text-slate-900 dark:text-slate-100">
                        {formatCurrencyBRL(exp.expectedAmount)}
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
                        {formatCurrencyBRL(exp.paidAmount)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold capitalize ${
                            exp.status === 'paga'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : isLate
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {isLate && exp.status === 'pendente' ? 'Vencida' : exp.status}
                        </span>
                      </td>
                      {canEdit && (
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {exp.status !== 'paga' && exp.status !== 'cancelada' && (
                              <button
                                type="button"
                                onClick={() => void markExpensePaid(exp.id, true)}
                                className="inline-flex items-center gap-1 rounded-md border border-blue-200 dark:border-blue-800 px-2 py-1 text-[11px] font-semibold text-blue-800 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Pagar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void deleteExpense(exp.id)}
                              title="Remover despesa"
                              className="rounded p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
