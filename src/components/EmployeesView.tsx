import React, { useMemo, useState } from 'react';
import { CalendarClock, DollarSign, Info, Plus, Users } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { ContractType, EmployeePaymentType, EmployeeStatus } from '../types/erp';
import {
  EMPLOYEE_PAYMENT_LABELS,
  formatCpf,
  formatCurrencyBRL,
  formatDateDisplay,
  getDaysUntil,
  isValidCpf,
  todayIsoDate,
} from '../utils/erpLogic';

export const EmployeesView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    employees,
    employeePayments,
    saveEmployee,
    saveEmployeePayment,
    hasModuleEdit,
    settings,
    notify,
  } = useErp();

  const canEdit = hasModuleEdit('funcionarios');
  const [subTab, setSubTab] = useState<'equipe' | 'pagamentos'>('equipe');
  const [showEmpForm, setShowEmpForm] = useState(false);
  const [showPayForm, setShowPayForm] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('todos');

  // Employee form
  const [empCompanyId, setEmpCompanyId] = useState(
    activeSingleCompany?.id || authorizedCompanies[0]?.id || '',
  );
  const [fullName, setFullName] = useState('');
  const [cpf, setCpf] = useState('');
  const [rg, setRg] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [admissionDate, setAdmissionDate] = useState(() => todayIsoDate());
  const [baseSalary, setBaseSalary] = useState('');
  const [contractType, setContractType] = useState<ContractType>('clt');
  const [workSchedule, setWorkSchedule] = useState('Seg a Sex 08h–17h');
  const [nextVacationDate, setNextVacationDate] = useState('');
  const [status, setStatus] = useState<EmployeeStatus>('ativo');

  // Payment form
  const [payEmployeeId, setPayEmployeeId] = useState('');
  const [paymentType, setPaymentType] = useState<EmployeePaymentType>('salario');
  const [referenceMonth, setReferenceMonth] = useState(() => todayIsoDate().slice(0, 7));
  const [paymentDate, setPaymentDate] = useState(() => todayIsoDate());
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payAttachment, setPayAttachment] = useState('');

  const scopedEmployees = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    return employees
      .filter((e) => idSet.has(e.companyId))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [employees, effectiveCompanyIds]);

  const scopedPayments = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    return employeePayments
      .filter((p) => idSet.has(p.companyId))
      .filter((p) => (selectedEmpId === 'todos' ? true : p.employeeId === selectedEmpId))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [employeePayments, effectiveCompanyIds, selectedEmpId]);

  const upcomingVacations = useMemo(
    () =>
      scopedEmployees
        .filter((e) => e.status === 'ativo' && e.nextVacationDate)
        .map((e) => ({ emp: e, days: getDaysUntil(e.nextVacationDate) }))
        .filter((item) => item.days >= 0 && item.days <= 60)
        .sort((a, b) => a.days - b.days),
    [scopedEmployees],
  );

  const payrollTotal = useMemo(
    () =>
      scopedEmployees
        .filter((e) => e.status !== 'desligado')
        .reduce((acc, e) => acc + e.baseSalary, 0),
    [scopedEmployees],
  );

  const paymentsTotal = useMemo(
    () =>
      scopedPayments.reduce(
        (acc, p) => (p.paymentType === 'desconto' ? acc - p.amount : acc + p.amount),
        0,
      ),
    [scopedPayments],
  );

  const handleSaveEmployee = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetCompany = activeSingleCompany?.id || empCompanyId || authorizedCompanies[0]?.id;
    if (!targetCompany || !fullName.trim()) return;
    if (!isValidCpf(cpf)) {
      notify('CPF do funcionário inválido.', 'error');
      return;
    }

    await saveEmployee({
      companyId: targetCompany,
      fullName: fullName.trim(),
      cpf: formatCpf(cpf),
      rg: rg.trim(),
      birthDate,
      address: address.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      email: email.trim(),
      roleTitle: roleTitle.trim(),
      admissionDate,
      baseSalary: Number(baseSalary) || 0,
      contractType,
      workSchedule: workSchedule.trim(),
      nextVacationDate,
      terminationDate: '',
      status,
    });

    setShowEmpForm(false);
    setFullName('');
    setCpf('');
    setRg('');
    setRoleTitle('');
    setBaseSalary('');
  };

  const handleSavePayment = async (event: React.FormEvent) => {
    event.preventDefault();
    const emp = scopedEmployees.find((e) => e.id === (payEmployeeId || scopedEmployees[0]?.id));
    if (!emp) {
      notify('Cadastre um funcionário antes de lançar pagamentos.', 'warning');
      return;
    }

    await saveEmployeePayment({
      companyId: emp.companyId,
      employeeId: emp.id,
      paymentType,
      referenceMonth,
      paymentDate,
      amount: Number(payAmount) || 0,
      notes: payNotes.trim(),
      attachmentName: payAttachment || undefined,
    });

    setShowPayForm(false);
    setPayAmount('');
    setPayNotes('');
    setPayAttachment('');
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Funcionários e Histórico de Pagamentos
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Gestão de colaboradores vinculados por empresa, alertas de férias e registro
            administrativo de pagamentos e recibos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setSubTab('equipe')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                subTab === 'equipe'
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Equipe ({scopedEmployees.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('pagamentos')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                subTab === 'pagamentos'
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <DollarSign className="h-3.5 w-3.5" />
              Pagamentos ({scopedPayments.length})
            </button>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                if (subTab === 'equipe') {
                  setShowEmpForm((v) => !v);
                  setEmpCompanyId(activeSingleCompany?.id || authorizedCompanies[0]?.id || '');
                } else {
                  setShowPayForm((v) => !v);
                  setPayEmployeeId(scopedEmployees[0]?.id || '');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              {subTab === 'equipe' ? 'Novo Funcionário' : 'Registrar Pagamento'}
            </button>
          )}
        </div>
      </div>

      {/* KPIs & Vacation Alerts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Colaboradores Ativos</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {scopedEmployees.filter((e) => e.status !== 'desligado').length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Soma Salários-Base</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-blue-900 dark:text-blue-300">
            {formatCurrencyBRL(payrollTotal)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Férias nos Próximos 60d</div>
          <div className="mt-1 text-xl font-bold font-mono-tabular text-amber-700 dark:text-amber-400">
            {upcomingVacations.length}
          </div>
          {upcomingVacations[0] && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Próx.: {upcomingVacations[0].emp.fullName} ({upcomingVacations[0].days}d)
            </div>
          )}
        </div>
      </div>

      {subTab === 'equipe' ? (
        <>
          {showEmpForm && canEdit && (
            <form
              onSubmit={(e) => void handleSaveEmployee(e)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Cadastrar Funcionário
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    CPF *
                  </label>
                  <input
                    type="text"
                    required
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    placeholder="000.000.000-00"
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    RG
                  </label>
                  <input
                    type="text"
                    value={rg}
                    onChange={(e) => setRg(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Empresa *
                  </label>
                  <select
                    value={activeSingleCompany?.id || empCompanyId}
                    disabled={Boolean(activeSingleCompany)}
                    onChange={(e) => setEmpCompanyId(e.target.value)}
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
                    Cargo *
                  </label>
                  <input
                    type="text"
                    required
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Ex.: Farmacêutico, Balconista"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Salário-Base (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    required
                    value={baseSalary}
                    onChange={(e) => setBaseSalary(e.target.value)}
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Contrato
                  </label>
                  <select
                    value={contractType}
                    onChange={(e) => setContractType(e.target.value as ContractType)}
                    className={inputClass}
                  >
                    <option value="clt">CLT</option>
                    <option value="pj">PJ</option>
                    <option value="estagio">Estágio</option>
                    <option value="temporario">Temporário</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Data de Admissão *
                  </label>
                  <input
                    type="date"
                    required
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nascimento
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Previsão de Férias
                  </label>
                  <input
                    type="date"
                    value={nextVacationDate}
                    onChange={(e) => setNextVacationDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Situação
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EmployeeStatus)}
                    className={inputClass}
                  >
                    <option value="ativo">Ativo</option>
                    <option value="ferias">Férias</option>
                    <option value="afastado">Afastado</option>
                    <option value="desligado">Desligado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Telefone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={whatsapp || phone}
                    onChange={(e) => {
                      setWhatsapp(e.target.value);
                      setPhone(e.target.value);
                    }}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jornada
                  </label>
                  <input
                    type="text"
                    value={workSchedule}
                    onChange={(e) => setWorkSchedule(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Endereço
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEmpForm(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Salvar Funcionário
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Colaborador & Cargo</th>
                    <th className="py-3 px-4 font-semibold">Empresa</th>
                    <th className="py-3 px-4 font-semibold">Contrato & Admissão</th>
                    <th className="py-3 px-4 font-semibold text-right">Salário-Base</th>
                    <th className="py-3 px-4 font-semibold">Próx. Férias</th>
                    <th className="py-3 px-4 font-semibold text-right">Pagamentos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {scopedEmployees.map((emp) => {
                    const vacDays = emp.nextVacationDate ? getDaysUntil(emp.nextVacationDate) : null;
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-xs text-slate-900 dark:text-white">
                            {emp.fullName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {emp.roleTitle} · CPF <span className="font-mono-tabular">{emp.cpf}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                          {authorizedCompanies.find((c) => c.id === emp.companyId)?.tradeName ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                          <span className="uppercase font-semibold">{emp.contractType}</span> ·{' '}
                          <span className="font-mono-tabular">
                            {formatDateDisplay(emp.admissionDate, settings.dateFormat)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-xs font-semibold text-slate-900 dark:text-white">
                          {formatCurrencyBRL(emp.baseSalary)}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {emp.nextVacationDate ? (
                            <span
                              className={`inline-flex items-center gap-1 font-mono-tabular ${
                                vacDays !== null && vacDays <= 30
                                  ? 'font-semibold text-amber-700 dark:text-amber-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              <CalendarClock className="h-3.5 w-3.5" />
                              {formatDateDisplay(emp.nextVacationDate, settings.dateFormat)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEmpId(emp.id);
                              setSubTab('pagamentos');
                            }}
                            className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            Ver histórico
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-700 dark:text-blue-400" />
            <span>
              <strong>Controle Administrativo Interno:</strong> este histórico apoia o acompanhamento
              de salários, adiantamentos, comissões, férias, 13º e recibos, não substituindo o
              eSocial nem o fechamento oficial da folha contábil.
            </span>
          </div>

          {showPayForm && canEdit && (
            <form
              onSubmit={(e) => void handleSavePayment(e)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Registrar Lançamento de Pagamento
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Funcionário *
                  </label>
                  <select
                    value={payEmployeeId || scopedEmployees[0]?.id || ''}
                    onChange={(e) => setPayEmployeeId(e.target.value)}
                    className={inputClass}
                  >
                    {scopedEmployees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.fullName} —{' '}
                        {authorizedCompanies.find((c) => c.id === e.companyId)?.tradeName ?? ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Pagamento *
                  </label>
                  <select
                    value={paymentType}
                    onChange={(e) => setPaymentType(e.target.value as EmployeePaymentType)}
                    className={inputClass}
                  >
                    {(Object.keys(EMPLOYEE_PAYMENT_LABELS) as EmployeePaymentType[]).map((k) => (
                      <option key={k} value={k}>
                        {EMPLOYEE_PAYMENT_LABELS[k]}
                      </option>
                    ))}
                  </select>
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
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Mês de Referência *
                  </label>
                  <input
                    type="month"
                    required
                    value={referenceMonth}
                    onChange={(e) => setReferenceMonth(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Data do Pagamento *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Recibo / Comprovante
                  </label>
                  <input
                    type="file"
                    onChange={(e) => setPayAttachment(e.target.files?.[0]?.name || '')}
                    className="w-full text-xs text-slate-600 dark:text-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Observações
                  </label>
                  <input
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPayForm(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Salvar Lançamento
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
            >
              <option value="todos">Todos os funcionários do escopo</option>
              {scopedEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName}
                </option>
              ))}
            </select>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-mono-tabular">
              Total líquido listado: {formatCurrencyBRL(paymentsTotal)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Funcionário</th>
                    <th className="py-3 px-4 font-semibold">Tipo</th>
                    <th className="py-3 px-4 font-semibold">Competência</th>
                    <th className="py-3 px-4 font-semibold">Pagamento</th>
                    <th className="py-3 px-4 font-semibold text-right">Valor</th>
                    <th className="py-3 px-4 font-semibold">Comprovante / Obs.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {scopedPayments.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 text-xs font-semibold text-slate-900 dark:text-white">
                        {employees.find((e) => e.id === pay.employeeId)?.fullName ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {EMPLOYEE_PAYMENT_LABELS[pay.paymentType]}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
                        {pay.referenceMonth}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
                        {formatDateDisplay(pay.paymentDate, settings.dateFormat)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-tabular text-xs font-semibold ${
                          pay.paymentType === 'desconto'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {pay.paymentType === 'desconto' ? '− ' : ''}
                        {formatCurrencyBRL(pay.amount)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                        {pay.attachmentName ? `${pay.attachmentName} · ` : ''}
                        {pay.notes || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
