import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  canAccessModule,
  canEditModule,
  computeDailySalesAnalytics,
  computeDashboardKpis,
  filterCompaniesBySearch,
  findDuplicateClientByDocument,
  formatCnpj,
  formatCpf,
  getAuthorizedCompanies,
  getGraduatedAlert,
  getNextRecurrenceDate,
  isValidCnpj,
  isValidCpf,
  parseSalesCsv,
} from './erpLogic.ts';
import type {
  AccessProfile,
  Client,
  Company,
  CompanyDocument,
  DailySale,
  Employee,
  Expense,
  Revenue,
  Supplier,
} from '../types/erp.ts';

const baseCompany = (overrides: Partial<Company>): Company => ({
  id: 'emp-01',
  ownerId: 'u1',
  tradeName: 'Farmácia Vida Plena',
  legalName: 'Vida Plena Farmacêutica Ltda',
  cnpj: '11.222.333/0001-81',
  stateRegistration: '123456',
  municipalRegistration: '654321',
  primaryCnae: '4771-7/01',
  secondaryCnaes: '',
  taxRegime: 'simples_nacional',
  openingDate: '2020-01-10',
  address: 'Rua A, 100',
  city: 'São Paulo',
  state: 'SP',
  zipCode: '01000-000',
  phone: '(11) 3333-0001',
  whatsapp: '(11) 99999-0001',
  email: 'contato@vidaplena.com.br',
  legalResponsibleName: 'Ana Paula',
  legalResponsibleCpf: '529.982.247-25',
  technicalResponsibleName: 'Dr. Marcos',
  technicalResponsibleCpf: '529.982.247-25',
  crfNumber: '45890',
  crfState: 'SP',
  rtStartDate: '2020-02-01',
  logoFit: 'contain',
  status: 'ativa',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

test('CPF and CNPJ validation and formatting', () => {
  assert.equal(isValidCpf('52998224725'), true);
  assert.equal(isValidCpf('529.982.247-25'), true);
  assert.equal(isValidCpf('111.111.111-11'), false);
  assert.equal(isValidCpf('529.982.247-20'), false);

  assert.equal(isValidCnpj('11.222.333/0001-81'), true);
  assert.equal(isValidCnpj('11222333000181'), true);
  assert.equal(isValidCnpj('00.000.000/0000-00'), false);
  assert.equal(isValidCnpj('11.222.333/0001-82'), false);

  assert.equal(formatCpf('52998224725'), '529.982.247-25');
  assert.equal(formatCnpj('11222333000181'), '11.222.333/0001-81');
});

test('company search does not falsely match numeric tokens inside unrelated CNPJs', () => {
  const companies = [
    baseCompany({ id: 'emp-01', tradeName: 'Empresa 01 - Vida Plena', cnpj: '11.222.333/0001-81' }),
    baseCompany({ id: 'emp-02', tradeName: 'Empresa 02 - Saúde Total', cnpj: '33.000.167/0001-01' }),
  ];

  const byText = filterCompaniesBySearch(companies, 'Empresa 02');
  assert.equal(byText.length, 1);
  assert.equal(byText[0].id, 'emp-02');

  const byCnpj = filterCompaniesBySearch(companies, '33.000');
  assert.equal(byCnpj.length, 1);
  assert.equal(byCnpj[0].id, 'emp-02');

  const byRawDigits = filterCompaniesBySearch(companies, '33000167');
  assert.equal(byRawDigits.length, 1);
  assert.equal(byRawDigits[0].id, 'emp-02');
});

test('client deduplication prevents duplicate CPF/CNPJ while allowing multi-company links', () => {
  const existing: Client[] = [
    {
      id: 'cli-1',
      ownerId: 'u1',
      name: 'Carlos Eduardo',
      document: '529.982.247-25',
      birthDate: '1985-05-10',
      phone: '',
      whatsapp: '',
      email: '',
      address: '',
      city: 'São Paulo',
      state: 'SP',
      zipCode: '',
      notes: '',
      relatedCompanyIds: ['emp-01'],
      status: 'ativo',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const dup = findDuplicateClientByDocument(existing, '52998224725');
  assert.equal(dup?.id, 'cli-1');
  assert.equal(findDuplicateClientByDocument(existing, '52998224725', 'cli-1'), null);
});

test('graduated alerts correctly classify vencido, 7d, 15d, 30d, 60d, 90d, and regular', () => {
  const ref = new Date(2026, 4, 1); // 2026-05-01
  assert.equal(getGraduatedAlert('2026-04-28', ref).level, 'vencido');
  assert.equal(getGraduatedAlert('2026-05-05', ref).level, '7d');
  assert.equal(getGraduatedAlert('2026-05-14', ref).level, '15d');
  assert.equal(getGraduatedAlert('2026-05-29', ref).level, '30d');
  assert.equal(getGraduatedAlert('2026-06-25', ref).level, '60d');
  assert.equal(getGraduatedAlert('2026-07-20', ref).level, '90d');
  assert.equal(getGraduatedAlert('2026-10-01', ref).level, 'regular');
});

test('recurrence date calculation works for daily, monthly, annual, and avulsa', () => {
  assert.equal(getNextRecurrenceDate('2026-05-10', 'diaria'), '2026-05-11');
  assert.equal(getNextRecurrenceDate('2026-05-10', 'mensal'), '2026-06-10');
  assert.equal(getNextRecurrenceDate('2026-05-10', 'anual'), '2027-05-10');
  assert.equal(getNextRecurrenceDate('2026-05-10', 'avulsa'), null);
});

test('RBAC denies newly added company by default for non-admin profiles', () => {
  const companies = [
    baseCompany({ id: 'emp-01' }),
    baseCompany({ id: 'emp-02' }),
    baseCompany({ id: 'emp-03' }),
  ];

  const gerente: AccessProfile = {
    id: 'p1',
    ownerId: 'u1',
    fullName: 'Gerente 1',
    email: 'g@gestfarma.com',
    role: 'gerente',
    authorizedCompanyIds: ['emp-01'],
    authorizedModules: ['dashboard', 'faturamento', 'clientes'],
    active: true,
    createdAt: '',
    updatedAt: '',
  };

  const authCompanies = getAuthorizedCompanies(companies, gerente);
  assert.deepEqual(
    authCompanies.map((c) => c.id),
    ['emp-01'],
  );
  assert.equal(canAccessModule(gerente, 'faturamento'), true);
  assert.equal(canAccessModule(gerente, 'configuracoes'), false);
  assert.equal(canEditModule(gerente, 'faturamento'), true);
  assert.equal(canEditModule(gerente, 'configuracoes'), false);
});

test('Dashboard KPIs separate gross daily sales from received cash revenues without double counting', () => {
  const ref = new Date(2026, 4, 10); // 2026-05-10
  const companies = [baseCompany({ id: 'emp-01' }), baseCompany({ id: 'emp-02' })];
  const dailySales: DailySale[] = [
    {
      id: 's1',
      ownerId: 'u1',
      companyId: 'emp-01',
      date: '2026-05-10',
      totalAmount: 10000,
      cashAmount: 2000,
      pixAmount: 3000,
      debitAmount: 2000,
      creditAmount: 3000,
      otherAmount: 0,
      salesCount: 100,
      notes: '',
      deleted: false,
      createdAt: '',
      updatedAt: '',
    },
  ];
  const revenues: Revenue[] = [
    {
      id: 'r1',
      ownerId: 'u1',
      companyId: 'emp-01',
      description: 'Repasse Cartões',
      category: 'Recebimento Cartões',
      periodicity: 'mensal',
      expectedAmount: 8000,
      receivedAmount: 6000,
      competenceDate: '2026-05-01',
      receiptDate: '2026-05-08',
      paymentMethod: 'Transferência',
      status: 'parcial',
      recurring: true,
      notes: '',
      deleted: false,
      createdAt: '',
      updatedAt: '',
    },
  ];
  const expenses: Expense[] = [
    {
      id: 'e1',
      ownerId: 'u1',
      companyId: 'emp-01',
      description: 'Aluguel',
      category: 'Aluguel',
      beneficiary: 'Imobiliária',
      periodicity: 'mensal',
      expectedAmount: 4000,
      paidAmount: 4000,
      competenceDate: '2026-05-01',
      dueDate: '2026-05-05',
      paymentDate: '2026-05-04',
      paymentMethod: 'PIX',
      status: 'paga',
      recurring: true,
      notes: '',
      deleted: false,
      createdAt: '',
      updatedAt: '',
    },
  ];
  const employees: Employee[] = [];
  const clients: Client[] = [];
  const suppliers: Supplier[] = [];
  const documents: CompanyDocument[] = [];

  const kpis = computeDashboardKpis({
    companies,
    effectiveCompanyIds: ['emp-01', 'emp-02'],
    dailySales,
    revenues,
    expenses,
    clients,
    employees,
    suppliers,
    documents,
    referenceDate: ref,
  });

  assert.equal(kpis.dailySalesToday, 10000);
  assert.equal(kpis.receivedRevenues, 6000);
  assert.equal(kpis.pendingRevenues, 2000);
  assert.equal(kpis.paidExpenses, 4000);
  // netResult = receivedRevenues (6000) - paidExpenses (4000) = 2000 (NOT 10000 + 6000 - 4000!)
  assert.equal(kpis.netResult, 2000);
  assert.equal(kpis.estimatedBalance, 4000);
});

test('CSV sales import parser handles Brazilian dates, semicolons, and commas', () => {
  const csv = [
    'data;dinheiro;pix;debito;credito;outros;qtd_vendas;observacoes',
    '10/05/2026;1.200,50;2.500,00;1.000,00;3.000,00;100,00;145;Fechamento PDV',
    '2026-05-11;500,00;1.000,00;500,00;1.000,00;0;80;Domingo',
  ].join('\n');

  const parsed = parseSalesCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].date, '2026-05-10');
  assert.equal(parsed.rows[0].totalAmount, 7800.5);
  assert.equal(parsed.rows[1].salesCount, 80);

  const analytics = computeDailySalesAnalytics(
    parsed.rows.map((r, idx) => ({
      ...r,
      id: `s-${idx}`,
      ownerId: 'u1',
      companyId: 'emp-01',
      deleted: false,
      createdAt: '',
      updatedAt: '',
    })),
  );
  assert.equal(analytics.bestDay?.date, '2026-05-10');
  assert.equal(analytics.worstDay?.date, '2026-05-11');

  const exported = buildCsvContent(['Col A', 'Col B'], [['Texto;1', 100]]);
  assert.ok(exported.startsWith('\uFEFF'));
  assert.ok(exported.includes('"Texto;1";100'));
});
