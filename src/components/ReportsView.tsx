import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Link2,
  Mail,
  MessageCircle,
  Printer,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { ReportType } from '../types/erp';
import {
  buildCsvContent,
  computeDashboardKpis,
  DOCUMENT_TYPE_LABELS,
  downloadTextFile,
  EMPLOYEE_PAYMENT_LABELS,
  formatCurrencyBRL,
  formatDateDisplay,
  getGraduatedAlert,
  OBLIGATION_CATEGORY_LABELS,
  todayIsoDate,
} from '../utils/erpLogic';
import { BrandMark } from './BrandMark';

const REPORT_CATALOG: Array<{ key: ReportType; label: string; group: string }> = [
  { key: 'relatorio_geral_empresa', label: 'Relatório Geral da Empresa', group: 'Executivo' },
  { key: 'comparativo_empresas', label: 'Comparativo entre Empresas', group: 'Executivo' },
  { key: 'faturamento_diario', label: 'Faturamento Diário', group: 'Comercial' },
  { key: 'faturamento_mensal', label: 'Faturamento Mensal', group: 'Comercial' },
  { key: 'faturamento_anual', label: 'Faturamento Anual', group: 'Comercial' },
  { key: 'receitas', label: 'Receitas', group: 'Financeiro' },
  { key: 'despesas', label: 'Despesas', group: 'Financeiro' },
  { key: 'resultado_financeiro', label: 'Resultado Financeiro', group: 'Financeiro' },
  { key: 'clientes_cadastrados', label: 'Clientes Cadastrados', group: 'Cadastros' },
  { key: 'funcionarios', label: 'Funcionários', group: 'Pessoas' },
  { key: 'pagamentos_funcionarios', label: 'Pagamentos de Funcionários', group: 'Pessoas' },
  { key: 'fornecedores', label: 'Fornecedores', group: 'Cadastros' },
  { key: 'documentos_vencendo', label: 'Documentos a Vencer (90 a 7d)', group: 'Documental' },
  { key: 'documentos_vencidos', label: 'Documentos Vencidos', group: 'Documental' },
  { key: 'contratos_obrigacoes', label: 'Contratos e Obrigações', group: 'Documental' },
];

export const ReportsView: React.FC = () => {
  const {
    authorizedCompanies,
    effectiveCompanyIds,
    activeSingleCompany,
    dailySales,
    revenues,
    expenses,
    clients,
    employees,
    employeePayments,
    suppliers,
    documents,
    obligations,
    settings,
    ownerAccount,
    activeProfile,
    notify,
  } = useErp();

  const [reportType, setReportType] = useState<ReportType>('relatorio_geral_empresa');
  const [hiddenColumns, setHiddenColumns] = useState<Record<string, boolean>>({});
  const [shareLinkToken, setShareLinkToken] = useState<string | null>(null);

  const companyNameOf = (id: string) =>
    authorizedCompanies.find((c) => c.id === id)?.tradeName ?? id;

  const kpis = useMemo(
    () =>
      computeDashboardKpis({
        companies: authorizedCompanies,
        effectiveCompanyIds,
        dailySales,
        revenues,
        expenses,
        clients,
        employees,
        suppliers,
        documents,
      }),
    [
      authorizedCompanies,
      effectiveCompanyIds,
      dailySales,
      revenues,
      expenses,
      clients,
      employees,
      suppliers,
      documents,
    ],
  );

  const reportPayload = useMemo((): {
    title: string;
    headers: string[];
    rows: Array<Array<string | number>>;
  } => {
    const idSet = new Set(effectiveCompanyIds);
    const today = todayIsoDate();
    const df = settings.dateFormat;

    switch (reportType) {
      case 'faturamento_diario':
      case 'faturamento_mensal':
      case 'faturamento_anual': {
        const filtered = dailySales
          .filter((s) => !s.deleted && idSet.has(s.companyId))
          .filter((s) => {
            if (reportType === 'faturamento_diario') return s.date === today;
            if (reportType === 'faturamento_mensal') return s.date.startsWith(today.slice(0, 7));
            return s.date.startsWith(today.slice(0, 4));
          });
        return {
          title: REPORT_CATALOG.find((r) => r.key === reportType)?.label ?? 'Faturamento',
          headers: ['Data', 'Empresa', 'Dinheiro', 'PIX', 'Débito', 'Crédito', 'Total', 'Vendas'],
          rows: filtered.map((s) => [
            formatDateDisplay(s.date, df),
            companyNameOf(s.companyId),
            formatCurrencyBRL(s.cashAmount),
            formatCurrencyBRL(s.pixAmount),
            formatCurrencyBRL(s.debitAmount),
            formatCurrencyBRL(s.creditAmount),
            formatCurrencyBRL(s.totalAmount),
            s.salesCount,
          ]),
        };
      }
      case 'receitas': {
        const filtered = revenues.filter((r) => !r.deleted && idSet.has(r.companyId));
        return {
          title: 'Relatório de Receitas',
          headers: ['Competência', 'Empresa', 'Descrição', 'Categoria', 'Previsto', 'Recebido', 'Situação'],
          rows: filtered.map((r) => [
            formatDateDisplay(r.competenceDate, df),
            companyNameOf(r.companyId),
            r.description,
            r.category,
            formatCurrencyBRL(r.expectedAmount),
            formatCurrencyBRL(r.receivedAmount),
            r.status,
          ]),
        };
      }
      case 'despesas': {
        const filtered = expenses.filter((e) => !e.deleted && idSet.has(e.companyId));
        return {
          title: 'Relatório de Despesas',
          headers: ['Vencimento', 'Empresa', 'Descrição', 'Categoria', 'Beneficiário', 'Previsto', 'Pago', 'Situação'],
          rows: filtered.map((e) => [
            formatDateDisplay(e.dueDate, df),
            companyNameOf(e.companyId),
            e.description,
            e.category,
            e.beneficiary,
            formatCurrencyBRL(e.expectedAmount),
            formatCurrencyBRL(e.paidAmount),
            e.status,
          ]),
        };
      }
      case 'resultado_financeiro':
      case 'comparativo_empresas':
      case 'relatorio_geral_empresa': {
        return {
          title: REPORT_CATALOG.find((r) => r.key === reportType)?.label ?? 'Relatório Geral',
          headers: [
            'Empresa',
            'CNPJ',
            'Fat. Mensal',
            'Receitas Recebidas',
            'Despesas Pagas',
            'Resultado Financeiro',
            'Equipe Ativa',
            'Docs Alerta/Venc.',
          ],
          rows: kpis.companyRows.map((row) => [
            row.company.tradeName,
            row.company.cnpj,
            formatCurrencyBRL(row.monthlySales),
            formatCurrencyBRL(row.receivedRevenues),
            formatCurrencyBRL(row.paidExpenses),
            formatCurrencyBRL(row.netResult),
            row.activeEmployees,
            `${row.expiredDocs} venc. / ${row.expiringDocs} alerta`,
          ]),
        };
      }
      case 'clientes_cadastrados': {
        const filtered = clients.filter((c) => c.relatedCompanyIds.some((cid) => idSet.has(cid)));
        return {
          title: 'Relatório de Clientes Cadastrados',
          headers: ['Nome', 'CPF/CNPJ', 'WhatsApp', 'E-mail', 'Cidade/UF', 'Empresas'],
          rows: filtered.map((c) => [
            c.name,
            c.document,
            c.whatsapp || c.phone || '—',
            c.email || '—',
            `${c.city}/${c.state}`,
            c.relatedCompanyIds.map((id) => companyNameOf(id)).join(', '),
          ]),
        };
      }
      case 'funcionarios': {
        const filtered = employees.filter((e) => idSet.has(e.companyId));
        return {
          title: 'Relatório de Funcionários',
          headers: ['Nome', 'CPF', 'Cargo', 'Empresa', 'Admissão', 'Salário-Base', 'Situação'],
          rows: filtered.map((e) => [
            e.fullName,
            e.cpf,
            e.roleTitle,
            companyNameOf(e.companyId),
            formatDateDisplay(e.admissionDate, df),
            formatCurrencyBRL(e.baseSalary),
            e.status,
          ]),
        };
      }
      case 'pagamentos_funcionarios': {
        const filtered = employeePayments.filter((p) => idSet.has(p.companyId));
        return {
          title: 'Relatório Administrativo de Pagamentos de Funcionários',
          headers: ['Data', 'Competência', 'Funcionário', 'Empresa', 'Tipo', 'Valor'],
          rows: filtered.map((p) => [
            formatDateDisplay(p.paymentDate, df),
            p.referenceMonth,
            employees.find((e) => e.id === p.employeeId)?.fullName ?? p.employeeId,
            companyNameOf(p.companyId),
            EMPLOYEE_PAYMENT_LABELS[p.paymentType],
            formatCurrencyBRL(p.amount),
          ]),
        };
      }
      case 'fornecedores': {
        const filtered = suppliers.filter((s) => s.servedCompanyIds.some((cid) => idSet.has(cid)));
        return {
          title: 'Relatório de Fornecedores',
          headers: ['Fornecedor', 'CNPJ', 'Categoria', 'Contato', 'Telefone', 'Empresas Atendidas'],
          rows: filtered.map((s) => [
            s.tradeName || s.legalName,
            s.document,
            s.category,
            s.contactName || '—',
            s.phone || '—',
            s.servedCompanyIds.map((id) => companyNameOf(id)).join(', '),
          ]),
        };
      }
      case 'documentos_vencendo':
      case 'documentos_vencidos': {
        const filtered = documents
          .filter((d) => !d.deleted && idSet.has(d.companyId))
          .map((d) => ({ doc: d, alert: getGraduatedAlert(d.expirationDate) }))
          .filter(({ alert }) =>
            reportType === 'documentos_vencidos'
              ? alert.level === 'vencido'
              : alert.level !== 'vencido' && alert.level !== 'regular',
          );
        return {
          title:
            reportType === 'documentos_vencidos'
              ? 'Documentos Vencidos'
              : 'Documentos Próximos do Vencimento (90 a 7 dias)',
          headers: ['Documento', 'Tipo', 'Empresa', 'Órgão', 'Vencimento', 'Situação'],
          rows: filtered.map(({ doc, alert }) => [
            doc.title,
            DOCUMENT_TYPE_LABELS[doc.docType],
            companyNameOf(doc.companyId),
            doc.issuer || '—',
            formatDateDisplay(doc.expirationDate, df),
            alert.label,
          ]),
        };
      }
      case 'contratos_obrigacoes': {
        const filtered = obligations.filter((o) => !o.deleted && idSet.has(o.companyId));
        return {
          title: 'Relatório de Contratos e Obrigações',
          headers: ['Título', 'Categoria', 'Empresa', 'Contraparte', 'Valor', 'Vencimento', 'Situação'],
          rows: filtered.map((o) => [
            o.title,
            OBLIGATION_CATEGORY_LABELS[o.category],
            companyNameOf(o.companyId),
            o.counterparty,
            formatCurrencyBRL(o.amount),
            formatDateDisplay(o.dueDate, df),
            o.status,
          ]),
        };
      }
    }
  }, [
    reportType,
    effectiveCompanyIds,
    dailySales,
    revenues,
    expenses,
    clients,
    employees,
    employeePayments,
    suppliers,
    documents,
    obligations,
    kpis.companyRows,
    settings.dateFormat,
    authorizedCompanies,
  ]);

  const visibleColIndices = useMemo(
    () =>
      reportPayload.headers
        .map((h, idx) => ({ h, idx }))
        .filter(({ h }) => !hiddenColumns[`${reportType}:${h}`])
        .map(({ idx }) => idx),
    [reportPayload.headers, hiddenColumns, reportType],
  );

  const visibleHeaders = visibleColIndices.map((i) => reportPayload.headers[i]);
  const visibleRows = reportPayload.rows.map((row) => visibleColIndices.map((i) => row[i]));

  const toggleColumn = (header: string) => {
    const key = `${reportType}:${header}`;
    setHiddenColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const buildShareSummaryText = () => {
    const scopeName = activeSingleCompany
      ? `${activeSingleCompany.tradeName} (CNPJ ${activeSingleCompany.cnpj})`
      : `${settings.platformName} · Consolidado (${effectiveCompanyIds.length} empresas)`;
    const lines = [
      `*${reportPayload.title}*`,
      `Proprietário do sistema: ${ownerAccount.ownerName} (${ownerAccount.ownerEmail})`,
      `Escopo: ${scopeName}`,
      `Usuário responsável: ${activeProfile?.fullName || ownerAccount.ownerName}`,
      `Emitido em: ${formatDateDisplay(todayIsoDate(), settings.dateFormat)}`,
      '',
      ...visibleRows.slice(0, 12).map((row) => row.join(' | ')),
    ];
    if (visibleRows.length > 12) {
      lines.push(`... e mais ${visibleRows.length - 12} registro(s).`);
    }
    return lines.join('\n');
  };

  const handleExportExcelCsv = () => {
    const csv = buildCsvContent(visibleHeaders, visibleRows);
    downloadTextFile(csv, `gestfarma_${reportType}_${todayIsoDate()}.csv`);
    notify('Planilha Excel/CSV gerada com os campos selecionados.');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildShareSummaryText());
      notify('Resumo do relatório copiado para a área de transferência.', 'info');
    } catch {
      notify('Não foi possível copiar o texto.', 'warning');
    }
  };

  const handleGenerateSecureLink = async () => {
    const token = `gf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const link = `${window.location.origin}${window.location.pathname}?relatorio=${reportType}&token=${token}`;
    setShareLinkToken(link);
    try {
      await navigator.clipboard.writeText(link);
      notify('Link seguro de compartilhamento gerado e copiado.', 'info');
    } catch {
      notify('Link seguro gerado abaixo.', 'info');
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(buildShareSummaryText())}`;
  const mailtoUrl = `mailto:?subject=${encodeURIComponent(`GestFarma · ${reportPayload.title}`)}&body=${encodeURIComponent(buildShareSummaryText())}`;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Relatórios e Compartilhamento
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            15 relatórios prontos em PDF e Excel/CSV com logotipo automático da empresa selecionada,
            seleção de colunas e compartilhamento rápido.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Printer className="h-3.5 w-3.5" />
            Gerar PDF / Imprimir
          </button>
          <button
            type="button"
            onClick={handleExportExcelCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Excel / CSV
          </button>
        </div>
      </div>

      {/* Report Picker + Share Controls */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
            Selecionar Tipo de Relatório (15 modelos)
          </label>
          <select
            value={reportType}
            onChange={(e) => {
              setReportType(e.target.value as ReportType);
              setShareLinkToken(null);
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          >
            {REPORT_CATALOG.map((item) => (
              <option key={item.key} value={item.key}>
                [{item.group}] {item.label}
              </option>
            ))}
          </select>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Compartilhar relatório
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
              <a
                href={mailtoUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <Mail className="h-3.5 w-3.5" />
                E-mail
              </a>
              <button
                type="button"
                onClick={() => void handleCopyText()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <Copy className="h-3.5 w-3.5" />
                Copiar texto
              </button>
              <button
                type="button"
                onClick={() => void handleGenerateSecureLink()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3 py-1.5 text-xs font-semibold text-blue-800 dark:text-blue-300"
              >
                <Link2 className="h-3.5 w-3.5" />
                Link seguro
              </button>
            </div>
            {shareLinkToken && (
              <div className="text-[11px] font-mono-tabular break-all rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-slate-700 dark:text-slate-300">
                {shareLinkToken}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
            Campos e Colunas Incluídas na Exportação e Compartilhamento
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Marque ou desmarque as informações desejadas antes de gerar PDF, Excel ou enviar por
            WhatsApp/e-mail.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {reportPayload.headers.map((header) => {
              const active = !hiddenColumns[`${reportType}:${header}`];
              return (
                <label
                  key={header}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-400 line-through'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleColumn(header)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  {header}
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Branded Report Preview (also formatted for @media print -> PDF) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {settings.showCompanyLogoOnReports && activeSingleCompany ? (
              <BrandMark
                logoDataUrl={activeSingleCompany.logoDataUrl}
                logoFit={activeSingleCompany.logoFit}
                label={activeSingleCompany.tradeName}
                size="lg"
              />
            ) : (
              <BrandMark logoDataUrl={settings.systemLogoDataUrl} size="lg" />
            )}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                {activeSingleCompany
                  ? activeSingleCompany.tradeName
                  : `${settings.platformName} · Relatório Consolidado`}
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {reportPayload.title}
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                {activeSingleCompany
                  ? `${activeSingleCompany.legalName} · CNPJ ${activeSingleCompany.cnpj}`
                  : `${effectiveCompanyIds.length} empresa(s) incluída(s)`}
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 sm:text-right space-y-0.5">
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              Proprietário: {ownerAccount.ownerName} ({ownerAccount.ownerEmail})
            </div>
            <div>Responsável: {activeProfile?.fullName || ownerAccount.ownerName}</div>
            <div className="font-mono-tabular">
              Emissão: {formatDateDisplay(todayIsoDate(), settings.dateFormat)} · Período: {todayIsoDate().slice(0, 7)} · {visibleRows.length} registro(s)
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {visibleHeaders.map((h) => (
                  <th key={h} className="py-3 px-4 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, visibleHeaders.length)}
                    className="py-10 text-center text-slate-500 dark:text-slate-400"
                  >
                    Nenhum dado encontrado para este relatório no escopo atual.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="py-2.5 px-4 text-slate-800 dark:text-slate-200 font-mono-tabular whitespace-nowrap"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
          <span>{settings.reportFooter}</span>
          <span>{settings.contactEmail}</span>
        </div>
      </div>
    </div>
  );
};
