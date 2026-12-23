import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, GitCompareArrows, Search } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { filterCompaniesBySearch } from '../utils/erpLogic';
import { BrandMark } from './BrandMark';

export const CompanySelector: React.FC = () => {
  const { authorizedCompanies, scope, setScope, settings } = useErp();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [compareMode, setCompareMode] = useState(scope.mode === 'compare');
  const [compareDraft, setCompareDraft] = useState<string[]>(
    scope.mode === 'compare' ? scope.companyIds : [],
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const filteredCompanies = useMemo(
    () => filterCompaniesBySearch(authorizedCompanies, search),
    [authorizedCompanies, search],
  );

  const selectedSingle =
    scope.mode === 'single'
      ? authorizedCompanies.find((c) => c.id === scope.companyId) ?? null
      : null;

  const triggerLabel = useMemo(() => {
    if (scope.mode === 'all') {
      return `Todas as empresas (${authorizedCompanies.length})`;
    }
    if (scope.mode === 'single' && selectedSingle) {
      return selectedSingle.tradeName;
    }
    if (scope.mode === 'compare') {
      return `Comparando ${scope.companyIds.length} empresas`;
    }
    return 'Selecionar empresa';
  }, [scope, authorizedCompanies.length, selectedSingle]);

  const toggleCompareId = (id: string) => {
    setCompareDraft((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const applyComparison = () => {
    if (compareDraft.length >= 2) {
      setScope({ mode: 'compare', companyIds: compareDraft });
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative min-w-0 max-w-[210px] sm:max-w-[320px] flex-1">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setCompareMode(scope.mode === 'compare');
          setCompareDraft(scope.mode === 'compare' ? scope.companyIds : []);
        }}
        className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-800 px-2.5 sm:px-3 py-1.5 text-left transition-colors"
        aria-expanded={open}
        aria-label="Seletor dinâmico de empresas"
      >
        <div className="flex items-center gap-2 min-w-0">
          {selectedSingle ? (
            <BrandMark
              logoDataUrl={selectedSingle.logoDataUrl}
              logoFit={selectedSingle.logoFit}
              label={selectedSingle.tradeName}
              size="xs"
            />
          ) : (
            <BrandMark logoDataUrl={settings.systemLogoDataUrl} size="xs" />
          )}
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-blue-700 dark:text-blue-400 leading-none">
              Escopo ativo
            </div>
            <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
              {triggerLabel}
            </div>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 sm:right-auto sm:w-[370px] mt-2 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome fantasia, razão social ou CNPJ..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setCompareMode(false);
                  setScope({ mode: 'all' });
                  setOpen(false);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                  !compareMode && scope.mode === 'all'
                    ? 'bg-blue-800 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Todas ({authorizedCompanies.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  setCompareMode((v) => !v);
                  if (!compareMode && compareDraft.length === 0) {
                    setCompareDraft(authorizedCompanies.slice(0, 2).map((c) => c.id));
                  }
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                  compareMode
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                Comparar 2+
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {filteredCompanies.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Nenhuma empresa encontrada para "{search}".
              </div>
            ) : (
              filteredCompanies.map((company) => {
                const isSelected = compareMode
                  ? compareDraft.includes(company.id)
                  : scope.mode === 'single' && scope.companyId === company.id;

                return (
                  <button
                    key={company.id}
                    type="button"
                    onClick={() => {
                      if (compareMode) {
                        toggleCompareId(company.id);
                      } else {
                        setScope({ mode: 'single', companyId: company.id });
                        setOpen(false);
                      }
                    }}
                    className={`w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BrandMark
                        logoDataUrl={company.logoDataUrl}
                        logoFit={company.logoFit}
                        label={company.tradeName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {company.tradeName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono-tabular">
                          {company.cnpj} · {company.city}/{company.state}
                          {company.status === 'suspensa' ? ' · Suspensa' : ''}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`h-4 w-4 shrink-0 rounded flex items-center justify-center border ${
                        isSelected
                          ? 'border-blue-700 bg-blue-700 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {compareMode && (
            <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                {compareDraft.length} selecionada(s) (mínimo 2)
              </span>
              <button
                type="button"
                disabled={compareDraft.length < 2}
                onClick={applyComparison}
                className="rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                Aplicar comparativo
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
