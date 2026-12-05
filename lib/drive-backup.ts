import type { AgriStoreState } from './agriculture-store';
import { base64ToBytes, bytesToBase64 } from './e2ee';
import type { GuestVaultState } from './guest-store';
import type { InterestLoan } from './interest-store';
import { normalizePersonaPrefs, type PersonaPrefs } from './persona';
import { sanitizeAvatarDataUrl } from './ux-helpers';

export const UCRED_BACKUP_FILENAME = 'ucred-vault-v1.enc';
export const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
export const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

// Strictly in-memory OAuth token store (never persisted to localStorage/sessionStorage)
let memoryGoogleAccessToken: string | null = null;
let memoryGoogleAccessTokenUid: string | null = null;
let memoryGoogleAccessTokenExpiresAt = 0;

export function setMemoryGoogleAccessToken(
  token: string | null | undefined,
  uid?: string | null,
  expiresInSeconds = 3300
): void {
  const clean = typeof token === 'string' ? token.trim() : '';
  if (!clean) {
    clearMemoryGoogleAccessToken();
    return;
  }
  memoryGoogleAccessToken = clean;
  memoryGoogleAccessTokenUid = uid || null;
  memoryGoogleAccessTokenExpiresAt = Date.now() + Math.max(60, expiresInSeconds) * 1000;
}

export function getMemoryGoogleAccessToken(expectedUid?: string | null): string | null {
  if (!memoryGoogleAccessToken) return null;
  if (Date.now() >= memoryGoogleAccessTokenExpiresAt) {
    clearMemoryGoogleAccessToken();
    return null;
  }
  if (expectedUid && memoryGoogleAccessTokenUid && memoryGoogleAccessTokenUid !== expectedUid) {
    return null;
  }
  return memoryGoogleAccessToken;
}

export function clearMemoryGoogleAccessToken(): void {
  memoryGoogleAccessToken = null;
  memoryGoogleAccessTokenUid = null;
  memoryGoogleAccessTokenExpiresAt = 0;
}

// CSPRNG OAuth state tracking for native Browser -> Deep Link callback verification
const OAUTH_STATE_SESSION_KEY = 'ucred_native_oauth_state_v1';
let memoryOAuthState: string | null = null;

export function createNativeOAuthState(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const state = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  memoryOAuthState = state;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(OAUTH_STATE_SESSION_KEY, state);
    } catch {
      // Ignore sessionStorage failures
    }
  }
  return state;
}

export function verifyNativeOAuthState(incomingState: string | null | undefined): boolean {
  const candidate = String(incomingState || '').trim();
  if (!candidate) return false;
  let stored = memoryOAuthState;
  if (!stored && typeof window !== 'undefined') {
    try {
      stored = window.sessionStorage.getItem(OAUTH_STATE_SESSION_KEY);
    } catch {
      stored = null;
    }
  }
  if (!stored) return false;
  if (candidate.length !== stored.length) return false;
  let diff = 0;
  for (let i = 0; i < stored.length; i++) {
    diff |= candidate.charCodeAt(i) ^ stored.charCodeAt(i);
  }
  if (diff === 0) {
    memoryOAuthState = null;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(OAUTH_STATE_SESSION_KEY);
      } catch {
        // Ignore cleanup failure
      }
    }
    return true;
  }
  return false;
}

export interface NativeOAuthCallbackPayload {
  idToken?: string;
  accessToken?: string;
  state?: string;
  error?: string;
}

export function isPublicHttpsOrigin(rawUrl: string | null | undefined): boolean {
  const clean = String(rawUrl || '').trim();
  if (!clean || clean.includes('MY_APP_URL')) return false;
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return false;
  }
  return true;
}

export function parseNativeOAuthCallbackUrl(rawUrl: string): NativeOAuthCallbackPayload {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return {};
  const hashIdx = trimmed.indexOf('#');
  const queryIdx = trimmed.indexOf('?');
  const queryStr =
    queryIdx !== -1
      ? trimmed.slice(queryIdx + 1, hashIdx > queryIdx ? hashIdx : undefined)
      : '';
  const hashStr = hashIdx !== -1 ? trimmed.slice(hashIdx + 1) : '';

  const queryParams = new URLSearchParams(queryStr);
  const hashParams = new URLSearchParams(hashStr);
  const pick = (...keys: string[]): string | undefined => {
    for (const k of keys) {
      const v = hashParams.get(k) || queryParams.get(k);
      if (v && v.trim()) return v.trim();
    }
    return undefined;
  };
  return {
    idToken: pick('id_token', 'idToken'),
    accessToken: pick('access_token', 'accessToken'),
    state: pick('state'),
    error: pick('error_description', 'error'),
  };
}

export interface UcredUnifiedBackupSnapshot {
  formatVersion: 1;
  exportedAt: string;
  uid: string;
  guestVault: GuestVaultState;
  interestLoans: InterestLoan[];
  agriState: AgriStoreState;
  personaPrefs: PersonaPrefs;
}

export interface EncryptedBackupEnvelope {
  v: 1;
  alg: 'AES-GCM';
  iv: string;
  ct: string;
  uidHash: string;
  recordCount: number;
  updatedAt: string;
}

export interface BackupRecordCounts {
  accounts: number;
  transactions: number;
  bills: number;
  stockItems: number;
  cashbookEntries: number;
  staffMembers: number;
  loans: number;
  crops: number;
  expenses: number;
  sales: number;
  workers: number;
  workerEntries: number;
  total: number;
}

export function countBackupRecords(snapshot: UcredUnifiedBackupSnapshot): BackupRecordCounts {
  const accounts = snapshot.guestVault.accounts.length;
  const transactions = snapshot.guestVault.transactions.length;
  const bills = snapshot.guestVault.bills.length;
  const stockItems = snapshot.guestVault.stockItems.length;
  const cashbookEntries = snapshot.guestVault.cashbookEntries.length;
  const staffMembers = snapshot.guestVault.staffMembers.length;
  const loans = snapshot.interestLoans.length;
  const crops = snapshot.agriState.crops.filter((c) => !c.isSystemGeneral).length;
  const expenses = snapshot.agriState.expenses.length;
  const sales = snapshot.agriState.sales.length;
  const workers = snapshot.agriState.workers.length;
  const workerEntries = snapshot.agriState.workerEntries.length;
  return {
    accounts,
    transactions,
    bills,
    stockItems,
    cashbookEntries,
    staffMembers,
    loans,
    crops,
    expenses,
    sales,
    workers,
    workerEntries,
    total:
      accounts +
      transactions +
      bills +
      stockItems +
      cashbookEntries +
      staffMembers +
      loans +
      crops +
      expenses +
      sales +
      workers +
      workerEntries,
  };
}

export function hasLocalBackupRecords(snapshot: UcredUnifiedBackupSnapshot): boolean {
  return countBackupRecords(snapshot).total > 0;
}

function createEmptyAgriState(): AgriStoreState {
  return {
    version: 2,
    crops: [],
    expenses: [],
    sales: [],
    workers: [],
    workerEntries: [],
  };
}

export function buildUnifiedDeviceBackup(params: {
  uid?: string;
  guestVault: GuestVaultState;
  interestLoans: InterestLoan[];
  agriState: AgriStoreState;
  personaPrefs: PersonaPrefs;
  exportedAt?: string;
}): UcredUnifiedBackupSnapshot {
  return {
    formatVersion: 1,
    exportedAt: params.exportedAt || new Date().toISOString(),
    uid: String(params.uid || '').trim(),
    guestVault: params.guestVault,
    interestLoans: Array.isArray(params.interestLoans) ? params.interestLoans : [],
    agriState: params.agriState || createEmptyAgriState(),
    personaPrefs: normalizePersonaPrefs(params.personaPrefs),
  };
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizePlainValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePlainValue(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = sanitizePlainValue(v);
    }
    return out as T;
  }
  return value;
}

export function parseUnifiedDeviceBackup(raw: unknown): UcredUnifiedBackupSnapshot {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid backup data format.');
  }
  const clean = sanitizePlainValue(raw as Record<string, unknown>);
  if (clean.formatVersion !== 1 || !clean.guestVault || typeof clean.guestVault !== 'object') {
    throw new Error('Unsupported backup format.');
  }
  const gv = clean.guestVault as Partial<GuestVaultState>;
  if (!Array.isArray(gv.businesses) || gv.businesses.length === 0) {
    throw new Error('Backup contains no profile data.');
  }
  const cleanProfilePhoto = sanitizeAvatarDataUrl(gv.profile?.profilePhoto);
  const safeVault: GuestVaultState = {
    version: 1,
    profile: {
      activeBusinessId: String(gv.profile?.activeBusinessId || gv.businesses[0]?.id || 'guest_biz_1'),
      language: gv.profile?.language === 'hi' ? 'hi' : 'en',
      appearance:
        gv.profile?.appearance === 'dark' || gv.profile?.appearance === 'light'
          ? gv.profile.appearance
          : 'system',
      mobileNumber: String(gv.profile?.mobileNumber || ''),
      appLockPin: String(gv.profile?.appLockPin || ''),
      ...(cleanProfilePhoto ? { profilePhoto: cleanProfilePhoto } : {}),
    },
    businesses: gv.businesses.map((b) => {
      const cleanLogo = sanitizeAvatarDataUrl(b.logoImage);
      return cleanLogo ? { ...b, logoImage: cleanLogo } : { ...b, logoImage: b.logoImage ? undefined : b.logoImage };
    }),
    accounts: Array.isArray(gv.accounts) ? gv.accounts : [],
    transactions: Array.isArray(gv.transactions) ? gv.transactions : [],
    bills: Array.isArray(gv.bills) ? gv.bills : [],
    stockItems: Array.isArray(gv.stockItems) ? gv.stockItems : [],
    cashbookEntries: Array.isArray(gv.cashbookEntries) ? gv.cashbookEntries : [],
    staffMembers: Array.isArray(gv.staffMembers) ? gv.staffMembers : [],
    activityLogs: Array.isArray(gv.activityLogs) ? gv.activityLogs : [],
  };

  const agriRaw = (clean.agriState as Partial<AgriStoreState> | undefined) || {};
  const safeAgri: AgriStoreState = {
    version: 2,
    crops: Array.isArray(agriRaw.crops) ? agriRaw.crops : [],
    expenses: Array.isArray(agriRaw.expenses) ? agriRaw.expenses : [],
    sales: Array.isArray(agriRaw.sales) ? agriRaw.sales : [],
    workers: Array.isArray(agriRaw.workers) ? agriRaw.workers : [],
    workerEntries: Array.isArray(agriRaw.workerEntries) ? agriRaw.workerEntries : [],
    mandiRates: Array.isArray(agriRaw.mandiRates) ? agriRaw.mandiRates : [],
    machineLogs: Array.isArray(agriRaw.machineLogs) ? agriRaw.machineLogs : [],
    docRecords: Array.isArray(agriRaw.docRecords) ? agriRaw.docRecords : [],
    inputBatches: Array.isArray(agriRaw.inputBatches) ? agriRaw.inputBatches : [],
  };

  return {
    formatVersion: 1,
    exportedAt: String(clean.exportedAt || new Date().toISOString()),
    uid: String(clean.uid || ''),
    guestVault: safeVault,
    interestLoans: Array.isArray(clean.interestLoans) ? (clean.interestLoans as InterestLoan[]) : [],
    agriState: safeAgri,
    personaPrefs: normalizePersonaPrefs(clean.personaPrefs as Partial<PersonaPrefs> | undefined),
  };
}

function getRecordTimestampMs(item: unknown): number {
  if (!item || typeof item !== 'object') return 0;
  const rec = item as Record<string, unknown>;
  const candidates = [
    rec.updatedAt,
    rec.lastActivityAt,
    rec.createdAt,
    rec.billDate,
    rec.entryDate,
    rec.paymentDate,
    rec.startDate,
    rec.date,
  ];
  for (const val of candidates) {
    if (!val) continue;
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string') {
      const ms = Date.parse(val);
      if (Number.isFinite(ms)) return ms;
    }
    if (typeof val === 'object' && val !== null && 'seconds' in val) {
      const sec = Number((val as { seconds?: unknown }).seconds);
      if (Number.isFinite(sec)) return sec * 1000;
    }
  }
  return 0;
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of primary) {
    if (!item || !item.id) continue;
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      continue;
    }
    const tsPrimary = getRecordTimestampMs(item);
    const tsSecondary = getRecordTimestampMs(existing);
    map.set(item.id, tsSecondary > tsPrimary ? existing : item);
  }
  return Array.from(map.values());
}

export function mergeUnifiedDeviceSnapshots(
  localSnap: UcredUnifiedBackupSnapshot,
  remoteSnap: UcredUnifiedBackupSnapshot
): UcredUnifiedBackupSnapshot {
  const mergedCategories = Array.from(
    new Set([...localSnap.personaPrefs.categories, ...remoteSnap.personaPrefs.categories])
  );
  return {
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    uid: remoteSnap.uid || localSnap.uid,
    guestVault: {
      version: 1,
      profile: {
        ...remoteSnap.guestVault.profile,
        ...localSnap.guestVault.profile,
        activeBusinessId:
          localSnap.guestVault.profile.activeBusinessId ||
          remoteSnap.guestVault.profile.activeBusinessId,
        profilePhoto:
          localSnap.guestVault.profile.profilePhoto ||
          remoteSnap.guestVault.profile.profilePhoto,
      },
      businesses: mergeById(localSnap.guestVault.businesses, remoteSnap.guestVault.businesses),
      accounts: mergeById(localSnap.guestVault.accounts, remoteSnap.guestVault.accounts),
      transactions: mergeById(localSnap.guestVault.transactions, remoteSnap.guestVault.transactions),
      bills: mergeById(localSnap.guestVault.bills, remoteSnap.guestVault.bills),
      stockItems: mergeById(localSnap.guestVault.stockItems, remoteSnap.guestVault.stockItems),
      cashbookEntries: mergeById(
        localSnap.guestVault.cashbookEntries,
        remoteSnap.guestVault.cashbookEntries
      ),
      staffMembers: mergeById(localSnap.guestVault.staffMembers, remoteSnap.guestVault.staffMembers),
      activityLogs: mergeById(localSnap.guestVault.activityLogs, remoteSnap.guestVault.activityLogs).slice(
        0,
        200
      ),
    },
    interestLoans: mergeById(localSnap.interestLoans, remoteSnap.interestLoans),
    agriState: {
      version: 2,
      crops: mergeById(localSnap.agriState.crops, remoteSnap.agriState.crops),
      expenses: mergeById(localSnap.agriState.expenses, remoteSnap.agriState.expenses),
      sales: mergeById(localSnap.agriState.sales, remoteSnap.agriState.sales),
      workers: mergeById(localSnap.agriState.workers, remoteSnap.agriState.workers),
      workerEntries: mergeById(localSnap.agriState.workerEntries, remoteSnap.agriState.workerEntries),
      mandiRates: mergeById(localSnap.agriState.mandiRates || [], remoteSnap.agriState.mandiRates || []),
      machineLogs: mergeById(localSnap.agriState.machineLogs || [], remoteSnap.agriState.machineLogs || []),
      docRecords: mergeById(localSnap.agriState.docRecords || [], remoteSnap.agriState.docRecords || []),
      inputBatches: mergeById(localSnap.agriState.inputBatches || [], remoteSnap.agriState.inputBatches || []),
    },
    personaPrefs: normalizePersonaPrefs({
      onboarded: localSnap.personaPrefs.onboarded || remoteSnap.personaPrefs.onboarded,
      categories: mergedCategories,
      activeFocus: localSnap.personaPrefs.activeFocus,
    }),
  };
}

const BACKUP_CRYPTO_SALT = 'ucred-device-backup-hkdf-v1';

async function sha256Hex(input: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(input)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function deriveAccountBackupKey(uid: string): Promise<CryptoKey> {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) throw new Error('Account ID required for backup encryption.');
  const subtle = globalThis.crypto.subtle;
  const ikm = await subtle.importKey(
    'raw',
    new TextEncoder().encode(`ucred:drive:${cleanUid}`),
    'HKDF',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new TextEncoder().encode(BACKUP_CRYPTO_SALT),
      info: new TextEncoder().encode(`uid:${cleanUid}:vault:v1`),
    },
    ikm,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptUnifiedBackupPayload(
  snapshot: UcredUnifiedBackupSnapshot,
  uid: string
): Promise<string> {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    throw new Error('Device cryptography unavailable.');
  }
  const key = await deriveAccountBackupKey(uid);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(snapshot));
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );
  const envelope: EncryptedBackupEnvelope = {
    v: 1,
    alg: 'AES-GCM',
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(encrypted)),
    uidHash: await sha256Hex(`uid:${uid}`),
    recordCount: countBackupRecords(snapshot).total,
    updatedAt: snapshot.exportedAt || new Date().toISOString(),
  };
  return JSON.stringify(envelope);
}

export async function decryptUnifiedBackupPayload(
  envelopeJson: string,
  uid: string
): Promise<UcredUnifiedBackupSnapshot> {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    throw new Error('Device cryptography unavailable.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(envelopeJson);
  } catch {
    throw new Error('Backup file is corrupted or unreadable.');
  }
  const env = parsed as Partial<EncryptedBackupEnvelope>;
  if (env?.v !== 1 || env?.alg !== 'AES-GCM' || typeof env.iv !== 'string' || typeof env.ct !== 'string') {
    throw new Error('Unrecognized backup format.');
  }
  const expectedUidHash = await sha256Hex(`uid:${uid}`);
  if (env.uidHash && env.uidHash !== expectedUidHash) {
    throw new Error('This backup belongs to a different account.');
  }
  const key = await deriveAccountBackupKey(uid);
  const iv = base64ToBytes(env.iv);
  const ct = base64ToBytes(env.ct);
  const ivCopy = new Uint8Array(iv.byteLength);
  ivCopy.set(iv);
  const ctCopy = new Uint8Array(ct.byteLength);
  ctCopy.set(ct);

  const decrypted = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivCopy },
    key,
    ctCopy
  );
  const jsonText = new TextDecoder().decode(decrypted);
  return parseUnifiedDeviceBackup(JSON.parse(jsonText));
}

export interface RemoteBackupFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

export type DriveAuthErrorReason = 'unauthorized' | 'missing_scope' | 'api_disabled';

export class DriveAuthError extends Error {
  status: number;
  reason: DriveAuthErrorReason;
  constructor(
    status: number,
    message = 'Google backup session expired. Please reconnect Gmail.',
    reason: DriveAuthErrorReason = 'unauthorized'
  ) {
    super(message);
    this.name = 'DriveAuthError';
    this.status = status;
    this.reason = reason;
  }
}

async function buildDriveAuthError(res: Response): Promise<DriveAuthError> {
  let bodyText = '';
  try {
    bodyText = await res.text();
  } catch {
    bodyText = '';
  }
  const lower = bodyText.toLowerCase();
  if (
    lower.includes('accessnotconfigured') ||
    lower.includes('service_disabled') ||
    lower.includes('drive api has not been used')
  ) {
    return new DriveAuthError(
      res.status,
      'Google Drive API is not enabled for this app project. Please enable Google Drive API in Google Cloud Console.',
      'api_disabled'
    );
  }
  if (
    lower.includes('insufficientpermissions') ||
    lower.includes('insufficient_scope') ||
    lower.includes('access_token_scope_insufficient') ||
    lower.includes('insufficient authentication scopes')
  ) {
    return new DriveAuthError(
      res.status,
      'Google Drive backup permission was not granted. Please reconnect Gmail and allow backup access.',
      'missing_scope'
    );
  }
  return new DriveAuthError(
    res.status,
    'Google backup session expired. Please reconnect Gmail.',
    'unauthorized'
  );
}

export async function findAppDataBackupFile(
  accessToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<RemoteBackupFileMeta | null> {
  const q = encodeURIComponent(`name='${UCRED_BACKUP_FILENAME}' and trashed=false`);
  const url = `${DRIVE_FILES_API}?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=5`;
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw await buildDriveAuthError(res);
  }
  if (!res.ok) {
    throw new Error(`Could not check account backup (${res.status}).`);
  }
  const json = (await res.json()) as { files?: RemoteBackupFileMeta[] };
  return json.files && json.files.length > 0 ? json.files[0] : null;
}

export async function downloadEncryptedAppDataBackup(
  accessToken: string,
  fileId: string,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw await buildDriveAuthError(res);
  }
  if (!res.ok) {
    throw new Error(`Could not download account backup (${res.status}).`);
  }
  return res.text();
}

export async function uploadEncryptedAppDataBackup(params: {
  accessToken: string;
  existingFileId?: string | null;
  envelopeJson: string;
  fetchImpl?: typeof fetch;
}): Promise<RemoteBackupFileMeta> {
  const fetchImpl = params.fetchImpl || fetch;
  const boundary = `ucred_backup_${Math.random().toString(36).slice(2, 10)}`;
  const metadata: Record<string, unknown> = {
    name: UCRED_BACKUP_FILENAME,
    mimeType: 'application/json',
  };
  if (!params.existingFileId) {
    metadata.parents = ['appDataFolder'];
  }

  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    params.envelopeJson,
    `--${boundary}--`,
  ].join('\r\n');

  const endpoint = params.existingFileId
    ? `${DRIVE_UPLOAD_API}/${encodeURIComponent(params.existingFileId)}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,modifiedTime,size`;

  const res = await fetchImpl(endpoint, {
    method: params.existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (res.status === 401 || res.status === 403) {
    throw await buildDriveAuthError(res);
  }
  if (!res.ok) {
    throw new Error(`Could not save backup (${res.status}).`);
  }
  return (await res.json()) as RemoteBackupFileMeta;
}

export async function deleteAppDataBackupFile(
  accessToken: string,
  fileId: string,
  fetchImpl: typeof fetch = fetch
): Promise<void> {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}`;
  const res = await fetchImpl(url, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw await buildDriveAuthError(res);
  }
  if (!res.ok && res.status !== 404) {
    throw new Error(`Could not delete remote backup (${res.status}).`);
  }
}
