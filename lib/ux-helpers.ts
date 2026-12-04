import { hasValidImageMagicBytes } from './security';
import { getLocalDateKey } from './i18n';
import type { LedgerTransaction, TxDirection } from './types';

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

export function formatProjectedBalanceLabel(projectedBalance: number): {
  amountText: string;
  status: 'due' | 'advance' | 'settled';
  label: string;
} {
  const abs = Math.abs(projectedBalance);
  const amountText = `₹${abs.toLocaleString('en-IN')}`;
  if (abs < 0.01) {
    return { amountText: '₹0', status: 'settled', label: 'Settled ₹0' };
  }
  if (projectedBalance > 0) {
    return { amountText, status: 'due', label: `${amountText} Due` };
  }
  return { amountText, status: 'advance', label: `${amountText} Advance` };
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
}): string {
  const name = String(params.partyName || 'Customer').trim();
  const abs = Math.abs(params.balance || 0);
  const statusLine =
    abs < 0.01
      ? 'Account Settled: ₹0'
      : params.balance > 0
        ? `Pending Receivable: ₹${abs.toLocaleString('en-IN')}`
        : `Advance Balance: ₹${abs.toLocaleString('en-IN')}`;
  const lines = [
    params.workspaceName ? `${params.workspaceName} — Statement` : 'Ucred Statement',
    `Party: ${name}${params.phone ? ` (+91 ${normalizeIndianPhoneInput(params.phone) || params.phone})` : ''}`,
    statusLine,
  ];
  if (params.upiId && params.balance > 0) {
    lines.push(`Pay via UPI: ${params.upiId}`);
  }
  return lines.join('\n');
}
