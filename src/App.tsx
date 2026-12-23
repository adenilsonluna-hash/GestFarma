import React, { useState } from 'react';
import {
  BarChart3,
  Building2,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Receipt,
  Settings,
  Sun,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ErpProvider, useErp } from './context/ErpContext';
import type { Company, ModuleKey } from './types/erp';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { BrandMark } from './components/BrandMark';
import { CompanySelector } from './components/CompanySelector';
import { CompanyFormModal } from './components/CompanyFormModal';
import { DashboardView } from './components/DashboardView';
import { CompaniesView } from './components/CompaniesView';
import { DailySalesView } from './components/DailySalesView';
import { RevenuesView } from './components/RevenuesView';
import { ExpensesView } from './components/ExpensesView';
import { FinancialPanelView } from './components/FinancialPanelView';
import { ClientsView } from './components/ClientsView';
import { EmployeesView } from './components/EmployeesView';
import { SuppliersView } from './components/SuppliersView';
import { DocumentsView } from './components/DocumentsView';
import { ObligationsView } from './components/ObligationsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { ROLE_LABELS } from './utils/erpLogic';

const NAV_ITEMS: Array<{ key: ModuleKey; label: string; Icon: typeof LayoutDashboard }> = [
  { key: 'dashboard', label: 'Dashboard Geral', Icon: LayoutDashboard },
  { key: 'empresas', label: 'Empresas', Icon: Building2 },
  { key: 'faturamento', label: 'Faturamento Diário', Icon: TrendingUp },
  { key: 'receitas', label: 'Receitas', Icon: Wallet },
  { key: 'despesas', label: 'Despesas', Icon: CreditCard },
  { key: 'financeiro', label: 'Painel Financeiro', Icon: BarChart3 },
  { key: 'clientes', label: 'Clientes', Icon: UserCheck },
  { key: 'funcionarios', label: 'Funcionários', Icon: Users },
  { key: 'fornecedores', label: 'Fornecedores', Icon: Truck },
  { key: 'documentos', label: 'Documentos e Licenças', Icon: FileCheck2 },
  { key: 'obrigacoes', label: 'Contratos e Obrigações', Icon: Receipt },
  { key: 'relatorios', label: 'Relatórios', Icon: FileSpreadsheet },
  { key: 'configuracoes', label: 'Configurações Gerais', Icon: Settings },
];

const WorkspaceShell: React.FC = () => {
  const {
    mode,
    logout,
    activeModule,
    setActiveModule,
    hasModuleAccess,
    hasModuleEdit,
    activeProfile,
    ownerAccount,
    activeSingleCompany,
    resolvedTheme,
    setThemeMode,
    settings,
    toasts,
    dismissToast,
  } = useErp();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);

  if (mode === 'loading') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Carregando GestFarma...
        </div>
      </div>
    );
  }

  if (mode === 'signed_out') {
    return <LoginScreen />;
  }

  const openAddCompany = () => {
    setEditingCompany(null);
    setCompanyModalOpen(true);
  };

  const openEditCompany = (company: Company) => {
    setEditingCompany(company);
    setCompanyModalOpen(true);
  };

  const toggleTheme = () => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const visibleNav = NAV_ITEMS.filter((item) => hasModuleAccess(item.key));

  const renderModule = () => {
    if (!hasModuleAccess(activeModule)) {
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <FileText className="h-8 w-8 text-slate-400 mx-auto mb-2" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Acesso não autorizado a este módulo
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            O perfil ativo ({activeProfile ? ROLE_LABELS[activeProfile.role] : 'Usuário'}) não
            possui permissão para esta área.
          </p>
        </div>
      );
    }

    switch (activeModule) {
      case 'dashboard':
        return <DashboardView onAddCompany={openAddCompany} />;
      case 'empresas':
        return (
          <CompaniesView onAddCompany={openAddCompany} onEditCompany={openEditCompany} />
        );
      case 'faturamento':
        return <DailySalesView />;
      case 'receitas':
        return <RevenuesView />;
      case 'despesas':
        return <ExpensesView />;
      case 'financeiro':
        return <FinancialPanelView />;
      case 'clientes':
        return <ClientsView />;
      case 'funcionarios':
        return <EmployeesView />;
      case 'fornecedores':
        return <SuppliersView />;
      case 'documentos':
        return <DocumentsView />;
      case 'obrigacoes':
        return <ObligationsView />;
      case 'relatorios':
        return <ReportsView />;
      case 'configuracoes':
        return <SettingsView />;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#174A80] dark:bg-slate-900 text-white border-r border-[#113965] dark:border-slate-800">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark
            logoDataUrl={activeSingleCompany?.logoDataUrl || settings.systemLogoDataUrl}
            logoFit={activeSingleCompany?.logoFit}
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight leading-none truncate">
              {settings.platformName === 'GestFarma' ? (
                <>
                  Gest<span className="text-[#ff6b76]">Farma</span>
                </>
              ) : (
                settings.platformName
              )}
            </div>
            <div className="text-[10px] text-blue-100/80 dark:text-slate-400 truncate mt-0.5">
              {activeSingleCompany ? activeSingleCompany.tradeName : 'Gestão Farmacêutica'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden rounded p-1 text-blue-100 hover:bg-white/10"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Menu principal">
        {visibleNav.map(({ key, label, Icon }) => {
          const active = activeModule === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setActiveModule(key);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors text-left ${
                active
                  ? 'bg-[#D62836] text-white font-semibold'
                  : 'text-blue-50/90 dark:text-slate-300 hover:bg-white/10 dark:hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 dark:border-slate-800 space-y-2 shrink-0">
        <div className="px-2 py-1">
          <div className="text-[11px] font-semibold text-white truncate">
            {activeProfile?.fullName || ownerAccount.ownerName}
          </div>
          <div className="text-[10px] text-blue-100/80 dark:text-slate-400 truncate">
            {activeProfile ? ROLE_LABELS[activeProfile.role] : 'Proprietário'} ·{' '}
            {mode === 'cloud' ? 'Nuvem' : 'Demo'}
          </div>
          <div className="text-[10px] text-blue-200/75 dark:text-slate-500 truncate mt-0.5">
            Proprietário: {ownerAccount.ownerName}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-white/20 dark:border-slate-700 bg-white/10 dark:bg-slate-800 hover:bg-white/15 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-200 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[82vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 shrink-0"
              aria-label="Abrir menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <CompanySelector />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              title={resolvedTheme === 'dark' ? 'Alternar para Tema Claro' : 'Alternar para Tema Escuro'}
              aria-label={resolvedTheme === 'dark' ? 'Tema Claro' : 'Tema Escuro'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-blue-800" />
              )}
              <span className="hidden md:inline">
                {resolvedTheme === 'dark' ? 'Claro' : 'Escuro'}
              </span>
            </button>

            {hasModuleEdit('empresas') && (
              <button
                type="button"
                onClick={openAddCompany}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D62836] hover:bg-[#b81f2c] px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-white transition-colors shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span className="sm:hidden">Nova</span>
                <span className="hidden sm:inline">NOVA EMPRESA</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {renderModule()}
        </main>
      </div>

      {/* Company Form Modal */}
      <CompanyFormModal
        open={companyModalOpen}
        editingCompany={editingCompany}
        onClose={() => setCompanyModalOpen(false)}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="no-print fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`rounded-lg border px-4 py-2.5 text-xs font-medium shadow-lg flex items-center justify-between gap-3 ${
                toast.tone === 'error'
                  ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950 text-red-800 dark:text-red-200'
                  : toast.tone === 'warning'
                    ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-200'
                    : 'border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <WorkspaceShell />
      </ErpProvider>
    </ErrorBoundary>
  );
}
