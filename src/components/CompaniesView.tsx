import React, { useMemo, useState } from 'react';
import {
  FileText,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Search,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Company } from '../types/erp';
import { filterCompaniesBySearch, TAX_REGIME_LABELS } from '../utils/erpLogic';
import { BrandMark } from './BrandMark';

interface CompaniesViewProps {
  onAddCompany: () => void;
  onEditCompany: (company: Company) => void;
}

export const CompaniesView: React.FC<CompaniesViewProps> = ({
  onAddCompany,
  onEditCompany,
}) => {
  const {
    authorizedCompanies,
    toggleCompanyStatus,
    setScope,
    openReportForCompany,
    hasModuleEdit,
  } = useErp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todas' | 'ativa' | 'suspensa'>('todas');
  const [confirmSuspendId, setConfirmSuspendId] = useState<string | null>(null);

  const canEdit = hasModuleEdit('empresas');

  const filtered = useMemo(() => {
    const byQuery = filterCompaniesBySearch(authorizedCompanies, search);
    if (statusFilter === 'todas') return byQuery;
    return byQuery.filter((c) => c.status === statusFilter);
  }, [authorizedCompanies, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Empresas Cadastradas
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Cada empresa opera com cadastro fiscal, responsável técnico (CRF), logotipo próprio e
            histórico preservado sem limite fixo.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={onAddCompany}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            NOVA EMPRESA
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome fantasia, razão social, cidade ou CNPJ..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
          {(['todas', 'ativa', 'suspensa'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {st === 'todas' ? `Todas (${authorizedCompanies.length})` : st === 'ativa' ? 'Ativas' : 'Suspensas'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Empresa & Logotipo</th>
                <th className="py-3 px-4 font-semibold">CNPJ & Regime</th>
                <th className="py-3 px-4 font-semibold">Responsável Técnico</th>
                <th className="py-3 px-4 font-semibold">Localização & Contato</th>
                <th className="py-3 px-4 font-semibold">Situação</th>
                <th className="py-3 px-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Nenhuma empresa encontrada com os filtros atuais.
                  </td>
                </tr>
              ) : (
                filtered.map((company) => (
                  <tr
                    key={company.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <BrandMark
                          logoDataUrl={company.logoDataUrl}
                          logoFit={company.logoFit}
                          label={company.tradeName}
                          size="md"
                        />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setScope({ mode: 'single', companyId: company.id })}
                            className="font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 text-left truncate block max-w-[240px]"
                          >
                            {company.tradeName}
                          </button>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                            {company.legalName}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono-tabular text-xs font-medium text-slate-900 dark:text-slate-100">
                        {company.cnpj}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {TAX_REGIME_LABELS[company.taxRegime]}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        {company.technicalResponsibleName || 'Não informado'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                        {company.crfNumber ? `CRF-${company.crfState} ${company.crfNumber}` : 'CRF não informado'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-xs text-slate-900 dark:text-slate-100">
                        {company.city}/{company.state}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {company.whatsapp || company.phone || company.email || '—'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          company.status === 'ativa'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {company.status === 'ativa' ? 'Ativa' : 'Suspensa'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openReportForCompany(company.id)}
                          title="Relatório individual da empresa"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-blue-800 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Relatório
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditCompany(company)}
                              title="Editar empresa e logotipo"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Editar
                            </button>

                            {confirmSuspendId === company.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    void toggleCompanyStatus(
                                      company.id,
                                      company.status === 'ativa' ? 'suspensa' : 'ativa',
                                    );
                                    setConfirmSuspendId(null);
                                  }}
                                  className="rounded-md bg-red-600 px-2 py-1 text-xs font-semibold text-white hover:bg-red-700"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmSuspendId(null)}
                                  className="rounded-md border border-slate-300 dark:border-slate-600 px-2 py-1 text-xs text-slate-600 dark:text-slate-300"
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmSuspendId(company.id)}
                                title={
                                  company.status === 'ativa'
                                    ? 'Suspender empresa preservando histórico'
                                    : 'Reativar empresa'
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                {company.status === 'ativa' ? (
                                  <PauseCircle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                ) : (
                                  <PlayCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                )}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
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
