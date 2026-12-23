import React, { useMemo, useState } from 'react';
import { Building2, Loader2, Plus, Search, Sparkles } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  findDuplicateSupplierByDocument,
  formatCnpj,
  isValidCnpj,
  stripDigits,
} from '../utils/erpLogic';

interface BrasilApiCnpjResponse {
  razao_social?: string;
  nome_fantasia?: string;
  descricao_situacao_cadastral?: string;
  cnae_fiscal_descricao?: string;
  cnae_fiscal?: number;
  logradouro?: string;
  numero?: string;
  bairro?: string;
  municipio?: string;
  uf?: string;
  ddd_telefone_1?: string;
  email?: string;
}

export const SuppliersView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    suppliers,
    saveSupplier,
    hasModuleEdit,
    notify,
  } = useErp();

  const canEdit = hasModuleEdit('fornecedores');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);

  const [document, setDocument] = useState('');
  const [legalName, setLegalName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [registrationStatus, setRegistrationStatus] = useState('ATIVA');
  const [cnae, setCnae] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState('Distribuidora de Medicamentos');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [servedCompanyIds, setServedCompanyIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  const duplicateSupplier = useMemo(
    () => findDuplicateSupplierByDocument(suppliers, document),
    [suppliers, document],
  );

  const scopedSuppliers = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    const q = search.trim().toLowerCase();
    return suppliers
      .filter((s) => s.servedCompanyIds.some((cid) => idSet.has(cid)))
      .filter((s) => {
        if (!q) return true;
        return (
          s.legalName.toLowerCase().includes(q) ||
          s.tradeName.toLowerCase().includes(q) ||
          s.document.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.legalName.localeCompare(b.legalName));
  }, [suppliers, effectiveCompanyIds, search]);

  const handleLookupCnpj = async () => {
    const digits = stripDigits(document);
    if (!isValidCnpj(digits)) {
      setLookupMessage('Informe um CNPJ válido com 14 dígitos para consultar.');
      return;
    }
    setLookingUp(true);
    setLookupMessage(null);
    try {
      const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`);
      if (!response.ok) {
        throw new Error(`Consulta retornou status ${response.status}`);
      }
      const data = (await response.json()) as BrasilApiCnpjResponse;
      if (data.razao_social) setLegalName(data.razao_social);
      if (data.nome_fantasia) setTradeName(data.nome_fantasia);
      if (data.descricao_situacao_cadastral) {
        setRegistrationStatus(data.descricao_situacao_cadastral);
      }
      if (data.cnae_fiscal_descricao) {
        setCnae(
          data.cnae_fiscal
            ? `${data.cnae_fiscal} - ${data.cnae_fiscal_descricao}`
            : data.cnae_fiscal_descricao,
        );
      }
      const addrParts = [data.logradouro, data.numero, data.bairro, data.municipio, data.uf].filter(
        Boolean,
      );
      if (addrParts.length > 0) setAddress(addrParts.join(', '));
      if (data.ddd_telefone_1) setPhone(data.ddd_telefone_1);
      if (data.email) setEmail(data.email);
      setLookupMessage('Dados oficiais preenchidos automaticamente via BrasilAPI (Receita Federal).');
    } catch {
      setLookupMessage(
        'Não foi possível consultar a BrasilAPI no momento. Preencha os dados manualmente.',
      );
    } finally {
      setLookingUp(false);
    }
  };

  const toggleCompany = (id: string) => {
    setServedCompanyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!legalName.trim() || !isValidCnpj(document)) {
      notify('Informe um CNPJ válido e a razão social do fornecedor.', 'error');
      return;
    }
    const targetIds =
      servedCompanyIds.length > 0
        ? servedCompanyIds
        : activeSingleCompany
          ? [activeSingleCompany.id]
          : authorizedCompanies.map((c) => c.id);

    if (duplicateSupplier) {
      await saveSupplier(
        {
          legalName: duplicateSupplier.legalName,
          tradeName: duplicateSupplier.tradeName,
          document: duplicateSupplier.document,
          registrationStatus: duplicateSupplier.registrationStatus,
          cnae: duplicateSupplier.cnae,
          address: duplicateSupplier.address,
          category: duplicateSupplier.category,
          contactName: duplicateSupplier.contactName,
          phone: duplicateSupplier.phone,
          email: duplicateSupplier.email,
          servedCompanyIds: Array.from(new Set([...duplicateSupplier.servedCompanyIds, ...targetIds])),
          notes: duplicateSupplier.notes,
          status: duplicateSupplier.status,
        },
        duplicateSupplier.id,
      );
      setShowForm(false);
      notify('Fornecedor já existente atualizado com novas empresas atendidas (sem duplicidade).');
      return;
    }

    await saveSupplier({
      legalName: legalName.trim(),
      tradeName: tradeName.trim() || legalName.trim(),
      document: formatCnpj(document),
      registrationStatus: registrationStatus.trim() || 'ATIVA',
      cnae: cnae.trim(),
      address: address.trim(),
      category: category.trim(),
      contactName: contactName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      servedCompanyIds: targetIds,
      notes: notes.trim(),
      status: 'ativo',
    });

    setShowForm(false);
    setDocument('');
    setLegalName('');
    setTradeName('');
    setCnae('');
    setAddress('');
    setContactName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setLookupMessage(null);
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Fornecedores
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Fornecedores compartilhados entre empresas sem duplicidade, com preenchimento automático
            via consulta oficial de CNPJ (BrasilAPI).
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setShowForm((v) => !v);
              setServedCompanyIds(
                activeSingleCompany
                  ? [activeSingleCompany.id]
                  : authorizedCompanies.map((c) => c.id),
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Novo Fornecedor
          </button>
        )}
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Cadastrar Fornecedor (com Consulta Automática de CNPJ)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                CNPJ *
              </label>
              <input
                type="text"
                required
                value={document}
                onChange={(e) => setDocument(formatCnpj(e.target.value))}
                placeholder="00.000.000/0001-00"
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="button"
                disabled={lookingUp}
                onClick={() => void handleLookupCnpj()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 disabled:opacity-50 px-3 py-2 text-xs font-semibold text-white"
              >
                {lookingUp ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Consultar CNPJ
              </button>
            </div>
            <div className="sm:col-span-5">
              {lookupMessage && (
                <p className="text-xs text-blue-800 dark:text-blue-300">{lookupMessage}</p>
              )}
              {duplicateSupplier && (
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  CNPJ já cadastrado ({duplicateSupplier.tradeName}). Ao salvar, as empresas
                  selecionadas serão vinculadas ao cadastro existente.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Razão Social *
              </label>
              <input
                type="text"
                required
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nome Fantasia
              </label>
              <input
                type="text"
                value={tradeName}
                onChange={(e) => setTradeName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Situação Cadastral
              </label>
              <input
                type="text"
                value={registrationStatus}
                onChange={(e) => setRegistrationStatus(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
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
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                CNAE Principal
              </label>
              <input
                type="text"
                value={cnae}
                onChange={(e) => setCnae(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Categoria
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Contato Comercial
              </label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Telefone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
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

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Empresas Atendidas
              </label>
              <div className="flex flex-wrap gap-2">
                {authorizedCompanies.map((c) => {
                  const checked = servedCompanyIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCompany(c.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        checked
                          ? 'border-blue-700 bg-blue-800 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      {c.tradeName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Observações e Condições Comerciais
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
              Salvar Fornecedor
            </button>
          </div>
        </form>
      )}

      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar fornecedor por razão social, nome fantasia, CNPJ ou categoria..."
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
        />
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Fornecedor</th>
                <th className="py-3 px-4 font-semibold">CNPJ & Situação</th>
                <th className="py-3 px-4 font-semibold">Contato</th>
                <th className="py-3 px-4 font-semibold">Empresas Atendidas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedSuppliers.map((sup) => (
                <tr key={sup.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-xs text-slate-900 dark:text-white">
                      {sup.tradeName || sup.legalName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {sup.category} · {sup.legalName}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono-tabular text-xs text-slate-900 dark:text-slate-100">
                      {sup.document}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      {sup.registrationStatus || 'ATIVA'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                    <div>{sup.contactName || '—'}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {sup.phone || sup.email || '—'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                    {sup.servedCompanyIds
                      .map((id) => authorizedCompanies.find((c) => c.id === id)?.tradeName.split('·')[0]?.trim() ?? id)
                      .join(' · ')}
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
