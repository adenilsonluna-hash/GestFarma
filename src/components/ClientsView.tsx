import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  UserCheck,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { Client } from '../types/erp';
import {
  buildCsvContent,
  downloadTextFile,
  findDuplicateClientByDocument,
  formatCpfOrCnpj,
  isValidCpfOrCnpj,
  stripDigits,
} from '../utils/erpLogic';

const EMPTY_CLIENT = {
  name: '',
  document: '',
  birthDate: '',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
  city: '',
  state: 'SP',
  zipCode: '',
  notes: '',
  relatedCompanyIds: [] as string[],
  status: 'ativo' as 'ativo' | 'inativo',
};

export const ClientsView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    clients,
    saveClient,
    hasModuleEdit,
    notify,
  } = useErp();

  const canEdit = hasModuleEdit('clientes');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_CLIENT);
  const [error, setError] = useState<string | null>(null);

  const duplicateClient = useMemo(
    () => findDuplicateClientByDocument(clients, form.document, editingId ?? undefined),
    [clients, form.document, editingId],
  );

  const scopedClients = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    const q = search.trim().toLowerCase();
    return clients
      .filter((c) => c.relatedCompanyIds.some((cid) => idSet.has(cid)))
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.document.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [clients, effectiveCompanyIds, search]);

  const openCreate = () => {
    setEditingId(null);
    setError(null);
    setForm({
      ...EMPTY_CLIENT,
      relatedCompanyIds: activeSingleCompany
        ? [activeSingleCompany.id]
        : authorizedCompanies[0]
          ? [authorizedCompanies[0].id]
          : [],
    });
    setShowForm(true);
  };

  const openEdit = (client: Client) => {
    setEditingId(client.id);
    setError(null);
    setForm({
      name: client.name,
      document: client.document,
      birthDate: client.birthDate,
      phone: client.phone,
      whatsapp: client.whatsapp,
      email: client.email,
      address: client.address,
      city: client.city,
      state: client.state,
      zipCode: client.zipCode,
      notes: client.notes,
      relatedCompanyIds: [...client.relatedCompanyIds],
      status: client.status,
    });
    setShowForm(true);
  };

  const toggleCompanyLink = (companyId: string) => {
    setForm((prev) => ({
      ...prev,
      relatedCompanyIds: prev.relatedCompanyIds.includes(companyId)
        ? prev.relatedCompanyIds.filter((id) => id !== companyId)
        : [...prev.relatedCompanyIds, companyId],
    }));
  };

  const handleLinkToExistingDuplicate = async () => {
    if (!duplicateClient) return;
    const mergedIds = Array.from(
      new Set([...duplicateClient.relatedCompanyIds, ...form.relatedCompanyIds]),
    );
    await saveClient(
      {
        name: duplicateClient.name,
        document: duplicateClient.document,
        birthDate: duplicateClient.birthDate,
        phone: duplicateClient.phone,
        whatsapp: duplicateClient.whatsapp,
        email: duplicateClient.email,
        address: duplicateClient.address,
        city: duplicateClient.city,
        state: duplicateClient.state,
        zipCode: duplicateClient.zipCode,
        notes: form.notes
          ? `${duplicateClient.notes}\n${form.notes}`.trim()
          : duplicateClient.notes,
        relatedCompanyIds: mergedIds,
        status: duplicateClient.status,
      },
      duplicateClient.id,
    );
    setShowForm(false);
    setEditingId(null);
    notify('Cadastro existente atualizado com os novos vínculos de empresas (sem duplicidade).');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (form.name.trim().length < 2) {
      setError('Informe o nome completo ou razão social do cliente.');
      return;
    }
    if (!isValidCpfOrCnpj(form.document)) {
      setError('CPF ou CNPJ inválido. Verifique os dígitos informados.');
      return;
    }
    if (duplicateClient) {
      setError(
        `Já existe um cliente cadastrado com este CPF/CNPJ (${duplicateClient.name}). Utilize o botão abaixo para vincular empresas ao cadastro existente sem duplicar.`,
      );
      return;
    }
    if (form.relatedCompanyIds.length === 0) {
      setError('Vincule ao menos uma empresa ao cliente.');
      return;
    }

    await saveClient(
      {
        ...form,
        name: form.name.trim(),
        document: formatCpfOrCnpj(form.document),
        state: form.state.toUpperCase().slice(0, 2),
      },
      editingId ?? undefined,
    );
    setShowForm(false);
    setEditingId(null);
  };

  const handleCopyContact = async (client: Client) => {
    const text = `${client.name} | Doc: ${client.document} | WhatsApp: ${client.whatsapp || client.phone || '—'} | E-mail: ${client.email || '—'}`;
    try {
      await navigator.clipboard.writeText(text);
      notify('Contato copiado para a área de transferência.', 'info');
    } catch {
      notify('Não foi possível acessar a área de transferência.', 'warning');
    }
  };

  const exportCsv = () => {
    const csv = buildCsvContent(
      ['Nome', 'CPF/CNPJ', 'Telefone', 'WhatsApp', 'E-mail', 'Cidade/UF', 'Empresas Vinculadas', 'Status'],
      scopedClients.map((c) => [
        c.name,
        c.document,
        c.phone,
        c.whatsapp,
        c.email,
        `${c.city}/${c.state}`,
        c.relatedCompanyIds
          .map((id) => authorizedCompanies.find((co) => co.id === id)?.tradeName ?? id)
          .join(' | '),
        c.status,
      ]),
    );
    downloadTextFile(csv, 'gestfarma_clientes.csv');
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Clientes (Base Administrativa)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Cadastro unificado com validação de CPF/CNPJ, bloqueio automático de duplicidade e
            vínculo multiempresa — sem dados clínicos ou prontuários.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo Cliente
            </button>
          )}
        </div>
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingId ? 'Editar Cliente' : 'Cadastrar Cliente'}
            </h2>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {duplicateClient && (
            <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-blue-900 dark:text-blue-200">
                <strong>Duplicidade detectada:</strong> CPF/CNPJ já cadastrado para{' '}
                <strong>{duplicateClient.name}</strong> ({duplicateClient.relatedCompanyIds.length}{' '}
                empresa(s)).
              </div>
              <button
                type="button"
                onClick={() => void handleLinkToExistingDuplicate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white shrink-0"
              >
                <Link2 className="h-3.5 w-3.5" />
                Vincular ao cadastro existente
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nome Completo / Razão Social *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                CPF ou CNPJ *
              </label>
              <input
                type="text"
                required
                value={form.document}
                onChange={(e) =>
                  setForm((p) => ({ ...p, document: formatCpfOrCnpj(e.target.value) }))
                }
                placeholder="000.000.000-00"
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Data de Nascimento
              </label>
              <input
                type="date"
                value={form.birthDate}
                onChange={(e) => setForm((p) => ({ ...p, birthDate: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Telefone
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                WhatsApp
              </label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                E-mail
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Endereço
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cidade
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  UF
                </label>
                <input
                  type="text"
                  maxLength={2}
                  value={form.state}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, state: e.target.value.toUpperCase() }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Situação
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, status: e.target.value as 'ativo' | 'inativo' }))
                  }
                  className={inputClass}
                >
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Empresas Relacionadas (mesmo cliente pode comprar em várias empresas) *
              </label>
              <div className="flex flex-wrap gap-2">
                {authorizedCompanies.map((c) => {
                  const checked = form.relatedCompanyIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCompanyLink(c.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-blue-700 bg-blue-800 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      {c.tradeName}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Observações Administrativas / Comercial (não registrar dados clínicos)
              </label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Ex.: Preferência de entrega, convênio comercial ou prazo de boleto"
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
              {editingId ? 'Salvar Alterações' : 'Cadastrar Cliente'}
            </button>
          </div>
        </form>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente por nome, CPF/CNPJ, telefone, e-mail ou cidade..."
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
        />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Cliente</th>
                <th className="py-3 px-4 font-semibold">CPF / CNPJ</th>
                <th className="py-3 px-4 font-semibold">Contato</th>
                <th className="py-3 px-4 font-semibold">Empresas Vinculadas</th>
                <th className="py-3 px-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedClients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Nenhum cliente encontrado no escopo selecionado.
                  </td>
                </tr>
              ) : (
                scopedClients.map((client) => {
                  const waDigits = stripDigits(client.whatsapp || client.phone);
                  const waHref = waDigits
                    ? `https://wa.me/55${waDigits}?text=${encodeURIComponent(`Olá ${client.name}, contato administrativo via GestFarma.`)}`
                    : null;

                  return (
                    <tr key={client.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white">
                          {client.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                          {client.city ? `${client.city}/${client.state}` : '—'}
                          {client.notes ? ` · ${client.notes}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-800 dark:text-slate-200">
                        {client.document}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        <div>{client.whatsapp || client.phone || '—'}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {client.email || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {client.relatedCompanyIds
                          .map((cid) => authorizedCompanies.find((c) => c.id === cid)?.tradeName.split('·')[0]?.trim() ?? cid)
                          .join(' · ')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Enviar WhatsApp"
                              className="rounded p-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleCopyContact(client)}
                            title="Copiar dados de contato"
                            className="rounded p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(client)}
                              title="Editar cliente"
                              className="rounded p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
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
