import React from 'react';
import {
  ArrowRight,
  Building2,
  FileCheck2,
  Moon,
  ShieldCheck,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { BrandMark } from './BrandMark';

export const LoginScreen: React.FC = () => {
  const { signInWithGoogle, enterDemoMode, authError, resolvedTheme, setThemeMode, settings } =
    useErp();

  const toggleQuickTheme = () => {
    setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark logoDataUrl={settings.systemLogoDataUrl} size="sm" />
            <div>
              <span className="text-lg font-bold tracking-tight text-[#174A80] dark:text-white">
                Gest<span className="text-[#D62836] dark:text-red-500">Farma</span>
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 ml-2.5">
                Gestão Farmacêutica Multiempresa
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleQuickTheme}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-blue-700" />}
            {resolvedTheme === 'dark' ? 'Tema Claro' : 'Tema Escuro'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="mx-auto max-w-6xl w-full px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs font-semibold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              Uma plataforma · Várias empresas · Controle centralizado
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-slate-900 dark:text-white">
              Gestão administrativa, financeira e documental para farmácias sem limite de empresas.
            </h1>

            <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Centralize faturamento diário, receitas, despesas, clientes, funcionários,
              fornecedores, licenças sanitárias e relatórios com identidade individual de cada
              empresa cadastrada.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="pt-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-blue-900 dark:text-blue-300">
                  <Building2 className="h-4 w-4 text-red-600 dark:text-red-500" />
                  Empresas ilimitadas
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Logotipo próprio, CNPJ, CRF e visão individual ou consolidada em tempo real.
                </p>
              </div>
              <div className="pt-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-blue-900 dark:text-blue-300">
                  <TrendingUp className="h-4 w-4 text-red-600 dark:text-red-500" />
                  Financeiro sem duplicidade
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Faturamento diário separado de receitas recebidas, despesas recorrentes e comparativos.
                </p>
              </div>
              <div className="pt-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-blue-900 dark:text-blue-300">
                  <FileCheck2 className="h-4 w-4 text-red-600 dark:text-red-500" />
                  Alertas 90 a 7 dias
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Monitoramento automático de AFE, CRF, Alvará, Licença Sanitária e contratos.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Acessar o GestFarma
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Entre com sua conta Google para persistir em nuvem (Firebase Firestore) ou explore o
                  ambiente demonstrativo imediato.
                </p>
              </div>

              {authError && (
                <div className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  {authError}
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#D62836] hover:bg-[#b81f2c] px-4 py-3 text-sm font-semibold text-white transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Entrar com Google (Nuvem Firestore)
                </button>

                <button
                  type="button"
                  onClick={enterDemoMode}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#174A80]/30 dark:border-blue-800 bg-[#174A80]/10 dark:bg-blue-950/50 hover:bg-[#174A80]/15 dark:hover:bg-blue-900/60 px-4 py-3 text-sm font-semibold text-[#174A80] dark:text-blue-200 transition-colors"
                >
                  Abrir Ambiente Demonstrativo (3 Empresas)
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <p>Banco de dados configurado com isolamento por proprietário e controle RBAC.</p>
                <p>Compatível com hospedagem Vercel e exportação completa em PDF, Excel e JSON.</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
