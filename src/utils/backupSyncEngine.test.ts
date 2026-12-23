import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupFileName,
  createBackupEnvelope,
  createOfficialOwnerAccount,
  inspectBackupFile,
  mergeSelectiveOrFullImport,
  OFFICIAL_OWNER_EMAIL,
  OFFICIAL_OWNER_NAME,
  reconcileBidirectionalSync,
  resolveOwnerIdentityOnSignIn,
  transferSystemOwnership,
} from './backupSyncEngine.ts';
import { buildStarterDataset } from '../data/seedData.ts';
import type { BackupPayloadData } from '../types/erp.ts';

function makePayload(ownerId = 'uid-adenilson'): BackupPayloadData {
  const seed = buildStarterDataset(ownerId, OFFICIAL_OWNER_EMAIL);
  return {
    companies: seed.companies,
    dailySales: seed.dailySales,
    revenues: seed.revenues,
    expenses: seed.expenses,
    clients: seed.clients,
    employees: seed.employees,
    employeePayments: seed.employeePayments,
    suppliers: seed.suppliers,
    documents: seed.documents,
    obligations: seed.obligations,
    accessProfiles: seed.accessProfiles,
    settings: seed.settings,
    attachments: {
      'licenca_sanitaria_emp01.pdf': 'data:application/pdf;base64,JVBERi0xLjQ=',
    },
    ownerAccount: createOfficialOwnerAccount({
      ownerId,
      authEmail: OFFICIAL_OWNER_EMAIL,
      authDisplayName: OFFICIAL_OWNER_NAME,
    }),
  };
}

test('1. Identificação do proprietário oficial Adenilson Luna sem nomes fictícios e permanência após login de outro usuário', () => {
  const owner = createOfficialOwnerAccount({
    ownerId: 'uid-adenilson',
    authEmail: OFFICIAL_OWNER_EMAIL,
    authDisplayName: OFFICIAL_OWNER_NAME,
  });

  assert.equal(owner.ownerName, 'Adenilson Luna');
  assert.equal(owner.ownerEmail, 'adenilsonluna@gmail.com');
  assert.equal(owner.driveConnected, false);

  // Outro usuário entra no sistema: proprietário NÃO pode ser substituído
  const afterOtherLogin = resolveOwnerIdentityOnSignIn(owner, {
    uid: 'uid-gerente',
    email: 'gerente@farmacia.com.br',
    displayName: 'Gerente Operacional',
  });

  assert.equal(afterOtherLogin.ownerEmail, 'adenilsonluna@gmail.com');
  assert.equal(afterOtherLogin.ownerName, 'Adenilson Luna');

  // Usuário não proprietário tenta transferir propriedade -> bloqueado
  const denied = transferSystemOwnership({
    currentOwner: owner,
    actingUserEmail: 'gerente@farmacia.com.br',
    newOwnerName: 'Outro',
    newOwnerEmail: 'outro@farmacia.com.br',
    confirmationText: 'TRANSFERIR PROPRIEDADE',
  });
  assert.equal(denied.ok, false);

  // Proprietário oficial transfere com confirmação expressa -> permitido
  const allowed = transferSystemOwnership({
    currentOwner: owner,
    actingUserEmail: 'adenilsonluna@gmail.com',
    newOwnerName: 'Novo Sócio',
    newOwnerEmail: 'socio@farmacia.com.br',
    confirmationText: 'TRANSFERIR PROPRIEDADE',
  });
  assert.equal(allowed.ok, true);
  if (allowed.ok) {
    assert.equal(allowed.updatedOwner.ownerEmail, 'socio@farmacia.com.br');
  }
});

test('2. Criação de backup versionado com nome único, SHA-256, preservação de anexos e verificação de integridade', async () => {
  const data = makePayload();
  const owner = data.ownerAccount!;
  const env1 = await createBackupEnvelope({
    data,
    owner,
    actorName: owner.ownerName,
    actorEmail: owner.ownerEmail,
    trigger: 'manual',
    referenceDate: new Date('2026-12-23T12:00:00Z'),
  });

  const env2 = await createBackupEnvelope({
    data,
    owner,
    actorName: owner.ownerName,
    actorEmail: owner.ownerEmail,
    trigger: 'automatico',
    referenceDate: new Date('2026-12-23T12:05:00Z'),
  });

  assert.notEqual(env1.versionId, env2.versionId);
  assert.notEqual(env1.fileName, env2.fileName);
  assert.ok(env1.checksum.length === 64);
  assert.ok(env1.attachmentCount >= 1);
  assert.equal(env1.companyCount, 3);
  assert.match(buildBackupFileName(new Date('2026-12-23T12:00:00Z'), 'V1'), /^GestFarma_Backup_/);

  const inspection = await inspectBackupFile(JSON.stringify(env1), undefined, data);
  assert.equal(inspection.formatValid, true);
  assert.equal(inspection.integrityValid, true);
  assert.equal(inspection.compatible, true);
  assert.equal(inspection.companies.length, 3);
  assert.ok(inspection.decryptedData?.attachments['licenca_sanitaria_emp01.pdf']);
});

test('3. Exportação protegida por senha AES-GCM e rejeição de arquivo corrompido ou senha incorreta', async () => {
  const data = makePayload();
  const owner = data.ownerAccount!;
  const encryptedEnv = await createBackupEnvelope({
    data,
    owner,
    actorName: owner.ownerName,
    actorEmail: owner.ownerEmail,
    trigger: 'manual',
    passphrase: 'SenhaForte#2026',
  });

  assert.equal(encryptedEnv.encrypted, true);
  assert.equal(encryptedEnv.data, undefined);
  assert.ok(encryptedEnv.encryptedPayload?.ciphertext);

  // Sem senha -> exige senha
  const needsPass = await inspectBackupFile(JSON.stringify(encryptedEnv));
  assert.equal(needsPass.requiresPassphrase, true);

  // Senha errada -> rejeita
  const wrongPass = await inspectBackupFile(JSON.stringify(encryptedEnv), 'SenhaErrada');
  assert.equal(wrongPass.integrityValid, false);

  // Senha correta -> valida SHA-256
  const okPass = await inspectBackupFile(JSON.stringify(encryptedEnv), 'SenhaForte#2026');
  assert.equal(okPass.integrityValid, true);
  assert.equal(okPass.companies.length, 3);

  // Arquivo adulterado/corrompido -> falha SHA-256
  const plainEnv = await createBackupEnvelope({
    data,
    owner,
    actorName: owner.ownerName,
    actorEmail: owner.ownerEmail,
    trigger: 'manual',
  });
  plainEnv.data!.companies[0].tradeName = 'ADULTERADO EXTERNAMENTE';
  const corrupted = await inspectBackupFile(JSON.stringify(plainEnv));
  assert.equal(corrupted.integrityValid, false);
  assert.match(corrupted.errorMessage ?? '', /integridade SHA-256/i);
});

test('4. Importação seletiva por empresa sem misturar dados, proteção contra duplicidade e preservação de versões mais recentes', () => {
  const current = makePayload();
  const incoming = makePayload();

  // Simular uma nova empresa 04 no backup importado e uma edição mais antiga na Empresa 01
  const emp04 = {
    ...incoming.companies[0],
    id: 'emp-04',
    tradeName: 'Empresa 04 · Farmácia Nova',
    updatedAt: '2026-12-23T15:00:00Z',
  };
  incoming.companies.push(emp04);

  // Local tem Empresa 01 mais recente que o backup
  current.companies[0].updatedAt = '2026-12-23T16:00:00Z';
  current.companies[0].tradeName = 'Empresa 01 · Atualizada Localmente';
  incoming.companies[0].updatedAt = '2026-12-23T10:00:00Z';
  incoming.companies[0].tradeName = 'Empresa 01 · Versão Antiga Backup';

  // Importação seletiva trazendo apenas emp-04 -> não mistura nem altera emp-01
  const selective = mergeSelectiveOrFullImport(current, incoming, {
    mode: 'selective',
    selectedCompanyIds: ['emp-04'],
    overwriteNewer: false,
  });
  assert.equal(selective.merged.companies.length, 4);
  assert.equal(
    selective.merged.companies.find((c) => c.id === 'emp-01')?.tradeName,
    'Empresa 01 · Atualizada Localmente',
  );
  assert.ok(selective.merged.companies.find((c) => c.id === 'emp-04'));

  // Sincronização bidirecional não sobrescreve Empresa 01 mais recente e registra conflito preservando ambas as versões
  const syncRes = reconcileBidirectionalSync(current, incoming);
  assert.equal(
    syncRes.merged.companies.find((c) => c.id === 'emp-01')?.tradeName,
    'Empresa 01 · Atualizada Localmente',
  );
  assert.ok(syncRes.conflicts.some((c) => c.recordId === 'emp-01'));
  const conflict = syncRes.conflicts.find((c) => c.recordId === 'emp-01')!;
  assert.equal(conflict.localRecord.tradeName, 'Empresa 01 · Atualizada Localmente');
  assert.equal(conflict.remoteRecord.tradeName, 'Empresa 01 · Versão Antiga Backup');
});
