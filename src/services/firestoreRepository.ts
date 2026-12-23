import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AccessProfile,
  AuditLogEntry,
  BackupPayloadData,
  BackupRecord,
  Client,
  Company,
  CompanyDocument,
  DailySale,
  Employee,
  EmployeePayment,
  Expense,
  Obligation,
  OwnerAccount,
  Revenue,
  Supplier,
  SystemSettings,
} from '../types/erp';
import type { StarterDataset } from '../data/seedData';
import { createDefaultSettings } from '../data/seedData';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function subscribeCollection<T extends { id: string }>(
  collectionName: string,
  ownerId: string,
  onData: (items: T[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, collectionName), where('ownerId', '==', ownerId), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const raw = d.data();
        return {
          ...raw,
          id: d.id,
          createdAt: toIso(raw.createdAt),
          updatedAt: toIso(raw.updatedAt),
        } as unknown as T;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export interface WorkspaceSubscriptions {
  onCompanies: (items: Company[]) => void;
  onDailySales: (items: DailySale[]) => void;
  onRevenues: (items: Revenue[]) => void;
  onExpenses: (items: Expense[]) => void;
  onClients: (items: Client[]) => void;
  onEmployees: (items: Employee[]) => void;
  onEmployeePayments: (items: EmployeePayment[]) => void;
  onSuppliers: (items: Supplier[]) => void;
  onDocuments: (items: CompanyDocument[]) => void;
  onObligations: (items: Obligation[]) => void;
  onAccessProfiles: (items: AccessProfile[]) => void;
  onSettings: (settings: SystemSettings | null) => void;
  onOwnerAccount: (owner: OwnerAccount | null) => void;
  onBackups: (backups: BackupRecord[]) => void;
  onAuditLogs: (logs: AuditLogEntry[]) => void;
  onError: (error: Error) => void;
}

export function subscribeOwnerWorkspace(ownerId: string, handlers: WorkspaceSubscriptions): Unsubscribe {
  const unsubs: Unsubscribe[] = [
    subscribeCollection<Company>('companies', ownerId, handlers.onCompanies, handlers.onError),
    subscribeCollection<DailySale>('dailySales', ownerId, handlers.onDailySales, handlers.onError),
    subscribeCollection<Revenue>('revenues', ownerId, handlers.onRevenues, handlers.onError),
    subscribeCollection<Expense>('expenses', ownerId, handlers.onExpenses, handlers.onError),
    subscribeCollection<Client>('clients', ownerId, handlers.onClients, handlers.onError),
    subscribeCollection<Employee>('employees', ownerId, handlers.onEmployees, handlers.onError),
    subscribeCollection<EmployeePayment>(
      'employeePayments',
      ownerId,
      handlers.onEmployeePayments,
      handlers.onError,
    ),
    subscribeCollection<Supplier>('suppliers', ownerId, handlers.onSuppliers, handlers.onError),
    subscribeCollection<CompanyDocument>('documents', ownerId, handlers.onDocuments, handlers.onError),
    subscribeCollection<Obligation>('obligations', ownerId, handlers.onObligations, handlers.onError),
    subscribeCollection<AccessProfile>(
      'accessProfiles',
      ownerId,
      handlers.onAccessProfiles,
      handlers.onError,
    ),
    onSnapshot(
      doc(db, 'settings', ownerId),
      (snap) => {
        if (!snap.exists()) {
          handlers.onSettings(null);
          return;
        }
        const raw = snap.data();
        handlers.onSettings({
          ...raw,
          updatedAt: toIso(raw.updatedAt),
        } as SystemSettings);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `settings/${ownerId}`);
        } catch (wrapped) {
          handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    ),
    onSnapshot(
      doc(db, 'ownerAccounts', ownerId),
      (snap) => {
        if (!snap.exists()) {
          handlers.onOwnerAccount(null);
          return;
        }
        const raw = snap.data();
        handlers.onOwnerAccount({
          ...raw,
          ownerId: raw.ownerId || ownerId,
          createdAt: toIso(raw.createdAt),
          updatedAt: toIso(raw.updatedAt),
        } as OwnerAccount);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `ownerAccounts/${ownerId}`);
        } catch (wrapped) {
          handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    ),
    onSnapshot(
      query(collection(db, 'backups'), where('ownerId', '==', ownerId), limit(50)),
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: d.id,
              createdAt: toIso(raw.createdAt),
            } as BackupRecord;
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        handlers.onBackups(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'backups');
        } catch (wrapped) {
          handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    ),
    onSnapshot(
      query(collection(db, 'auditLogs'), where('ownerId', '==', ownerId), limit(100)),
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ownerId: String(raw.ownerId ?? ownerId),
              timestamp: toIso(raw.createdAt),
              entity: String(raw.entity ?? 'Sistema'),
              action: String(raw.action ?? 'Registro'),
              detail: String(raw.detail ?? ''),
              actorName: String(raw.actorName ?? ''),
              actorEmail: String(raw.actorEmail ?? ''),
              result: (raw.result as AuditLogEntry['result']) ?? 'sucesso',
            } satisfies AuditLogEntry;
          })
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        handlers.onAuditLogs(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'auditLogs');
        } catch (wrapped) {
          handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    ),
  ];

  return () => {
    for (const u of unsubs) u();
  };
}

export async function createDocRecord<T extends { id: string; createdAt?: string; updatedAt?: string }>(
  collectionName: string,
  item: T,
): Promise<void> {
  const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
  try {
    await setDoc(doc(db, collectionName, id), {
      ...stripUndefined(rest as Record<string, unknown>),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${collectionName}/${id}`);
  }
}

export async function updateDocRecord(
  collectionName: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  try {
    await updateDoc(doc(db, collectionName, id), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${id}`);
  }
}

export async function saveSettingsRecord(settings: SystemSettings): Promise<void> {
  const { updatedAt: _u, ...rest } = settings;
  try {
    await setDoc(
      doc(db, 'settings', settings.ownerId),
      {
        ...stripUndefined(rest as Record<string, unknown>),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `settings/${settings.ownerId}`);
  }
}

export async function saveOwnerAccountRecord(owner: OwnerAccount): Promise<void> {
  const ref = doc(db, 'ownerAccounts', owner.ownerId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: owner.ownerId,
        ownerName: owner.ownerName,
        ownerEmail: owner.ownerEmail,
        googleAccountEmail: owner.googleAccountEmail,
        driveAccountEmail: owner.driveAccountEmail,
        driveConnected: owner.driveConnected,
        lastSyncAt: owner.lastSyncAt,
        lastBackupAt: owner.lastBackupAt,
        syncStatus: owner.syncStatus,
        dataVersion: Math.max(1, owner.dataVersion),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ownerName: owner.ownerName,
        ownerEmail: owner.ownerEmail,
        googleAccountEmail: owner.googleAccountEmail,
        driveAccountEmail: owner.driveAccountEmail,
        driveConnected: owner.driveConnected,
        lastSyncAt: owner.lastSyncAt,
        lastBackupAt: owner.lastBackupAt,
        syncStatus: owner.syncStatus,
        dataVersion: Math.max(1, owner.dataVersion),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ownerAccounts/${owner.ownerId}`);
  }
}

export async function createBackupRecordInFirestore(record: BackupRecord): Promise<void> {
  // Keep payload within Firestore 650KB rule ceiling while preserving metadata & checksum
  let payloadJson = record.payloadJson;
  if (payloadJson.length > 640000) {
    payloadJson = JSON.stringify({
      truncatedForDocLimit: true,
      versionId: record.versionId,
      checksum: record.checksum,
      recordCount: record.recordCount,
      attachmentCount: record.attachmentCount,
      companyCount: record.companyCount,
    });
  }
  try {
    await setDoc(doc(db, 'backups', record.id), {
      ownerId: record.ownerId,
      versionId: record.versionId,
      fileName: record.fileName,
      createdByName: record.createdByName,
      createdByEmail: record.createdByEmail,
      trigger: record.trigger,
      checksum: record.checksum,
      recordCount: record.recordCount,
      attachmentCount: record.attachmentCount,
      companyCount: record.companyCount,
      storageTarget: record.storageTarget,
      payloadJson,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `backups/${record.id}`);
  }
}

export async function createAuditLogInFirestore(
  entry: AuditLogEntry & { ownerId: string },
): Promise<void> {
  try {
    await setDoc(doc(db, 'auditLogs', entry.id), {
      ownerId: entry.ownerId,
      entity: entry.entity.slice(0, 80),
      action: entry.action.slice(0, 80),
      detail: entry.detail.slice(0, 400),
      actorName: (entry.actorName || 'Adenilson Luna').slice(0, 120),
      actorEmail: (entry.actorEmail || 'adenilsonluna@gmail.com').slice(0, 120),
      result: entry.result ?? 'sucesso',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${entry.id}`);
  }
}

async function fetchCollectionOnce<T extends { id: string }>(
  collectionName: string,
  ownerId: string,
): Promise<T[]> {
  const snap = await getDocs(
    query(collection(db, collectionName), where('ownerId', '==', ownerId), limit(250)),
  );
  return snap.docs.map((d) => {
    const raw = d.data();
    return {
      ...raw,
      id: d.id,
      createdAt: toIso(raw.createdAt),
      updatedAt: toIso(raw.updatedAt),
    } as unknown as T;
  });
}

export async function fetchOwnerWorkspaceSnapshot(ownerId: string): Promise<BackupPayloadData> {
  try {
    const [
      companies,
      dailySales,
      revenues,
      expenses,
      clients,
      employees,
      employeePayments,
      suppliers,
      documents,
      obligations,
      accessProfiles,
      settingsSnap,
      ownerSnap,
    ] = await Promise.all([
      fetchCollectionOnce<Company>('companies', ownerId),
      fetchCollectionOnce<DailySale>('dailySales', ownerId),
      fetchCollectionOnce<Revenue>('revenues', ownerId),
      fetchCollectionOnce<Expense>('expenses', ownerId),
      fetchCollectionOnce<Client>('clients', ownerId),
      fetchCollectionOnce<Employee>('employees', ownerId),
      fetchCollectionOnce<EmployeePayment>('employeePayments', ownerId),
      fetchCollectionOnce<Supplier>('suppliers', ownerId),
      fetchCollectionOnce<CompanyDocument>('documents', ownerId),
      fetchCollectionOnce<Obligation>('obligations', ownerId),
      fetchCollectionOnce<AccessProfile>('accessProfiles', ownerId),
      getDoc(doc(db, 'settings', ownerId)),
      getDoc(doc(db, 'ownerAccounts', ownerId)),
    ]);

    const settings: SystemSettings = settingsSnap.exists()
      ? ({
          ...settingsSnap.data(),
          updatedAt: toIso(settingsSnap.data().updatedAt),
        } as SystemSettings)
      : createDefaultSettings(ownerId);

    const ownerAccount: OwnerAccount | undefined = ownerSnap.exists()
      ? ({
          ...ownerSnap.data(),
          ownerId,
          createdAt: toIso(ownerSnap.data().createdAt),
          updatedAt: toIso(ownerSnap.data().updatedAt),
        } as OwnerAccount)
      : undefined;

    return {
      companies,
      dailySales,
      revenues,
      expenses,
      clients,
      employees,
      employeePayments,
      suppliers,
      documents,
      obligations,
      accessProfiles,
      settings,
      attachments: {},
      ownerAccount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `workspaceSnapshot/${ownerId}`);
  }
}

export async function seedStarterWorkspaceInFirestore(dataset: StarterDataset): Promise<void> {
  try {
    // 1) Companies first so cross-collection ownsCompany() rule passes immediately
    const companyBatch = writeBatch(db);
    for (const c of dataset.companies) {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = c;
      companyBatch.set(doc(db, 'companies', id), {
        ...stripUndefined(rest as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const { updatedAt: _su, ...settingsRest } = dataset.settings;
    companyBatch.set(doc(db, 'settings', dataset.settings.ownerId), {
      ...stripUndefined(settingsRest as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
    await companyBatch.commit();

    // 2) Dependent records in second batch
    const dataBatch = writeBatch(db);
    const enqueue = <T extends { id: string; createdAt?: string; updatedAt?: string }>(
      colName: string,
      items: T[],
    ) => {
      for (const item of items) {
        const { id, createdAt: _c, updatedAt: _u, ...rest } = item;
        dataBatch.set(doc(db, colName, id), {
          ...stripUndefined(rest as Record<string, unknown>),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    };

    enqueue('dailySales', dataset.dailySales);
    enqueue('revenues', dataset.revenues);
    enqueue('expenses', dataset.expenses);
    enqueue('clients', dataset.clients);
    enqueue('employees', dataset.employees);
    enqueue('employeePayments', dataset.employeePayments);
    enqueue('suppliers', dataset.suppliers);
    enqueue('documents', dataset.documents);
    enqueue('obligations', dataset.obligations);
    enqueue('accessProfiles', dataset.accessProfiles);

    await dataBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starter-workspace-seed');
  }
}
