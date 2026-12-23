import React, { useMemo, useState } from 'react';
import { Download, Eye, Paperclip, Plus, Share2, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { AlertLevel, DocumentType } from '../types/erp';
import {
  DOCUMENT_TYPE_LABELS,
  formatDateDisplay,
  getGraduatedAlert,
  todayIsoDate,
} from '../utils/erpLogic';

export const DocumentsView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    documents,
    saveDocument,
    deleteDocument,
    hasModuleEdit,
    settings,
    attachmentDataMap,
    registerAttachmentPreview,
    notify,
  } = useErp();

  const canEdit = hasModuleEdit('documentos');
  const [alertFilter, setAlertFilter] = useState<'todos' | AlertLevel>('todos');
  const [showForm, setShowForm] = useState(false);

  const [companyId, setCompanyId] = useState(
    activeSingleCompany?.id || authorizedCompanies[0]?.id || '',
  );
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState<DocumentType>('licenca_sanitaria');
  const [documentNumber, setDocumentNumber] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState(() => todayIsoDate());
  const [expirationDate, setExpirationDate] = useState(() => todayIsoDate());
  const [attachmentName, setAttachmentName] = useState('');
  const [notes, setNotes] = useState('');

  const enrichedDocs = useMemo(() => {
    const idSet = new Set(effectiveCompanyIds);
    return documents
      .filter((d) => !d.deleted && idSet.has(d.companyId))
      .map((d) => ({
        doc: d,
        alert: getGraduatedAlert(d.expirationDate),
      }))
      .sort((a, b) => a.alert.daysRemaining - b.alert.daysRemaining);
  }, [documents, effectiveCompanyIds]);

  const bucketCounts = useMemo(() => {
    const counts: Record<AlertLevel, number> = {
      vencido: 0,
      '7d': 0,
      '15d': 0,
      '30d': 0,
      '60d': 0,
      '90d': 0,
      regular: 0,
    };
    for (const item of enrichedDocs) {
      counts[item.alert.level] += 1;
    }
    return counts;
  }, [enrichedDocs]);

  const visibleDocs = useMemo(() => {
    if (alertFilter === 'todos') return enrichedDocs;
    return enrichedDocs.filter((item) => item.alert.level === alertFilter);
  }, [enrichedDocs, alertFilter]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        registerAttachmentPreview(file.name, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetCompany = activeSingleCompany?.id || companyId || authorizedCompanies[0]?.id;
    if (!targetCompany || !title.trim()) return;

    await saveDocument({
      companyId: targetCompany,
      title: title.trim(),
      docType,
      documentNumber: documentNumber.trim(),
      issuer: issuer.trim(),
      issueDate,
      expirationDate,
      attachmentName: attachmentName || undefined,
      notes: notes.trim(),
    });

    setShowForm(false);
    setTitle('');
    setDocumentNumber('');
    setIssuer('');
    setAttachmentName('');
    setNotes('');
  };

  const handleShareDoc = async (docTitle: string, companyName: string, expDate: string) => {
    const summary = `GestFarma · Documento: ${docTitle} | Empresa: ${companyName} | Validade: ${formatDateDisplay(expDate, settings.dateFormat)}`;
    try {
      await navigator.clipboard.writeText(summary);
      notify('Resumo do documento copiado para compartilhamento.', 'info');
    } catch {
      notify('Não foi possível copiar o resumo.', 'warning');
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none';

  const bucketItems: Array<{ key: 'todos' | AlertLevel; label: string; count: number; color: string }> = [
    { key: 'todos', label: 'Todos', count: enrichedDocs.length, color: 'text-slate-900 dark:text-white' },
    { key: 'vencido', label: 'Vencidos', count: bucketCounts.vencido, color: 'text-red-600 dark:text-red-400' },
    { key: '7d', label: '≤ 7 dias', count: bucketCounts['7d'], color: 'text-red-600 dark:text-red-400' },
    { key: '15d', label: '≤ 15 dias', count: bucketCounts['15d'], color: 'text-amber-700 dark:text-amber-400' },
    { key: '30d', label: '≤ 30 dias', count: bucketCounts['30d'], color: 'text-amber-700 dark:text-amber-400' },
    { key: '60d', label: '≤ 60 dias', count: bucketCounts['60d'], color: 'text-blue-700 dark:text-blue-400' },
    { key: '90d', label: '≤ 90 dias', count: bucketCounts['90d'], color: 'text-blue-700 dark:text-blue-400' },
    { key: 'regular', label: 'Vigentes', count: bucketCounts.regular, color: 'text-emerald-700 dark:text-emerald-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Documentos e Licenças Regulatórias
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Monitoramento escalonado em 90, 60, 30, 15 e 7 dias para CNPJ, CRF, Alvará, Licença
            Sanitária, AFE, AE, Bombeiros e certidões.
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
            Novo Documento
          </button>
        )}
      </div>

      {/* Graduated Alert Buckets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {bucketItems.map((b) => (
          <button
            key={b.key}
            type="button"
            onClick={() => setAlertFilter(b.key)}
            className={`rounded-xl border p-3 text-left transition-colors ${
              alertFilter === b.key
                ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {b.label}
            </div>
            <div className={`mt-0.5 text-lg font-bold font-mono-tabular ${b.color}`}>{b.count}</div>
          </button>
        ))}
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Cadastrar Documento / Licença
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Título do Documento *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Licença Sanitária Municipal"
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
                Tipo *
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                className={inputClass}
              >
                {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((k) => (
                  <option key={k} value={k}>
                    {DOCUMENT_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Número / Protocolo
              </label>
              <input
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Órgão Emissor
              </label>
              <input
                type="text"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="ANVISA, CRF, Prefeitura..."
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Emissão *
              </label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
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
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Anexo (PDF / Imagem)
              </label>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={handleFileUpload}
                className="w-full text-xs text-slate-600 dark:text-slate-300"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Observações / Histórico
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
              Salvar Documento
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Documento & Tipo</th>
                <th className="py-3 px-4 font-semibold">Empresa</th>
                <th className="py-3 px-4 font-semibold">Validade</th>
                <th className="py-3 px-4 font-semibold">Alerta Escalonado</th>
                <th className="py-3 px-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleDocs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Nenhum documento nesta faixa de alerta.
                  </td>
                </tr>
              ) : (
                visibleDocs.map(({ doc, alert }) => {
                  const companyName =
                    authorizedCompanies.find((c) => c.id === doc.companyId)?.tradeName ?? '—';
                  const previewUrl = doc.attachmentName
                    ? attachmentDataMap[doc.attachmentName]
                    : undefined;

                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                          {doc.title}
                          {doc.attachmentName && (
                            <Paperclip className="h-3 w-3 text-slate-400" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {DOCUMENT_TYPE_LABELS[doc.docType]}
                          {doc.documentNumber ? ` · Nº ${doc.documentNumber}` : ''}
                          {doc.issuer ? ` · ${doc.issuer}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {companyName}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                        {formatDateDisplay(doc.expirationDate, settings.dateFormat)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-bold font-mono-tabular ${
                            alert.level === 'vencido' || alert.level === '7d'
                              ? 'text-red-600 dark:text-red-400'
                              : alert.level === '15d' || alert.level === '30d'
                                ? 'text-amber-700 dark:text-amber-400'
                                : alert.level === '60d' || alert.level === '90d'
                                  ? 'text-blue-700 dark:text-blue-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {alert.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {previewUrl && (
                            <a
                              href={previewUrl}
                              download={doc.attachmentName}
                              title="Baixar arquivo anexado"
                              className="rounded p-1.5 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          )}
                          {previewUrl && (
                            <a
                              href={previewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Visualizar anexo"
                              className="rounded p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void handleShareDoc(doc.title, companyName, doc.expirationDate)
                            }
                            title="Copiar resumo para compartilhar"
                            className="rounded p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => void deleteDocument(doc.id)}
                              title="Arquivar documento"
                              className="rounded p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
