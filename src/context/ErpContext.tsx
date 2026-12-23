import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import {
  createAuditLogInFirestore,
  createBackupRecordInFirestore,
  createDocRecord,
  fetchOwnerWorkspaceSnapshot,
  saveOwnerAccountRecord,
  saveSettingsRecord,
  seedStarterWorkspaceInFirestore,
  subscribeOwnerWorkspace,
  updateDocRecord,
} from '../services/firestoreRepository';
import { buildStarterDataset, createDefaultSettings, type StarterDataset } from '../data/seedData';
import type {
  AccessProfile,
  AuditLogEntry,
  BackupPayloadData,
  BackupRecord,
  BackupTrigger,
  Client,
  Company,
  CompanyDocument,
  CompanyStatus,
  DailySale,
  Employee,
  EmployeePayment,
  Expense,
  ImportInspectionSummary,
  ModuleKey,
  Obligation,
  OwnerAccount,
  Revenue,
  SelectionScope,
  Supplier,
  SyncConflict,
  SystemSettings,
  ThemeMode,
} from '../types/erp';
import {
  canAccessModule,
  canEditModule,
  downloadTextFile,
  getAuthorizedCompanies,
  getEffectiveCompanyIds,
  getNextRecurrenceDate,
} from '../utils/erpLogic';
import {
  countPayloadRecords,
  createBackupEnvelope,
  createOfficialOwnerAccount,
  inspectBackupFile,
  mergeSelectiveOrFullImport,
  OFFICIAL_OWNER_EMAIL,
  OFFICIAL_OWNER_NAME,
  reconcileBidirectionalSync,
  resolveOwnerIdentityOnSignIn,
  transferSystemOwnership,
} from '../utils/backupSyncEngine';

const THEME_STORAGE_KEY = 'gestfarma_theme_mode';
const SETTINGS_STORAGE_KEY = 'gestfarma_demo_settings';
const OWNER_STORAGE_KEY = 'gestfarma_owner_account_v2';
const BACKUPS_STORAGE_KEY = 'gestfarma_cloud_backups_v2';
const AUDIT_STORAGE_KEY = 'gestfarma_audit_logs_v2';
const DEMO_SNAPSHOT_KEY = 'gestfarma_demo_snapshot_v2';

type WorkspaceMode = 'loading' | 'signed_out' | 'cloud' | 'demo';

export interface ToastNotice {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

interface ErpContextValue {
  mode: WorkspaceMode;
  user: User | null;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  logout: () => Promise<void>;
  seedCloudStarterData: () => Promise<void>;
  isSeedingCloud: boolean;

  // Official Owner Account & Cloud Status
  ownerAccount: OwnerAccount;
  cloudBackups: BackupRecord[];
  syncConflicts: SyncConflict[];
  hasPendingChanges: boolean;
  isBackingUp: boolean;
  isSyncing: boolean;
  protectedSummary: { recordCount: number; attachmentCount: number; companyCount: number };
  updateOwnerDisplayName: (nextName: string) => Promise<void>;
  transferOwnership: (params: {
    newOwnerName: string;
    newOwnerEmail: string;
    confirmationText: string;
  }) => Promise<{ ok: boolean; message: string }>;

  // 4 Core Backup & Sync Actions
  createCloudBackup: (trigger?: BackupTrigger) => Promise<BackupRecord | null>;
  exportBackupPackage: (passphrase?: string) => Promise<{ fileName: string; versionId: string }>;
  inspectImportFile: (rawText: string, passphrase?: string) => Promise<ImportInspectionSummary>;
  executeImport: (
    summary: ImportInspectionSummary,
    options: { mode: 'selective' | 'full'; selectedCompanyIds: string[]; overwriteNewer: boolean },
  ) => Promise<{ importedCount: number; skippedDuplicates: number; conflictCount: number }>;
  synchronizeNow: () => Promise<{ pushedCount: number; pulledCount: number; conflictCount: number }>;
  resolveSyncConflict: (conflictId: string, choice: 'local' | 'remote') => Promise<void>;

  // Theme & Settings
  settings: SystemSettings;
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  setThemeMode: (mode: ThemeMode) => void;
  updateSettings: (patch: Partial<SystemSettings>) => Promise<void>;
  restoreDefaultSettings: () => Promise<void>;

  // Domain datasets
  companies: Company[];
  authorizedCompanies: Company[];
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
  auditLogs: AuditLogEntry[];

  // Active company scope & RBAC
  scope: SelectionScope;
  setScope: (scope: SelectionScope) => void;
  effectiveCompanyIds: string[];
  activeSingleCompany: Company | null;
  activeProfile: AccessProfile | null;
  setActiveProfileId: (id: string) => void;
  hasModuleAccess: (module: ModuleKey) => boolean;
  hasModuleEdit: (module: ModuleKey) => boolean;

  // Navigation shortcut
  activeModule: ModuleKey;
  setActiveModule: (module: ModuleKey) => void;
  openReportForCompany: (companyId: string) => void;

  // Local attachment preview map
  attachmentDataMap: Record<string, string>;
  registerAttachmentPreview: (name: string, dataUrl: string) => void;

  // Mutations
  saveCompany: (
    data: Omit<Company, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<Company>;
  toggleCompanyStatus: (companyId: string, nextStatus: CompanyStatus) => Promise<void>;
  saveDailySale: (
    data: Omit<DailySale, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  importDailySalesBulk: (
    items: Array<Omit<DailySale, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<number>;
  deleteDailySale: (id: string) => Promise<void>;

  saveRevenue: (
    data: Omit<Revenue, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  markRevenueReceived: (id: string, generateNextIfRecurring?: boolean) => Promise<void>;
  deleteRevenue: (id: string) => Promise<void>;

  saveExpense: (
    data: Omit<Expense, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  markExpensePaid: (id: string, generateNextIfRecurring?: boolean) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  saveClient: (
    data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  saveEmployee: (
    data: Omit<Employee, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  saveEmployeePayment: (
    data: Omit<EmployeePayment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  saveSupplier: (
    data: Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  saveDocument: (
    data: Omit<CompanyDocument, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  saveObligation: (
    data: Omit<Obligation, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  deleteObligation: (id: string) => Promise<void>;
  saveAccessProfile: (
    data: Omit<AccessProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;

  // Toasts
  toasts: ToastNotice[];
  notify: (message: string, tone?: ToastNotice['tone']) => void;
  dismissToast: (id: string) => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function getInitialThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'light';
}

function loadSavedOwnerAccount(): OwnerAccount {
  try {
    const raw = localStorage.getItem(OWNER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OwnerAccount;
      if (parsed.ownerEmail && parsed.ownerName) {
        return { ...parsed, driveConnected: false, driveAccountEmail: '' };
      }
    }
  } catch {
    // ignore
  }
  return createOfficialOwnerAccount({
    ownerId: 'demo-owner',
    authEmail: OFFICIAL_OWNER_EMAIL,
    authDisplayName: OFFICIAL_OWNER_NAME,
  });
}

function loadSavedBackups(): BackupRecord[] {
  try {
    const raw = localStorage.getItem(BACKUPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BackupRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadSavedAuditLogs(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuditLogEntry[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'audit-init',
      ownerId: 'demo-owner',
      timestamp: new Date().toISOString(),
      entity: 'Sistema',
      action: 'Inicialização',
      detail: `Ambiente GestFarma pronto. Proprietário oficial: ${OFFICIAL_OWNER_NAME} (${OFFICIAL_OWNER_EMAIL}).`,
      actorName: OFFICIAL_OWNER_NAME,
      actorEmail: OFFICIAL_OWNER_EMAIL,
      result: 'sucesso',
    },
  ];
}

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<WorkspaceMode>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSeedingCloud, setIsSeedingCloud] = useState(false);

  const [ownerAccount, setOwnerAccount] = useState<OwnerAccount>(loadSavedOwnerAccount);
  const [cloudBackups, setCloudBackups] = useState<BackupRecord[]>(loadSavedBackups);
  const [syncConflicts, setSyncConflicts] = useState<SyncConflict[]>([]);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const ownerBootstrappedRef = useRef(false);

  const [themeMode, setThemeModeState] = useState<ThemeMode>(getInitialThemeMode);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  const [companies, setCompanies] = useState<Company[]>([]);
  const [dailySales, setDailySales] = useState<DailySale[]>([]);
  const [revenues, setRevenues] = useState<Revenue[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeePayments, setEmployeePayments] = useState<EmployeePayment[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [documents, setDocuments] = useState<CompanyDocument[]>([]);
  const [obligations, setObligations] = useState<Obligation[]>([]);
  const [accessProfiles, setAccessProfiles] = useState<AccessProfile[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as SystemSettings;
    } catch {
      // ignore
    }
    return createDefaultSettings('demo-owner');
  });

  const [scope, setScope] = useState<SelectionScope>({ mode: 'all' });
  const [activeProfileId, setActiveProfileId] = useState<string>('');
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [attachmentDataMap, setAttachmentDataMap] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(loadSavedAuditLogs);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const ownerId = mode === 'cloud' && user ? user.uid : 'demo-owner';

  const activeProfile = useMemo(() => {
    if (accessProfiles.length === 0) return null;
    return accessProfiles.find((p) => p.id === activeProfileId) ?? accessProfiles[0] ?? null;
  }, [accessProfiles, activeProfileId]);

  const actingActor = useMemo(() => {
    if (activeProfile) {
      return {
        name: activeProfile.fullName,
        email: activeProfile.email,
      };
    }
    if (user?.email) {
      return {
        name: user.displayName || ownerAccount.ownerName,
        email: user.email,
      };
    }
    return {
      name: ownerAccount.ownerName,
      email: ownerAccount.ownerEmail,
    };
  }, [activeProfile, user, ownerAccount]);

  const notify = useCallback((message: string, tone: ToastNotice['tone'] = 'success') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const persistOwnerLocally = useCallback((next: OwnerAccount) => {
    try {
      localStorage.setItem(OWNER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const persistOwnerAccount = useCallback(
    async (next: OwnerAccount) => {
      setOwnerAccount(next);
      persistOwnerLocally(next);
      if (mode === 'cloud' && user) {
        try {
          await saveOwnerAccountRecord({ ...next, ownerId: user.uid });
        } catch {
          // non-blocking fallback if offline
        }
      }
    },
    [mode, user, persistOwnerLocally],
  );

  const addAudit = useCallback(
    (
      entity: string,
      action: string,
      detail: string,
      result: AuditLogEntry['result'] = 'sucesso',
    ) => {
      const entry: AuditLogEntry = {
        id: makeId('aud'),
        ownerId,
        timestamp: new Date().toISOString(),
        entity,
        action,
        detail,
        actorName: actingActor.name,
        actorEmail: actingActor.email,
        result,
      };
      setAuditLogs((prev) => {
        const next = [entry, ...prev.slice(0, 99)];
        try {
          localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (mode === 'cloud' && user) {
        void createAuditLogInFirestore({ ...entry, ownerId: user.uid }).catch(() => {
          // ignore transient audit write failure
        });
      }
    },
    [ownerId, actingActor, mode, user],
  );

  const markDataDirty = useCallback(() => {
    setHasPendingChanges(true);
    setOwnerAccount((prev) => {
      if (prev.syncStatus === 'pendente') return prev;
      const next: OwnerAccount = {
        ...prev,
        syncStatus: 'pendente',
        updatedAt: new Date().toISOString(),
      };
      persistOwnerLocally(next);
      return next;
    });
  }, [persistOwnerLocally]);

  const buildCurrentPayload = useCallback((): BackupPayloadData => {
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
      attachments: attachmentDataMap,
      ownerAccount,
    };
  }, [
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
    attachmentDataMap,
    ownerAccount,
  ]);

  const protectedSummary = useMemo(
    () => countPayloadRecords(buildCurrentPayload()),
    [buildCurrentPayload],
  );

  const resolvedTheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  const setThemeMode = useCallback(
    (nextMode: ThemeMode) => {
      setThemeModeState(nextMode);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      } catch {
        // ignore
      }
      setSettings((prev) => {
        const next = { ...prev, themeMode: nextMode, updatedAt: new Date().toISOString() };
        if (mode === 'cloud' && user) {
          void saveSettingsRecord({ ...next, ownerId: user.uid });
        } else {
          try {
            localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return next;
      });
    },
    [mode, user],
  );

  const loadDemoWorkspace = useCallback(() => {
    const savedOwner = loadSavedOwnerAccount();
    setOwnerAccount(savedOwner);

    // Check if demo workspace has a previously persisted snapshot so edits survive reload
    try {
      const savedSnapRaw = localStorage.getItem(DEMO_SNAPSHOT_KEY);
      if (savedSnapRaw) {
        const snap = JSON.parse(savedSnapRaw) as BackupPayloadData;
        if (Array.isArray(snap.companies) && snap.companies.length > 0) {
          setCompanies(snap.companies);
          setDailySales(snap.dailySales ?? []);
          setRevenues(snap.revenues ?? []);
          setExpenses(snap.expenses ?? []);
          setClients(snap.clients ?? []);
          setEmployees(snap.employees ?? []);
          setEmployeePayments(snap.employeePayments ?? []);
          setSuppliers(snap.suppliers ?? []);
          setDocuments(snap.documents ?? []);
          setObligations(snap.obligations ?? []);
          setAccessProfiles(snap.accessProfiles ?? []);
          setSettings((prev) => ({
            ...(snap.settings ?? createDefaultSettings('demo-owner')),
            themeMode: getInitialThemeMode() || prev.themeMode,
          }));
          setAttachmentDataMap(snap.attachments ?? {});
          setActiveProfileId(snap.accessProfiles?.[0]?.id ?? '');
          setScope({ mode: 'all' });
          setMode('demo');
          return;
        }
      }
    } catch {
      // fall through to starter dataset
    }

    const starter = buildStarterDataset('demo-owner', savedOwner.ownerEmail, savedOwner.ownerName);
    setCompanies(starter.companies);
    setDailySales(starter.dailySales);
    setRevenues(starter.revenues);
    setExpenses(starter.expenses);
    setClients(starter.clients);
    setEmployees(starter.employees);
    setEmployeePayments(starter.employeePayments);
    setSuppliers(starter.suppliers);
    setDocuments(starter.documents);
    setObligations(starter.obligations);
    setAccessProfiles(starter.accessProfiles);
    setSettings((prev) => ({
      ...starter.settings,
      themeMode: getInitialThemeMode() || prev.themeMode,
    }));
    setActiveProfileId(starter.accessProfiles[0]?.id ?? '');
    setScope({ mode: 'all' });
    setMode('demo');
  }, []);

  // Keep demo snapshot saved automatically in localStorage when data changes
  useEffect(() => {
    if (mode !== 'demo' || companies.length === 0) return;
    try {
      localStorage.setItem(DEMO_SNAPSHOT_KEY, JSON.stringify(buildCurrentPayload()));
    } catch {
      // ignore quota limits
    }
  }, [mode, companies.length, buildCurrentPayload]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostartDemo = params.get('autostart') === '1';

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      ownerBootstrappedRef.current = false;
      if (firebaseUser) {
        setMode('cloud');
      } else if (autostartDemo) {
        loadDemoWorkspace();
      } else {
        setMode('signed_out');
      }
    });
    return () => unsubAuth();
  }, [loadDemoWorkspace]);

  useEffect(() => {
    if (mode !== 'cloud' || !user) return;
    const unsub = subscribeOwnerWorkspace(user.uid, {
      onCompanies: setCompanies,
      onDailySales: setDailySales,
      onRevenues: setRevenues,
      onExpenses: setExpenses,
      onClients: setClients,
      onEmployees: setEmployees,
      onEmployeePayments: setEmployeePayments,
      onSuppliers: setSuppliers,
      onDocuments: setDocuments,
      onObligations: setObligations,
      onAccessProfiles: (profiles) => {
        setAccessProfiles(profiles);
        setActiveProfileId((prev) => prev || profiles[0]?.id || '');
      },
      onSettings: (loaded) => {
        if (loaded) {
          setSettings(loaded);
          if (loaded.themeMode) {
            setThemeModeState(loaded.themeMode);
          }
        } else {
          setSettings(createDefaultSettings(user.uid));
        }
      },
      onOwnerAccount: (loadedOwner) => {
        if (loadedOwner) {
          const resolved = resolveOwnerIdentityOnSignIn(loadedOwner, {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
          });
          setOwnerAccount(resolved);
          persistOwnerLocally(resolved);
          ownerBootstrappedRef.current = true;
        } else if (!ownerBootstrappedRef.current) {
          ownerBootstrappedRef.current = true;
          const initialOwner = createOfficialOwnerAccount({
            ownerId: user.uid,
            authEmail: user.email || OFFICIAL_OWNER_EMAIL,
            authDisplayName: user.displayName || OFFICIAL_OWNER_NAME,
          });
          setOwnerAccount(initialOwner);
          persistOwnerLocally(initialOwner);
          void saveOwnerAccountRecord(initialOwner);
        }
      },
      onBackups: (loadedBackups) => {
        setCloudBackups(loadedBackups);
      },
      onAuditLogs: (loadedLogs) => {
        if (loadedLogs.length > 0) {
          setAuditLogs(loadedLogs);
        }
      },
      onError: (err) => {
        setOwnerAccount((prev) => ({ ...prev, syncStatus: 'falha' }));
        notify(`Erro de sincronização Firestore: ${err.message}`, 'error');
      },
    });
    return () => unsub();
  }, [mode, user, notify, persistOwnerLocally]);

  const authorizedCompanies = useMemo(
    () => getAuthorizedCompanies(companies, activeProfile),
    [companies, activeProfile],
  );

  const effectiveCompanyIds = useMemo(
    () => getEffectiveCompanyIds(authorizedCompanies, scope),
    [authorizedCompanies, scope],
  );

  const activeSingleCompany = useMemo(() => {
    if (scope.mode === 'single') {
      return authorizedCompanies.find((c) => c.id === scope.companyId) ?? null;
    }
    return null;
  }, [scope, authorizedCompanies]);

  const hasModuleAccess = useCallback(
    (module: ModuleKey) => canAccessModule(activeProfile, module),
    [activeProfile],
  );

  const hasModuleEdit = useCallback(
    (module: ModuleKey) => canEditModule(activeProfile, module),
    [activeProfile],
  );

  const registerAttachmentPreview = useCallback((name: string, dataUrl: string) => {
    setAttachmentDataMap((prev) => ({ ...prev, [name]: dataUrl }));
  }, []);

  // =========================================================================
  // 4 Core Actions: CRIAR BACKUP, EXPORTAR, IMPORTAR, SINCRONIZAR
  // =========================================================================
  const createCloudBackup = useCallback(
    async (trigger: BackupTrigger = 'manual'): Promise<BackupRecord | null> => {
      if (isBackingUp) return null;
      setIsBackingUp(true);
      try {
        const payload = buildCurrentPayload();
        const envelope = await createBackupEnvelope({
          data: payload,
          owner: ownerAccount,
          actorName: actingActor.name,
          actorEmail: actingActor.email,
          trigger,
        });

        const record: BackupRecord = {
          id: makeId('bkp'),
          ownerId,
          versionId: envelope.versionId,
          fileName: envelope.fileName,
          createdAt: envelope.createdAt,
          createdByName: envelope.createdByName,
          createdByEmail: envelope.createdByEmail,
          trigger,
          checksum: envelope.checksum,
          recordCount: envelope.recordCount,
          attachmentCount: envelope.attachmentCount,
          companyCount: envelope.companyCount,
          storageTarget: 'firestore_cloud',
          payloadJson: JSON.stringify(envelope),
        };

        if (mode === 'cloud' && user) {
          await createBackupRecordInFirestore(record);
        }

        setCloudBackups((prev) => {
          const next = [record, ...prev.filter((b) => b.versionId !== record.versionId)].slice(0, 30);
          try {
            localStorage.setItem(BACKUPS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore quota overflow for very large attachment payloads
          }
          return next;
        });

        const updatedOwner: OwnerAccount = {
          ...ownerAccount,
          lastBackupAt: record.createdAt,
          lastSyncAt: record.createdAt,
          syncStatus: 'atualizado',
          dataVersion: ownerAccount.dataVersion + 1,
          updatedAt: record.createdAt,
        };
        await persistOwnerAccount(updatedOwner);
        setHasPendingChanges(false);

        const triggerLabel =
          trigger === 'manual'
            ? 'Backup manual'
            : trigger === 'automatico'
              ? 'Backup automático'
              : trigger === 'saida'
                ? 'Backup de saída'
                : 'Backup pré-restauração';

        addAudit(
          'Backup',
          triggerLabel,
          `Versão ${record.versionId} salva na nuvem (${record.companyCount} empresas, ${record.recordCount} registros, ${record.attachmentCount} anexos). SHA-256 verificado.`,
          'sucesso',
        );

        if (trigger === 'manual') {
          notify(
            `Backup ${record.versionId} salvo na nuvem com sucesso (${record.recordCount} registros protegidos).`,
          );
        }
        return record;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Falha ao gerar backup.';
        await persistOwnerAccount({
          ...ownerAccount,
          syncStatus: 'falha',
          updatedAt: new Date().toISOString(),
        });
        addAudit('Backup', 'Falha', msg, 'falha');
        if (trigger === 'manual') notify(msg, 'error');
        return null;
      } finally {
        setIsBackingUp(false);
      }
    },
    [
      isBackingUp,
      buildCurrentPayload,
      ownerAccount,
      actingActor,
      ownerId,
      mode,
      user,
      persistOwnerAccount,
      addAudit,
      notify,
    ],
  );

  const exportBackupPackage = useCallback(
    async (passphrase?: string): Promise<{ fileName: string; versionId: string }> => {
      const payload = buildCurrentPayload();
      const envelope = await createBackupEnvelope({
        data: payload,
        owner: ownerAccount,
        actorName: actingActor.name,
        actorEmail: actingActor.email,
        trigger: 'manual',
        passphrase,
      });

      const serialized = JSON.stringify(envelope, null, 2);
      downloadTextFile(serialized, envelope.fileName, 'application/json;charset=utf-8;');

      addAudit(
        'Backup',
        'Exportação',
        `Arquivo ${envelope.fileName} exportado (${envelope.recordCount} registros, ${
          envelope.encrypted ? 'protegido por senha AES-256' : 'formato JSON verificado'
        }).`,
        'sucesso',
      );
      notify(
        envelope.encrypted
          ? `Backup protegido por senha exportado: ${envelope.fileName}`
          : `Backup completo exportado: ${envelope.fileName}`,
      );

      return { fileName: envelope.fileName, versionId: envelope.versionId };
    },
    [buildCurrentPayload, ownerAccount, actingActor, addAudit, notify],
  );

  const inspectImportFile = useCallback(
    async (rawText: string, passphrase?: string): Promise<ImportInspectionSummary> => {
      return inspectBackupFile(rawText, passphrase, buildCurrentPayload());
    },
    [buildCurrentPayload],
  );

  const executeImport = useCallback(
    async (
      summary: ImportInspectionSummary,
      options: { mode: 'selective' | 'full'; selectedCompanyIds: string[]; overwriteNewer: boolean },
    ): Promise<{ importedCount: number; skippedDuplicates: number; conflictCount: number }> => {
      const isAuthorized =
        activeProfile?.role === 'admin_geral' ||
        actingActor.email.toLowerCase() === ownerAccount.ownerEmail.toLowerCase();
      if (!isAuthorized) {
        const msg = 'Apenas o proprietário ou administrador geral pode executar restaurações de backup.';
        addAudit('Backup', 'Importação bloqueada', msg, 'falha');
        throw new Error(msg);
      }

      if (!summary.integrityValid || !summary.decryptedData) {
        const msg = summary.errorMessage || 'Backup inválido ou corrompido.';
        addAudit('Backup', 'Importação rejeitada', msg, 'falha');
        throw new Error(msg);
      }

      // Mandatory safety backup prior to full restoration
      if (options.mode === 'full') {
        await createCloudBackup('pre_restauracao');
      }

      const current = buildCurrentPayload();
      const result = mergeSelectiveOrFullImport(current, summary.decryptedData, options);

      const normalizeOwner = <T extends { ownerId: string }>(arr: T[]): T[] =>
        arr.map((item) => ({ ...item, ownerId }));

      const normalizedMerged: BackupPayloadData = {
        ...result.merged,
        companies: normalizeOwner(result.merged.companies),
        dailySales: normalizeOwner(result.merged.dailySales),
        revenues: normalizeOwner(result.merged.revenues),
        expenses: normalizeOwner(result.merged.expenses),
        clients: normalizeOwner(result.merged.clients),
        employees: normalizeOwner(result.merged.employees),
        employeePayments: normalizeOwner(result.merged.employeePayments),
        suppliers: normalizeOwner(result.merged.suppliers),
        documents: normalizeOwner(result.merged.documents),
        obligations: normalizeOwner(result.merged.obligations),
        accessProfiles: normalizeOwner(result.merged.accessProfiles),
        settings: { ...result.merged.settings, ownerId },
      };

      if (mode === 'cloud' && user) {
        await seedStarterWorkspaceInFirestore({
          companies: normalizedMerged.companies,
          dailySales: normalizedMerged.dailySales,
          revenues: normalizedMerged.revenues,
          expenses: normalizedMerged.expenses,
          clients: normalizedMerged.clients,
          employees: normalizedMerged.employees,
          employeePayments: normalizedMerged.employeePayments,
          suppliers: normalizedMerged.suppliers,
          documents: normalizedMerged.documents,
          obligations: normalizedMerged.obligations,
          accessProfiles: normalizedMerged.accessProfiles,
          settings: normalizedMerged.settings,
        });
      }

      setCompanies(normalizedMerged.companies);
      setDailySales(normalizedMerged.dailySales);
      setRevenues(normalizedMerged.revenues);
      setExpenses(normalizedMerged.expenses);
      setClients(normalizedMerged.clients);
      setEmployees(normalizedMerged.employees);
      setEmployeePayments(normalizedMerged.employeePayments);
      setSuppliers(normalizedMerged.suppliers);
      setDocuments(normalizedMerged.documents);
      setObligations(normalizedMerged.obligations);
      setAccessProfiles(normalizedMerged.accessProfiles);
      setSettings(normalizedMerged.settings);
      if (normalizedMerged.attachments) {
        setAttachmentDataMap(normalizedMerged.attachments);
      }

      if (result.conflicts.length > 0) {
        setSyncConflicts((prev) => {
          const existingIds = new Set(prev.map((c) => c.id));
          return [...result.conflicts.filter((c) => !existingIds.has(c.id)), ...prev];
        });
      }

      const now = new Date().toISOString();
      await persistOwnerAccount({
        ...ownerAccount,
        lastSyncAt: now,
        syncStatus: 'atualizado',
        dataVersion: ownerAccount.dataVersion + 1,
        updatedAt: now,
      });
      setHasPendingChanges(false);

      addAudit(
        'Backup',
        options.mode === 'selective' ? 'Importação seletiva' : 'Restauração completa',
        `Versão ${summary.versionId}: ${result.importedCount} registro(s) importado(s), ${result.skippedDuplicates} duplicado(s) protegido(s), ${result.conflicts.length} conflito(s) preservado(s).`,
        result.conflicts.length > 0 ? 'aviso' : 'sucesso',
      );
      notify(
        `Importação concluída: ${result.importedCount} registro(s) aplicado(s) sem duplicidade.`,
      );

      return {
        importedCount: result.importedCount,
        skippedDuplicates: result.skippedDuplicates,
        conflictCount: result.conflicts.length,
      };
    },
    [
      activeProfile,
      actingActor,
      ownerAccount,
      createCloudBackup,
      buildCurrentPayload,
      ownerId,
      mode,
      user,
      persistOwnerAccount,
      addAudit,
      notify,
    ],
  );

  const synchronizeNow = useCallback(async (): Promise<{
    pushedCount: number;
    pulledCount: number;
    conflictCount: number;
  }> => {
    if (isSyncing) return { pushedCount: 0, pulledCount: 0, conflictCount: 0 };
    setIsSyncing(true);
    try {
      const localPayload = buildCurrentPayload();
      let remotePayload: BackupPayloadData = localPayload;

      if (mode === 'cloud' && user) {
        remotePayload = await fetchOwnerWorkspaceSnapshot(user.uid);
      } else {
        try {
          const rawSnap = localStorage.getItem(DEMO_SNAPSHOT_KEY);
          if (rawSnap) {
            remotePayload = JSON.parse(rawSnap) as BackupPayloadData;
          }
        } catch {
          // keep localPayload
        }
      }

      const reconciled = reconcileBidirectionalSync(localPayload, remotePayload);

      if (reconciled.pulledCount > 0) {
        setCompanies(reconciled.merged.companies);
        setDailySales(reconciled.merged.dailySales);
        setRevenues(reconciled.merged.revenues);
        setExpenses(reconciled.merged.expenses);
        setClients(reconciled.merged.clients);
        setEmployees(reconciled.merged.employees);
        setEmployeePayments(reconciled.merged.employeePayments);
        setSuppliers(reconciled.merged.suppliers);
        setDocuments(reconciled.merged.documents);
        setObligations(reconciled.merged.obligations);
        setAccessProfiles(reconciled.merged.accessProfiles);
      }

      if (reconciled.conflicts.length > 0) {
        setSyncConflicts((prev) => {
          const existingIds = new Set(prev.map((c) => c.id));
          return [...reconciled.conflicts.filter((c) => !existingIds.has(c.id)), ...prev];
        });
      }

      if (mode === 'demo') {
        try {
          localStorage.setItem(DEMO_SNAPSHOT_KEY, JSON.stringify(reconciled.merged));
        } catch {
          // ignore
        }
      }

      const now = new Date().toISOString();
      await persistOwnerAccount({
        ...ownerAccount,
        lastSyncAt: now,
        syncStatus: 'atualizado',
        updatedAt: now,
      });
      setHasPendingChanges(false);

      addAudit(
        'Sincronização',
        'Sincronização bidirecional',
        `Banco principal sincronizado (${reconciled.pushedCount} enviado(s), ${reconciled.pulledCount} recebido(s), ${reconciled.conflicts.length} conflito(s)).`,
        reconciled.conflicts.length > 0 ? 'aviso' : 'sucesso',
      );
      notify(
        reconciled.conflicts.length > 0
          ? `Sincronização concluída com ${reconciled.conflicts.length} conflito(s) preservado(s) para revisão.`
          : 'Dados sincronizados e verificados com o banco principal em nuvem.',
        reconciled.conflicts.length > 0 ? 'warning' : 'success',
      );

      return {
        pushedCount: reconciled.pushedCount,
        pulledCount: reconciled.pulledCount,
        conflictCount: reconciled.conflicts.length,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha na sincronização com a nuvem.';
      await persistOwnerAccount({
        ...ownerAccount,
        syncStatus: 'falha',
        updatedAt: new Date().toISOString(),
      });
      addAudit('Sincronização', 'Falha', msg, 'falha');
      notify(msg, 'error');
      return { pushedCount: 0, pulledCount: 0, conflictCount: 0 };
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, buildCurrentPayload, mode, user, ownerAccount, persistOwnerAccount, addAudit, notify]);

  const resolveSyncConflict = useCallback(
    async (conflictId: string, choice: 'local' | 'remote') => {
      const target = syncConflicts.find((c) => c.id === conflictId);
      if (!target) return;
      const chosenRecord = choice === 'local' ? target.localRecord : target.remoteRecord;
      const applyByCollection = <T extends { id: string }>(
        setter: React.Dispatch<React.SetStateAction<T[]>>,
      ) => {
        setter((prev) =>
          prev.map((item) =>
            item.id === target.recordId ? ({ ...item, ...chosenRecord } as T) : item,
          ),
        );
      };

      switch (target.collection) {
        case 'companies':
          applyByCollection(setCompanies);
          break;
        case 'dailySales':
          applyByCollection(setDailySales);
          break;
        case 'revenues':
          applyByCollection(setRevenues);
          break;
        case 'expenses':
          applyByCollection(setExpenses);
          break;
        case 'clients':
          applyByCollection(setClients);
          break;
        case 'employees':
          applyByCollection(setEmployees);
          break;
        case 'employeePayments':
          applyByCollection(setEmployeePayments);
          break;
        case 'suppliers':
          applyByCollection(setSuppliers);
          break;
        case 'documents':
          applyByCollection(setDocuments);
          break;
        case 'obligations':
          applyByCollection(setObligations);
          break;
        case 'accessProfiles':
          applyByCollection(setAccessProfiles);
          break;
      }

      if (mode === 'cloud' && user) {
        const { id: _id, ownerId: _oid, createdAt: _c, updatedAt: _u, ...patch } = chosenRecord;
        await updateDocRecord(target.collection, target.recordId, patch);
      }

      setSyncConflicts((prev) => prev.filter((c) => c.id !== conflictId));
      addAudit(
        'Sincronização',
        'Resolução de conflito',
        `Conflito em "${target.label}" resolvido mantendo a versão ${choice === 'local' ? 'atual (local)' : 'do backup/nuvem'}.`,
      );
      notify('Conflito resolvido com segurança.');
    },
    [syncConflicts, mode, user, addAudit, notify],
  );

  // Silent periodic background safety backup when pending changes exist
  useEffect(() => {
    if (mode !== 'cloud' && mode !== 'demo') return;
    if (!hasPendingChanges) return;
    const timer = window.setInterval(() => {
      if (hasPendingChanges && !isBackingUp) {
        void createCloudBackup('automatico');
      }
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [mode, hasPendingChanges, isBackingUp, createCloudBackup]);

  // Owner identity management
  const updateOwnerDisplayName = useCallback(
    async (nextName: string) => {
      const clean = nextName.trim();
      if (clean.length < 2) {
        notify('Informe um nome válido para o proprietário.', 'warning');
        return;
      }
      const updated: OwnerAccount = {
        ...ownerAccount,
        ownerName: clean,
        updatedAt: new Date().toISOString(),
      };
      await persistOwnerAccount(updated);
      addAudit('Proprietário', 'Atualização de nome', `Nome de exibição atualizado para "${clean}".`);
      notify('Nome de exibição do proprietário atualizado.');
    },
    [ownerAccount, persistOwnerAccount, addAudit, notify],
  );

  const transferOwnership = useCallback(
    async (params: {
      newOwnerName: string;
      newOwnerEmail: string;
      confirmationText: string;
    }): Promise<{ ok: boolean; message: string }> => {
      const actingEmail = user?.email || ownerAccount.ownerEmail;
      const result = transferSystemOwnership({
        currentOwner: ownerAccount,
        actingUserEmail: actingEmail,
        newOwnerName: params.newOwnerName,
        newOwnerEmail: params.newOwnerEmail,
        confirmationText: params.confirmationText,
      });

      if (!result.ok) {
        addAudit('Proprietário', 'Transferência bloqueada', result.reason, 'falha');
        return { ok: false, message: result.reason };
      }

      await persistOwnerAccount(result.updatedOwner);
      addAudit(
        'Proprietário',
        'Transferência de propriedade',
        `Propriedade transferida para ${result.updatedOwner.ownerName} (${result.updatedOwner.ownerEmail}).`,
        'aviso',
      );
      notify('Propriedade do sistema transferida mediante confirmação de segurança.');
      return { ok: true, message: 'Propriedade transferida com sucesso.' };
    },
    [user, ownerAccount, persistOwnerAccount, addAudit, notify],
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Autenticado com Google no GestFarma.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível autenticar com o Google.';
      setAuthError(msg);
      notify(msg, 'error');
    }
  }, [notify]);

  const enterDemoMode = useCallback(() => {
    loadDemoWorkspace();
    notify('Ambiente demonstrativo GestFarma carregado com 3 empresas.', 'info');
  }, [loadDemoWorkspace, notify]);

  // Safe Logout: flushes pending changes & creates safety exit backup silently before sign-out
  const logout = useCallback(async () => {
    try {
      if (hasPendingChanges && companies.length > 0) {
        await createCloudBackup('saida');
      } else {
        addAudit('Sessão', 'Saída segura', 'Sessão encerrada com dados sincronizados.');
      }
    } catch {
      // do not trap user on sign-out
    }
    if (mode === 'cloud') {
      await signOut(auth);
    }
    setMode('signed_out');
    setScope({ mode: 'all' });
    setActiveModule('dashboard');
  }, [hasPendingChanges, companies.length, createCloudBackup, addAudit, mode]);

  const seedCloudStarterData = useCallback(async () => {
    if (mode !== 'cloud' || !user) return;
    setIsSeedingCloud(true);
    try {
      const starter = buildStarterDataset(
        user.uid,
        ownerAccount.ownerEmail || user.email || OFFICIAL_OWNER_EMAIL,
        ownerAccount.ownerName || user.displayName || OFFICIAL_OWNER_NAME,
      );
      await seedStarterWorkspaceInFirestore(starter);
      notify('Base inicial de 3 empresas gravada no Firebase Firestore.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao gravar dados iniciais.', 'error');
    } finally {
      setIsSeedingCloud(false);
    }
  }, [mode, user, ownerAccount, notify]);

  const updateSettings = useCallback(
    async (patch: Partial<SystemSettings>) => {
      const next: SystemSettings = {
        ...settings,
        ...patch,
        ownerId,
        updatedAt: new Date().toISOString(),
      };
      setSettings(next);
      if (patch.themeMode) {
        setThemeModeState(patch.themeMode);
        try {
          localStorage.setItem(THEME_STORAGE_KEY, patch.themeMode);
        } catch {
          // ignore
        }
      }
      if (mode === 'cloud' && user) {
        await saveSettingsRecord(next);
      } else {
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      markDataDirty();
      addAudit('Configurações', 'Atualização', 'Configurações Gerais salvas.');
      notify('Configurações Gerais atualizadas.');
    },
    [settings, ownerId, mode, user, markDataDirty, addAudit, notify],
  );

  const restoreDefaultSettings = useCallback(async () => {
    const defaults = createDefaultSettings(ownerId);
    await updateSettings(defaults);
    notify('Configurações padrão restauradas.', 'info');
  }, [ownerId, updateSettings, notify]);

  const saveCompany = useCallback(
    async (
      data: Omit<Company, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ): Promise<Company> => {
      const now = new Date().toISOString();
      if (existingId) {
        const existing = companies.find((c) => c.id === existingId);
        const updated: Company = {
          ...(existing ?? ({} as Company)),
          ...data,
          id: existingId,
          ownerId,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };
        if (mode === 'cloud') {
          const { status: _s, ...editableFields } = data;
          await updateDocRecord('companies', existingId, editableFields as Record<string, unknown>);
          if (existing && existing.status !== data.status) {
            await updateDocRecord('companies', existingId, { status: data.status });
          }
        } else {
          setCompanies((prev) => prev.map((c) => (c.id === existingId ? updated : c)));
        }
        markDataDirty();
        addAudit('Empresas', 'Edição', `Empresa "${updated.tradeName}" atualizada.`);
        notify(`Empresa "${updated.tradeName}" atualizada.`);
        return updated;
      }

      const created: Company = {
        ...data,
        id: makeId('emp'),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('companies', created);
      } else {
        setCompanies((prev) => [...prev, created]);
      }
      markDataDirty();
      addAudit('Empresas', 'Cadastro', `Nova empresa "${created.tradeName}" cadastrada.`);
      notify(`Empresa "${created.tradeName}" cadastrada e disponível em todos os módulos.`);
      return created;
    },
    [companies, ownerId, mode, markDataDirty, addAudit, notify],
  );

  const toggleCompanyStatus = useCallback(
    async (companyId: string, nextStatus: CompanyStatus) => {
      if (mode === 'cloud') {
        await updateDocRecord('companies', companyId, { status: nextStatus });
      } else {
        setCompanies((prev) =>
          prev.map((c) =>
            c.id === companyId ? { ...c, status: nextStatus, updatedAt: new Date().toISOString() } : c,
          ),
        );
      }
      markDataDirty();
      addAudit(
        'Empresas',
        nextStatus === 'ativa' ? 'Reativação' : 'Suspensão',
        `Status da empresa alterado para ${nextStatus} (histórico preservado).`,
      );
      notify(
        nextStatus === 'ativa'
          ? 'Empresa reativada com sucesso.'
          : 'Empresa suspensa. Todo o histórico foi preservado.',
      );
    },
    [mode, markDataDirty, addAudit, notify],
  );

  const saveDailySale = useCallback(
    async (
      data: Omit<DailySale, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          await updateDocRecord('dailySales', existingId, {
            date: data.date,
            totalAmount: data.totalAmount,
            cashAmount: data.cashAmount,
            pixAmount: data.pixAmount,
            debitAmount: data.debitAmount,
            creditAmount: data.creditAmount,
            otherAmount: data.otherAmount,
            salesCount: data.salesCount,
            notes: data.notes,
            attachmentName: data.attachmentName,
          });
        } else {
          setDailySales((prev) =>
            prev.map((s) => (s.id === existingId ? { ...s, ...data, updatedAt: now } : s)),
          );
        }
        markDataDirty();
        addAudit('Faturamento Diário', 'Edição', `Lançamento de ${data.date} atualizado.`);
        notify('Faturamento diário atualizado.');
        return;
      }

      const created: DailySale = {
        ...data,
        id: makeId('sale'),
        ownerId,
        deleted: false,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('dailySales', created);
      } else {
        setDailySales((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Faturamento Diário', 'Lançamento', `Faturamento de ${data.date} registrado.`);
      notify('Faturamento diário registrado.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const importDailySalesBulk = useCallback(
    async (
      items: Array<Omit<DailySale, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>>,
    ): Promise<number> => {
      const now = new Date().toISOString();
      const createdList: DailySale[] = items.map((item) => ({
        ...item,
        id: makeId('sale'),
        ownerId,
        deleted: false,
        createdAt: now,
        updatedAt: now,
      }));
      if (mode === 'cloud') {
        for (const item of createdList) {
          await createDocRecord('dailySales', item);
        }
      } else {
        setDailySales((prev) => [...createdList, ...prev]);
      }
      markDataDirty();
      addAudit('Faturamento Diário', 'Importação CSV', `${createdList.length} dias importados.`);
      notify(`${createdList.length} lançamento(s) de faturamento importado(s).`);
      return createdList.length;
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const deleteDailySale = useCallback(
    async (id: string) => {
      if (mode === 'cloud') {
        await updateDocRecord('dailySales', id, { deleted: true });
      } else {
        setDailySales((prev) => prev.map((s) => (s.id === id ? { ...s, deleted: true } : s)));
      }
      markDataDirty();
      addAudit('Faturamento Diário', 'Exclusão lógica', `Registro ${id} arquivado.`);
      notify('Lançamento de faturamento removido.', 'info');
    },
    [mode, markDataDirty, addAudit, notify],
  );

  const saveRevenue = useCallback(
    async (
      data: Omit<Revenue, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          const { companyId: _cid, ...patch } = data;
          await updateDocRecord('revenues', existingId, patch as Record<string, unknown>);
        } else {
          setRevenues((prev) =>
            prev.map((r) => (r.id === existingId ? { ...r, ...data, updatedAt: now } : r)),
          );
        }
        markDataDirty();
        addAudit('Receitas', 'Edição', `Receita "${data.description}" atualizada.`);
        notify('Receita atualizada.');
        return;
      }

      const created: Revenue = {
        ...data,
        id: makeId('rev'),
        ownerId,
        deleted: false,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('revenues', created);
      } else {
        setRevenues((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Receitas', 'Cadastro', `Receita "${data.description}" lançada.`);
      notify('Receita cadastrada.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const markRevenueReceived = useCallback(
    async (id: string, generateNextIfRecurring = true) => {
      const target = revenues.find((r) => r.id === id);
      if (!target) return;
      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      if (mode === 'cloud') {
        await updateDocRecord('revenues', id, {
          status: 'recebida',
          receivedAmount: target.expectedAmount,
          receiptDate: today,
        });
      } else {
        setRevenues((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  status: 'recebida',
                  receivedAmount: r.expectedAmount,
                  receiptDate: today,
                  updatedAt: now,
                }
              : r,
          ),
        );
      }
      markDataDirty();

      if (generateNextIfRecurring && target.recurring) {
        const nextComp = getNextRecurrenceDate(target.competenceDate, target.periodicity);
        if (nextComp) {
          await saveRevenue({
            companyId: target.companyId,
            description: target.description,
            category: target.category,
            periodicity: target.periodicity,
            expectedAmount: target.expectedAmount,
            receivedAmount: 0,
            competenceDate: nextComp,
            receiptDate: '',
            paymentMethod: target.paymentMethod,
            status: 'pendente',
            recurring: true,
            notes: target.notes,
          });
          notify('Receita quitada e próxima recorrência gerada automaticamente.');
          return;
        }
      }
      addAudit('Receitas', 'Baixa', `Receita "${target.description}" marcada como recebida.`);
      notify('Receita marcada como recebida.');
    },
    [revenues, mode, markDataDirty, saveRevenue, addAudit, notify],
  );

  const deleteRevenue = useCallback(
    async (id: string) => {
      if (mode === 'cloud') {
        await updateDocRecord('revenues', id, { deleted: true });
      } else {
        setRevenues((prev) => prev.map((r) => (r.id === id ? { ...r, deleted: true } : r)));
      }
      markDataDirty();
      addAudit('Receitas', 'Exclusão lógica', `Receita ${id} arquivada.`);
      notify('Receita removida.', 'info');
    },
    [mode, markDataDirty, addAudit, notify],
  );

  const saveExpense = useCallback(
    async (
      data: Omit<Expense, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          const { companyId: _cid, ...patch } = data;
          await updateDocRecord('expenses', existingId, patch as Record<string, unknown>);
        } else {
          setExpenses((prev) =>
            prev.map((e) => (e.id === existingId ? { ...e, ...data, updatedAt: now } : e)),
          );
        }
        markDataDirty();
        addAudit('Despesas', 'Edição', `Despesa "${data.description}" atualizada.`);
        notify('Despesa atualizada.');
        return;
      }

      const created: Expense = {
        ...data,
        id: makeId('exp'),
        ownerId,
        deleted: false,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('expenses', created);
      } else {
        setExpenses((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Despesas', 'Cadastro', `Despesa "${data.description}" lançada.`);
      notify('Despesa cadastrada.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const markExpensePaid = useCallback(
    async (id: string, generateNextIfRecurring = true) => {
      const target = expenses.find((e) => e.id === id);
      if (!target) return;
      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      if (mode === 'cloud') {
        await updateDocRecord('expenses', id, {
          status: 'paga',
          paidAmount: target.expectedAmount,
          paymentDate: today,
        });
      } else {
        setExpenses((prev) =>
          prev.map((e) =>
            e.id === id
              ? {
                  ...e,
                  status: 'paga',
                  paidAmount: e.expectedAmount,
                  paymentDate: today,
                  updatedAt: now,
                }
              : e,
          ),
        );
      }
      markDataDirty();

      if (generateNextIfRecurring && target.recurring) {
        const nextDue = getNextRecurrenceDate(target.dueDate, target.periodicity);
        const nextComp = getNextRecurrenceDate(target.competenceDate, target.periodicity);
        if (nextDue && nextComp) {
          await saveExpense({
            companyId: target.companyId,
            description: target.description,
            category: target.category,
            beneficiary: target.beneficiary,
            periodicity: target.periodicity,
            expectedAmount: target.expectedAmount,
            paidAmount: 0,
            competenceDate: nextComp,
            dueDate: nextDue,
            paymentDate: '',
            paymentMethod: target.paymentMethod,
            status: 'pendente',
            recurring: true,
            notes: target.notes,
          });
          notify('Despesa paga e próxima recorrência criada automaticamente.');
          return;
        }
      }
      addAudit('Despesas', 'Pagamento', `Despesa "${target.description}" marcada como paga.`);
      notify('Despesa marcada como paga.');
    },
    [expenses, mode, markDataDirty, saveExpense, addAudit, notify],
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (mode === 'cloud') {
        await updateDocRecord('expenses', id, { deleted: true });
      } else {
        setExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, deleted: true } : e)));
      }
      markDataDirty();
      addAudit('Despesas', 'Exclusão lógica', `Despesa ${id} arquivada.`);
      notify('Despesa removida.', 'info');
    },
    [mode, markDataDirty, addAudit, notify],
  );

  const saveClient = useCallback(
    async (data: Omit<Client, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          await updateDocRecord('clients', existingId, data as Record<string, unknown>);
        } else {
          setClients((prev) =>
            prev.map((c) => (c.id === existingId ? { ...c, ...data, updatedAt: now } : c)),
          );
        }
        markDataDirty();
        addAudit('Clientes', 'Edição', `Cliente "${data.name}" atualizado.`);
        notify('Cadastro de cliente atualizado.');
        return;
      }

      const created: Client = {
        ...data,
        id: makeId('cli'),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('clients', created);
      } else {
        setClients((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Clientes', 'Cadastro', `Cliente "${data.name}" cadastrado.`);
      notify('Cliente cadastrado.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const saveEmployee = useCallback(
    async (
      data: Omit<Employee, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          await updateDocRecord('employees', existingId, data as Record<string, unknown>);
        } else {
          setEmployees((prev) =>
            prev.map((e) => (e.id === existingId ? { ...e, ...data, updatedAt: now } : e)),
          );
        }
        markDataDirty();
        addAudit('Funcionários', 'Edição', `Funcionário "${data.fullName}" atualizado.`);
        notify('Funcionário atualizado.');
        return;
      }

      const created: Employee = {
        ...data,
        id: makeId('func'),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('employees', created);
      } else {
        setEmployees((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Funcionários', 'Admissão', `Funcionário "${data.fullName}" cadastrado.`);
      notify('Funcionário cadastrado.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const saveEmployeePayment = useCallback(
    async (
      data: Omit<EmployeePayment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          const { companyId: _cid, employeeId: _eid, ...patch } = data;
          await updateDocRecord('employeePayments', existingId, patch as Record<string, unknown>);
        } else {
          setEmployeePayments((prev) =>
            prev.map((p) => (p.id === existingId ? { ...p, ...data, updatedAt: now } : p)),
          );
        }
        markDataDirty();
        notify('Lançamento de pagamento atualizado.');
        return;
      }

      const created: EmployeePayment = {
        ...data,
        id: makeId('epay'),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('employeePayments', created);
      } else {
        setEmployeePayments((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Pagamentos RH', 'Lançamento', `Pagamento de ${data.referenceMonth} registrado.`);
      notify('Pagamento administrativo registrado.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const saveSupplier = useCallback(
    async (
      data: Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          await updateDocRecord('suppliers', existingId, data as Record<string, unknown>);
        } else {
          setSuppliers((prev) =>
            prev.map((s) => (s.id === existingId ? { ...s, ...data, updatedAt: now } : s)),
          );
        }
        markDataDirty();
        addAudit('Fornecedores', 'Edição', `Fornecedor "${data.tradeName || data.legalName}" atualizado.`);
        notify('Fornecedor atualizado.');
        return;
      }

      const created: Supplier = {
        ...data,
        id: makeId('sup'),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('suppliers', created);
      } else {
        setSuppliers((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Fornecedores', 'Cadastro', `Fornecedor "${data.tradeName || data.legalName}" cadastrado.`);
      notify('Fornecedor cadastrado.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const saveDocument = useCallback(
    async (
      data: Omit<CompanyDocument, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          const { companyId: _cid, ...patch } = data;
          await updateDocRecord('documents', existingId, patch as Record<string, unknown>);
        } else {
          setDocuments((prev) =>
            prev.map((d) => (d.id === existingId ? { ...d, ...data, updatedAt: now } : d)),
          );
        }
        markDataDirty();
        addAudit('Documentos', 'Edição', `Documento "${data.title}" atualizado.`);
        notify('Documento atualizado.');
        return;
      }

      const created: CompanyDocument = {
        ...data,
        id: makeId('doc'),
        ownerId,
        deleted: false,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('documents', created);
      } else {
        setDocuments((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Documentos', 'Cadastro', `Documento "${data.title}" cadastrado.`);
      notify('Documento salvo com monitoramento de vencimento ativo.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      if (mode === 'cloud') {
        await updateDocRecord('documents', id, { deleted: true });
      } else {
        setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, deleted: true } : d)));
      }
      markDataDirty();
      addAudit('Documentos', 'Exclusão lógica', `Documento ${id} arquivado.`);
      notify('Documento arquivado.', 'info');
    },
    [mode, markDataDirty, addAudit, notify],
  );

  const saveObligation = useCallback(
    async (
      data: Omit<Obligation, 'id' | 'ownerId' | 'deleted' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          const { companyId: _cid, ...patch } = data;
          await updateDocRecord('obligations', existingId, patch as Record<string, unknown>);
        } else {
          setObligations((prev) =>
            prev.map((o) => (o.id === existingId ? { ...o, ...data, updatedAt: now } : o)),
          );
        }
        markDataDirty();
        addAudit('Contratos e Obrigações', 'Edição', `Obrigação "${data.title}" atualizada.`);
        notify('Contrato / obrigação atualizado.');
        return;
      }

      const created: Obligation = {
        ...data,
        id: makeId('obr'),
        ownerId,
        deleted: false,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('obligations', created);
      } else {
        setObligations((prev) => [created, ...prev]);
      }
      markDataDirty();
      addAudit('Contratos e Obrigações', 'Cadastro', `Obrigação "${data.title}" cadastrada.`);
      notify('Contrato / obrigação cadastrado.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const deleteObligation = useCallback(
    async (id: string) => {
      if (mode === 'cloud') {
        await updateDocRecord('obligations', id, { deleted: true });
      } else {
        setObligations((prev) => prev.map((o) => (o.id === id ? { ...o, deleted: true } : o)));
      }
      markDataDirty();
      addAudit('Contratos e Obrigações', 'Exclusão lógica', `Obrigação ${id} arquivada.`);
      notify('Contrato / obrigação arquivado.', 'info');
    },
    [mode, markDataDirty, addAudit, notify],
  );

  const saveAccessProfile = useCallback(
    async (
      data: Omit<AccessProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ) => {
      const now = new Date().toISOString();
      if (existingId) {
        if (mode === 'cloud') {
          await updateDocRecord('accessProfiles', existingId, data as Record<string, unknown>);
        } else {
          setAccessProfiles((prev) =>
            prev.map((p) => (p.id === existingId ? { ...p, ...data, updatedAt: now } : p)),
          );
        }
        markDataDirty();
        addAudit('Permissões', 'Edição', `Acessos de "${data.fullName}" atualizados.`);
        notify('Permissões do usuário atualizadas.');
        return;
      }

      const created: AccessProfile = {
        ...data,
        id: makeId('prof'),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      if (mode === 'cloud') {
        await createDocRecord('accessProfiles', created);
      } else {
        setAccessProfiles((prev) => [...prev, created]);
      }
      markDataDirty();
      addAudit('Permissões', 'Novo usuário', `Perfil "${data.fullName}" criado.`);
      notify('Usuário cadastrado com permissões explícitas.');
    },
    [ownerId, mode, markDataDirty, addAudit, notify],
  );

  const openReportForCompany = useCallback((companyId: string) => {
    setScope({ mode: 'single', companyId });
    setActiveModule('relatorios');
  }, []);

  const value = useMemo<ErpContextValue>(
    () => ({
      mode,
      user,
      authError,
      signInWithGoogle,
      enterDemoMode,
      logout,
      seedCloudStarterData,
      isSeedingCloud,
      ownerAccount,
      cloudBackups,
      syncConflicts,
      hasPendingChanges,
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
      resolvedTheme,
      setThemeMode,
      updateSettings,
      restoreDefaultSettings,
      companies,
      authorizedCompanies,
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
      auditLogs,
      scope,
      setScope,
      effectiveCompanyIds,
      activeSingleCompany,
      activeProfile,
      setActiveProfileId,
      hasModuleAccess,
      hasModuleEdit,
      activeModule,
      setActiveModule,
      openReportForCompany,
      attachmentDataMap,
      registerAttachmentPreview,
      saveCompany,
      toggleCompanyStatus,
      saveDailySale,
      importDailySalesBulk,
      deleteDailySale,
      saveRevenue,
      markRevenueReceived,
      deleteRevenue,
      saveExpense,
      markExpensePaid,
      deleteExpense,
      saveClient,
      saveEmployee,
      saveEmployeePayment,
      saveSupplier,
      saveDocument,
      deleteDocument,
      saveObligation,
      deleteObligation,
      saveAccessProfile,
      toasts,
      notify,
      dismissToast,
    }),
    [
      mode,
      user,
      authError,
      signInWithGoogle,
      enterDemoMode,
      logout,
      seedCloudStarterData,
      isSeedingCloud,
      ownerAccount,
      cloudBackups,
      syncConflicts,
      hasPendingChanges,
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
      resolvedTheme,
      setThemeMode,
      updateSettings,
      restoreDefaultSettings,
      companies,
      authorizedCompanies,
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
      auditLogs,
      scope,
      effectiveCompanyIds,
      activeSingleCompany,
      activeProfile,
      hasModuleAccess,
      hasModuleEdit,
      activeModule,
      openReportForCompany,
      attachmentDataMap,
      registerAttachmentPreview,
      saveCompany,
      toggleCompanyStatus,
      saveDailySale,
      importDailySalesBulk,
      deleteDailySale,
      saveRevenue,
      markRevenueReceived,
      deleteRevenue,
      saveExpense,
      markExpensePaid,
      deleteExpense,
      saveClient,
      saveEmployee,
      saveEmployeePayment,
      saveSupplier,
      saveDocument,
      deleteDocument,
      saveObligation,
      deleteObligation,
      saveAccessProfile,
      toasts,
      notify,
      dismissToast,
    ],
  );

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
};

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
