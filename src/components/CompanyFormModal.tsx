import React, { useEffect, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Company, LogoFit, TaxRegime } from '../types/erp';
import {
  compressLogoImageFile,
  formatCnpj,
  formatCpf,
  isValidCnpj,
  isValidCpf,
  TAX_REGIME_LABELS,
} from '../utils/erpLogic';
import { BrandMark } from './BrandMark';

interface CompanyFormModalProps {
  open: boolean;
  editingCompany?: Company | null;
  onClose: () => void;
}

const EMPTY_FORM = {
  tradeName: '',
  legalName: '',
  cnpj: '',
  stateRegistration: '',
  municipalRegistration: '',
  primaryCnae: '4771-7/01 - Comércio varejista de produtos farmacêuticos sem manipulação',
  secondaryCnaes: '',
  taxRegime: 'simples_nacional' as TaxRegime,
  openingDate: '',
  address: '',
  city: '',
  state: 'SP',
  zipCode: '',
  phone: '',
  whatsapp: '',
  email: '',
  legalResponsibleName: '',
  legalResponsibleCpf: '',
  technicalResponsibleName: '',
  technicalResponsibleCpf: '',
  crfNumber: '',
  crfState: 'SP',
  rtStartDate: '',
  logoDataUrl: '',
  logoFit: 'contain' as LogoFit,
  status: 'ativa' as 'ativa' | 'suspensa',
};

export const CompanyFormModal: React.FC<CompanyFormModalProps> = ({
  open,
  editingCompany,
  onClose,
}) => {
  const { saveCompany, companies } = useErp();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingCompany) {
      setForm({
        tradeName: editingCompany.tradeName,
        legalName: editingCompany.legalName,
        cnpj: editingCompany.cnpj,
        stateRegistration: editingCompany.stateRegistration,
        municipalRegistration: editingCompany.municipalRegistration,
        primaryCnae: editingCompany.primaryCnae,
        secondaryCnaes: editingCompany.secondaryCnaes,
        taxRegime: editingCompany.taxRegime,
        openingDate: editingCompany.openingDate,
        address: editingCompany.address,
        city: editingCompany.city,
        state: editingCompany.state,
        zipCode: editingCompany.zipCode,
        phone: editingCompany.phone,
        whatsapp: editingCompany.whatsapp,
        email: editingCompany.email,
        legalResponsibleName: editingCompany.legalResponsibleName,
        legalResponsibleCpf: editingCompany.legalResponsibleCpf,
        technicalResponsibleName: editingCompany.technicalResponsibleName,
        technicalResponsibleCpf: editingCompany.technicalResponsibleCpf,
        crfNumber: editingCompany.crfNumber,
        crfState: editingCompany.crfState,
        rtStartDate: editingCompany.rtStartDate,
        logoDataUrl: editingCompany.logoDataUrl ?? '',
        logoFit: editingCompany.logoFit ?? 'contain',
        status: editingCompany.status,
      });
    } else {
      const nextNum = String(companies.length + 1).padStart(2, '0');
      setForm({
        ...EMPTY_FORM,
        tradeName: `Empresa ${nextNum} · `,
      });
    }
  }, [open, editingCompany, companies.length]);

  if (!open) return null;

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressLogoImageFile(file);
      setForm((prev) => ({ ...prev, logoDataUrl: compressed }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar logotipo.');
    }
    event.target.value = '';
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (form.tradeName.trim().length < 2 || form.legalName.trim().length < 2) {
      setError('Informe o nome fantasia e a razão social da empresa.');
      return;
    }
    const formattedCnpj = formatCnpj(form.cnpj);
    if (!isValidCnpj(formattedCnpj)) {
      setError('CNPJ inválido. Informe um CNPJ válido com 14 dígitos.');
      return;
    }
    if (form.legalResponsibleCpf && !isValidCpf(form.legalResponsibleCpf)) {
      setError('CPF do responsável legal inválido.');
      return;
    }
    if (form.technicalResponsibleCpf && !isValidCpf(form.technicalResponsibleCpf)) {
      setError('CPF do responsável técnico farmacêutico inválido.');
      return;
    }
    const uf = form.state.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(uf)) {
      setError('Informe a UF com 2 letras maiúsculas (ex.: SP).');
      return;
    }

    setSaving(true);
    try {
      await saveCompany(
        {
          ...form,
          tradeName: form.tradeName.trim(),
          legalName: form.legalName.trim(),
          cnpj: formattedCnpj,
          state: uf,
          crfState: (form.crfState || uf).trim().toUpperCase().slice(0, 2),
          legalResponsibleCpf: form.legalResponsibleCpf ? formatCpf(form.legalResponsibleCpf) : '',
          technicalResponsibleCpf: form.technicalResponsibleCpf
            ? formatCpf(form.technicalResponsibleCpf)
            : '',
          logoDataUrl: form.logoDataUrl || undefined,
        },
        editingCompany?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a empresa.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editingCompany ? 'Editar Empresa Cadastrada' : 'Cadastrar Nova Empresa'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cadastro individualizado sem limite de empresas, com logotipo próprio e dados regulatórios.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-6">
          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Logotipo Individual da Empresa */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <BrandMark
                  logoDataUrl={form.logoDataUrl || undefined}
                  logoFit={form.logoFit}
                  label={form.tradeName || 'Prévia do logotipo'}
                  size="lg"
                />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Logotipo Individual da Empresa
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Envie PNG, JPG, WEBP ou SVG. Exibido no seletor, painel individual e relatórios PDF.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors">
                      <ImagePlus className="h-3.5 w-3.5" />
                      {form.logoDataUrl ? 'Substituir logotipo' : 'Enviar logotipo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={(e) => void handleLogoUpload(e)}
                        className="hidden"
                      />
                    </label>
                    {form.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, logoDataUrl: '' }))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remover
                      </button>
                    )}
                    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, logoFit: 'contain' }))}
                        className={`px-2 py-1 rounded ${form.logoFit === 'contain' ? 'bg-blue-800 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                      >
                        Ajustar inteiro
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, logoFit: 'cover' }))}
                        className={`px-2 py-1 rounded ${form.logoFit === 'cover' ? 'bg-blue-800 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                      >
                        Preencher quadro
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Prévia de aplicação no cabeçalho de relatório */}
              <div className="sm:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
                  Prévia em relatórios e painel
                </div>
                <div className="flex items-center gap-2">
                  <BrandMark
                    logoDataUrl={form.logoDataUrl || undefined}
                    logoFit={form.logoFit}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {form.tradeName || 'Nome Fantasia da Empresa'}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                      {form.cnpj || '00.000.000/0001-00'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Identificação Fiscal */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
              Identificação e Dados Fiscais
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2 lg:col-span-2">
                <label className={labelClass}>Nome Fantasia *</label>
                <input
                  type="text"
                  required
                  value={form.tradeName}
                  onChange={(e) => setForm((p) => ({ ...p, tradeName: e.target.value }))}
                  placeholder="Ex.: Empresa 04 · Farmácia Nova Esperança"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>CNPJ *</label>
                <input
                  type="text"
                  required
                  value={form.cnpj}
                  onChange={(e) => setForm((p) => ({ ...p, cnpj: formatCnpj(e.target.value) }))}
                  placeholder="00.000.000/0001-00"
                  className={`${inputClass} font-mono-tabular`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Razão Social *</label>
                <input
                  type="text"
                  required
                  value={form.legalName}
                  onChange={(e) => setForm((p) => ({ ...p, legalName: e.target.value }))}
                  placeholder="Razão social conforme cartão CNPJ"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Regime Tributário *</label>
                <select
                  value={form.taxRegime}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, taxRegime: e.target.value as TaxRegime }))
                  }
                  className={inputClass}
                >
                  {(Object.keys(TAX_REGIME_LABELS) as TaxRegime[]).map((key) => (
                    <option key={key} value={key}>
                      {TAX_REGIME_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Inscrição Estadual</label>
                <input
                  type="text"
                  value={form.stateRegistration}
                  onChange={(e) => setForm((p) => ({ ...p, stateRegistration: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Inscrição Municipal</label>
                <input
                  type="text"
                  value={form.municipalRegistration}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, municipalRegistration: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Data de Abertura</label>
                <input
                  type="date"
                  value={form.openingDate}
                  onChange={(e) => setForm((p) => ({ ...p, openingDate: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-2">
                <label className={labelClass}>CNAE Principal</label>
                <input
                  type="text"
                  value={form.primaryCnae}
                  onChange={(e) => setForm((p) => ({ ...p, primaryCnae: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>CNAEs Secundários</label>
                <input
                  type="text"
                  value={form.secondaryCnaes}
                  onChange={(e) => setForm((p) => ({ ...p, secondaryCnaes: e.target.value }))}
                  placeholder="Opcional"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* Endereço e Contatos */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
              Endereço e Contatos
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2 lg:col-span-2">
                <label className={labelClass}>Endereço Completo *</label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Logradouro, número e bairro"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Cidade *</label>
                <input
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className={labelClass}>UF *</label>
                  <input
                    type="text"
                    required
                    maxLength={2}
                    value={form.state}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, state: e.target.value.toUpperCase() }))
                    }
                    className={inputClass}
                  />
                </div>
                <div className="col-span-2">
                  <label className={labelClass}>CEP</label>
                  <input
                    type="text"
                    value={form.zipCode}
                    onChange={(e) => setForm((p) => ({ ...p, zipCode: e.target.value }))}
                    placeholder="00000-000"
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Telefone</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>WhatsApp</label>
                <input
                  type="text"
                  value={form.whatsapp}
                  onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>E-mail</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* Responsável Legal & Responsável Técnico Farmacêutico */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
              Responsável Legal e Responsável Técnico (CRF)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2 lg:col-span-2">
                <label className={labelClass}>Responsável Legal</label>
                <input
                  type="text"
                  value={form.legalResponsibleName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, legalResponsibleName: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>CPF do Responsável Legal</label>
                <input
                  type="text"
                  value={form.legalResponsibleCpf}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, legalResponsibleCpf: formatCpf(e.target.value) }))
                  }
                  placeholder="000.000.000-00"
                  className={`${inputClass} font-mono-tabular`}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-2">
                <label className={labelClass}>Responsável Técnico Farmacêutico (RT)</label>
                <input
                  type="text"
                  value={form.technicalResponsibleName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, technicalResponsibleName: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>CPF do RT</label>
                <input
                  type="text"
                  value={form.technicalResponsibleCpf}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      technicalResponsibleCpf: formatCpf(e.target.value),
                    }))
                  }
                  placeholder="000.000.000-00"
                  className={`${inputClass} font-mono-tabular`}
                />
              </div>
              <div>
                <label className={labelClass}>Número CRF</label>
                <input
                  type="text"
                  value={form.crfNumber}
                  onChange={(e) => setForm((p) => ({ ...p, crfNumber: e.target.value }))}
                  className={`${inputClass} font-mono-tabular`}
                />
              </div>
              <div>
                <label className={labelClass}>UF do CRF</label>
                <input
                  type="text"
                  maxLength={2}
                  value={form.crfState}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, crfState: e.target.value.toUpperCase() }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Início da Responsabilidade Técnica</label>
                <input
                  type="date"
                  value={form.rtStartDate}
                  onChange={(e) => setForm((p) => ({ ...p, rtStartDate: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors"
            >
              {saving ? 'Salvando...' : editingCompany ? 'Salvar Alterações' : 'Cadastrar Empresa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
