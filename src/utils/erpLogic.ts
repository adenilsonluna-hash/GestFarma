import type {
  AccessProfile,
  AlertLevel,
  Client,
  Company,
  CompanyDocument,
  CompanyMetricsRow,
  DailySale,
  DailySalesAnalytics,
  DashboardKpis,
  DocumentType,
  Employee,
  EmployeePaymentType,
  Expense,
  ModuleKey,
  ObligationCategory,
  Periodicity,
  Revenue,
  SelectionScope,
  Supplier,
  TaxRegime,
  UserRole,
} from '../types/erp';

export const TAX_REGIME_LABELS: Record<TaxRegime, string> = {
  simples_nacional: 'Simples Nacional',
  lucro_presumido: 'Lucro Presumido',
  lucro_real: 'Lucro Real',
  mei: 'MEI',
};

export const PERIODICITY_LABELS: Record<Periodicity, string> = {
  diaria: 'Diária',
  mensal: 'Mensal',
  anual: 'Anual',
  avulsa: 'Avulsa',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin_geral: 'Administrador Geral',
  gerente: 'Gerente',
  financeiro: 'Financeiro',
  rh: 'RH',
  consulta: 'Consulta',
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  cnpj: 'Cartão CNPJ',
  inscricao_estadual: 'Inscrição Estadual',
  inscricao_municipal: 'Inscrição Municipal',
  contrato_social: 'Contrato Social',
  crf: 'Certidão CRF',
  regularidade_tecnica: 'Regularidade Técnica',
  alvara_municipal: 'Alvará Municipal',
  licenca_sanitaria: 'Licença Sanitária',
  afe: 'AFE (ANVISA)',
  ae: 'AE (Autorização Especial)',
  bombeiros: 'AVCB / Bombeiros',
  certidoes: 'Certidões Negativas',
  contratos: 'Contratos',
  outros: 'Outros Documentos',
};

export const OBLIGATION_CATEGORY_LABELS: Record<ObligationCategory, string> = {
  aluguel: 'Aluguel',
  fornecedores: 'Fornecedores',
  servicos: 'Serviços',
  funcionarios: 'Funcionários',
  seguros: 'Seguros',
  licencas: 'Licenças',
  taxas: 'Taxas',
  outras: 'Outras',
};

export const EMPLOYEE_PAYMENT_LABELS: Record<EmployeePaymentType, string> = {
  salario: 'Salário',
  adiantamento: 'Adiantamento',
  hora_extra: 'Horas Extras',
  comissao: 'Comissão',
  gratificacao: 'Gratificação',
  ferias: 'Férias',
  decimo_terceiro: '13º Salário',
  beneficio: 'Benefício',
  rescisao: 'Rescisão',
  desconto: 'Desconto',
};

export const MODULE_LABELS: Record<ModuleKey, string> = {
  dashboard: 'Dashboard Geral',
  empresas: 'Empresas',
  faturamento: 'Faturamento Diário',
  receitas: 'Receitas',
  despesas: 'Despesas',
  financeiro: 'Painel Financeiro',
  clientes: 'Clientes',
  funcionarios: 'Funcionários',
  fornecedores: 'Fornecedores',
  documentos: 'Documentos e Licenças',
  obrigacoes: 'Contratos e Obrigações',
  relatorios: 'Relatórios',
  configuracoes: 'Configurações Gerais',
};

export const ALL_MODULES: ModuleKey[] = [
  'dashboard',
  'empresas',
  'faturamento',
  'receitas',
  'despesas',
  'financeiro',
  'clientes',
  'funcionarios',
  'fornecedores',
  'documentos',
  'obrigacoes',
  'relatorios',
  'configuracoes',
];

export const DEFAULT_REVENUE_CATEGORIES: string[] = [
  'Repasse Convênios / PBM',
  'Farmácia Popular',
  'Recebimento Cartões',
  'Recebimento PIX / Transferência',
  'Serviços Farmacêuticos',
  'Bonificações de Fornecedores',
  'Reembolsos e Estornos',
  'Outras Receitas',
];

export const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  'Aluguel',
  'Energia',
  'Água',
  'Internet',
  'Telefone',
  'Salários',
  'Encargos',
  'Contabilidade',
  'Impostos',
  'Fornecedores',
  'Manutenção',
  'Taxas',
  'Licenças',
  'Outras despesas',
];

export const DEFAULT_NOTIFY_DAYS: number[] = [90, 60, 30, 15, 7];

export function stripDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatCnpj(value: string): string {
  const digits = stripDigits(value).slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

export function formatCpf(value: string): string {
  const digits = stripDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function formatCpfOrCnpj(value: string): string {
  const digits = stripDigits(value);
  return digits.length <= 11 ? formatCpf(digits) : formatCnpj(digits);
}

export function isValidCpf(value: string): boolean {
  const digits = stripDigits(value);
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(digits[i]) * (10 - i);
  }
  let check = (sum * 10) % 11;
  if (check === 10) check = 0;
  if (check !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += Number(digits[i]) * (11 - i);
  }
  check = (sum * 10) % 11;
  if (check === 10) check = 0;
  return check === Number(digits[10]);
}

export function isValidCnpj(value: string): boolean {
  const digits = stripDigits(value);
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (slice: string, weights: number[]): number => {
    const sum = slice.split('').reduce((acc, ch, idx) => acc + Number(ch) * weights[idx], 0);
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };

  const d1 = calcDigit(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  if (d1 !== Number(digits[12])) return false;

  const d2 = calcDigit(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d2 === Number(digits[13]);
}

export function isValidCpfOrCnpj(value: string): boolean {
  const digits = stripDigits(value);
  if (digits.length === 11) return isValidCpf(digits);
  if (digits.length === 14) return isValidCnpj(digits);
  return false;
}

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateDisplay(isoDate: string, format: 'DD/MM/YYYY' | 'YYYY-MM-DD' = 'DD/MM/YYYY'): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  if (format === 'YYYY-MM-DD') return `${match[1]}-${match[2]}-${match[3]}`;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function todayIsoDate(referenceDate = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntil(isoDate: string, referenceDate = new Date()): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return 9999;
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getGraduatedAlert(
  expirationDate: string,
  referenceDate = new Date(),
): { level: AlertLevel; daysRemaining: number; label: string } {
  const days = getDaysUntil(expirationDate, referenceDate);
  if (days < 0) {
    return {
      level: 'vencido',
      daysRemaining: days,
      label: `Vencido há ${Math.abs(days)}d`,
    };
  }
  if (days <= 7) {
    return {
      level: '7d',
      daysRemaining: days,
      label: days === 0 ? 'Vence hoje' : `Vence em ${days}d (≤ 7d)`,
    };
  }
  if (days <= 15) {
    return { level: '15d', daysRemaining: days, label: `Vence em ${days}d (≤ 15d)` };
  }
  if (days <= 30) {
    return { level: '30d', daysRemaining: days, label: `Vence em ${days}d (≤ 30d)` };
  }
  if (days <= 60) {
    return { level: '60d', daysRemaining: days, label: `Vence em ${days}d (≤ 60d)` };
  }
  if (days <= 90) {
    return { level: '90d', daysRemaining: days, label: `Vence em ${days}d (≤ 90d)` };
  }
  return { level: 'regular', daysRemaining: days, label: `Vigente (${days}d)` };
}

export function getNextRecurrenceDate(isoDate: string, periodicity: Periodicity): string | null {
  if (periodicity === 'avulsa') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (periodicity === 'diaria') {
    date.setDate(date.getDate() + 1);
  } else if (periodicity === 'mensal') {
    date.setMonth(date.getMonth() + 1);
  } else if (periodicity === 'anual') {
    date.setFullYear(date.getFullYear() + 1);
  }
  return todayIsoDate(date);
}

export function filterCompaniesBySearch(companies: Company[], query: string): Company[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return companies;

  const digits = stripDigits(trimmed);
  const isPureDigitsQuery = /^\d[\d\s]*$/.test(trimmed) && digits.length >= 2;

  return companies.filter((c) => {
    const matchesText =
      c.tradeName.toLowerCase().includes(trimmed) ||
      c.legalName.toLowerCase().includes(trimmed) ||
      c.city.toLowerCase().includes(trimmed) ||
      c.cnpj.toLowerCase().includes(trimmed);
    const matchesCnpjDigits = isPureDigitsQuery && stripDigits(c.cnpj).includes(digits);
    return matchesText || matchesCnpjDigits;
  });
}

export function findDuplicateClientByDocument(
  clients: Client[],
  document: string,
  ignoreClientId?: string,
): Client | null {
  const digits = stripDigits(document);
  if (digits.length < 11) return null;
  return (
    clients.find(
      (c) => c.id !== ignoreClientId && stripDigits(c.document) === digits,
    ) ?? null
  );
}

export function findDuplicateSupplierByDocument(
  suppliers: Supplier[],
  document: string,
  ignoreSupplierId?: string,
): Supplier | null {
  const digits = stripDigits(document);
  if (digits.length < 11) return null;
  return (
    suppliers.find(
      (s) => s.id !== ignoreSupplierId && stripDigits(s.document) === digits,
    ) ?? null
  );
}

export function getAuthorizedCompanies(
  companies: Company[],
  profile: AccessProfile | null,
): Company[] {
  if (!profile) return companies;
  if (profile.role === 'admin_geral') return companies;
  const allowed = new Set(profile.authorizedCompanyIds);
  return companies.filter((c) => allowed.has(c.id));
}

export function getEffectiveCompanyIds(
  authorizedCompanies: Company[],
  scope: SelectionScope,
): string[] {
  const authIds = new Set(authorizedCompanies.map((c) => c.id));
  if (scope.mode === 'single') {
    return authIds.has(scope.companyId) ? [scope.companyId] : authorizedCompanies.map((c) => c.id);
  }
  if (scope.mode === 'compare') {
    const valid = scope.companyIds.filter((id) => authIds.has(id));
    return valid.length > 0 ? valid : authorizedCompanies.map((c) => c.id);
  }
  return authorizedCompanies.map((c) => c.id);
}

export function canAccessModule(profile: AccessProfile | null, module: ModuleKey): boolean {
  if (!profile) return true;
  if (!profile.active) return false;
  if (profile.role === 'admin_geral') return true;
  return profile.authorizedModules.includes(module);
}

export function canEditModule(profile: AccessProfile | null, module: ModuleKey): boolean {
  if (!profile) return true;
  if (!profile.active) return false;
  if (profile.role === 'admin_geral') return true;
  if (profile.role === 'consulta') return false;
  if (!profile.authorizedModules.includes(module)) return false;
  if (module === 'configuracoes') return false;
  if (profile.role === 'gerente') return true;
  if (profile.role === 'financeiro') {
    return ['faturamento', 'receitas', 'despesas', 'financeiro', 'obrigacoes', 'fornecedores'].includes(module);
  }
  if (profile.role === 'rh') {
    return ['funcionarios', 'documentos'].includes(module);
  }
  return false;
}

export function defaultModulesForRole(role: UserRole): ModuleKey[] {
  switch (role) {
    case 'admin_geral':
      return [...ALL_MODULES];
    case 'gerente':
      return ALL_MODULES.filter((m) => m !== 'configuracoes');
    case 'financeiro':
      return ['dashboard', 'faturamento', 'receitas', 'despesas', 'financeiro', 'fornecedores', 'obrigacoes', 'relatorios'];
    case 'rh':
      return ['dashboard', 'funcionarios', 'documentos', 'relatorios'];
    case 'consulta':
      return ['dashboard', 'faturamento', 'financeiro', 'clientes', 'documentos', 'relatorios'];
  }
}

export function computeDashboardKpis(params: {
  companies: Company[];
  effectiveCompanyIds: string[];
  dailySales: DailySale[];
  revenues: Revenue[];
  expenses: Expense[];
  clients: Client[];
  employees: Employee[];
  suppliers: Supplier[];
  documents: CompanyDocument[];
  referenceDate?: Date;
}): DashboardKpis {
  const {
    companies,
    effectiveCompanyIds,
    dailySales,
    revenues,
    expenses,
    clients,
    employees,
    suppliers,
    documents,
    referenceDate = new Date(),
  } = params;

  const idSet = new Set(effectiveCompanyIds);
  const scopedCompanies = companies.filter((c) => idSet.has(c.id));

  const todayStr = todayIsoDate(referenceDate);
  const currentMonthPrefix = todayStr.slice(0, 7);
  const currentYearPrefix = todayStr.slice(0, 4);

  const activeSales = dailySales.filter((s) => !s.deleted && idSet.has(s.companyId));
  const activeRevenues = revenues.filter((r) => !r.deleted && r.status !== 'cancelada' && idSet.has(r.companyId));
  const activeExpenses = expenses.filter((e) => !e.deleted && e.status !== 'cancelada' && idSet.has(e.companyId));
  const activeDocs = documents.filter((d) => !d.deleted && idSet.has(d.companyId));
  const scopedEmployees = employees.filter((e) => idSet.has(e.companyId));
  const scopedClients = clients.filter(
    (c) => c.status === 'ativo' && c.relatedCompanyIds.some((cid) => idSet.has(cid)),
  );
  const scopedSuppliers = suppliers.filter(
    (s) => s.status === 'ativo' && s.servedCompanyIds.some((cid) => idSet.has(cid)),
  );

  const companyRows: CompanyMetricsRow[] = scopedCompanies.map((company) => {
    const cSales = activeSales.filter((s) => s.companyId === company.id);
    const cRevs = activeRevenues.filter((r) => r.companyId === company.id);
    const cExps = activeExpenses.filter((e) => e.companyId === company.id);
    const cEmps = scopedEmployees.filter((e) => e.companyId === company.id && e.status !== 'desligado');
    const cDocs = activeDocs.filter((d) => d.companyId === company.id);
    const cClients = scopedClients.filter((c) => c.relatedCompanyIds.includes(company.id));

    const dailySalesToday = cSales
      .filter((s) => s.date === todayStr)
      .reduce((acc, s) => acc + s.totalAmount, 0);
    const monthlySales = cSales
      .filter((s) => s.date.startsWith(currentMonthPrefix))
      .reduce((acc, s) => acc + s.totalAmount, 0);
    const annualSales = cSales
      .filter((s) => s.date.startsWith(currentYearPrefix))
      .reduce((acc, s) => acc + s.totalAmount, 0);

    const receivedRevenues = cRevs.reduce((acc, r) => acc + r.receivedAmount, 0);
    const pendingRevenues = cRevs
      .filter((r) => r.status === 'pendente' || r.status === 'parcial')
      .reduce((acc, r) => acc + Math.max(0, r.expectedAmount - r.receivedAmount), 0);

    const paidExpenses = cExps.reduce((acc, e) => acc + e.paidAmount, 0);
    const pendingExpenses = cExps
      .filter((e) => e.status === 'pendente' || e.status === 'vencida')
      .reduce((acc, e) => acc + Math.max(0, e.expectedAmount - e.paidAmount), 0);
    const overdueExpenses = cExps
      .filter((e) => e.status === 'vencida' || (e.status === 'pendente' && getDaysUntil(e.dueDate, referenceDate) < 0))
      .reduce((acc, e) => acc + Math.max(0, e.expectedAmount - e.paidAmount), 0);

    let expiredDocs = 0;
    let expiringDocs = 0;
    for (const d of cDocs) {
      const alert = getGraduatedAlert(d.expirationDate, referenceDate);
      if (alert.level === 'vencido') expiredDocs += 1;
      else if (alert.level !== 'regular') expiringDocs += 1;
    }

    // Resultado financeiro: Receitas recebidas - Despesas pagas (sem duplicar com faturamento bruto)
    const netResult = receivedRevenues - paidExpenses;

    return {
      company,
      dailySalesToday,
      monthlySales,
      annualSales,
      receivedRevenues,
      pendingRevenues,
      paidExpenses,
      pendingExpenses,
      overdueExpenses,
      netResult,
      activeEmployees: cEmps.length,
      clientsCount: cClients.length,
      expiredDocs,
      expiringDocs,
    };
  });

  const dailySalesToday = companyRows.reduce((acc, r) => acc + r.dailySalesToday, 0);
  const monthlySales = companyRows.reduce((acc, r) => acc + r.monthlySales, 0);
  const annualSales = companyRows.reduce((acc, r) => acc + r.annualSales, 0);
  const receivedRevenues = companyRows.reduce((acc, r) => acc + r.receivedRevenues, 0);
  const pendingRevenues = companyRows.reduce((acc, r) => acc + r.pendingRevenues, 0);
  const paidExpenses = companyRows.reduce((acc, r) => acc + r.paidExpenses, 0);
  const pendingExpenses = companyRows.reduce((acc, r) => acc + r.pendingExpenses, 0);
  const overdueExpenses = companyRows.reduce((acc, r) => acc + r.overdueExpenses, 0);
  const netResult = receivedRevenues - paidExpenses;
  const estimatedBalance = netResult + pendingRevenues - pendingExpenses;

  return {
    companiesCount: scopedCompanies.length,
    activeCompaniesCount: scopedCompanies.filter((c) => c.status === 'ativa').length,
    dailySalesToday,
    monthlySales,
    annualSales,
    receivedRevenues,
    pendingRevenues,
    paidExpenses,
    pendingExpenses,
    overdueExpenses,
    netResult,
    estimatedBalance,
    clientsCount: scopedClients.length,
    activeEmployeesCount: companyRows.reduce((acc, r) => acc + r.activeEmployees, 0),
    suppliersCount: scopedSuppliers.length,
    expiringDocumentsCount: companyRows.reduce((acc, r) => acc + r.expiringDocs, 0),
    expiredDocumentsCount: companyRows.reduce((acc, r) => acc + r.expiredDocs, 0),
    companyRows,
  };
}

export function computeDailySalesAnalytics(sales: DailySale[]): DailySalesAnalytics {
  const active = sales.filter((s) => !s.deleted);
  const byDateMap = new Map<string, { total: number; salesCount: number }>();

  let totalGross = 0;
  let totalSalesCount = 0;
  const byMethod = { cash: 0, pix: 0, debit: 0, credit: 0, other: 0 };

  for (const s of active) {
    totalGross += s.totalAmount;
    totalSalesCount += s.salesCount;
    byMethod.cash += s.cashAmount;
    byMethod.pix += s.pixAmount;
    byMethod.debit += s.debitAmount;
    byMethod.credit += s.creditAmount;
    byMethod.other += s.otherAmount;

    const current = byDateMap.get(s.date) ?? { total: 0, salesCount: 0 };
    current.total += s.totalAmount;
    current.salesCount += s.salesCount;
    byDateMap.set(s.date, current);
  }

  const byDate = Array.from(byDateMap.entries())
    .map(([date, stats]) => ({ date, total: stats.total, salesCount: stats.salesCount }))
    .sort((a, b) => a.date.localeCompare(b.date));

  let bestDay: { date: string; amount: number } | null = null;
  let worstDay: { date: string; amount: number } | null = null;

  for (const day of byDate) {
    if (!bestDay || day.total > bestDay.amount) {
      bestDay = { date: day.date, amount: day.total };
    }
    if (!worstDay || day.total < worstDay.amount) {
      worstDay = { date: day.date, amount: day.total };
    }
  }

  return {
    totalGross,
    totalSalesCount,
    averageDaily: byDate.length > 0 ? totalGross / byDate.length : 0,
    averageTicket: totalSalesCount > 0 ? totalGross / totalSalesCount : 0,
    bestDay,
    worstDay,
    byMethod,
    byDate,
  };
}

export interface ParsedSaleRow {
  date: string;
  cashAmount: number;
  pixAmount: number;
  debitAmount: number;
  creditAmount: number;
  otherAmount: number;
  totalAmount: number;
  salesCount: number;
  notes: string;
}

export function parseSalesCsv(csvText: string): { rows: ParsedSaleRow[]; errors: string[] } {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { rows: [], errors: ['Arquivo CSV vazio.'] };
  }

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const rows: ParsedSaleRow[] = [];
  const errors: string[] = [];

  const parseNum = (raw: string | undefined): number => {
    if (!raw) return 0;
    const cleaned = raw.trim().replace(/^R\$\s*/i, '').replace(/\./g, '').replace(',', '.');
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const normalizeDate = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
    if (br) return `${br[3]}-${br[2]}-${br[1]}`;
    return null;
  };

  const firstParts = lines[0].toLowerCase().split(delimiter);
  const startIndex = firstParts[0].includes('data') || firstParts[0].includes('date') ? 1 : 0;

  for (let i = startIndex; i < lines.length; i += 1) {
    const parts = lines[i].split(delimiter).map((p) => p.replace(/^"|"$/g, '').trim());
    const date = normalizeDate(parts[0] ?? '');
    if (!date) {
      errors.push(`Linha ${i + 1}: data inválida ("${parts[0] ?? ''}"). Use AAAA-MM-DD ou DD/MM/AAAA.`);
      continue;
    }

    const cashAmount = parseNum(parts[1]);
    const pixAmount = parseNum(parts[2]);
    const debitAmount = parseNum(parts[3]);
    const creditAmount = parseNum(parts[4]);
    const otherAmount = parseNum(parts[5]);
    const salesCount = Math.round(parseNum(parts[6]));
    const notes = (parts[7] ?? 'Importado via CSV').slice(0, 400);
    const sum = cashAmount + pixAmount + debitAmount + creditAmount + otherAmount;

    if (sum <= 0) {
      errors.push(`Linha ${i + 1}: valor total zerado.`);
      continue;
    }

    rows.push({
      date,
      cashAmount,
      pixAmount,
      debitAmount,
      creditAmount,
      otherAmount,
      totalAmount: Number(sum.toFixed(2)),
      salesCount: salesCount > 0 ? salesCount : 1,
      notes,
    });
  }

  return { rows, errors };
}

export function buildCsvContent(headers: string[], rows: Array<Array<string | number>>): string {
  const escapeCell = (value: string | number): string => {
    const str = String(value ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escapeCell).join(';');
  const bodyLines = rows.map((row) => row.map(escapeCell).join(';'));
  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
}

export function downloadTextFile(content: string, filename: string, mimeType = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function compressLogoImageFile(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
    throw new Error('Formato não suportado. Envie PNG, JPG, WEBP ou SVG.');
  }
  if (file.type === 'image/svg+xml') {
    const text = await file.text();
    const encoded = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(text)))}`;
    if (encoded.length > 140000) {
      throw new Error('O arquivo SVG excede o limite de 100 KB.');
    }
    return encoded;
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler a imagem selecionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexto gráfico indisponível.'));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const pngUrl = canvas.toDataURL('image/png');
        if (pngUrl.length <= 135000) {
          resolve(pngUrl);
          return;
        }
        const jpgUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(jpgUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
