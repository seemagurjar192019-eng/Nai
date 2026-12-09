import { hasValidImageMagicBytes } from './security';
import { formatExactINR, getLocalDateKey } from './i18n';
import { transliterateDevanagari } from './bolbahi-parser';
import type { CashbookMode, LedgerTransaction, StaffRole, TxDirection } from './types';

export const MAX_AVATAR_DATA_URL_LENGTH = 85_000;
const RECENT_SEARCHES_STORAGE_KEY = 'ucred_recent_searches_v1';

/**
 * Normalize pasted or typed Indian mobile numbers (e.g. "+91 98765-43210", "09876543210")
 * cleanly to a 10-digit local number.
 */
export function normalizeIndianPhoneInput(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(2, 12);
  }
  return digits.slice(0, 10);
}

/**
 * Compute local YYYY-MM-DD date string shifted by `daysFromToday`.
 */
export function computeDateOffsetIso(daysFromToday: number, baseDate = new Date()): string {
  const copy = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  copy.setDate(copy.getDate() + Math.trunc(daysFromToday));
  return getLocalDateKey(copy);
}

/**
 * Validate base64 data URL for profile & store avatars (JPEG / PNG / WebP + magic byte check).
 */
export function isValidAvatarDataUrl(
  dataUrl: string | null | undefined,
  maxLength = MAX_AVATAR_DATA_URL_LENGTH
): boolean {
  const clean = String(dataUrl || '').trim();
  if (!clean || clean.length > maxLength) return false;
  const match = clean.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return false;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64 = match[2];
  return hasValidImageMagicBytes(base64, mime);
}

export function sanitizeAvatarDataUrl(
  dataUrl: string | null | undefined,
  maxLength = MAX_AVATAR_DATA_URL_LENGTH
): string | undefined {
  const clean = String(dataUrl || '').trim();
  if (!clean) return undefined;
  return isValidAvatarDataUrl(clean, maxLength) ? clean : undefined;
}

/**
 * Client-side center-cropped square compressor for user profile & store pictures.
 * Produces WebP/JPEG <= 192x192 under MAX_AVATAR_DATA_URL_LENGTH so encrypted vaults stay fast.
 */
export async function compressAvatarImageFile(file: File): Promise<string> {
  if (!file) throw new Error('No image selected.');
  if (file.type && !/^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(file.type)) {
    throw new Error('Unsupported image format. Please choose JPG, PNG, or WebP.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width || 192;
    const srcH = img.naturalHeight || img.height || 192;
    const cropSize = Math.max(1, Math.min(srcW, srcH));
    const sx = Math.max(0, Math.floor((srcW - cropSize) / 2));
    const sy = Math.max(0, Math.floor((srcH - cropSize) / 2));

    const sizes = [192, 160, 128];
    const attempts: Array<{ size: number; mime: string; quality: number }> = [];
    for (const size of sizes) {
      attempts.push({ size, mime: 'image/webp', quality: 0.82 });
      attempts.push({ size, mime: 'image/jpeg', quality: 0.76 });
      attempts.push({ size, mime: 'image/jpeg', quality: 0.56 });
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processor unavailable in this browser.');

    for (const attempt of attempts) {
      canvas.width = attempt.size;
      canvas.height = attempt.size;
      ctx.clearRect(0, 0, attempt.size, attempt.size);
      ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, attempt.size, attempt.size);
      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      if (isValidAvatarDataUrl(dataUrl, MAX_AVATAR_DATA_URL_LENGTH)) {
        return dataUrl;
      }
    }
    throw new Error('Selected photo is too complex to compress cleanly. Try another image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Push a genuine user search query to recent-search chips (never pre-seeded with fake prompts).
 */
export function pushRecentSearchTerm(
  current: string[],
  rawTerm: string,
  maxItems = 5
): string[] {
  const term = String(rawTerm || '').trim().slice(0, 48);
  if (term.length < 2) return current;
  const lower = term.toLowerCase();
  const deduped = current.filter((item) => item.trim().toLowerCase() !== lower);
  return [term, ...deduped].slice(0, Math.max(1, maxItems));
}

export function loadRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length >= 2)
      .slice(0, 5);
  } catch {
    return [];
  }
}

export function saveRecentSearches(terms: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = terms
      .filter((x) => typeof x === 'string' && x.trim().length >= 2)
      .slice(0, 5);
    if (clean.length === 0) {
      window.localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } else {
      window.localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Compute live projected ledger balance when entering or editing a transaction before saving.
 */
export function computeProjectedLedgerBalance(
  currentBalance: number,
  direction: TxDirection,
  amount: number,
  editingTx?: Pick<LedgerTransaction, 'direction' | 'amount'> | null
): number {
  const safeCurrent = Number.isFinite(currentBalance) ? currentBalance : 0;
  const cleanAmount = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const revertDelta = editingTx
    ? editingTx.direction === 'given'
      ? -editingTx.amount
      : editingTx.amount
    : 0;
  const nextDelta = direction === 'given' ? cleanAmount : -cleanAmount;
  return Math.round((safeCurrent + revertDelta + nextDelta) * 100) / 100;
}

export function formatProjectedBalanceLabel(
  projectedBalance: number,
  hi = false
): {
  amountText: string;
  status: 'due' | 'advance' | 'settled';
  label: string;
} {
  const abs = Math.abs(projectedBalance);
  const amountText = formatExactINR(abs);
  if (abs < 0.01) {
    return { amountText: '₹0', status: 'settled', label: hi ? 'हिसाब बराबर ₹0' : 'Settled ₹0' };
  }
  if (projectedBalance > 0) {
    return { amountText, status: 'due', label: hi ? `${amountText} बाकी` : `${amountText} Due` };
  }
  return {
    amountText,
    status: 'advance',
    label: hi ? `${amountText} अग्रिम` : `${amountText} Advance`,
  };
}

/**
 * Format clean copy-pasteable party balance summary for WhatsApp / SMS / notes.
 */
export function formatPartySummaryClipboardText(params: {
  partyName: string;
  phone?: string;
  balance: number;
  workspaceName?: string;
  upiId?: string;
  hi?: boolean;
}): string {
  const hi = Boolean(params.hi);
  const name = String(params.partyName || (hi ? 'ग्राहक' : 'Customer')).trim();
  const abs = Math.abs(params.balance || 0);
  const statusLine =
    abs < 0.01
      ? hi
        ? 'हिसाब बराबर: ₹0'
        : 'Account Settled: ₹0'
      : params.balance > 0
        ? hi
          ? `लेना बाकी: ${formatExactINR(abs)}`
          : `Pending Receivable: ${formatExactINR(abs)}`
        : hi
          ? `अग्रिम जमा: ${formatExactINR(abs)}`
          : `Advance Balance: ${formatExactINR(abs)}`;
  const lines = [
    params.workspaceName
      ? `${params.workspaceName} — ${hi ? 'खाता विवरण' : 'Statement'}`
      : hi
        ? 'खाता विवरण'
        : 'Ucred Statement',
    `${hi ? 'पार्टी' : 'Party'}: ${name}${params.phone ? ` (+91 ${normalizeIndianPhoneInput(params.phone) || params.phone})` : ''}`,
    statusLine,
  ];
  if (params.upiId && params.balance > 0) {
    lines.push(`${hi ? 'UPI से भेजें' : 'Pay via UPI'}: ${params.upiId}`);
  }
  return lines.join('\n');
}

/**
 * Phonetic Hinglish + Devanagari normalizer bridging Latin spelling variants ("Ramesh"/"Rmesh"/"रमेश", "Shyam"/"Syam").
 */
export function phoneticNormalize(input: string): string {
  const raw = String(input || '').trim();
  if (!raw) return '';
  const tokens = raw.split(/\s+/).map((tok) =>
    /[\u0900-\u097F]/.test(tok) ? transliterateDevanagari(tok) : tok
  );
  return tokens
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/ph/g, 'f')
    .replace(/bh/g, 'b')
    .replace(/gh/g, 'g')
    .replace(/kh/g, 'k')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/sh/g, 's')
    .replace(/chh/g, 'c')
    .replace(/ch/g, 'c')
    .replace(/v/g, 'w')
    .replace(/q/g, 'k')
    .replace(/z/g, 'j')
    .replace(/(ee|ii|iy)/g, 'i')
    .replace(/(oo|uu)/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function toConsonantSkeleton(phonetic: string): string {
  if (!phonetic) return '';
  return phonetic
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 2) return word;
      return word[0] + word.slice(1).replace(/[aeiou]/g, '');
    })
    .join(' ');
}

/**
 * Checks if `haystack` matches `query` either verbatim, phonetically (Latin <-> Devanagari), or via consonant skeleton.
 */
export function matchesPhoneticQuery(haystack: string | undefined | null, query: string): boolean {
  const qRaw = String(query || '').trim();
  if (!qRaw) return true;
  const hRaw = String(haystack || '');
  if (!hRaw) return false;
  if (hRaw.toLowerCase().includes(qRaw.toLowerCase())) return true;

  const hNorm = phoneticNormalize(hRaw);
  const qNorm = phoneticNormalize(qRaw);
  if (!qNorm) return true;
  if (hNorm.includes(qNorm)) return true;

  const qCompact = qNorm.replace(/\s+/g, '');
  const hCompact = hNorm.replace(/\s+/g, '');
  if (qCompact.length >= 2 && hCompact.includes(qCompact)) return true;

  if (qCompact.length >= 3) {
    const qSkel = toConsonantSkeleton(qNorm).replace(/\s+/g, '');
    const hSkel = toConsonantSkeleton(hNorm).replace(/\s+/g, '');
    if (qSkel.length >= 2 && hSkel.includes(qSkel)) return true;
  }
  return false;
}

/**
 * Checks whether a cash drawer outflow exceeds current physical cash balance in Galla.
 */
export function checkGallaDeficitWarning(
  currentCashBalance: number,
  outflowAmount: number,
  mode: CashbookMode
): { isDeficit: boolean; projectedBalance: number; deficitAmount: number } {
  const cleanOutflow = Math.max(0, Number(outflowAmount) || 0);
  const cleanBal = Number.isFinite(currentCashBalance) ? currentCashBalance : 0;
  if (mode !== 'cash' || cleanOutflow <= 0) {
    return { isDeficit: false, projectedBalance: cleanBal, deficitAmount: 0 };
  }
  const projected = Math.round((cleanBal - cleanOutflow) * 100) / 100;
  return {
    isDeficit: projected < 0,
    projectedBalance: projected,
    deficitAmount: projected < 0 ? Math.abs(projected) : 0,
  };
}

export type RbacAction =
  | 'create_entry'
  | 'edit_entry'
  | 'delete_entry'
  | 'manage_staff'
  | 'manage_settings'
  | 'export_backup'
  | 'clear_vault'
  | 'shift_handover';

/**
 * Role-Based Access Control enforcement for Owner vs Munim (Manager) vs Cashier.
 */
export function isOperatorAllowed(role: StaffRole | undefined | null, action: RbacAction): boolean {
  if (!role || role === 'owner') return true;
  if (role === 'munim') {
    return action === 'create_entry' || action === 'edit_entry' || action === 'shift_handover';
  }
  // cashier
  return action === 'create_entry' || action === 'shift_handover';
}

export function formatStealthSafeAmount(
  formattedAmount: string,
  stealthMode: boolean,
  hideBalance: boolean
): string {
  if (stealthMode) return '₹0';
  if (hideBalance) return '₹••••';
  return formattedAmount;
}

function escapeHtmlSafe(str: string | undefined | null): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReadOnlyPartyStatementHtml(params: {
  shopName: string;
  partyName: string;
  partyPhone?: string;
  balance: number;
  fyLabel: string;
  upiId?: string;
  businessUpiId?: string;
  businessPhone?: string;
  openingBalance?: number;
  hi?: boolean;
  transactions: Array<{
    billDate: string;
    direction: TxDirection;
    amount: number;
    note?: string;
  }>;
}): string {
  const hi = Boolean(params.hi);
  const opening = params.openingBalance || 0;
  let running = opening;
  const sorted = [...params.transactions].sort((a, b) => a.billDate.localeCompare(b.billDate));
  
  const rows = [
    ...(opening !== 0
      ? [
          `<tr><td>-</td><td>${hi ? 'पिछला शेष' : 'Opening Balance (B/F)'}</td><td style="text-align:right;font-weight:600">${formatExactINR(opening)}</td></tr>`,
        ]
      : []),
    ...sorted.map((t) => {
      const isGiven = t.direction === 'given';
      running += isGiven ? t.amount : -t.amount;
      return `<tr><td>${escapeHtmlSafe(t.billDate)}</td><td>${escapeHtmlSafe(
        t.note || (isGiven ? (hi ? 'उधार दिया' : 'Credit Given') : hi ? 'जमा मिला' : 'Payment Received')
      )}</td><td style="text-align:right;color:${isGiven ? '#b91c1c' : '#15803d'};font-weight:700">${isGiven ? '-' : '+'}${formatExactINR(Math.abs(t.amount))}</td></tr>`;
    }),
  ].join('');

  const netText =
    Math.abs(params.balance) < 0.01
      ? hi
        ? 'हिसाब बराबर ₹0'
        : 'Settled ₹0'
      : params.balance > 0
        ? hi
          ? `लेना बाकी: ${formatExactINR(params.balance)}`
          : `Receivable Due: ${formatExactINR(params.balance)}`
        : hi
          ? `अग्रिम जमा: ${formatExactINR(Math.abs(params.balance))}`
          : `Advance Balance: ${formatExactINR(Math.abs(params.balance))}`;

  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtmlSafe(params.partyName)} ${hi ? 'खाता विवरण' : 'Statement'}</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;padding:16px;max-width:640px;margin:0 auto}header{background:#0f172a;color:#fff;padding:16px;border-radius:14px;margin-bottom:14px}table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0}th,td{padding:10px 12px;border-bottom:1px solid #f1f5f9;font-size:13px;text-align:left}th{background:#f1f5f9;font-size:11px;text-transform:uppercase}</style></head><body><header><div style="font-size:12px;opacity:.7">${escapeHtmlSafe(params.shopName)} · ${hi ? 'खाता विवरण' : 'Read-Only Statement'} (${escapeHtmlSafe(params.fyLabel)})</div><h2 style="margin:4px 0 2px">${escapeHtmlSafe(params.partyName)}</h2><div style="font-size:14px;font-weight:700">${escapeHtmlSafe(netText)}</div>${params.upiId && params.balance > 0 ? `<div style="margin-top:6px;font-size:12px">UPI: ${escapeHtmlSafe(params.upiId)}</div>` : ''}</header><table><thead><tr><th>${hi ? 'तारीख' : 'Date'}</th><th>${hi ? 'विवरण' : 'Details'}</th><th style="text-align:right">${hi ? 'राशि' : 'Amount'}</th></tr></thead><tbody>${rows || `<tr><td colspan="3">${hi ? 'इस अवधि में कोई एंट्री नहीं।' : 'No entries in selected period.'}</td></tr>`}</tbody></table></body></html>`;
}

export function buildTransactionMetaParts(params: {
  timeLabel: string;
  createdByName?: string;
  gallaSynced?: boolean;
  showStaffAudit?: boolean;
}): string[] {
  const parts: string[] = [];
  if (params.timeLabel) parts.push(params.timeLabel);
  const creator = (params.createdByName || '').trim();
  if (
    params.showStaffAudit &&
    creator &&
    creator !== 'Shop Owner' &&
    creator !== 'मालिक'
  ) {
    parts.push(creator);
  }
  if (params.gallaSynced) parts.push('Cashbook');
  return parts;
}
