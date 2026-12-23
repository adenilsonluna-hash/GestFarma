import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Database,
  FileDown,
  FileUp,
  HardDrive,
  ImagePlus,
  KeyRound,
  Lock,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type {
  BackupTrigger,
  ImportInspectionSummary,
  ModuleKey,
  ThemeMode,
  UserRole,
} from '../types/erp';
import {
  ALL_MODULES,
  compressLogoImageFile,
  defaultModulesForRole,
  MODULE_LABELS,
  ROLE_LABELS,
} from '../utils/erpLogic';
import { BrandMark } from './BrandMark';

type SettingsSection =
  | 'backup_sincronizacao'
  | 'proprietario'
  | 'aparencia'
  | 'contato_notificacoes'
  | 'categorias'
  | 'usuarios_permissoes';

const TRIGGER_LABELS: Record<BackupTrigger, string> = {
  manual: 'Manual',
  automatico: 'Automático',
  saida: 'Saída segura',
  pre_restauracao: 'Pré-restauração',
};

function formatDateTimeBr(iso?: string): string {
  if (!iso) return 'Ainda não realizado';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Ainda não realizado';
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const SettingsView: React.FC = () => {
  const {
    mode,
    user,
    ownerAccount,
    cloudBackups,
    syncConflicts,
    isBackingUp,
    isSyncing,
    protectedSummary,
    updateOwnerDisplayName,
    transferOwnership,
    createCloudBackup,
    exportBackupPackage,
    inspectImportFile,
    executeImport,
    synchronizeNow,
    resolveSyncConflict,
    settings,
    themeMode,
    setThemeMode,
    updateSettings,
    restoreDefaultSettings,
    companies,
    accessProfiles,
    activeProfile,
    setActiveProfileId,
    saveAccessProfile,
    auditLogs,
    notify,
  } = useErp();

  const [section, setSection] = useState<SettingsSection>('backup_sincronizacao');

  // General settings state
  const [platformName, setPlatformName] = useState(settings.platformName);
  const [systemLogoDataUrl, setSystemLogoDataUrl] = useState(settings.systemLogoDataUrl ?? '');
  const [dateFormat, setDateFormat] = useState<'DD/MM/YYYY' | 'YYYY-MM-DD'>(settings.dateFormat);
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [contactWhatsapp, setContactWhatsapp] = useState(settings.contactWhatsapp);
  const [reportFooter, setReportFooter] = useState(settings.reportFooter);
  const [showCompanyLogoOnReports, setShowCompanyLogoOnReports] = useState(
    settings.showCompanyLogoOnReports,
  );
  const [revenueCategories, setRevenueCategories] = useState<string[]>(settings.revenueCategories);
  const [expenseCategories, setExpenseCategories] = useState<string[]>(settings.expenseCategories);
  const [newRevCat, setNewRevCat] = useState('');
  const [newExpCat, setNewExpCat] = useState('');

  // Owner identity & transfer state
  const [ownerDisplayName, setOwnerDisplayName] = useState(ownerAccount.ownerName);
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [transferName, setTransferName] = useState('');
  const [transferEmail, setTransferEmail] = useState('');
  const [transferConfirmText, setTransferConfirmText] = useState('');
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);

  // Backup & Sync action drawers (Export / Import)
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'export' | 'import'>('none');
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const [importRawText, setImportRawText] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importSummary, setImportSummary] = useState<ImportInspectionSummary | null>(null);
  const [importMode, setImportMode] = useState<'selective' | 'full'>('selective');
  const [selectedImportCompanyIds, setSelectedImportCompanyIds] = useState<string[]>([]);
  const [importOverwriteConfirmed, setImportOverwriteConfirmed] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // New user / RBAC form
  const [showUserForm, setShowUserForm] = useState(false);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('gerente');
  const [userCompanyIds, setUserCompanyIds] = useState<string[]>([]);
  const [userModules, setUserModules] = useState<ModuleKey[]>(defaultModulesForRole('gerente'));

  useEffect(() => {
    setPlatformName(settings.platformName);
    setSystemLogoDataUrl(settings.systemLogoDataUrl ?? '');
    setDateFormat(settings.dateFormat);
    setContactEmail(settings.contactEmail);
    setContactWhatsapp(settings.contactWhatsapp);
    setReportFooter(settings.reportFooter);
    setShowCompanyLogoOnReports(settings.showCompanyLogoOnReports);
    setRevenueCategories(settings.revenueCategories);
    setExpenseCategories(settings.expenseCategories);
  }, [settings]);

  useEffect(() => {
    setOwnerDisplayName(ownerAccount.ownerName);
  }, [ownerAccount.ownerName]);

  const handleSaveGeneral = async () => {
    await updateSettings({
      platformName: platformName.trim() || 'GestFarma',
      systemLogoDataUrl,
      themeMode,
      dateFormat,
      currency: 'BRL',
      contactEmail: contactEmail.trim(),
      contactWhatsapp: contactWhatsapp.trim(),
      reportFooter: reportFooter.trim(),
      showCompanyLogoOnReports,
      revenueCategories,
      expenseCategories,
    });
  };

  const handleSystemLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoImageFile(file);
      setSystemLogoDataUrl(compressed);
      await updateSettings({ systemLogoDataUrl: compressed });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao enviar logotipo.', 'error');
    }
    event.target.value = '';
  };

  const handleConfirmExport = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsExporting(true);
    try {
      await exportBackupPackage(exportPassphrase.trim() || undefined);
      setExportPassphrase('');
      setActiveDrawer('none');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha ao exportar backup.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSelectImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportRawText(text);
      setImportFileName(file.name);
      setImportPassphrase('');
      setImportOverwriteConfirmed(false);
      const summary = await inspectImportFile(text);
      setImportSummary(summary);
      if (summary.companies.length > 0) {
        setSelectedImportCompanyIds(summary.companies.map((c) => c.id));
      } else {
        setSelectedImportCompanyIds([]);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao ler arquivo de backup.', 'error');
    }
    event.target.value = '';
  };

  const handleDecryptAndInspect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!importRawText) return;
    const summary = await inspectImportFile(importRawText, importPassphrase);
    setImportSummary(summary);
    if (summary.companies.length > 0) {
      setSelectedImportCompanyIds(summary.companies.map((c) => c.id));
    }
  };

  const handleExecuteImport = async () => {
    if (!importSummary || !importSummary.integrityValid) return;
    setIsImporting(true);
    try {
      await executeImport(importSummary, {
        mode: importMode,
        selectedCompanyIds: selectedImportCompanyIds,
        overwriteNewer: importMode === 'full' && importOverwriteConfirmed,
      });
      setImportSummary(null);
      setImportRawText('');
      setImportFileName('');
      setImportPassphrase('');
      setImportOverwriteConfirmed(false);
      setActiveDrawer('none');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao restaurar backup.', 'error');
    } finally {
      setIsImporting(false);
    }
  };

  const handleTransferSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTransferFeedback(null);
    const res = await transferOwnership({
      newOwnerName: transferName,
      newOwnerEmail: transferEmail,
      confirmationText: transferConfirmText,
    });
    if (!res.ok) {
      setTransferFeedback(res.message);
      return;
    }
    setShowTransferForm(false);
    setTransferName('');
    setTransferEmail('');
    setTransferConfirmText('');
  };

  const handleCreateUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userName.trim() || !userEmail.trim()) return;
    await saveAccessProfile({
      fullName: userName.trim(),
      email: userEmail.trim().toLowerCase(),
      role: userRole,
      authorizedCompanyIds: userRole === 'admin_geral' ? companies.map((c) => c.id) : userCompanyIds,
      authorizedModules: userRole === 'admin_geral' ? [...ALL_MODULES] : userModules,
      active: true,
    });
    setShowUserForm(false);
    setUserName('');
    setUserEmail('');
    setUserCompanyIds([]);
  };

  const toggleCompanyAccessForExisting = async (profileId: string, companyId: string) => {
    const prof = accessProfiles.find((p) => p.id === profileId);
    if (!prof || prof.role === 'admin_geral') return;
    const nextIds = prof.authorizedCompanyIds.includes(companyId)
      ? prof.authorizedCompanyIds.filter((id) => id !== companyId)
      : [...prof.authorizedCompanyIds, companyId];
    await saveAccessProfile(
      {
        fullName: prof.fullName,
        email: prof.email,
        role: prof.role,
        authorizedCompanyIds: nextIds,
        authorizedModules: prof.authorizedModules,
        active: prof.active,
      },
      prof.id,
    );
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#174A80] focus:outline-none';

  const sections: Array<{ key: SettingsSection; label: string }> = [
    { key: 'backup_sincronizacao', label: 'Backup e Sincronização' },
    { key: 'proprietario', label: 'Proprietário da Conta' },
    { key: 'aparencia', label: 'Identidade e Tema' },
    { key: 'contato_notificacoes', label: 'Contato e Relatórios' },
    { key: 'categorias', label: 'Categorias Financeiras' },
    { key: 'usuarios_permissoes', label: 'Usuários e Permissões' },
  ];

  const syncStatusBadge =
    ownerAccount.syncStatus === 'atualizado'
      ? {
          label: 'Atualizado',
          cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
        }
      : ownerAccount.syncStatus === 'pendente'
        ? {
            label: 'Sincronização pendente',
            cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
          }
        : {
            label: 'Falha na sincronização',
            cls: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
          };

  const showGeneralSaveButtons =
    section === 'aparencia' || section === 'contato_notificacoes' || section === 'categorias';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Configurações Gerais
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Controle centralizado de backup e sincronização em nuvem, proprietário oficial,
            identidade visual, temas e permissões do GestFarma.
          </p>
        </div>

        {showGeneralSaveButtons && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void restoreDefaultSettings()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar Padrão
            </button>
            <button
              type="button"
              onClick={() => void handleSaveGeneral()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62836] hover:bg-[#b81f2c] px-4 py-2 text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" />
              Salvar Configurações
            </button>
          </div>
        )}
      </div>

      {/* Section tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {sections.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setSection(s.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              section === s.key
                ? 'bg-[#174A80] text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* ===================================================================== */}
      {/* 1) BACKUP E SINCRONIZAÇÃO (Área única e limpa com EXATAMENTE 4 ações) */}
      {/* ===================================================================== */}
      {section === 'backup_sincronizacao' && (
        <div className="space-y-6">
          {/* Status Overview */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Backup e Sincronização
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Proprietário oficial: <strong className="text-slate-800 dark:text-slate-200">{ownerAccount.ownerName}</strong> ({ownerAccount.ownerEmail})
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold self-start sm:self-auto ${syncStatusBadge.cls}`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {syncStatusBadge.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Database className="h-3.5 w-3.5 text-[#174A80] dark:text-blue-400" />
                  Banco Principal
                </div>
                <div className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                  Firebase Firestore
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {mode === 'cloud'
                    ? `Conectado (${user?.email || ownerAccount.ownerEmail})`
                    : 'Ambiente demonstrativo local'}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <HardDrive className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                  Google Drive
                </div>
                <div className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                  Não conectado
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Desativado pelo proprietário (nuvem via Firestore)
                </div>
              </div>

              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Última Sincronização
                </div>
                <div className="mt-1 text-xs font-bold font-mono-tabular text-slate-900 dark:text-white">
                  {formatDateTimeBr(ownerAccount.lastSyncAt)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Versão de dados v{ownerAccount.dataVersion}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Último Backup
                </div>
                <div className="mt-1 text-xs font-bold font-mono-tabular text-slate-900 dark:text-white">
                  {formatDateTimeBr(ownerAccount.lastBackupAt)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {protectedSummary.companyCount} empresas · {protectedSummary.recordCount} registros · {protectedSummary.attachmentCount} anexos
                </div>
              </div>
            </div>

            {/* EXCLUSIVELY 4 MAIN ACTIONS */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2"
              data-testid="backup-four-actions"
            >
              <button
                type="button"
                disabled={isBackingUp}
                onClick={() => {
                  setActiveDrawer('none');
                  void createCloudBackup('manual');
                }}
                className="flex flex-col items-start gap-2 rounded-xl bg-[#D62836] hover:bg-[#b81f2c] disabled:opacity-60 p-4 text-left text-white transition-colors"
              >
                <CloudUpload className="h-5 w-5" />
                <div>
                  <div className="text-sm font-bold">
                    {isBackingUp ? 'Criando Backup...' : 'Criar Backup'}
                  </div>
                  <div className="text-[11px] text-red-100 mt-0.5">
                    Gera cópia versionada com SHA-256 na nuvem sem apagar versões anteriores.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer((d) => (d === 'export' ? 'none' : 'export'))}
                className={`flex flex-col items-start gap-2 rounded-xl p-4 text-left transition-colors border ${
                  activeDrawer === 'export'
                    ? 'bg-[#174A80] text-white border-[#174A80]'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-[#174A80]'
                }`}
              >
                <FileDown
                  className={`h-5 w-5 ${
                    activeDrawer === 'export' ? 'text-white' : 'text-[#174A80] dark:text-blue-400'
                  }`}
                />
                <div>
                  <div className="text-sm font-bold">Exportar</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      activeDrawer === 'export'
                        ? 'text-blue-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Baixa arquivo completo JSON com proteção opcional por senha AES-256.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer((d) => (d === 'import' ? 'none' : 'import'))}
                className={`flex flex-col items-start gap-2 rounded-xl p-4 text-left transition-colors border ${
                  activeDrawer === 'import'
                    ? 'bg-[#174A80] text-white border-[#174A80]'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-[#174A80]'
                }`}
              >
                <FileUp
                  className={`h-5 w-5 ${
                    activeDrawer === 'import' ? 'text-white' : 'text-[#174A80] dark:text-blue-400'
                  }`}
                />
                <div>
                  <div className="text-sm font-bold">Importar</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      activeDrawer === 'import'
                        ? 'text-blue-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Valida integridade, mostra resumo prévio e restaura por empresa ou total.
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={isSyncing}
                onClick={() => {
                  setActiveDrawer('none');
                  void synchronizeNow();
                }}
                className="flex flex-col items-start gap-2 rounded-xl bg-[#174A80] hover:bg-[#113965] disabled:opacity-60 p-4 text-left text-white transition-colors"
              >
                <RefreshCw className={`h-5 w-5 ${isSyncing ? 'animate-spin' : ''}`} />
                <div>
                  <div className="text-sm font-bold">
                    {isSyncing ? 'Sincronizando...' : 'Sincronizar'}
                  </div>
                  <div className="text-[11px] text-blue-100 mt-0.5">
                    Reconcilia alterações com a nuvem preservando sempre versões mais recentes.
                  </div>
                </div>
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              Proteção silenciosa ativa: alterações são salvas continuamente e cópias de segurança
              automáticas (periódicas, de saída e pré-restauração) executam em segundo plano sem
              interromper seu trabalho.
            </p>
          </div>

          {/* Export Drawer */}
          {activeDrawer === 'export' && (
            <form
              onSubmit={(e) => void handleConfirmExport(e)}
              className="rounded-xl border border-[#174A80]/40 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[#174A80] dark:text-blue-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Exportar Backup Completo (.json)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inclui todas as {protectedSummary.companyCount} empresas, {protectedSummary.recordCount}{' '}
                registros, configurações, permissões e {protectedSummary.attachmentCount} anexos com
                assinatura SHA-256. Não altera os dados atuais do sistema.
              </p>
              <div className="max-w-md">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Senha de proteção AES-256 (opcional — recomendado para arquivos externos)
                </label>
                <input
                  type="password"
                  value={exportPassphrase}
                  onChange={(e) => setExportPassphrase(e.target.value)}
                  placeholder="Deixe em branco para JSON padrão verificado"
                  className={inputClass}
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isExporting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#174A80] hover:bg-[#113965] px-4 py-2 text-xs font-semibold text-white"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  {isExporting ? 'Gerando arquivo...' : 'Confirmar e Baixar Backup'}
                </button>
              </div>
            </form>
          )}

          {/* Import Drawer with Inspection & Selective Recovery */}
          {activeDrawer === 'import' && (
            <div className="rounded-xl border border-[#174A80]/40 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileUp className="h-4 w-4 text-[#174A80] dark:text-blue-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Importar e Restaurar Backup Verificado
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#174A80] hover:bg-[#113965] px-4 py-2 text-xs font-semibold text-white">
                  <FileUp className="h-3.5 w-3.5" />
                  Selecionar Arquivo de Backup (.json)
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void handleSelectImportFile(e)}
                    className="hidden"
                  />
                </label>
                {importFileName && (
                  <span className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300">
                    {importFileName}
                  </span>
                )}
              </div>

              {importSummary && importSummary.requiresPassphrase && (
                <form
                  onSubmit={(e) => void handleDecryptAndInspect(e)}
                  className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <KeyRound className="h-4 w-4" />
                    {importSummary.errorMessage}
                  </div>
                  <div className="flex flex-wrap gap-2 max-w-md">
                    <input
                      type="password"
                      required
                      value={importPassphrase}
                      onChange={(e) => setImportPassphrase(e.target.value)}
                      placeholder="Informe a senha de proteção do backup"
                      className={inputClass}
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#174A80] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Validar Senha
                    </button>
                  </div>
                </form>
              )}

              {importSummary && !importSummary.requiresPassphrase && !importSummary.integrityValid && (
                <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-800 dark:text-red-200 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Arquivo rejeitado na validação de integridade</div>
                    <div className="mt-0.5">{importSummary.errorMessage}</div>
                  </div>
                </div>
              )}

              {importSummary && importSummary.integrityValid && (
                <div className="space-y-4 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      <ShieldCheck className="h-4 w-4" />
                      Integridade SHA-256 verificada · Versão {importSummary.versionId} (Schema {importSummary.schemaVersion})
                    </div>
                    <span className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
                      Gerado em {formatDateTimeBr(importSummary.createdAt)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Empresas</div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {importSummary.companies.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Registros</div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {importSummary.recordCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Duplicados detectados</div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {importSummary.duplicateIds} (protegidos)
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Locais mais recentes</div>
                      <div className="font-bold text-amber-700 dark:text-amber-300">
                        {importSummary.newerLocalConflicts}
                      </div>
                    </div>
                  </div>

                  {/* Mode Selection: Selective vs Full */}
                  <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <div className="flex flex-wrap gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                        <input
                          type="radio"
                          name="importMode"
                          checked={importMode === 'selective'}
                          onChange={() => setImportMode('selective')}
                        />
                        Recuperação seletiva por empresa (recomendado — não afeta outras empresas)
                      </label>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                        <input
                          type="radio"
                          name="importMode"
                          checked={importMode === 'full'}
                          onChange={() => setImportMode('full')}
                        />
                        Restauração completa (cria backup pré-restauração automático)
                      </label>
                    </div>

                    {importMode === 'selective' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {importSummary.companies.map((c) => {
                          const checked = selectedImportCompanyIds.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                                checked
                                  ? 'border-[#174A80] bg-[#174A80] text-white'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedImportCompanyIds((prev) =>
                                    prev.includes(c.id)
                                      ? prev.filter((id) => id !== c.id)
                                      : [...prev, c.id],
                                  )
                                }
                                className="rounded"
                              />
                              {c.tradeName}
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {importMode === 'full' && (
                      <label className="inline-flex items-center gap-2 text-xs text-red-700 dark:text-red-300 font-medium pt-1">
                        <input
                          type="checkbox"
                          checked={importOverwriteConfirmed}
                          onChange={(e) => setImportOverwriteConfirmed(e.target.checked)}
                        />
                        Confirmo expressamente a restauração completa (o sistema criará um backup de
                        segurança antes de sobrescrever).
                      </label>
                    )}
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setImportSummary(null);
                        setImportRawText('');
                        setImportFileName('');
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Descartar
                    </button>
                    <button
                      type="button"
                      disabled={
                        isImporting ||
                        (importMode === 'selective' && selectedImportCompanyIds.length === 0) ||
                        (importMode === 'full' && !importOverwriteConfirmed)
                      }
                      onClick={() => void handleExecuteImport()}
                      className="rounded-lg bg-[#D62836] hover:bg-[#b81f2c] disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white"
                    >
                      {isImporting ? 'Restaurando...' : 'Confirmar Importação'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sync Conflict Resolver (appears ONLY when conflicts exist) */}
          {syncConflicts.length > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4" />
                Conflitos de Sincronização Preservados ({syncConflicts.length})
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                Nenhum dado foi sobrescrito automaticamente. Escolha qual versão manter para cada
                registro:
              </p>
              <div className="space-y-2">
                {syncConflicts.map((conf) => (
                  <div
                    key={conf.id}
                    className="rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {conf.label} ({conf.collection})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                        Local: {formatDateTimeBr(conf.localUpdatedAt)} · Remoto/Backup:{' '}
                        {formatDateTimeBr(conf.remoteUpdatedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void resolveSyncConflict(conf.id, 'local')}
                        className="rounded-lg bg-[#174A80] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Manter Atual
                      </button>
                      <button
                        type="button"
                        onClick={() => void resolveSyncConflict(conf.id, 'remote')}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Usar Backup/Nuvem
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Read-only Version History & Persistent Audit Trail */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Histórico de Versões na Nuvem ({cloudBackups.length})
              </h3>
              {cloudBackups.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  Nenhuma versão registrada ainda. Clique em <strong>Criar Backup</strong> para
                  salvar o primeiro ponto de restauração imutável na nuvem.
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {cloudBackups.map((bkp) => (
                    <div key={bkp.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {bkp.versionId} · {TRIGGER_LABELS[bkp.trigger]}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {bkp.companyCount} empresas · {bkp.recordCount} registros · {bkp.createdByName}
                        </div>
                        <div className="text-[10px] font-mono-tabular text-slate-400 truncate">
                          SHA-256: {bkp.checksum.slice(0, 18)}…
                        </div>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
                        {formatDateTimeBr(bkp.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Registro de Auditoria ({auditLogs.length})
              </h3>
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {log.entity} · {log.action}:
                        </span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">{log.detail}</span>
                      </div>
                      {(log.actorName || log.actorEmail) && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Responsável: {log.actorName || ownerAccount.ownerName} ({log.actorEmail || ownerAccount.ownerEmail})
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                      {formatDateTimeBr(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2) PROPRIETÁRIO DA CONTA (Identificação Oficial & Transferência)      */}
      {/* ===================================================================== */}
      {section === 'proprietario' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-[#174A80] text-white flex items-center justify-center font-bold text-sm">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#D62836]">
                    Proprietário Oficial · Administrador Geral Nuvem
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {ownerAccount.ownerName}
                  </h2>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {ownerAccount.ownerEmail}
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                Conta criada em {formatDateTimeBr(ownerAccount.createdAt)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                <div className="font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
                  Conta de Login (GestFarma)
                </div>
                <div className="font-bold text-slate-900 dark:text-white">
                  {ownerAccount.googleAccountEmail || ownerAccount.ownerEmail}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Identificador principal permanente no banco em nuvem. Outros usuários não podem
                  substituir a propriedade ao entrar no sistema.
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                <div className="font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
                  Conta Google Drive (Integração Separada)
                </div>
                <div className="font-bold text-slate-900 dark:text-white">
                  Não conectada (desativada pelo proprietário)
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  O armazenamento em nuvem e os backups versionados operam diretamente no banco
                  principal Firebase Firestore.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="sm:col-span-8">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nome de Exibição do Proprietário (usado nos relatórios e auditoria)
                </label>
                <input
                  type="text"
                  value={ownerDisplayName}
                  onChange={(e) => setOwnerDisplayName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-4">
                <button
                  type="button"
                  onClick={() => void updateOwnerDisplayName(ownerDisplayName)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#174A80] hover:bg-[#113965] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  Atualizar Nome
                </button>
              </div>
            </div>
          </div>

          {/* Secure Ownership Transfer */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Transferência de Propriedade
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Somente o proprietário oficial atual pode transferir a propriedade do GestFarma
                  mediante confirmação expressa de segurança.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferForm((v) => !v)}
                className="rounded-lg border border-red-300 dark:border-red-800 px-3.5 py-2 text-xs font-semibold text-[#D62836] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
              >
                {showTransferForm ? 'Cancelar' : 'Iniciar Transferência'}
              </button>
            </div>

            {showTransferForm && (
              <form onSubmit={(e) => void handleTransferSubmit(e)} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nome Completo do Novo Proprietário *
                    </label>
                    <input
                      type="text"
                      required
                      value={transferName}
                      onChange={(e) => setTransferName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      E-mail Principal do Novo Proprietário *
                    </label>
                    <input
                      type="email"
                      required
                      value={transferEmail}
                      onChange={(e) => setTransferEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Digite exatamente <strong className="font-mono-tabular">TRANSFERIR PROPRIEDADE</strong> para confirmar *
                  </label>
                  <input
                    type="text"
                    required
                    value={transferConfirmText}
                    onChange={(e) => setTransferConfirmText(e.target.value)}
                    placeholder="TRANSFERIR PROPRIEDADE"
                    className={inputClass}
                  />
                </div>
                {transferFeedback && (
                  <div className="text-xs font-medium text-[#D62836] dark:text-red-400">
                    {transferFeedback}
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-lg bg-[#D62836] hover:bg-[#b81f2c] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Confirmar Transferência de Propriedade
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 3) Identidade, Tema e Exibição */}
      {section === 'aparencia' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Identidade Visual e Logotipo Geral do Sistema
            </h2>

            <div className="flex items-center gap-4">
              <BrandMark logoDataUrl={systemLogoDataUrl || undefined} size="lg" />
              <div className="space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Exibido na visão consolidada ("Todas as empresas") e no cabeçalho geral.
                </p>
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#174A80] hover:bg-[#113965] px-3 py-1.5 text-xs font-semibold text-white">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Enviar Logotipo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={(e) => void handleSystemLogoUpload(e)}
                      className="hidden"
                    />
                  </label>
                  {systemLogoDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setSystemLogoDataUrl('');
                        void updateSettings({ systemLogoDataUrl: '' });
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-[#D62836] dark:text-red-400"
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nome da Plataforma
                </label>
                <input
                  type="text"
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Moeda Padrão
                </label>
                <input type="text" value="Real Brasileiro (R$)" disabled className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Formato de Data
                </label>
                <select
                  value={dateFormat}
                  onChange={(e) => setDateFormat(e.target.value as 'DD/MM/YYYY' | 'YYYY-MM-DD')}
                  className={inputClass}
                >
                  <option value="DD/MM/YYYY">DD/MM/AAAA (Padrão Brasil)</option>
                  <option value="YYYY-MM-DD">AAAA-MM-DD (ISO)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Aparência — Tema Claro, Escuro ou Automático
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              A escolha é salva automaticamente e aplicada a todas as telas, tabelas, gráficos e
              formulários.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  { key: 'light', label: 'Tema Claro', desc: 'Branco, azul e vermelho', Icon: Sun },
                  { key: 'dark', label: 'Tema Escuro', desc: 'Azul-marinho e grafite', Icon: Moon },
                  { key: 'system', label: 'Automático', desc: 'Segue o dispositivo', Icon: Monitor },
                ] as Array<{ key: ThemeMode; label: string; desc: string; Icon: typeof Sun }>
              ).map(({ key, label, desc, Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setThemeMode(key)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    themeMode === key
                      ? 'border-[#D62836] bg-red-50/50 dark:bg-red-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      themeMode === key
                        ? 'text-[#D62836] dark:text-red-400'
                        : 'text-[#174A80] dark:text-blue-400'
                    }`}
                  />
                  <div className="mt-2 text-xs font-bold text-slate-900 dark:text-white">{label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4) Contato, Alertas e Relatórios */}
      {section === 'contato_notificacoes' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Dados de Contato, Notificações e Preferências de Relatórios
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                E-mail Administrativo / Compartilhamento
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                WhatsApp Principal de Contato
              </label>
              <input
                type="text"
                value={contactWhatsapp}
                onChange={(e) => setContactWhatsapp(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Rodapé Padrão dos Relatórios PDF
              </label>
              <input
                type="text"
                value={reportFooter}
                onChange={(e) => setReportFooter(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={showCompanyLogoOnReports}
                onChange={(e) => setShowCompanyLogoOnReports(e.target.checked)}
                className="rounded border-slate-300 text-[#174A80]"
              />
              Exibir automaticamente o logotipo individual da empresa nos relatórios PDF gerados
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Alertas documentais ativos para prazos escalonados: 90, 60, 30, 15 e 7 dias antes do
              vencimento.
            </p>
          </div>
        </div>
      )}

      {/* 5) Categorias Financeiras */}
      {section === 'categorias' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Categorias de Receitas ({revenueCategories.length})
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newRevCat}
                onChange={(e) => setNewRevCat(e.target.value)}
                placeholder="Nova categoria de receita..."
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newRevCat.trim()) return;
                  setRevenueCategories((prev) => Array.from(new Set([...prev, newRevCat.trim()])));
                  setNewRevCat('');
                }}
                className="rounded-lg bg-[#174A80] hover:bg-[#113965] px-3 text-xs font-semibold text-white shrink-0"
              >
                Adicionar
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {revenueCategories.map((cat) => (
                <div key={cat} className="py-2 flex items-center justify-between text-xs">
                  <span className="text-slate-800 dark:text-slate-200">{cat}</span>
                  <button
                    type="button"
                    onClick={() => setRevenueCategories((prev) => prev.filter((c) => c !== cat))}
                    className="text-slate-400 hover:text-[#D62836] p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Categorias de Despesas ({expenseCategories.length})
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newExpCat}
                onChange={(e) => setNewExpCat(e.target.value)}
                placeholder="Nova categoria de despesa..."
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newExpCat.trim()) return;
                  setExpenseCategories((prev) => Array.from(new Set([...prev, newExpCat.trim()])));
                  setNewExpCat('');
                }}
                className="rounded-lg bg-[#174A80] hover:bg-[#113965] px-3 text-xs font-semibold text-white shrink-0"
              >
                Adicionar
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {expenseCategories.map((cat) => (
                <div key={cat} className="py-2 flex items-center justify-between text-xs">
                  <span className="text-slate-800 dark:text-slate-200">{cat}</span>
                  <button
                    type="button"
                    onClick={() => setExpenseCategories((prev) => prev.filter((c) => c !== cat))}
                    className="text-slate-400 hover:text-[#D62836] p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6) Usuários e Permissões (RBAC) */}
      {section === 'usuarios_permissoes' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Controle de Acesso por Empresa e Módulo (RBAC)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Administradores e funcionários possuem usuários próprios e nunca substituem o
                proprietário oficial ({ownerAccount.ownerName}).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeProfile?.id || ''}
                onChange={(e) => setActiveProfileId(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {accessProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({ROLE_LABELS[p.role]})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowUserForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62836] hover:bg-[#b81f2c] px-3 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Usuário
              </button>
            </div>
          </div>

          {showUserForm && (
            <form
              onSubmit={(e) => void handleCreateUser(e)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Cadastrar Usuário com Permissões Explícitas
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    E-mail *
                  </label>
                  <input
                    type="email"
                    required
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Perfil / Papel *
                  </label>
                  <select
                    value={userRole}
                    onChange={(e) => {
                      const r = e.target.value as UserRole;
                      setUserRole(r);
                      setUserModules(defaultModulesForRole(r));
                    }}
                    className={inputClass}
                  >
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {userRole !== 'admin_geral' && (
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Empresas Autorizadas (autorização manual explícita)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {companies.map((c) => {
                        const active = userCompanyIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              setUserCompanyIds((prev) =>
                                prev.includes(c.id)
                                  ? prev.filter((id) => id !== c.id)
                                  : [...prev, c.id],
                              )
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                              active
                                ? 'border-[#174A80] bg-[#174A80] text-white'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {c.tradeName}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Módulos Autorizados
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ALL_MODULES.map((m) => {
                        const active = userModules.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() =>
                              setUserModules((prev) =>
                                prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m],
                              )
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs ${
                              active
                                ? 'border-[#174A80] bg-blue-50 dark:bg-blue-950/60 text-[#174A80] dark:text-blue-200 font-semibold'
                                : 'border-slate-200 dark:border-slate-700 text-slate-400'
                            }`}
                          >
                            {MODULE_LABELS[m]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUserForm(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#D62836] hover:bg-[#b81f2c] px-4 py-2 text-xs font-semibold text-white"
                >
                  Criar Usuário
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Usuário</th>
                    <th className="py-3 px-4 font-semibold">Perfil</th>
                    <th className="py-3 px-4 font-semibold">Empresas Autorizadas (clique para alternar)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {accessProfiles.map((prof) => (
                    <tr key={prof.id}>
                      <td className="py-3 px-4">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {prof.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {prof.email}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#174A80] dark:text-blue-400">
                        {ROLE_LABELS[prof.role]}
                      </td>
                      <td className="py-3 px-4">
                        {prof.role === 'admin_geral' ? (
                          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                            Acesso total a todas as empresas ({companies.length})
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {companies.map((c) => {
                              const allowed = prof.authorizedCompanyIds.includes(c.id);
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => void toggleCompanyAccessForExisting(prof.id, c.id)}
                                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                    allowed
                                      ? 'border-[#174A80] bg-[#174A80] text-white'
                                      : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {c.tradeName.split('·')[0]?.trim() || c.tradeName}
                                </button>
                              );
                            })}
                          </div>
                        )}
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
