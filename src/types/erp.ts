export type TaxRegime = 'simples_nacional' | 'lucro_presumido' | 'lucro_real' | 'mei';
export type CompanyStatus = 'ativa' | 'suspensa';
export type LogoFit = 'contain' | 'cover';
export type ThemeMode = 'light' | 'dark' | 'system';

export type Periodicity = 'diaria' | 'mensal' | 'anual' | 'avulsa';
export type RevenueStatus = 'recebida' | 'pendente' | 'parcial' | 'cancelada';
export type ExpenseStatus = 'paga' | 'pendente' | 'vencida' | 'cancelada';

export type ContractType = 'clt' | 'pj' | 'estagio' | 'temporario';
export type EmployeeStatus = 'ativo' | 'ferias' | 'afastado' | 'desligado';

export type EmployeePaymentType =
  | 'salario'
  | 'adiantamento'
  | 'hora_extra'
  | 'comissao'
  | 'gratificacao'
  | 'ferias'
  | 'decimo_terceiro'
  | 'beneficio'
  | 'rescisao'
  | 'desconto';

export type DocumentType =
  | 'cnpj'
  | 'inscricao_estadual'
  | 'inscricao_municipal'
  | 'contrato_social'
  | 'crf'
  | 'regularidade_tecnica'
  | 'alvara_municipal'
  | 'licenca_sanitaria'
  | 'afe'
  | 'ae'
  | 'bombeiros'
  | 'certidoes'
  | 'contratos'
  | 'outros';

export type ObligationCategory =
  | 'aluguel'
  | 'fornecedores'
  | 'servicos'
  | 'funcionarios'
  | 'seguros'
  | 'licencas'
  | 'taxas'
  | 'outras';

export type ObligationStatus = 'vigente' | 'em_renovacao' | 'encerrado';

export type UserRole = 'admin_geral' | 'gerente' | 'financeiro' | 'rh' | 'consulta';

export type ModuleKey =
  | 'dashboard'
  | 'empresas'
  | 'faturamento'
  | 'receitas'
  | 'despesas'
  | 'financeiro'
  | 'clientes'
  | 'funcionarios'
  | 'fornecedores'
  | 'documentos'
  | 'obrigacoes'
  | 'relatorios'
  | 'configuracoes';

export type ReportType =
  | 'faturamento_diario'
  | 'faturamento_mensal'
  | 'faturamento_anual'
  | 'receitas'
  | 'despesas'
  | 'resultado_financeiro'
  | 'comparativo_empresas'
  | 'clientes_cadastrados'
  | 'funcionarios'
  | 'pagamentos_funcionarios'
  | 'fornecedores'
  | 'documentos_vencendo'
  | 'documentos_vencidos'
  | 'contratos_obrigacoes'
  | 'relatorio_geral_empresa';

export type AlertLevel = 'vencido' | '7d' | '15d' | '30d' | '60d' | '90d' | 'regular';

export interface Company {
  id: string;
  ownerId: string;
  tradeName: string;
  legalName: string;
  cnpj: string;
  stateRegistration: string;
  municipalRegistration: string;
  primaryCnae: string;
  secondaryCnaes: string;
  taxRegime: TaxRegime;
  openingDate: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  whatsapp: string;
  email: string;
  legalResponsibleName: string;
  legalResponsibleCpf: string;
  technicalResponsibleName: string;
  technicalResponsibleCpf: string;
  crfNumber: string;
  crfState: string;
  rtStartDate: string;
  logoDataUrl?: string;
  logoFit: LogoFit;
  status: CompanyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DailySale {
  id: string;
  ownerId: string;
  companyId: string;
  date: string; // YYYY-MM-DD
  totalAmount: number;
  cashAmount: number;
  pixAmount: number;
  debitAmount: number;
  creditAmount: number;
  otherAmount: number;
  salesCount: number;
  notes: string;
  attachmentName?: string;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Revenue {
  id: string;
  ownerId: string;
  companyId: string;
  description: string;
  category: string;
  periodicity: Periodicity;
  expectedAmount: number;
  receivedAmount: number;
  competenceDate: string;
  receiptDate: string;
  paymentMethod: string;
  status: RevenueStatus;
  recurring: boolean;
  notes: string;
  attachmentName?: string;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseHistoryItem {
  at: string;
  action: string;
}

export interface Expense {
  id: string;
  ownerId: string;
  companyId: string;
  description: string;
  category: string;
  beneficiary: string;
  periodicity: Periodicity;
  expectedAmount: number;
  paidAmount: number;
  competenceDate: string;
  dueDate: string;
  paymentDate: string;
  paymentMethod: string;
  status: ExpenseStatus;
  recurring: boolean;
  notes: string;
  attachmentName?: string;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Client {
  id: string;
  ownerId: string;
  name: string;
  document: string; // CPF ou CNPJ
  birthDate: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  notes: string;
  relatedCompanyIds: string[];
  status: 'ativo' | 'inativo';
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  id: string;
  ownerId: string;
  companyId: string;
  fullName: string;
  cpf: string;
  rg: string;
  birthDate: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  roleTitle: string;
  admissionDate: string;
  baseSalary: number;
  contractType: ContractType;
  workSchedule: string;
  nextVacationDate: string;
  terminationDate: string;
  status: EmployeeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeePayment {
  id: string;
  ownerId: string;
  companyId: string;
  employeeId: string;
  paymentType: EmployeePaymentType;
  referenceMonth: string; // YYYY-MM
  paymentDate: string; // YYYY-MM-DD
  amount: number;
  notes: string;
  attachmentName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  ownerId: string;
  legalName: string;
  tradeName: string;
  document: string;
  registrationStatus: string;
  cnae: string;
  address: string;
  category: string;
  contactName: string;
  phone: string;
  email: string;
  servedCompanyIds: string[];
  notes: string;
  status: 'ativo' | 'inativo';
  createdAt: string;
  updatedAt: string;
}

export interface CompanyDocument {
  id: string;
  ownerId: string;
  companyId: string;
  title: string;
  docType: DocumentType;
  documentNumber: string;
  issuer: string;
  issueDate: string;
  expirationDate: string;
  attachmentName?: string;
  notes: string;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Obligation {
  id: string;
  ownerId: string;
  companyId: string;
  title: string;
  category: ObligationCategory;
  counterparty: string;
  amount: number;
  startDate: string;
  dueDate: string;
  status: ObligationStatus;
  attachmentName?: string;
  notes: string;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AccessProfile {
  id: string;
  ownerId: string;
  fullName: string;
  email: string;
  role: UserRole;
  authorizedCompanyIds: string[];
  authorizedModules: ModuleKey[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SystemSettings {
  ownerId: string;
  platformName: string;
  systemLogoDataUrl?: string;
  themeMode: ThemeMode;
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD';
  currency: string;
  contactEmail: string;
  contactWhatsapp: string;
  notifyDays: number[];
  revenueCategories: string[];
  expenseCategories: string[];
  reportFooter: string;
  showCompanyLogoOnReports: boolean;
  updatedAt: string;
}

export type SelectionScope =
  | { mode: 'all' }
  | { mode: 'single'; companyId: string }
  | { mode: 'compare'; companyIds: string[] };

export interface CompanyMetricsRow {
  company: Company;
  dailySalesToday: number;
  monthlySales: number;
  annualSales: number;
  receivedRevenues: number;
  pendingRevenues: number;
  paidExpenses: number;
  pendingExpenses: number;
  overdueExpenses: number;
  netResult: number;
  activeEmployees: number;
  clientsCount: number;
  expiredDocs: number;
  expiringDocs: number;
}

export interface DashboardKpis {
  companiesCount: number;
  activeCompaniesCount: number;
  dailySalesToday: number;
  monthlySales: number;
  annualSales: number;
  receivedRevenues: number;
  pendingRevenues: number;
  paidExpenses: number;
  pendingExpenses: number;
  overdueExpenses: number;
  netResult: number;
  estimatedBalance: number;
  clientsCount: number;
  activeEmployeesCount: number;
  suppliersCount: number;
  expiringDocumentsCount: number;
  expiredDocumentsCount: number;
  companyRows: CompanyMetricsRow[];
}

export interface DailySalesAnalytics {
  totalGross: number;
  totalSalesCount: number;
  averageDaily: number;
  averageTicket: number;
  bestDay: { date: string; amount: number } | null;
  worstDay: { date: string; amount: number } | null;
  byMethod: {
    cash: number;
    pix: number;
    debit: number;
    credit: number;
    other: number;
  };
  byDate: Array<{
    date: string;
    total: number;
    salesCount: number;
  }>;
}

export type SyncStatus = 'atualizado' | 'pendente' | 'falha';
export type BackupTrigger = 'manual' | 'automatico' | 'saida' | 'pre_restauracao';
export type BackupStorageTarget = 'firestore_cloud' | 'google_drive' | 'local_export';

export interface OwnerAccount {
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  googleAccountEmail: string;
  driveAccountEmail: string;
  driveConnected: boolean;
  lastSyncAt: string;
  lastBackupAt: string;
  syncStatus: SyncStatus;
  dataVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackupPayloadData {
  companies: Company[];
  dailySales: DailySale[];
  revenues: Revenue[];
  expenses: Expense[];
  clients: Client[];
  employees: Employee[];
  employeePayments: EmployeePayment[];
  suppliers: Supplier[];
  documents: CompanyDocument[];
  obligations: Obligation[];
  accessProfiles: AccessProfile[];
  settings: SystemSettings;
  attachments: Record<string, string>;
  ownerAccount?: OwnerAccount;
}

export interface EncryptedPayload {
  algorithm: 'AES-GCM';
  iv: string;
  salt: string;
  ciphertext: string;
}

export interface BackupEnvelope {
  format: 'gestfarma-backup';
  schemaVersion: '2.0';
  versionId: string;
  fileName: string;
  createdAt: string;
  createdByName: string;
  createdByEmail: string;
  ownerName: string;
  ownerEmail: string;
  trigger: BackupTrigger;
  encrypted: boolean;
  checksum: string;
  recordCount: number;
  attachmentCount: number;
  companyCount: number;
  data?: BackupPayloadData;
  encryptedPayload?: EncryptedPayload;
}

export interface BackupRecord {
  id: string;
  ownerId: string;
  versionId: string;
  fileName: string;
  createdByName: string;
  createdByEmail: string;
  trigger: BackupTrigger;
  checksum: string;
  recordCount: number;
  attachmentCount: number;
  companyCount: number;
  storageTarget: BackupStorageTarget;
  payloadJson: string;
  createdAt: string;
}

export interface SyncConflict {
  id: string;
  collection: string;
  recordId: string;
  companyId?: string;
  label: string;
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  localRecord: Record<string, unknown>;
  remoteRecord: Record<string, unknown>;
  detectedAt: string;
  resolved: boolean;
}

export interface ImportInspectionSummary {
  formatValid: boolean;
  integrityValid: boolean;
  compatible: boolean;
  encrypted: boolean;
  requiresPassphrase: boolean;
  schemaVersion: string;
  versionId: string;
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
  companies: Array<{ id: string; tradeName: string; cnpj: string }>;
  recordCount: number;
  attachmentCount: number;
  duplicateIds: number;
  newerLocalConflicts: number;
  envelope?: BackupEnvelope;
  decryptedData?: BackupPayloadData;
  errorMessage?: string;
}

export interface AuditLogEntry {
  id: string;
  ownerId?: string;
  timestamp: string;
  entity: string;
  action: string;
  detail: string;
  actorName: string;
  actorEmail: string;
  result: 'sucesso' | 'aviso' | 'falha';
}
