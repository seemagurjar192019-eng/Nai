import type {
  AccountKind,
  ActivityActionType,
  ActivityLog,
  AppearanceMode,
  BillDocType,
  BillDocument,
  BillLineItem,
  BillPaymentStatus,
  BillTemplateId,
  Business,
  CashbookEntry,
  CashbookEntryType,
  CashbookMode,
  LanguageCode,
  LedgerAccount,
  LedgerTransaction,
  PartyTag,
  PersonaContext,
  StaffMember,
  StaffRole,
  StockItem,
  TxDirection,
} from './types';
import { getLocalDateKey } from './i18n';
import { DEFAULT_STARTER_PROFILE_NAME, isGenericProfileName } from './persona';
import { decryptString, encryptString, isEncryptedEnvelope } from './e2ee';
import { validateSafeBackupJson } from './security';
import {
  emitStorageWarning,
  idbDeleteVaultString,
  idbGetVaultString,
  idbSetVaultString,
} from './idb-vault';

import { sanitizeAvatarDataUrl } from './ux-helpers';
import { trackFunnelEvent } from './funnel';
export const GUEST_VAULT_STORAGE_KEY = 'ucred_guest_vault_v1';
export const GUEST_ENCRYPTED_VAULT_KEY = 'ucred_guest_vault_enc_v1';
export const GUEST_OWNER_ID = 'guest';
export const DEFAULT_GUEST_BUSINESS_ID = 'guest_biz_1';

export interface GuestProfileState {
  mobileNumber: string;
  language: LanguageCode;
  appearance: AppearanceMode;
  activeBusinessId: string;
  appLockPin: string;
  profilePhoto?: string;
}

export interface GuestVaultState {
  version: 1;
  profile: GuestProfileState;
  businesses: Business[];
  accounts: LedgerAccount[];
  transactions: LedgerTransaction[];
  bills: BillDocument[];
  stockItems: StockItem[];
  cashbookEntries: CashbookEntry[];
  staffMembers: StaffMember[];
  activityLogs: ActivityLog[];
}

function makeGuestId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function clampStr(val: string | undefined | null, maxLen: number): string {
  return String(val || '').trim().slice(0, maxLen);
}

export function createStarterGuestBusiness(name = DEFAULT_STARTER_PROFILE_NAME): Business {
  return {
    id: DEFAULT_GUEST_BUSINESS_ID,
    ownerId: GUEST_OWNER_ID,
    name: clampStr(name, 120) || DEFAULT_STARTER_PROFILE_NAME,
    phone: '',
    gstNumber: '',
    businessType: 'Personal',
    category: 'Personal',
    address: '',
    email: '',
    about: '',
    upiId: '',
  };
}

function normalizeAppearance(
  raw: unknown,
  fallback?: unknown
): AppearanceMode {
  if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  if (fallback === 'dark' || fallback === 'light' || fallback === 'system') return fallback;
  return 'system';
}

export function createInitialGuestVault(
  prelogin?: Partial<Pick<GuestProfileState, 'language' | 'appearance' | 'mobileNumber'>>
): GuestVaultState {
  const starter = createStarterGuestBusiness(DEFAULT_STARTER_PROFILE_NAME);
  return {
    version: 1,
    profile: {
      mobileNumber: clampStr(prelogin?.mobileNumber, 20),
      language: prelogin?.language || 'en',
      appearance: normalizeAppearance(prelogin?.appearance),
      activeBusinessId: starter.id,
      appLockPin: '',
    },
    businesses: [starter],
    accounts: [],
    transactions: [],
    bills: [],
    stockItems: [],
    cashbookEntries: [],
    staffMembers: [],
    activityLogs: [],
  };
}

let inMemoryFallbackVault: GuestVaultState | null = null;

export function loadGuestVault(
  prelogin?: Partial<Pick<GuestProfileState, 'language' | 'appearance' | 'mobileNumber'>>
): GuestVaultState {
  if (typeof window === 'undefined') {
    if (!inMemoryFallbackVault) inMemoryFallbackVault = createInitialGuestVault(prelogin);
    return inMemoryFallbackVault;
  }
  try {
    const raw = window.localStorage.getItem(GUEST_VAULT_STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialGuestVault(prelogin);
      window.localStorage.setItem(GUEST_VAULT_STORAGE_KEY, JSON.stringify(fresh));
      inMemoryFallbackVault = fresh;
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<GuestVaultState>;
    const businesses =
      Array.isArray(parsed.businesses) && parsed.businesses.length > 0
        ? parsed.businesses
        : [createStarterGuestBusiness(DEFAULT_STARTER_PROFILE_NAME)];
    const activeId =
      parsed.profile?.activeBusinessId &&
      businesses.some((b) => b.id === parsed.profile?.activeBusinessId)
        ? parsed.profile.activeBusinessId
        : businesses[0].id;
    const normalized: GuestVaultState = {
      version: 1,
      profile: {
        mobileNumber: clampStr(parsed.profile?.mobileNumber ?? prelogin?.mobileNumber, 20),
        language: parsed.profile?.language || prelogin?.language || 'en',
        appearance: normalizeAppearance(parsed.profile?.appearance, prelogin?.appearance),
        activeBusinessId: activeId,
        appLockPin: clampStr(parsed.profile?.appLockPin, 128),
        ...(sanitizeAvatarDataUrl(parsed.profile?.profilePhoto)
          ? { profilePhoto: sanitizeAvatarDataUrl(parsed.profile?.profilePhoto) }
          : {}),
      },
      businesses: businesses.map((b) => ({
        ...b,
        ...(sanitizeAvatarDataUrl(b.logoImage)
          ? { logoImage: sanitizeAvatarDataUrl(b.logoImage) }
          : {}),
      })),
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      bills: Array.isArray(parsed.bills) ? parsed.bills : [],
      stockItems: Array.isArray(parsed.stockItems) ? parsed.stockItems : [],
      cashbookEntries: Array.isArray(parsed.cashbookEntries) ? parsed.cashbookEntries : [],
      staffMembers: Array.isArray(parsed.staffMembers) ? parsed.staffMembers : [],
      activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
    };
    inMemoryFallbackVault = normalized;
    return normalized;
  } catch {
    if (!inMemoryFallbackVault) inMemoryFallbackVault = createInitialGuestVault(prelogin);
    return inMemoryFallbackVault;
  }
}

export function saveGuestVault(vault: GuestVaultState): GuestVaultState {
  inMemoryFallbackVault = vault;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GUEST_VAULT_STORAGE_KEY, JSON.stringify(vault));
    } catch {
      // Ignore quota errors cleanly and rely on in-memory vault
    }
  }
  return vault;
}

function normalizeGuestVault(
  parsed: Partial<GuestVaultState> | null | undefined,
  prelogin?: Partial<Pick<GuestProfileState, 'language' | 'appearance' | 'mobileNumber'>>
): GuestVaultState {
  const businesses =
    Array.isArray(parsed?.businesses) && parsed.businesses.length > 0
      ? parsed.businesses
      : [createStarterGuestBusiness(DEFAULT_STARTER_PROFILE_NAME)];
  const activeId =
    parsed?.profile?.activeBusinessId &&
    businesses.some((b) => b.id === parsed.profile?.activeBusinessId)
      ? parsed.profile.activeBusinessId
      : businesses[0].id;
  return {
    version: 1,
    profile: {
      mobileNumber: clampStr(parsed?.profile?.mobileNumber ?? prelogin?.mobileNumber, 20),
      language: parsed?.profile?.language || prelogin?.language || 'en',
      appearance: normalizeAppearance(parsed?.profile?.appearance, prelogin?.appearance),
      activeBusinessId: activeId,
      appLockPin: clampStr(parsed?.profile?.appLockPin, 128),
      ...(sanitizeAvatarDataUrl(parsed?.profile?.profilePhoto)
        ? { profilePhoto: sanitizeAvatarDataUrl(parsed?.profile?.profilePhoto) }
        : {}),
    },
    businesses: businesses.map((b) => ({
      ...b,
      ...(sanitizeAvatarDataUrl(b.logoImage)
        ? { logoImage: sanitizeAvatarDataUrl(b.logoImage) }
        : {}),
    })),
    accounts: Array.isArray(parsed?.accounts) ? parsed.accounts : [],
    transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
    bills: Array.isArray(parsed?.bills) ? parsed.bills : [],
    stockItems: Array.isArray(parsed?.stockItems) ? parsed.stockItems : [],
    cashbookEntries: Array.isArray(parsed?.cashbookEntries) ? parsed.cashbookEntries : [],
    staffMembers: Array.isArray(parsed?.staffMembers) ? parsed.staffMembers : [],
    activityLogs: Array.isArray(parsed?.activityLogs) ? parsed.activityLogs.slice(0, 200) : [],
  };
}

export async function loadEncryptedGuestVault(
  dek: CryptoKey | null,
  prelogin?: Partial<Pick<GuestProfileState, 'language' | 'appearance' | 'mobileNumber'>>
): Promise<GuestVaultState> {
  if (typeof window === 'undefined') {
    if (!inMemoryFallbackVault) inMemoryFallbackVault = createInitialGuestVault(prelogin);
    return inMemoryFallbackVault;
  }
  try {
    // 1. Prefer IndexedDB encrypted vault (eliminates 5MB localStorage ceiling)
    const idbEncRaw = await idbGetVaultString(GUEST_ENCRYPTED_VAULT_KEY);
    if (idbEncRaw) {
      const jsonStr = isEncryptedEnvelope(idbEncRaw)
        ? await decryptString(dek, idbEncRaw)
        : idbEncRaw;
      const normalized = normalizeGuestVault(
        JSON.parse(jsonStr) as Partial<GuestVaultState>,
        prelogin
      );
      inMemoryFallbackVault = normalized;
      if (dek && !isEncryptedEnvelope(idbEncRaw)) {
        await saveEncryptedGuestVault(dek, normalized);
      }
      return normalized;
    }

    const idbLegacyRaw = await idbGetVaultString(GUEST_VAULT_STORAGE_KEY);
    if (idbLegacyRaw) {
      const normalized = normalizeGuestVault(
        JSON.parse(idbLegacyRaw) as Partial<GuestVaultState>,
        prelogin
      );
      inMemoryFallbackVault = normalized;
      if (dek) {
        await saveEncryptedGuestVault(dek, normalized);
      }
      return normalized;
    }

    // 2. Migrate transparently from legacy localStorage entries
    const encRaw = window.localStorage.getItem(GUEST_ENCRYPTED_VAULT_KEY);
    if (encRaw) {
      const jsonStr = isEncryptedEnvelope(encRaw) ? await decryptString(dek, encRaw) : encRaw;
      const normalized = normalizeGuestVault(
        JSON.parse(jsonStr) as Partial<GuestVaultState>,
        prelogin
      );
      inMemoryFallbackVault = normalized;
      await saveEncryptedGuestVault(dek, normalized);
      return normalized;
    }

    const legacyRaw = window.localStorage.getItem(GUEST_VAULT_STORAGE_KEY);
    if (legacyRaw) {
      const normalized = normalizeGuestVault(
        JSON.parse(legacyRaw) as Partial<GuestVaultState>,
        prelogin
      );
      inMemoryFallbackVault = normalized;
      await saveEncryptedGuestVault(dek, normalized);
      return normalized;
    }

    const fresh = createInitialGuestVault(prelogin);
    inMemoryFallbackVault = fresh;
    if (dek) {
      await saveEncryptedGuestVault(dek, fresh);
    }
    return fresh;
  } catch {
    const fallback = inMemoryFallbackVault || createInitialGuestVault(prelogin);
    inMemoryFallbackVault = fallback;
    return fallback;
  }
}

export async function saveEncryptedGuestVault(
  dek: CryptoKey | null,
  vault: GuestVaultState
): Promise<GuestVaultState> {
  inMemoryFallbackVault = vault;
  if (typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(vault);
      const keyToWrite = dek ? GUEST_ENCRYPTED_VAULT_KEY : GUEST_VAULT_STORAGE_KEY;
      const payloadToWrite = dek ? await encryptString(dek, serialized) : serialized;

      // Primary persistence in IndexedDB
      const idbOk = await idbSetVaultString(keyToWrite, payloadToWrite);

      // Keep localStorage synced only while small (< 2MB) to avoid QuotaExceeded errors
      if (payloadToWrite.length < 2_000_000) {
        try {
          if (dek) {
            window.localStorage.setItem(GUEST_ENCRYPTED_VAULT_KEY, payloadToWrite);
            window.localStorage.removeItem(GUEST_VAULT_STORAGE_KEY);
          } else {
            window.localStorage.setItem(GUEST_VAULT_STORAGE_KEY, payloadToWrite);
          }
        } catch (lsErr) {
          if (!idbOk) {
            emitStorageWarning({
              reason: lsErr instanceof Error && lsErr.name === 'QuotaExceededError' ? 'quota' : 'write-failed',
              message: 'Local storage is nearly full. Export a JSON backup in Settings to avoid losing data.',
            });
          }
        }
      } else {
        // Vault exceeds safe localStorage budget; remove stale localStorage copy once IDB succeeds
        if (idbOk) {
          window.localStorage.removeItem(GUEST_ENCRYPTED_VAULT_KEY);
          window.localStorage.removeItem(GUEST_VAULT_STORAGE_KEY);
        } else {
          emitStorageWarning({
            reason: 'quota',
            message: 'Vault size exceeded browser localStorage limit and IndexedDB write failed. Please export backup.',
          });
        }
      }
    } catch (err) {
      emitStorageWarning({
        reason: err instanceof Error && err.name === 'QuotaExceededError' ? 'quota' : 'write-failed',
        message: 'Could not persist vault changes safely. Export a JSON backup now.',
      });
    }
  }
  return vault;
}

export function clearGuestVault(): void {
  inMemoryFallbackVault = null;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(GUEST_VAULT_STORAGE_KEY);
      window.localStorage.removeItem(GUEST_ENCRYPTED_VAULT_KEY);
    } catch {
      // Ignore removal error
    }
    void idbDeleteVaultString(GUEST_VAULT_STORAGE_KEY);
    void idbDeleteVaultString(GUEST_ENCRYPTED_VAULT_KEY);
  }
}

export async function clearGuestVaultAsync(): Promise<void> {
  inMemoryFallbackVault = null;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(GUEST_VAULT_STORAGE_KEY);
      window.localStorage.removeItem(GUEST_ENCRYPTED_VAULT_KEY);
    } catch {
      // Ignore removal error
    }
    await Promise.all([
      idbDeleteVaultString(GUEST_VAULT_STORAGE_KEY),
      idbDeleteVaultString(GUEST_ENCRYPTED_VAULT_KEY),
    ]);
  }
}

export function hasGuestRecordsToSync(vault: GuestVaultState | null | undefined): boolean {
  if (!vault) return false;
  if (
    vault.accounts.length > 0 ||
    vault.transactions.length > 0 ||
    vault.bills.length > 0 ||
    vault.stockItems.length > 0 ||
    vault.cashbookEntries.length > 0 ||
    vault.staffMembers.length > 0
  ) {
    return true;
  }
  if (vault.profile.profilePhoto) return true;
  if (vault.businesses.length > 1) return true;
  const firstBiz = vault.businesses[0];
  if (
    firstBiz &&
    (!isGenericProfileName(firstBiz.name) ||
      Boolean(firstBiz.upiId) ||
      Boolean(firstBiz.gstNumber) ||
      Boolean(firstBiz.address) ||
      Boolean(firstBiz.logoImage))
  ) {
    return true;
  }
  return false;
}

export function applyCreateBusiness(
  vault: GuestVaultState,
  input: { name: string; phone?: string; category?: string; upiId?: string; logoImage?: string }
): { vault: GuestVaultState; created: Business } {
  const id = makeGuestId('guest_biz');
  const cleanLogo = sanitizeAvatarDataUrl(input.logoImage);
  const created: Business = {
    id,
    ownerId: GUEST_OWNER_ID,
    name: clampStr(input.name || DEFAULT_STARTER_PROFILE_NAME, 120) || DEFAULT_STARTER_PROFILE_NAME,
    phone: clampStr(input.phone, 20),
    gstNumber: '',
    businessType: 'Personal',
    category: clampStr(input.category, 60) || 'Personal',
    address: '',
    email: '',
    about: '',
    upiId: clampStr(input.upiId, 100),
    ...(cleanLogo ? { logoImage: cleanLogo } : {}),
  };
  return {
    created,
    vault: {
      ...vault,
      businesses: [...vault.businesses, created],
      profile: { ...vault.profile, activeBusinessId: id },
    },
  };
}

export function applyUpdateBusiness(
  vault: GuestVaultState,
  businessId: string,
  patch: Partial<
    Pick<
      Business,
      'name' | 'phone' | 'gstNumber' | 'businessType' | 'category' | 'address' | 'email' | 'about' | 'upiId' | 'logoImage'
    >
  >
): GuestVaultState {
  return {
    ...vault,
    businesses: vault.businesses.map((b) =>
      b.id !== businessId
        ? b
        : {
            ...b,
            ...(patch.name !== undefined
              ? { name: clampStr(patch.name, 120) || DEFAULT_STARTER_PROFILE_NAME }
              : {}),
            ...(patch.phone !== undefined ? { phone: clampStr(patch.phone, 20) } : {}),
            ...(patch.gstNumber !== undefined ? { gstNumber: clampStr(patch.gstNumber, 24) } : {}),
            ...(patch.businessType !== undefined
              ? { businessType: clampStr(patch.businessType, 60) }
              : {}),
            ...(patch.category !== undefined ? { category: clampStr(patch.category, 60) } : {}),
            ...(patch.address !== undefined ? { address: clampStr(patch.address, 240) } : {}),
            ...(patch.email !== undefined ? { email: clampStr(patch.email, 120) } : {}),
            ...(patch.about !== undefined ? { about: clampStr(patch.about, 300) } : {}),
            ...(patch.upiId !== undefined ? { upiId: clampStr(patch.upiId, 100) } : {}),
            ...(patch.logoImage !== undefined
              ? { logoImage: sanitizeAvatarDataUrl(patch.logoImage) || '' }
              : {}),
          }
    ),
  };
}

export function applyClearBusinessData(vault: GuestVaultState, businessId: string): GuestVaultState {
  return {
    ...vault,
    accounts: vault.accounts.filter((a) => a.businessId !== businessId),
    transactions: vault.transactions.filter((t) => t.businessId !== businessId),
    bills: vault.bills.filter((b) => b.businessId !== businessId),
    stockItems: vault.stockItems.filter((s) => s.businessId !== businessId),
    cashbookEntries: vault.cashbookEntries.filter((c) => c.businessId !== businessId),
    staffMembers: vault.staffMembers.filter((s) => s.businessId !== businessId),
    activityLogs: vault.activityLogs.filter((l) => l.businessId !== businessId),
  };
}

export function applyDeleteBusinessCascade(
  vault: GuestVaultState,
  businessId: string
): GuestVaultState {
  const cleared = applyClearBusinessData(vault, businessId);
  const remainingBusinesses = cleared.businesses.filter((b) => b.id !== businessId);
  const finalBusinesses =
    remainingBusinesses.length > 0
      ? remainingBusinesses
      : [createStarterGuestBusiness(DEFAULT_STARTER_PROFILE_NAME)];
  const nextActiveId =
    cleared.profile.activeBusinessId === businessId
      ? finalBusinesses[0].id
      : cleared.profile.activeBusinessId;
  return {
    ...cleared,
    businesses: finalBusinesses,
    profile: { ...cleared.profile, activeBusinessId: nextActiveId },
  };
}

export function applyCreateAccount(
  vault: GuestVaultState,
  params: {
    businessId: string;
    kind: AccountKind;
    personaContext?: PersonaContext;
    name: string;
    phone?: string;
    dueDate?: string;
    creditLimit?: number;
  }
): { vault: GuestVaultState; created: LedgerAccount } {
  const cleanName = clampStr(params.name, 100);
  if (!cleanName) throw new Error('Party name is required.');
  const limitVal =
    params.creditLimit && params.creditLimit > 0
      ? Math.min(100000000, Math.round(params.creditLimit))
      : 0;
  const created: LedgerAccount = {
    id: makeGuestId('acc'),
    ownerId: GUEST_OWNER_ID,
    businessId: params.businessId,
    kind: params.kind,
    ...(params.personaContext ? { personaContext: params.personaContext } : {}),
    name: cleanName,
    phone: clampStr(params.phone, 20),
    dueDate: clampStr(params.dueDate, 24),
    ...(limitVal > 0 ? { creditLimit: limitVal } : {}),
    balance: 0,
    lastNote: 'Added Today',
    lastActivityAt: new Date().toISOString(),
  };
  trackFunnelEvent('first_party');
  return {
    created,
    vault: {
      ...vault,
      accounts: [created, ...vault.accounts],
    },
  };
}

export function applyUpdateAccountMeta(
  vault: GuestVaultState,
  accountId: string,
  patch: Partial<
    Pick<
      LedgerAccount,
      'name' | 'phone' | 'dueDate' | 'kind' | 'creditLimit' | 'promiseDate' | 'promiseNote' | 'tag'
    >
  >
): GuestVaultState {
  return {
    ...vault,
    accounts: vault.accounts.map((acc) => {
      if (acc.id !== accountId) return acc;
      return {
        ...acc,
        ...(patch.name !== undefined ? { name: clampStr(patch.name, 100) || 'Customer' } : {}),
        ...(patch.phone !== undefined ? { phone: clampStr(patch.phone, 20) } : {}),
        ...(patch.dueDate !== undefined ? { dueDate: clampStr(patch.dueDate, 24) } : {}),
        ...(patch.kind !== undefined ? { kind: patch.kind } : {}),
        ...(patch.tag !== undefined ? { tag: patch.tag as PartyTag | undefined } : {}),
        ...(patch.promiseDate !== undefined
          ? { promiseDate: clampStr(patch.promiseDate, 24) }
          : {}),
        ...(patch.promiseNote !== undefined
          ? { promiseNote: clampStr(patch.promiseNote, 160) }
          : {}),
        ...(patch.creditLimit !== undefined
          ? {
              creditLimit: Math.min(100000000, Math.max(0, Math.round(Number(patch.creditLimit) || 0))),
            }
          : {}),
      };
    }),
  };
}

export function applyAddTransactionAtomic(
  vault: GuestVaultState,
  params: {
    businessId: string;
    existingAccount?: LedgerAccount | null;
    customerName: string;
    kind?: AccountKind;
    personaContext?: PersonaContext;
    direction: TxDirection;
    amount: number;
    note?: string;
    billDate?: string;
    voiceRaw?: string;
    billImage?: string;
    createdByName?: string;
    createdByRole?: StaffRole;
    syncToGalla?: { mode: CashbookMode } | null;
  }
): {
  vault: GuestVaultState;
  accountId: string;
  txId: string;
  newBalance: number;
  tx: LedgerTransaction;
  account: LedgerAccount;
  accountCreated: boolean;
} {
  const cleanAmount = Math.round((Number(params.amount) || 0) * 100) / 100;
  if (cleanAmount <= 0) throw new Error('Amount must be greater than zero');

  const nowIso = params.billDate || new Date().toISOString();
  const delta = params.direction === 'given' ? cleanAmount : -cleanAmount;
  const txId = makeGuestId('tx');
  const noteSummary =
    clampStr(params.note, 160) ||
    `${params.direction === 'given' ? 'Credit' : 'Payment'} ₹${cleanAmount.toLocaleString('en-IN')}`;
  const shouldSyncGalla = Boolean(params.syncToGalla);

  let nextAccounts: LedgerAccount[];
  let resolvedAccount: LedgerAccount;
  let accountCreated = false;

  const liveMatch = params.existingAccount
    ? vault.accounts.find((a) => a.id === params.existingAccount?.id) || params.existingAccount
    : null;

  if (liveMatch) {
    const nextBalance = Math.round((liveMatch.balance + delta) * 100) / 100;
    resolvedAccount = {
      ...liveMatch,
      balance: nextBalance,
      lastNote: noteSummary,
      lastActivityAt: nowIso,
    };
    const existsInVault = vault.accounts.some((a) => a.id === liveMatch.id);
    nextAccounts = existsInVault
      ? vault.accounts.map((a) => (a.id === liveMatch.id ? resolvedAccount : a))
      : [resolvedAccount, ...vault.accounts];
  } else {
    accountCreated = true;
    const accId = makeGuestId('acc');
    resolvedAccount = {
      id: accId,
      ownerId: GUEST_OWNER_ID,
      businessId: params.businessId,
      kind: params.kind || 'customer',
      ...(params.personaContext ? { personaContext: params.personaContext } : {}),
      name: clampStr(params.customerName, 100) || 'Customer',
      phone: '',
      dueDate: '',
      balance: delta,
      lastNote: noteSummary,
      lastActivityAt: nowIso,
    };
    nextAccounts = [resolvedAccount, ...vault.accounts];
  }

  const resolvedContext = params.personaContext || resolvedAccount.personaContext;

  const tx: LedgerTransaction = {
    id: txId,
    ownerId: GUEST_OWNER_ID,
    businessId: params.businessId,
    accountId: resolvedAccount.id,
    ...(resolvedContext ? { personaContext: resolvedContext } : {}),
    direction: params.direction,
    amount: cleanAmount,
    note: clampStr(params.note, 240),
    billDate: clampStr(nowIso, 40),
    voiceRaw: clampStr(params.voiceRaw, 300),
    billImage: clampStr(params.billImage, 150000),
    ...(params.createdByName ? { createdByName: clampStr(params.createdByName, 80) } : {}),
    ...(params.createdByRole ? { createdByRole: params.createdByRole } : {}),
    ...(shouldSyncGalla ? { gallaSynced: true } : {}),
  };

  let nextCashbook = vault.cashbookEntries;
  if (params.syncToGalla) {
    const cbId = makeGuestId('cb');
    const entryType: CashbookEntryType =
      params.direction === 'received' ? 'inflow' : 'outflow';
    const partyKind = resolvedAccount.kind;
    const category =
      params.direction === 'received'
        ? partyKind === 'customer'
          ? 'Vasooli'
          : 'Supplier Refund'
        : partyKind === 'supplier'
          ? 'Supplier Pay'
          : 'Cash Credit';

    nextCashbook = [
      {
        id: cbId,
        ownerId: GUEST_OWNER_ID,
        businessId: params.businessId,
        entryType,
        mode: params.syncToGalla.mode,
        category,
        amount: cleanAmount,
        note: clampStr(`${resolvedAccount.name}: ${noteSummary}`, 200),
        entryDate: clampStr(nowIso, 40),
        linkedRefId: txId,
        ...(params.createdByName ? { actorName: clampStr(params.createdByName, 80) } : {}),
      },
      ...vault.cashbookEntries,
    ];
  }

  trackFunnelEvent('first_entry');
  return {
    accountId: resolvedAccount.id,
    txId,
    newBalance: resolvedAccount.balance,
    tx,
    account: resolvedAccount,
    accountCreated,
    vault: {
      ...vault,
      accounts: nextAccounts,
      transactions: [tx, ...vault.transactions],
      cashbookEntries: nextCashbook,
    },
  };
}

function recalculateAccountSummary(
  account: LedgerAccount,
  accountTxs: LedgerTransaction[]
): LedgerAccount {
  if (accountTxs.length === 0) {
    return {
      ...account,
      balance: 0,
      lastNote: 'No recent transactions',
    };
  }
  const sorted = [...accountTxs].sort((a, b) =>
    (b.billDate || '').localeCompare(a.billDate || '')
  );
  let nextBalance = 0;
  for (const item of sorted) {
    nextBalance += item.direction === 'given' ? item.amount : -item.amount;
  }
  nextBalance = Math.round(nextBalance * 100) / 100;
  const latest = sorted[0];
  const lastNote =
    clampStr(latest.note, 160) ||
    `${latest.direction === 'given' ? 'Credit' : 'Payment'} ₹${latest.amount.toLocaleString('en-IN')}`;
  return {
    ...account,
    balance: nextBalance,
    lastNote,
    lastActivityAt: latest.billDate || account.lastActivityAt,
  };
}

export function applyUpdateTransactionAtomic(
  vault: GuestVaultState,
  params: {
    tx: LedgerTransaction;
    account: LedgerAccount;
    patch: {
      direction: TxDirection;
      amount: number;
      note: string;
      billDate: string;
      billImage?: string;
    };
  }
): GuestVaultState {
  const cleanAmount = Math.round((Number(params.patch.amount) || 0) * 100) / 100;
  if (cleanAmount <= 0) throw new Error('Amount must be greater than zero');

  const updatedTx: LedgerTransaction = {
    ...params.tx,
    direction: params.patch.direction,
    amount: cleanAmount,
    note: clampStr(params.patch.note, 240),
    billDate: clampStr(params.patch.billDate || params.tx.billDate, 40),
    billImage:
      params.patch.billImage !== undefined
        ? clampStr(params.patch.billImage, 150000)
        : params.tx.billImage,
  };

  const nextTransactions = vault.transactions.map((t) =>
    t.id === params.tx.id ? updatedTx : t
  );
  const forAccount = nextTransactions.filter((t) => t.accountId === params.account.id);
  const nextAccounts = vault.accounts.map((a) =>
    a.id === params.account.id ? recalculateAccountSummary(a, forAccount) : a
  );
  return {
    ...vault,
    transactions: nextTransactions,
    accounts: nextAccounts,
  };
}

export function applyRestoreTransactionAtomic(
  vault: GuestVaultState,
  params: { tx: LedgerTransaction; account: LedgerAccount }
): GuestVaultState {
  const restored: LedgerTransaction = {
    ...params.tx,
    id: makeGuestId('tx'),
  };
  const nextTransactions = [
    restored,
    ...vault.transactions.filter((t) => t.id !== params.tx.id),
  ];
  const forAccount = nextTransactions.filter((t) => t.accountId === params.account.id);
  const nextAccounts = vault.accounts.map((a) =>
    a.id === params.account.id ? recalculateAccountSummary(a, forAccount) : a
  );
  return {
    ...vault,
    transactions: nextTransactions,
    accounts: nextAccounts,
  };
}

export function applyDeleteTransactionAtomic(
  vault: GuestVaultState,
  params: { tx: LedgerTransaction; account: LedgerAccount }
): GuestVaultState {
  const nextTransactions = vault.transactions.filter((t) => t.id !== params.tx.id);
  const forAccount = nextTransactions.filter((t) => t.accountId === params.account.id);
  const nextAccounts = vault.accounts.map((a) =>
    a.id === params.account.id ? recalculateAccountSummary(a, forAccount) : a
  );
  // A Galla/cashbook entry created alongside this transaction points back at it
  // via linkedRefId. Leaving it behind would keep the cash balance inflated after
  // the ledger entry is gone, so drop it in the same atomic step.
  const nextCashbook = vault.cashbookEntries.filter(
    (c) => c.linkedRefId !== params.tx.id
  );
  return {
    ...vault,
    transactions: nextTransactions,
    accounts: nextAccounts,
    cashbookEntries: nextCashbook,
  };
}

export function applyDeleteAccountWithTransactions(
  vault: GuestVaultState,
  accountId: string
): GuestVaultState {
  return {
    ...vault,
    accounts: vault.accounts.filter((a) => a.id !== accountId),
    transactions: vault.transactions.filter((t) => t.accountId !== accountId),
  };
}

export function applyMergeAccounts(
  vault: GuestVaultState,
  params: { sourceAccountId: string; targetAccountId: string }
): { vault: GuestVaultState; movedTxCount: number } {
  if (!params.sourceAccountId || params.sourceAccountId === params.targetAccountId) {
    return { vault, movedTxCount: 0 };
  }
  const sourceAcc = vault.accounts.find((a) => a.id === params.sourceAccountId);
  const targetAcc = vault.accounts.find((a) => a.id === params.targetAccountId);
  if (!sourceAcc || !targetAcc) {
    throw new Error('Selected accounts could not be found for merge.');
  }

  let movedTxCount = 0;
  const nextTransactions = vault.transactions.map((tx) => {
    if (tx.accountId !== sourceAcc.id) return tx;
    movedTxCount++;
    return {
      ...tx,
      accountId: targetAcc.id,
    };
  });

  const mergedTargetBase: LedgerAccount = {
    ...targetAcc,
    phone: targetAcc.phone || sourceAcc.phone,
    dueDate: targetAcc.dueDate || sourceAcc.dueDate,
    creditLimit: targetAcc.creditLimit || sourceAcc.creditLimit,
    tag: targetAcc.tag || sourceAcc.tag,
  };
  const targetTxs = nextTransactions.filter((t) => t.accountId === targetAcc.id);
  const recalculatedTarget = recalculateAccountSummary(mergedTargetBase, targetTxs);

  return {
    movedTxCount,
    vault: {
      ...vault,
      transactions: nextTransactions,
      accounts: vault.accounts
        .filter((a) => a.id !== sourceAcc.id)
        .map((a) => (a.id === targetAcc.id ? recalculatedTarget : a)),
    },
  };
}

export function applySaveBillDocument(
  vault: GuestVaultState,
  params: {
    businessId: string;
    docType: BillDocType;
    billNumber: string;
    customerName: string;
    customerPhone: string;
    items: BillLineItem[];
    discountAmount?: number;
    paymentStatus?: BillPaymentStatus;
    linkedTxId?: string;
    createdByName?: string;
    syncToGalla?: { mode: CashbookMode } | null;
    templateId: BillTemplateId;
    notes: string;
    billDate: string;
  }
): { vault: GuestVaultState; billId: string; deductedCount: number } {
  const billId = makeGuestId('bill');
  const rawFiltered = params.items.filter((i) => i.name.trim()).slice(0, 20);
  const cleanItems = rawFiltered.map((i) => ({
    name: clampStr(i.name, 80),
    qty: Math.max(0.01, Number(i.qty) || 1),
    rate: Math.max(0, Number(i.rate) || 0),
    gstRate: Math.max(0, Number(i.gstRate) || 0),
    ...(i.stockItemId ? { stockItemId: clampStr(i.stockItemId, 128) } : {}),
  }));
  if (cleanItems.length === 0) throw new Error('Add at least one item to the bill.');

  const subtotal =
    Math.round(cleanItems.reduce((sum, i) => sum + i.qty * i.rate, 0) * 100) / 100;
  const totalGst =
    Math.round(
      cleanItems.reduce((sum, i) => sum + (i.qty * i.rate * i.gstRate) / 100, 0) * 100
    ) / 100;
  const discountAmount = Math.max(
    0,
    Math.min(subtotal + totalGst, Math.round((Number(params.discountAmount) || 0) * 100) / 100)
  );
  const totalAmount = Math.max(
    0,
    Math.round((subtotal + totalGst - discountAmount) * 100) / 100
  );
  const paymentStatus: BillPaymentStatus = params.paymentStatus || 'paid';

  const bizStock = vault.stockItems.filter((s) => s.businessId === params.businessId);
  let estimatedCost = 0;
  for (const line of rawFiltered) {
    const matched = line.stockItemId
      ? bizStock.find((s) => s.id === line.stockItemId)
      : bizStock.find(
          (s) => s.name.trim().toLowerCase() === line.name.trim().toLowerCase()
        );
    if (matched && matched.purchasePrice && matched.purchasePrice > 0) {
      estimatedCost += matched.purchasePrice * Math.max(0, Number(line.qty) || 0);
    }
  }
  estimatedCost = Math.round(estimatedCost * 100) / 100;

  const billDoc: BillDocument = {
    id: billId,
    ownerId: GUEST_OWNER_ID,
    businessId: params.businessId,
    docType: params.docType,
    billNumber: clampStr(params.billNumber, 40) || 'INV-001',
    customerName: clampStr(params.customerName, 100) || 'Walk-in Customer',
    customerPhone: clampStr(params.customerPhone, 20),
    items: cleanItems,
    subtotal,
    totalGst,
    discountAmount,
    totalAmount,
    paymentStatus,
    ...(params.linkedTxId ? { linkedTxId: clampStr(params.linkedTxId, 128) } : {}),
    ...(params.createdByName ? { createdByName: clampStr(params.createdByName, 80) } : {}),
    ...(estimatedCost > 0 ? { estimatedCost } : {}),
    templateId: params.templateId,
    notes: clampStr(params.notes, 240),
    billDate: clampStr(params.billDate, 40),
  };

  let nextCashbook = vault.cashbookEntries;
  if (
    params.docType === 'bill' &&
    paymentStatus === 'paid' &&
    params.syncToGalla &&
    totalAmount > 0
  ) {
    nextCashbook = [
      {
        id: makeGuestId('cb'),
        ownerId: GUEST_OWNER_ID,
        businessId: params.businessId,
        entryType: 'inflow',
        mode: params.syncToGalla.mode,
        category: 'Bill Sale',
        amount: totalAmount,
        note: clampStr(`${billDoc.billNumber} · ${billDoc.customerName}`, 200),
        entryDate: clampStr(params.billDate, 40),
        linkedRefId: billId,
        ...(params.createdByName ? { actorName: clampStr(params.createdByName, 80) } : {}),
      },
      ...vault.cashbookEntries,
    ];
  }

  let deductedCount = 0;
  let nextStock = vault.stockItems;
  if (params.docType === 'bill' && bizStock.length > 0) {
    const deductMap = new Map<string, number>();
    for (const line of rawFiltered) {
      const matched = line.stockItemId
        ? bizStock.find((s) => s.id === line.stockItemId)
        : bizStock.find(
            (s) => s.name.trim().toLowerCase() === line.name.trim().toLowerCase()
          );
      if (matched) {
        deductMap.set(
          matched.id,
          (deductMap.get(matched.id) || 0) + Math.max(0, Number(line.qty) || 0)
        );
      }
    }
    if (deductMap.size > 0) {
      nextStock = vault.stockItems.map((item) => {
        const soldQty = deductMap.get(item.id) || 0;
        if (soldQty <= 0) return item;
        deductedCount++;
        return {
          ...item,
          quantity: Math.max(0, Math.round((item.quantity - soldQty) * 100) / 100),
        };
      });
    }
  }

  trackFunnelEvent('first_bill');
  return {
    billId,
    deductedCount,
    vault: {
      ...vault,
      bills: [billDoc, ...vault.bills],
      cashbookEntries: nextCashbook,
      stockItems: nextStock,
    },
  };
}

export function applyConvertQuoteToBill(
  vault: GuestVaultState,
  params: { quote: BillDocument; newBillNumber: string }
): { vault: GuestVaultState; deductedCount: number } {
  const bizStock = vault.stockItems.filter((s) => s.businessId === params.quote.businessId);
  const deductMap = new Map<string, number>();
  for (const line of params.quote.items) {
    // Prefer the stable stockItemId (same rule as applySaveBillDocument) so a
    // renamed item or two items sharing a name still deduct the right stock.
    const matched = line.stockItemId
      ? bizStock.find((s) => s.id === line.stockItemId)
      : bizStock.find(
          (s) => s.name.trim().toLowerCase() === line.name.trim().toLowerCase()
        );
    if (matched) {
      deductMap.set(
        matched.id,
        (deductMap.get(matched.id) || 0) + Math.max(0, Number(line.qty) || 0)
      );
    }
  }

  let deductedCount = 0;
  const nextStock = vault.stockItems.map((item) => {
    const soldQty = deductMap.get(item.id) || 0;
    if (soldQty <= 0) return item;
    deductedCount++;
    return {
      ...item,
      quantity: Math.max(0, Math.round((item.quantity - soldQty) * 100) / 100),
    };
  });

  const nextBills = vault.bills.map((b) =>
    b.id === params.quote.id
      ? {
          ...b,
          docType: 'bill' as const,
          billNumber: clampStr(params.newBillNumber, 40) || params.quote.billNumber,
          billDate: getLocalDateKey(),
        }
      : b
  );

  return {
    deductedCount,
    vault: {
      ...vault,
      bills: nextBills,
      stockItems: nextStock,
    },
  };
}

export function applyDeleteBillDocument(vault: GuestVaultState, billId: string): GuestVaultState {
  const bill = vault.bills.find((b) => b.id === billId);
  if (!bill) return vault;

  // Deleting a bill must undo the stock it deducted when it was saved, otherwise
  // the shop's inventory silently shrinks every time a bill is removed.
  let nextStock = vault.stockItems;
  if (bill.docType === 'bill' && bill.items.length > 0) {
    const bizStock = vault.stockItems.filter((s) => s.businessId === bill.businessId);
    const restoreMap = new Map<string, number>();
    for (const line of bill.items) {
      const matched = line.stockItemId
        ? bizStock.find((s) => s.id === line.stockItemId)
        : bizStock.find(
            (s) => s.name.trim().toLowerCase() === line.name.trim().toLowerCase()
          );
      if (matched) {
        restoreMap.set(
          matched.id,
          (restoreMap.get(matched.id) || 0) + Math.max(0, Number(line.qty) || 0)
        );
      }
    }
    if (restoreMap.size > 0) {
      nextStock = vault.stockItems.map((item) => {
        const backQty = restoreMap.get(item.id) || 0;
        if (backQty <= 0) return item;
        return {
          ...item,
          quantity: Math.round((item.quantity + backQty) * 100) / 100,
        };
      });
    }
  }

  return {
    ...vault,
    bills: vault.bills.filter((b) => b.id !== billId),
    stockItems: nextStock,
  };
}

export function applySaveStockItem(
  vault: GuestVaultState,
  params: {
    businessId: string;
    existingId?: string;
    name: string;
    unit: string;
    salePrice: number;
    purchasePrice?: number;
    quantity: number;
    lowStockThreshold: number;
  }
): { vault: GuestVaultState; itemId: string } {
  const cleanPurchase = Math.max(0, Number(params.purchasePrice) || 0);
  if (params.existingId) {
    return {
      itemId: params.existingId,
      vault: {
        ...vault,
        stockItems: vault.stockItems.map((item) =>
          item.id === params.existingId
            ? {
                ...item,
                name: clampStr(params.name, 100) || 'Item',
                unit: clampStr(params.unit, 24) || 'pcs',
                salePrice: Math.max(0, Number(params.salePrice) || 0),
                purchasePrice: cleanPurchase,
                quantity: Math.max(0, Number(params.quantity) || 0),
                lowStockThreshold: Math.max(0, Number(params.lowStockThreshold) || 0),
              }
            : item
        ),
      },
    };
  }
  const id = makeGuestId('stk');
  const created: StockItem = {
    id,
    ownerId: GUEST_OWNER_ID,
    businessId: params.businessId,
    name: clampStr(params.name, 100) || 'Item',
    unit: clampStr(params.unit, 24) || 'pcs',
    salePrice: Math.max(0, Number(params.salePrice) || 0),
    purchasePrice: cleanPurchase,
    quantity: Math.max(0, Number(params.quantity) || 0),
    lowStockThreshold: Math.max(0, Number(params.lowStockThreshold) || 0),
  };
  return {
    itemId: id,
    vault: {
      ...vault,
      stockItems: [created, ...vault.stockItems],
    },
  };
}

export function applyDeleteStockItem(vault: GuestVaultState, itemId: string): GuestVaultState {
  return {
    ...vault,
    stockItems: vault.stockItems.filter((s) => s.id !== itemId),
  };
}

export function applyAddCashbookEntry(
  vault: GuestVaultState,
  params: {
    businessId: string;
    entryType: CashbookEntryType;
    mode: CashbookMode;
    category: string;
    amount: number;
    note?: string;
    entryDate?: string;
    linkedRefId?: string;
    actorName?: string;
  }
): { vault: GuestVaultState; entryId: string } {
  const cleanAmount = Math.round((Number(params.amount) || 0) * 100) / 100;
  if (cleanAmount <= 0) throw new Error('Amount must be greater than zero.');
  const id = makeGuestId('cb');
  const created: CashbookEntry = {
    id,
    ownerId: GUEST_OWNER_ID,
    businessId: params.businessId,
    entryType: params.entryType,
    mode: params.mode,
    category: clampStr(params.category, 40) || 'General',
    amount: cleanAmount,
    note: clampStr(params.note, 200),
    entryDate: clampStr(params.entryDate || new Date().toISOString(), 40),
    ...(params.linkedRefId ? { linkedRefId: clampStr(params.linkedRefId, 128) } : {}),
    ...(params.actorName ? { actorName: clampStr(params.actorName, 80) } : {}),
  };
  return {
    entryId: id,
    vault: {
      ...vault,
      cashbookEntries: [created, ...vault.cashbookEntries],
    },
  };
}

export function applyDeleteCashbookEntry(
  vault: GuestVaultState,
  entryId: string
): GuestVaultState {
  return {
    ...vault,
    cashbookEntries: vault.cashbookEntries.filter((c) => c.id !== entryId),
  };
}

export function applySaveStaffMember(
  vault: GuestVaultState,
  params: {
    businessId: string;
    existingId?: string;
    name: string;
    role: StaffRole;
    phone?: string;
    pinHash?: string;
    active: boolean;
  }
): { vault: GuestVaultState; staffId: string } {
  if (params.existingId) {
    return {
      staffId: params.existingId,
      vault: {
        ...vault,
        staffMembers: vault.staffMembers.map((st) =>
          st.id === params.existingId
            ? {
                ...st,
                name: clampStr(params.name, 80) || 'Staff',
                role: params.role,
                phone: clampStr(params.phone, 20),
                active: params.active,
                ...(params.pinHash !== undefined
                  ? { pinHash: clampStr(params.pinHash, 128) }
                  : {}),
              }
            : st
        ),
      },
    };
  }
  const id = makeGuestId('stf');
  const created: StaffMember = {
    id,
    ownerId: GUEST_OWNER_ID,
    businessId: params.businessId,
    name: clampStr(params.name, 80) || 'Staff',
    role: params.role,
    phone: clampStr(params.phone, 20),
    ...(params.pinHash ? { pinHash: clampStr(params.pinHash, 128) } : {}),
    active: params.active,
  };
  return {
    staffId: id,
    vault: {
      ...vault,
      staffMembers: [created, ...vault.staffMembers],
    },
  };
}

export function applyDeleteStaffMember(
  vault: GuestVaultState,
  staffId: string
): GuestVaultState {
  return {
    ...vault,
    staffMembers: vault.staffMembers.filter((s) => s.id !== staffId),
  };
}

export function applyRecordActivityLog(
  vault: GuestVaultState,
  params: {
    businessId: string;
    actorName: string;
    actorRole: StaffRole;
    actionType: ActivityActionType;
    summary: string;
    targetName?: string;
    amount?: number;
  }
): GuestVaultState {
  const log: ActivityLog = {
    id: makeGuestId('log'),
    ownerId: GUEST_OWNER_ID,
    businessId: params.businessId,
    actorName: clampStr(params.actorName, 80) || 'Shop Owner',
    actorRole: params.actorRole,
    actionType: params.actionType,
    summary: clampStr(params.summary, 240) || 'Action recorded',
    targetName: clampStr(params.targetName, 100),
    ...(params.amount !== undefined && params.amount >= 0
      ? { amount: Math.min(100000000, Math.round(Number(params.amount) * 100) / 100) }
      : {}),
    createdAt: new Date().toISOString(),
  };
  return {
    ...vault,
    activityLogs: [log, ...vault.activityLogs].slice(0, 200),
  };
}

export function applyRestoreBusinessBackup(
  vault: GuestVaultState,
  businessId: string,
  rawParsed: unknown,
  options?: { mode?: 'merge' | 'replace' }
): {
  vault: GuestVaultState;
  counts: { accounts: number; transactions: number; bills: number; stockItems: number };
} {
  const mode = options?.mode === 'replace' ? 'replace' : 'merge';
  const parsed = validateSafeBackupJson(rawParsed);

  const accIdMap = new Map<string, string>();
  const addedAccs: LedgerAccount[] = [];
  const addedTxs: LedgerTransaction[] = [];
  const addedBills: BillDocument[] = [];
  const addedStock: StockItem[] = [];
  const addedCashbook: CashbookEntry[] = [];

  if (Array.isArray(parsed.accounts)) {
    for (const rawAcc of parsed.accounts) {
      if (!rawAcc || typeof rawAcc !== 'object') continue;
      const a = rawAcc as Record<string, unknown>;
      const name = clampStr(String(a.name || ''), 100);
      if (!name) continue;
      const oldId = String(a.id || makeGuestId('old'));
      const newId = makeGuestId('acc');
      accIdMap.set(oldId, newId);
      const kind: AccountKind = a.kind === 'supplier' ? 'supplier' : 'customer';
      const creditLimit = Math.min(
        100000000,
        Math.max(0, Math.round(Number(a.creditLimit) || 0))
      );
      const validCtx =
        a.personaContext === 'personal' ||
        a.personaContext === 'kirana' ||
        a.personaContext === 'mandi' ||
        a.personaContext === 'wholesale'
          ? a.personaContext
          : undefined;
      addedAccs.push({
        id: newId,
        ownerId: GUEST_OWNER_ID,
        businessId,
        kind,
        ...(validCtx ? { personaContext: validCtx } : {}),
        name,
        phone: clampStr(String(a.phone || ''), 20),
        dueDate: clampStr(String(a.dueDate || ''), 24),
        ...(creditLimit > 0 ? { creditLimit } : {}),
        ...(a.promiseDate ? { promiseDate: clampStr(String(a.promiseDate), 24) } : {}),
        ...(a.promiseNote ? { promiseNote: clampStr(String(a.promiseNote), 160) } : {}),
        balance: Math.round((Number(a.balance) || 0) * 100) / 100,
        lastNote: clampStr(String(a.lastNote || 'Restored'), 160),
        lastActivityAt: clampStr(String(a.lastActivityAt || new Date().toISOString()), 40),
      });
    }
  }

  if (Array.isArray(parsed.transactions)) {
    for (const rawTx of parsed.transactions) {
      if (!rawTx || typeof rawTx !== 'object') continue;
      const t = rawTx as Record<string, unknown>;
      const mappedAcc = accIdMap.get(String(t.accountId || ''));
      const amount = Math.round((Number(t.amount) || 0) * 100) / 100;
      if (!mappedAcc || amount <= 0 || amount > 100000000) continue;
      const validTxCtx =
        t.personaContext === 'personal' ||
        t.personaContext === 'kirana' ||
        t.personaContext === 'mandi' ||
        t.personaContext === 'wholesale'
          ? t.personaContext
          : undefined;
      addedTxs.push({
        id: makeGuestId('tx'),
        ownerId: GUEST_OWNER_ID,
        businessId,
        accountId: mappedAcc,
        ...(validTxCtx ? { personaContext: validTxCtx } : {}),
        direction: t.direction === 'received' ? 'received' : 'given',
        amount,
        note: clampStr(String(t.note || ''), 240),
        billDate: clampStr(String(t.billDate || new Date().toISOString()), 40),
        voiceRaw: clampStr(String(t.voiceRaw || ''), 300),
        billImage: clampStr(String(t.billImage || ''), 150000),
      });
    }
  }

  if (Array.isArray(parsed.bills)) {
    for (const rawBill of parsed.bills) {
      if (!rawBill || typeof rawBill !== 'object') continue;
      const b = rawBill as Record<string, unknown>;
      const items = Array.isArray(b.items)
        ? b.items
            .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
            .slice(0, 20)
            .map((item) => ({
              name: clampStr(String(item.name || 'Item'), 80) || 'Item',
              qty: Math.max(0.01, Number(item.qty) || 1),
              rate: Math.max(0, Number(item.rate) || 0),
              gstRate: Math.max(0, Number(item.gstRate) || 0),
            }))
        : [];
      if (items.length === 0) continue;
      const tpl: BillTemplateId =
        b.templateId === 'modern' ||
        b.templateId === 'gst-color' ||
        b.templateId === 'thermal-58'
          ? b.templateId
          : 'classic';
      addedBills.push({
        id: makeGuestId('bill'),
        ownerId: GUEST_OWNER_ID,
        businessId,
        docType: b.docType === 'quote' ? 'quote' : 'bill',
        billNumber: clampStr(String(b.billNumber || 'INV-001'), 40) || 'INV-001',
        customerName:
          clampStr(String(b.customerName || 'Walk-in Customer'), 100) || 'Walk-in Customer',
        customerPhone: clampStr(String(b.customerPhone || ''), 20),
        items,
        subtotal: Math.max(0, Number(b.subtotal) || 0),
        totalGst: Math.max(0, Number(b.totalGst) || 0),
        discountAmount: Math.max(0, Number(b.discountAmount) || 0),
        totalAmount: Math.max(0, Number(b.totalAmount) || 0),
        paymentStatus:
          b.paymentStatus === 'unpaid' || b.paymentStatus === 'partial' ? b.paymentStatus : 'paid',
        templateId: tpl,
        notes: clampStr(String(b.notes || ''), 240),
        billDate: clampStr(String(b.billDate || getLocalDateKey()), 40),
      });
    }
  }

  if (Array.isArray(parsed.stockItems)) {
    for (const rawStock of parsed.stockItems) {
      if (!rawStock || typeof rawStock !== 'object') continue;
      const s = rawStock as Record<string, unknown>;
      const name = clampStr(String(s.name || ''), 100);
      if (!name) continue;
      addedStock.push({
        id: makeGuestId('stk'),
        ownerId: GUEST_OWNER_ID,
        businessId,
        name,
        unit: clampStr(String(s.unit || 'pcs'), 24) || 'pcs',
        salePrice: Math.max(0, Number(s.salePrice) || 0),
        purchasePrice: Math.max(0, Number(s.purchasePrice) || 0),
        quantity: Math.max(0, Number(s.quantity) || 0),
        lowStockThreshold: Math.max(0, Number(s.lowStockThreshold) || 0),
      });
    }
  }

  if (Array.isArray(parsed.cashbookEntries)) {
    for (const rawCb of parsed.cashbookEntries) {
      if (!rawCb || typeof rawCb !== 'object') continue;
      const c = rawCb as Record<string, unknown>;
      const amount = Math.round((Number(c.amount) || 0) * 100) / 100;
      if (amount <= 0 || amount > 100000000) continue;
      addedCashbook.push({
        id: makeGuestId('cb'),
        ownerId: GUEST_OWNER_ID,
        businessId,
        entryType: c.entryType === 'outflow' ? 'outflow' : 'inflow',
        mode: c.mode === 'upi' || c.mode === 'bank' ? c.mode : 'cash',
        category: clampStr(String(c.category || 'General'), 40) || 'General',
        amount,
        note: clampStr(String(c.note || ''), 200),
        entryDate: clampStr(String(c.entryDate || new Date().toISOString()), 40),
      });
    }
  }

  const baseAccounts =
    mode === 'replace' ? vault.accounts.filter((a) => a.businessId !== businessId) : vault.accounts;
  const baseTransactions =
    mode === 'replace'
      ? vault.transactions.filter((t) => t.businessId !== businessId)
      : vault.transactions;
  const baseBills =
    mode === 'replace' ? vault.bills.filter((b) => b.businessId !== businessId) : vault.bills;
  const baseStock =
    mode === 'replace'
      ? vault.stockItems.filter((s) => s.businessId !== businessId)
      : vault.stockItems;
  const baseCashbook =
    mode === 'replace'
      ? vault.cashbookEntries.filter((c) => c.businessId !== businessId)
      : vault.cashbookEntries;

  return {
    counts: {
      accounts: addedAccs.length,
      transactions: addedTxs.length,
      bills: addedBills.length,
      stockItems: addedStock.length,
    },
    vault: {
      ...vault,
      accounts: [...addedAccs, ...baseAccounts],
      transactions: [...addedTxs, ...baseTransactions],
      bills: [...addedBills, ...baseBills],
      stockItems: [...addedStock, ...baseStock],
      cashbookEntries: [...addedCashbook, ...baseCashbook],
    },
  };
}
