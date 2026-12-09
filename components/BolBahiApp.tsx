'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  deleteUser,
  getRedirectResult,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithCredential,
  signInWithEmailLink,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronUp,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  clearDeviceDekBytes,
  getOrCreateDeviceDekBytes,
  importDekKey,
} from '@/lib/e2ee';
import {
  auth,
  createGoogleDriveProvider,
  resolveFirebaseContinueUrl,
} from '@/lib/firebase';
import {
  performHybridGoogleSignIn,
  performHybridSignOut,
  refreshNativeGoogleAccessToken,
  isUserCancelledError,
} from '@/lib/auth-service';
import {
  deleteEncryptedUnifiedBackupFromFirestore,
  loadEncryptedUnifiedBackupFromFirestore,
  saveEncryptedUnifiedBackupToFirestore,
} from '@/lib/firestore-service';
import {
  DriveAuthError,
  buildUnifiedDeviceBackup,
  clearMemoryGoogleAccessToken,
  countBackupRecords,
  createNativeOAuthState,
  decryptUnifiedBackupPayload,
  deleteAppDataBackupFile,
  downloadEncryptedAppDataBackup,
  encryptUnifiedBackupPayload,
  findAppDataBackupFile,
  getMemoryGoogleAccessToken,
  hasLocalBackupRecords,
  isPublicHttpsOrigin,
  mergeUnifiedDeviceSnapshots,
  parseNativeOAuthCallbackUrl,
  setMemoryGoogleAccessToken,
  uploadEncryptedAppDataBackup,
  verifyNativeOAuthState,
  type RemoteBackupFileMeta,
  type UcredUnifiedBackupSnapshot,
} from '@/lib/drive-backup';
import {
  AGRI_CHANGED_EVENT,
  AGRI_SUNLIGHT_STORAGE_KEY,
  computeFarmSummary,
  computeWorkerSummary,
  loadAgriState,
  saveAgriState,
} from '@/lib/agriculture-store';
import {
  INTEREST_LOANS_EVENT,
  computeInterestPortfolioSummary,
  filterLoansByFinancialYear,
  loadInterestLoans,
  saveInterestLoans,
} from '@/lib/interest-store';
import {
  computeUnifiedAppPulse,
  formatFinancialYearLabel,
  getFinancialYearId,
  getFinancialYearRange,
  isIsoDateInFinancialYear,
  listAvailableFinancialYears,
  projectAccountsForFinancialYear,
  type FinancialYearId,
} from '@/lib/fy-session';
import { saveAndShareDocument } from '@/lib/native-permissions';
import {
  buildCompleteBahiPdfBase64,
  buildInterestStatementPdfBase64,
} from '@/lib/pdf-statement';
import { getLastBackupAt, recordLastBackupAt } from '@/lib/security';
import {
  GUEST_OWNER_ID,
  GUEST_VAULT_STORAGE_KEY,
  applyAddCashbookEntry,
  applyAddTransactionAtomic,
  applyClearBusinessData,
  applyConvertQuoteToBill,
  applyCreateAccount,
  applyCreateBusiness,
  applyDeleteAccountWithTransactions,
  applyDeleteBillDocument,
  applyDeleteBusinessCascade,
  applyDeleteCashbookEntry,
  applyDeleteStaffMember,
  applyDeleteStockItem,
  applyDeleteTransactionAtomic,
  applyMergeAccounts,
  applyRecordActivityLog,
  applyRestoreTransactionAtomic,
  applySaveBillDocument,
  applySaveStaffMember,
  applySaveStockItem,
  applyUpdateAccountMeta,
  applyUpdateBusiness,
  applyUpdateTransactionAtomic,
  clearGuestVault,
  clearGuestVaultAsync,
  createInitialGuestVault,
  hasGuestRecordsToSync,
  loadEncryptedGuestVault,
  loadGuestVault,
  saveEncryptedGuestVault,
  type GuestVaultState,
} from '@/lib/guest-store';
import {
  buildDailyMunimScript,
  buildTransactionSlipMessage,
  buildWhatsAppUrl,
  formatINR,
  formatLastBackupLabel,
  getAppCopy,
  getLocalDateKey,
  hashPinForUid,
  maskContactIdentifier,
  normalizeLanguageCode,
  speakHinglish,
  stopSpeaking,
} from '@/lib/i18n';
import {
  isWeeklyBackupRecommended,
  subscribeStorageWarnings,
  type StorageWarningEvent,
} from '@/lib/idb-vault';
import {
  computeDailyGallaPulse,
  computeNetCashflowSummary,
} from '@/lib/ucred-intelligence';
import type {
  AccountKind,
  ActiveOperator,
  ActivityLog,
  AppNotificationItem,
  AppearanceMode,
  BillDocType,
  BillLineItem,
  BillPaymentStatus,
  BillTemplateId,
  Business,
  CashbookMode,
  LanguageCode,
  LedgerAccount,
  LedgerTransaction,
  TxDirection,
} from '@/lib/types';
import type { MainTab } from '@/types';
import { useBackStack } from '@/hooks/useBackStack';
import { useLedgerBackup } from '@/hooks/useLedgerBackup';
import { useNativeViewport } from '@/hooks/useNativeViewport';
import { useOfflineSyncQueue } from '@/hooks/useOfflineSyncQueue';
import { usePersonaGate } from '@/hooks/usePersonaGate';
import { useSpatialMotion } from '@/hooks/useSpatialMotion';
import { useVaultSecurity } from '@/hooks/useVaultSecurity';
import {
  loadRecentSearches,
  pushRecentSearchTerm,
  sanitizeAvatarDataUrl,
  saveRecentSearches,
} from '@/lib/ux-helpers';
import {
  AmbientGlassBackdrop,
  IOS26_SPRING,
  UCRED_ISLAND_TOAST_EVENT,
  dispatchIslandToast,
  playGlassSaveMicroSound,
  registerModalDepth,
  useSheetBackgroundScale,
  type IslandNotificationPayload,
} from '@/src/components/LiquidGlassSystem';
import { haptics } from '@/utils/haptics';
import {
  getPersonaCapabilities,
  isPersonaComingSoon,
  loadPersonaPrefs,
  resolveWorkspaceDisplayName,
  savePersonaPrefs,
  type PersonaCategoryId,
  type PersonaPrefs,
} from '@/lib/persona';
import { AgricultureDealersView } from './agriculture/AgricultureDealersView';
import { AgricultureHomeView } from './agriculture/AgricultureHomeView';
import { AgricultureLabourView } from './agriculture/AgricultureLabourView';
import { BillsView, getNextSequenceNumber, type BillExternalDraft } from './BillsView';
import { CashKhataFeed } from './cockpit/CashKhataFeed';
import { CollectionView } from './CollectionView';
import { ErrorBoundary } from './ErrorBoundary';
import { GallaCashbookView } from './GallaCashbookView';
import { InterestView } from './interest/InterestView';
import { BottomSpatialDock, type DockDestination } from './layout/BottomSpatialDock';
import { DynamicIslandHeader, type DynamicIslandToast } from './layout/DynamicIslandHeader';
import { PartyStatementView } from './ledger/PartyStatementView';
import { CloudSyncModal } from './modals/CloudSyncModal';
import { SecondaryModals } from './modals/SecondaryModals';
import { FySelectorSheet } from './modals/FySelectorSheet';
import { LegalConsentGate } from './LegalConsentGate';
import { TermsAndPrivacyModal } from './TermsAndPrivacyModal';
import { ParchiScannerModal } from './ParchiScannerModal';
import { PersonaOnboardingSheet } from './PersonaOnboardingSheet';
import { OfflineIndicator } from './PwaControls';
import {
  AccountSummaryView,
  BusinessProfileView,
  HelpSupportView,
  MultiDeviceView,
  NotificationsDrawer,
  PinLockOverlay,
  SettingsView,
  type SecondaryRoute,
  type ThemeAccentId,
} from './SecondaryViews';
import { StaffAuditView } from './StaffAuditView';
import { StockView } from './StockView';
import { VoiceMunimSheet, type VoiceTabContext } from './voice/VoiceMunimSheet';

type NotifPrefsMap = Record<string, { read?: boolean; fav?: boolean }>;
const APPEARANCE_PREF_KEY = 'ucred_appearance_pref_v1';

function normalizeAppearancePref(val: unknown): AppearanceMode {
  if (val === 'light' || val === 'dark' || val === 'system') return val;
  return 'system';
}

async function runWithTimeout<T>(promise: Promise<T>, ms = 3500): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race<T | null>([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function readPreloginPrefs(): {
  language?: LanguageCode;
  appearance?: AppearanceMode;
  mobileNumber?: string;
} {
  if (typeof window === 'undefined') return {};
  try {
    const raw =
      localStorage.getItem('ucred_prelogin_prefs') ||
      localStorage.getItem('bolbahi_prelogin_prefs');
    if (!raw) return {};
    return JSON.parse(raw) as {
      language?: LanguageCode;
      appearance?: AppearanceMode;
      mobileNumber?: string;
    };
  } catch {
    return {};
  }
}

function BolBahiAppInner() {
  // Instant Guest Vault loaded synchronously (migrating into AES-256-GCM encrypted vault on mount)
  const [guestVault, setGuestVault] = useState<GuestVaultState>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (window.localStorage.getItem(GUEST_VAULT_STORAGE_KEY)) {
          return loadGuestVault(readPreloginPrefs());
        }
      } catch {
        // Ignore storage inspection error
      }
    }
    return createInitialGuestVault(readPreloginPrefs());
  });
  const guestVaultRef = useRef<GuestVaultState>(guestVault);
  const guestDekRef = useRef<CryptoKey | null>(null);
  const guestDekPromiseRef = useRef<Promise<CryptoKey | null> | null>(null);

  const ensureGuestDek = useCallback(async (): Promise<CryptoKey | null> => {
    if (guestDekRef.current) return guestDekRef.current;
    if (!guestDekPromiseRef.current) {
      guestDekPromiseRef.current = (async () => {
        try {
          const bytes = await getOrCreateDeviceDekBytes('guest');
          const key = await importDekKey(bytes);
          guestDekRef.current = key;
          return key;
        } catch {
          return null;
        }
      })();
    }
    return guestDekPromiseRef.current;
  }, []);

  const commitGuestVault = useCallback(
    (next: GuestVaultState): GuestVaultState => {
      guestVaultRef.current = next;
      setGuestVault(next);
      void ensureGuestDek().then((dek) => saveEncryptedGuestVault(dek, next));
      return next;
    },
    [ensureGuestDek]
  );

  const updateGuestVault = useCallback(
    (updater: (prev: GuestVaultState) => GuestVaultState): GuestVaultState => {
      const next = updater(guestVaultRef.current);
      return commitGuestVault(next);
    },
    [commitGuestVault]
  );

  // Firebase Auth for identity + encrypted Cloud Backup (all active records remain 100% on-device)
  const [user, setUser] = useState<User | null>(null);
  const cloudDekBytesRef = useRef<Uint8Array | null>(null);
  const [remoteBackupMeta, setRemoteBackupMeta] = useState<RemoteBackupFileMeta | null>(null);
  const [hasFirestoreBackup, setHasFirestoreBackup] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupDataVersion, setBackupDataVersion] = useState(0);
  const [hasDriveAccessToken, setHasDriveAccessToken] = useState(false);
  const [backupConfirmModal, setBackupConfirmModal] = useState<
    | null
    | {
        kind: 'signin-conflict';
        uid: string;
        accessToken: string | null;
        remoteMeta: RemoteBackupFileMeta | null;
        remoteSnapshot: UcredUnifiedBackupSnapshot;
        localSnapshot: UcredUnifiedBackupSnapshot;
      }
    | {
        kind: 'overwrite-remote';
        uid: string;
        accessToken: string | null;
        remoteMeta: RemoteBackupFileMeta | null;
      }
    | {
        kind: 'restore-replace';
        uid: string;
        accessToken: string | null;
        remoteMeta: RemoteBackupFileMeta | null;
        remoteSnapshot: UcredUnifiedBackupSnapshot;
      }
    | {
        kind: 'delete-remote';
        uid: string;
        accessToken: string | null;
        remoteMeta: RemoteBackupFileMeta | null;
      }
  >(null);
  const autoBackupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Optional Sign-In Bottom Sheet state (Google/Gmail Backup)
  const [syncSheetOpen, setSyncSheetOpen] = useState(false);
  const [syncEmailInput, setSyncEmailInput] = useState('');
  const [emailLinkSentTo, setEmailLinkSentTo] = useState('');
  const [emailConfirmPrompt, setEmailConfirmPrompt] = useState(false);
  const [emailConfirmInput, setEmailConfirmInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [syncSuccessMsg, setSyncSuccessMsg] = useState('');
  const authFlowBusyRef = useRef(false);
  const loginInProgress = useRef(false);

  // Active Counter Operator (Owner by default or switched Staff/Munim)
  const [activeOperator, setActiveOperator] = useState<ActiveOperator>({
    staffId: 'owner',
    name: 'Shop Owner',
    role: 'owner',
  });

  // Navigation & overlays
  const [mainTab, setMainTab] = useState<MainTab>('ledger');
  const [secondaryRoute, setSecondaryRoute] = useState<SecondaryRoute | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefsMap>({});
  const [bizSwitcherOpen, setBizSwitcherOpen] = useState(false);
  const [newBizName, setNewBizName] = useState('');
  const [creatingBiz, setCreatingBiz] = useState(false);
  const tabScrollOffsetsRef = useRef<Partial<Record<MainTab, number>>>({});

  // Multi-Select Persona Mode & First-Launch Onboarding (Zero Forced Login)
  const [personaPrefs, setPersonaPrefs] = useState<PersonaPrefs>(() => loadPersonaPrefs());
  const [personaOnboardingOpen, setPersonaOnboardingOpen] = useState<boolean>(
    () => !loadPersonaPrefs().onboarded
  );
  const [personaOnboardingStep, setPersonaOnboardingStep] = useState<1 | 2 | 3>(1);
  const [showAllModes, setShowAllModes] = useState(false);

  // Voice, Counter Mode, Receipt Scanner & Bill Drafts
  const [hideBalance, setHideBalance] = useState(false);
  const [appearancePref, setAppearancePref] = useState<AppearanceMode>(() => {
    if (typeof window === 'undefined') return 'system';
    try {
      const explicit = localStorage.getItem(APPEARANCE_PREF_KEY);
      if (explicit === 'system' || explicit === 'light' || explicit === 'dark') {
        return explicit;
      }
      const pre = readPreloginPrefs();
      if (pre.appearance === 'light' || pre.appearance === 'dark' || pre.appearance === 'system') {
        return pre.appearance;
      }
    } catch {
      // Ignore storage read errors
    }
    return 'system';
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [accentTheme, setAccentTheme] = useState<ThemeAccentId>(() => {
    if (typeof window === 'undefined') return 'sapphire';
    try {
      const saved = localStorage.getItem('ucred_accent_theme_v1');
      if (saved === 'rose' || saved === 'onyx' || saved === 'sapphire') return saved;
    } catch {
      // Ignore storage read errors
    }
    return 'sapphire';
  });
  const [sunlightMode, setSunlightMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(AGRI_SUNLIGHT_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleSunlightMode = useCallback(() => {
    setSunlightMode((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(AGRI_SUNLIGHT_STORAGE_KEY, next ? '1' : '0');
        } catch {
          // Ignore storage write errors
        }
      }
      return next;
    });
  }, []);
  const [recentlyUpdatedAccountId, setRecentlyUpdatedAccountId] = useState<string | null>(null);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceCounterMode, setVoiceCounterMode] = useState(false);
  const [voicePrefillName, setVoicePrefillName] = useState('');
  const [parchiScannerOpen, setParchiScannerOpen] = useState(false);
  const [billPrefill, setBillPrefill] = useState<{ name: string; phone: string } | null>(null);
  const [billDraft, setBillDraft] = useState<BillExternalDraft | null>(null);
  const [dailySummaryOpen, setDailySummaryOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<'terms' | 'privacy'>('terms');
  const mainScrollRef = useRef<HTMLElement | null>(null);

  const [actionToast, setActionToast] = useState<
    | {
        kind: 'added';
        tx: LedgerTransaction;
        account: LedgerAccount;
        newBalance: number;
        accountCreated: boolean;
      }
    | {
        kind: 'deleted';
        tx: LedgerTransaction;
        account: LedgerAccount;
      }
    | null
  >(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [islandAlert, setIslandAlert] = useState<
    (IslandNotificationPayload & { id: string }) | null
  >(null);
  const islandAlertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recentHighlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingLaunchRef = useRef<{ action?: string | null; tab?: string | null } | null>(null);
  const modalDepth = useSheetBackgroundScale();

  useEffect(() => {
    const handleIslandAlert = (event: Event) => {
      const detail = (event as CustomEvent<IslandNotificationPayload>).detail;
      if (!detail?.title) return;
      if (islandAlertTimerRef.current) clearTimeout(islandAlertTimerRef.current);
      const id = detail.id || `island-${Date.now()}`;
      setIslandAlert({ ...detail, id });
      islandAlertTimerRef.current = setTimeout(() => {
        setIslandAlert((curr) => (curr?.id === id ? null : curr));
      }, detail.durationMs ?? 2800);
    };
    window.addEventListener(UCRED_ISLAND_TOAST_EVENT, handleIslandAlert);
    return () => {
      window.removeEventListener(UCRED_ISLAND_TOAST_EVENT, handleIslandAlert);
      if (islandAlertTimerRef.current) clearTimeout(islandAlertTimerRef.current);
    };
  }, []);

  // Strict privacy invariant: ALL active records remain 100% on-device (even when signed in with Gmail)

  const language: LanguageCode = normalizeLanguageCode(guestVault.profile.language);
  const appearance: AppearanceMode = appearancePref;
  const resolvedAppearance: 'light' | 'dark' =
    appearancePref === 'system'
      ? systemPrefersDark
        ? 'dark'
        : 'light'
      : appearancePref;
  const mobileNumber: string = guestVault.profile.mobileNumber;
  const appLockPin: string = guestVault.profile.appLockPin;

  const activeBusinesses = useMemo(() => guestVault.businesses, [guestVault.businesses]);

  const currentBusiness: Business = useMemo(() => {
    const targetId = guestVault.profile.activeBusinessId;
    return activeBusinesses.find((b) => b.id === targetId) || activeBusinesses[0];
  }, [guestVault.profile.activeBusinessId, activeBusinesses]);

  const {
    pinUnlocked,
    setPinUnlocked,
    autoLockSeconds,
    changeAutoLockSeconds,
    privacyCurtainEnabled,
    privacyCurtainVisible,
    togglePrivacyCurtain,
    dismissPrivacyCurtain,
    webAuthnSupported,
    passkeyEnabled,
    togglePasskey,
    verifyPasskeyUnlock,
    getRecoveryKeyBase64,
    resetDeviceSecurityState,
  } = useVaultSecurity({
    appLockPin,
    activeLabel: currentBusiness?.name || 'Ucred',
    cloudDekBytesRef,
    isGuestMode: true,
  });

  const activeAccounts = useMemo(
    () => guestVault.accounts.filter((a) => a.businessId === currentBusiness.id),
    [guestVault.accounts, currentBusiness.id]
  );

  const activeTransactions = useMemo(
    () => guestVault.transactions.filter((t) => t.businessId === currentBusiness.id),
    [guestVault.transactions, currentBusiness.id]
  );

  const activeBills = useMemo(
    () => guestVault.bills.filter((b) => b.businessId === currentBusiness.id),
    [guestVault.bills, currentBusiness.id]
  );

  const activeStockItems = useMemo(
    () => guestVault.stockItems.filter((s) => s.businessId === currentBusiness.id),
    [guestVault.stockItems, currentBusiness.id]
  );

  const activeCashbookEntries = useMemo(
    () => guestVault.cashbookEntries.filter((c) => c.businessId === currentBusiness.id),
    [guestVault.cashbookEntries, currentBusiness.id]
  );

  const activeStaffMembers = useMemo(
    () => guestVault.staffMembers.filter((s) => s.businessId === currentBusiness.id),
    [guestVault.staffMembers, currentBusiness.id]
  );

  const activeActivityLogs = useMemo(
    () => guestVault.activityLogs.filter((l) => l.businessId === currentBusiness.id),
    [guestVault.activityLogs, currentBusiness.id]
  );

  // Strict Persona Feature Gating + Unified Mode-Scoped Records + 60fps Spatial Scroll Physics
  const {
    adaptation: personaAdaptation,
    capabilities,
    scopedAccounts,
    scopedTransactions,
  } = usePersonaGate(personaPrefs, activeAccounts, activeTransactions, showAllModes, language);

  const spatialMotion = useSpatialMotion(mainScrollRef);
  const offlineSync = useOfflineSyncQueue(currentBusiness.id);

  // Unified Single Source of Truth: reactive Interest & Agriculture slices + Financial Year session
  const [interestLoans, setInterestLoans] = useState(() => loadInterestLoans());
  const [agriState, setAgriState] = useState(() => loadAgriState());
  const [selectedFyId, setSelectedFyId] = useState<FinancialYearId>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.sessionStorage.getItem('ucred_selected_fy_v1');
        if (saved === 'all' || (saved && /^FY\d{4}-\d{2}$/.test(saved))) {
          return saved as FinancialYearId;
        }
      } catch {
        // Ignore sessionStorage errors
      }
    }
    return getFinancialYearId();
  });

  const effectiveMainTab: MainTab =
    mainTab === 'bills' && !capabilities.showGstBills
      ? 'ledger'
      : mainTab === 'stock' && !capabilities.showStock
        ? 'ledger'
        : mainTab === 'interest' && capabilities.focus !== 'personal'
          ? 'ledger'
          : mainTab === 'labour' && capabilities.focus !== 'mandi'
            ? 'ledger'
            : mainTab;

  const currentFyId = getFinancialYearId();
  const availableFys = useMemo(() => {
    const isoDates: Array<string | undefined | null> = [
      ...activeTransactions.map((t) =>
        t.billDate || (typeof t.createdAt === 'string' ? t.createdAt : undefined)
      ),
      ...interestLoans
        .filter((l) => l.businessId === currentBusiness.id || l.businessId === 'default')
        .map((l) => l.startDate),
      ...agriState.expenses.filter((e) => e.businessId === currentBusiness.id).map((e) => e.date),
      ...agriState.sales.filter((s) => s.businessId === currentBusiness.id).map((s) => s.date),
      ...agriState.workerEntries
        .filter((w) => w.businessId === currentBusiness.id)
        .map((w) => w.date),
    ];
    return listAvailableFinancialYears(isoDates);
  }, [activeTransactions, interestLoans, agriState, currentBusiness.id]);

  const activeFyId: FinancialYearId = availableFys.includes(selectedFyId)
    ? selectedFyId
    : currentFyId;
  const fyLabel = formatFinancialYearLabel(activeFyId, language === 'hi', currentFyId);
  const [fyModalOpen, setFyModalOpen] = useState(false);

  const handleSelectFy = useCallback(
    (nextFy: FinancialYearId) => {
      setSelectedFyId(nextFy);
      try {
        window.sessionStorage.setItem('ucred_selected_fy_v1', nextFy);
      } catch {
        // Ignore storage error
      }
      haptics.select();
      const nextLabel = formatFinancialYearLabel(nextFy, language === 'hi', currentFyId);
      dispatchIslandToast({
        kind: 'info',
        title: language === 'hi' ? `सत्र: ${nextLabel}` : `Session: ${nextLabel}`,
        subtitle:
          nextFy === 'all'
            ? language === 'hi'
              ? 'शुरू से अब तक का पूरा रिकॉर्ड'
              : 'Showing complete history · zero records hidden'
            : language === 'hi'
              ? 'पिछला शेष B/F साथ में · कोई एंट्री डिलीट नहीं'
              : 'Prior B/F carried forward · zero entries deleted',
      });
    },
    [currentFyId, language]
  );

  const handleCycleFy = useCallback(() => {
    if (availableFys.length <= 1) return;
    const idx = availableFys.indexOf(activeFyId);
    const nextFy = availableFys[(idx + 1) % availableFys.length];
    handleSelectFy(nextFy);
  }, [availableFys, activeFyId, handleSelectFy]);

  const fyLedger = useMemo(
    () => projectAccountsForFinancialYear(scopedAccounts, scopedTransactions, activeFyId),
    [scopedAccounts, scopedTransactions, activeFyId]
  );

  const scopedCashflow = useMemo(
    () => computeNetCashflowSummary(fyLedger.accounts),
    [fyLedger.accounts]
  );

  const bizInterestLoans = useMemo(
    () =>
      interestLoans.filter(
        (l) => l.businessId === currentBusiness.id || l.businessId === 'default'
      ),
    [interestLoans, currentBusiness.id]
  );

  const fyInterestLoans = useMemo(() => {
    const fyRange = getFinancialYearRange(activeFyId);
    return filterLoansByFinancialYear(
      bizInterestLoans,
      fyRange?.startIso ?? null,
      fyRange?.endIso ?? null
    );
  }, [bizInterestLoans, activeFyId]);

  const interestSummary = useMemo(
    () => computeInterestPortfolioSummary(fyInterestLoans),
    [fyInterestLoans]
  );

  const bizAgriSlice = useMemo(() => {
    const crops = agriState.crops.filter((c) => c.businessId === currentBusiness.id);
    const expenses = agriState.expenses.filter(
      (e) =>
        e.businessId === currentBusiness.id &&
        isIsoDateInFinancialYear(e.date, activeFyId)
    );
    const sales = agriState.sales.filter(
      (s) =>
        s.businessId === currentBusiness.id &&
        isIsoDateInFinancialYear(s.date, activeFyId)
    );
    const workers = agriState.workers.filter((w) => w.businessId === currentBusiness.id);
    const workerEntries = agriState.workerEntries.filter(
      (we) =>
        we.businessId === currentBusiness.id &&
        isIsoDateInFinancialYear(we.date, activeFyId)
    );
    const farmSummary = computeFarmSummary(
      crops,
      expenses,
      sales,
      getLocalDateKey(),
      workerEntries,
      'active'
    );
    let labourUnpaidWages = 0;
    let labourActiveAdvances = 0;
    for (const w of workers) {
      const ws = computeWorkerSummary(w.id, workerEntries);
      labourUnpaidWages += ws.unpaidWages;
      labourActiveAdvances += ws.activeAdvance;
    }
    return {
      crops,
      expenses,
      sales,
      workers,
      workerEntries,
      farmSummary,
      labourUnpaidWages: Math.round(labourUnpaidWages * 100) / 100,
      labourActiveAdvances: Math.round(labourActiveAdvances * 100) / 100,
    };
  }, [agriState, currentBusiness.id, activeFyId]);

  const unifiedPulse = useMemo(
    () =>
      computeUnifiedAppPulse({
        activeFocus: capabilities.focus,
        activeMainTab: effectiveMainTab,
        hi: language === 'hi',
        khataReceivable: scopedCashflow.totalReceivable,
        khataPayable: scopedCashflow.totalPayable,
        interestGivenDue: interestSummary.givenDue,
        interestTakenDue: interestSummary.takenDue,
        interestDailyNet: interestSummary.netDailyRate,
        interestActiveCount: interestSummary.activeCount,
        agriSpent: bizAgriSlice.farmSummary.totalSpent,
        agriSold: bizAgriSlice.farmSummary.totalSold,
        agriNetProfit: bizAgriSlice.farmSummary.netProfit,
        agriActiveCrops: bizAgriSlice.farmSummary.activeCropCount,
        labourUnpaidWages: bizAgriSlice.labourUnpaidWages,
        labourActiveAdvances: bizAgriSlice.labourActiveAdvances,
        labourWorkerCount: bizAgriSlice.workers.length,
        partiesCount: activeAccounts.length,
        transactionsCount: activeTransactions.length,
        loansCount: bizInterestLoans.length,
        cropsCount: bizAgriSlice.crops.filter((c) => !c.isSystemGeneral).length,
        workersCount: bizAgriSlice.workers.length,
        billsCount: activeBills.length,
        stockCount: activeStockItems.length,
      }),
    [
      capabilities.focus,
      effectiveMainTab,
      language,
      scopedCashflow.totalReceivable,
      scopedCashflow.totalPayable,
      interestSummary,
      bizAgriSlice,
      activeAccounts.length,
      activeTransactions.length,
      bizInterestLoans.length,
      activeBills.length,
      activeStockItems.length,
    ]
  );

  const activeVoiceContext: VoiceTabContext =
    effectiveMainTab === 'interest'
      ? 'interest'
      : effectiveMainTab === 'labour'
        ? 'labour'
        : effectiveMainTab === 'collection' && capabilities.focus === 'mandi'
          ? 'dealers'
          : effectiveMainTab === 'bills'
            ? 'bills'
            : effectiveMainTab === 'stock'
              ? 'stock'
              : capabilities.focus === 'mandi'
                ? 'agri'
                : 'ledger';

  // Record genuine user searches into local recents after typing settles
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!searchOpen || trimmed.length < 2) return;
    const t = window.setTimeout(() => {
      setRecentSearches((prev) => {
        const next = pushRecentSearchTerm(prev, trimmed);
        saveRecentSearches(next);
        return next;
      });
    }, 650);
    return () => window.clearTimeout(t);
  }, [searchOpen, searchQuery]);

  const navigateMainTab = useCallback(
    (targetTab: MainTab) => {
      const scroller = mainScrollRef.current;
      if (scroller) {
        tabScrollOffsetsRef.current[mainTab] = scroller.scrollTop;
      }
      if (mainTab === targetTab && !secondaryRoute && !selectedAccountId) {
        scroller?.scrollTo({ top: 0, behavior: 'smooth' });
        spatialMotion.forceShowChrome();
        return;
      }
      setSecondaryRoute(null);
      setSelectedAccountId(null);
      setMainTab(targetTab);
      spatialMotion.forceShowChrome();
      const targetOffset = tabScrollOffsetsRef.current[targetTab] ?? 0;
      requestAnimationFrame(() => {
        mainScrollRef.current?.scrollTo({ top: targetOffset, behavior: 'instant' });
      });
    },
    [mainTab, secondaryRoute, selectedAccountId, spatialMotion]
  );

  const [storageWarning, setStorageWarning] = useState<StorageWarningEvent | null>(null);
  const [backupTick, setBackupTick] = useState(0);

  useEffect(() => subscribeStorageWarnings((evt) => setStorageWarning(evt)), []);

  useEffect(() => {
    guestVaultRef.current = guestVault;
  }, [guestVault]);

  useEffect(() => {
    if (guestVault.profile.appLockPin) {
      Promise.resolve().then(() => setPinUnlocked(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (recentHighlightTimerRef.current) clearTimeout(recentHighlightTimerRef.current);
    };
  }, []);

  const autoBackupReadyUidRef = useRef<string | null>(null);

  // Hydrate encrypted on-device Guest Vault on mount
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const dek = await ensureGuestDek();
      const hydrated = await loadEncryptedGuestVault(dek, readPreloginPrefs());
      if (cancelled) return;
      guestVaultRef.current = hydrated;
      setGuestVault(hydrated);
      if (hydrated.profile.appLockPin) {
        setPinUnlocked(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ensureGuestDek, setPinUnlocked]);

  // Track changes in Agriculture & Interest local stores so SOT header, diagnostics & Gmail backup stay current
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onAgriChanged = () => {
      setAgriState(loadAgriState());
      setBackupDataVersion((v) => v + 1);
    };
    const onInterestChanged = () => {
      setInterestLoans(loadInterestLoans());
      setBackupDataVersion((v) => v + 1);
    };
    window.addEventListener(AGRI_CHANGED_EVENT, onAgriChanged);
    window.addEventListener(INTEREST_LOANS_EVENT, onInterestChanged);
    return () => {
      window.removeEventListener(AGRI_CHANGED_EVENT, onAgriChanged);
      window.removeEventListener(INTEREST_LOANS_EVENT, onInterestChanged);
    };
  }, []);

  const collectUnifiedBackup = useCallback(
    (uidOverride?: string): UcredUnifiedBackupSnapshot =>
      buildUnifiedDeviceBackup({
        uid: uidOverride ?? user?.uid ?? '',
        guestVault: guestVaultRef.current,
        interestLoans: loadInterestLoans(),
        agriState: loadAgriState(),
        personaPrefs,
      }),
    [user?.uid, personaPrefs]
  );

  const applyUnifiedSnapshot = useCallback(
    (snap: UcredUnifiedBackupSnapshot) => {
      commitGuestVault(snap.guestVault);
      saveInterestLoans(snap.interestLoans);
      saveAgriState(snap.agriState);
      const savedPersona = savePersonaPrefs({
        ...snap.personaPrefs,
        onboarded: true,
      });
      setPersonaPrefs(savedPersona);
      recordLastBackupAt();
      setBackupTick((t) => t + 1);
      setBackupDataVersion((v) => v + 1);
    },
    [commitGuestVault]
  );

  const resolveBackupAccessToken = useCallback(
    async (uid: string, tokenHint?: string | null): Promise<string | null> => {
      const explicit = tokenHint?.trim() || getMemoryGoogleAccessToken(uid);
      if (explicit) {
        setMemoryGoogleAccessToken(explicit, uid);
        setHasDriveAccessToken(true);
        return explicit;
      }
      if (Capacitor.isNativePlatform()) {
        const recovered = await refreshNativeGoogleAccessToken();
        if (recovered) {
          setMemoryGoogleAccessToken(recovered, uid);
          setHasDriveAccessToken(true);
          return recovered;
        }
      }
      return null;
    },
    []
  );

  const runRemoteUpload = useCallback(
    async (
      uid: string,
      accessToken: string | null | undefined,
      existingFileId?: string | null,
      snapshotOverride?: UcredUnifiedBackupSnapshot
    ): Promise<RemoteBackupFileMeta | null> => {
      const snap = snapshotOverride || collectUnifiedBackup(uid);
      const envelopeJson = await encryptUnifiedBackupPayload(snap, uid);
      const recordCount = countBackupRecords(snap).total;
      const backupUpdatedAt = snap.exportedAt || new Date().toISOString();
      const cleanToken = accessToken?.trim() || getMemoryGoogleAccessToken(uid);

      let meta: RemoteBackupFileMeta | null = null;
      let driveSaved = false;
      let firestoreSaved = false;
      let driveError: unknown = null;
      let firestoreError: unknown = null;

      const driveTask = cleanToken
        ? (async () => {
            try {
              let targetFileId = existingFileId ?? remoteBackupMeta?.id ?? null;
              if (!targetFileId) {
                const existingDrive = await findAppDataBackupFile(cleanToken);
                targetFileId = existingDrive?.id || null;
              }
              meta = await uploadEncryptedAppDataBackup({
                accessToken: cleanToken,
                existingFileId: targetFileId,
                envelopeJson,
              });
              setRemoteBackupMeta(meta);
              driveSaved = true;
            } catch (err) {
              driveError = err;
              if (err instanceof DriveAuthError && err.reason === 'unauthorized') {
                clearMemoryGoogleAccessToken();
                setHasDriveAccessToken(false);
              }
            }
          })()
        : Promise.resolve();

      const firestoreTask = saveEncryptedUnifiedBackupToFirestore(
        uid,
        envelopeJson,
        recordCount,
        backupUpdatedAt
      )
        .then(() => {
          setHasFirestoreBackup(true);
          firestoreSaved = true;
        })
        .catch((err) => {
          firestoreError = err;
        });

      await Promise.all([driveTask, firestoreTask]);

      if (!driveSaved && !firestoreSaved) {
        throw driveError || firestoreError || new Error('Could not save cloud backup.');
      }

      recordLastBackupAt();
      setBackupTick((t) => t + 1);
      return meta;
    },
    [collectUnifiedBackup, remoteBackupMeta]
  );

  const fetchBestRemoteBackup = useCallback(
    async (uid: string, accessToken: string | null | undefined) => {
      const cleanToken = accessToken?.trim() || getMemoryGoogleAccessToken(uid);

      const drivePromise: Promise<{
        driveMeta: RemoteBackupFileMeta | null;
        driveSnap: UcredUnifiedBackupSnapshot | null;
        driveError: unknown;
        driveChecked: boolean;
      }> = cleanToken
        ? (async () => {
            try {
              const driveMeta = await findAppDataBackupFile(cleanToken);
              setRemoteBackupMeta(driveMeta);
              let driveSnap: UcredUnifiedBackupSnapshot | null = null;
              if (driveMeta) {
                const enc = await downloadEncryptedAppDataBackup(cleanToken, driveMeta.id);
                driveSnap = await decryptUnifiedBackupPayload(enc, uid);
              }
              return { driveMeta, driveSnap, driveError: null, driveChecked: true };
            } catch (err) {
              if (err instanceof DriveAuthError && err.reason === 'unauthorized') {
                clearMemoryGoogleAccessToken();
                setHasDriveAccessToken(false);
              }
              return { driveMeta: null, driveSnap: null, driveError: err, driveChecked: false };
            }
          })()
        : Promise.resolve({
            driveMeta: null,
            driveSnap: null,
            driveError: null,
            driveChecked: false,
          });

      const firestorePromise: Promise<{
        firestoreHasBackup: boolean;
        firestoreSnap: UcredUnifiedBackupSnapshot | null;
        firestoreError: unknown;
        firestoreChecked: boolean;
      }> = (async () => {
        try {
          const fsRec = await loadEncryptedUnifiedBackupFromFirestore(uid);
          const firestoreHasBackup = Boolean(fsRec);
          setHasFirestoreBackup(firestoreHasBackup);
          const firestoreSnap = fsRec
            ? await decryptUnifiedBackupPayload(fsRec.envelopeJson, uid)
            : null;
          return {
            firestoreHasBackup,
            firestoreSnap,
            firestoreError: null,
            firestoreChecked: true,
          };
        } catch (err) {
          return {
            firestoreHasBackup: false,
            firestoreSnap: null,
            firestoreError: err,
            firestoreChecked: false,
          };
        }
      })();

      const [driveRes, firestoreRes] = await Promise.all([drivePromise, firestorePromise]);

      let chosenSnap: UcredUnifiedBackupSnapshot | null = null;
      if (driveRes.driveSnap && firestoreRes.firestoreSnap) {
        const dTime = Date.parse(driveRes.driveSnap.exportedAt || '') || 0;
        const fTime = Date.parse(firestoreRes.firestoreSnap.exportedAt || '') || 0;
        chosenSnap = fTime > dTime ? firestoreRes.firestoreSnap : driveRes.driveSnap;
      } else {
        chosenSnap = driveRes.driveSnap || firestoreRes.firestoreSnap;
      }

      return {
        chosenSnap,
        driveMeta: driveRes.driveMeta,
        driveSnap: driveRes.driveSnap,
        driveChecked: driveRes.driveChecked,
        driveError: driveRes.driveError,
        firestoreHasBackup: firestoreRes.firestoreHasBackup,
        firestoreSnap: firestoreRes.firestoreSnap,
        firestoreChecked: firestoreRes.firestoreChecked,
        firestoreError: firestoreRes.firestoreError,
      };
    },
    []
  );

  const formatCloudBackupFailureMessage = useCallback(
    (driveError: unknown, hasToken: boolean, driveScopeError?: string | null): string => {
      if (driveError instanceof DriveAuthError) {
        if (driveError.reason === 'api_disabled') {
          return language === 'hi'
            ? 'Gmail से लॉगिन हो गया, लेकिन Google Cloud प्रोजेक्ट में Google Drive API चालू नहीं होने से बैकअप सेव नहीं हो सका।'
            : 'Signed in to Gmail, but Google Drive API is not enabled in your Google Cloud project so backup could not be saved.';
        }
        if (driveError.reason === 'missing_scope') {
          return language === 'hi'
            ? 'Google Drive बैकअप अनुमति नहीं मिली। कृपया दोबारा जुड़ें और Drive बैकअप Allow करें।'
            : 'Google Drive backup permission was not granted. Please reconnect and allow Google Drive access.';
        }
        return driveError.message;
      }
      if (!hasToken) {
        if (driveScopeError) {
          return language === 'hi'
            ? `Gmail लॉगिन हो गया, पर Google Drive बैकअप एक्सेस नहीं मिला (${driveScopeError})।`
            : `Signed in to Google, but Google Drive backup access could not be granted (${driveScopeError}).`;
        }
        return language === 'hi'
          ? 'Gmail लॉगिन हो गया, पर क्लाउड बैकअप एक्सेस नहीं मिला। कृपया दोबारा Google से जुड़ें और बैकअप अनुमति दें।'
          : 'Signed in to Google, but cloud backup access was not granted. Please reconnect and allow backup permission.';
      }
      return driveError instanceof Error
        ? driveError.message
        : language === 'hi'
          ? 'क्लाउड बैकअप से जुड़ने में समस्या आई।'
          : 'Could not connect to cloud backup.';
    },
    [language]
  );

  const handlePostSignInBackup = useCallback(
    async (
      fbUser: User,
      accessToken?: string | null,
      driveScopeError?: string | null
    ): Promise<{ connected: boolean; restored: boolean; message?: string }> => {
      const token = await resolveBackupAccessToken(fbUser.uid, accessToken);
      setBackupBusy(true);
      try {
        const remote = await fetchBestRemoteBackup(fbUser.uid, token);
        const localSnap = collectUnifiedBackup(fbUser.uid);
        const localHasData = hasLocalBackupRecords(localSnap);

        if (remote.chosenSnap) {
          if (localHasData) {
            setBackupConfirmModal({
              kind: 'signin-conflict',
              uid: fbUser.uid,
              accessToken: token,
              remoteMeta: remote.driveMeta,
              remoteSnapshot: remote.chosenSnap,
              localSnapshot: localSnap,
            });
            return {
              connected: true,
              restored: false,
              message:
                language === 'hi' ? 'पुराना बैकअप मिला! कृपया चुनें।' : 'Saved backup found!',
            };
          }
          applyUnifiedSnapshot(remote.chosenSnap);
          autoBackupReadyUidRef.current = fbUser.uid;
          // Mirror restored snapshot if one of the two cloud stores was missing it
          if ((token && !remote.driveSnap) || !remote.firestoreHasBackup) {
            void runRemoteUpload(
              fbUser.uid,
              token,
              remote.driveMeta?.id || null,
              remote.chosenSnap
            ).catch(() => {});
          }
          return {
            connected: true,
            restored: true,
            message:
              language === 'hi'
                ? 'आपका पुराना डेटा वापस आ गया!'
                : 'Your saved backup has been restored!',
          };
        }

        const anyCloudReachable = remote.driveChecked || remote.firestoreChecked;
        if (!anyCloudReachable) {
          autoBackupReadyUidRef.current = null;
          const msg = formatCloudBackupFailureMessage(
            remote.driveError || remote.firestoreError,
            Boolean(token),
            driveScopeError
          );
          setAuthError(msg);
          return { connected: false, restored: false, message: msg };
        }

        if (localHasData) {
          await runRemoteUpload(fbUser.uid, token, null, localSnap);
        }
        autoBackupReadyUidRef.current = fbUser.uid;
        return {
          connected: true,
          restored: false,
          message: language === 'hi' ? 'Gmail बैकअप जुड़ गया!' : 'Gmail Backup connected!',
        };
      } catch (err) {
        autoBackupReadyUidRef.current = null;
        if (err instanceof DriveAuthError && err.reason === 'unauthorized') {
          clearMemoryGoogleAccessToken();
          setHasDriveAccessToken(false);
        }
        const msg =
          err instanceof Error
            ? err.message
            : language === 'hi'
              ? 'बैकअप जांचने में समस्या आई।'
              : 'Could not verify cloud backup.';
        setAuthError(msg);
        return { connected: false, restored: false, message: msg };
      } finally {
        setBackupBusy(false);
      }
    },
    [
      applyUnifiedSnapshot,
      collectUnifiedBackup,
      fetchBestRemoteBackup,
      formatCloudBackupFailureMessage,
      language,
      resolveBackupAccessToken,
      runRemoteUpload,
    ]
  );

  const flushPendingCloudBackup = useCallback(
    async (uidOverride?: string) => {
      const targetUid = uidOverride || user?.uid;
      if (!targetUid || backupConfirmModal) return;
      if (autoBackupTimerRef.current) {
        clearTimeout(autoBackupTimerRef.current);
        autoBackupTimerRef.current = null;
      }
      const snap = collectUnifiedBackup(targetUid);
      if (!hasLocalBackupRecords(snap)) return;
      const token = await resolveBackupAccessToken(targetUid, null);
      await runWithTimeout(
        runRemoteUpload(targetUid, token, remoteBackupMeta?.id, snap).catch(() => {}),
        5000
      );
    },
    [
      user?.uid,
      backupConfirmModal,
      collectUnifiedBackup,
      resolveBackupAccessToken,
      remoteBackupMeta?.id,
      runRemoteUpload,
    ]
  );

  // Silent debounced auto-backup when user is signed in with active cloud backup access
  useEffect(() => {
    if (!user || backupConfirmModal) return;
    if (
      !hasDriveAccessToken &&
      !hasFirestoreBackup &&
      autoBackupReadyUidRef.current !== user.uid
    ) {
      return;
    }
    const snap = collectUnifiedBackup(user.uid);
    if (!hasLocalBackupRecords(snap)) return;

    if (autoBackupTimerRef.current) clearTimeout(autoBackupTimerRef.current);
    autoBackupTimerRef.current = setTimeout(() => {
      autoBackupTimerRef.current = null;
      void (async () => {
        const liveToken = await resolveBackupAccessToken(user.uid, null);
        await runRemoteUpload(user.uid, liveToken, remoteBackupMeta?.id).catch(() => {});
      })();
    }, 800);

    return () => {
      if (autoBackupTimerRef.current) {
        clearTimeout(autoBackupTimerRef.current);
        autoBackupTimerRef.current = null;
      }
    };
  }, [
    guestVault,
    personaPrefs,
    backupDataVersion,
    user,
    hasDriveAccessToken,
    hasFirestoreBackup,
    backupConfirmModal,
    remoteBackupMeta?.id,
    collectUnifiedBackup,
    resolveBackupAccessToken,
    runRemoteUpload,
  ]);

  // Flush pending auto-backup immediately if the user backgrounds or leaves the app
  useEffect(() => {
    if (!user) return;
    const handleBackground = () => {
      if (autoBackupTimerRef.current) {
        void flushPendingCloudBackup(user.uid);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleBackground();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleBackground);
    const appStateListener = Capacitor.isNativePlatform()
      ? CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (!isActive) handleBackground();
        })
      : null;

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleBackground);
      if (appStateListener) {
        void appStateListener.then((l) => l.remove());
      }
    };
  }, [user, flushPendingCloudBackup]);

  // Register Service Worker, hydrate notification prefs, and capture PWA & OAuth bridge callbacks
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => reg.update().catch(() => {}))
          .catch(() => {});
      }
      const params = new URLSearchParams(window.location.search);
      const actionParam = params.get('action');
      const tabParam = params.get('tab');
      const autostartParam = params.get('autostart');
      if (actionParam || tabParam) {
        pendingLaunchRef.current = { action: actionParam, tab: tabParam };
      }
      if (autostartParam === '1') {
        Promise.resolve().then(() => {
          const saved = savePersonaPrefs({ ...loadPersonaPrefs(), onboarded: true });
          setPersonaPrefs(saved);
          setPersonaOnboardingOpen(false);
        });
      }

      Promise.resolve().then(() => {
        try {
          const rawNotifs =
            localStorage.getItem('ucred_notif_prefs') ||
            localStorage.getItem('bolbahi_notif_prefs');
          if (rawNotifs) {
            setNotifPrefs(JSON.parse(rawNotifs) as NotifPrefsMap);
          }
        } catch {
          // Ignore storage read errors
        }
      });

      // Handle Passwordless Email Verification Link return
      if (isSignInWithEmailLink(auth, window.location.href)) {
        const pendingEmail = (() => {
          try {
            return localStorage.getItem('ucred_email_link_pending') || '';
          } catch {
            return '';
          }
        })();
        if (pendingEmail) {
          authFlowBusyRef.current = true;
          signInWithEmailLink(auth, pendingEmail, window.location.href)
            .then(async (cred) => {
              try {
                localStorage.removeItem('ucred_email_link_pending');
              } catch {
                // Ignore storage cleanup error
              }
              window.history.replaceState(null, '', '/');
              const outcome = await handlePostSignInBackup(cred.user, null);
              if (outcome.connected) {
                setSyncSuccessMsg(
                  outcome.message ||
                    (language === 'hi' ? 'खाता जुड़ गया!' : 'Account connected!')
                );
                setPersonaOnboardingStep((prev) => (prev === 2 ? 3 : prev));
                setTimeout(() => {
                  setSyncSheetOpen(false);
                  setSyncSuccessMsg('');
                }, 1100);
              }
            })
            .catch((err) => {
              setAuthError(
                err instanceof Error ? err.message : 'Verification link expired or invalid.'
              );
            })
            .finally(() => {
              authFlowBusyRef.current = false;
            });
        } else {
          Promise.resolve().then(() => setEmailConfirmPrompt(true));
        }
      }

      // Handle Capacitor Email Link Deep Link Event
      const handleEmailLinkUrlEvent = async (e: Event) => {
        const customEvent = e as CustomEvent<{ url: string }>;
        const url = customEvent.detail?.url;
        if (url && isSignInWithEmailLink(auth, url)) {
          const pendingEmail = (() => {
            try {
              return localStorage.getItem('ucred_email_link_pending') || '';
            } catch {
              return '';
            }
          })();
          if (pendingEmail) {
            authFlowBusyRef.current = true;
            try {
              const cred = await signInWithEmailLink(auth, pendingEmail, url);
              try {
                localStorage.removeItem('ucred_email_link_pending');
              } catch {}
              const outcome = await handlePostSignInBackup(cred.user, null);
              if (outcome.connected) {
                setPersonaOnboardingStep((prev) => (prev === 2 ? 3 : prev));
              }
            } catch (err) {
              setAuthError(
                err instanceof Error ? err.message : 'Verification link expired or invalid.'
              );
            } finally {
              authFlowBusyRef.current = false;
            }
          }
        }
      };
      window.addEventListener('ucred:email-link-url', handleEmailLinkUrlEvent as EventListener);

      // Handle Native Capacitor Google OAuth Deep Link Callback (com.ucred.app://oauth-callback#...)
      type NativeCallbackDetail = {
        idToken?: string;
        accessToken?: string;
        state?: string;
        error?: string;
        url?: string;
      };
      const processNativeOAuthDetail = async (rawDetail?: NativeCallbackDetail | null) => {
        if (!rawDetail) return;
        const parsedFromUrl = rawDetail.url ? parseNativeOAuthCallbackUrl(rawDetail.url) : {};
        const detail = {
          idToken: rawDetail.idToken || parsedFromUrl.idToken,
          accessToken: rawDetail.accessToken || parsedFromUrl.accessToken,
          state: rawDetail.state || parsedFromUrl.state,
          error: rawDetail.error || parsedFromUrl.error,
        };
        if (detail.error) {
          setAuthError(detail.error);
          setAuthBusy(false);
          authFlowBusyRef.current = false;
          return;
        }
        if (!verifyNativeOAuthState(detail.state)) {
          setAuthError(
            language === 'hi'
              ? 'सुरक्षा जांच पूरी नहीं हुई। दोबारा कोशिश करें।'
              : 'Security verification did not match. Please try signing in again.'
          );
          setAuthBusy(false);
          authFlowBusyRef.current = false;
          return;
        }
        if (!detail.idToken && !detail.accessToken) {
          setAuthError('Google sign-in returned no credentials.');
          setAuthBusy(false);
          authFlowBusyRef.current = false;
          return;
        }
        authFlowBusyRef.current = true;
        setAuthBusy(true);
        setAuthError('');
        try {
          const cred = await signInWithCredential(
            auth,
            GoogleAuthProvider.credential(detail.idToken || null, detail.accessToken || null)
          );
          const outcome = await handlePostSignInBackup(cred.user, detail.accessToken || null);
          if (!outcome.connected) {
            return;
          }
          setSyncSuccessMsg(
            outcome.message ||
              (language === 'hi' ? 'Gmail बैकअप जुड़ गया!' : 'Gmail Backup connected!')
          );
          setTimeout(() => {
            setSyncSheetOpen(false);
            setSyncSuccessMsg('');
            setPersonaOnboardingStep((prev) => (prev === 2 ? 3 : prev));
          }, 1100);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
        } finally {
          authFlowBusyRef.current = false;
          setAuthBusy(false);
        }
      };

      const handleNativeOAuthCallback = (e: Event) => {
        const detail = (e as CustomEvent<NativeCallbackDetail>).detail;
        void processNativeOAuthDetail(detail);
      };
      window.addEventListener(
        'ucred:native-oauth-callback',
        handleNativeOAuthCallback as EventListener
      );

      // Consume any cold-start deep link cached before BolBahiApp mounted
      const winRecord = window as unknown as Record<string, unknown>;
      if (winRecord.__ucredPendingNativeOAuth) {
        const pendingDetail = winRecord.__ucredPendingNativeOAuth as NativeCallbackDetail;
        delete winRecord.__ucredPendingNativeOAuth;
        void processNativeOAuthDetail(pendingDetail);
      }
      if (typeof winRecord.__ucredPendingEmailLinkUrl === 'string') {
        const pendingEmailUrl = winRecord.__ucredPendingEmailLinkUrl;
        delete winRecord.__ucredPendingEmailLinkUrl;
        void handleEmailLinkUrlEvent(
          new CustomEvent('ucred:email-link-url', { detail: { url: pendingEmailUrl } })
        );
      }

      const browserFinishedListener = Capacitor.isNativePlatform()
        ? Browser.addListener('browserFinished', () => {
            if (authFlowBusyRef.current) {
              authFlowBusyRef.current = false;
              setAuthBusy(false);
            }
          })
        : null;

      // Handle Web Google Redirect Result
      getRedirectResult(auth)
        .then(async (result) => {
          if (result?.user) {
            const oauthCred = GoogleAuthProvider.credentialFromResult(result);
            const accessToken = oauthCred?.accessToken || null;
            const outcome = await handlePostSignInBackup(result.user, accessToken);
            if (!outcome.connected) {
              return;
            }
            setSyncSuccessMsg(
              outcome.message ||
                (language === 'hi' ? 'Gmail बैकअप जुड़ गया!' : 'Gmail Backup connected!')
            );
            setTimeout(() => {
              setSyncSheetOpen(false);
              setSyncSuccessMsg('');
              setPersonaOnboardingStep((prev) => (prev === 2 ? 3 : prev));
            }, 1100);
          }
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err || '');
          if (msg && !msg.includes('no-auth-event')) {
            setAuthError(
              language === 'hi'
                ? 'Google साइन-इन पूरा नहीं हो सका। कृपया दोबारा कोशिश करें।'
                : 'Google Sign-In could not complete. Please try again.'
            );
          }
          authFlowBusyRef.current = false;
          setAuthBusy(false);
        });

      return () => {
        window.removeEventListener('ucred:email-link-url', handleEmailLinkUrlEvent as EventListener);
        window.removeEventListener(
          'ucred:native-oauth-callback',
          handleNativeOAuthCallback as EventListener
        );
        if (browserFinishedListener) {
          void browserFinishedListener.then((l) => l.remove());
        }
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen for OS prefers-color-scheme changes for Auto Appearance mode
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Apply resolved Light / Dark mode + Accent Theme + browser theme-color on documentElement before paint
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (accentTheme === 'rose' || accentTheme === 'onyx') {
      root.setAttribute('data-accent', accentTheme);
    } else {
      root.removeAttribute('data-accent');
    }
    const isSunlight = sunlightMode && capabilities.focus === 'mandi';
    const isDark = !isSunlight && resolvedAppearance === 'dark';
    root.classList.toggle('dark', isDark);
    root.classList.toggle('sunlight', isSunlight);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#000000' : '#FFFFFF');
    }
  }, [resolvedAppearance, accentTheme, sunlightMode, capabilities.focus]);

  // Background Firebase Auth listener (recovers Google Drive / Firestore backup state on relaunch)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        clearMemoryGoogleAccessToken();
        setHasDriveAccessToken(false);
        setHasFirestoreBackup(false);
        setRemoteBackupMeta(null);
        autoBackupReadyUidRef.current = null;
        return;
      }
      if (authFlowBusyRef.current) return;
      void (async () => {
        const token = await resolveBackupAccessToken(fbUser.uid, null);
        let cloudReachable = false;
        if (token) {
          try {
            const meta = await findAppDataBackupFile(token);
            setRemoteBackupMeta(meta);
            cloudReachable = true;
          } catch (err) {
            if (err instanceof DriveAuthError && err.reason === 'unauthorized') {
              clearMemoryGoogleAccessToken();
              setHasDriveAccessToken(false);
            }
          }
        }
        try {
          const fsRec = await loadEncryptedUnifiedBackupFromFirestore(fbUser.uid);
          setHasFirestoreBackup(Boolean(fsRec));
          cloudReachable = true;
        } catch {
          // Firestore may not be enabled on native project
        }
        if (cloudReachable && !autoBackupReadyUidRef.current) {
          autoBackupReadyUidRef.current = fbUser.uid;
        }
      })();
    });
    return () => unsub();
  }, [resolveBackupAccessToken]);

  // Deterministic Intelligence Computations
  const gallaPulse = useMemo(
    () =>
      computeDailyGallaPulse({
        todayStr: getLocalDateKey(),
        cashbookEntries: activeCashbookEntries,
        transactions: activeTransactions,
        bills: activeBills,
        stockItems: activeStockItems,
      }),
    [activeCashbookEntries, activeTransactions, activeBills, activeStockItems]
  );

  const persistPrelogin = (next: {
    language?: LanguageCode;
    appearance?: AppearanceMode;
    mobileNumber?: string;
  }) => {
    try {
      const merged = {
        language,
        appearance,
        mobileNumber,
        ...next,
      };
      localStorage.setItem('ucred_prelogin_prefs', JSON.stringify(merged));
    } catch {
      // Ignore storage failures
    }
  };

  const logActivity = useCallback(
    (
      actionType: ActivityLog['actionType'],
      summary: string,
      targetName?: string,
      amount?: number
    ) => {
      updateGuestVault((prev) =>
        applyRecordActivityLog(prev, {
          businessId: currentBusiness.id,
          actorName: activeOperator.name,
          actorRole: activeOperator.role,
          actionType,
          summary,
          targetName,
          amount,
        })
      );
    },
    [currentBusiness.id, activeOperator.name, activeOperator.role, updateGuestVault]
  );

  const handleSaveProfilePhoto = useCallback(
    async (dataUrl: string) => {
      const clean = dataUrl ? sanitizeAvatarDataUrl(dataUrl) || '' : '';
      updateGuestVault((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          profilePhoto: clean || undefined,
        },
      }));
      logActivity(
        'account',
        clean ? 'Updated profile picture' : 'Removed profile picture',
        currentBusiness.name
      );
    },
    [currentBusiness.name, logActivity, updateGuestVault]
  );

  const {
    handleExportCsv: rawExportCsv,
    handleExportJson: rawExportJson,
    handleRestoreJson,
  } = useLedgerBackup({
    currentBusiness,
    guestVault,
    personaPrefs,
    activeAccounts,
    activeTransactions,
    activeBills,
    activeStockItems,
    activeCashbookEntries,
    activeStaffMembers,
    isGuestMode: true,
    user: null,
    cloudDek: null,
    updateGuestVault,
    onApplyUnifiedSnapshot: applyUnifiedSnapshot,
    onNotifyBackupMutation: () => setBackupTick((t) => t + 1),
    logActivity,
  });

  const handleExportCsv = useCallback(async () => {
    await rawExportCsv();
    setBackupTick((t) => t + 1);
  }, [rawExportCsv]);

  const handleExportJson = useCallback(async () => {
    await rawExportJson();
    setBackupTick((t) => t + 1);
  }, [rawExportJson]);

  const handleExportCompletePdf = useCallback(async () => {
    const todayIso = getLocalDateKey();
    const base64 = buildCompleteBahiPdfBase64({
      business: currentBusiness,
      accounts: fyLedger.accounts,
      loans: fyInterestLoans,
      crops: bizAgriSlice.crops,
      expenses: bizAgriSlice.expenses,
      sales: bizAgriSlice.sales,
      workers: bizAgriSlice.workers,
      workerEntries: bizAgriSlice.workerEntries,
      fyLabel,
      generatedDate: todayIso,
    });
    const safeBiz = (currentBusiness.name || 'Ucred').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const res = await saveAndShareDocument({
      fileName: `${safeBiz}_Complete_Bahi_${activeFyId}_${todayIso}.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: `${currentBusiness.name} · ${fyLabel}`,
      text: `Complete Bahi PDF Report (${fyLabel})`,
    });
    if (!res.success) {
      throw new Error(res.error || 'Could not export PDF statement.');
    }
    recordLastBackupAt();
    setBackupTick((t) => t + 1);
  }, [currentBusiness, fyLedger.accounts, fyInterestLoans, bizAgriSlice, fyLabel, activeFyId]);

  const handleExportInterestPdf = useCallback(async () => {
    const todayIso = getLocalDateKey();
    const safeBiz = (currentBusiness.name || 'Ucred').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const base64 = buildInterestStatementPdfBase64({
      businessName: resolveWorkspaceDisplayName(currentBusiness.name, 'personal', language),
      upiId: currentBusiness.upiId || '',
      loans: fyInterestLoans,
      fyLabel,
      refDateIso: todayIso,
    });
    const isHindi = language === 'hi';
    const res = await saveAndShareDocument({
      fileName: `${safeBiz}_Interest_Book_${activeFyId}_${todayIso}.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: isHindi ? `ब्याज खाता · ${fyLabel}` : `Interest Book · ${fyLabel}`,
      text: isHindi ? `ब्याज खाता A4 विवरण (${fyLabel})` : `Interest Book A4 Statement (${fyLabel})`,
    });
    if (!res.success) {
      throw new Error(res.error || (isHindi ? 'ब्याज PDF निर्यात नहीं हो सका।' : 'Could not export Interest PDF.'));
    }
  }, [currentBusiness.name, currentBusiness.upiId, language, fyInterestLoans, fyLabel, activeFyId]);

  const backupStatus = useMemo(() => {
    void backupTick;
    return isWeeklyBackupRecommended(activeTransactions.length);
  }, [activeTransactions.length, backupTick]);

  const triggerAccountHighlight = useCallback((accountId: string) => {
    if (recentHighlightTimerRef.current) clearTimeout(recentHighlightTimerRef.current);
    setRecentlyUpdatedAccountId(accountId);
    recentHighlightTimerRef.current = setTimeout(() => {
      setRecentlyUpdatedAccountId(null);
    }, 1800);
  }, []);

  const handleMergeAccount = useCallback(
    async (sourceAccountId: string, targetAccountId: string) => {
      if (sourceAccountId === targetAccountId) return;
      const source = activeAccounts.find((a) => a.id === sourceAccountId);
      const target = activeAccounts.find((a) => a.id === targetAccountId);
      if (!source || !target) return;
      updateGuestVault((prev) =>
        applyMergeAccounts(prev, { sourceAccountId, targetAccountId }).vault
      );
      logActivity('account', `Merged ${source.name} into ${target.name}`, target.name);
      triggerAccountHighlight(target.id);
      setSelectedAccountId(target.id);
    },
    [activeAccounts, logActivity, triggerAccountHighlight, updateGuestVault]
  );

  const handleSelectLanguage = async (lang: LanguageCode) => {
    const cleanLang = normalizeLanguageCode(lang);
    persistPrelogin({ language: cleanLang });
    updateGuestVault((prev) => ({
      ...prev,
      profile: { ...prev.profile, language: cleanLang },
    }));
  };

  const handleSetAppearance = async (nextMode: AppearanceMode) => {
    const cleanMode = normalizeAppearancePref(nextMode);
    setAppearancePref(cleanMode);
    try {
      localStorage.setItem(APPEARANCE_PREF_KEY, cleanMode);
    } catch {
      // Ignore storage write errors
    }
    persistPrelogin({ appearance: cleanMode });
    updateGuestVault((prev) => ({
      ...prev,
      profile: { ...prev.profile, appearance: cleanMode },
    }));
  };

  const handleSelectAccentTheme = async (next: ThemeAccentId) => {
    setAccentTheme(next);
    try {
      localStorage.setItem('ucred_accent_theme_v1', next);
    } catch {
      // Ignore storage write errors
    }
  };

  const handleGoogleSignIn = async () => {
    if (loginInProgress.current) return;
    loginInProgress.current = true;
    setAuthError('');
    setSyncSuccessMsg('');
    setAuthBusy(true);
    authFlowBusyRef.current = true;
    try {
      const { user: authedUser, accessToken, driveScopeError } = await performHybridGoogleSignIn();
      const outcome = await handlePostSignInBackup(authedUser, accessToken, driveScopeError);
      if (!outcome.connected) {
        return;
      }
      setSyncSuccessMsg(
        outcome.message ||
          (language === 'hi' ? 'Gmail बैकअप जुड़ गया!' : 'Gmail Backup connected!')
      );
      setTimeout(() => {
        setSyncSheetOpen(false);
        setSyncSuccessMsg('');
        setPersonaOnboardingStep((prev) => (prev === 2 ? 3 : prev));
      }, 1100);
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'REDIRECTING') {
        return;
      }
      if (err instanceof Error && err.message === 'SIGN_IN_ALREADY_IN_PROGRESS') {
        return;
      }
      if (isUserCancelledError(err)) {
        setAuthError(language === 'hi' ? 'लॉगिन रद्द किया गया।' : 'Sign-in cancelled.');
        return;
      }
      const errDetail =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null
          ? JSON.stringify(err)
          : String(err || 'Sign-in failed');
      setAuthError(errDetail);
    } finally {
      loginInProgress.current = false;
      authFlowBusyRef.current = false;
      setAuthBusy(false);
    }
  };

  const handleManualBackupNow = async () => {
    if (!user) {
      openCloudSyncSheet();
      return;
    }
    setBackupBusy(true);
    setAuthError('');
    try {
      const token = await resolveBackupAccessToken(user.uid, null);
      const remote = await fetchBestRemoteBackup(user.uid, token);
      if (remote.chosenSnap) {
        setBackupConfirmModal({
          kind: 'overwrite-remote',
          uid: user.uid,
          accessToken: token,
          remoteMeta: remote.driveMeta,
        });
        return;
      }
      if (!remote.driveChecked && !remote.firestoreChecked) {
        if (!token || (remote.driveError instanceof DriveAuthError && remote.driveError.reason !== 'api_disabled')) {
          setBackupBusy(false);
          await handleGoogleSignIn();
          return;
        }
        setAuthError(
          formatCloudBackupFailureMessage(remote.driveError || remote.firestoreError, Boolean(token))
        );
        return;
      }
      await runRemoteUpload(user.uid, token, null);
      autoBackupReadyUidRef.current = user.uid;
      haptics.success();
      const savedMsg = language === 'hi' ? 'बैकअप सेव हो गया!' : 'Backup saved to Gmail!';
      setSyncSuccessMsg(savedMsg);
      dispatchIslandToast({ kind: 'info', title: savedMsg });
      setTimeout(() => setSyncSuccessMsg(''), 2500);
    } catch (err) {
      if (err instanceof DriveAuthError && err.reason === 'unauthorized') {
        clearMemoryGoogleAccessToken();
        setHasDriveAccessToken(false);
        await handleGoogleSignIn();
      } else {
        setAuthError(err instanceof Error ? err.message : 'Backup failed.');
      }
    } finally {
      setBackupBusy(false);
    }
  };

  const handleManualRestoreNow = async () => {
    if (!user) {
      openCloudSyncSheet();
      return;
    }
    setBackupBusy(true);
    setAuthError('');
    try {
      const token = await resolveBackupAccessToken(user.uid, null);
      const remote = await fetchBestRemoteBackup(user.uid, token);
      if (!remote.chosenSnap) {
        if (!remote.driveChecked && !remote.firestoreChecked) {
          if (!token || (remote.driveError instanceof DriveAuthError && remote.driveError.reason !== 'api_disabled')) {
            setBackupBusy(false);
            await handleGoogleSignIn();
            return;
          }
          setAuthError(
            formatCloudBackupFailureMessage(remote.driveError || remote.firestoreError, Boolean(token))
          );
          return;
        }
        setAuthError(
          language === 'hi'
            ? 'इस Gmail खाते में कोई पुराना बैकअप नहीं मिला।'
            : 'No saved backup found for this Gmail account.'
        );
        return;
      }
      setBackupConfirmModal({
        kind: 'restore-replace',
        uid: user.uid,
        accessToken: token,
        remoteMeta: remote.driveMeta,
        remoteSnapshot: remote.chosenSnap,
      });
    } catch (err) {
      if (err instanceof DriveAuthError && err.reason === 'unauthorized') {
        clearMemoryGoogleAccessToken();
        setHasDriveAccessToken(false);
        await handleGoogleSignIn();
      } else {
        setAuthError(err instanceof Error ? err.message : 'Could not restore backup.');
      }
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRequestDeleteRemoteBackup = async () => {
    if (!user) return;
    const token = await resolveBackupAccessToken(user.uid, null);
    if (!remoteBackupMeta && !hasFirestoreBackup) {
      await handleGoogleSignIn();
      return;
    }
    setBackupConfirmModal({
      kind: 'delete-remote',
      uid: user.uid,
      accessToken: token,
      remoteMeta: remoteBackupMeta,
    });
  };

  const handleConfirmBackupModal = async (
    action: 'merge' | 'use-remote' | 'use-local' | 'confirm'
  ) => {
    const modal = backupConfirmModal;
    if (!modal) return;
    setBackupConfirmModal(null);
    setBackupBusy(true);
    setAuthError('');
    try {
      if (modal.kind === 'signin-conflict') {
        if (action === 'merge') {
          const merged = mergeUnifiedDeviceSnapshots(modal.localSnapshot, modal.remoteSnapshot);
          applyUnifiedSnapshot(merged);
          await runRemoteUpload(modal.uid, modal.accessToken, modal.remoteMeta?.id || null, merged);
        } else if (action === 'use-remote') {
          applyUnifiedSnapshot(modal.remoteSnapshot);
        } else if (action === 'use-local') {
          await runRemoteUpload(
            modal.uid,
            modal.accessToken,
            modal.remoteMeta?.id || null,
            modal.localSnapshot
          );
        }
        autoBackupReadyUidRef.current = modal.uid;
      } else if (modal.kind === 'overwrite-remote') {
        await runRemoteUpload(modal.uid, modal.accessToken, modal.remoteMeta?.id || null);
        autoBackupReadyUidRef.current = modal.uid;
      } else if (modal.kind === 'restore-replace') {
        if (action === 'merge') {
          const merged = mergeUnifiedDeviceSnapshots(
            collectUnifiedBackup(modal.uid),
            modal.remoteSnapshot
          );
          applyUnifiedSnapshot(merged);
          await runRemoteUpload(modal.uid, modal.accessToken, modal.remoteMeta?.id || null, merged).catch(() => {});
        } else {
          applyUnifiedSnapshot(modal.remoteSnapshot);
        }
        autoBackupReadyUidRef.current = modal.uid;
      } else if (modal.kind === 'delete-remote') {
        const delTasks: Promise<unknown>[] = [];
        if (modal.accessToken && modal.remoteMeta?.id) {
          delTasks.push(deleteAppDataBackupFile(modal.accessToken, modal.remoteMeta.id));
        }
        delTasks.push(deleteEncryptedUnifiedBackupFromFirestore(modal.uid).catch(() => {}));
        await Promise.all(delTasks);
        setRemoteBackupMeta(null);
        setHasFirestoreBackup(false);
      }
      haptics.success();
    } catch (err) {
      if (err instanceof DriveAuthError && err.reason === 'unauthorized') {
        clearMemoryGoogleAccessToken();
        setHasDriveAccessToken(false);
      }
      setAuthError(err instanceof Error ? err.message : 'Backup action failed.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleSendEmailLink = async (rawEmail: string) => {
    const cleanEmail = rawEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Enter a valid email address.');
      return;
    }
    setAuthError('');
    setSyncSuccessMsg('');
    setAuthBusy(true);
    try {
      const actionCodeSettings = {
        url: resolveFirebaseContinueUrl(),
        handleCodeInApp: true,
        android: {
          packageName: 'com.ucred.app',
          installApp: false,
          minimumVersion: '1',
        },
      };
      await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings);
      try {
        localStorage.setItem('ucred_email_link_pending', cleanEmail);
      } catch {
        // Ignore storage write errors
      }
      setSyncEmailInput(cleanEmail);
      setEmailLinkSentTo(cleanEmail);
    } catch (err) {
      const code = err instanceof Error ? err.message : String(err || '');
      if (code.includes('operation-not-allowed')) {
        setAuthError(
          language === 'hi'
            ? 'Email लिंक लॉगिन अभी उपलब्ध नहीं है। आपका डेटा फोन में सुरक्षित है।'
            : 'Email link sign-in is currently unavailable. Your data stays safe on your phone.'
        );
      } else {
        setAuthError(
          code ||
            (language === 'hi'
              ? 'Email लिंक नहीं भेजा जा सका।'
              : 'Could not send verification link.')
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConfirmCrossBrowserEmailLink = async () => {
    const cleanEmail = emailConfirmInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError(
        language === 'hi'
          ? 'वही Email पता लिखें जिस पर लिंक आया है।'
          : 'Enter the exact email address where you received the sign-in link.'
      );
      return;
    }
    setAuthError('');
    setAuthBusy(true);
    authFlowBusyRef.current = true;
    try {
      const cred = await signInWithEmailLink(auth, cleanEmail, window.location.href);
      window.history.replaceState(null, '', '/');
      setEmailConfirmPrompt(false);
      setEmailConfirmInput('');
      const outcome = await handlePostSignInBackup(cred.user, null);
      if (outcome.connected) {
        setSyncSuccessMsg(
          outcome.message || (language === 'hi' ? 'खाता जुड़ गया!' : 'Account connected!')
        );
        setPersonaOnboardingStep((prev) => (prev === 2 ? 3 : prev));
        setTimeout(() => {
          setSyncSheetOpen(false);
          setSyncSuccessMsg('');
        }, 1100);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Email link verification failed.');
    } finally {
      authFlowBusyRef.current = false;
      setAuthBusy(false);
    }
  };

  const handleSwitchBusiness = async (bizId: string) => {
    setSelectedAccountId(null);
    setActiveOperator({ staffId: 'owner', name: 'Shop Owner', role: 'owner' });
    updateGuestVault((prev) => ({
      ...prev,
      profile: { ...prev.profile, activeBusinessId: bizId },
    }));
    setBizSwitcherOpen(false);
  };

  const handleCreateExtraBusiness = async () => {
    if (!newBizName.trim()) return;
    setCreatingBiz(true);
    try {
      updateGuestVault(
        (prev) =>
          applyCreateBusiness(prev, {
            name: newBizName.trim(),
            phone: mobileNumber,
          }).vault
      );
      setNewBizName('');
      setSelectedAccountId(null);
      setBizSwitcherOpen(false);
    } finally {
      setCreatingBiz(false);
    }
  };

  const showActionToast = (
    next:
      | {
          kind: 'added';
          tx: LedgerTransaction;
          account: LedgerAccount;
          newBalance: number;
          accountCreated: boolean;
        }
      | {
          kind: 'deleted';
          tx: LedgerTransaction;
          account: LedgerAccount;
        }
  ) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (next.kind === 'added') {
      playGlassSaveMicroSound();
    }
    setActionToast(next);
    toastTimerRef.current = setTimeout(() => {
      setActionToast(null);
    }, 6500);
  };

  const dismissActionToast = () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setActionToast(null);
  };

  const handleUndoToast = async () => {
    if (!actionToast || undoBusy) return;
    const current = actionToast;
    setUndoBusy(true);
    dismissActionToast();
    try {
      const liveAccount =
        activeAccounts.find((a) => a.id === current.account.id) || current.account;
      if (current.kind === 'added') {
        const remaining = activeTransactions.filter(
          (item) => item.accountId === liveAccount.id && item.id !== current.tx.id
        );
        if (current.accountCreated && remaining.length === 0) {
          updateGuestVault((prev) =>
            applyDeleteAccountWithTransactions(prev, liveAccount.id)
          );
          if (selectedAccountId === liveAccount.id) setSelectedAccountId(null);
        } else {
          updateGuestVault((prev) =>
            applyDeleteTransactionAtomic(prev, { tx: current.tx, account: liveAccount })
          );
        }
        logActivity(
          'ledger',
          `Undid ₹${current.tx.amount} entry for ${liveAccount.name}`,
          liveAccount.name,
          current.tx.amount
        );
      } else {
        updateGuestVault((prev) =>
          applyRestoreTransactionAtomic(prev, { tx: current.tx, account: liveAccount })
        );
        logActivity(
          'ledger',
          `Restored ₹${current.tx.amount} entry for ${liveAccount.name}`,
          liveAccount.name,
          current.tx.amount
        );
      }
    } finally {
      setUndoBusy(false);
    }
  };

  const dailyStats = useMemo(() => {
    const todayKey = getLocalDateKey();
    let givenToday = 0;
    let receivedToday = 0;
    for (const tx of scopedTransactions) {
      if ((tx.billDate || '').startsWith(todayKey)) {
        if (tx.direction === 'given') givenToday += tx.amount;
        else receivedToday += tx.amount;
      }
    }
    const overdueCount = scopedAccounts.filter(
      (a) => a.kind === 'customer' && a.balance > 0 && a.dueDate && a.dueDate <= todayKey
    ).length;
    const lowStockCount = capabilities.showStock
      ? activeStockItems.filter((s) => s.quantity <= (s.lowStockThreshold ?? 5)).length
      : 0;
    return {
      todayKey,
      givenToday,
      receivedToday,
      netToday: receivedToday - givenToday,
      overdueCount,
      lowStockCount,
    };
  }, [scopedAccounts, scopedTransactions, activeStockItems, capabilities.showStock]);

  const notifications: AppNotificationItem[] = useMemo(() => {
    const isHindi = language === 'hi';
    const items: AppNotificationItem[] = [];
    const overdueAccs = scopedAccounts.filter(
      (a) =>
        a.kind === 'customer' &&
        a.balance > 0 &&
        a.dueDate &&
        a.dueDate <= dailyStats.todayKey
    );
    if (overdueAccs.length > 0) {
      const totalOverdue = overdueAccs.reduce((s, a) => s + a.balance, 0);
      items.push({
        id: 'live-overdue',
        title: isHindi
          ? `${overdueAccs.length} भुगतान बकाया`
          : `${overdueAccs.length} Payment(s) Due / Overdue`,
        bullets: isHindi
          ? [
              `कुल ${formatINR(totalOverdue)} बकाया: ${overdueAccs
                .slice(0, 2)
                .map((a) => a.name)
                .join(', ')}${overdueAccs.length > 2 ? '...' : ''}।`,
              '1-क्लिक में WhatsApp तकादा भेजें।',
            ]
          : [
              `Total ${formatINR(totalOverdue)} pending across ${overdueAccs
                .slice(0, 2)
                .map((a) => a.name)
                .join(', ')}${overdueAccs.length > 2 ? '...' : ''}.`,
              'Send a 1-Click WhatsApp reminder now.',
            ],
        actionLabel: isHindi
          ? capabilities.focus === 'personal'
            ? 'नोट्स देखें'
            : 'तकादा सूची'
          : capabilities.focus === 'personal'
            ? 'Open Notes'
            : 'Open Collection',
        targetAction: 'collection',
        read: Boolean(notifPrefs['live-overdue']?.read),
        fav: Boolean(notifPrefs['live-overdue']?.fav),
        timeLabel: isHindi ? 'कार्रवाई आवश्यक' : 'Action needed',
      });
    }

    if (!currentBusiness.upiId) {
      items.push({
        id: 'live-upi-setup',
        title: isHindi ? 'QR कोड के लिए UPI ID जोड़ें' : 'Add Shop UPI ID for Instant QR',
        bullets: isHindi
          ? ['तकादा और रसीद में सीधे UPI भुगतान QR कोड जोड़ें।']
          : ['Embed live UPI payment QR codes in WhatsApp reminders and payment slips.'],
        actionLabel: isHindi ? 'UPI ID जोड़ें' : 'Set UPI ID',
        targetAction: 'upi',
        read: Boolean(notifPrefs['live-upi-setup']?.read),
        fav: Boolean(notifPrefs['live-upi-setup']?.fav),
        timeLabel: isHindi ? 'सुझाव' : 'Setup tip',
      });
    }

    if (capabilities.focus !== 'personal') {
      items.push({
        id: 'tip-parchi-scanner',
        title: isHindi ? 'हस्तलिखित पर्ची स्कैन करें' : 'Scan Handwritten Receipt',
        bullets: isHindi
          ? ['कागज़ की पर्ची की फ़ोटो खींचें और सीधे खाते में जोड़ें।']
          : ['Snap any handwritten slip or supplier bill to auto-extract party, items & ₹ total.'],
        actionLabel: isHindi ? 'स्कैनर खोलें' : 'Open Scanner',
        targetAction: 'parchi',
        read: Boolean(notifPrefs['tip-parchi-scanner']?.read),
        fav: Boolean(notifPrefs['tip-parchi-scanner']?.fav),
        timeLabel: isHindi ? 'रसीद स्कैनर' : 'Receipt Scanner',
      });
    }

    items.push({
      id: 'tip-voice-entry',
      title: isHindi
        ? capabilities.focus === 'personal'
          ? 'बोलकर एंट्री दर्ज करें'
          : 'वॉयस बिल और काउंटर मोड'
        : capabilities.focus === 'personal'
          ? 'Speak to Save · Hands-Free Voice'
          : 'Hands-Free Counter Mode & Voice Bills',
      bullets: isHindi
        ? ['माइक दबाकर सीधे बोलकर लेन-देन या बिल दर्ज करें।']
        : [
            capabilities.focus === 'personal'
              ? 'Tap the mic and speak naturally to record entries.'
              : 'Speak ledger entries or bills naturally.',
          ],
      actionLabel: isHindi ? 'बोलकर देखें' : 'Try Voice Entry',
      targetAction: 'voice',
      read: Boolean(notifPrefs['tip-voice-entry']?.read),
      fav: Boolean(notifPrefs['tip-voice-entry']?.fav),
      timeLabel: isHindi ? 'बोलकर दर्ज करें' : 'Speak to Save',
    });

    return items;
  }, [
    scopedAccounts,
    currentBusiness.upiId,
    dailyStats.todayKey,
    notifPrefs,
    capabilities.focus,
    language,
  ]);

  const updateNotifPref = (id: string, patch: { read?: boolean; fav?: boolean }) => {
    setNotifPrefs((prev) => {
      const next: NotifPrefsMap = {
        ...prev,
        [id]: { ...prev[id], ...patch },
      };
      try {
        localStorage.setItem('ucred_notif_prefs', JSON.stringify(next));
      } catch {
        // Ignore storage write error
      }
      return next;
    });
  };

  // Apply deep-linked PWA shortcuts (?action=voice|parchi|counter or ?tab=bills|galla|...) immediately
  const shellReady = Boolean(currentBusiness) && (!appLockPin || pinUnlocked);

  useEffect(() => {
    if (!shellReady || !pendingLaunchRef.current) return;
    const { action, tab } = pendingLaunchRef.current;
    pendingLaunchRef.current = null;
    const timer = setTimeout(() => {
      if (tab === 'galla' && capabilities.showGalla) {
        setSelectedAccountId(null);
        setSecondaryRoute('galla');
      } else if (
        (tab === 'bills' && capabilities.showGstBills) ||
        (tab === 'stock' && capabilities.showStock) ||
        tab === 'collection' ||
        tab === 'ledger'
      ) {
        setSecondaryRoute(null);
        setSelectedAccountId(null);
        setMainTab(tab);
      }
      if (action === 'voice') {
        setVoicePrefillName('');
        setVoiceCounterMode(false);
        setVoiceModalOpen(true);
      } else if (action === 'counter') {
        setVoicePrefillName('');
        setVoiceCounterMode(true);
        setVoiceModalOpen(true);
      } else if (action === 'parchi' && capabilities.focus !== 'personal') {
        setParchiScannerOpen(true);
      }
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState(null, '', '/');
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [shellReady, capabilities.showGalla, capabilities.showGstBills, capabilities.showStock, capabilities.focus]);

  const openDailyMunimSummary = () => {
    const shopName = resolveWorkspaceDisplayName(
      currentBusiness?.name,
      capabilities.focus,
      language
    );
    setDailySummaryOpen(true);
    speakHinglish(
      buildDailyMunimScript({
        givenToday: dailyStats.givenToday,
        receivedToday: dailyStats.receivedToday,
        overdueCount: dailyStats.overdueCount,
        lowStockCount: dailyStats.lowStockCount,
        shopName,
        language,
      }),
      language
    );
  };

  const closeDailyMunimSummary = () => {
    stopSpeaking();
    setDailySummaryOpen(false);
  };

  // Unified LIFO Hardware Back & Escape Navigation Stack
  useBackStack(
    shellReady && searchOpen && !selectedAccountId && !secondaryRoute,
    () => {
      setSearchQuery('');
      setSearchOpen(false);
    }
  );
  useBackStack(
    shellReady && mainTab !== 'ledger' && !secondaryRoute && !selectedAccountId,
    () => setMainTab('ledger')
  );
  useBackStack(shellReady && Boolean(selectedAccountId), () => setSelectedAccountId(null));
  useBackStack(shellReady && Boolean(secondaryRoute), () => setSecondaryRoute(null));
  useBackStack(shellReady && notifOpen, () => setNotifOpen(false));

  const handleVoiceSave = async (entry: {
    customerName: string;
    direction: TxDirection;
    amount: number;
    note?: string;
    voiceRaw: string;
    kind: AccountKind;
  }) => {
    const normalizeParty = (val: string) =>
      val.trim().replace(/\s+/g, ' ').toLowerCase();
    const stripHon = (val: string) =>
      normalizeParty(val).replace(/\s+(?:ji|bhai|sahab)$/i, '').trim();
    const targetNorm = normalizeParty(entry.customerName);
    const targetCore = stripHon(entry.customerName);

    const findMatchIn = (list: LedgerAccount[]) => {
      const exact = list.find((a) => normalizeParty(a.name) === targetNorm);
      if (exact) return exact;
      if (targetCore.length >= 3) {
        const coreMatches = list.filter((a) => stripHon(a.name) === targetCore);
        if (coreMatches.length === 1) return coreMatches[0];
      }
      return undefined;
    };

    const match =
      findMatchIn(scopedAccounts) ||
      findMatchIn(
        activeAccounts.filter(
          (a) => !a.personaContext || a.personaContext === personaAdaptation.activeFocus
        )
      );
    const resolvedKind: AccountKind = capabilities.showSuppliers
      ? match?.kind || entry.kind
      : 'customer';
    const composedNote = entry.note || '';

    const res = applyAddTransactionAtomic(guestVaultRef.current, {
      businessId: currentBusiness.id,
      existingAccount: match || null,
      customerName: entry.customerName,
      kind: resolvedKind,
      personaContext: personaAdaptation.activeFocus,
      direction: entry.direction,
      amount: entry.amount,
      note: composedNote,
      voiceRaw: entry.voiceRaw,
      createdByName:
        capabilities.focus !== 'personal' && activeOperator.staffId !== 'owner'
          ? activeOperator.name
          : undefined,
      createdByRole: activeOperator.role,
    });
    const finalVault = applyRecordActivityLog(res.vault, {
      businessId: currentBusiness.id,
      actorName: activeOperator.name,
      actorRole: activeOperator.role,
      actionType: 'ledger',
      summary: `Voice ${entry.direction === 'given' ? 'Credit' : 'Received'} ₹${entry.amount} for ${entry.customerName}`,
      targetName: entry.customerName,
      amount: entry.amount,
    });
    commitGuestVault(finalVault);
    haptics.success();
    triggerAccountHighlight(res.accountId);
    showActionToast({
      kind: 'added',
      tx: res.tx,
      account: res.account,
      newBalance: res.newBalance,
      accountCreated: res.accountCreated,
    });
    return { txId: res.txId, accountId: res.accountId };
  };

  const handleUndoVoiceQueueItem = async (item: { txId: string; accountId: string }) => {
    const liveAcc = activeAccounts.find((a) => a.id === item.accountId);
    const liveTx = activeTransactions.find((t) => t.id === item.txId);
    if (!liveAcc || !liveTx) return;
    updateGuestVault((prev) =>
      applyDeleteTransactionAtomic(prev, { tx: liveTx, account: liveAcc })
    );
    logActivity(
      'ledger',
      `Queue Undo ₹${liveTx.amount} for ${liveAcc.name}`,
      liveAcc.name,
      liveTx.amount
    );
  };

  const handleQuickTransaction = async (
    account: LedgerAccount,
    payload: {
      direction: TxDirection;
      amount: number;
      note: string;
      syncToGalla?: { mode: CashbookMode } | null;
    }
  ) => {
    const res = applyAddTransactionAtomic(guestVaultRef.current, {
      businessId: currentBusiness.id,
      existingAccount: account,
      customerName: account.name,
      kind: account.kind,
      personaContext: account.personaContext || personaAdaptation.activeFocus,
      direction: payload.direction,
      amount: payload.amount,
      note: payload.note,
      createdByName:
        capabilities.focus !== 'personal' && activeOperator.staffId !== 'owner'
          ? activeOperator.name
          : undefined,
      createdByRole: activeOperator.role,
      syncToGalla: capabilities.showGalla ? payload.syncToGalla : null,
    });
    const finalVault = applyRecordActivityLog(res.vault, {
      businessId: currentBusiness.id,
      actorName: activeOperator.name,
      actorRole: activeOperator.role,
      actionType: 'ledger',
      summary: `Quick ${payload.direction === 'given' ? 'Credit' : 'Received'} ₹${payload.amount} for ${account.name}`,
      targetName: account.name,
      amount: payload.amount,
    });
    commitGuestVault(finalVault);
    haptics.success();
    triggerAccountHighlight(account.id);
    showActionToast({
      kind: 'added',
      tx: res.tx,
      account: res.account,
      newBalance: res.newBalance,
      accountCreated: false,
    });
  };

  const handleInlineQuickAdd = async (payload: {
    customerName: string;
    direction: TxDirection;
    amount: number;
    kind: AccountKind;
    note?: string;
  }): Promise<{ txId: string; accountId: string } | void> => {
    const cleanName = payload.customerName.trim().replace(/\s+/g, ' ');
    const resolvedKind: AccountKind = capabilities.showSuppliers ? payload.kind : 'customer';
    const targetNorm = cleanName.toLowerCase();
    const targetCore = targetNorm.replace(/\s+(?:ji|bhai|sahab)$/i, '').trim();
    const exactMatch = scopedAccounts.find(
      (a) => a.name.trim().replace(/\s+/g, ' ').toLowerCase() === targetNorm
    );
    const coreMatches =
      !exactMatch && targetCore.length >= 3
        ? scopedAccounts.filter(
            (a) =>
              a.name
                .trim()
                .replace(/\s+/g, ' ')
                .toLowerCase()
                .replace(/\s+(?:ji|bhai|sahab)$/i, '')
                .trim() === targetCore
          )
        : [];
    const match = exactMatch || (coreMatches.length === 1 ? coreMatches[0] : null);

    const res = applyAddTransactionAtomic(guestVaultRef.current, {
      businessId: currentBusiness.id,
      existingAccount: match,
      customerName: cleanName,
      kind: match?.kind || resolvedKind,
      personaContext: match?.personaContext || personaAdaptation.activeFocus,
      direction: payload.direction,
      amount: payload.amount,
      note: payload.note || '',
      createdByName:
        capabilities.focus !== 'personal' && activeOperator.staffId !== 'owner'
          ? activeOperator.name
          : undefined,
      createdByRole: activeOperator.role,
    });
    const finalVault = applyRecordActivityLog(res.vault, {
      businessId: currentBusiness.id,
      actorName: activeOperator.name,
      actorRole: activeOperator.role,
      actionType: 'ledger',
      summary: `Quick ${payload.direction === 'given' ? 'Credit' : 'Received'} ₹${payload.amount} for ${cleanName}`,
      targetName: cleanName,
      amount: payload.amount,
    });
    commitGuestVault(finalVault);
    haptics.success();
    triggerAccountHighlight(res.accountId);
    showActionToast({
      kind: 'added',
      tx: res.tx,
      account: res.account,
      newBalance: res.newBalance,
      accountCreated: res.accountCreated,
    });
    return { txId: res.txId, accountId: res.accountId };
  };

  const handleUnsyncLedgerTx = async (txId: string, accountId: string) => {
    if (!txId || !accountId) return;
    const liveAcc = activeAccounts.find((a) => a.id === accountId);
    const liveTx = activeTransactions.find((t) => t.id === txId);
    if (!liveAcc || !liveTx) return;
    updateGuestVault((prev) =>
      applyDeleteTransactionAtomic(prev, { tx: liveTx, account: liveAcc })
    );
    logActivity(
      'ledger',
      `Reversed synced ₹${liveTx.amount} for ${liveAcc.name}`,
      liveAcc.name,
      liveTx.amount
    );
  };

  const handleUpdateSyncedLedgerTx = async (
    txId: string,
    accountId: string,
    newAmount: number,
    note?: string
  ) => {
    if (!txId || !accountId || newAmount <= 0) return;
    const liveAcc = activeAccounts.find((a) => a.id === accountId);
    const liveTx = activeTransactions.find((t) => t.id === txId);
    if (!liveAcc || !liveTx) return;
    const patch = {
      direction: liveTx.direction,
      amount: newAmount,
      note: note !== undefined ? note : liveTx.note,
      billDate: liveTx.billDate,
    };
    updateGuestVault((prev) =>
      applyUpdateTransactionAtomic(prev, { tx: liveTx, account: liveAcc, patch })
    );
  };

  const handleClearWorkspaceData = useCallback(async () => {
    updateGuestVault((prev) => applyClearBusinessData(prev, currentBusiness.id));
    if (capabilities.focus === 'mandi') {
      const curAgri = loadAgriState();
      const removedCropIds = new Set(
        curAgri.crops.filter((c) => c.businessId === currentBusiness.id).map((c) => c.id)
      );
      const removedWorkerIds = new Set(
        curAgri.workers.filter((w) => w.businessId === currentBusiness.id).map((w) => w.id)
      );
      saveAgriState({
        version: 2,
        crops: curAgri.crops.filter((c) => c.businessId !== currentBusiness.id),
        expenses: curAgri.expenses.filter(
          (e) => e.businessId !== currentBusiness.id && !removedCropIds.has(e.cropId)
        ),
        sales: curAgri.sales.filter(
          (s) => s.businessId !== currentBusiness.id && !removedCropIds.has(s.cropId)
        ),
        workers: curAgri.workers.filter((w) => w.businessId !== currentBusiness.id),
        workerEntries: curAgri.workerEntries.filter(
          (we) =>
            we.businessId !== currentBusiness.id &&
            !(we.workerId && removedWorkerIds.has(we.workerId))
        ),
      });
    } else if (capabilities.focus === 'personal') {
      const curLoans = loadInterestLoans();
      saveInterestLoans(
        curLoans.filter(
          (l) => l.businessId !== currentBusiness.id && l.businessId !== 'default'
        )
      );
    }
    setBackupDataVersion((v) => v + 1);
    setSelectedAccountId(null);
  }, [capabilities.focus, currentBusiness.id, updateGuestVault]);

  const handleDeleteAccount = async () => {
    if (autoBackupTimerRef.current) {
      clearTimeout(autoBackupTimerRef.current);
      autoBackupTimerRef.current = null;
    }
    autoBackupReadyUidRef.current = null;
    const token = user ? getMemoryGoogleAccessToken(user.uid) : null;
    if (user) {
      await runWithTimeout(
        Promise.all([
          token && remoteBackupMeta?.id
            ? deleteAppDataBackupFile(token, remoteBackupMeta.id).catch(() => {})
            : Promise.resolve(),
          deleteEncryptedUnifiedBackupFromFirestore(user.uid).catch(() => {}),
        ]),
        3500
      );
      await runWithTimeout(
        deleteUser(user).catch(() => performHybridSignOut().catch(() => {})),
        3500
      );
    }
    clearMemoryGoogleAccessToken();
    setHasDriveAccessToken(false);
    setHasFirestoreBackup(false);
    setRemoteBackupMeta(null);

    // Clear cached DEK references BEFORE wiping IndexedDB/keystore so fresh vault gets a fresh key
    guestDekRef.current = null;
    guestDekPromiseRef.current = null;
    await clearDeviceDekBytes(GUEST_OWNER_ID);
    await clearGuestVaultAsync();

    saveInterestLoans([]);
    saveAgriState({
      version: 2,
      crops: [],
      expenses: [],
      sales: [],
      workers: [],
      workerEntries: [],
    });
    resetDeviceSecurityState();
    try {
      localStorage.removeItem('ucred_prelogin_prefs');
      localStorage.removeItem('ucred_notif_prefs');
      localStorage.removeItem('ucred_email_link_pending');
      localStorage.removeItem('ucred_appearance_pref_v1');
      localStorage.removeItem('ucred_accent_theme_v1');
      localStorage.removeItem('ucred_agri_state_v1');
      localStorage.removeItem('ucred_agri_sunlight_v1');
      localStorage.removeItem('ucred_last_backup_at');
    } catch {
      // Ignore storage removal errors
    }
    const freshVault = createInitialGuestVault({
      language,
      appearance,
    });
    commitGuestVault(freshVault);
    setNotifPrefs({});
    setPinUnlocked(true);
    setBackupTick((t) => t + 1);
    setBackupDataVersion((v) => v + 1);
    setSecondaryRoute(null);
    setSelectedAccountId(null);
    setMainTab('ledger');
  };

  const copy = getAppCopy(language);
  const activeOwnerUid = GUEST_OWNER_ID;

  const subNavigationTabs = useMemo(() => {
    const tabs: Array<{ id: 'bills' | 'stock' | 'staff-audit' | 'activity'; label: string }> = [];
    if (capabilities.showGstBills) tabs.push({ id: 'bills', label: copy.bills });
    if (capabilities.showStock) tabs.push({ id: 'stock', label: language === 'hi' ? 'स्टॉक' : 'Stock' });
    if (capabilities.focus !== 'personal') tabs.push({ id: 'staff-audit', label: language === 'hi' ? 'स्टाफ' : 'Staff' });
    if (capabilities.focus === 'personal') tabs.push({ id: 'activity', label: copy.activity });
    return tabs;
  }, [capabilities.showGstBills, capabilities.showStock, capabilities.focus, copy.bills, copy.activity, language]);

  const { isKeyboardOpen } = useNativeViewport();

  useEffect(() => {
    if (!backupConfirmModal && !privacyCurtainVisible) return;
    return registerModalDepth();
  }, [backupConfirmModal, privacyCurtainVisible]);

  // Optional 4-ID PIN Lock Gate (when configured)
  if (appLockPin && !pinUnlocked) {
    return (
      <PinLockOverlay
        expectedPin={appLockPin}
        uid={activeOwnerUid}
        language={language}
        hasPasskey={passkeyEnabled}
        onVerifyPasskey={verifyPasskeyUnlock}
        onUnlock={() => setPinUnlocked(true)}
        onForgotPin={async () => {
          updateGuestVault((prev) => ({
            ...prev,
            profile: { ...prev.profile, appLockPin: '' },
          }));
          setPinUnlocked(true);
        }}
      />
    );
  }

  const selectedAccount = activeAccounts.find((a) => a.id === selectedAccountId) || null;
  const selectedProjectedAccount = selectedAccount
    ? fyLedger.accounts.find((a) => a.id === selectedAccount.id) || selectedAccount
    : null;
  const effectiveSecondaryRoute: SecondaryRoute | null =
    secondaryRoute === 'galla' && !capabilities.showGalla ? null : secondaryRoute;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const verifiedPhoneDisplay = user?.email
    ? maskContactIdentifier(user.email)
    : language === 'hi'
      ? 'फोन पर सेव'
      : 'Saved on Phone';

  const openCloudSyncSheet = () => {
    setAuthError('');
    setSyncSuccessMsg('');
    setEmailLinkSentTo('');
    setSyncSheetOpen(true);
  };

  const handleSwitchPersonaFocus = (catId: PersonaCategoryId) => {
    if (isPersonaComingSoon(catId)) return;
    const updated = savePersonaPrefs({
      ...personaPrefs,
      activeFocus: catId,
    });
    setPersonaPrefs(updated);
    const nextCaps = getPersonaCapabilities(updated.activeFocus, language);
    if (!nextCaps.showGstBills && mainTab === 'bills') setMainTab('ledger');
    if (!nextCaps.showStock && mainTab === 'stock') setMainTab('ledger');
    if (nextCaps.focus !== 'personal' && mainTab === 'interest') setMainTab('ledger');
    if (nextCaps.focus !== 'mandi' && mainTab === 'labour') setMainTab('ledger');
    if (!nextCaps.showGalla && secondaryRoute === 'galla') setSecondaryRoute(null);
    setSelectedAccountId(null);
    spatialMotion.forceShowChrome();
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleBackToTop = () => {
    spatialMotion.forceShowChrome();
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const islandToast: DynamicIslandToast | null = actionToast
    ? {
        id: actionToast.tx.id,
        kind: actionToast.kind,
        title:
          actionToast.kind === 'added'
            ? language === 'hi'
              ? `${formatINR(actionToast.tx.amount)} सहेजे गए`
              : `Saved ${formatINR(actionToast.tx.amount)}`
            : language === 'hi'
              ? `${formatINR(actionToast.tx.amount)} हटाए गए`
              : `Removed ${formatINR(actionToast.tx.amount)}`,
        subtitle:
          actionToast.kind === 'added'
            ? `${actionToast.account.name} · ${language === 'hi' ? 'शेष' : 'Bal'} ${formatINR(Math.abs(actionToast.newBalance))}`
            : `${actionToast.account.name} · ${language === 'hi' ? 'प्रविष्टि हटाई गई' : 'Entry removed'}`,
        whatsappUrl:
          actionToast.kind === 'added'
            ? buildWhatsAppUrl(
                actionToast.account.phone,
                buildTransactionSlipMessage({
                  customerName: actionToast.account.name,
                  direction: actionToast.tx.direction,
                  amount: actionToast.tx.amount,
                  newBalance: actionToast.newBalance,
                  shopName: resolveWorkspaceDisplayName(
                    currentBusiness.name,
                    capabilities.focus,
                    language
                  ),
                  upiId: currentBusiness.upiId,
                  language,
                })
              )
            : undefined,
        onUndo: () => void handleUndoToast(),
        onDismiss: dismissActionToast,
      }
    : islandAlert
      ? {
          id: islandAlert.id,
          kind: islandAlert.kind || 'info',
          title: islandAlert.title,
          subtitle: islandAlert.subtitle,
          whatsappUrl: islandAlert.whatsappUrl,
          onDismiss: () => setIslandAlert(null),
        }
      : null;

  const activeDockDestination: DockDestination =
    effectiveMainTab === 'more' || effectiveSecondaryRoute === 'settings'
      ? 'settings'
      : effectiveMainTab === 'interest'
        ? 'interest'
        : effectiveMainTab === 'labour'
          ? 'labour'
          : effectiveMainTab === 'bills' ||
              effectiveMainTab === 'stock' ||
              effectiveMainTab === 'account-summary'
            ? 'bills'
            : effectiveMainTab === 'collection'
              ? 'overdue'
              : 'home';

  const showSubNavStrip =
    !selectedAccount &&
    !effectiveSecondaryRoute &&
    effectiveMainTab !== 'ledger' &&
    effectiveMainTab !== 'interest' &&
    effectiveMainTab !== 'labour' &&
    !(capabilities.focus === 'mandi' && effectiveMainTab === 'collection') &&
    effectiveMainTab !== 'more';
  const hasForegroundOverlay = Boolean(selectedAccount || effectiveSecondaryRoute);

  const hasMultiModeStrip =
    personaPrefs.categories.filter((c) => !isPersonaComingSoon(c)).length > 1;
  const mainTopPaddingClass =
    hasForegroundOverlay || personaOnboardingOpen
      ? 'pt-[max(12px,env(safe-area-inset-top,12px))]'
      : searchOpen
        ? 'pt-[82px]'
        : hasMultiModeStrip
          ? 'pt-[124px]'
          : 'pt-[80px]';

  return (
    <div
      className="w-full lg:max-w-[1200px] mx-auto h-[100dvh] min-h-0 overflow-hidden relative lg:shadow-2xl flex flex-col select-none spatial-shell-bg native-app-shell text-[var(--ink)]"
    >
      <AmbientGlassBackdrop />
      <LegalConsentGate language={language} />
      <OfflineIndicator language={language} />

      {storageWarning && (
        <div
          role="alert"
          className="no-print fixed top-12 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] rounded-2xl ios-liquid-glass-tinted-udhar border border-[var(--credit-red)] px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2 text-xs font-bold text-[var(--credit-red)]"
        >
          <span className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">{storageWarning.message}</span>
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-1 rounded-lg bg-[var(--credit-red)] text-white text-[11px] font-extrabold"
            >
              {language === 'hi' ? 'बैकअप' : 'Backup'}
            </button>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              aria-label={language === 'hi' ? 'अलर्ट बंद करें' : 'Dismiss storage alert'}
              className="p-1 rounded-full hover:bg-black/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {!syncSheetOpen && !personaOnboardingOpen && authError && (
        <div
          role="status"
          className="no-print fixed top-12 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] rounded-2xl px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2 text-xs font-bold ios-liquid-glass-tinted-udhar text-[var(--credit-red)]"
        >
          <span className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="leading-snug">{authError}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setAuthError('');
              setSyncSuccessMsg('');
            }}
            aria-label="Dismiss backup status"
            className="p-1 rounded-full hover:bg-black/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Background Depth Shell (Scales 0.96 <-> 1.0 dynamically behind active modal scrims) */}
      <div
        className={
          modalDepth.isModalOpen
            ? 'relative flex-1 min-h-0 flex flex-col overflow-hidden origin-top will-change-transform'
            : 'relative flex-1 min-h-0 flex flex-col overflow-hidden'
        }
        style={
          modalDepth.isModalOpen
            ? {
                transform: `scale(${modalDepth.backgroundScale})`,
                borderRadius: `${Math.round((1 - modalDepth.dragProgress) * 24)}px`,
                transition:
                  modalDepth.dragProgress > 0
                    ? 'none'
                    : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 160ms ease-out',
              }
            : undefined
        }
      >
      {/* YouTube-Style Scroll-Linked Floating Liquid Glass Top Chrome */}
      {!hasForegroundOverlay && !personaOnboardingOpen && (
        <DynamicIslandHeader
          business={currentBusiness}
          isGuestMode={true}
          language={language}
          hideBalance={hideBalance}
          searchOpen={searchOpen}
          searchQuery={searchQuery}
          unreadCount={unreadCount}
          netBalance={unifiedPulse.headerNetBalance}
          totalReceivable={unifiedPulse.headerReceivable}
          totalPayable={unifiedPulse.headerPayable}
          headerContextLabel={unifiedPulse.headerContextLabel}
          activeFyLabel={fyLabel}
          onCycleFy={handleCycleFy}
          onOpenFySelector={() => setFyModalOpen(true)}
          gallaBalance={gallaPulse.cashDrawerBalance}
          capabilities={capabilities}
          personaPrefs={personaPrefs}
          isHeroDocked={spatialMotion.isHeroDocked}
          dockedPillOpacity={spatialMotion.dockedPillOpacity}
          dockedPillScale={spatialMotion.dockedPillScale}
          dockedPillY={spatialMotion.dockedPillY}
          voiceModalOpen={voiceModalOpen}
          islandToast={islandToast}
          undoBusy={undoBusy}
          isHeaderVisible={spatialMotion.isHeaderVisible}
          profilePhoto={guestVault.profile.profilePhoto}
          scrollProgress={spatialMotion.scrollYProgress}
          recentSearches={recentSearches}
          onApplyRecentSearch={(q) => {
            setRecentSearches((prev) => {
              const next = pushRecentSearchTerm(prev, q);
              saveRecentSearches(next);
              return next;
            });
          }}
          onClearRecentSearches={() => {
            setRecentSearches([]);
            saveRecentSearches([]);
          }}
          onOpenBusinessSwitcher={() => setBizSwitcherOpen(true)}
          onToggleSearch={() => setSearchOpen((v) => !v)}
          onChangeSearch={setSearchQuery}
          onOpenNotifications={() => setNotifOpen(true)}
          onOpenProfileTools={() => navigateMainTab('more')}
          onSwitchPersonaFocus={handleSwitchPersonaFocus}
          onEditPersonaModes={() => {
            setPersonaOnboardingStep(3);
            setPersonaOnboardingOpen(true);
          }}
          onBackToTop={handleBackToTop}
        />
      )}

      {/* Cockpit Scroll Canvas (Cards visibly scroll & refract behind translucent top/bottom chrome) */}
      <motion.main
        ref={mainScrollRef}
        onTouchMove={() => {
          if (searchOpen && document.activeElement instanceof HTMLInputElement) {
            document.activeElement.blur();
          }
        }}
        animate={{ opacity: hasForegroundOverlay ? 0.35 : 1 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className={`relative z-10 flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden ios-bounce-scroll no-scrollbar px-4 lg:px-6 ${
          isKeyboardOpen || searchOpen ? 'pb-4' : 'pb-[96px]'
        } ${mainTopPaddingClass} ${
          hasForegroundOverlay ? 'pointer-events-none' : ''
        }`}
      >
        <div className="w-full max-w-[1120px] mx-auto">
        {/* Single Unified Home Return + Sub-Tool Switcher Bar */}
        {showSubNavStrip && (
          <div className="mb-4 flex items-center justify-between gap-2">
            <motion.button
              whileTap={{ scale: 0.965 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              type="button"
              onClick={() => {
                haptics.tap();
                setSecondaryRoute(null);
                setMainTab('ledger');
              }}
              className="min-h-[44px] px-3.5 rounded-full ios-liquid-glass-regular text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span>{capabilities.feedTitle}</span>
            </motion.button>

            {(effectiveMainTab === 'bills' ||
              effectiveMainTab === 'stock') && (
              <div className="relative flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-1">
                {subNavigationTabs.map((sub) => {
                  const subActive =
                    sub.id === 'activity' || sub.id === 'staff-audit'
                      ? false
                      : effectiveMainTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        if (sub.id === 'activity') {
                          setSecondaryRoute(null);
                          setMainTab('account-summary');
                        } else if (sub.id === 'staff-audit') {
                          setSecondaryRoute('staff-audit');
                        } else {
                          setSecondaryRoute(null);
                          setMainTab(sub.id);
                        }
                      }}
                      className={`relative min-h-[36px] px-3 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        subActive
                          ? 'text-[var(--ink)]'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {subActive && (
                        <motion.span
                          layoutId="subNavigationActivePill"
                          transition={{ type: 'spring', stiffness: 480, damping: 28, mass: 0.7 }}
                          className="absolute inset-0 rounded-full bg-[var(--surface)] shadow-xs border border-[var(--glass-border)]"
                        />
                      )}
                      <span className="relative z-10">{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Home Cockpit: Agriculture Home OR Cash & Khata Feed */}
        {!effectiveSecondaryRoute &&
          effectiveMainTab === 'ledger' &&
          capabilities.focus === 'mandi' && (
            <AgricultureHomeView
              businessId={currentBusiness.id}
              farmName={resolveWorkspaceDisplayName(currentBusiness.name, 'mandi', language)}
              language={language}
              accounts={scopedAccounts}
              searchQuery={searchQuery}
              hideBalance={hideBalance}
              sunlightMode={sunlightMode}
              onToggleSunlightMode={toggleSunlightMode}
              onSyncLedgerParty={handleInlineQuickAdd}
              onUnsyncLedgerTx={handleUnsyncLedgerTx}
              onUpdateSyncedLedgerTx={handleUpdateSyncedLedgerTx}
              activeFyId={activeFyId}
              fyLabel={fyLabel}
              onCycleFy={handleCycleFy}
              onOpenFySelector={() => setFyModalOpen(true)}
            />
          )}

        {((effectiveMainTab === 'ledger' && capabilities.focus !== 'mandi') ||
          Boolean(effectiveSecondaryRoute)) && (
          <CashKhataFeed
            accounts={fyLedger.accounts}
            transactions={fyLedger.transactions}
            stockItems={activeStockItems}
            cashbookEntries={capabilities.showGalla ? activeCashbookEntries : []}
            language={language}
            fyLabel={fyLabel}
            onCycleFy={handleCycleFy}
            onOpenFySelector={() => setFyModalOpen(true)}
            openingBalanceByAccountId={fyLedger.openingBalanceByAccountId}
            openingBalanceSummary={{
              receivable: fyLedger.totalOpeningReceivable,
              payable: fyLedger.totalOpeningPayable,
              count: fyLedger.accountsWithOpeningCount,
            }}
            searchQuery={searchQuery}
            isSearchActive={searchOpen}
            gallaPulse={gallaPulse}
            selectedAccountId={selectedAccountId}
            recentlyUpdatedAccountId={recentlyUpdatedAccountId}
            hideBalance={hideBalance}
            personaAdaptation={personaAdaptation}
            capabilities={capabilities}
            showAllModes={showAllModes}
            scrollContainerRef={mainScrollRef}
            heroOpacity={spatialMotion.heroOpacity}
            heroScale={spatialMotion.heroScale}
            heroY={spatialMotion.heroY}
            largeTitleOpacity={spatialMotion.largeTitleOpacity}
            largeTitleScale={spatialMotion.largeTitleScale}
            largeTitleY={spatialMotion.largeTitleY}
            jellySkew={spatialMotion.jellySkew}
            backupNeeded={backupStatus.needed}
            isOffline={!offlineSync.isOnline}
            pendingSyncCount={offlineSync.pendingCount}
            onExportBackup={handleExportJson}
            onToggleHideBalance={() => setHideBalance((v) => !v)}
            onToggleShowAllModes={() => setShowAllModes((v) => !v)}
            onSelectAccount={(acc) => setSelectedAccountId(acc.id)}
            onSwipeRemind={(acc) => setSelectedAccountId(acc.id)}
            onCreateAccount={async (payload) => {
              const safeKind: AccountKind = capabilities.showSuppliers ? payload.kind : 'customer';
              const res = applyCreateAccount(guestVaultRef.current, {
                businessId: currentBusiness.id,
                kind: safeKind,
                personaContext: personaAdaptation.activeFocus,
                name: payload.name,
                phone: payload.phone,
                dueDate: payload.dueDate,
                creditLimit: payload.creditLimit,
              });
              const finalVault = applyRecordActivityLog(res.vault, {
                businessId: currentBusiness.id,
                actorName: activeOperator.name,
                actorRole: activeOperator.role,
                actionType: 'account',
                summary: `Added ${safeKind} ${payload.name}`,
                targetName: payload.name,
              });
              commitGuestVault(finalVault);
              triggerAccountHighlight(res.created.id);
              setSelectedAccountId(res.created.id);
            }}
            onQuickTransaction={handleQuickTransaction}
            onOpenCollection={() => setMainTab('collection')}
            onOpenVoiceEntry={() => {
              setVoicePrefillName('');
              setVoiceCounterMode(false);
              setVoiceModalOpen(true);
            }}
            onInlineQuickAdd={handleInlineQuickAdd}
            onOpenCounterMode={() => {
              setVoicePrefillName('');
              setVoiceCounterMode(true);
              setVoiceModalOpen(true);
            }}
            onOpenParchiScanner={() => setParchiScannerOpen(true)}
            onOpenGalla={() => {
              if (!capabilities.showGalla) return;
              setSelectedAccountId(null);
              setSecondaryRoute('galla');
            }}
            onOpenDailySummary={openDailyMunimSummary}
          />
        )}

          {!effectiveSecondaryRoute &&
            effectiveMainTab === 'labour' &&
            capabilities.focus === 'mandi' && (
              <motion.div
                key="tab-labour"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              >
                <AgricultureLabourView
                  businessId={currentBusiness.id}
                  farmName={resolveWorkspaceDisplayName(currentBusiness.name, 'mandi', language)}
                  language={language}
                  searchQuery={searchQuery}
                  hideBalance={hideBalance}
                />
              </motion.div>
            )}

          {!effectiveSecondaryRoute && effectiveMainTab === 'collection' && (
            <motion.div
              key="tab-collection"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              {capabilities.focus === 'mandi' ? (
                <AgricultureDealersView
                  accounts={scopedAccounts}
                  farmName={resolveWorkspaceDisplayName(currentBusiness.name, 'mandi', language)}
                  language={language}
                  upiId={currentBusiness.upiId || ''}
                  searchQuery={searchQuery}
                  hideBalance={hideBalance}
                  onSelectAccount={(acc) => setSelectedAccountId(acc.id)}
                  onCreateParty={async (payload) => {
                    const res = applyCreateAccount(guestVaultRef.current, {
                      businessId: currentBusiness.id,
                      kind: payload.kind,
                      personaContext: 'mandi',
                      name: payload.name,
                      phone: payload.phone,
                      dueDate: '',
                    });
                    const finalVault = applyRecordActivityLog(res.vault, {
                      businessId: currentBusiness.id,
                      actorName: activeOperator.name,
                      actorRole: activeOperator.role,
                      actionType: 'account',
                      summary: `Added ${payload.kind} ${payload.name}`,
                      targetName: payload.name,
                    });
                    commitGuestVault(finalVault);
                    triggerAccountHighlight(res.created.id);
                    setSelectedAccountId(res.created.id);
                  }}
                />
              ) : (
                <CollectionView
                  key={`${currentBusiness.id}_${currentBusiness.upiId || ''}`}
                  accounts={scopedAccounts}
                  business={currentBusiness}
                  language={language}
                  capabilities={capabilities}
                  onUpdateAccountDue={async (accountId, dueDate) => {
                    updateGuestVault((prev) => applyUpdateAccountMeta(prev, accountId, { dueDate }));
                    const target = activeAccounts.find((a) => a.id === accountId);
                    logActivity(
                      'account',
                      `Set due date ${dueDate} for ${target?.name || 'Party'}`,
                      target?.name
                    );
                  }}
                  onSaveUpiId={async (upiId) => {
                    updateGuestVault((prev) => applyUpdateBusiness(prev, currentBusiness.id, { upiId }));
                  }}
                  onOpenAccount={(acc) => {
                    setSelectedAccountId(acc.id);
                    setMainTab('ledger');
                  }}
                />
              )}
            </motion.div>
          )}

          {!effectiveSecondaryRoute && effectiveMainTab === 'bills' && capabilities.showGstBills && (
            <motion.div
              key="tab-bills"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <BillsView
            key={`${currentBusiness.id}_${billDraft?.customerName || billPrefill?.name || 'none'}_${
              billDraft ? billDraft.items?.length || 0 : 0
            }`}
            bills={activeBills}
            stockItems={activeStockItems}
            business={currentBusiness}
            prefillCustomer={billPrefill}
            externalDraft={billDraft}
            onOpenVoiceBill={() => {
              setVoicePrefillName('');
              setVoiceCounterMode(false);
              setVoiceModalOpen(true);
            }}
            onClearPrefill={() => {
              setBillPrefill(null);
              setBillDraft(null);
            }}
            onSaveBill={async (payload: {
              docType: BillDocType;
              billNumber: string;
              customerName: string;
              customerPhone: string;
              items: BillLineItem[];
              discountAmount: number;
              paymentStatus: BillPaymentStatus;
              syncToGalla?: { mode: CashbookMode } | null;
              templateId: BillTemplateId;
              notes: string;
              billDate: string;
            }) => {
              let linkedTxId: string | undefined;
              const sub = payload.items.reduce(
                (s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0),
                0
              );
              const gst = payload.items.reduce(
                (s, it) =>
                  s +
                  ((Number(it.qty) || 0) * (Number(it.rate) || 0) * (Number(it.gstRate) || 0)) / 100,
                0
              );
              const netBill = Math.max(
                0,
                Math.round((sub + gst - (payload.discountAmount || 0)) * 100) / 100
              );

              let nextVault = guestVaultRef.current;
              if (payload.docType === 'bill' && payload.paymentStatus === 'unpaid' && netBill > 0) {
                const matched =
                  scopedAccounts.find(
                    (a) =>
                      a.name.trim().toLowerCase() === payload.customerName.trim().toLowerCase() ||
                      (payload.customerPhone && a.phone === payload.customerPhone)
                  ) ||
                  activeAccounts.find(
                    (a) =>
                      a.name.trim().toLowerCase() === payload.customerName.trim().toLowerCase() ||
                      (payload.customerPhone && a.phone === payload.customerPhone)
                  );
                const txRes = applyAddTransactionAtomic(nextVault, {
                  businessId: currentBusiness.id,
                  existingAccount: matched || null,
                  customerName: payload.customerName,
                  kind: matched?.kind || 'customer',
                  personaContext: matched?.personaContext || personaAdaptation.activeFocus,
                  direction: 'given',
                  amount: netBill,
                  note: `Bill ${payload.billNumber}`,
                  billDate: payload.billDate,
                  createdByName:
                    capabilities.focus !== 'personal' && activeOperator.staffId !== 'owner'
                      ? activeOperator.name
                      : undefined,
                  createdByRole: activeOperator.role,
                });
                nextVault = txRes.vault;
                linkedTxId = txRes.txId;
              }
              const billRes = applySaveBillDocument(nextVault, {
                businessId: currentBusiness.id,
                linkedTxId,
                createdByName:
                  capabilities.focus !== 'personal' && activeOperator.staffId !== 'owner'
                    ? activeOperator.name
                    : undefined,
                ...payload,
              });
              const loggedVault = applyRecordActivityLog(billRes.vault, {
                businessId: currentBusiness.id,
                actorName: activeOperator.name,
                actorRole: activeOperator.role,
                actionType: 'bill',
                summary: `Created ${payload.docType} ${payload.billNumber} for ${payload.customerName}`,
                targetName: payload.customerName,
                amount: netBill,
              });
              commitGuestVault(loggedVault);
              return { deductedCount: billRes.deductedCount };
            }}
            onConvertQuote={async (quote) => {
              const newBillNumber = getNextSequenceNumber(activeBills, 'bill');
              const conv = applyConvertQuoteToBill(guestVaultRef.current, {
                quote,
                newBillNumber,
              });
              const loggedVault = applyRecordActivityLog(conv.vault, {
                businessId: currentBusiness.id,
                actorName: activeOperator.name,
                actorRole: activeOperator.role,
                actionType: 'bill',
                summary: `Converted ${quote.billNumber} -> ${newBillNumber}`,
                targetName: quote.customerName,
                amount: quote.totalAmount,
              });
              commitGuestVault(loggedVault);
              return { billNumber: newBillNumber, deductedCount: conv.deductedCount };
            }}
            onDeleteBill={async (billId) => {
              const target = activeBills.find((b) => b.id === billId);
              updateGuestVault((prev) => applyDeleteBillDocument(prev, billId));
              logActivity(
                'bill',
                `Deleted ${target?.billNumber || 'bill'}`,
                target?.customerName,
                target?.totalAmount
              );
            }}
          />
            </motion.div>
          )}

          {!effectiveSecondaryRoute && effectiveMainTab === 'stock' && capabilities.showStock && (
            <motion.div
              key="tab-stock"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <StockView
            items={activeStockItems}
            onSaveItem={async (payload) => {
              updateGuestVault(
                (prev) =>
                  applySaveStockItem(prev, {
                    businessId: currentBusiness.id,
                    ...payload,
                  }).vault
              );
              logActivity(
                'stock',
                `${payload.existingId ? 'Updated' : 'Added'} stock ${payload.name} (${payload.quantity} ${payload.unit})`,
                payload.name
              );
            }}
            onDeleteItem={async (itemId) => {
              const stk = activeStockItems.find((s) => s.id === itemId);
              updateGuestVault((prev) => applyDeleteStockItem(prev, itemId));
              logActivity('stock', `Deleted stock item ${stk?.name || ''}`, stk?.name);
            }}
          />
            </motion.div>
          )}

          {!effectiveSecondaryRoute && effectiveMainTab === 'interest' && capabilities.focus === 'personal' && (
            <motion.div
              key="tab-interest"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <InterestView
                businessId={currentBusiness.id}
                accounts={scopedAccounts}
                language={language}
                activeFyId={activeFyId}
                fyLabel={fyLabel}
                onCycleFy={handleCycleFy}
                businessName={resolveWorkspaceDisplayName(currentBusiness.name, 'personal', language)}
                upiId={currentBusiness.upiId || ''}
                onOpenVoice={() => {
                  setVoicePrefillName('');
                  setVoiceCounterMode(false);
                  setVoiceModalOpen(true);
                }}
              />
            </motion.div>
          )}

          {!effectiveSecondaryRoute && effectiveMainTab === 'account-summary' && (
            <motion.div
              key="tab-account-summary"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <AccountSummaryView
                accounts={fyLedger.accounts}
                transactions={fyLedger.transactions}
                language={language}
                showBackButton={false}
                isPersonal={capabilities.focus === 'personal'}
                isAgriculture={capabilities.focus === 'mandi'}
                fyLabel={fyLabel}
                onBack={() => setMainTab('ledger')}
                onExportJson={handleExportJson}
                onExportCsv={handleExportCsv}
                onExportCompletePdf={handleExportCompletePdf}
              />
            </motion.div>
          )}

          {!effectiveSecondaryRoute && effectiveMainTab === 'more' && (
            <motion.div
              key="tab-settings"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <SettingsView
                key={currentBusiness.id}
                language={language}
                appearance={appearance}
                resolvedAppearance={resolvedAppearance}
                accentTheme={accentTheme}
                mobileNumber={mobileNumber}
                verifiedPhone={verifiedPhoneDisplay}
                backupAccountLabel={user?.email ? maskContactIdentifier(user.email) : ''}
                isBackupSignedIn={Boolean(user)}
                hasRemoteBackup={Boolean(remoteBackupMeta) || hasFirestoreBackup}
                backupBusy={backupBusy}
                lastBackupLabel={formatLastBackupLabel(getLastBackupAt(), undefined, language)}
                workspaceBadge={personaAdaptation.focusBadge}
                business={currentBusiness}
                appLockPin={appLockPin}
                isGuestMode={true}
                showBackButton={false}
                showGalla={capabilities.showGalla}
                showStock={capabilities.showStock}
                showGstBills={capabilities.showGstBills}
                showStaffAudit={capabilities.focus !== 'personal'}
                autoLockSeconds={autoLockSeconds}
                privacyCurtainEnabled={privacyCurtainEnabled}
                webAuthnSupported={webAuthnSupported}
                passkeyEnabled={passkeyEnabled}
                sunlightMode={sunlightMode}
                onToggleSunlightMode={toggleSunlightMode}
                profilePhoto={guestVault.profile.profilePhoto}
                onSaveProfilePhoto={handleSaveProfilePhoto}
                onChangeLanguage={(lang) => void handleSelectLanguage(lang)}
                onOpenCloudSync={openCloudSyncSheet}
                onBackupNow={() => void handleManualBackupNow()}
                onRestoreBackup={() => void handleManualRestoreNow()}
                onDeleteRemoteBackup={
                  remoteBackupMeta || hasFirestoreBackup
                    ? () => void handleRequestDeleteRemoteBackup()
                    : undefined
                }
                onOpenWorkspaces={() => {
                  setPersonaOnboardingStep(3);
                  setPersonaOnboardingOpen(true);
                }}
                onOpenBusinessProfile={() => setSecondaryRoute('business-profile')}
                onOpenGalla={() => {
                  if (!capabilities.showGalla) return;
                  setSecondaryRoute('galla');
                }}
                onOpenStock={() => {
                  if (!capabilities.showStock) return;
                  setSecondaryRoute(null);
                  setMainTab('stock');
                }}
                onOpenBills={() => {
                  if (!capabilities.showGstBills) return;
                  setSecondaryRoute(null);
                  setMainTab('bills');
                }}
                onOpenStaffAudit={() => setSecondaryRoute('staff-audit')}
                onOpenAccountSummary={() => {
                  setSecondaryRoute(null);
                  setMainTab('account-summary');
                  mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
                }}
                onOpenMultiDevice={() => setSecondaryRoute('multi-device')}
                onOpenHelp={() => setSecondaryRoute('help-support')}
                onOpenLegal={(tab) => {
                  setLegalModalTab(tab || 'terms');
                  setLegalModalOpen(true);
                }}
                onChangeAppearance={handleSetAppearance}
                onSelectAccentTheme={(theme) => void handleSelectAccentTheme(theme)}
                onChangeAutoLockSeconds={changeAutoLockSeconds}
                onTogglePrivacyCurtain={togglePrivacyCurtain}
                onTogglePasskey={togglePasskey}
                onGetRecoveryKey={getRecoveryKeyBase64}
                onSaveMobile={async (phone) => {
                  persistPrelogin({ mobileNumber: phone });
                  updateGuestVault((prev) =>
                    applyUpdateBusiness(
                      { ...prev, profile: { ...prev.profile, mobileNumber: phone } },
                      currentBusiness.id,
                      { phone }
                    )
                  );
                }}
                onSaveUpiId={async (upiId) => {
                  updateGuestVault((prev) =>
                    applyUpdateBusiness(prev, currentBusiness.id, { upiId })
                  );
                }}
                onSavePin={async (pin) => {
                  const hashedPin = pin ? await hashPinForUid(pin, GUEST_OWNER_ID) : '';
                  updateGuestVault((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, appLockPin: hashedPin },
                  }));
                  setPinUnlocked(true);
                }}
                onExportCsv={handleExportCsv}
                onExportJson={handleExportJson}
                onExportCompletePdf={handleExportCompletePdf}
                onExportInterestPdf={handleExportInterestPdf}
                diagnostics={unifiedPulse}
                fyLabel={fyLabel}
                onRestoreJson={handleRestoreJson}
                onClearAll={handleClearWorkspaceData}
                onDeleteAccount={handleDeleteAccount}
                onLogout={async () => {
                  if (user) {
                    await flushPendingCloudBackup(user.uid);
                  }
                  clearMemoryGoogleAccessToken();
                  setHasDriveAccessToken(false);
                  setHasFirestoreBackup(false);
                  setRemoteBackupMeta(null);
                  autoBackupReadyUidRef.current = null;
                  await performHybridSignOut().catch(() => {});
                  setSecondaryRoute(null);
                  setSelectedAccountId(null);
                  setMainTab('ledger');
                }}
              />
            </motion.div>
          )}
        </div>
      </motion.main>

      {/* Z-Axis Foreground Party Statement Sheet (Shared layoutId Morph from PartyLedgerCard) */}
      <AnimatePresence>
        {selectedAccount && (
          <div className="absolute inset-0 z-30 px-2 sm:px-4 pt-[max(8px,var(--safe-top))] pb-[max(8px,var(--safe-bottom))] flex flex-col items-center">
            <div className="w-full max-w-[560px] flex-1 min-h-0 flex flex-col">
              <PartyStatementView
              key={selectedAccount.id}
              account={selectedProjectedAccount || selectedAccount}
              allAccounts={fyLedger.accounts}
              business={currentBusiness}
              language={language}
              capabilities={capabilities}
              hideBalance={hideBalance}
              onToggleHideBalance={() => setHideBalance((v) => !v)}
              transactions={fyLedger.transactions.filter((tx) => tx.accountId === selectedAccount.id)}
              fyLabel={fyLabel}
              openingBalance={fyLedger.openingBalanceByAccountId[selectedAccount.id] || 0}
              onBack={() => setSelectedAccountId(null)}
              onOpenParchiScanner={
                capabilities.focus === 'personal' ? undefined : () => setParchiScannerOpen(true)
              }
              onAddTransaction={async (payload) => {
                const res = applyAddTransactionAtomic(guestVaultRef.current, {
                  businessId: currentBusiness.id,
                  existingAccount: selectedAccount,
                  customerName: selectedAccount.name,
                  kind: selectedAccount.kind,
                  personaContext: selectedAccount.personaContext || personaAdaptation.activeFocus,
                  direction: payload.direction,
                  amount: payload.amount,
                  note: payload.note,
                  billDate: payload.billDate,
                  billImage: payload.billImage,
                  createdByName:
                    capabilities.focus !== 'personal' && activeOperator.staffId !== 'owner'
                      ? activeOperator.name
                      : undefined,
                  createdByRole: activeOperator.role,
                  syncToGalla: capabilities.showGalla ? payload.syncToGalla : null,
                });
                const finalVault = applyRecordActivityLog(res.vault, {
                  businessId: currentBusiness.id,
                  actorName: activeOperator.name,
                  actorRole: activeOperator.role,
                  actionType: 'ledger',
                  summary: `${payload.direction === 'given' ? 'Credit' : 'Received'} ₹${payload.amount} for ${selectedAccount.name}`,
                  targetName: selectedAccount.name,
                  amount: payload.amount,
                });
                commitGuestVault(finalVault);
                showActionToast({
                  kind: 'added',
                  tx: res.tx,
                  account: res.account,
                  newBalance: res.newBalance,
                  accountCreated: false,
                });
              }}
              onUpdateTransaction={async (tx, patch) => {
                updateGuestVault((prev) =>
                  applyUpdateTransactionAtomic(prev, { tx, account: selectedAccount, patch })
                );
                logActivity(
                  'ledger',
                  `Edited ₹${patch.amount} entry for ${selectedAccount.name}`,
                  selectedAccount.name,
                  patch.amount
                );
              }}
              onDeleteTransaction={async (tx) => {
                updateGuestVault((prev) =>
                  applyDeleteTransactionAtomic(prev, { tx, account: selectedAccount })
                );
                showActionToast({
                  kind: 'deleted',
                  tx,
                  account: selectedAccount,
                });
                logActivity(
                  'ledger',
                  `Deleted ₹${tx.amount} entry for ${selectedAccount.name}`,
                  selectedAccount.name,
                  tx.amount
                );
              }}
              onUpdateAccount={async (patch) => {
                updateGuestVault((prev) => applyUpdateAccountMeta(prev, selectedAccount.id, patch));
                logActivity(
                  'account',
                  `Updated party details for ${selectedAccount.name}`,
                  selectedAccount.name
                );
              }}
              onMergeAccount={async (targetAccountId) => {
                await handleMergeAccount(selectedAccount.id, targetAccountId);
              }}
              onDeleteAccount={async () => {
                updateGuestVault((prev) =>
                  applyDeleteAccountWithTransactions(prev, selectedAccount.id)
                );
                logActivity('account', `Deleted party ${selectedAccount.name}`, selectedAccount.name);
                setSelectedAccountId(null);
              }}
              onOpenVoiceForCustomer={(name) => {
                setVoicePrefillName(name);
                setVoiceCounterMode(false);
                setVoiceModalOpen(true);
              }}
              onOpenCreateBill={(customerName, customerPhone) => {
                if (!capabilities.showGstBills) return;
                setBillDraft(null);
                setBillPrefill({ name: customerName, phone: customerPhone });
                setSelectedAccountId(null);
                setMainTab('bills');
              }}
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Z-Axis In-Place Overlay Sheet for Secondary Routes (Single Header · Zero Double Back Buttons) */}
      <AnimatePresence>
        {!selectedAccount && effectiveSecondaryRoute && (
          <motion.div
            key={`secondary-overlay-${effectiveSecondaryRoute}`}
            initial={{ opacity: 0, y: 26, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 26, scale: 0.98, transition: { duration: 0.18, ease: 'easeOut' } }}
            transition={IOS26_SPRING}
            className="absolute inset-0 z-30 px-2 sm:px-4 pt-[max(8px,var(--safe-top))] pb-[max(8px,var(--safe-bottom))] flex flex-col items-center"
          >
            <div className="w-full max-w-[680px] flex-1 min-h-0 rounded-[32px] ios-liquid-glass-thick overflow-y-auto ios-bounce-scroll no-scrollbar px-4 pt-3 pb-8">
              <div className="w-10 h-1.5 rounded-full bg-[var(--ink-muted)]/35 mx-auto mb-3" />

              {effectiveSecondaryRoute === 'galla' && capabilities.showGalla && (
                <GallaCashbookView
                  cashbookEntries={activeCashbookEntries}
                  transactions={activeTransactions}
                  bills={activeBills}
                  stockItems={activeStockItems}
                  activeOperatorName={activeOperator.name}
                  hideBalance={hideBalance}
                  onToggleHideBalance={() => setHideBalance((v) => !v)}
                  onAddEntry={async (payload) => {
                    updateGuestVault(
                      (prev) =>
                        applyAddCashbookEntry(prev, {
                          businessId: currentBusiness.id,
                          entryType: payload.entryType,
                          mode: payload.mode,
                          category: payload.category,
                          amount: payload.amount,
                          note: payload.note,
                          entryDate: payload.entryDate,
                          actorName: activeOperator.name,
                        }).vault
                    );
                    logActivity(
                      'galla',
                      `Cashbook ${payload.entryType} ₹${payload.amount} (${payload.category})`,
                      payload.category,
                      payload.amount
                    );
                  }}
                  onDeleteEntry={async (entryId) => {
                    updateGuestVault((prev) => applyDeleteCashbookEntry(prev, entryId));
                    logActivity('galla', 'Deleted cashbook entry');
                  }}
                  onBack={() => setSecondaryRoute(null)}
                />
              )}

              {effectiveSecondaryRoute === 'staff-audit' && (
                <StaffAuditView
                  uid={activeOwnerUid}
                  staffMembers={activeStaffMembers}
                  activityLogs={activeActivityLogs}
                  activeOperator={activeOperator}
                  onSwitchOperator={(op) => {
                    setActiveOperator(op);
                    logActivity('staff', `Counter switched to ${op.name} (${op.role})`, op.name);
                  }}
                  onSaveStaff={async (payload) => {
                    updateGuestVault(
                      (prev) =>
                        applySaveStaffMember(prev, {
                          businessId: currentBusiness.id,
                          ...payload,
                        }).vault
                    );
                    logActivity(
                      'staff',
                      `${payload.existingId ? 'Updated' : 'Added'} staff ${payload.name} (${payload.role})`,
                      payload.name
                    );
                  }}
                  onDeleteStaff={async (staffId) => {
                    const st = activeStaffMembers.find((s) => s.id === staffId);
                    updateGuestVault((prev) => applyDeleteStaffMember(prev, staffId));
                    if (activeOperator.staffId === staffId) {
                      setActiveOperator({ staffId: 'owner', name: 'Shop Owner', role: 'owner' });
                    }
                    logActivity('staff', `Removed staff ${st?.name || ''}`, st?.name);
                  }}
                  onBack={() => setSecondaryRoute(null)}
                />
              )}

              {effectiveSecondaryRoute === 'settings' && (
                <SettingsView
                  key={currentBusiness.id}
                  language={language}
                  appearance={appearance}
                  resolvedAppearance={resolvedAppearance}
                  accentTheme={accentTheme}
                  mobileNumber={mobileNumber}
                  verifiedPhone={verifiedPhoneDisplay}
                  backupAccountLabel={user?.email ? maskContactIdentifier(user.email) : ''}
                  isBackupSignedIn={Boolean(user)}
                  hasRemoteBackup={Boolean(remoteBackupMeta) || hasFirestoreBackup}
                  backupBusy={backupBusy}
                  lastBackupLabel={formatLastBackupLabel(getLastBackupAt(), undefined, language)}
                  workspaceBadge={personaAdaptation.focusBadge}
                  activeFocus={capabilities.focus}
                  business={currentBusiness}
                  appLockPin={appLockPin}
                  isGuestMode={true}
                  showBackButton
                  showGalla={capabilities.showGalla}
                  showStock={capabilities.showStock}
                  showGstBills={capabilities.showGstBills}
                  showStaffAudit={capabilities.focus !== 'personal'}
                  autoLockSeconds={autoLockSeconds}
                  privacyCurtainEnabled={privacyCurtainEnabled}
                  webAuthnSupported={webAuthnSupported}
                  passkeyEnabled={passkeyEnabled}
                  sunlightMode={sunlightMode}
                  onToggleSunlightMode={toggleSunlightMode}
                  profilePhoto={guestVault.profile.profilePhoto}
                  onSaveProfilePhoto={handleSaveProfilePhoto}
                  onChangeLanguage={(lang) => void handleSelectLanguage(lang)}
                  onOpenCloudSync={openCloudSyncSheet}
                  onBackupNow={() => void handleManualBackupNow()}
                  onRestoreBackup={() => void handleManualRestoreNow()}
                  onDeleteRemoteBackup={
                    remoteBackupMeta || hasFirestoreBackup
                      ? () => void handleRequestDeleteRemoteBackup()
                      : undefined
                  }
                  onOpenWorkspaces={() => {
                    setSecondaryRoute(null);
                    setPersonaOnboardingStep(3);
                    setPersonaOnboardingOpen(true);
                  }}
                  onOpenBusinessProfile={() => setSecondaryRoute('business-profile')}
                  onOpenGalla={() => {
                    if (!capabilities.showGalla) return;
                    setSecondaryRoute('galla');
                  }}
                  onOpenStock={() => {
                    if (!capabilities.showStock) return;
                    setSecondaryRoute(null);
                    setMainTab('stock');
                  }}
                  onOpenBills={() => {
                    if (!capabilities.showGstBills) return;
                    setSecondaryRoute(null);
                    setMainTab('bills');
                  }}
                  onOpenStaffAudit={() => setSecondaryRoute('staff-audit')}
                  onOpenAccountSummary={() => {
                    setSecondaryRoute(null);
                    setMainTab('account-summary');
                    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenMultiDevice={() => setSecondaryRoute('multi-device')}
                  onOpenHelp={() => setSecondaryRoute('help-support')}
                  onOpenLegal={(tab) => {
                    setLegalModalTab(tab || 'terms');
                    setLegalModalOpen(true);
                  }}
                  onBack={() => setSecondaryRoute(null)}
                  onChangeAppearance={handleSetAppearance}
                  onSelectAccentTheme={(theme) => void handleSelectAccentTheme(theme)}
                  onChangeAutoLockSeconds={changeAutoLockSeconds}
                  onTogglePrivacyCurtain={togglePrivacyCurtain}
                  onTogglePasskey={togglePasskey}
                  onGetRecoveryKey={getRecoveryKeyBase64}
                  onSaveMobile={async (phone) => {
                    persistPrelogin({ mobileNumber: phone });
                    updateGuestVault((prev) =>
                      applyUpdateBusiness(
                        { ...prev, profile: { ...prev.profile, mobileNumber: phone } },
                        currentBusiness.id,
                        { phone }
                      )
                    );
                  }}
                  onSaveUpiId={async (upiId) => {
                    updateGuestVault((prev) =>
                      applyUpdateBusiness(prev, currentBusiness.id, { upiId })
                    );
                  }}
                  onSavePin={async (pin) => {
                    const hashedPin = pin ? await hashPinForUid(pin, GUEST_OWNER_ID) : '';
                    updateGuestVault((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, appLockPin: hashedPin },
                    }));
                    setPinUnlocked(true);
                  }}
                  onExportCsv={handleExportCsv}
                  onExportJson={handleExportJson}
                  onExportCompletePdf={handleExportCompletePdf}
                  onExportInterestPdf={handleExportInterestPdf}
                  diagnostics={unifiedPulse}
                  fyLabel={fyLabel}
                  onRestoreJson={handleRestoreJson}
                  onClearAll={handleClearWorkspaceData}
                  onDeleteAccount={handleDeleteAccount}
                  onLogout={async () => {
                    if (user) {
                      await flushPendingCloudBackup(user.uid);
                    }
                    clearMemoryGoogleAccessToken();
                    setHasDriveAccessToken(false);
                    setHasFirestoreBackup(false);
                    setRemoteBackupMeta(null);
                    autoBackupReadyUidRef.current = null;
                    await performHybridSignOut().catch(() => {});
                    setSecondaryRoute(null);
                    setSelectedAccountId(null);
                  }}
                />
              )}

              {effectiveSecondaryRoute === 'business-profile' && (
                <BusinessProfileView
                  key={currentBusiness.id}
                  business={currentBusiness}
                  language={language}
                  isPersonal={capabilities.focus === 'personal'}
                  isAgriculture={capabilities.focus === 'mandi'}
                  canDeleteBusiness={activeBusinesses.length > 1}
                  onBack={() => setSecondaryRoute(null)}
                  onSave={async (patch) => {
                    updateGuestVault((prev) =>
                      applyUpdateBusiness(prev, currentBusiness.id, patch)
                    );
                    logActivity(
                      'account',
                      'Updated profile',
                      patch.name || currentBusiness.name
                    );
                  }}
                  onDeleteBusiness={async () => {
                    updateGuestVault((prev) => applyDeleteBusinessCascade(prev, currentBusiness.id));
                    setSelectedAccountId(null);
                    setSecondaryRoute(null);
                  }}
                />
              )}

              {effectiveSecondaryRoute === 'multi-device' && (
                <MultiDeviceView
                  verifiedPhone={verifiedPhoneDisplay}
                  mobileNumber={mobileNumber}
                  isBackupSignedIn={Boolean(user)}
                  lastBackupLabel={formatLastBackupLabel(getLastBackupAt(), undefined, language)}
                  language={language}
                  onOpenCloudSync={openCloudSyncSheet}
                  onBackupNow={() => void handleManualBackupNow()}
                  onRestoreBackup={() => void handleManualRestoreNow()}
                  onBack={() => setSecondaryRoute(null)}
                />
              )}

              {effectiveSecondaryRoute === 'help-support' && (
                <HelpSupportView
                  language={language}
                  diagnostics={unifiedPulse}
                  fyLabel={fyLabel}
                  onExportCompletePdf={handleExportCompletePdf}
                  onBack={() => setSecondaryRoute(null)}
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Back-to-Top Capsule Pill */}
      <AnimatePresence>
        {!hasForegroundOverlay &&
          !personaOnboardingOpen &&
          !searchOpen &&
          !voiceModalOpen &&
          !isKeyboardOpen &&
          spatialMotion.showScrollToTop && (
            <motion.button
              key="floating-back-to-top"
              type="button"
              initial={{ opacity: 0, y: 14, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.92 }}
              transition={IOS26_SPRING}
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                haptics.tap();
                handleBackToTop();
              }}
              aria-label={language === 'hi' ? 'सबसे ऊपर जाएं' : 'Back to top'}
              className="no-print absolute bottom-[88px] right-4 z-20 min-h-[38px] px-3 rounded-full ios-glass-thick text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1 shadow-lg will-change-transform"
            >
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{language === 'hi' ? 'ऊपर' : 'Top'}</span>
            </motion.button>
          )}
      </AnimatePresence>

      {/* YouTube-Style Auto-Hide Bottom Navigation Dock */}
      {!hasForegroundOverlay && !personaOnboardingOpen && (
        <BottomSpatialDock
          activeDestination={activeDockDestination}
          voiceModalOpen={voiceModalOpen}
          isDockVisible={!searchOpen && !isKeyboardOpen}
          isScrollVisible={spatialMotion.isHeaderVisible}
          capabilities={capabilities}
          language={language}
          onSelectHome={() => navigateMainTab('ledger')}
          onSelectBills={() => {
            if (capabilities.focus === 'personal') {
              navigateMainTab('interest');
              return;
            }
            if (capabilities.focus === 'mandi') {
              navigateMainTab('labour');
              return;
            }
            if (!capabilities.showGstBills) {
              navigateMainTab('account-summary');
              return;
            }
            navigateMainTab('bills');
          }}
          onOpenVoice={() => {
            setVoicePrefillName('');
            setVoiceCounterMode(false);
            setVoiceModalOpen(true);
          }}
          onSelectOverdue={() => navigateMainTab('collection')}
          onSelectSettings={() => navigateMainTab('more')}
        />
      )}
      </div>

      {/* Optional Gmail Backup Sign-In Modal */}
      <CloudSyncModal
        open={syncSheetOpen}
        onClose={() => setSyncSheetOpen(false)}
        language={language}
        authBusy={authBusy}
        authError={authError}
        syncSuccessMsg={syncSuccessMsg}
        hasGuestRecords={hasGuestRecordsToSync(guestVault)}
        activeAccountsCount={activeAccounts.length}
        activeTransactionsCount={activeTransactions.length}
        activeBillsCount={activeBills.length}
        syncEmailInput={syncEmailInput}
        onChangeSyncEmailInput={setSyncEmailInput}
        emailLinkSentTo={emailLinkSentTo}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onSendEmailLink={(email) => void handleSendEmailLink(email)}
        emailConfirmPrompt={emailConfirmPrompt}
        onCloseEmailConfirm={() => setEmailConfirmPrompt(false)}
        emailConfirmInput={emailConfirmInput}
        onChangeEmailConfirmInput={setEmailConfirmInput}
        onConfirmCrossBrowserEmailLink={() => void handleConfirmCrossBrowserEmailLink()}
        onOpenLegal={(tab) => {
          setLegalModalTab(tab || 'terms');
          setLegalModalOpen(true);
        }}
      />

      {/* Notifications Drawer */}
      <NotificationsDrawer
        open={notifOpen}
        items={notifications}
        language={language}
        onClose={() => setNotifOpen(false)}
        onToggleRead={(id) => updateNotifPref(id, { read: true })}
        onToggleFav={(id) => updateNotifPref(id, { fav: !notifPrefs[id]?.fav })}
        onTriggerAction={(target) => {
          if (target === 'collection') {
            setSecondaryRoute(null);
            setSelectedAccountId(null);
            setMainTab('collection');
          } else if (target === 'galla' && capabilities.showGalla) {
            setSelectedAccountId(null);
            setSecondaryRoute('galla');
          } else if (target === 'parchi' && capabilities.focus !== 'personal') {
            setParchiScannerOpen(true);
          } else if (target === 'theme' || target === 'upi') {
            setSelectedAccountId(null);
            setSecondaryRoute('settings');
          } else if (target === 'voice') {
            setVoicePrefillName('');
            setVoiceCounterMode(false);
            setVoiceModalOpen(true);
          }
        }}
      />

      {/* Switcher & Daily Summary Modals */}
      <SecondaryModals
        bizSwitcherOpen={bizSwitcherOpen}
        onCloseBizSwitcher={() => setBizSwitcherOpen(false)}
        activeBusinesses={activeBusinesses}
        currentBusiness={currentBusiness}
        onSwitchBusiness={(id) => void handleSwitchBusiness(id)}
        newBizName={newBizName}
        onChangeNewBizName={setNewBizName}
        creatingBiz={creatingBiz}
        onCreateExtraBusiness={() => void handleCreateExtraBusiness()}
        focusBadge={personaAdaptation.focusBadge}
        activeFocus={capabilities.focus}
        onOpenBusinessModes={() => {
          setBizSwitcherOpen(false);
          setPersonaOnboardingStep(3);
          setPersonaOnboardingOpen(true);
        }}
        dailySummaryOpen={dailySummaryOpen}
        onCloseDailySummary={closeDailyMunimSummary}
        dailyStats={dailyStats}
        cashDrawerBalance={gallaPulse.cashDrawerBalance}
        language={language}
        onNavigateCollection={() => {
          closeDailyMunimSummary();
          setSecondaryRoute(null);
          setSelectedAccountId(null);
          setMainTab('collection');
        }}
        onNavigateStock={() => {
          closeDailyMunimSummary();
          setSecondaryRoute(null);
          setSelectedAccountId(null);
          setMainTab('stock');
        }}
      />

      {/* Aperture Iris Spatial Voice & Hands-Free Counter Modal */}
      <VoiceMunimSheet
        open={voiceModalOpen}
        language={language}
        accounts={scopedAccounts}
        stockNames={capabilities.showStock ? activeStockItems.map((s) => s.name) : []}
        business={currentBusiness}
        prefillCustomerName={voicePrefillName}
        initialCounterMode={voiceCounterMode}
        personaAdaptation={personaAdaptation}
        activeTabContext={activeVoiceContext}
        allowBills={capabilities.showGstBills}
        onClose={() => {
          setVoiceModalOpen(false);
          setVoiceCounterMode(false);
        }}
        onOpenAccount={(acc) => {
          setSecondaryRoute(null);
          setMainTab('ledger');
          setSelectedAccountId(acc.id);
        }}
        onOpenDailySummary={openDailyMunimSummary}
        onSaveEntry={handleVoiceSave}
        onUndoQueueItem={handleUndoVoiceQueueItem}
        onCreateBillFromVoice={(draft) => {
          if (!capabilities.showGstBills) return;
          setVoiceModalOpen(false);
          setVoiceCounterMode(false);
          setBillPrefill(null);
          setBillDraft({
            customerName: draft.customerName,
            items: draft.items,
            paymentStatus: draft.paymentStatus,
          });
          setSecondaryRoute(null);
          setSelectedAccountId(null);
          setMainTab('bills');
        }}
        onInterestLoanSaved={() => {
          setSecondaryRoute(null);
          setSelectedAccountId(null);
          if (capabilities.focus === 'personal') {
            setMainTab('interest');
          }
        }}
        onAgriEntrySaved={(target) => {
          setSecondaryRoute(null);
          setSelectedAccountId(null);
          if (capabilities.focus === 'mandi') {
            if (target === 'labour') setMainTab('labour');
            else if (target === 'dealers') setMainTab('collection');
            else setMainTab('ledger');
          }
        }}
      />

      {/* First-Time Greeting, Optional Gmail Backup & Workspace Setup */}
      {personaOnboardingOpen && (
        <PersonaOnboardingSheet
          initialPrefs={personaPrefs}
          initialStep={personaOnboardingStep}
          language={language}
          isSignedIn={Boolean(user) && !authError}
          verifiedIdentity={verifiedPhoneDisplay}
          authBusy={authBusy}
          authError={authError}
          emailLinkSentTo={emailLinkSentTo}
          onGoogleSignIn={handleGoogleSignIn}
          onSendEmailLink={handleSendEmailLink}
          onComplete={(nextPrefs) => {
            const saved = savePersonaPrefs(nextPrefs);
            setPersonaPrefs(saved);
            setPersonaOnboardingOpen(false);
            const nextCaps = getPersonaCapabilities(saved.activeFocus, language);
            if (!nextCaps.showGstBills && mainTab === 'bills') setMainTab('ledger');
            if (!nextCaps.showStock && mainTab === 'stock') setMainTab('ledger');
            if (nextCaps.focus !== 'personal' && mainTab === 'interest') setMainTab('ledger');
            if (nextCaps.focus !== 'mandi' && mainTab === 'labour') setMainTab('ledger');
            if (!nextCaps.showGalla && secondaryRoute === 'galla') setSecondaryRoute(null);
            setSelectedAccountId(null);
          }}
        />
      )}

      {/* Receipt Scanner Modal */}
      <ParchiScannerModal
        open={parchiScannerOpen}
        onClose={() => setParchiScannerOpen(false)}
        accounts={scopedAccounts}
        onPostToKhata={async (payload) => {
          const match =
            scopedAccounts.find(
              (a) =>
                a.name.trim().toLowerCase() === payload.customerName.trim().toLowerCase() ||
                (payload.phone && a.phone === payload.phone)
            ) ||
            activeAccounts.find(
              (a) =>
                a.name.trim().toLowerCase() === payload.customerName.trim().toLowerCase() ||
                (payload.phone && a.phone === payload.phone)
            );
          const res = applyAddTransactionAtomic(guestVaultRef.current, {
            businessId: currentBusiness.id,
            existingAccount: match || null,
            customerName: payload.customerName,
            kind: match?.kind || 'customer',
            personaContext: match?.personaContext || personaAdaptation.activeFocus,
            direction: payload.direction,
            amount: payload.amount,
            note: payload.note || '',
            billDate: payload.billDate,
            billImage: payload.billImage,
            createdByName:
              capabilities.focus !== 'personal' && activeOperator.staffId !== 'owner'
                ? activeOperator.name
                : undefined,
            createdByRole: activeOperator.role,
          });
          let nextVault = res.vault;
          if (!match && payload.phone) {
            nextVault = applyUpdateAccountMeta(nextVault, res.accountId, {
              phone: payload.phone,
            });
          }
          const logged = applyRecordActivityLog(nextVault, {
            businessId: currentBusiness.id,
            actorName: activeOperator.name,
            actorRole: activeOperator.role,
            actionType: 'ledger',
            summary: `Scanned Receipt ₹${payload.amount} for ${payload.customerName}`,
            targetName: payload.customerName,
            amount: payload.amount,
          });
          commitGuestVault(logged);
          showActionToast({
            kind: 'added',
            tx: res.tx,
            account: res.account,
            newBalance: res.newBalance,
            accountCreated: res.accountCreated,
          });
          setParchiScannerOpen(false);
          setSecondaryRoute(null);
          setMainTab('ledger');
          setSelectedAccountId(res.accountId);
        }}
        onCreateBillFromScan={(draft) => {
          if (!capabilities.showGstBills) return;
          setParchiScannerOpen(false);
          setBillPrefill(null);
          setBillDraft({
            customerName: draft.customerName,
            customerPhone: draft.customerPhone,
            items: draft.items,
            paymentStatus: draft.paymentStatus,
            notes: draft.notes,
          });
          setSecondaryRoute(null);
          setSelectedAccountId(null);
          setMainTab('bills');
        }}
        onRestockItems={
          capabilities.showStock
            ? async (scannedItems) => {
                if (scannedItems.length === 0) return;
                updateGuestVault((prev) => {
                  let nextVault = prev;
                  for (const item of scannedItems) {
                    const existing = nextVault.stockItems.find(
                      (s) =>
                        s.businessId === currentBusiness.id &&
                        s.name.trim().toLowerCase() === item.name.trim().toLowerCase()
                    );
                    nextVault = applySaveStockItem(nextVault, {
                      businessId: currentBusiness.id,
                      existingId: existing?.id,
                      name: existing?.name || item.name,
                      unit: existing?.unit || item.unit || 'pcs',
                      salePrice: existing?.salePrice || item.price,
                      purchasePrice: item.price > 0 ? item.price : existing?.purchasePrice || 0,
                      quantity: (existing?.quantity || 0) + item.quantity,
                      lowStockThreshold: existing?.lowStockThreshold ?? 5,
                    }).vault;
                  }
                  return applyRecordActivityLog(nextVault, {
                    businessId: currentBusiness.id,
                    actorName: activeOperator.name,
                    actorRole: activeOperator.role,
                    actionType: 'stock',
                    summary: `Restocked ${scannedItems.length} item${scannedItems.length === 1 ? '' : 's'} from scanned receipt`,
                    targetName: scannedItems[0]?.name || 'Stock',
                  });
                });
              }
            : undefined
        }
      />

      {/* Backup Confirmation Dialog (Overwrite / Merge vs Replace / Delete) */}
      {backupConfirmModal && (
        <>
          <div
            onClick={() => setBackupConfirmModal(null)}
            className="fixed inset-0 z-[74] ios-glass-scrim"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={language === 'hi' ? 'बैकअप पुष्टि' : 'Backup Confirmation'}
            className="fixed inset-0 z-[75] pointer-events-none flex items-center justify-center p-4"
          >
            <div className="pointer-events-auto w-full max-w-sm rounded-[32px] ios-glass-sheet p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[var(--brand-tint)] text-[var(--brand-accent)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
                  {backupConfirmModal.kind === 'signin-conflict'
                    ? language === 'hi'
                      ? 'पुराना बैकअप मिला'
                      : 'Backup Found'
                    : backupConfirmModal.kind === 'overwrite-remote'
                      ? language === 'hi'
                        ? 'पुराना बैकअप बदलें?'
                        : 'Update Saved Backup?'
                      : backupConfirmModal.kind === 'restore-replace'
                        ? language === 'hi'
                          ? 'बैकअप वापस लाएं?'
                          : 'Restore Backup?'
                        : language === 'hi'
                          ? 'बैकअप हटाएं?'
                          : 'Delete Saved Backup?'}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-1 leading-relaxed">
                  {backupConfirmModal.kind === 'signin-conflict'
                    ? language === 'hi'
                      ? `आपके फोन में (${countBackupRecords(backupConfirmModal.localSnapshot).total}) और Gmail बैकअप में (${countBackupRecords(backupConfirmModal.remoteSnapshot).total}) एंट्री मिली हैं।`
                      : `Found ${countBackupRecords(backupConfirmModal.localSnapshot).total} records on this phone and ${countBackupRecords(backupConfirmModal.remoteSnapshot).total} records in your Gmail backup.`
                    : backupConfirmModal.kind === 'overwrite-remote'
                      ? language === 'hi'
                        ? 'क्या आप अपने Gmail खाते में मौजूद पुराने बैकअप को नए डेटा से अपडेट करना चाहते हैं?'
                        : 'Replace the existing backup in your Gmail account with your current phone data?'
                      : backupConfirmModal.kind === 'restore-replace'
                        ? language === 'hi'
                          ? `बैकअप में ${countBackupRecords(backupConfirmModal.remoteSnapshot).total} एंट्री हैं। मौजूदा डेटा के साथ जोड़ें या बदलें?`
                          : `This backup has ${countBackupRecords(backupConfirmModal.remoteSnapshot).total} records. Merge with current data or replace it?`
                        : language === 'hi'
                          ? 'क्या आप Gmail खाते से सेव किया गया बैकअप हटाना चाहते हैं? फोन का डेटा सुरक्षित रहेगा।'
                          : 'Remove the saved backup from your Gmail account? Data on this phone will stay intact.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {backupConfirmModal.kind === 'signin-conflict' && (
                <>
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => void handleConfirmBackupModal('merge')}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold"
                  >
                    {language === 'hi' ? 'दोनों जोड़ें (Merge)' : 'Merge Both (Recommended)'}
                  </button>
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => void handleConfirmBackupModal('use-remote')}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-bold text-[var(--ink)]"
                  >
                    {language === 'hi' ? 'पुराना बैकअप लाएं' : 'Use Gmail Backup'}
                  </button>
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => void handleConfirmBackupModal('use-local')}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-bold text-[var(--ink)]"
                  >
                    {language === 'hi' ? 'फोन वाला डेटा रखें' : 'Keep Phone Data'}
                  </button>
                </>
              )}

              {backupConfirmModal.kind === 'restore-replace' && (
                <>
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => void handleConfirmBackupModal('merge')}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold"
                  >
                    {language === 'hi' ? 'मौजूदा में जोड़ें (Merge)' : 'Merge with Current Data'}
                  </button>
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => void handleConfirmBackupModal('use-remote')}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-bold text-[var(--ink)]"
                  >
                    {language === 'hi' ? 'पूरी तरह बदलें' : 'Replace Phone Data'}
                  </button>
                </>
              )}

              {(backupConfirmModal.kind === 'overwrite-remote' ||
                backupConfirmModal.kind === 'delete-remote') && (
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void handleConfirmBackupModal('confirm')}
                  className={`w-full min-h-[44px] rounded-2xl text-xs font-extrabold ${
                    backupConfirmModal.kind === 'delete-remote'
                      ? 'bg-[var(--credit-red)] text-white'
                      : 'bg-[var(--brand)] text-[var(--brand-fg)]'
                  }`}
                >
                  {copy.confirm}
                </button>
              )}

              <button
                type="button"
                onClick={() => setBackupConfirmModal(null)}
                className="w-full min-h-[42px] rounded-2xl text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                {copy.cancel}
              </button>
            </div>
          </div>
          </div>
        </>
      )}

      {/* Global Terms of Service & Privacy Policy Modal */}
      <TermsAndPrivacyModal
        open={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        initialTab={legalModalTab}
      />

      {/* Privacy Curtain Veil */}
      {privacyCurtainVisible && (
        <>
          <div className="fixed inset-0 z-[74] ios-glass-scrim" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Screen Protected"
            className="fixed inset-0 z-[75] pointer-events-none flex flex-col items-center justify-center p-6"
          >
            <div className="pointer-events-auto w-full max-w-xs rounded-[32px] ios-glass-sheet p-6 text-center space-y-4">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--brand-tint)] text-[var(--brand-accent)] flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                Screen Protected
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                {resolveWorkspaceDisplayName(currentBusiness.name, capabilities.focus, language)}{' '}
                ledger balances are hidden while tab is inactive.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                dismissPrivacyCurtain();
              }}
              className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-sm font-extrabold tactile-key-primary active:scale-95 transition"
            >
              Tap to Resume
            </button>
          </div>
          </div>
        </>
      )}
    </div>
  );
}

const emptySubscribe = () => () => {};

export const BolBahiApp: React.FC = () => {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <div
        suppressHydrationWarning
        className="w-full lg:max-w-[1200px] mx-auto min-h-[100dvh] h-[100dvh] overflow-hidden lg:shadow-2xl spatial-shell-bg native-app-shell"
      />
    );
  }

  return (
    <ErrorBoundary>
      <BolBahiAppInner />
    </ErrorBoundary>
  );
};
