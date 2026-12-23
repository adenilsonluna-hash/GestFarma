import type {
  BackupEnvelope,
  BackupPayloadData,
  BackupTrigger,
  EncryptedPayload,
  ImportInspectionSummary,
  OwnerAccount,
  SyncConflict,
} from '../types/erp';

export const OFFICIAL_OWNER_NAME = 'Adenilson Luna';
export const OFFICIAL_OWNER_EMAIL = 'adenilsonluna@gmail.com';
export const BACKUP_SCHEMA_VERSION = '2.0' as const;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function computeSha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptStringAesGcm(
  plaintext: string,
  passphrase: string,
): Promise<EncryptedPayload> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(passphrase, salt);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoded,
  );
  return {
    algorithm: 'AES-GCM',
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptStringAesGcm(
  payload: EncryptedPayload,
  passphrase: string,
): Promise<string> {
  const iv = base64ToBytes(payload.iv);
  const salt = base64ToBytes(payload.salt);
  const ciphertext = base64ToBytes(payload.ciphertext);
  const key = await deriveAesKey(passphrase, salt);
  const plainBuffer = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource,
  );
  return new TextDecoder().decode(plainBuffer);
}

export function countPayloadRecords(data: BackupPayloadData): {
  recordCount: number;
  attachmentCount: number;
  companyCount: number;
} {
  const recordCount =
    data.companies.length +
    data.dailySales.length +
    data.revenues.length +
    data.expenses.length +
    data.clients.length +
    data.employees.length +
    data.employeePayments.length +
    data.suppliers.length +
    data.documents.length +
    data.obligations.length +
    data.accessProfiles.length;

  const attachmentNames = new Set<string>(Object.keys(data.attachments ?? {}));
  for (const s of data.dailySales) if (s.attachmentName) attachmentNames.add(s.attachmentName);
  for (const r of data.revenues) if (r.attachmentName) attachmentNames.add(r.attachmentName);
  for (const e of data.expenses) if (e.attachmentName) attachmentNames.add(e.attachmentName);
  for (const p of data.employeePayments) if (p.attachmentName) attachmentNames.add(p.attachmentName);
  for (const d of data.documents) if (d.attachmentName) attachmentNames.add(d.attachmentName);
  for (const o of data.obligations) if (o.attachmentName) attachmentNames.add(o.attachmentName);
  for (const c of data.companies) if (c.logoDataUrl) attachmentNames.add(`logo_${c.id}`);

  return {
    recordCount,
    attachmentCount: attachmentNames.size,
    companyCount: data.companies.length,
  };
}

export function buildBackupFileName(referenceDate: Date, versionId: string): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${referenceDate.getFullYear()}-${pad(referenceDate.getMonth() + 1)}-${pad(referenceDate.getDate())}`;
  const timePart = `${pad(referenceDate.getHours())}-${pad(referenceDate.getMinutes())}-${pad(referenceDate.getSeconds())}`;
  return `GestFarma_Backup_${datePart}_${timePart}_${versionId}.json`;
}

export function generateVersionId(referenceDate = new Date()): string {
  const stamp = referenceDate.getTime().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `V${stamp}-${rand}`;
}

export async function createBackupEnvelope(params: {
  data: BackupPayloadData;
  owner: OwnerAccount;
  actorName: string;
  actorEmail: string;
  trigger: BackupTrigger;
  passphrase?: string;
  referenceDate?: Date;
}): Promise<BackupEnvelope> {
  const {
    data,
    owner,
    actorName,
    actorEmail,
    trigger,
    passphrase,
    referenceDate = new Date(),
  } = params;

  const versionId = generateVersionId(referenceDate);
  const fileName = buildBackupFileName(referenceDate, versionId);
  const counts = countPayloadRecords(data);
  const serializedData = JSON.stringify(data);
  const checksum = await computeSha256Hex(serializedData);

  if (passphrase && passphrase.trim().length > 0) {
    const encryptedPayload = await encryptStringAesGcm(serializedData, passphrase.trim());
    return {
      format: 'gestfarma-backup',
      schemaVersion: BACKUP_SCHEMA_VERSION,
      versionId,
      fileName,
      createdAt: referenceDate.toISOString(),
      createdByName: actorName,
      createdByEmail: actorEmail,
      ownerName: owner.ownerName,
      ownerEmail: owner.ownerEmail,
      trigger,
      encrypted: true,
      checksum,
      recordCount: counts.recordCount,
      attachmentCount: counts.attachmentCount,
      companyCount: counts.companyCount,
      encryptedPayload,
    };
  }

  return {
    format: 'gestfarma-backup',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    versionId,
    fileName,
    createdAt: referenceDate.toISOString(),
    createdByName: actorName,
    createdByEmail: actorEmail,
    ownerName: owner.ownerName,
    ownerEmail: owner.ownerEmail,
    trigger,
    encrypted: false,
    checksum,
    recordCount: counts.recordCount,
    attachmentCount: counts.attachmentCount,
    companyCount: counts.companyCount,
    data,
  };
}

function countDuplicatesAndNewer(
  current: BackupPayloadData | undefined,
  incoming: BackupPayloadData,
): { duplicateIds: number; newerLocalConflicts: number } {
  if (!current) return { duplicateIds: 0, newerLocalConflicts: 0 };

  let duplicateIds = 0;
  let newerLocalConflicts = 0;

  const compareLists = (
    curList: Array<{ id: string; updatedAt?: string }>,
    incList: Array<{ id: string; updatedAt?: string }>,
  ) => {
    const curMap = new Map(curList.map((item) => [item.id, item]));
    for (const inc of incList) {
      const existing = curMap.get(inc.id);
      if (existing) {
        duplicateIds += 1;
        if (existing.updatedAt && inc.updatedAt && existing.updatedAt > inc.updatedAt) {
          newerLocalConflicts += 1;
        }
      }
    }
  };

  compareLists(current.companies, incoming.companies);
  compareLists(current.dailySales, incoming.dailySales);
  compareLists(current.revenues, incoming.revenues);
  compareLists(current.expenses, incoming.expenses);
  compareLists(current.clients, incoming.clients);
  compareLists(current.employees, incoming.employees);
  compareLists(current.employeePayments, incoming.employeePayments);
  compareLists(current.suppliers, incoming.suppliers);
  compareLists(current.documents, incoming.documents);
  compareLists(current.obligations, incoming.obligations);
  compareLists(current.accessProfiles, incoming.accessProfiles);

  return { duplicateIds, newerLocalConflicts };
}

export async function inspectBackupFile(
  rawText: string,
  passphrase?: string,
  currentData?: BackupPayloadData,
): Promise<ImportInspectionSummary> {
  let parsed: Partial<BackupEnvelope>;
  try {
    parsed = JSON.parse(rawText) as Partial<BackupEnvelope>;
  } catch {
    return {
      formatValid: false,
      integrityValid: false,
      compatible: false,
      encrypted: false,
      requiresPassphrase: false,
      schemaVersion: 'desconhecida',
      versionId: '',
      createdAt: '',
      ownerName: '',
      ownerEmail: '',
      companies: [],
      recordCount: 0,
      attachmentCount: 0,
      duplicateIds: 0,
      newerLocalConflicts: 0,
      errorMessage: 'Arquivo JSON corrompido ou formato inválido.',
    };
  }

  if (parsed.format !== 'gestfarma-backup' || !parsed.checksum || !parsed.schemaVersion) {
    return {
      formatValid: false,
      integrityValid: false,
      compatible: false,
      encrypted: false,
      requiresPassphrase: false,
      schemaVersion: String(parsed.schemaVersion ?? 'desconhecida'),
      versionId: String(parsed.versionId ?? ''),
      createdAt: String(parsed.createdAt ?? ''),
      ownerName: String(parsed.ownerName ?? ''),
      ownerEmail: String(parsed.ownerEmail ?? ''),
      companies: [],
      recordCount: 0,
      attachmentCount: 0,
      duplicateIds: 0,
      newerLocalConflicts: 0,
      errorMessage: 'Este arquivo não é um backup oficial do GestFarma (metadados de integridade ausentes).',
    };
  }

  const compatible = parsed.schemaVersion === BACKUP_SCHEMA_VERSION;
  if (!compatible) {
    return {
      formatValid: true,
      integrityValid: false,
      compatible: false,
      encrypted: Boolean(parsed.encrypted),
      requiresPassphrase: false,
      schemaVersion: String(parsed.schemaVersion),
      versionId: String(parsed.versionId ?? ''),
      createdAt: String(parsed.createdAt ?? ''),
      ownerName: String(parsed.ownerName ?? ''),
      ownerEmail: String(parsed.ownerEmail ?? ''),
      companies: [],
      recordCount: Number(parsed.recordCount ?? 0),
      attachmentCount: Number(parsed.attachmentCount ?? 0),
      duplicateIds: 0,
      newerLocalConflicts: 0,
      errorMessage: `Versão de backup incompatível (${parsed.schemaVersion}). Esperada: ${BACKUP_SCHEMA_VERSION}.`,
    };
  }

  let resolvedData: BackupPayloadData | undefined;
  let serializedForChecksum = '';

  if (parsed.encrypted) {
    if (!passphrase || !passphrase.trim()) {
      return {
        formatValid: true,
        integrityValid: false,
        compatible: true,
        encrypted: true,
        requiresPassphrase: true,
        schemaVersion: parsed.schemaVersion,
        versionId: String(parsed.versionId ?? ''),
        createdAt: String(parsed.createdAt ?? ''),
        ownerName: String(parsed.ownerName ?? ''),
        ownerEmail: String(parsed.ownerEmail ?? ''),
        companies: [],
        recordCount: Number(parsed.recordCount ?? 0),
        attachmentCount: Number(parsed.attachmentCount ?? 0),
        duplicateIds: 0,
        newerLocalConflicts: 0,
        envelope: parsed as BackupEnvelope,
        errorMessage: 'Backup protegido por senha. Informe a senha de proteção para validar e importar.',
      };
    }

    if (!parsed.encryptedPayload) {
      return {
        formatValid: false,
        integrityValid: false,
        compatible: true,
        encrypted: true,
        requiresPassphrase: false,
        schemaVersion: parsed.schemaVersion,
        versionId: String(parsed.versionId ?? ''),
        createdAt: String(parsed.createdAt ?? ''),
        ownerName: String(parsed.ownerName ?? ''),
        ownerEmail: String(parsed.ownerEmail ?? ''),
        companies: [],
        recordCount: 0,
        attachmentCount: 0,
        duplicateIds: 0,
        newerLocalConflicts: 0,
        errorMessage: 'Carga criptografada ausente ou corrompida.',
      };
    }

    try {
      serializedForChecksum = await decryptStringAesGcm(parsed.encryptedPayload, passphrase.trim());
      resolvedData = JSON.parse(serializedForChecksum) as BackupPayloadData;
    } catch {
      return {
        formatValid: true,
        integrityValid: false,
        compatible: true,
        encrypted: true,
        requiresPassphrase: true,
        schemaVersion: parsed.schemaVersion,
        versionId: String(parsed.versionId ?? ''),
        createdAt: String(parsed.createdAt ?? ''),
        ownerName: String(parsed.ownerName ?? ''),
        ownerEmail: String(parsed.ownerEmail ?? ''),
        companies: [],
        recordCount: Number(parsed.recordCount ?? 0),
        attachmentCount: Number(parsed.attachmentCount ?? 0),
        duplicateIds: 0,
        newerLocalConflicts: 0,
        errorMessage: 'Senha incorreta ou arquivo criptografado adulterado.',
      };
    }
  } else if (parsed.data) {
    resolvedData = parsed.data;
    serializedForChecksum = JSON.stringify(parsed.data);
  }

  if (!resolvedData || !Array.isArray(resolvedData.companies)) {
    return {
      formatValid: false,
      integrityValid: false,
      compatible: true,
      encrypted: Boolean(parsed.encrypted),
      requiresPassphrase: false,
      schemaVersion: parsed.schemaVersion,
      versionId: String(parsed.versionId ?? ''),
      createdAt: String(parsed.createdAt ?? ''),
      ownerName: String(parsed.ownerName ?? ''),
      ownerEmail: String(parsed.ownerEmail ?? ''),
      companies: [],
      recordCount: 0,
      attachmentCount: 0,
      duplicateIds: 0,
      newerLocalConflicts: 0,
      errorMessage: 'Estrutura de empresas ausente no arquivo de backup.',
    };
  }

  const recomputedHash = await computeSha256Hex(serializedForChecksum);
  const integrityValid = recomputedHash === parsed.checksum;
  if (!integrityValid) {
    return {
      formatValid: true,
      integrityValid: false,
      compatible: true,
      encrypted: Boolean(parsed.encrypted),
      requiresPassphrase: false,
      schemaVersion: parsed.schemaVersion,
      versionId: String(parsed.versionId ?? ''),
      createdAt: String(parsed.createdAt ?? ''),
      ownerName: String(parsed.ownerName ?? ''),
      ownerEmail: String(parsed.ownerEmail ?? ''),
      companies: [],
      recordCount: 0,
      attachmentCount: 0,
      duplicateIds: 0,
      newerLocalConflicts: 0,
      errorMessage: 'Falha na verificação de integridade SHA-256: o arquivo está corrompido ou foi alterado externamente.',
    };
  }

  const counts = countPayloadRecords(resolvedData);
  const diff = countDuplicatesAndNewer(currentData, resolvedData);

  return {
    formatValid: true,
    integrityValid: true,
    compatible: true,
    encrypted: Boolean(parsed.encrypted),
    requiresPassphrase: false,
    schemaVersion: parsed.schemaVersion,
    versionId: String(parsed.versionId ?? ''),
    createdAt: String(parsed.createdAt ?? ''),
    ownerName: String(parsed.ownerName ?? OFFICIAL_OWNER_NAME),
    ownerEmail: String(parsed.ownerEmail ?? OFFICIAL_OWNER_EMAIL),
    companies: resolvedData.companies.map((c) => ({
      id: c.id,
      tradeName: c.tradeName,
      cnpj: c.cnpj,
    })),
    recordCount: counts.recordCount,
    attachmentCount: counts.attachmentCount,
    duplicateIds: diff.duplicateIds,
    newerLocalConflicts: diff.newerLocalConflicts,
    envelope: parsed as BackupEnvelope,
    decryptedData: resolvedData,
  };
}

function mergeCollectionRecords<T extends { id: string; updatedAt?: string }>(params: {
  collection: string;
  localList: T[];
  incomingList: T[];
  overwriteNewer: boolean;
  labelOf: (item: T) => string;
  companyOf?: (item: T) => string | undefined;
}): {
  merged: T[];
  conflicts: SyncConflict[];
  importedCount: number;
  skippedDuplicates: number;
} {
  const { collection, localList, incomingList, overwriteNewer, labelOf, companyOf } = params;
  const map = new Map<string, T>(localList.map((item) => [item.id, item]));
  const conflicts: SyncConflict[] = [];
  let importedCount = 0;
  let skippedDuplicates = 0;

  for (const inc of incomingList) {
    const cur = map.get(inc.id);
    if (!cur) {
      map.set(inc.id, inc);
      importedCount += 1;
      continue;
    }

    const curSerialized = JSON.stringify(cur);
    const incSerialized = JSON.stringify(inc);
    if (curSerialized === incSerialized) {
      skippedDuplicates += 1;
      continue;
    }

    const curTs = cur.updatedAt ?? '';
    const incTs = inc.updatedAt ?? '';

    if (incTs > curTs || overwriteNewer) {
      map.set(inc.id, inc);
      importedCount += 1;
    } else if (curTs > incTs) {
      // Preserve newer local record AND record conflict so user can inspect both versions
      conflicts.push({
        id: `conf-${collection}-${inc.id}`,
        collection,
        recordId: inc.id,
        companyId: companyOf ? companyOf(cur) : undefined,
        label: labelOf(cur),
        localUpdatedAt: curTs,
        remoteUpdatedAt: incTs,
        localRecord: cur as unknown as Record<string, unknown>,
        remoteRecord: inc as unknown as Record<string, unknown>,
        detectedAt: new Date().toISOString(),
        resolved: false,
      });
      skippedDuplicates += 1;
    } else {
      // Same timestamp but different payload -> preserve both via conflict entry
      conflicts.push({
        id: `conf-${collection}-${inc.id}`,
        collection,
        recordId: inc.id,
        companyId: companyOf ? companyOf(cur) : undefined,
        label: labelOf(cur),
        localUpdatedAt: curTs,
        remoteUpdatedAt: incTs,
        localRecord: cur as unknown as Record<string, unknown>,
        remoteRecord: inc as unknown as Record<string, unknown>,
        detectedAt: new Date().toISOString(),
        resolved: false,
      });
      skippedDuplicates += 1;
    }
  }

  return {
    merged: Array.from(map.values()),
    conflicts,
    importedCount,
    skippedDuplicates,
  };
}

export function mergeSelectiveOrFullImport(
  current: BackupPayloadData,
  incoming: BackupPayloadData,
  options: {
    mode: 'selective' | 'full';
    selectedCompanyIds: string[];
    overwriteNewer: boolean;
  },
): {
  merged: BackupPayloadData;
  conflicts: SyncConflict[];
  importedCount: number;
  skippedDuplicates: number;
} {
  if (options.mode === 'full' && options.overwriteNewer) {
    const counts = countPayloadRecords(incoming);
    return {
      merged: {
        ...incoming,
        attachments: { ...(current.attachments ?? {}), ...(incoming.attachments ?? {}) },
        // Never allow import to silently wipe established ownerAccount
        ownerAccount: current.ownerAccount ?? incoming.ownerAccount,
      },
      conflicts: [],
      importedCount: counts.recordCount,
      skippedDuplicates: 0,
    };
  }

  const allowedSet = new Set(
    options.mode === 'selective' && options.selectedCompanyIds.length > 0
      ? options.selectedCompanyIds
      : incoming.companies.map((c) => c.id),
  );

  const filterByCompany = <T extends { companyId: string }>(arr: T[]) =>
    arr.filter((item) => allowedSet.has(item.companyId));

  const compRes = mergeCollectionRecords({
    collection: 'companies',
    localList: current.companies,
    incomingList: incoming.companies.filter((c) => allowedSet.has(c.id)),
    overwriteNewer: options.overwriteNewer,
    labelOf: (c) => c.tradeName,
    companyOf: (c) => c.id,
  });

  const salesRes = mergeCollectionRecords({
    collection: 'dailySales',
    localList: current.dailySales,
    incomingList: filterByCompany(incoming.dailySales),
    overwriteNewer: options.overwriteNewer,
    labelOf: (s) => `Faturamento ${s.date}`,
    companyOf: (s) => s.companyId,
  });

  const revRes = mergeCollectionRecords({
    collection: 'revenues',
    localList: current.revenues,
    incomingList: filterByCompany(incoming.revenues),
    overwriteNewer: options.overwriteNewer,
    labelOf: (r) => r.description,
    companyOf: (r) => r.companyId,
  });

  const expRes = mergeCollectionRecords({
    collection: 'expenses',
    localList: current.expenses,
    incomingList: filterByCompany(incoming.expenses),
    overwriteNewer: options.overwriteNewer,
    labelOf: (e) => e.description,
    companyOf: (e) => e.companyId,
  });

  const cliRes = mergeCollectionRecords({
    collection: 'clients',
    localList: current.clients,
    incomingList: incoming.clients.filter((c) =>
      c.relatedCompanyIds.some((cid) => allowedSet.has(cid)),
    ),
    overwriteNewer: options.overwriteNewer,
    labelOf: (c) => c.name,
  });

  const empRes = mergeCollectionRecords({
    collection: 'employees',
    localList: current.employees,
    incomingList: filterByCompany(incoming.employees),
    overwriteNewer: options.overwriteNewer,
    labelOf: (e) => e.fullName,
    companyOf: (e) => e.companyId,
  });

  const epayRes = mergeCollectionRecords({
    collection: 'employeePayments',
    localList: current.employeePayments,
    incomingList: filterByCompany(incoming.employeePayments),
    overwriteNewer: options.overwriteNewer,
    labelOf: (p) => `Pagamento ${p.referenceMonth}`,
    companyOf: (p) => p.companyId,
  });

  const supRes = mergeCollectionRecords({
    collection: 'suppliers',
    localList: current.suppliers,
    incomingList: incoming.suppliers.filter((s) =>
      s.servedCompanyIds.some((cid) => allowedSet.has(cid)),
    ),
    overwriteNewer: options.overwriteNewer,
    labelOf: (s) => s.tradeName || s.legalName,
  });

  const docRes = mergeCollectionRecords({
    collection: 'documents',
    localList: current.documents,
    incomingList: filterByCompany(incoming.documents),
    overwriteNewer: options.overwriteNewer,
    labelOf: (d) => d.title,
    companyOf: (d) => d.companyId,
  });

  const obrRes = mergeCollectionRecords({
    collection: 'obligations',
    localList: current.obligations,
    incomingList: filterByCompany(incoming.obligations),
    overwriteNewer: options.overwriteNewer,
    labelOf: (o) => o.title,
    companyOf: (o) => o.companyId,
  });

  const profRes = mergeCollectionRecords({
    collection: 'accessProfiles',
    localList: current.accessProfiles,
    incomingList: incoming.accessProfiles,
    overwriteNewer: options.overwriteNewer,
    labelOf: (p) => p.fullName,
  });

  const allResults = [
    compRes,
    salesRes,
    revRes,
    expRes,
    cliRes,
    empRes,
    epayRes,
    supRes,
    docRes,
    obrRes,
    profRes,
  ];

  return {
    merged: {
      companies: compRes.merged,
      dailySales: salesRes.merged,
      revenues: revRes.merged,
      expenses: expRes.merged,
      clients: cliRes.merged,
      employees: empRes.merged,
      employeePayments: epayRes.merged,
      suppliers: supRes.merged,
      documents: docRes.merged,
      obligations: obrRes.merged,
      accessProfiles: profRes.merged,
      settings: current.settings,
      attachments: { ...(current.attachments ?? {}), ...(incoming.attachments ?? {}) },
      ownerAccount: current.ownerAccount ?? incoming.ownerAccount,
    },
    conflicts: allResults.flatMap((r) => r.conflicts),
    importedCount: allResults.reduce((acc, r) => acc + r.importedCount, 0),
    skippedDuplicates: allResults.reduce((acc, r) => acc + r.skippedDuplicates, 0),
  };
}

export function reconcileBidirectionalSync(
  localData: BackupPayloadData,
  remoteData: BackupPayloadData,
): {
  merged: BackupPayloadData;
  conflicts: SyncConflict[];
  pushedCount: number;
  pulledCount: number;
} {
  // Never overwrite newer local records with older remote records
  const pullResult = mergeSelectiveOrFullImport(localData, remoteData, {
    mode: 'full',
    selectedCompanyIds: [],
    overwriteNewer: false,
  });

  const localCounts = countPayloadRecords(localData);
  const remoteCounts = countPayloadRecords(remoteData);
  const pushedCount = Math.max(0, localCounts.recordCount - remoteCounts.recordCount) +
    pullResult.conflicts.filter((c) => c.localUpdatedAt > c.remoteUpdatedAt).length;

  return {
    merged: pullResult.merged,
    conflicts: pullResult.conflicts,
    pushedCount,
    pulledCount: pullResult.importedCount,
  };
}

export function createOfficialOwnerAccount(params: {
  ownerId: string;
  authEmail?: string | null;
  authDisplayName?: string | null;
  createdAt?: string;
}): OwnerAccount {
  const now = new Date().toISOString();
  const resolvedEmail = (params.authEmail || OFFICIAL_OWNER_EMAIL).trim().toLowerCase();
  const resolvedName =
    params.authDisplayName && params.authDisplayName.trim().length >= 2
      ? params.authDisplayName.trim()
      : OFFICIAL_OWNER_NAME;

  return {
    ownerId: params.ownerId,
    ownerName: resolvedName,
    ownerEmail: resolvedEmail,
    googleAccountEmail: params.authEmail ? params.authEmail.trim().toLowerCase() : resolvedEmail,
    driveAccountEmail: '',
    driveConnected: false,
    lastSyncAt: now,
    lastBackupAt: '',
    syncStatus: 'atualizado',
    dataVersion: 1,
    createdAt: params.createdAt ?? now,
    updatedAt: now,
  };
}

/**
 * Resolves owner identity on login: NEVER replaces an already-established owner
 * when a different user signs in.
 */
export function resolveOwnerIdentityOnSignIn(
  existingOwner: OwnerAccount | null,
  signedInUser: { uid: string; email?: string | null; displayName?: string | null },
): OwnerAccount {
  if (!existingOwner) {
    return createOfficialOwnerAccount({
      ownerId: signedInUser.uid,
      authEmail: signedInUser.email,
      authDisplayName: signedInUser.displayName,
    });
  }

  const signedInEmail = (signedInUser.email ?? '').trim().toLowerCase();
  if (signedInEmail && signedInEmail === existingOwner.ownerEmail.toLowerCase()) {
    return {
      ...existingOwner,
      googleAccountEmail: signedInEmail,
      ownerName:
        existingOwner.ownerName ||
        (signedInUser.displayName?.trim() || OFFICIAL_OWNER_NAME),
    };
  }

  // Different user signed in: preserve official owner immutably!
  return existingOwner;
}

export function transferSystemOwnership(params: {
  currentOwner: OwnerAccount;
  actingUserEmail: string;
  newOwnerName: string;
  newOwnerEmail: string;
  confirmationText: string;
}): { ok: true; updatedOwner: OwnerAccount } | { ok: false; reason: string } {
  const { currentOwner, actingUserEmail, newOwnerName, newOwnerEmail, confirmationText } = params;

  if (actingUserEmail.trim().toLowerCase() !== currentOwner.ownerEmail.trim().toLowerCase()) {
    return {
      ok: false,
      reason: 'Somente o proprietário oficial atual pode transferir a propriedade do sistema.',
    };
  }
  if (confirmationText.trim().toUpperCase() !== 'TRANSFERIR PROPRIEDADE') {
    return {
      ok: false,
      reason: 'Confirmação de segurança inválida. Digite exatamente "TRANSFERIR PROPRIEDADE".',
    };
  }
  const cleanEmail = newOwnerEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || newOwnerName.trim().length < 2) {
    return {
      ok: false,
      reason: 'Informe nome completo e e-mail válido do novo proprietário.',
    };
  }

  return {
    ok: true,
    updatedOwner: {
      ...currentOwner,
      ownerName: newOwnerName.trim(),
      ownerEmail: cleanEmail,
      updatedAt: new Date().toISOString(),
    },
  };
}
