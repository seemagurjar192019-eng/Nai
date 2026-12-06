'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { useDrag } from '@use-gesture/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calculator,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  Copy,
  Delete,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Merge,
  MessageCircle,
  MessageSquare,
  Mic,
  Phone,
  QrCode,
  Receipt,
  Scale,
  Search,
  Smartphone,
  Trash2,
  UserCog,
  X,
  Printer,
  Globe,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  blockNonNumericKeys,
  buildReminderMessage,
  buildTieredReminderMessage,
  buildSmsUrl,
  buildTransactionSlipMessage,
  buildUpiUri,
  buildWhatsAppUrl,
  compressImageToDataUrl,
  formatDateHeading,
  formatExactINR,
  formatINR,
  formatTimeOnly,
  getAppCopy,
  getAvatarColor,
  getLocalDateKey,
  getUIStrings,
  isValidIndianMobile,
  sanitizeAmountInput,
} from '@/lib/i18n';
import {
  getPersonaCapabilities,
  resolveWorkspaceDisplayName,
  type PersonaCapabilities,
} from '@/lib/persona';
import { findRecentDuplicateTransaction } from '@/lib/duplicate-guard';
import {
  calculateMonthlySimpleInterest,
  estimateInterestDaysForParty,
} from '@/lib/vyaaj-interest';
import { useBackStack } from '@/hooks/useBackStack';
import { useNativeViewport } from '@/hooks/useNativeViewport';
import { Capacitor } from '@capacitor/core';
import {
  copyTextNatively,
  openExternalNativeUrl,
  requestNativeMicrophonePermission,
  saveAndShareDocument,
} from '@/lib/native-permissions';
import {
  buildPartyLedgerPdfBase64,
  buildLegalDemandNoticePdfBase64,
} from '@/lib/pdf-statement';
import {
  formatEscPosPartyStatement,
  printEscPosViaBluetooth,
} from '@/lib/thermal-printer';
import {
  computeDateOffsetIso,
  computeProjectedLedgerBalance,
  formatPartySummaryClipboardText,
  formatProjectedBalanceLabel,
  normalizeIndianPhoneInput,
  matchesPhoneticQuery,
  buildReadOnlyPartyStatementHtml,
} from '@/lib/ux-helpers';
import type {
  Business,
  CashbookMode,
  LanguageCode,
  LedgerAccount,
  LedgerTransaction,
  PartyTag,
  TxDirection,
} from '@/types';
import { haptics } from '@/utils/haptics';
import { shouldDismissSheetDrag } from '@/lib/motion-physics';
import { OdometerNumber } from '../motion/OdometerNumber';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import {
  SNAPPY_SPRING,
  SPATIAL_SPRING,
  TACTILE_TAP_ANIMATION,
} from '../motion/SpatialMotionEngine';
import {
  IOS26_SPRING,
  dispatchIslandToast,
  useModalDepthRegistration,
} from '@/src/components/LiquidGlassSystem';

const emptySubscribe = () => () => {};

export interface PartyStatementViewProps {
  account: LedgerAccount;
  allAccounts?: LedgerAccount[];
  business: Business;
  language: LanguageCode;
  transactions: LedgerTransaction[];
  fyLabel?: string;
  openingBalance?: number;
  capabilities?: PersonaCapabilities;
  hideBalance?: boolean;
  onToggleHideBalance?: () => void;
  onBack: () => void;
  onAddTransaction: (payload: {
    direction: TxDirection;
    amount: number;
    note: string;
    billDate: string;
    billImage: string;
    syncToGalla?: { mode: CashbookMode } | null;
  }) => Promise<void>;
  onUpdateTransaction: (
    tx: LedgerTransaction,
    patch: {
      direction: TxDirection;
      amount: number;
      note: string;
      billDate: string;
      billImage: string;
    }
  ) => Promise<void>;
  onDeleteTransaction: (tx: LedgerTransaction) => Promise<void>;
  onUpdateAccount: (patch: {
    name?: string;
    phone?: string;
    dueDate?: string;
    creditLimit?: number;
    promiseDate?: string;
    promiseNote?: string;
    tag?: PartyTag;
  }) => Promise<void>;
  onMergeAccount?: (targetAccountId: string) => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onOpenVoiceForCustomer: (name: string) => void;
  onOpenCreateBill: (customerName: string, customerPhone: string) => void;
  onOpenParchiScanner?: () => void;
}

const KEYPAD_BUTTONS = [
  '1', '2', '3', 'BACK',
  '4', '5', '6', '×',
  '7', '8', '9', '-',
  '.', '0', '=', '+',
] as const;

const DETAIL_SPRING = SPATIAL_SPRING;
const ACCORDION_SPRING = SNAPPY_SPRING;

function evaluateCalcExpression(expr: string): number {
  const sanitized = expr.replace(/×/g, '*').replace(/[^0-9+\-*/.]/g, '');
  if (!sanitized) return 0;
  try {
    const tokens = sanitized.match(/(\d+(?:\.\d+)?|[+\-*/])/g);
    if (!tokens || tokens.length === 0) return 0;
    let total = parseFloat(tokens[0]) || 0;
    for (let i = 1; i < tokens.length; i += 2) {
      const op = tokens[i];
      const next = parseFloat(tokens[i + 1]);
      if (Number.isNaN(next)) break;
      if (op === '+') total += next;
      else if (op === '-') total -= next;
      else if (op === '*') total *= next;
      else if (op === '/' && next !== 0) total /= next;
    }
    return Math.max(0, Math.round(total * 100) / 100);
  } catch {
    return 0;
  }
}

/**
 * Z-Axis Foreground Party Statement View (`layoutId={`party-card-${account.id}`}`).
 * Chronological financial timeline cards with tap-to-expand inline accordion drawer
 * ('Edit', 'Delete (with Undo)', 'Share WhatsApp Slip') and swipe-right dismiss gesture.
 */
export const PartyStatementView: React.FC<PartyStatementViewProps> = ({
  account,
  allAccounts = [],
  business,
  language,
  transactions,
  fyLabel,
  openingBalance = 0,
  capabilities: capabilitiesProp,
  hideBalance = false,
  onToggleHideBalance,
  onBack,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onUpdateAccount,
  onMergeAccount,
  onDeleteAccount,
  onOpenVoiceForCustomer,
  onOpenCreateBill,
  onOpenParchiScanner,
}) => {
  const t = getUIStrings(language);
  const copy = getAppCopy(language);
  const prefersReducedMotion = useReducedMotion();
  const { isKeyboardOpen } = useNativeViewport();
  const sheetDragControls = useDragControls();
  const capabilities = useMemo(
    () => capabilitiesProp || getPersonaCapabilities(account.personaContext || 'personal', language),
    [capabilitiesProp, account.personaContext, language]
  );
  const [calcInputFocused, setCalcInputFocused] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'given' | 'received' | 'photos'>(
    'all'
  );
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null);
  const [swipeBackX, setSwipeBackX] = useState(0);
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showDueModal, setShowDueModal] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [brokenImgIds, setBrokenImgIds] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState('');
  const [summaryCopied, setSummaryCopied] = useState(false);

  // Edit profile & promise-to-pay form
  const [editName, setEditName] = useState(account.name);
  const [editPhone, setEditPhone] = useState(account.phone);
  const [editDueDate, setEditDueDate] = useState(account.dueDate);
  const [editPromiseDate, setEditPromiseDate] = useState(account.promiseDate || '');
  const [editPromiseNote, setEditPromiseNote] = useState(account.promiseNote || '');
  const [editCreditLimit, setEditCreditLimit] = useState(
    account.creditLimit ? String(account.creditLimit) : ''
  );
  const [editTag, setEditTag] = useState<PartyTag>(account.tag || 'regular');
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [mergeBusy, setMergeBusy] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [dueSaving, setDueSaving] = useState(false);
  const [dueError, setDueError] = useState('');
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState(false);

  // Vyaaj (Simple Monthly Interest) calculator modal
  const [showVyaajModal, setShowVyaajModal] = useState(false);
  const [vyaajRatePct, setVyaajRatePct] = useState('2');
  const [vyaajDays, setVyaajDays] = useState('30');
  const [vyaajPosting, setVyaajPosting] = useState(false);

  // 3-Tier WhatsApp reminder sheet
  const [showReminderSheet, setShowReminderSheet] = useState(false);
  const [reminderTier, setReminderTier] = useState<'friendly' | 'gentle' | 'firm'>('gentle');
  const [includeTwoWayLink, setIncludeTwoWayLink] = useState(false);

  // Calculator transaction modal (Add or Edit mode)
  const [calcDirection, setCalcDirection] = useState<TxDirection | null>(null);
  const [editingTx, setEditingTx] = useState<LedgerTransaction | null>(null);
  const [calcExpr, setCalcExpr] = useState('0');
  const [calcNote, setCalcNote] = useState('');
  const [calcDate, setCalcDate] = useState(() => getLocalDateKey());
  const [calcBillImage, setCalcBillImage] = useState('');
  const [syncGallaMode, setSyncGallaMode] = useState<CashbookMode | null>(null);
  const [calcSaving, setCalcSaving] = useState(false);
  const [calcError, setCalcError] = useState('');
  const [calcDuplicateWarn, setCalcDuplicateWarn] = useState<{
    amount: number;
    minutesAgo: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Swipe-right scrub back to cockpit without interfering with vertical timeline scroll
  const bindSwipeBack = useDrag(
    ({ down, movement: [mx], velocity: [vx], tap }) => {
      if (tap) return;
      if (down) {
        if (mx > 0) setSwipeBackX(Math.min(180, mx * 0.72));
      } else {
        if (mx > 90 || (mx > 45 && vx > 0.45)) {
          haptics.swipe();
          setSwipeBackX(0);
          onBack();
        } else {
          setSwipeBackX(0);
        }
      }
    },
    {
      axis: 'x',
      filterTaps: true,
      threshold: 14,
    }
  );

  // LIFO Hardware Back & Escape registration
  useBackStack(true, onBack);
  useBackStack(Boolean(calcDirection && !calcSaving), () => setCalcDirection(null));
  useBackStack(showProfileDrawer && !profileSaving && !mergeBusy, () =>
    setShowProfileDrawer(false)
  );
  useBackStack(showQrModal, () => setShowQrModal(false));
  useBackStack(showDueModal && !dueSaving, () => setShowDueModal(false));
  useBackStack(showVyaajModal && !vyaajPosting, () => setShowVyaajModal(false));
  useBackStack(showReminderSheet, () => setShowReminderSheet(false));
  useBackStack(Boolean(previewImage), () => setPreviewImage(null));

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  useModalDepthRegistration(Boolean(calcDirection) || Boolean(previewImage) || showReminderSheet);

  // Chronological entries + running balance per transaction
  const timeline = useMemo(() => {
    const sortedAsc = [...transactions].sort((a, b) => a.billDate.localeCompare(b.billDate));
    const withRunning: Array<{ tx: LedgerTransaction; runningBalance: number }> = [];
    let running = 0;
    for (const tx of sortedAsc) {
      running += tx.direction === 'given' ? tx.amount : -tx.amount;
      running = Math.round(running * 100) / 100;
      withRunning.push({ tx, runningBalance: running });
    }

    const filtered = withRunning.filter((item) => {
      if (timelineFilter === 'given' && item.tx.direction !== 'given') return false;
      if (timelineFilter === 'received' && item.tx.direction !== 'received') return false;
      if (timelineFilter === 'photos' && !item.tx.billImage) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim();
        return (
          matchesPhoneticQuery(item.tx.note, q) ||
          matchesPhoneticQuery(item.tx.voiceRaw || '', q) ||
          String(item.tx.amount).includes(q)
        );
      }
      return true;
    });

    const groups: Array<{ dateLabel: string; items: typeof withRunning }> = [];
    for (const item of filtered) {
      const label = formatDateHeading(item.tx.billDate);
      const last = groups[groups.length - 1];
      if (!last || last.dateLabel !== label) {
        groups.push({ dateLabel: label, items: [item] });
      } else {
        last.items.push(item);
      }
    }
    return groups;
  }, [transactions, searchQuery, timelineFilter]);

  const openCalculator = (dir: TxDirection) => {
    haptics.tap();
    setEditingTx(null);
    setCalcDirection(dir);
    setCalcExpr('0');
    setCalcNote('');
    setCalcDate(getLocalDateKey());
    setCalcBillImage('');
    setSyncGallaMode(null);
    setCalcError('');
    setCalcDuplicateWarn(null);
  };

  const openEditCalculator = (tx: LedgerTransaction) => {
    haptics.tap();
    setEditingTx(tx);
    setCalcDirection(tx.direction);
    setCalcExpr(String(tx.amount));
    setCalcNote(tx.note || '');
    setCalcDate((tx.billDate || '').slice(0, 10) || getLocalDateKey());
    setCalcBillImage(tx.billImage || '');
    setSyncGallaMode(null);
    setCalcError('');
    setCalcDuplicateWarn(null);
  };

  const handleKeypadPress = (key: string, skipHaptic = false) => {
    if (!skipHaptic) haptics.keypad();
    setCalcError('');
    setCalcDuplicateWarn(null);
    if (key === 'BACK') {
      setCalcExpr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '=') {
      const val = evaluateCalcExpression(calcExpr);
      setCalcExpr(String(val));
      return;
    }
    if (['+', '-', '×'].includes(key)) {
      setCalcExpr((prev) => {
        if (/[+\-×]$/.test(prev)) return prev.slice(0, -1) + key;
        return prev + key;
      });
      return;
    }
    if (key === '.') {
      const lastSegment = calcExpr.split(/[+\-×]/).pop() || '';
      if (lastSegment.includes('.')) return;
      setCalcExpr((prev) => prev + '.');
      return;
    }
    setCalcExpr((prev) => (prev === '0' ? key : (prev + key).slice(0, 16)));
  };

  const calcNumericAmount = evaluateCalcExpression(calcExpr);

  const calcLimitWarning = useMemo(() => {
    if (!account.creditLimit || account.creditLimit <= 0 || calcDirection !== 'given') return null;
    const base = editingTx
      ? account.balance - (editingTx.direction === 'given' ? editingTx.amount : -editingTx.amount)
      : account.balance;
    const projected = base + calcNumericAmount;
    if (projected > account.creditLimit) {
      return {
        limit: account.creditLimit,
        projected,
        excess: Math.round((projected - account.creditLimit) * 100) / 100,
      };
    }
    return null;
  }, [account.creditLimit, account.balance, calcDirection, calcNumericAmount, editingTx]);

  const handleConfirmCalc = async (ignoreDuplicate = false) => {
    if (!calcDirection) return;
    const amt = evaluateCalcExpression(calcExpr);
    if (amt <= 0) {
      setCalcError('Enter an amount greater than ₹0.');
      return;
    }
    if (!editingTx && !ignoreDuplicate) {
      const dup = findRecentDuplicateTransaction({
        transactions,
        accountId: account.id,
        direction: calcDirection,
        amount: amt,
      });
      if (dup) {
        setCalcDuplicateWarn({ amount: amt, minutesAgo: dup.minutesAgo });
        return;
      }
    }
    setCalcDuplicateWarn(null);
    setCalcSaving(true);
    try {
      const nowTime = new Date().toTimeString().slice(0, 8);
      const isoDate =
        editingTx && editingTx.billDate.startsWith(calcDate)
          ? editingTx.billDate
          : new Date(`${calcDate}T${nowTime}`).toISOString();

      if (editingTx) {
        await onUpdateTransaction(editingTx, {
          direction: calcDirection,
          amount: amt,
          note: calcNote.trim(),
          billDate: isoDate,
          billImage: calcBillImage,
        });
      } else {
        await onAddTransaction({
          direction: calcDirection,
          amount: amt,
          note: calcNote.trim(),
          billDate: isoDate,
          billImage: calcBillImage,
          syncToGalla: capabilities.showGalla && syncGallaMode ? { mode: syncGallaMode } : null,
        });
      }
      haptics.success();
      setCalcSaving(false);
      setCalcDirection(null);
      setEditingTx(null);
    } catch (err) {
      setCalcSaving(false);
      setCalcError(err instanceof Error ? err.message : 'Failed to save transaction.');
    }
  };

  const handleKeypadPressRef = useRef(handleKeypadPress);
  const handleConfirmCalcRef = useRef(handleConfirmCalc);
  useEffect(() => {
    handleKeypadPressRef.current = handleKeypadPress;
    handleConfirmCalcRef.current = handleConfirmCalc;
  });

  useEffect(() => {
    if (!calcDirection || calcSaving) return;
    const handleKey = (e: KeyboardEvent) => {
      const active = document.activeElement?.tagName;
      if (active === 'INPUT' || active === 'TEXTAREA') return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleKeypadPressRef.current(e.key);
      } else if (['+', '-', '*', '/'].includes(e.key)) {
        e.preventDefault();
        handleKeypadPressRef.current(e.key === '*' ? '×' : e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        handleKeypadPressRef.current('.');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeypadPressRef.current('BACK');
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        haptics.tap();
        setCalcExpr('0');
      } else if (e.key === '=' || e.key === 'Enter') {
        e.preventDefault();
        if (/[+\-×]/.test(calcExpr)) {
          handleKeypadPressRef.current('=');
        } else {
          void handleConfirmCalcRef.current(false);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setCalcDirection(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [calcDirection, calcSaving, calcExpr]);

  const handleDictateNote = async () => {
    setCalcError('');
    const perm = await requestNativeMicrophonePermission();
    if (!perm.granted) {
      setCalcError(perm.error || 'Microphone permission is needed to dictate a note.');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setCalcError(
        copy.isHindi
          ? 'इस डिवाइस पर वॉयस टाइपिंग उपलब्ध नहीं है। कृपया लिखकर दर्ज करें।'
          : 'Live voice dictation is unavailable on this device. Please type the note.'
      );
      return;
    }
    try {
      const rec = new SR();
      rec.lang = copy.isHindi ? 'hi-IN' : 'en-IN';
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || '';
        if (spoken) setCalcNote((prev) => (prev ? `${prev} ${spoken}` : spoken));
      };
      rec.start();
    } catch {
      setCalcError(
        copy.isHindi
          ? 'वॉयस टाइपिंग शुरू नहीं हो सकी। कृपया लिखकर दर्ज करें।'
          : 'Could not start voice dictation. Please type the note.'
      );
    }
  };

  const handleBillPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setCalcBillImage(dataUrl);
    } catch {
      setCalcError(
        copy.isHindi
          ? 'फ़ोटो लोड नहीं हो सकी। कृपया छोटी फ़ोटो चुनें।'
          : 'Could not process photo. Try a smaller image.'
      );
    }
  };

  const handleExportReadOnlyHtml = async () => {
    haptics.tap();
    const htmlContent = buildReadOnlyPartyStatementHtml({
      partyName: account.name,
      partyPhone: account.phone,
      balance: account.balance,
      shopName: business.name || 'Ucred',
      businessPhone: business.phone,
      businessUpiId: business.upiId,
      transactions,
      openingBalance: openingBalance || 0,
      fyLabel: fyLabel || 'All Time',
      hi: copy.isHindi,
    });
    const slug = account.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'party';
    const res = await saveAndShareDocument({
      fileName: `ucred-${slug}-statement.html`,
      content: htmlContent,
      isBase64: false,
      mimeType: 'text/html',
      title: copy.isHindi ? `${account.name} का डिजिटल खाता विवरण` : `${account.name} Interactive Statement`,
      text: copy.isHindi ? `${account.name} का खाता विवरण` : `Self-contained HTML statement for ${account.name}`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success
        ? (copy.isHindi ? 'HTML खाता विवरण सहेजा गया' : 'Interactive HTML Statement saved')
        : (res.error || (copy.isHindi ? 'HTML सहेजने में विफल' : 'Failed to save HTML')),
    });
  };

  const handleExportLegalDemandNotice = async () => {
    haptics.tap();
    const base64 = buildLegalDemandNoticePdfBase64({
      senderBusinessName: business.name || 'Ucred',
      senderAddress: business.address,
      senderPhone: business.phone,
      recipientName: account.name,
      recipientPhone: account.phone,
      principalOrInvoiceDue: account.balance,
      totalDue: account.balance,
      referenceSummary: `Ledger statement balance for ${account.name}`,
      noticeDays: 15,
      generatedDate: new Date().toISOString().slice(0, 10),
    });
    if (!base64) {
      dispatchIslandToast({ kind: 'error', title: 'Could not create legal notice' });
      return;
    }
    const slug = account.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'party';
    const res = await saveAndShareDocument({
      fileName: `ucred-legal-notice-${slug}.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: `15-Day Legal Demand Notice: ${account.name}`,
      text: `Statutory demand notice for ${account.name}`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success ? 'Legal Demand Notice saved' : (res.error || 'Failed to save PDF'),
    });
  };

  const handlePrintThermalPartyStatement = async () => {
    haptics.tap();
    const bytes = formatEscPosPartyStatement({
      businessName: business.name || 'Ucred',
      partyName: account.name,
      partyPhone: account.phone,
      balance: account.balance,
      transactions: transactions.slice(0, 15),
      openingBalance: openingBalance || 0,
      generatedDate: getLocalDateKey(),
    });
    const res = await printEscPosViaBluetooth(bytes);
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.message,
    });
  };

  const workspaceDisplayName = resolveWorkspaceDisplayName(
    business.name,
    capabilities.focus,
    language
  );

  const reminderMsg = buildReminderMessage({
    customerName: account.name,
    amount: account.balance,
    shopName: workspaceDisplayName,
    upiId: business.upiId,
    language,
  });

  const upiUri = buildUpiUri(
    business.upiId || 'merchant@upi',
    workspaceDisplayName,
    account.balance > 0 ? account.balance : undefined
  );

  const absBal = Math.abs(account.balance);
  const balLabel =
    account.balance > 0 ? t.due : account.balance < 0 ? t.advance : t.settled;

  const hideKeypadForKeyboard = isKeyboardOpen || calcInputFocused;

  let runningRowIdx = 0;

  return (
    <motion.div
      layoutId={`party-card-${account.id}`}
      transition={DETAIL_SPRING}
      drag={prefersReducedMotion || isKeyboardOpen ? false : 'y'}
      dragControls={sheetDragControls}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.42 }}
      onDragEnd={(_, info) => {
        if (isKeyboardOpen) return;
        if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
          haptics.swipe();
          onBack();
        }
      }}
      {...(bindSwipeBack() as Record<string, unknown>)}
      style={{
        x: prefersReducedMotion ? 0 : swipeBackX,
        touchAction: 'pan-y',
      }}
      className="flex flex-col h-full rounded-[34px] ios-liquid-glass-thick overflow-hidden will-change-transform"
    >
      {/* Drag-Down Pull Bar for Z-Axis Sheet Dismiss */}
      <div
        onPointerDown={(e) => sheetDragControls.start(e)}
        aria-label="Pull down to close statement"
        className="no-print pt-2.5 pb-1 flex justify-center cursor-grab active:cursor-grabbing touch-none"
      >
        <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35" />
      </div>

      {/* Statement Header Bar */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, a, input')) return;
          sheetDragControls.start(e);
        }}
        className="no-print ios-progressive-header bg-transparent border-b border-[var(--surface-border)]"
      >
        <div className="px-2.5 sm:px-3 py-2 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onBack();
              }}
              aria-label="Back to Ledger"
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] active:scale-95 transition shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-bold font-display text-sm flex items-center justify-center shrink-0 shadow-xs"
            >
              {account.name.charAt(0).toUpperCase()}
            </div>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setEditName(account.name);
                setEditPhone(account.phone);
                setEditDueDate(account.dueDate);
                setEditPromiseDate(account.promiseDate || '');
                setEditPromiseNote(account.promiseNote || '');
                setEditCreditLimit(account.creditLimit ? String(account.creditLimit) : '');
                setEditTag(account.tag || 'regular');
                setMergeTargetId('');
                setConfirmDeleteCustomer(false);
                setShowProfileDrawer(true);
              }}
              className="text-left flex-1 min-w-0 min-h-[40px] flex flex-col justify-center"
            >
              <h2 className="font-display text-[15px] sm:text-base font-extrabold text-[var(--ink)] truncate">
                {account.name}
              </h2>
              <p className="text-[11px] font-semibold text-[var(--brand-accent)] truncate">
                {copy.isHindi ? 'प्रोफ़ाइल देखें' : 'View Profile'}
                {account.tag && account.tag !== 'regular' ? ` · ${account.tag.toUpperCase()}` : ''}
                {account.creditLimit ? ` · ${copy.isHindi ? 'सीमा' : 'Limit'} ${formatExactINR(account.creditLimit)}` : ''}
                {account.promiseDate ? ` · ${copy.isHindi ? 'वादा' : 'Promise'} ${account.promiseDate}` : ''}
              </p>
            </button>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {account.balance > 0 && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  const estDays = estimateInterestDaysForParty(
                    account,
                    transactions,
                    getLocalDateKey()
                  );
                  setVyaajDays(String(estDays));
                  setShowVyaajModal(true);
                }}
                aria-label={copy.isHindi ? 'ब्याज कैलकुलेटर' : 'Interest Calculator'}
                title={copy.isHindi ? 'मासिक ब्याज कैलकुलेटर' : 'Calculate Monthly Interest'}
                className="w-9 h-10 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
              >
                <Calculator className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                haptics.tap();
                const pdfBase64 = buildPartyLedgerPdfBase64({
                  business,
                  account,
                  transactions,
                  fyLabel: fyLabel || (copy.isHindi ? 'सभी वर्ष' : 'All Time'),
                  openingBalance: openingBalance || 0,
                  generatedDate: getLocalDateKey(),
                });
                if (!pdfBase64) {
                  dispatchIslandToast({
                    kind: 'error',
                    title: copy.isHindi ? 'PDF नहीं बन सका' : 'Could not create PDF',
                  });
                  return;
                }
                const slug = account.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'party';
                const res = await saveAndShareDocument({
                  fileName: `ucred-${slug}-statement.pdf`,
                  content: pdfBase64,
                  isBase64: true,
                  mimeType: 'application/pdf',
                  title: copy.isHindi ? `${account.name} का खाता विवरण` : `${account.name} Statement`,
                  text: copy.isHindi
                    ? `${account.name} का खाता लेज़र (${fyLabel || 'सभी वर्ष'})`
                    : `Ledger statement for ${account.name} (${fyLabel || 'All Time'})`,
                });
                dispatchIslandToast({
                  kind: res.success ? 'added' : 'error',
                  title: res.success
                    ? (copy.isHindi ? 'PDF खाता विवरण सहेजा गया' : 'Standard PDF statement saved')
                    : res.error || (copy.isHindi ? 'PDF निर्यात करने में विफल' : 'Could not export PDF statement'),
                });
              }}
              aria-label={copy.isHindi ? 'PDF स्टेटमेंट डाउनलोड करें' : 'Download PDF Statement'}
              title={copy.isHindi ? 'A4 PDF स्टेटमेंट डाउनलोड करें' : 'Download Standard A4 PDF Statement'}
              className="w-9 h-10 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
            >
              <FileText className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handlePrintThermalPartyStatement()}
              aria-label={copy.isHindi ? '58mm थर्मल रसीद प्रिंट करें' : 'Print 58mm Thermal Slip'}
              title={copy.isHindi ? 'ब्लूटूथ से 58mm थर्मल रसीद प्रिंट करें' : 'Print 58mm Thermal Slip via Bluetooth'}
              className="w-9 h-10 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleExportReadOnlyHtml()}
              aria-label={copy.isHindi ? 'डिजिटल HTML स्टेटमेंट निर्यात करें' : 'Export Interactive HTML Statement'}
              title={copy.isHindi ? 'इंटरएक्टिव HTML स्टेटमेंट निर्यात करें' : 'Export Standalone Interactive HTML Statement'}
              className="w-9 h-10 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
            >
              <Globe className="w-4 h-4" />
            </button>
            {account.balance > 0 && (
              <button
                type="button"
                onClick={() => void handleExportLegalDemandNotice()}
                aria-label={copy.isHindi ? '15-दिन कानूनी नोटिस' : '15-Day Statutory Legal Demand Notice'}
                title={copy.isHindi ? '15-दिन कानूनी मांग नोटिस PDF' : '15-Day Statutory Legal Demand Notice PDF'}
                className="w-9 h-10 rounded-full flex items-center justify-center text-[var(--credit-red)] hover:bg-[var(--credit-tint)] active:scale-95 transition"
              >
                <Scale className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                haptics.tap();
                const text = formatPartySummaryClipboardText({
                  partyName: account.name,
                  phone: account.phone,
                  balance: account.balance,
                  workspaceName: workspaceDisplayName,
                  upiId: business.upiId,
                  hi: copy.isHindi,
                });
                const ok = await copyTextNatively(text);
                if (ok) {
                  setSummaryCopied(true);
                  setTimeout(() => setSummaryCopied(false), 2000);
                }
              }}
              aria-label={copy.isHindi ? 'खाता सारांश कॉपी करें' : 'Copy Statement Summary'}
              title={copy.isHindi ? 'खाता सारांश कॉपी करें' : 'Copy Party Summary'}
              className="w-9 h-10 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
            >
              {summaryCopied ? (
                <Check className="w-4 h-4 text-[var(--debit-green)]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setSearchOpen((v) => !v);
              }}
              aria-label={copy.isHindi ? 'लेन-देन खोजें' : 'Search entries'}
              className="w-9 h-10 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>

        {(onToggleHideBalance || (onOpenParchiScanner && capabilities.focus !== 'personal')) && (
          <div className="px-3 pb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {onOpenParchiScanner && capabilities.focus !== 'personal' && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onOpenParchiScanner();
                  }}
                  aria-label={copy.isHindi ? 'रसीद स्कैन' : 'Scan Receipt'}
                  className="min-h-[32px] px-2.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 hover:bg-[var(--brand-tint)] active:scale-95 transition"
                >
                  <Camera className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  <span>{copy.isHindi ? 'रसीद स्कैन' : 'Scan Receipt'}</span>
                </button>
              )}
              {onToggleHideBalance && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onToggleHideBalance();
                  }}
                  aria-label={hideBalance ? (copy.isHindi ? 'रकम दिखाएं' : 'Show balances') : (copy.isHindi ? 'रकम छिपाएं' : 'Hide balances')}
                  className="min-h-[32px] px-2.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 hover:bg-[var(--brand-tint)] active:scale-95 transition"
                >
                  {hideBalance ? <EyeOff className="w-3.5 h-3.5 text-[var(--ink-muted)]" /> : <Eye className="w-3.5 h-3.5 text-[var(--ink-muted)]" />}
                  <span>{hideBalance ? (copy.isHindi ? 'रकम दिखाएं' : 'Show ₹') : (copy.isHindi ? 'रकम छिपाएं' : 'Hide ₹')}</span>
                </button>
              )}
            </div>
            {account.balance > 0 && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  const estDays = estimateInterestDaysForParty(
                    account,
                    transactions,
                    getLocalDateKey()
                  );
                  setVyaajDays(String(estDays));
                  setShowVyaajModal(true);
                }}
                className="min-h-[32px] px-2.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-semibold text-[var(--ink)] inline-flex items-center gap-1 hover:bg-[var(--brand-tint)] active:scale-95 transition"
              >
                <Calculator className="w-3 h-3 text-[var(--ink-muted)]" />
                <span>{copy.isHindi ? 'ब्याज' : 'Interest'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Credit Limit Exceeded & Low Trust Score Badges */}
      {account.creditLimit && account.balance > account.creditLimit && (
        <div className="no-print mx-3 mt-2 rounded-2xl bg-[var(--credit-tint)] border border-[var(--credit-red)]/20 px-3.5 py-2 text-xs font-bold text-[var(--credit-red)] flex items-center justify-between gap-2 shadow-xs">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Credit Limit of {formatExactINR(account.creditLimit)} Exceeded by {formatExactINR(account.balance - account.creditLimit)}!
            </span>
          </span>
        </div>
      )}
      {account.trustScore !== undefined && account.trustScore < 50 && (
        <div className="no-print mx-3 mt-1.5 rounded-2xl bg-[var(--alert-tint)] border border-[var(--alert-amber)]/20 px-3.5 py-1.5 text-xs font-semibold text-[var(--alert-amber)] flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Low Trust Score ({account.trustScore}%) · High delayed payment risk</span>
        </div>
      )}

      {searchOpen && (
        <div className="no-print px-4 py-2 border-b border-[var(--surface-border)]">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes or ₹ amount..."
            className="w-full min-h-[44px] rounded-2xl bg-[var(--app-bg)] px-3.5 text-base outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
          />
        </div>
      )}

      {/* Timeline Filter Strip */}
      {transactions.length > 0 && (
        <div className="no-print px-3 py-2 border-b border-[var(--surface-border)]">
          <div className="grid grid-cols-4 rounded-2xl ios-liquid-glass-regular p-1">
            {(
              [
                { id: 'all', label: copy.all },
                { id: 'given', label: copy.isHindi ? copy.credit : 'You Gave' },
                { id: 'received', label: copy.isHindi ? copy.received : 'You Got' },
                { id: 'photos', label: copy.isHindi ? 'फ़ोटो' : 'Photos' },
              ] as const
            ).map((f) => {
              const active = timelineFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setTimelineFilter(f.id);
                  }}
                  className={`relative min-h-[40px] px-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                    active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={prefersReducedMotion ? undefined : 'partyTimelineFilterSeg'}
                      transition={ACCORDION_SPRING}
                      className="absolute inset-0 rounded-xl ios-liquid-glass-thick shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {actionError && (
        <div className="no-print mx-3 mt-2 rounded-2xl bg-[var(--credit-tint)] px-3.5 py-2.5 text-xs font-bold text-[var(--credit-red)] flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            aria-label="Dismiss error"
            className="min-w-[32px] min-h-[32px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Printable Header Summary */}
      <div className="hidden print:flex items-start justify-between gap-6 p-6 border-b border-slate-300 bg-white text-slate-900">
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Party Ledger Statement
          </p>
          <h1 className="text-2xl font-bold text-slate-900">
            {resolveWorkspaceDisplayName(business.name, capabilities.focus)}
          </h1>
          {(business.gstNumber || business.phone || business.address) && (
            <p className="text-xs text-slate-600">
              {[
                capabilities.showGstBills && business.gstNumber ? `GSTIN: ${business.gstNumber}` : '',
                business.phone ? `Ph: ${business.phone}` : '',
                business.address || '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          <div className="pt-2 text-sm space-y-0.5">
            <p className="font-semibold">
              Party: {account.name} {account.phone ? `(${account.phone})` : ''}
            </p>
            <p className="font-bold">
              Net Balance: {formatINR(absBal)} {balLabel}
            </p>
            <p className="text-xs text-slate-500">
              Statement Date: {formatDateHeading(getLocalDateKey())}
            </p>
          </div>
        </div>
        {business.upiId && account.balance > 0 && (
          <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-300 p-3 shrink-0">
            <QRCodeSVG
              value={buildUpiUri(
                business.upiId,
                resolveWorkspaceDisplayName(business.name, capabilities.focus),
                absBal
              )}
              size={84}
            />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
              Scan to Pay Balance
            </span>
            <span className="text-[10px] text-slate-500">{business.upiId}</span>
          </div>
        )}
      </div>

      {/* Chronological Financial Timeline Cards (Zero Chat Bubbles — Tap Row to Expand Accordion) */}
      <div className="flex-1 bg-transparent p-3.5 space-y-4 overflow-y-auto ios-bounce-scroll no-scrollbar">
        {Boolean(openingBalance) && (
          <div className="rounded-[20px] ios-liquid-glass-regular px-4 py-3 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-bold text-[var(--ink)] truncate">
                Opening Balance Carried Forward ({fyLabel || 'FY'})
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Closing balance from prior financial years
              </p>
            </div>
            <span
              className={`font-display font-extrabold font-tabular shrink-0 ${
                (openingBalance || 0) > 0
                  ? 'text-[var(--credit-red)]'
                  : 'text-[var(--debit-green)]'
              }`}
            >
              {hideBalance
                ? '₹••••'
                : `${formatINR(Math.abs(openingBalance || 0))} ${(openingBalance || 0) > 0 ? t.due : t.advance}`}
            </span>
          </div>
        )}
        {timeline.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[var(--brand-tint)] text-[var(--brand-accent)] flex items-center justify-center">
              <Lock className="w-6 h-6" strokeWidth={1.6} />
            </div>
            <p className="text-sm font-semibold text-[var(--ink-muted)] max-w-xs">
              All entries with {account.name} are private on your device &amp; ready for quick
              recording.
            </p>
          </div>
        ) : (
          timeline.map((group) => (
            <div key={group.dateLabel} className="space-y-2.5">
              <div className="flex justify-center pt-1">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  {group.dateLabel}
                </span>
              </div>

              {group.items.map(({ tx, runningBalance }) => {
                const isGiven = tx.direction === 'given';
                const isExpanded = expandedTxId === tx.id;
                const delaySec = Math.min(runningRowIdx++, 10) * 0.025;
                const metaParts: string[] = [formatTimeOnly(tx.billDate)];
                if (tx.createdByName) metaParts.push(tx.createdByName);
                if (tx.gallaSynced) metaParts.push('Cashbook');

                const slipUrl = buildWhatsAppUrl(
                  account.phone,
                  buildTransactionSlipMessage({
                    customerName: account.name,
                    direction: tx.direction,
                    amount: tx.amount,
                    newBalance: runningBalance,
                    shopName: workspaceDisplayName,
                    upiId: business.upiId,
                    language,
                  })
                );

                return (
                  <motion.div
                    key={tx.id}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ ...ACCORDION_SPRING, delay: delaySec }}
                    className="rounded-[22px] ios-liquid-glass-regular overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => {
                        haptics.tap();
                        setExpandedTxId((prev) => (prev === tx.id ? null : tx.id));
                      }}
                      className="w-full p-3.5 flex items-start justify-between gap-3 text-left focus:outline-none"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className={`w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 ${
                            isGiven ? 'bg-[var(--credit-red)]' : 'bg-[var(--debit-green)]'
                          }`}
                        >
                          {isGiven ? (
                            <ArrowUp className="w-4 h-4" strokeWidth={1.6} />
                          ) : (
                            <ArrowDown className="w-4 h-4" strokeWidth={1.6} />
                          )}
                        </span>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-[11px] font-extrabold tracking-wide ${
                                isGiven ? 'text-[var(--credit-red)]' : 'text-[var(--debit-green)]'
                              }`}
                            >
                              {isGiven
                                ? copy.isHindi
                                  ? copy.credit
                                  : 'You Gave'
                                : copy.isHindi
                                  ? copy.received
                                  : 'You Got'}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[var(--ink-muted)] transition-transform ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </div>

                          {(tx.note || tx.voiceRaw) && (
                            <p className="text-sm font-bold text-[var(--ink)] leading-snug break-words [overflow-wrap:anywhere]">
                              {tx.note || `"${tx.voiceRaw}"`}
                            </p>
                          )}

                          <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                            {metaParts.join(' · ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0 max-w-[46%] text-right overflow-hidden">
                        <span
                          className={`font-display ${
                            tx.amount >= 10000000 ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
                          } font-extrabold font-tabular leading-tight truncate max-w-full ${
                            isGiven ? 'text-[var(--credit-red)]' : 'text-[var(--debit-green)]'
                          }`}
                        >
                          {isGiven ? '-' : '+'}
                          {hideBalance ? '₹••••' : formatINR(tx.amount)}
                        </span>

                        <span className="text-[11px] font-semibold font-tabular text-[var(--ink-muted)] truncate max-w-full">
                          Bal:{' '}
                          {hideBalance
                            ? '₹••••'
                            : `${formatINR(Math.abs(runningBalance))} ${
                                runningBalance > 0
                                  ? t.due
                                  : runningBalance < 0
                                    ? t.advance
                                    : t.settled
                              }`}
                        </span>
                      </div>
                    </button>

                    {tx.billImage && (
                      <div className="px-3.5 pb-2.5">
                        {brokenImgIds[tx.id] ? (
                          <span className="inline-block text-[11px] font-semibold text-[var(--ink-muted)] italic">
                            Photo unavailable
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPreviewImage(tx.billImage)}
                            className="block"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={tx.billImage}
                              alt="Attachment"
                              onError={() =>
                                setBrokenImgIds((prev) => ({ ...prev, [tx.id]: true }))
                              }
                              className="max-h-28 rounded-xl object-cover shadow-sm"
                            />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Inline Accordion Drawer beneath tapped timeline entry (GPU-only) */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          key={`accordion-${tx.id}`}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: -6, clipPath: 'inset(0% 0% 100% 0%)' }
                          }
                          animate={{ opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)' }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: -4, clipPath: 'inset(0% 0% 100% 0%)' }
                          }
                          transition={ACCORDION_SPRING}
                          className="no-print overflow-hidden will-change-transform"
                        >
                          <div className="px-3 pb-3 pt-1.5 border-t border-[var(--surface-border)] grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => openEditCalculator(tx)}
                              className="min-h-[44px] px-2.5 rounded-xl bg-[var(--app-bg)] text-[var(--ink)] text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[var(--brand-accent)] shrink-0" />
                              <span>{copy.edit}</span>
                            </button>

                            <button
                              type="button"
                              disabled={deletingTxId === tx.id}
                              onClick={async () => {
                                haptics.tap();
                                setActionError('');
                                setDeletingTxId(tx.id);
                                try {
                                  await onDeleteTransaction(tx);
                                  setExpandedTxId(null);
                                } catch (err) {
                                  setActionError(
                                    err instanceof Error ? err.message : 'Failed to delete entry.'
                                  );
                                } finally {
                                  setDeletingTxId(null);
                                }
                              }}
                              className="min-h-[44px] px-2.5 rounded-xl bg-[var(--credit-tint)] text-[var(--credit-red)] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-95 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {deletingTxId === tx.id ? '...' : copy.deleteLabel}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                haptics.tap();
                                void openExternalNativeUrl(slipUrl);
                              }}
                              className="min-h-[44px] px-2.5 rounded-xl bg-[var(--debit-tint)] text-[var(--debit-green)] text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>WhatsApp</span>
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          ))
        )}
      </div>

      {/* Sticky Bottom Quick Strip + 2 Primary Action Buttons (+ Jama Green, + Udhaar Red, Mic) */}
      <div className="no-print border-t border-[var(--surface-border)] px-4 py-3 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                if (!account.phone) {
                  setShowProfileDrawer(true);
                  return;
                }
                void openExternalNativeUrl(`tel:${account.phone}`);
              }}
              aria-label="Call party"
              className="w-11 h-11 rounded-2xl liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                void openExternalNativeUrl(
                  `sms:${account.phone || ''}?body=${encodeURIComponent(reminderMsg)}`
                );
              }}
              aria-label="Send SMS reminder"
              className="w-11 h-11 rounded-2xl liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition"
            >
              <MessageSquare className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setShowReminderSheet(true);
              }}
              aria-label="Send WhatsApp reminder"
              className="w-11 h-11 rounded-2xl bg-[var(--debit-tint)] flex items-center justify-center text-[var(--debit-green)] active:scale-95 transition"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setShowQrModal(true);
              }}
              aria-label="Show UPI QR"
              className="w-11 h-11 rounded-2xl liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition"
            >
              <QrCode className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setEditDueDate(account.dueDate || '');
                setEditPromiseDate(account.promiseDate || '');
                setEditPromiseNote(account.promiseNote || '');
                setShowDueModal(true);
              }}
              aria-label="Set due date or promise date"
              className="w-11 h-11 rounded-2xl liquid-glass flex items-center justify-center text-[var(--ink)] active:scale-95 transition"
            >
              <Calendar className="w-4 h-4" />
            </button>
          </div>

          <div className="text-right shrink-0 max-w-[55%] overflow-hidden">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] truncate">
              Balance {balLabel}
            </p>
            <p
              className={`font-display ${
                absBal >= 10000000 ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
              } font-extrabold font-tabular truncate ${
                account.balance > 0
                  ? 'text-[var(--credit-red)]'
                  : account.balance < 0
                    ? 'text-[var(--debit-green)]'
                    : 'text-[var(--ink)]'
              }`}
            >
              <OdometerNumber value={absBal} hidden={hideBalance} compact={absBal >= 10000000} />
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.965 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={() => openCalculator('given')}
            className="flex-1 min-h-[48px] rounded-2xl ios-liquid-glass-tinted-udhar text-[var(--credit-red)] font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-xs transition"
          >
            <ArrowUp className="w-4 h-4" strokeWidth={1.6} />
            <span>{copy.youGave}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.965 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={() => {
              haptics.orbTap();
              onOpenVoiceForCustomer(account.name);
            }}
            aria-label={copy.speak}
            className="w-14 min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] flex items-center justify-center shrink-0 tactile-key-primary transition"
          >
            <Mic className="w-5 h-5" strokeWidth={1.6} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.965 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={() => openCalculator('received')}
            className="flex-1 min-h-[48px] rounded-2xl ios-liquid-glass-tinted-jama text-[var(--debit-green)] font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-xs transition"
          >
            <ArrowDown className="w-4 h-4" strokeWidth={1.6} />
            <span>{copy.youGot}</span>
          </motion.button>
        </div>
      </div>

      {/* Party Profile / Edit Detent Sheet */}
      <DetentSheetOverlay
        open={showProfileDrawer}
        onClose={() => {
          if (!profileSaving) setShowProfileDrawer(false);
        }}
        title={copy.isHindi ? 'पार्टी प्रोफ़ाइल' : 'Party Profile'}
        subtitle={account.name}
        initialDetent="full"
      >
        <div className="space-y-4 pb-safe">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {copy.isHindi ? 'नाम' : 'Name'}
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3.5 text-base font-bold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {copy.isHindi ? 'मोबाइल नंबर' : 'Mobile Number'}
              </label>
              <input
                type="tel"
                maxLength={14}
                value={editPhone}
                onChange={(e) => {
                  setProfileError('');
                  setEditPhone(normalizeIndianPhoneInput(e.target.value));
                }}
                placeholder="9876543210"
                className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3.5 text-base font-bold font-tabular text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  {copy.isHindi ? 'अंतिम तिथि' : 'Due Date'}
                </label>
                <input
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3 text-base font-tabular text-[var(--ink)] outline-none"
                />
                <div className="flex items-center gap-1 mt-1.5 overflow-x-auto no-scrollbar">
                  {[
                    { label: copy.isHindi ? 'आज' : 'Today', days: 0 },
                    { label: '+7d', days: 7 },
                    { label: '+15d', days: 15 },
                    { label: '+30d', days: 30 },
                  ].map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setEditDueDate(computeDateOffsetIso(preset.days));
                      }}
                      className="min-h-[26px] px-2 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] whitespace-nowrap active:scale-95 transition"
                    >
                      {preset.label}
                    </button>
                  ))}
                  {editDueDate && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setEditDueDate('');
                      }}
                      className="min-h-[26px] px-1.5 rounded-full text-[10px] font-bold text-[var(--ink-muted)] hover:text-[var(--credit-red)]"
                    >
                      {copy.isHindi ? 'हटाएं' : 'Clear'}
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  {copy.isHindi ? 'भुगतान वादा तिथि' : 'Promise-to-Pay Date'}
                </label>
                <input
                  type="date"
                  value={editPromiseDate}
                  onChange={(e) => setEditPromiseDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3 text-base font-tabular text-[var(--ink)] outline-none"
                />
                <div className="flex items-center gap-1 mt-1.5 overflow-x-auto no-scrollbar">
                  {[
                    { label: copy.isHindi ? 'आज' : 'Today', days: 0 },
                    { label: '+7d', days: 7 },
                    { label: '+15d', days: 15 },
                  ].map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setEditPromiseDate(computeDateOffsetIso(preset.days));
                      }}
                      className="min-h-[26px] px-2 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] whitespace-nowrap active:scale-95 transition"
                    >
                      {preset.label}
                    </button>
                  ))}
                  {editPromiseDate && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setEditPromiseDate('');
                      }}
                      className="min-h-[26px] px-1.5 rounded-full text-[10px] font-bold text-[var(--ink-muted)] hover:text-[var(--credit-red)]"
                    >
                      {copy.isHindi ? 'हटाएं' : 'Clear'}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {copy.isHindi ? 'उधार सीमा (₹ वैकल्पिक)' : 'Credit Limit (₹ Optional)'}
              </label>
              <input
                type="number"
                min="0"
                inputMode="decimal"
                onKeyDown={blockNonNumericKeys}
                value={editCreditLimit}
                onChange={(e) => setEditCreditLimit(sanitizeAmountInput(e.target.value, 10, 0))}
                placeholder={copy.isHindi ? 'उदा. 5000 (0 = असीमित)' : 'e.g. 5000 (0 = No Limit)'}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3.5 text-base font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                {copy.isHindi ? 'पार्टी टैग' : 'Party Tag'}
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'regular', label: copy.isHindi ? 'नियमित' : 'Regular' },
                    { id: 'vip', label: copy.isHindi ? 'वीआईपी' : 'VIP' },
                    { id: 'slow', label: copy.isHindi ? 'धीमा' : 'Slow' },
                    { id: 'blocked', label: copy.isHindi ? 'रोका गया' : 'Blocked' },
                  ] as const
                ).map((tg) => (
                  <button
                    key={tg.id}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setEditTag(tg.id);
                    }}
                    className={`min-h-[40px] rounded-xl text-xs font-bold transition border ${
                      editTag === tg.id
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-transparent'
                        : 'bg-[var(--app-bg)] border-[var(--glass-border)] text-[var(--ink)]'
                    }`}
                  >
                    {tg.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {profileError && (
            <p className="text-xs font-bold text-[var(--credit-red)]">{profileError}</p>
          )}

          <button
            type="button"
            disabled={profileSaving}
            onClick={async () => {
              setProfileError('');
              if (editPhone && !isValidIndianMobile(editPhone)) {
                setProfileError(
                  copy.isHindi
                    ? 'मान्य 10 अंकों का मोबाइल नंबर दर्ज करें।'
                    : 'Enter a valid 10-digit Indian mobile number.'
                );
                return;
              }
              setProfileSaving(true);
              try {
                await onUpdateAccount({
                  name: editName.trim() || account.name,
                  phone: editPhone.trim(),
                  dueDate: editDueDate,
                  promiseDate: editPromiseDate,
                  creditLimit: Math.max(0, Number(editCreditLimit) || 0),
                  tag: editTag,
                });
                setShowProfileDrawer(false);
              } catch (err) {
                setProfileError(
                  err instanceof Error
                    ? err.message
                    : (copy.isHindi ? 'पार्टी प्रोफ़ाइल सहेजने में विफल।' : 'Failed to save party profile.')
                );
              } finally {
                setProfileSaving(false);
              }
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold disabled:opacity-60 shadow-md active:scale-95 transition"
          >
            {profileSaving ? (copy.isHindi ? 'सहेज रहे हैं...' : 'Saving...') : (copy.isHindi ? 'बदलाव सहेजें' : 'Save Changes')}
          </button>

          {onMergeAccount && allAccounts.filter((a) => a.id !== account.id).length > 0 && (
            <div className="pt-2 border-t border-[var(--glass-border)] space-y-2">
              <p className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
                <Merge className="w-3.5 h-3.5" />
                <span>{copy.isHindi ? 'दोहरी पार्टी का मिलान करें' : 'Merge Duplicate Party'}</span>
              </p>
              <div className="flex gap-2">
                <select
                  value={mergeTargetId}
                  onChange={(e) => setMergeTargetId(e.target.value)}
                  className="flex-1 min-h-[44px] rounded-xl bg-[var(--app-bg)] px-3 text-base font-bold text-[var(--ink)] outline-none"
                >
                  <option value="">{copy.isHindi ? 'मुख्य पार्टी चुनें...' : 'Select destination party...'}</option>
                  {allAccounts
                    .filter((a) => a.id !== account.id)
                    .map((other) => (
                      <option key={other.id} value={other.id}>
                        {other.name} ({formatINR(Math.abs(other.balance))})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!mergeTargetId || mergeBusy || profileSaving}
                  onClick={async () => {
                    if (!mergeTargetId) return;
                    setMergeBusy(true);
                    setProfileError('');
                    try {
                      await onMergeAccount(mergeTargetId);
                      haptics.success();
                      setShowProfileDrawer(false);
                    } catch (err) {
                      setProfileError(
                        err instanceof Error
                          ? err.message
                          : (copy.isHindi ? 'पार्टियों का मिलान करने में विफल।' : 'Failed to merge parties.')
                      );
                    } finally {
                      setMergeBusy(false);
                    }
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-extrabold text-[var(--ink)] disabled:opacity-40 active:scale-95 transition"
                >
                  {mergeBusy ? (copy.isHindi ? 'मिलान हो रहा है...' : 'Merging...') : (copy.isHindi ? 'मिलान करें' : 'Merge')}
                </button>
              </div>
            </div>
          )}

          <div className="pt-2">
            {!confirmDeleteCustomer ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteCustomer(true)}
                className="w-full min-h-[44px] rounded-2xl text-sm font-bold text-[var(--credit-red)] hover:bg-[var(--credit-tint)] active:scale-95 transition"
              >
                {copy.isHindi ? 'पार्टी और खाता हटाएं' : 'Delete Party & Ledger'}
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[var(--credit-red)] text-center">
                  {copy.isHindi
                    ? `क्या ${account.name} और सभी प्रविष्टियां स्थायी रूप से हटाएं?`
                    : `Permanently delete ${account.name} and all entries?`}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={profileSaving}
                    onClick={async () => {
                      setProfileSaving(true);
                      setProfileError('');
                      try {
                        await onDeleteAccount();
                      } catch (err) {
                        setProfileError(
                          err instanceof Error
                            ? err.message
                            : (copy.isHindi ? 'पार्टी हटाने में विफल।' : 'Failed to delete party.')
                        );
                        setProfileSaving(false);
                      }
                    }}
                    className="min-h-[44px] rounded-2xl bg-[var(--credit-red)] text-white text-sm font-bold disabled:opacity-60 active:scale-95 transition"
                  >
                    {profileSaving ? (copy.isHindi ? 'हटा रहे हैं...' : 'Deleting...') : (copy.isHindi ? 'हां, हटाएं' : 'Yes, Delete')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCustomer(false)}
                    className="min-h-[44px] rounded-2xl bg-[var(--app-bg)] text-sm font-bold text-[var(--ink)] active:scale-95 transition"
                  >
                    {copy.isHindi ? 'रद्द करें' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </DetentSheetOverlay>

      {/* UPI QR Payment Detent Sheet */}
      <DetentSheetOverlay
        open={showQrModal}
        onClose={() => setShowQrModal(false)}
        title={copy.isHindi ? 'UPI QR से भुगतान लें' : 'Collect via UPI QR'}
        subtitle={account.name}
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="text-center space-y-4 pb-safe">
          <p className="text-xs text-[var(--ink-muted)]">
            {business.upiId
              ? `UPI ID: ${business.upiId}`
              : (copy.isHindi ? 'सेटिंग्स में अपना UPI ID दर्ज करें' : 'Set your real UPI ID in Settings for live payments')}
          </p>
          <div className="mx-auto w-fit p-4 bg-white rounded-3xl shadow-md">
            <QRCodeSVG value={upiUri} size={180} />
          </div>
          <p className="font-display text-xl font-extrabold font-tabular text-[var(--brand-accent)]">
            {account.balance > 0 ? formatINR(account.balance) : (copy.isHindi ? 'कोई भी राशि' : 'Any Amount')}
          </p>
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              void openExternalNativeUrl(buildWhatsAppUrl(account.phone, reminderMsg));
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[var(--debit-green)] text-white font-bold flex items-center justify-center gap-2 shadow-md active:scale-95 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t.sendWhatsapp}</span>
          </button>
        </div>
      </DetentSheetOverlay>

      {/* Due Date & Promise-to-Pay Detent Sheet */}
      <DetentSheetOverlay
        open={showDueModal}
        onClose={() => {
          if (!dueSaving) setShowDueModal(false);
        }}
        title="Due Date & Payment Promise"
        subtitle={account.name}
        initialDetent="peek"
      >
        <div className="space-y-4 pb-safe">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Collection Due Date
              </label>
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3.5 font-tabular text-[var(--ink)]"
              />
              <div className="flex items-center gap-1 mt-1.5 overflow-x-auto no-scrollbar">
                {[
                  { label: 'Today', days: 0 },
                  { label: '+7d', days: 7 },
                  { label: '+15d', days: 15 },
                  { label: '+30d', days: 30 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setEditDueDate(computeDateOffsetIso(preset.days));
                    }}
                    className="min-h-[26px] px-2 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] whitespace-nowrap active:scale-95 transition"
                  >
                    {preset.label}
                  </button>
                ))}
                {editDueDate && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setEditDueDate('');
                    }}
                    className="min-h-[26px] px-1.5 rounded-full text-[10px] font-bold text-[var(--ink-muted)] hover:text-[var(--credit-red)]"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Promise-to-Pay Date
              </label>
              <input
                type="date"
                value={editPromiseDate}
                onChange={(e) => setEditPromiseDate(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3.5 font-tabular text-[var(--ink)]"
              />
              <div className="flex items-center gap-1 mt-1.5 overflow-x-auto no-scrollbar">
                {[
                  { label: copy.isHindi ? 'आज' : 'Today', days: 0 },
                  { label: '+7d', days: 7 },
                  { label: '+15d', days: 15 },
                ].map((preset) => (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setEditPromiseDate(computeDateOffsetIso(preset.days));
                    }}
                    className="min-h-[26px] px-2 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] whitespace-nowrap active:scale-95 transition"
                  >
                    {preset.label}
                  </button>
                ))}
                {editPromiseDate && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setEditPromiseDate('');
                    }}
                    className="min-h-[26px] px-1.5 rounded-full text-[10px] font-bold text-[var(--ink-muted)] hover:text-[var(--credit-red)]"
                  >
                    {copy.isHindi ? 'हटाएं' : 'Clear'}
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {copy.isHindi ? 'वादा नोट (वैकल्पिक)' : 'Promise Note (Optional)'}
              </label>
              <input
                type="text"
                value={editPromiseNote}
                onChange={(e) => setEditPromiseNote(e.target.value)}
                placeholder={copy.isHindi ? 'उदा. कल शाम को भुगतान करेंगे' : 'e.g. Will pay tomorrow evening'}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3.5 text-base text-[var(--ink)]"
              />
            </div>
          </div>
          {dueError && <p className="text-xs font-bold text-[var(--credit-red)]">{dueError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={dueSaving}
              onClick={async () => {
                setDueError('');
                setDueSaving(true);
                try {
                  await onUpdateAccount({
                    dueDate: editDueDate,
                    promiseDate: editPromiseDate,
                    promiseNote: editPromiseNote.trim(),
                  });
                  setShowDueModal(false);
                } catch (err) {
                  setDueError(
                    err instanceof Error
                      ? err.message
                      : (copy.isHindi ? 'तारीख सहेजने में विफल।' : 'Failed to save dates.')
                  );
                } finally {
                  setDueSaving(false);
                }
              }}
              className="min-h-[46px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold disabled:opacity-60 active:scale-95 transition"
            >
              {dueSaving ? (copy.isHindi ? 'सहेज रहे हैं...' : 'Saving...') : (copy.isHindi ? 'तारीख सहेजें' : 'Save Dates')}
            </button>
            <button
              type="button"
              disabled={dueSaving}
              onClick={() => setShowDueModal(false)}
              className="min-h-[46px] rounded-2xl bg-[var(--app-bg)] text-[var(--ink)] font-bold active:scale-95 transition"
            >
              {copy.isHindi ? 'रद्द करें' : 'Cancel'}
            </button>
          </div>
        </div>
      </DetentSheetOverlay>

      {/* Interest Calculator Detent Sheet */}
      <DetentSheetOverlay
        open={showVyaajModal}
        onClose={() => {
          if (!vyaajPosting) setShowVyaajModal(false);
        }}
        title={copy.isHindi ? 'ब्याज कैलकुलेटर' : 'Interest Calculator'}
        subtitle={account.name}
        initialDetent="peek"
      >
        {(() => {
          const rate = Math.max(0, Number(vyaajRatePct) || 0);
          const days = Math.max(0, Math.round(Number(vyaajDays) || 0));
          const res = calculateMonthlySimpleInterest({
            principal: Math.max(0, account.balance),
            monthlyRatePct: rate,
            daysElapsed: days,
          });
          return (
            <div className="space-y-4 pb-safe">
              <div className="rounded-2xl bg-[var(--app-bg)] p-3.5 space-y-1.5 font-tabular">
                <div className="flex justify-between text-xs text-[var(--ink-muted)]">
                  <span>{copy.isHindi ? 'मूलधन बकाया' : 'Principal Due'}</span>
                  <span className="font-bold text-[var(--ink)]">{formatINR(res.principal)}</span>
                </div>
                <div className="flex justify-between text-xs text-[var(--ink-muted)]">
                  <span>
                    {copy.isHindi
                      ? `ब्याज (${res.monthsElapsed} माह @ ${res.monthlyRatePct}%/माह)`
                      : `Interest (${res.monthsElapsed} mo @ ${res.monthlyRatePct}%/mo)`}
                  </span>
                  <span className="font-bold text-[var(--credit-red)]">
                    +{formatINR(res.interestAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold border-t border-[var(--glass-border)] pt-1.5">
                  <span>{copy.isHindi ? 'कुल देय' : 'Total Payable'}</span>
                  <span className="text-[var(--ink)]">{formatINR(res.totalPayable)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    {copy.isHindi ? 'मासिक दर (% / माह)' : 'Monthly Rate (% / mo)'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="25"
                    value={vyaajRatePct}
                    onChange={(e) => setVyaajRatePct(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--app-bg)] px-3 text-base font-bold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    {copy.isHindi ? 'बीते दिन' : 'Elapsed Days'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="3650"
                    value={vyaajDays}
                    onChange={(e) => setVyaajDays(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--app-bg)] px-3 text-base font-bold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-1.5">
                {(['1', '1.5', '2', '3'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setVyaajRatePct(r);
                    }}
                    className={`flex-1 min-h-[38px] rounded-xl text-xs font-bold ${
                      vyaajRatePct === r
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--app-bg)] text-[var(--ink)]'
                    }`}
                  >
                    {r}%
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={vyaajPosting || res.interestAmount <= 0}
                onClick={async () => {
                  if (res.interestAmount <= 0) return;
                  setVyaajPosting(true);
                  try {
                    await onAddTransaction({
                      direction: 'given',
                      amount: res.interestAmount,
                      note: copy.isHindi
                        ? `ब्याज (${res.monthlyRatePct}%/माह × ${res.daysElapsed} दिन)`
                        : `Interest (${res.monthlyRatePct}%/mo × ${res.daysElapsed}d)`,
                      billDate: new Date().toISOString(),
                      billImage: '',
                    });
                    haptics.success();
                    setShowVyaajModal(false);
                  } finally {
                    setVyaajPosting(false);
                  }
                }}
                className="w-full min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm disabled:opacity-50 active:scale-95 transition"
              >
                {vyaajPosting
                  ? (copy.isHindi ? 'जोड़ रहे हैं...' : 'Posting...')
                  : (copy.isHindi
                      ? `${formatINR(res.interestAmount)} ब्याज खाते में जोड़ें`
                      : `Post ${formatINR(res.interestAmount)} Interest as Credit`)}
              </button>
            </div>
          );
        })()}
      </DetentSheetOverlay>

      {/* Portaled Calculator Modal & Bill Image Lightbox */}
      {isClient &&
        createPortal(
          <>
            <AnimatePresence>
              {calcDirection && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => {
                      haptics.tap();
                      setCalcInputFocused(false);
                      setCalcDirection(null);
                    }}
                    className="fixed inset-0 z-40 ios-glass-scrim"
                  />
                  <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <motion.div
                      initial={{ opacity: 0, y: 80 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 80 }}
                      transition={IOS26_SPRING}
                      onClick={(e) => e.stopPropagation()}
                      className="pointer-events-auto w-full max-w-[460px] max-h-[96dvh] rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet flex-1 min-h-0 flex flex-col justify-between overflow-y-auto ios-bounce-scroll no-scrollbar px-4 pt-5 pb-[max(14px,var(--safe-bottom))]"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onPointerDown={(e) => haptics.pointerTap(e)}
                            onClick={(e) => {
                              haptics.clickFallbackTap(e.detail);
                              setCalcInputFocused(false);
                              setCalcDirection(null);
                            }}
                            aria-label={copy.isHindi ? 'खाते पर वापस' : 'Back to ledger'}
                            className="min-w-[44px] min-h-[44px] rounded-full ios-liquid-glass-regular flex items-center justify-center shrink-0 active:scale-[0.965] transition"
                          >
                            <ArrowLeft className="w-5 h-5" strokeWidth={1.6} />
                          </button>
                          <div className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-bold font-display text-sm flex items-center justify-center shrink-0 shadow-sm">
                            {account.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h2 className="font-display text-base font-extrabold text-[var(--ink)] leading-tight truncate">
                              {editingTx ? `${copy.isHindi ? 'संशोधन' : 'Edit'} · ${account.name}` : account.name}
                            </h2>
                            <p
                              className={`text-xs font-bold font-tabular truncate ${
                                calcDirection === 'given'
                                  ? 'text-[var(--credit-red)]'
                                  : 'text-[var(--debit-green)]'
                              }`}
                            >
                              {calcDirection === 'given'
                                ? (copy.isHindi ? 'दिए' : 'You Gave')
                                : (copy.isHindi ? 'मिले' : 'You Got')}{' '}
                              · {hideBalance ? '₹••••' : formatINR(absBal)} {balLabel}
                            </p>
                          </div>
                        </div>
                        {editingTx && (
                          <div className="flex gap-1.5">
                            {(['given', 'received'] as const).map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => {
                                  haptics.tap();
                                  setCalcDirection(d);
                                }}
                                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold active:scale-95 transition ${
                                  calcDirection === d
                                    ? d === 'given'
                                      ? 'bg-[var(--credit-red)] text-white shadow-sm'
                                      : 'bg-[var(--debit-green)] text-white shadow-sm'
                                    : 'liquid-glass text-[var(--ink)]'
                                }`}
                              >
                                {d === 'given'
                                  ? (copy.isHindi ? 'दिए' : 'You Gave')
                                  : (copy.isHindi ? 'मिले' : 'You Got')}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="py-4 text-center space-y-1.5 px-3 overflow-hidden">
                        <div
                          className={`font-display font-extrabold font-tabular tracking-tight truncate max-w-full mx-auto ${
                            calcExpr.length >= 12
                              ? 'text-2xl sm:text-3xl'
                              : calcExpr.length >= 8
                                ? 'text-3xl sm:text-4xl'
                                : 'text-4xl sm:text-5xl'
                          } ${
                            calcDirection === 'given'
                              ? 'text-[var(--credit-red)]'
                              : 'text-[var(--debit-green)]'
                          }`}
                        >
                          ₹{calcExpr}
                        </div>
                        {/[+\-×]/.test(calcExpr) && (
                          <p className="text-sm font-bold font-tabular text-[var(--ink-muted)]">
                            = {formatINR(calcNumericAmount)}
                          </p>
                        )}
                        {calcLimitWarning && (
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold font-tabular text-[var(--alert-amber)] bg-[var(--alert-tint)] rounded-2xl px-3.5 py-1.5 shadow-xs">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {copy.isHindi
                                ? `सीमा ${formatINR(calcLimitWarning.limit)} से ${formatINR(calcLimitWarning.excess)} अधिक`
                                : `Limit ${formatINR(calcLimitWarning.limit)} exceeded by ${formatINR(calcLimitWarning.excess)}`}
                            </span>
                          </p>
                        )}
                        {(() => {
                          const proj = computeProjectedLedgerBalance(
                            account.balance,
                            calcDirection || 'given',
                            calcNumericAmount,
                            editingTx
                          );
                          const projLabel = formatProjectedBalanceLabel(proj, copy.isHindi);
                          return (
                            <div className="flex items-center justify-center pt-0.5">
                              <span
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-tabular shadow-xs ${
                                  projLabel.status === 'settled'
                                    ? 'bg-[var(--debit-tint)] text-[var(--debit-green)] ring-1 ring-[var(--debit-green)]/30'
                                    : projLabel.status === 'due'
                                      ? 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                                      : 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                                }`}
                              >
                                <span>{copy.isHindi ? 'अनुमानित:' : 'Projected:'}</span>
                                <span className="font-extrabold">{projLabel.label}</span>
                              </span>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 rounded-2xl liquid-glass px-3.5 min-h-[48px]">
                          <Receipt className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                          <div className="relative flex-1 min-w-0">
                            <input
                              type="text"
                              maxLength={120}
                              value={calcNote}
                              onFocus={() => setCalcInputFocused(true)}
                              onBlur={() => setCalcInputFocused(false)}
                              onChange={(e) => setCalcNote(e.target.value)}
                              placeholder={copy.isHindi ? 'विवरण जोड़ें (वैकल्पिक)' : 'Add note (optional)'}
                              className="w-full bg-transparent text-base font-medium text-[var(--ink)] outline-none pr-8"
                            />
                            {calcNote && (
                              <button
                                type="button"
                                onClick={() => setCalcNote('')}
                                aria-label={copy.isHindi ? 'नोट हटाएं' : 'Clear note'}
                                className="absolute right-0 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] flex items-center justify-center hover:text-[var(--ink)]"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={handleDictateNote}
                            aria-label={copy.isHindi ? 'बोलकर नोट दर्ज करें' : 'Speak note'}
                            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--brand-accent)] hover:bg-[var(--brand-tint)] active:scale-95 transition shrink-0"
                          >
                            <Mic className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="flex items-center justify-between gap-2 rounded-2xl liquid-glass px-3.5 min-h-[46px] text-xs font-bold text-[var(--ink)] cursor-pointer min-w-0">
                            <span className="inline-flex items-center gap-1.5 shrink-0">
                              <Calendar className="w-4 h-4 text-[var(--brand-accent)]" />
                              <span>{copy.isHindi ? 'तारीख' : 'Date'}</span>
                            </span>
                            <input
                              type="date"
                              value={calcDate}
                              onFocus={() => setCalcInputFocused(true)}
                              onBlur={() => setCalcInputFocused(false)}
                              onChange={(e) => setCalcDate(e.target.value)}
                              className="bg-transparent text-base font-tabular outline-none min-w-0"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center justify-between gap-2 rounded-2xl liquid-glass px-3.5 min-h-[46px] text-xs font-bold text-[var(--ink)] active:scale-95 transition"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Camera className="w-4 h-4 text-[var(--brand-accent)]" />
                              <span>{calcBillImage ? (copy.isHindi ? 'फ़ोटो जोड़ी गई ✓' : 'Photo Added ✓') : (copy.isHindi ? 'फ़ोटो जोड़ें' : 'Add Photo')}</span>
                            </span>
                            <span className="text-[var(--brand-accent)] text-base leading-none">+</span>
                          </button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleBillPhotoChange}
                            className="hidden"
                          />
                        </div>

                        {!editingTx && capabilities.showGalla && (
                          <div className="flex items-center justify-between gap-2 rounded-2xl liquid-glass px-3.5 py-2">
                            <span className="text-[11px] font-bold text-[var(--ink-muted)]">
                              {copy.isHindi ? 'रोकड़ बही में सिंक करें' : 'Sync to Cashbook'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {(
                                [
                                  { id: null, label: copy.isHindi ? 'बंद' : 'Off' },
                                  { id: 'cash', label: copy.isHindi ? 'नकद' : 'Cash' },
                                  { id: 'upi', label: 'UPI' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() => {
                                    haptics.tap();
                                    setSyncGallaMode(opt.id);
                                  }}
                                  className={`min-h-[38px] px-3 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${
                                    syncGallaMode === opt.id
                                      ? 'bg-[var(--brand)] text-[var(--brand-fg)] shadow-xs'
                                      : 'bg-[var(--app-bg)] text-[var(--ink-muted)]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {calcError && (
                          <p className="text-xs font-bold text-[var(--credit-red)] text-center">{calcError}</p>
                        )}

                        {calcDuplicateWarn && (
                          <div
                            role="alert"
                            className="rounded-2xl bg-[var(--alert-tint)] px-3.5 py-2.5 flex items-center justify-between gap-2"
                          >
                            <p className="text-xs font-semibold text-[var(--alert-amber)] leading-snug">
                              {copy.isHindi
                                ? `${formatINR(calcDuplicateWarn.amount)} की ऐसी ही प्रविष्टि ${calcDuplicateWarn.minutesAgo === 0 ? 'अभी' : `${calcDuplicateWarn.minutesAgo} मि. पहले`} दर्ज हुई थी। क्या फिर से सहेजना है?`
                                : `Similar ${formatINR(calcDuplicateWarn.amount)} entry recorded ${calcDuplicateWarn.minutesAgo === 0 ? 'just now' : `${calcDuplicateWarn.minutesAgo}m ago`}. Save again?`}
                            </p>
                            <button
                              type="button"
                              disabled={calcSaving}
                              onClick={() => void handleConfirmCalc(true)}
                              className="min-h-[36px] px-3 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold shrink-0 active:scale-95 transition"
                            >
                              {copy.isHindi ? 'फिर भी सहेजें' : 'Save Anyway'}
                            </button>
                          </div>
                        )}

                        <div className="flex gap-2.5 pt-1">
                          {calcDirection === 'given' && capabilities.showGstBills && (
                            <button
                              type="button"
                              onClick={() => {
                                haptics.tap();
                                setCalcDirection(null);
                                onOpenCreateBill(account.name, account.phone);
                              }}
                              className="min-h-[52px] px-4 rounded-2xl liquid-glass text-sm font-bold text-[var(--ink)] inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
                            >
                              <FileText className="w-4 h-4 text-[var(--brand-accent)]" />
                              <span>{copy.isHindi ? 'बिल बनाएं' : 'Create Bill'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={calcSaving}
                            onPointerDown={(e) => {
                              if (!calcSaving) haptics.pointerTap(e);
                            }}
                            onClick={() => void handleConfirmCalc(false)}
                            className="flex-1 min-h-[52px] rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] disabled:opacity-60 text-[var(--brand-fg)] font-extrabold text-base flex items-center justify-center gap-2 tactile-key-primary active:scale-95 transition"
                          >
                            <Check className="w-5 h-5" />
                            <span>{calcSaving ? (copy.isHindi ? 'सहेज रहे हैं...' : 'Saving...') : (copy.isHindi ? 'पुष्टि करें' : 'Confirm')}</span>
                          </button>
                        </div>
                      </div>

                      {!hideKeypadForKeyboard ? (
                        <>
                          {/* Quick ₹ Increment Chips */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-2.5 shrink-0">
                            {([100, 500, 1000, 5000] as const).map((inc) => (
                              <motion.button
                                key={inc}
                                type="button"
                                whileTap={{ scale: 0.92 }}
                                onPointerDown={(e) => haptics.pointerSelect(e)}
                                onClick={(e) => {
                                  haptics.clickFallbackSelect(e.detail);
                                  setCalcError('');
                                  setCalcDuplicateWarn(null);
                                  const current = evaluateCalcExpression(calcExpr);
                                  setCalcExpr(String(Math.round((current + inc) * 100) / 100));
                                }}
                                className="min-h-[38px] px-3 rounded-xl liquid-glass text-xs font-extrabold font-tabular text-[var(--ink)] whitespace-nowrap"
                              >
                                +₹{inc}
                              </motion.button>
                            ))}
                          </div>

                          <div className="grid grid-cols-4 gap-2 pt-2 shrink-0">
                            {KEYPAD_BUTTONS.map((btn) => {
                              const isOp = ['+', '-', '×', '=', 'BACK'].includes(btn);
                              return (
                                <motion.button
                                  key={btn}
                                  type="button"
                                  whileTap={TACTILE_TAP_ANIMATION}
                                  onPointerDown={(e) => {
                                    if (!(e.pointerType === 'mouse' && e.button !== 0)) {
                                      haptics.keypad();
                                    }
                                  }}
                                  onClick={(e) => handleKeypadPress(btn, e.detail !== 0)}
                                  className={`min-h-[52px] rounded-2xl font-tabular text-xl font-bold flex items-center justify-center transition ${
                                    btn === '='
                                      ? 'bg-[var(--brand)] text-[var(--brand-fg)] shadow-md'
                                      : isOp
                                        ? 'bg-[var(--brand-tint)] text-[var(--brand-accent)]'
                                        : 'ios-liquid-glass-regular text-[var(--ink)]'
                                  }`}
                                >
                                  {btn === 'BACK' ? <Delete className="w-5 h-5" strokeWidth={1.6} /> : btn}
                                </motion.button>
                              );
                            })}
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setCalcInputFocused(false);
                            if (document.activeElement instanceof HTMLElement) {
                              document.activeElement.blur();
                            }
                          }}
                          className="mt-2 w-full min-h-[42px] rounded-2xl liquid-glass text-xs font-bold text-[var(--brand-accent)] shrink-0"
                        >
                          {copy.isHindi ? 'टाइपिंग पूरी हुई · ₹ कीपैड दिखाएं' : 'Done typing · Show ₹ Keypad'}
                        </button>
                      )}
                    </motion.div>
                  </div>
                </>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {previewImage && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setPreviewImage(null)}
                  className="fixed inset-0 z-50 ios-glass-scrim flex items-center justify-center p-4"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewImage}
                    alt="Attached bill"
                    className="max-w-full max-h-[85vh] rounded-3xl shadow-2xl"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* 3-Tier WhatsApp & SMS Reminder Sheet */}
            <AnimatePresence>
              {showReminderSheet && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowReminderSheet(false)}
                    className="fixed inset-0 z-40 ios-glass-scrim"
                  />
                  <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <motion.div
                      initial={{ opacity: 0, y: 100 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 100 }}
                      transition={IOS26_SPRING}
                      onClick={(e) => e.stopPropagation()}
                      className="pointer-events-auto w-full max-w-[420px] rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet p-5 pb-safe space-y-4"
                    >
                      <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35 mx-auto -mt-1" />
                      <div className="flex items-center justify-between pb-1 border-b border-[var(--glass-border)]">
                        <div className="min-w-0">
                          <h2 className="font-display text-base font-bold text-[var(--ink)]">
                            Payment Reminder ({account.name})
                          </h2>
                          <p className="text-xs text-[var(--ink-muted)]">
                            Due: {formatINR(absBal)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowReminderSheet(false)}
                          aria-label="Close"
                          className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Tier Selector */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-[var(--ink-muted)]">
                          {copy.isHindi ? 'तकादा लहजा' : 'Reminder Tone'}
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              { id: 'friendly', label: copy.isHindi ? 'विनम्र' : 'Friendly' },
                              { id: 'gentle', label: copy.isHindi ? 'सामान्य' : 'Gentle' },
                              { id: 'firm', label: copy.isHindi ? 'सख्त' : 'Firm' },
                            ] as const
                          ).map((tier) => (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() => {
                                haptics.tap();
                                setReminderTier(tier.id);
                              }}
                              className={`min-h-[40px] px-2 rounded-xl text-[11px] font-bold transition border ${
                                reminderTier === tier.id
                                    ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-transparent'
                                    : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] border-[var(--glass-border)]'
                              }`}
                            >
                              {tier.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Two-Way Confirmation Toggle */}
                      <label className="flex items-center justify-between p-3 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] cursor-pointer text-xs">
                        <span className="font-semibold text-[var(--ink)]">
                          {copy.isHindi ? 'दोतरफा पुष्टि लिंक शामिल करें' : 'Include Two-Way Confirmation Link'}
                        </span>
                        <input
                          type="checkbox"
                          checked={includeTwoWayLink}
                          onChange={(e) => setIncludeTwoWayLink(e.target.checked)}
                          className="rounded accent-[var(--brand)]"
                        />
                      </label>

                      {/* Message Preview */}
                      {(() => {
                        const finalMsg = buildTieredReminderMessage({
                          tone: reminderTier,
                          customerName: account.name,
                          amount: account.balance,
                          shopName: workspaceDisplayName,
                          upiId: business.upiId,
                          language,
                          includeReplyAck: includeTwoWayLink,
                        });
                        return (
                          <div className="space-y-3 font-tabular">
                            <div className="p-3 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs text-[var(--ink-muted)] max-h-36 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                              {finalMsg}
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  haptics.tap();
                                  setShowReminderSheet(false);
                                  void openExternalNativeUrl(
                                    buildWhatsAppUrl(account.phone, finalMsg)
                                  );
                                }}
                                className="min-h-[46px] rounded-2xl bg-[var(--debit-green)] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition"
                              >
                                <MessageCircle className="w-4 h-4" />
                                <span>WhatsApp</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  haptics.tap();
                                  setShowReminderSheet(false);
                                  void openExternalNativeUrl(
                                    buildSmsUrl(account.phone || '', finalMsg)
                                  );
                                }}
                                className="min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
                              >
                                <Smartphone className="w-4 h-4" />
                                <span>{copy.isHindi ? 'ऑफ़लाइन SMS' : 'Offline SMS'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </motion.div>
                  </div>
                </>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </motion.div>
  );
};
