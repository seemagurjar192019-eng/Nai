'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Edit3,
  FileText,
  MessageCircle,
  Mic,
  Pause,
  Play,
  Repeat,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useBackStack } from '@/hooks/useBackStack';
import {
  openExternalNativeUrl,
  requestNativeMicrophonePermission,
} from '@/lib/native-permissions';
import {
  amountToHinglishWords,
  parseVoiceCommand,
  type AgriVoiceCategory,
  type ParsedAgriVoiceEntry,
  type ParsedHinglishEntry,
} from '@/lib/bolbahi-parser';
import {
  addCropExpenseWithWorkerSync,
  addCropSale,
  ensureGeneralFarmCrop,
  findOrCreateAgriCropByName,
  getLocalizedCategoryMeta,
  getLocalizedCropName,
  getLocalizedSaleUnit,
  recordWorkerAdvance,
  type AgriExpensePaymentMode,
  type AgriSalePaymentMode,
  type AgriSaleUnit,
} from '@/lib/agriculture-store';
import {
  createInterestLoan,
  getCompoundFrequencyLabel,
  type CompoundFrequency,
  type InterestRatePeriod,
  type InterestType,
  type LoanDirection,
} from '@/lib/interest-store';
import { SmartEntrySavedStage } from './SmartEntrySavedStage';
import { VoiceWaveform } from './voice/VoiceWaveform';
import {
  buildReminderMessage,
  buildWhatsAppUrl,
  formatINR,
  getUIStrings,
  speakHinglish,
  stopSpeaking,
} from '@/lib/i18n';
import { haptic } from '@/utils/haptics';
import {
  computeSheetDragRatio,
  shouldDismissSheetDrag,
} from '@/lib/motion-physics';
import { getPersonaAdaptation, type PersonaAdaptation } from '@/lib/persona';
import {
  IOS26_SPRING,
  setSheetDragProgress,
  useModalDepthRegistration,
} from '@/src/components/LiquidGlassSystem';
import type {
  AccountKind,
  BillLineItem,
  Business,
  HybridVoiceParseResult,
  LanguageCode,
  LedgerAccount,
  TxDirection,
} from '@/lib/types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SessionQueueSavedItem {
  id: string;
  customerName: string;
  direction: TxDirection;
  amount: number;
  txId?: string;
  accountId?: string;
}

interface VoiceEntryModalProps {
  open: boolean;
  language: LanguageCode;
  accounts: LedgerAccount[];
  stockNames?: string[];
  business: Business;
  prefillCustomerName?: string;
  defaultKind?: AccountKind;
  initialCounterMode?: boolean;
  personaAdaptation?: PersonaAdaptation;
  activeTabContext?: 'ledger' | 'interest' | 'labour' | 'dealers' | 'agri' | 'bills' | 'stock';
  allowBills?: boolean;
  onClose: () => void;
  onOpenAccount: (account: LedgerAccount) => void;
  onOpenDailySummary: () => void;
  onSaveEntry: (entry: {
    customerName: string;
    direction: TxDirection;
    amount: number;
    note?: string;
    voiceRaw: string;
    kind: AccountKind;
  }) => Promise<{ txId?: string; accountId?: string } | void>;
  onUndoQueueItem?: (item: { txId: string; accountId: string }) => Promise<void>;
  onCreateBillFromVoice?: (draft: {
    customerName: string;
    paymentStatus: 'paid' | 'unpaid';
    items: BillLineItem[];
  }) => void;
  onInterestLoanSaved?: () => void;
  onAgriEntrySaved?: (target: 'home' | 'labour' | 'dealers') => void;
}

import {
  SNAPPY_SPRING,
  SPATIAL_SPRING,
  APPLE_EASE,
} from './motion/SpatialMotionEngine';

interface BatchItemState extends ParsedHinglishEntry {
  selected: boolean;
  direction: TxDirection;
}

const SPRING_FAST = SNAPPY_SPRING;
const SPRING_SHEET = SPATIAL_SPRING;

export const VoiceEntryModal: React.FC<VoiceEntryModalProps> = ({
  open,
  language,
  accounts,
  stockNames = [],
  business,
  prefillCustomerName = '',
  defaultKind = 'customer',
  initialCounterMode = false,
  personaAdaptation,
  activeTabContext = 'ledger',
  allowBills = true,
  onClose,
  onOpenAccount,
  onOpenDailySummary,
  onSaveEntry,
  onUndoQueueItem,
  onCreateBillFromVoice,
  onInterestLoanSaved,
  onAgriEntrySaved,
}) => {
  const t = getUIStrings(language);
  const hi = language === 'hi';
  const activeAdaptation = useMemo(
    () => personaAdaptation || getPersonaAdaptation(['personal'], 'personal'),
    [personaAdaptation]
  );
  const isPersonal = activeAdaptation.activeFocus === 'personal';
  const isAgriculture =
    activeAdaptation.activeFocus === 'mandi' ||
    activeTabContext === 'agri' ||
    activeTabContext === 'labour';
  const [stage, setStage] = useState<
    'listen' | 'confirm' | 'interest' | 'agri' | 'batch' | 'bill' | 'balance' | 'saved'
  >('listen');
  const [continuousMode, setContinuousMode] = useState(initialCounterMode);
  const [sessionQueue, setSessionQueue] = useState<SessionQueueSavedItem[]>([]);
  const [listening, setListening] = useState(false);
  const [speechLang, setSpeechLang] = useState<'hi-IN' | 'en-IN'>(() =>
    hi ? 'hi-IN' : 'en-IN'
  );
  const [statusText, setStatusText] = useState(() =>
    hi ? 'बोलने के लिए माइक दबाएं...' : 'Tap Mic to speak or start talking...'
  );
  const [transcript, setTranscript] = useState('');
  const [manualText, setManualText] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [parseSource, setParseSource] = useState<'local' | 'ai'>('local');

  // Single Inline-Editable Confirm fields
  const [name, setName] = useState('');
  const [amount, setAmount] = useState(0);
  const [direction, setDirection] = useState<TxDirection>('given');
  const [note, setNote] = useState('');
  const [rawPhrase, setRawPhrase] = useState('');
  const [micDenied, setMicDenied] = useState(false);
  const [activeField, setActiveField] = useState<'name' | 'amount' | 'type' | 'note' | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [ttsMuted, setTtsMuted] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('ucred_tts_muted') === '1';
    } catch {
      return false;
    }
  });

  const speakIfUnmuted = (phrase: string, langCode: LanguageCode) => {
    if (ttsMuted) return;
    speakHinglish(phrase, langCode);
  };

  useBackStack(open && !saving, () => {
    if (stage !== 'listen' && stage !== 'saved') {
      setStage('listen');
    } else {
      onClose();
    }
  });
  useModalDepthRegistration(open);
  const [savedSnapshot, setSavedSnapshot] = useState<{
    partyName: string;
    previousBalance: number;
    newBalance: number;
    amount: number;
    direction: TxDirection;
  } | null>(null);

  // Multi-entry batch fields
  const [batchItems, setBatchItems] = useState<BatchItemState[]>([]);

  // Voice bill fields
  const [voiceBillCustomer, setVoiceBillCustomer] = useState('');
  const [voiceBillStatus, setVoiceBillStatus] = useState<'paid' | 'unpaid'>('paid');
  const [voiceBillItems, setVoiceBillItems] = useState<BillLineItem[]>([]);

  // Balance query state
  const [queriedName, setQueriedName] = useState('');

  // Interest loan voice draft state
  const [intPersonName, setIntPersonName] = useState('');
  const [intPrincipal, setIntPrincipal] = useState(0);
  const [intRatePct, setIntRatePct] = useState(2);
  const [intRatePeriod, setIntRatePeriod] = useState<InterestRatePeriod>('month');
  const [intDirection, setIntDirection] = useState<LoanDirection>('given');
  const [intType, setIntType] = useState<InterestType>('simple');
  const [intCompoundFreq, setIntCompoundFreq] = useState<CompoundFrequency>('half-yearly');

  // Agriculture voice draft state
  const [agriDraft, setAgriDraft] = useState<ParsedAgriVoiceEntry | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef('');
  const appliedThisListenRef = useRef(false);
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const lastSavedSigRef = useRef<{ sig: string; at: number } | null>(null);
  const autoConfirmTimerRef = useRef<NodeJS.Timeout | null>(null);

  const stopMic = () => {
    if (autoConfirmTimerRef.current) {
      clearTimeout(autoConfirmTimerRef.current);
      autoConfirmTimerRef.current = null;
    }
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    setListening(false);
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch {
        // Ignore stop errors
      }
    }
  };

  // Live instant offline preview of whatever speech or typed text is streaming
  const liveStreamPreview = useMemo(() => {
    const activePhrase = (transcript || manualText).trim();
    if (!activePhrase) return null;
    const cmd = parseVoiceCommand(activePhrase, {
      mode: isAgriculture ? 'agriculture' : 'default',
    });
    if (cmd.intent === 'entries' && cmd.entries.length > 0) {
      return cmd.entries;
    }
    return null;
  }, [transcript, manualText, isAgriculture]);

  const liveInterestPreview = useMemo(() => {
    const activePhrase = (transcript || manualText).trim();
    if (!activePhrase) return null;
    const cmd = parseVoiceCommand(activePhrase, {
      mode: isAgriculture ? 'agriculture' : 'default',
    });
    if (cmd.intent === 'interest_loan') {
      return cmd.loan;
    }
    return null;
  }, [transcript, manualText, isAgriculture]);

  const liveAgriPreview = useMemo(() => {
    if (!isAgriculture) return null;
    const activePhrase = (transcript || manualText).trim();
    if (!activePhrase) return null;
    const cmd = parseVoiceCommand(activePhrase, { mode: 'agriculture' });
    if (cmd.intent === 'agriculture_entry') {
      return cmd.agri;
    }
    return null;
  }, [transcript, manualText, isAgriculture]);

  const matchedAccount = useMemo(() => {
    const clean = (stage === 'balance' ? queriedName : name).trim().toLowerCase();
    if (!clean) return null;
    return (
      accounts.find((a) => a.name.toLowerCase() === clean) ||
      accounts.find((a) => a.name.toLowerCase().includes(clean)) ||
      null
    );
  }, [accounts, name, queriedName, stage]);

  const willExceedLimit = useMemo(() => {
    if (!matchedAccount || !matchedAccount.creditLimit || matchedAccount.creditLimit <= 0) {
      return null;
    }
    if (direction !== 'given') return null;
    const projected = matchedAccount.balance + amount;
    if (projected > matchedAccount.creditLimit) {
      return {
        limit: matchedAccount.creditLimit,
        projected,
        excess: Math.round((projected - matchedAccount.creditLimit) * 100) / 100,
      };
    }
    return null;
  }, [matchedAccount, direction, amount]);

  const queueTotal = useMemo(
    () => sessionQueue.reduce((sum, item) => sum + item.amount, 0),
    [sessionQueue]
  );

  const applyAiFallback = async (phrase: string) => {
    setAiParsing(true);
    setVoiceError('');
    setConfirmError('');
    try {
      const apiEndpoint = (await import('@/lib/native-permissions')).resolvePublicApiEndpoint(
        '/api/ucred/voice-parse'
      );
      if (!apiEndpoint) {
        throw new Error(
          hi
            ? 'ऑफ़लाइन मोड: नीचे दिए गए खाने से सुधार कर सेव करें।'
            : 'Offline mode: edit fields below to save.'
        );
      }
      const res = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: phrase,
          partyNames: accounts.map((a) => a.name).slice(0, 35),
          stockNames: stockNames.slice(0, 35),
          language,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          hi
            ? 'ऑफ़लाइन मोड: नीचे दिए गए खाने से सुधार कर सेव करें।'
            : 'Offline mode: edit fields below to save.'
        );
      }
      const json = (await res.json()) as Partial<HybridVoiceParseResult> & { error?: string };
      if (!res.ok) {
        throw new Error(
          json.error ||
            (hi ? 'बोली गई बात समझ नहीं आई।' : 'Voice parser could not understand that.')
        );
      }

      setParseSource('ai');

      if (json.intent === 'daily_summary') {
        stopSpeaking();
        onClose();
        onOpenDailySummary();
        return;
      }

      if (json.intent === 'balance_query') {
        const targetName = json.customerName || prefillCustomerName || '';
        const found =
          accounts.find((a) => a.name.toLowerCase() === targetName.toLowerCase()) ||
          accounts.find((a) =>
            targetName ? a.name.toLowerCase().includes(targetName.toLowerCase()) : false
          ) ||
          null;
        setQueriedName(found?.name || targetName);
        setRawPhrase(phrase);
        setStage('balance');
        return;
      }

      if (
        allowBills &&
        onCreateBillFromVoice &&
        json.intent === 'bill' &&
        Array.isArray(json.billItems) &&
        json.billItems.length > 0
      ) {
        setVoiceBillCustomer(
          json.customerName || prefillCustomerName || (hi ? 'ग्राहक' : 'Walk-in Customer')
        );
        setVoiceBillStatus(json.paymentStatus === 'paid' ? 'paid' : 'unpaid');
        setVoiceBillItems(json.billItems);
        setRawPhrase(phrase);
        setStage('bill');
        speakIfUnmuted(
          hi
            ? `${json.customerName || 'ग्राहक'} के ${json.billItems.length} सामान का बिल तैयार है।`
            : `Bill ready for ${json.customerName || 'customer'} with ${json.billItems.length} items.`,
          language
        );
        return;
      }

      const aiEntries = Array.isArray(json.entries) ? json.entries : [];
      if (aiEntries.length > 1) {
        setBatchItems(
          aiEntries.map((entry) => ({
            name: entry.name,
            amount: entry.amount,
            type: entry.type,
            note: entry.note,
            raw: phrase,
            selected: entry.amount > 0 && Boolean(entry.name),
            direction: entry.type === 'debit' ? 'received' : 'given',
          }))
        );
        setRawPhrase(phrase);
        setConfirmError('');
        setStage('batch');
        speakIfUnmuted(
          hi
            ? `${aiEntries.length} एंट्री मिली हैं। जांच कर सेव करें।`
            : `Found ${aiEntries.length} entries. Review and save.`,
          language
        );
        return;
      }

      const first = aiEntries[0];
      if (first) {
        const resolvedName = first.name || prefillCustomerName || (hi ? 'ग्राहक' : 'Customer');
        const resolvedDir: TxDirection = first.type === 'debit' ? 'received' : 'given';
        setName(resolvedName);
        setAmount(first.amount);
        setDirection(resolvedDir);
        setNote(first.note || '');
        setRawPhrase(phrase);
        setActiveField(first.amount <= 0 ? 'amount' : !first.name ? 'name' : null);
        setStage('confirm');
        const words = first.amount > 0 ? amountToHinglishWords(first.amount) : 'shunya';
        speakIfUnmuted(
          hi
            ? `${resolvedName}, ${words} रुपये, ${resolvedDir === 'given' ? 'उधार' : 'जमा'}। सही है?`
            : `${resolvedName}, ${first.amount} rupees, ${resolvedDir === 'given' ? 'Credit' : 'Received'}. Correct?`,
          language
        );
        return;
      }

      setVoiceError(
        hi
          ? 'राशि समझ नहीं आई। नीचे क्लिक कर सुधारें।'
          : 'Could not extract an amount from that speech. Tap any field below to edit.'
      );
      setStage('confirm');
      setActiveField('amount');
    } catch (err) {
      setVoiceError(
        err instanceof Error
          ? err.message
          : hi
            ? 'ऑफ़लाइन मोड: नीचे दिए गए खाने से सुधार कर सेव करें।'
            : 'Offline mode: edit fields below to save.'
      );
      setStage('confirm');
      setActiveField('amount');
    } finally {
      setAiParsing(false);
    }
  };

  const applyTranscriptToConfirm = (phrase: string) => {
    stopMic();
    setParseSource('local');
    const cmd = parseVoiceCommand(phrase, {
      mode: isAgriculture ? 'agriculture' : 'default',
    });

    if (cmd.intent === 'agriculture_entry') {
      setAgriDraft(cmd.agri);
      setRawPhrase(phrase);
      setConfirmError('');
      setStage('agri');
      return;
    }

    const looksLikeSpokenBill =
      /\b(bill|invoice|parchi|bana\s*do|banao|ka\s+bill)\b/i.test(phrase) &&
      (phrase.match(/\d+/g)?.length || 0) >= 2;

    if (allowBills && looksLikeSpokenBill && onCreateBillFromVoice) {
      void applyAiFallback(phrase);
      return;
    }

    if (cmd.intent === 'daily_summary') {
      stopSpeaking();
      onClose();
      onOpenDailySummary();
      return;
    }

    if (cmd.intent === 'interest_loan') {
      setIntPersonName(cmd.loan.personName || prefillCustomerName || (hi ? 'व्यक्ति' : 'Person'));
      setIntPrincipal(cmd.loan.principal);
      setIntRatePct(cmd.loan.ratePct);
      setIntRatePeriod(cmd.loan.ratePeriod);
      setIntDirection(cmd.loan.direction);
      setIntType('simple');
      setRawPhrase(phrase);
      setConfirmError('');
      setStage('interest');
      return;
    }

    if (cmd.intent === 'balance_query') {
      const targetName = cmd.customerName || prefillCustomerName || '';
      const found =
        accounts.find((a) => a.name.toLowerCase() === targetName.toLowerCase()) ||
        accounts.find((a) =>
          targetName ? a.name.toLowerCase().includes(targetName.toLowerCase()) : false
        ) ||
        null;
      setQueriedName(found?.name || targetName);
      setRawPhrase(phrase);
      setStage('balance');
      if (found) {
        const absBal = Math.round(Math.abs(found.balance));
        const words = amountToHinglishWords(absBal);
        if (hi) {
          const statusSpoken =
            found.balance > 0 ? 'उधार बाकी है' : found.balance < 0 ? 'अग्रिम जमा है' : 'हिसाब बराबर है';
          speakIfUnmuted(`${found.name} का ${words} रुपये ${statusSpoken}।`, language);
        } else {
          const statusSpoken =
            found.balance > 0 ? 'is due' : found.balance < 0 ? 'is advance credit' : 'is settled';
          speakIfUnmuted(`${found.name} balance is ${absBal} rupees, ${statusSpoken}.`, language);
        }
      } else {
        speakIfUnmuted(
          hi
            ? `${targetName || 'ग्राहक'} का खाता नहीं मिला।`
            : `No ledger found for ${targetName || 'customer'}.`,
          language
        );
      }
      return;
    }

    if (cmd.entries.length > 1) {
      setBatchItems(
        cmd.entries.map((entry) => ({
          ...entry,
          selected: entry.amount > 0 && Boolean(entry.name),
          direction: entry.type === 'debit' ? 'received' : 'given',
        }))
      );
      setRawPhrase(phrase);
      setConfirmError('');
      setStage('batch');
      speakIfUnmuted(
        hi
          ? `${cmd.entries.length} एंट्री मिली हैं। जांच कर सेव करें।`
          : `Found ${cmd.entries.length} entries. Review and save.`,
        language
      );
      return;
    }

    const parsed = cmd.entries[0] || { name: '', amount: 0, type: 'credit' as const, raw: phrase };

    if ((parsed.amount <= 0 || !parsed.name) && phrase.trim().length > 3) {
      setName(parsed.name || prefillCustomerName || '');
      setAmount(parsed.amount);
      setRawPhrase(phrase);
      void applyAiFallback(phrase);
      return;
    }

    const resolvedName = parsed.name || prefillCustomerName || (hi ? 'ग्राहक' : 'Customer');
    const resolvedDir: TxDirection = parsed.type === 'debit' ? 'received' : 'given';
    setName(resolvedName);
    setAmount(parsed.amount);
    setDirection(resolvedDir);
    setNote(parsed.note || '');
    setRawPhrase(phrase);
    setActiveField(parsed.amount <= 0 ? 'amount' : !parsed.name ? 'name' : null);
    setConfirmError('');
    setStage('confirm');

    const words = parsed.amount > 0 ? amountToHinglishWords(parsed.amount) : 'shunya';
    speakIfUnmuted(
      hi
        ? `${resolvedName}, ${words} रुपये, ${resolvedDir === 'given' ? 'उधार' : 'जमा'}। सही है?`
        : `${resolvedName}, ${parsed.amount} rupees, ${resolvedDir === 'given' ? 'Credit' : 'Received'}. Correct?`,
      language
    );
  };

  const startMic = async (forcedLang?: 'hi-IN' | 'en-IN') => {
    const activeLang = forcedLang || speechLang;
    setVoiceError('');
    setMicDenied(false);
    finalTranscriptRef.current = '';
    appliedThisListenRef.current = false;
    setTranscript('');
    if (autoConfirmTimerRef.current) {
      clearTimeout(autoConfirmTimerRef.current);
      autoConfirmTimerRef.current = null;
    }

    if (typeof window === 'undefined') return;

    // Check & request native microphone permission explicitly
    const perm = await requestNativeMicrophonePermission();
    if (!perm.granted) {
      setListening(false);
      setMicDenied(true);
      setStatusText(hi ? 'माइक अनुमति चाहिए' : 'Microphone permission needed');
      setVoiceError(
        perm.error ||
          (hi
            ? 'माइक की अनुमति नहीं है। अनुमति दें या सेटिंग में चालू करें।'
            : 'Microphone access denied. Tap "Allow Mic" or enable in settings.')
      );
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SR) {
      setListening(false);
      setStatusText(
        hi
          ? 'बोलना बंद · नीचे लिखें या उदाहरण चुनें'
          : 'Voice recognition paused · type or tap a sample'
      );
      setVoiceError(
        hi
          ? 'इस ब्राउज़र में लाइव आवाज़ उपलब्ध नहीं है। नीचे लिखें या उदाहरण चुनें।'
          : 'Live speech recognition is unavailable on this browser. Type below or tap a sample.'
      );
      setTimeout(() => manualInputRef.current?.focus(), 60);
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }

      const rec = new SR();
      rec.lang = activeLang;
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setListening(true);
        setStatusText(
          hi
            ? isAgriculture
              ? 'सुन रहा है... खर्च, मजदूरी या बिक्री बोलें'
              : 'सुन रहा है... अपनी एंट्री साफ बोलें'
            : isAgriculture
              ? 'Listening... speak farm expense, labour or sale'
              : 'Listening... speak your entry clearly'
        );
      };

      rec.onresult = (ev) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < ev.results.length; i++) {
          const res = ev.results[i];
          if (res.isFinal) {
            finalText += res[0].transcript + ' ';
          } else {
            interim += res[0].transcript;
          }
        }
        const combined = (finalText || interim).trim();
        if (combined) {
          finalTranscriptRef.current = combined;
          setTranscript(combined);
          setStatusText(hi ? `सुना गया: "${combined}"` : `Hearing: "${combined}"`);

          if (autoConfirmTimerRef.current) clearTimeout(autoConfirmTimerRef.current);
          autoConfirmTimerRef.current = setTimeout(() => {
            const active = finalTranscriptRef.current.trim();
            if (active && !appliedThisListenRef.current) {
              const cmd = parseVoiceCommand(active, {
                mode: isAgriculture ? 'agriculture' : 'default',
              });
              if (
                (cmd.intent === 'entries' && cmd.entries.length > 0 && cmd.entries[0].amount > 0) ||
                cmd.intent === 'interest_loan' ||
                cmd.intent === 'agriculture_entry'
              ) {
                appliedThisListenRef.current = true;
                applyTranscriptToConfirm(active);
              }
            }
          }, 2400);
        }
      };

      rec.onerror = (ev) => {
        if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
          setListening(false);
          setMicDenied(true);
          setStatusText(hi ? 'माइक अनुमति बंद है' : 'Microphone permission blocked');
          setVoiceError(
            hi
              ? 'ब्राउज़र सेटिंग में माइक अनुमति बंद है। कृपया अनुमति दें।'
              : 'Microphone permission is blocked in browser settings. Please allow access.'
          );
          setTimeout(() => manualInputRef.current?.focus(), 60);
        } else if (ev?.error === 'network' && activeLang === 'hi-IN') {
          setSpeechLang('en-IN');
          setStatusText(hi ? 'अंग्रेज़ी आवाज़ मॉडल पर बदल रहा है...' : 'Switching to English speech model...');
          setTimeout(() => {
            if (!appliedThisListenRef.current) void startMic('en-IN');
          }, 300);
        } else if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setVoiceError(
            hi
              ? `सूचना: ${ev.error}। फिर बोलें या नीचे लिखें।`
              : `Speech note: ${ev.error}. You can speak again or type below.`
          );
        }
      };

      rec.onend = () => {
        setListening(false);
        const text = finalTranscriptRef.current.trim();
        if (text && !appliedThisListenRef.current) {
          appliedThisListenRef.current = true;
          applyTranscriptToConfirm(text);
        } else if (!text) {
          setStatusText(
            hi ? 'रुका हुआ · बोलने के लिए माइक दबाएं' : 'Paused · tap Mic button to speak or type below'
          );
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
      setStatusText(
        hi
          ? isAgriculture
            ? 'सुन रहा है... खर्च, मजदूरी या बिक्री बोलें'
            : 'सुन रहा है... अपनी एंट्री साफ बोलें'
          : isAgriculture
            ? 'Listening... speak farm expense, labour or sale'
            : 'Listening... speak your entry clearly'
      );
    } catch (err: unknown) {
      setListening(false);
      setStatusText(hi ? 'शुरू करने के लिए माइक दबाएं' : 'Tap Mic button to start');
      setVoiceError(
        err instanceof Error
          ? err.message
          : hi
            ? 'माइक शुरू नहीं हो सका। नीचे टाइप करें।'
            : 'Could not start mic. Use manual input below.'
      );
      setTimeout(() => manualInputRef.current?.focus(), 60);
    }
  };

  useEffect(() => {
    if (!open) {
      stopSpeaking();
      return () => stopMic();
    }
    const timer = setTimeout(() => {
      setContinuousMode(initialCounterMode);
      setStage('listen');
      setSessionQueue([]);
      setTranscript('');
      finalTranscriptRef.current = '';
      setManualText('');
      setRawPhrase('');
      setName('');
      setAmount(0);
      setNote('');
      setSavedSnapshot(null);
      setBatchItems([]);
      setAgriDraft(null);
      setActiveField(null);
      setMicDenied(false);
      setVoiceError('');
      setConfirmError('');
      const targetLang: 'hi-IN' | 'en-IN' = hi ? 'hi-IN' : 'en-IN';
      setSpeechLang(targetLang);
      startMic(targetLang);
    }, 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      stopMic();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCounterMode]);

  const handleSave = async (keepGoing: boolean) => {
    setConfirmError('');
    if (!name.trim()) {
      setConfirmError(hi ? 'पार्टी का नाम लिखें।' : 'Customer name is required.');
      setActiveField('name');
      return;
    }
    if (!amount || amount <= 0) {
      setConfirmError(hi ? 'राशि शून्य से अधिक होनी चाहिए।' : 'Amount must be greater than zero.');
      setActiveField('amount');
      return;
    }
    const sig = `${name.trim().toLowerCase()}|${direction}|${amount}|${rawPhrase.trim()}`;
    if (
      lastSavedSigRef.current &&
      lastSavedSigRef.current.sig === sig &&
      Date.now() - lastSavedSigRef.current.at < 3000
    ) {
      setConfirmError(hi ? 'यह एंट्री अभी सेव हो चुकी है।' : 'Duplicate entry ignored — already saved just now.');
      return;
    }

    const prevBal = matchedAccount?.balance ?? 0;
    const signedDelta = direction === 'given' ? amount : -amount;
    setSavedSnapshot({
      partyName: name.trim(),
      previousBalance: prevBal,
      newBalance: prevBal + signedDelta,
      amount,
      direction,
    });

    setSaving(true);
    try {
      const savedMeta = await onSaveEntry({
        customerName: name.trim(),
        direction,
        amount,
        note: note.trim() || undefined,
        voiceRaw: rawPhrase,
        kind: defaultKind,
      });
      lastSavedSigRef.current = { sig, at: Date.now() };
      haptic.success();
      setSaving(false);

      const qItem: SessionQueueSavedItem = {
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        customerName: name.trim(),
        direction,
        amount,
        txId: savedMeta && typeof savedMeta === 'object' ? savedMeta.txId : undefined,
        accountId: savedMeta && typeof savedMeta === 'object' ? savedMeta.accountId : undefined,
      };

      if (keepGoing || continuousMode) {
        setSessionQueue((prev) => [qItem, ...prev]);
        setManualText('');
        setNote('');
        setTranscript('');
        setActiveField(null);
        setStage('listen');
        speakIfUnmuted(hi ? 'सेव हो गया। अगला बोलें।' : 'Saved. Speak the next entry.', language);
        setTimeout(() => startMic(), 350);
        return;
      }

      setStage('saved');
      setTimeout(() => {
        onClose();
      }, 1150);
    } catch (err) {
      setSaving(false);
      setConfirmError(
        err instanceof Error ? err.message : hi ? 'एंट्री सेव नहीं हो सकी।' : 'Failed to save entry.'
      );
    }
  };

  const handleSaveBatch = async () => {
    const valid = batchItems.filter((it) => it.selected && it.name.trim() && it.amount > 0);
    if (valid.length === 0) {
      setConfirmError(hi ? 'कम से कम एक सही एंट्री चुनें।' : 'Select at least one valid entry.');
      return;
    }
    const batchTotal = valid.reduce((s, it) => s + it.amount, 0);
    const batchNetDelta = valid.reduce(
      (s, it) => s + (it.direction === 'given' ? it.amount : -it.amount),
      0
    );
    setSavedSnapshot({
      partyName: hi ? `${valid.length} पार्टियाँ` : `${valid.length} Parties`,
      previousBalance: 0,
      newBalance: batchNetDelta,
      amount: batchTotal,
      direction: batchNetDelta >= 0 ? 'given' : 'received',
    });
    setSaving(true);
    setConfirmError('');
    try {
      for (const item of valid) {
        const meta = await onSaveEntry({
          customerName: item.name.trim(),
          direction: item.direction,
          amount: item.amount,
          note: item.note,
          voiceRaw: item.raw || rawPhrase,
          kind: defaultKind,
        });
        setSessionQueue((prev) => [
          {
            id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            customerName: item.name.trim(),
            direction: item.direction,
            amount: item.amount,
            txId: meta && typeof meta === 'object' ? meta.txId : undefined,
            accountId: meta && typeof meta === 'object' ? meta.accountId : undefined,
          },
          ...prev,
        ]);
      }
      setSaving(false);
      if (continuousMode) {
        setManualText('');
        setTranscript('');
        setStage('listen');
        speakIfUnmuted(hi ? 'सब सेव हो गया। अगला बोलें।' : 'All saved. Speak the next entry.', language);
        setTimeout(() => startMic(), 350);
        return;
      }
      setStage('saved');
      setTimeout(() => {
        onClose();
      }, 1150);
    } catch (err) {
      setSaving(false);
      setConfirmError(
        err instanceof Error
          ? err.message
          : hi
            ? 'सभी एंट्री सेव नहीं हो सकीं।'
            : 'Failed to save batch entries.'
      );
    }
  };

  const handleBottomSaveAction = () => {
    const activePhrase = (transcript || manualText).trim();
    if (activePhrase) {
      applyTranscriptToConfirm(activePhrase);
      return;
    }
    if (sessionQueue.length > 0) {
      onClose();
      return;
    }
    manualInputRef.current?.focus();
  };

  const readbackType = hi
    ? direction === 'given'
      ? 'उधार'
      : 'जमा'
    : direction === 'given'
      ? 'Credit'
      : 'Received';
  const readbackText = hi
    ? `${name || 'ग्राहक'}, ${Math.round(amount)} रुपये, ${readbackType}। सही है?`
    : `${name || 'Customer'}, ₹${Math.round(amount)}, ${readbackType}. Correct?`;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="voice-modal-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.18, ease: 'easeOut' } }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={() => {
              if (!saving) onClose();
            }}
            className="fixed inset-0 z-40 ios-glass-scrim select-none"
          />

          <div
            key="voice-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Voice Ledger and Counter Entry"
            className={`fixed inset-0 z-50 pointer-events-none flex justify-center ${
              stage === 'confirm' || stage === 'saved'
                ? 'items-end sm:items-center pt-[max(12px,var(--safe-top))] pb-[max(8px,var(--safe-bottom))] px-2 sm:p-4'
                : 'items-end pt-[max(12px,var(--safe-top))]'
            }`}
          >
            <motion.div
              key="voice-modal-sheet"
              initial={{ opacity: 0, y: 36, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                stage === 'saved'
                  ? {
                      opacity: 0,
                      scale: 0.9,
                      y: 40,
                      transition: { duration: 0.18, ease: APPLE_EASE },
                    }
                  : {
                      opacity: 0,
                      y: 36,
                      scale: 0.96,
                      transition: { duration: 0.18, ease: APPLE_EASE },
                    }
              }
              transition={IOS26_SPRING}
              drag={stage === 'listen' ? 'y' : false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.12, bottom: 0.42 }}
              onDrag={(_, info) => {
                setSheetDragProgress(computeSheetDragRatio(info.offset.y));
              }}
              onDragEnd={(_, info) => {
                setSheetDragProgress(0);
                if (
                  shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y }) &&
                  !saving
                ) {
                  haptic.swipe();
                  onClose();
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className={`pointer-events-auto relative w-full ios-glass-sheet space-y-4 max-h-[88dvh] overflow-y-auto ios-bounce-scroll no-scrollbar ${
                stage === 'confirm' || stage === 'saved'
                  ? 'p-5 max-w-[400px] rounded-[32px]'
                  : 'px-6 pt-4 pb-6 max-w-[430px] rounded-t-[32px] pb-safe'
              }`}
            >

              <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35 mx-auto" />

            {stage === 'listen' && (
              <div className="relative z-10 flex flex-col gap-3.5">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={{ background: 'var(--munim-gradient)' }}
                      className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0"
                    >
                      <Mic className="w-5 h-5" strokeWidth={1.6} />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-extrabold text-[var(--ink)] truncate">
                        {continuousMode
                          ? hi
                            ? 'लगातार एंट्री मोड'
                            : 'Hands-Free Counter Mode'
                          : activeTabContext === 'interest'
                            ? hi
                              ? 'ब्याज खाता आवाज़'
                              : 'Interest Book Voice'
                            : activeTabContext === 'labour'
                              ? hi
                                ? 'मजदूरी व हाज़िरी आवाज़'
                                : 'Labour & Wages Voice'
                              : activeTabContext === 'dealers'
                                ? hi
                                  ? 'डीलर व खरीदार आवाज़'
                                  : 'Dealers & Buyers Voice'
                                : activeTabContext === 'agri'
                                  ? hi
                                    ? 'खेती व फसल आवाज़'
                                    : 'Farm Crop Voice'
                                  : activeTabContext === 'bills'
                                    ? hi
                                      ? 'त्वरित बिल आवाज़'
                                      : 'Quick Bill Voice'
                                    : hi
                                      ? 'बोलकर सेव करें'
                                      : 'Speak to Save'}
                      </h2>
                      <p className="text-[11px] font-semibold text-[var(--ink-muted)] truncate">
                        {aiParsing
                          ? hi
                            ? 'बोली गई एंट्री समझी जा रही है...'
                            : 'Analyzing spoken entry...'
                          : statusText}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onPointerDown={(e) => haptic.pointerTap(e)}
                      onClick={(e) => {
                        haptic.clickFallbackTap(e.detail);
                        const next = !ttsMuted;
                        setTtsMuted(next);
                        if (next) stopSpeaking();
                        try {
                          window.localStorage.setItem('ucred_tts_muted', next ? '1' : '0');
                        } catch {
                          // ignore
                        }
                      }}
                      aria-label={
                        ttsMuted
                          ? hi
                            ? 'आवाज़ चालू करें'
                            : 'Unmute voice readback'
                          : hi
                            ? 'आवाज़ बंद करें'
                            : 'Mute voice readback'
                      }
                      className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-[0.965] transition"
                    >
                      {ttsMuted ? <VolumeX className="w-4 h-4" strokeWidth={1.6} /> : <Volume2 className="w-4 h-4" strokeWidth={1.6} />}
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => haptic.pointerTap(e)}
                      onClick={(e) => {
                        haptic.clickFallbackTap(e.detail);
                        onClose();
                      }}
                      aria-label={hi ? 'बंद करें' : 'Close voice entry'}
                      className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-[0.965] transition"
                    >
                      <X className="w-5 h-5" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>

                {/* Hands-Free Counter Mode Toggle Pill */}
                <div className="flex items-center justify-between gap-2 rounded-2xl ios-liquid-glass-regular px-3.5 py-1.5">
                  <button
                    type="button"
                    onPointerDown={(e) => haptic.pointerSelect(e)}
                    onClick={(e) => {
                      haptic.clickFallbackSelect(e.detail);
                      setContinuousMode((v) => !v);
                    }}
                    className="flex items-center gap-2 text-xs font-bold text-[var(--ink)] min-h-[44px] active:scale-[0.965] transition"
                  >
                    <Repeat
                      className={`w-4 h-4 ${
                        continuousMode ? 'text-[var(--brand-accent)]' : 'text-[var(--ink-muted)]'
                      }`}
                    />
                    <span>
                      {hi
                        ? `लगातार एंट्री कतार: ${continuousMode ? 'चालू' : 'बंद'}`
                        : `Hands-Free Counter Queue: ${continuousMode ? 'ON' : 'OFF'}`}
                    </span>
                  </button>
                  {sessionQueue.length > 0 && (
                    <span className="text-xs font-extrabold font-tabular text-[var(--brand-accent)]">
                      {sessionQueue.length} {hi ? 'सेव' : 'saved'} · {formatINR(queueTotal)}
                    </span>
                  )}
                </div>

                {/* Top-Stacking Live Streaming Cards */}
                <div className="space-y-2 max-h-56 overflow-y-auto no-scrollbar">
                  {aiParsing && (
                    <div className="rounded-[22px] ios27-ceramic-tile p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="h-3.5 w-28 rounded-full spatial-shimmer" />
                        <div className="h-5 w-20 rounded-full spatial-shimmer" />
                      </div>
                      <div className="h-3 w-48 rounded-full spatial-shimmer" />
                    </div>
                  )}

                  {/* Live streaming parsed preview card while user speaks or types */}
                  {liveAgriPreview ? (
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={SPRING_FAST}
                      className="rounded-[22px] ios27-ceramic-tile ring-2 ring-emerald-500 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                          <Mic className="w-3 h-3" />
                          <span>
                            {liveAgriPreview.kind === 'expense'
                              ? hi
                                ? 'फसल खर्च मसौदा'
                                : 'Crop Expense Draft'
                              : liveAgriPreview.kind === 'labour'
                                ? hi
                                  ? 'मजदूरी मसौदा'
                                  : 'Labour Work Draft'
                                : liveAgriPreview.kind === 'worker_advance'
                                  ? hi
                                    ? 'मजदूर अग्रिम मसौदा'
                                    : 'Worker Advance Draft'
                                  : hi
                                    ? 'फसल बिक्री मसौदा'
                                    : 'Harvest Sale Draft'}
                          </span>
                        </span>
                        <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                          {liveAgriPreview.kind === 'expense'
                            ? `${getLocalizedCropName(liveAgriPreview.cropName, hi)} · ${getLocalizedCategoryMeta(hi)[liveAgriPreview.category].shortLabel}`
                            : liveAgriPreview.kind === 'labour'
                              ? `${
                                  liveAgriPreview.workerName ||
                                  (hi
                                    ? `नकद मजदूर टोली (${liveAgriPreview.workerCount || 1})`
                                    : `Daily Cash Crew (${liveAgriPreview.workerCount || 1})`)
                                } · ${liveAgriPreview.daysWorked}${hi ? ' दिन' : 'd'} · ${getLocalizedCropName(liveAgriPreview.cropName, hi)}`
                              : liveAgriPreview.kind === 'worker_advance'
                                ? `${liveAgriPreview.workerName} · ${hi ? 'अग्रिम' : 'Advance'}`
                                : `${getLocalizedCropName(liveAgriPreview.cropName, hi)} · ${liveAgriPreview.qty} ${getLocalizedSaleUnit(liveAgriPreview.unit, hi)}`}
                        </p>
                        <p className="text-[11px] text-[var(--ink-muted)] truncate">
                          {liveAgriPreview.kind === 'expense' && liveAgriPreview.dealerName
                            ? hi
                              ? `${liveAgriPreview.dealerName} से उधार`
                              : `Credit from ${liveAgriPreview.dealerName}`
                            : liveAgriPreview.kind === 'sale' && liveAgriPreview.buyerName
                              ? hi
                                ? `${liveAgriPreview.buyerName} से बाकी`
                                : `Pending from ${liveAgriPreview.buyerName}`
                              : hi
                                ? 'पुष्टि के लिए आगे या ✓ दबाएं'
                                : 'Tap Next or check mark to confirm'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-display text-lg font-extrabold font-tabular text-[var(--ink)]">
                          {formatINR(
                            liveAgriPreview.kind === 'sale'
                              ? liveAgriPreview.netAmount
                              : liveAgriPreview.amount
                          )}
                        </p>
                      </div>
                    </motion.div>
                  ) : liveInterestPreview ? (
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={SPRING_FAST}
                      className="rounded-[22px] ios27-ceramic-tile ring-2 ring-emerald-500 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                          <Mic className="w-3 h-3" />
                          <span>{hi ? 'ब्याज खाता मसौदा' : 'Interest Book Draft'}</span>
                        </span>
                        <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                          {liveInterestPreview.personName || prefillCustomerName || (hi ? 'व्यक्ति' : 'Person')}
                        </p>
                        <p className="text-[11px] text-[var(--ink-muted)] truncate">
                          {liveInterestPreview.ratePct}%{' '}
                          {hi
                            ? liveInterestPreview.ratePeriod === 'year'
                              ? 'वार्षिक'
                              : 'मासिक'
                            : `per ${liveInterestPreview.ratePeriod}`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`font-display text-lg font-extrabold font-tabular ${
                            liveInterestPreview.direction === 'given'
                              ? 'text-[var(--debit-green)]'
                              : 'text-[var(--credit-red)]'
                          }`}
                        >
                          {formatINR(liveInterestPreview.principal)}
                        </p>
                        <p className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                          {liveInterestPreview.direction === 'given'
                            ? hi
                              ? 'दिया'
                              : 'Lent'
                            : hi
                              ? 'लिया'
                              : 'Borrowed'}
                        </p>
                      </div>
                    </motion.div>
                  ) : liveStreamPreview ? (
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={SPRING_FAST}
                      className="space-y-2"
                    >
                      {liveStreamPreview.map((entry, idx) => (
                        <div
                          key={`${entry.name}_${idx}`}
                          className="rounded-[22px] ios27-ceramic-tile ring-2 ring-[var(--brand)] p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--brand-accent)]">
                              <Mic className="w-3 h-3" />
                              <span>
                                {isPersonal
                                  ? hi
                                    ? 'निजी खाता मसौदा'
                                    : 'Personal Ledger Draft'
                                  : hi
                                    ? 'लाइव मसौदा'
                                    : 'Live Draft'}
                              </span>
                            </span>
                            <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                              {entry.name ||
                                prefillCustomerName ||
                                (isPersonal ? (hi ? 'व्यक्ति' : 'Person') : hi ? 'ग्राहक' : 'Customer')}
                            </p>
                            {entry.note && (
                              <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                {entry.note}
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={`font-display text-lg font-extrabold font-tabular ${
                                entry.type === 'debit'
                                  ? 'text-[var(--debit-green)]'
                                  : 'text-[var(--credit-red)]'
                              }`}
                            >
                              {entry.amount > 0 ? formatINR(entry.amount) : '₹...'}
                            </p>
                            <p className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                              {isPersonal
                                ? entry.type === 'debit'
                                  ? hi
                                    ? 'मिले'
                                    : 'You Got'
                                  : hi
                                    ? 'दिए'
                                    : 'You Gave'
                                : entry.type === 'debit'
                                  ? hi
                                    ? 'जमा'
                                    : 'Received'
                                  : hi
                                    ? 'उधार'
                                    : 'Credit (Given)'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  ) : (
                    <div className="rounded-[22px] bg-[var(--app-bg)] p-4 min-h-[68px] flex items-center justify-center text-center">
                      <p className="text-sm font-bold text-[var(--ink)] leading-relaxed">
                        {transcript ||
                          (listening
                            ? hi
                              ? isAgriculture
                                ? 'फसल खर्च, मजदूरी या बिक्री बोलें...'
                                : isPersonal
                                  ? 'एंट्री या ब्याज विवरण बोलें...'
                                  : 'एंट्री या बिल बोलें...'
                              : isAgriculture
                                ? 'Listening for crop expense, labour, or harvest sale...'
                                : isPersonal
                                  ? 'Listening for entry or interest record...'
                                  : 'Listening for entry or bill...'
                            : hi
                              ? 'नीचे माइक दबाएं या अपनी एंट्री लिखें'
                              : 'Tap Mic below or type your entry')}
                      </p>
                    </div>
                  )}

                  {/* Saved Session Queue Cards */}
                  {sessionQueue.map((item) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: -10, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={SPRING_FAST}
                      className="flex items-center justify-between gap-2 text-xs ios27-ceramic-tile rounded-[20px] px-3.5 py-2.5"
                    >
                      <span className="font-extrabold text-[var(--ink)] truncate">
                        {item.customerName} ·{' '}
                        {item.direction === 'given'
                          ? hi
                            ? 'उधार'
                            : 'Credit'
                          : hi
                            ? 'जमा'
                            : 'Received'}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-extrabold font-tabular ${
                            item.direction === 'given'
                              ? 'text-[var(--credit-red)]'
                              : 'text-[var(--debit-green)]'
                          }`}
                        >
                          {formatINR(item.amount)}
                        </span>
                        {onUndoQueueItem && item.txId && item.accountId && (
                          <button
                            type="button"
                            disabled={undoingId === item.id}
                            onClick={async () => {
                              if (!item.txId || !item.accountId) return;
                              setUndoingId(item.id);
                              try {
                                await onUndoQueueItem({ txId: item.txId, accountId: item.accountId });
                                setSessionQueue((prev) => prev.filter((q) => q.id !== item.id));
                              } finally {
                                setUndoingId(null);
                              }
                            }}
                            aria-label={`${hi ? 'हटाएं' : 'Undo'} ${item.customerName}`}
                            className="text-[11px] font-bold text-[var(--alert-amber)] hover:underline inline-flex items-center gap-0.5 active:scale-95 transition"
                          >
                            <Undo2 className="w-3 h-3" />
                            <span>{undoingId === item.id ? '...' : hi ? 'वापस' : 'Undo'}</span>
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>

                {/* Speech Language Switcher & Mic Status */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => {
                      haptic.tap();
                      const next = speechLang === 'hi-IN' ? 'en-IN' : 'hi-IN';
                      setSpeechLang(next);
                      stopMic();
                      setTimeout(() => void startMic(next), 200);
                    }}
                    className="min-h-[28px] px-2.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-bold text-[var(--ink)] inline-flex items-center gap-1.5 hover:bg-[var(--brand-tint)] active:scale-95 transition"
                  >
                    <span>{speechLang === 'hi-IN' ? '🇮🇳 हिन्दी' : '🌐 English'}</span>
                    <span className="text-[10px] text-[var(--ink-muted)]">
                      · {hi ? 'बदलें' : 'Switch'}
                    </span>
                  </button>
                  <span className="text-[11px] font-medium text-[var(--ink-muted)] truncate max-w-[220px]">
                    {statusText}
                  </span>
                </div>

                {voiceError && (
                  <div className="text-xs font-semibold text-[var(--alert-amber)] bg-[var(--alert-tint)] rounded-2xl px-3.5 py-2.5 space-y-2">
                    <p>{voiceError}</p>
                    {micDenied && (
                      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-medium pt-1">
                        <span>
                          {hi
                            ? 'माइक की अनुमति बंद है। बोलकर एंट्री करने के लिए अनुमति दें।'
                            : 'Microphone permission is blocked. Allow access to enable voice entry.'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void startMic()}
                          className="min-h-[34px] px-3.5 py-1 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-xs inline-flex items-center gap-1 active:scale-95 transition"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>{hi ? 'माइक की अनुमति दें' : 'Allow Microphone'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Contextual Example Quick Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {(activeTabContext === 'interest'
                    ? hi
                      ? ['रमेश 50000 2% मासिक ब्याज दिया', 'सुरेश से 20000 1.5% ब्याज लिया']
                      : ['Ramesh 50000 2% monthly interest lent', 'Suresh 20000 1.5% monthly interest borrowed']
                    : activeTabContext === 'labour'
                      ? hi
                        ? ['राहुल 1 दिन मजदूरी गेहूँ 400', 'कालू को 500 अग्रिम दिया']
                        : ['Rahul 1 day work on Wheat 400', 'Gave 500 advance to Kalu']
                      : activeTabContext === 'agri'
                        ? hi
                          ? ['गेहूँ 1500 खाद शर्मा से', 'सोयाबीन 20 क्विंटल मंडी 4800 भाव']
                          : ['1500 fertilizer for Wheat', 'Sold 20 quintal Soybean at 4800']
                        : activeTabContext === 'dealers'
                          ? hi
                            ? ['शर्मा कृषि 5000 उधार', 'पटेल मंडी 12000 मिला']
                            : ['Sharma Agri 5000 credit', 'Patel Grain 12000 received']
                          : hi
                            ? ['रमेश 500 दिया', 'सुरेश 1200 मिला', 'अमन 25000 2% ब्याज दिया']
                            : ['Ramesh 500 credit', 'Suresh 1200 received', 'Aman 25000 2% interest lent']
                  ).map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => {
                        haptic.tap();
                        setManualText(sample);
                        applyTranscriptToConfirm(sample);
                      }}
                      className="px-2.5 py-1 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] whitespace-nowrap shrink-0 transition"
                    >
                      &ldquo;{sample}&rdquo;
                    </button>
                  ))}
                </div>

                {/* Manual Entry Input */}
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      ref={manualInputRef}
                      id="voice-manual-input"
                      type="text"
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && manualText.trim()) {
                          applyTranscriptToConfirm(manualText.trim());
                        }
                      }}
                      placeholder={
                        prefillCustomerName
                          ? `${prefillCustomerName} · ${hi ? 'राशि और विवरण लिखें' : 'Enter amount & note'}`
                          : activeTabContext === 'interest'
                            ? hi
                              ? 'जैसे: रमेश 50000 2% मासिक ब्याज दिया'
                              : 'e.g. Ramesh 50000 2% monthly interest lent'
                            : activeTabContext === 'labour'
                              ? hi
                                ? 'जैसे: राहुल 1 दिन 400 गेहूँ या कालू 500 अग्रिम'
                                : 'e.g. Rahul 1 day work on Wheat 400'
                              : isAgriculture
                                ? hi
                                  ? 'जैसे: गेहूँ 1500 खाद या सोयाबीन 20 क्विंटल 4800'
                                  : 'e.g. 1500 fertilizer for Wheat'
                                : hi
                                  ? 'लिखें या बोलें (जैसे: रमेश 500 दिया)...'
                                  : 'Type or speak entry (e.g. Ramesh 500 credit)...'
                      }
                      className="flex-1 min-w-0 min-h-[46px] rounded-2xl bg-[var(--app-bg)] px-3.5 text-sm font-medium text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-accent)]"
                    />
                    <button
                      type="button"
                      disabled={aiParsing || !manualText.trim()}
                      onClick={() => {
                        haptic.tap();
                        if (manualText.trim()) applyTranscriptToConfirm(manualText.trim());
                      }}
                      className="min-h-[46px] px-4 rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] disabled:opacity-50 text-[var(--brand-fg)] font-extrabold text-sm whitespace-nowrap shadow-sm active:scale-95 transition"
                    >
                      {hi ? 'आगे' : 'Next'}
                    </button>
                  </div>
                </div>

                {/* Clean 3-Button Liquid Glass Capsule Bottom Bar */}
                <div className="mt-1 rounded-full liquid-glass p-2 flex items-center justify-between gap-2">
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    transition={SPRING_FAST}
                    type="button"
                    disabled={aiParsing}
                    onClick={() => {
                      haptic.tap();
                      if (listening) stopMic();
                      else startMic();
                    }}
                    aria-label={
                      listening
                        ? hi
                          ? 'आवाज़ रोकें'
                          : 'Pause voice capture'
                        : hi
                          ? 'आवाज़ शुरू करें'
                          : 'Resume voice capture'
                    }
                    className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition ${
                      listening
                        ? 'bg-[var(--brand-tint)] text-[var(--brand-accent)]'
                        : 'bg-[var(--surface)] text-[var(--ink)]'
                    }`}
                  >
                    {listening ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                  </motion.button>

                  <VoiceWaveform active={listening} aiParsing={aiParsing} shareMicWithSpeechRec />

                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    transition={SPRING_FAST}
                    type="button"
                    disabled={aiParsing}
                    onClick={() => {
                      haptic.tap();
                      handleBottomSaveAction();
                    }}
                    aria-label={hi ? 'समझें और सेव करें' : 'Parse and save voice entry'}
                    style={{ background: 'var(--munim-gradient)' }}
                    className="tactile-key-primary w-12 h-12 rounded-full text-white flex items-center justify-center shrink-0 disabled:opacity-60"
                  >
                    <Check className="w-5 h-5 stroke-[2.75]" />
                  </motion.button>
                </div>

                <p className="text-[10px] font-medium text-center text-[var(--ink-muted)]">
                  {hi
                    ? 'माइक केवल इस स्क्रीन के खुले रहने पर सुनता है — कोई ऑडियो सेव नहीं होता।'
                    : 'Mic listens only while this drawer is open — zero background audio stored.'}
                </p>
              </div>
            )}

            {stage === 'confirm' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                      {hi ? 'एंट्री पक्की करें' : 'Confirm Voice Entry'}
                    </h2>
                    <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                      {parseSource === 'ai'
                        ? hi
                          ? 'क्लाउड पार्सर'
                          : 'Cloud Speech Parser'
                        : hi
                          ? 'ऑफ़लाइन पार्सर'
                          : 'Instant Offline Parser'}{' '}
                      · {hi ? 'बदलने के लिए क्लिक करें' : 'Tap any row to edit'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {rawPhrase && parseSource !== 'ai' && (
                      <button
                        type="button"
                        disabled={aiParsing}
                        onClick={() => applyAiFallback(rawPhrase)}
                        className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl bg-[var(--brand-tint)] text-[var(--brand-accent)] text-xs font-extrabold active:scale-95 transition"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>
                          {aiParsing
                            ? hi
                              ? 'समझ रहा है...'
                              : 'Parsing...'
                            : hi
                              ? 'क्लाउड से समझें'
                              : 'Cloud Parse'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label={hi ? 'बंद करें' : 'Close voice confirm'}
                      className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {aiParsing && (
                  <div className="rounded-[22px] bg-[var(--app-bg)] p-4 space-y-2.5">
                    <div className="h-3.5 w-32 rounded-full spatial-shimmer" />
                    <div className="h-3 w-48 rounded-full spatial-shimmer" />
                  </div>
                )}

                <div className="rounded-2xl bg-[var(--app-bg)] p-3.5 flex items-center justify-between gap-3">
                  <p className="text-sm font-extrabold text-[var(--ink)] leading-snug">
                    {readbackText}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      speakHinglish(
                        hi
                          ? `${name || 'ग्राहक'}, ${amountToHinglishWords(amount)} रुपये, ${readbackType}। सही है?`
                          : `${name || 'Customer'}, ${Math.round(amount)} rupees, ${readbackType}. Correct?`,
                        language
                      )
                    }
                    className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl liquid-glass text-xs font-extrabold text-[var(--brand-accent)] active:scale-95 transition"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{hi ? 'सुनें' : 'Listen'}</span>
                  </button>
                </div>

                {activeTabContext === 'interest' && (
                  <button
                    type="button"
                    onClick={() => {
                      haptic.tap();
                      setIntPersonName(name || (hi ? 'व्यक्ति' : 'Person'));
                      setIntPrincipal(amount || 0);
                      setIntRatePct(2);
                      setIntRatePeriod('month');
                      setIntDirection(direction === 'given' ? 'given' : 'taken');
                      setIntType('simple');
                      setStage('interest');
                    }}
                    className="w-full min-h-[38px] rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <span>
                      {hi
                        ? 'ब्याज खाते में भेजें (2% मासिक) →'
                        : 'Move to Interest Book (2%/mo) →'}
                    </span>
                  </button>
                )}

                {willExceedLimit && (
                  <div className="rounded-2xl bg-[var(--alert-tint)] p-3.5 flex items-start gap-2.5 text-[var(--alert-amber)]">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                    <div className="text-xs font-semibold">
                      <p className="font-extrabold">
                        {hi
                          ? `${matchedAccount?.name} के लिए उधार सीमा चेतावनी`
                          : `Credit Limit Alert for ${matchedAccount?.name}`}
                      </p>
                      <p className="font-tabular mt-0.5">
                        {hi
                          ? `नया बकाया ${formatINR(willExceedLimit.projected)} आपकी सीमा ${formatINR(willExceedLimit.limit)} से ${formatINR(willExceedLimit.excess)} अधिक है।`
                          : `New balance ${formatINR(willExceedLimit.projected)} exceeds limit ${formatINR(willExceedLimit.limit)} by ${formatINR(willExceedLimit.excess)}.`}
                      </p>
                    </div>
                  </div>
                )}

                {/* Single Clean Inline-Editable Receipt Summary Card */}
                <div className="rounded-[24px] bg-[var(--app-bg)] divide-y divide-[var(--surface-subtle)] overflow-hidden">
                  <div
                    onClick={() => setActiveField('name')}
                    className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
                  >
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
                      {hi ? 'नाम' : 'Name'}
                    </span>
                    {activeField === 'name' ? (
                      <input
                        type="text"
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        onBlur={() => setActiveField(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setActiveField(null);
                        }}
                        className="flex-1 text-right bg-[var(--surface)] border border-[var(--brand-accent)] rounded-xl px-3 min-h-[40px] text-base font-extrabold text-[var(--ink)] outline-none"
                      />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-base font-extrabold text-[var(--ink)] text-right">
                        <span>{name || (hi ? 'नाम लिखने के लिए दबाएं' : 'Tap to enter name')}</span>
                        <Edit3 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      </span>
                    )}
                  </div>

                  <div
                    onClick={() => setActiveField('amount')}
                    className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
                  >
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
                      {hi ? 'राशि' : 'Amount'}
                    </span>
                    {activeField === 'amount' ? (
                      <input
                        type="number"
                        autoFocus
                        min="1"
                        value={amount || ''}
                        onChange={(e) => setAmount(Number(e.target.value) || 0)}
                        onBlur={() => setActiveField(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setActiveField(null);
                        }}
                        className="w-36 text-right bg-[var(--surface)] border border-[var(--brand-accent)] rounded-xl px-3 min-h-[42px] text-xl font-extrabold font-tabular text-[var(--ink)] outline-none"
                      />
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1.5 text-2xl font-extrabold font-tabular ${
                          direction === 'given'
                            ? 'text-[var(--credit-red)]'
                            : 'text-[var(--debit-green)]'
                        }`}
                      >
                        <span>{formatINR(amount)}</span>
                        <Edit3 className="w-3.5 h-3.5 opacity-60" />
                      </span>
                    )}
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
                      {hi ? 'प्रकार' : 'Type'}
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDirection('given')}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-extrabold active:scale-95 transition ${
                          direction === 'given'
                            ? 'bg-[var(--credit-red)] text-white shadow-xs'
                            : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {isPersonal
                          ? hi
                            ? 'दिए ₹'
                            : 'You Gave ₹'
                          : hi
                            ? 'उधार (दिया)'
                            : 'Given (Credit)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDirection('received')}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-extrabold active:scale-95 transition ${
                          direction === 'received'
                            ? 'bg-[var(--debit-green)] text-white shadow-xs'
                            : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {isPersonal
                          ? hi
                            ? 'मिले ₹'
                            : 'You Got ₹'
                          : hi
                            ? 'जमा (मिला)'
                            : 'Received'}
                      </button>
                    </div>
                  </div>

                  <div
                    onClick={() => setActiveField('note')}
                    className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
                  >
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
                      {hi ? 'विवरण' : 'Note'}
                    </span>
                    {activeField === 'note' ? (
                      <input
                        type="text"
                        autoFocus
                        value={note}
                        placeholder={hi ? 'जैसे: चीनी 2 किलो' : 'e.g. Sugar 2kg'}
                        onChange={(e) => setNote(e.target.value)}
                        onBlur={() => setActiveField(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setActiveField(null);
                        }}
                        className="flex-1 text-right bg-[var(--surface)] ring-2 ring-[var(--brand-accent)] rounded-xl px-3 min-h-[40px] text-sm font-semibold text-[var(--ink)] outline-none"
                      />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink)] text-right">
                        <span className={note ? '' : 'text-[var(--ink-muted)] font-medium'}>
                          {note || (hi ? 'विवरण जोड़ने के लिए दबाएं' : 'Tap to add note')}
                        </span>
                        <Edit3 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      </span>
                    )}
                  </div>
                </div>

                {confirmError && (
                  <p className="text-sm font-semibold text-[var(--credit-red)]">{confirmError}</p>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    transition={SPRING_FAST}
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(false)}
                    className="min-h-[50px] rounded-2xl bg-[var(--debit-green)] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {saving
                        ? hi
                          ? 'सेव हो रहा...'
                          : 'Saving...'
                        : hi
                          ? 'सेव कर बंद करें'
                          : 'Save & Close'}
                    </span>
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    transition={SPRING_FAST}
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(true)}
                    className="min-h-[50px] rounded-2xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] disabled:opacity-60 text-[var(--brand-fg)] font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <Repeat className="w-4 h-4" />
                    <span>{hi ? 'सेव कर अगला' : 'Save & Next'}</span>
                  </motion.button>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setStage('listen')}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--app-bg)] text-[var(--ink)] font-bold text-sm active:scale-95 transition"
                >
                  {hi ? 'फिर से बोलें' : 'Re-Record Voice'}
                </button>
              </>
            )}

            {stage === 'batch' && (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                      {hi ? 'एक साथ कई एंट्री' : 'Batch Entries'} ({batchItems.filter((i) => i.selected).length})
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {hi
                        ? 'एक ही वाक्य से मिली कई एंट्री'
                        : 'Multiple entries detected from one voice phrase'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label={hi ? 'बंद करें' : 'Close batch voice'}
                    className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] active:scale-95 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {batchItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[var(--app-bg)] p-3.5 flex items-center justify-between gap-3"
                    >
                      <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) => {
                            const next = [...batchItems];
                            next[idx] = { ...item, selected: e.target.checked };
                            setBatchItems(next);
                          }}
                          className="w-4 h-4 accent-[var(--brand)] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-extrabold text-sm text-[var(--ink)] truncate">
                            {item.name || (hi ? 'ग्राहक' : 'Customer')}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)] truncate">
                            {item.direction === 'given'
                              ? hi
                                ? 'उधार (दिया)'
                                : 'Credit (Given)'
                              : hi
                                ? 'जमा (मिला)'
                                : 'Received'}
                            {item.note ? ` · ${item.note}` : ''}
                          </p>
                        </div>
                      </label>
                      <span
                        className={`font-extrabold font-tabular text-base shrink-0 ${
                          item.direction === 'given'
                            ? 'text-[var(--credit-red)]'
                            : 'text-[var(--debit-green)]'
                        }`}
                      >
                        {formatINR(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                {confirmError && (
                  <p className="text-sm font-semibold text-[var(--credit-red)]">{confirmError}</p>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    transition={SPRING_FAST}
                    type="button"
                    disabled={saving}
                    onClick={handleSaveBatch}
                    className="min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm shadow-md"
                  >
                    {saving
                      ? hi
                        ? 'सेव हो रहा...'
                        : 'Saving...'
                      : hi
                        ? `सभी सेव करें (${batchItems.filter((i) => i.selected).length})`
                        : `Save All (${batchItems.filter((i) => i.selected).length})`}
                  </motion.button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setStage('listen')}
                    className="min-h-[48px] rounded-2xl bg-[var(--app-bg)] font-bold text-sm text-[var(--ink)] active:scale-95 transition"
                  >
                    {hi ? 'फिर बोलें' : 'Re-Record'}
                  </button>
                </div>
              </>
            )}

            {stage === 'bill' && (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-[var(--ink)] flex items-center gap-2">
                      <FileText className="w-5 h-5 text-[var(--brand-accent)]" />
                      <span>{hi ? 'आवाज़ से बना बिल' : 'Spoken Multi-Item Bill'}</span>
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {hi ? 'पार्टी:' : 'Party:'} <strong>{voiceBillCustomer}</strong> ·{' '}
                      {voiceBillStatus === 'paid'
                        ? hi
                          ? 'नकद / यूपीआई भुगतान'
                          : 'Paid Cash/UPI'
                        : hi
                          ? 'उधार में लिखें'
                          : 'Post as Credit'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label={hi ? 'बिल बंद करें' : 'Close voice bill'}
                    className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] active:scale-95 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="rounded-2xl bg-[var(--app-bg)] divide-y divide-[var(--surface-subtle)]">
                  {voiceBillItems.map((it, idx) => (
                    <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-[var(--ink)]">{it.name}</p>
                        <p className="text-[var(--ink-muted)] font-tabular">
                          {it.qty} × {formatINR(it.rate)}
                          {it.gstRate > 0 ? ` (+${it.gstRate}% ${hi ? 'जीएसटी' : 'GST'})` : ''}
                        </p>
                      </div>
                      <span className="font-extrabold font-tabular text-sm text-[var(--ink)]">
                        {formatINR(it.qty * it.rate * (1 + it.gstRate / 100))}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (onCreateBillFromVoice) {
                        onCreateBillFromVoice({
                          customerName: voiceBillCustomer,
                          paymentStatus: voiceBillStatus,
                          items: voiceBillItems,
                        });
                      }
                      onClose();
                    }}
                    className="min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition"
                  >
                    <FileText className="w-4 h-4" />
                    <span>{hi ? 'बिल पेज खोलें' : 'Open Bill Builder'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage('listen')}
                    className="min-h-[48px] rounded-2xl bg-[var(--app-bg)] font-bold text-xs text-[var(--ink)] active:scale-95 transition"
                  >
                    {hi ? 'फिर बोलें' : 'Re-Record'}
                  </button>
                </div>
              </>
            )}

            {stage === 'balance' && (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                    {hi ? 'खाता शेष जांच' : 'Spoken Balance Check'}
                  </h2>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label={hi ? 'बंद करें' : 'Close balance check'}
                    className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] active:scale-95 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {matchedAccount ? (
                  <div className="rounded-[22px] bg-[var(--app-bg)] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-lg font-extrabold text-[var(--ink)]">{matchedAccount.name}</p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {matchedAccount.phone
                            ? `+91 ${matchedAccount.phone}`
                            : hi
                              ? 'नंबर सेव नहीं'
                              : 'No mobile saved'}
                          {matchedAccount.dueDate ? ` · ${hi ? 'देय' : 'Due'} ${matchedAccount.dueDate}` : ''}
                        </p>
                      </div>
                      <div className="text-right font-tabular">
                        <p
                          className={`text-2xl font-extrabold ${
                            matchedAccount.balance > 0
                              ? 'text-[var(--credit-red)]'
                              : matchedAccount.balance < 0
                                ? 'text-[var(--debit-green)]'
                                : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {formatINR(Math.abs(matchedAccount.balance))}
                        </p>
                        <p className="text-xs font-bold text-[var(--ink-muted)]">
                          {matchedAccount.balance > 0
                            ? t.due
                            : matchedAccount.balance < 0
                              ? t.advance
                              : t.settled}
                        </p>
                      </div>
                    </div>

                    {matchedAccount.creditLimit && matchedAccount.creditLimit > 0 && (
                      <p className="text-xs font-semibold font-tabular text-[var(--ink-muted)]">
                        {hi ? 'उधार सीमा:' : 'Credit Limit:'} {formatINR(matchedAccount.creditLimit)}
                        {matchedAccount.balance > matchedAccount.creditLimit
                          ? hi
                            ? ' · सीमा पार'
                            : ' · Limit Exceeded'
                          : ''}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAccount(matchedAccount);
                        }}
                        className="flex-1 min-h-[44px] px-4 rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
                      >
                        <span>{hi ? 'खाता खोलें' : 'Open Ledger'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      {matchedAccount.balance > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            haptic.tap();
                            void openExternalNativeUrl(
                              buildWhatsAppUrl(
                                matchedAccount.phone,
                                buildReminderMessage({
                                  customerName: matchedAccount.name,
                                  amount: matchedAccount.balance,
                                  shopName: business.name,
                                  upiId: business.upiId,
                                  language,
                                })
                              )
                            );
                          }}
                          className="flex-1 min-h-[44px] px-4 rounded-2xl bg-[var(--debit-green)] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>{hi ? 'व्हाट्सऐप' : 'WhatsApp'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[22px] bg-[var(--app-bg)] p-6 text-center space-y-2">
                    <p className="text-base font-extrabold text-[var(--ink)]">
                      {hi
                        ? `"${queriedName || 'ग्राहक'}" नाम की कोई पार्टी नहीं मिली`
                        : `No party found matching "${queriedName || 'Customer'}"`}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {hi
                        ? 'सही सेव नाम बोलें या नई उधार एंट्री जोड़ें।'
                        : 'Try speaking their saved name or record a new Credit entry.'}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setStage('listen');
                    startMic();
                  }}
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--app-bg)] font-bold text-sm text-[var(--ink)] active:scale-95 transition"
                >
                  {hi ? 'दूसरा सवाल पूछें' : 'Ask Another Question'}
                </button>
              </>
            )}

            {stage === 'interest' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                      {hi ? 'ब्याज खाते में एंट्री' : 'Routing to Interest Book'}
                    </span>
                    <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                      {hi ? 'ब्याज कर्ज पक्का करें' : 'Confirm Interest Loan'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label={hi ? 'बंद करें' : 'Close interest confirm'}
                    className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="rounded-[24px] bg-[var(--app-bg)] p-4 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIntDirection('given')}
                      className={`min-h-[40px] rounded-xl font-bold transition ${
                        intDirection === 'given'
                          ? 'bg-emerald-500 text-black'
                          : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {hi ? 'मैंने दिए (उधार)' : 'I Gave Money (Lent)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIntDirection('taken')}
                      className={`min-h-[40px] rounded-xl font-bold transition ${
                        intDirection === 'taken'
                          ? 'bg-rose-500 text-white'
                          : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {hi ? 'मैंने लिए (कर्ज)' : 'I Took Money (Borrowed)'}
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      {hi ? 'व्यक्ति का नाम' : 'Person Name'}
                    </label>
                    <input
                      type="text"
                      value={intPersonName}
                      onChange={(e) => setIntPersonName(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold text-[var(--ink)] outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-1">
                      <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                        {hi ? 'मूलधन (₹)' : 'Principal (₹)'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={intPrincipal || ''}
                        onChange={(e) => setIntPrincipal(Number(e.target.value) || 0)}
                        className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                        {hi ? 'दर (%)' : 'Rate (%)'}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={intRatePct || ''}
                        onChange={(e) => setIntRatePct(Number(e.target.value) || 0)}
                        className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                        {hi ? 'अवधि' : 'Period'}
                      </label>
                      <select
                        value={intRatePeriod}
                        onChange={(e) => setIntRatePeriod(e.target.value as InterestRatePeriod)}
                        className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2 text-xs font-bold text-[var(--ink)] outline-none"
                      >
                        <option value="month">{hi ? 'मासिक' : 'Monthly'}</option>
                        <option value="year">{hi ? 'वार्षिक' : 'Yearly'}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIntType('simple')}
                      className={`min-h-[36px] rounded-xl font-bold transition ${
                        intType === 'simple'
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {hi ? 'साधारण' : 'Simple'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIntType('compound')}
                      className={`min-h-[36px] rounded-xl font-bold transition ${
                        intType === 'compound'
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {hi ? 'चक्रवृद्धि' : 'Compound'}
                    </button>
                  </div>

                  {intType === 'compound' && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        ['monthly', 'quarterly', 'half-yearly', 'yearly'] as CompoundFrequency[]
                      ).map((freq) => (
                        <button
                          key={freq}
                          type="button"
                          onClick={() => setIntCompoundFreq(freq)}
                          className={`min-h-[34px] px-2 rounded-xl text-[11px] font-semibold transition ${
                            intCompoundFreq === freq
                              ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                              : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {getCompoundFrequencyLabel(freq, hi)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {confirmError && (
                  <p className="text-xs font-semibold text-[var(--credit-red)]">{confirmError}</p>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStage('listen')}
                    className="min-h-[48px] rounded-2xl bg-[var(--app-bg)] text-[var(--ink)] font-bold text-sm active:scale-95 transition"
                  >
                    {hi ? 'बदलें / फिर बोलें' : 'Edit / Re-Record'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      if (!intPersonName.trim()) {
                        setConfirmError(hi ? 'कृपया व्यक्ति का नाम लिखें' : 'Please enter a person name');
                        return;
                      }
                      if (!intPrincipal || intPrincipal <= 0) {
                        setConfirmError(hi ? 'कृपया सही मूलधन राशि लिखें' : 'Please enter a valid principal amount');
                        return;
                      }
                      haptic.success();
                      createInterestLoan({
                        businessId: business.id,
                        personName: intPersonName.trim(),
                        direction: intDirection,
                        principal: intPrincipal,
                        ratePct: intRatePct,
                        ratePeriod: intRatePeriod,
                        interestType: intType,
                        compoundFrequency: intType === 'compound' ? intCompoundFreq : undefined,
                        note: rawPhrase ? `Voice: ${rawPhrase}` : undefined,
                      });
                      setSavedSnapshot({
                        partyName: intPersonName.trim(),
                        previousBalance: 0,
                        newBalance: intDirection === 'given' ? intPrincipal : -intPrincipal,
                        amount: intPrincipal,
                        direction: intDirection === 'given' ? 'given' : 'received',
                      });
                      setStage('saved');
                      onInterestLoanSaved?.();
                      setTimeout(() => {
                        onClose();
                      }, 1100);
                    }}
                    className="min-h-[48px] rounded-2xl bg-emerald-500 text-black font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20 active:scale-95 transition"
                  >
                    <Check className="w-4 h-4" />
                    <span>{hi ? 'पक्का कर सेव करें' : 'Confirm & Save'}</span>
                  </button>
                </div>
              </div>
            )}

            {stage === 'agri' && agriDraft && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      {agriDraft.kind === 'expense'
                        ? hi
                          ? 'फसल खर्च'
                          : 'Crop Expense'
                        : agriDraft.kind === 'labour'
                          ? hi
                            ? 'मजदूरी'
                            : 'Worker & Crop Labour'
                          : agriDraft.kind === 'worker_advance'
                            ? hi
                              ? 'मजदूर अग्रिम'
                              : 'Worker Advance Note'
                            : hi
                              ? 'फसल बिक्री'
                              : 'Harvest Sale'}
                    </p>
                    <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                      {hi ? 'खेती एंट्री पक्की करें' : 'Confirm Farm Entry'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label={hi ? 'बंद करें' : 'Close farm entry confirm'}
                    className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] active:scale-95 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="rounded-[24px] bg-[var(--app-bg)] p-4 space-y-3 text-xs">
                  {agriDraft.kind === 'expense' && (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'फसल' : 'Crop'}
                          </label>
                          <input
                            type="text"
                            value={agriDraft.cropName}
                            onChange={(e) =>
                              setAgriDraft({ ...agriDraft, cropName: e.target.value })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'श्रेणी' : 'Category'}
                          </label>
                          <select
                            value={agriDraft.category}
                            onChange={(e) =>
                              setAgriDraft({
                                ...agriDraft,
                                category: e.target.value as AgriVoiceCategory,
                              })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2 text-xs font-bold text-[var(--ink)] outline-none"
                          >
                            <option value="fertilizer">{hi ? 'खाद / यूरिया' : 'Fertilizer / Urea'}</option>
                            <option value="pesticide">{hi ? 'दवाई / छिड़काव' : 'Pesticide / Spray'}</option>
                            <option value="seeds">{hi ? 'बीज' : 'Seeds'}</option>
                            <option value="tractor">{hi ? 'ट्रैक्टर / डीजल' : 'Tractor / Diesel'}</option>
                            <option value="other">{hi ? 'औज़ार व मरम्मत' : 'Tools & Repairs'}</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'राशि (₹)' : 'Amount (₹)'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={agriDraft.amount || ''}
                            onChange={(e) =>
                              setAgriDraft({
                                ...agriDraft,
                                amount: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'मात्रा / नोट' : 'Quantity / Note'}
                          </label>
                          <input
                            type="text"
                            value={agriDraft.quantityNote || ''}
                            onChange={(e) =>
                              setAgriDraft({ ...agriDraft, quantityNote: e.target.value })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-xs font-semibold text-[var(--ink)] outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'cash', label: hi ? 'नकद' : 'Paid Cash' },
                            { id: 'upi_bank', label: hi ? 'बैंक / यूपीआई' : 'Bank / UPI' },
                            { id: 'dealer_credit', label: hi ? 'उधार' : 'Credit' },
                          ] as Array<{ id: AgriExpensePaymentMode; label: string }>
                        ).map((pm) => (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() =>
                              setAgriDraft({ ...agriDraft, paymentMode: pm.id })
                            }
                            className={`min-h-[40px] rounded-xl font-bold transition ${
                              agriDraft.paymentMode === pm.id
                                ? pm.id === 'dealer_credit'
                                  ? 'bg-[var(--credit-red)] text-white'
                                  : 'bg-[var(--brand)] text-[var(--brand-fg)]'
                                : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {pm.label}
                          </button>
                        ))}
                      </div>

                      {agriDraft.paymentMode === 'dealer_credit' && (
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)]">
                            {hi
                              ? 'डीलर का नाम (देने हैं खाते में जुड़ेगा)'
                              : 'Dealer Name (Syncs to Dealers · Payable)'}
                          </label>
                          <input
                            type="text"
                            value={agriDraft.dealerName || ''}
                            onChange={(e) =>
                              setAgriDraft({ ...agriDraft, dealerName: e.target.value })
                            }
                            placeholder={hi ? 'जैसे: शर्मा कृषि केंद्र' : 'e.g. Sharma Agri Store'}
                            className={`w-full min-h-[42px] rounded-xl bg-[var(--surface)] border px-3 text-sm font-bold text-[var(--ink)] outline-none ${
                              !(agriDraft.dealerName || '').trim()
                                ? 'border-[var(--credit-red)]'
                                : 'border-[var(--glass-border)]'
                            }`}
                          />
                          {accounts.some((a) => a.kind === 'supplier') && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                              {accounts
                                .filter((a) => a.kind === 'supplier')
                                .slice(0, 8)
                                .map((acc) => (
                                  <button
                                    key={acc.id}
                                    type="button"
                                    onClick={() =>
                                      setAgriDraft({ ...agriDraft, dealerName: acc.name })
                                    }
                                    className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                                      (agriDraft.dealerName || '').trim().toLowerCase() ===
                                      acc.name.toLowerCase()
                                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                                        : 'bg-[var(--surface)] border border-[var(--glass-border)] text-[var(--ink)]'
                                    }`}
                                  >
                                    {acc.name}
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {agriDraft.kind === 'labour' && (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi
                              ? 'मजदूर (खाली = दैनिक टोली)'
                              : 'Worker (Optional · Blank = Daily Crew)'}
                          </label>
                          <input
                            type="text"
                            value={agriDraft.workerName}
                            onChange={(e) =>
                              setAgriDraft({ ...agriDraft, workerName: e.target.value })
                            }
                            placeholder={hi ? 'दैनिक नकद मजदूरी' : 'Daily Cash / Misc Labour'}
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'फसल' : 'Crop'}
                          </label>
                          <input
                            type="text"
                            value={agriDraft.cropName}
                            onChange={(e) =>
                              setAgriDraft({ ...agriDraft, cropName: e.target.value })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold text-[var(--ink)] outline-none"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'काम के दिन' : 'Days Worked'}{' '}
                            {agriDraft.workerCount && agriDraft.workerCount > 1
                              ? `(${agriDraft.workerCount} ${hi ? 'मजदूर' : 'Workers'})`
                              : ''}
                          </label>
                          <input
                            type="number"
                            min="0.5"
                            step="0.5"
                            value={agriDraft.daysWorked || ''}
                            onChange={(e) =>
                              setAgriDraft({
                                ...agriDraft,
                                daysWorked: Number(e.target.value) || 1,
                              })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'कुल मजदूरी (₹)' : 'Total Wage (₹)'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={agriDraft.amount || ''}
                            onChange={(e) =>
                              setAgriDraft({
                                ...agriDraft,
                                amount: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                          />
                        </div>
                      </div>
                      {agriDraft.workerName.trim() && (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setAgriDraft({ ...agriDraft, paymentStatus: 'paid' })
                            }
                            className={`min-h-[38px] rounded-xl font-bold transition ${
                              (agriDraft.paymentStatus || 'unpaid') === 'paid'
                                ? 'bg-[var(--debit-green)] text-white'
                                : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {hi ? 'अभी दिया' : 'Paid Now'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setAgriDraft({ ...agriDraft, paymentStatus: 'unpaid' })
                            }
                            className={`min-h-[38px] rounded-xl font-bold transition ${
                              (agriDraft.paymentStatus || 'unpaid') === 'unpaid'
                                ? 'bg-[var(--credit-red)] text-white'
                                : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {hi ? 'बाकी' : 'Unpaid'}
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {agriDraft.kind === 'worker_advance' && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                          {hi ? 'मजदूर का नाम' : 'Worker Name'}
                        </label>
                        <input
                          type="text"
                          value={agriDraft.workerName}
                          onChange={(e) =>
                            setAgriDraft({ ...agriDraft, workerName: e.target.value })
                          }
                          className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold text-[var(--ink)] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                          {hi ? 'अग्रिम राशि (₹)' : 'Advance Amount (₹)'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={agriDraft.amount || ''}
                          onChange={(e) =>
                            setAgriDraft({
                              ...agriDraft,
                              amount: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {agriDraft.kind === 'sale' && (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'फसल' : 'Crop'}
                          </label>
                          <input
                            type="text"
                            value={agriDraft.cropName}
                            onChange={(e) =>
                              setAgriDraft({ ...agriDraft, cropName: e.target.value })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'इकाई' : 'Unit'}
                          </label>
                          <select
                            value={agriDraft.unit}
                            onChange={(e) =>
                              setAgriDraft({
                                ...agriDraft,
                                unit: e.target.value as AgriSaleUnit,
                              })
                            }
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2 text-xs font-bold text-[var(--ink)] outline-none"
                          >
                            <option value="Quintal">{getLocalizedSaleUnit('Quintal', hi)}</option>
                            <option value="Kg">{getLocalizedSaleUnit('Kg', hi)}</option>
                            <option value="Bags">{getLocalizedSaleUnit('Bags', hi)}</option>
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'मात्रा' : 'Qty'}
                          </label>
                          <input
                            type="number"
                            min="0.1"
                            step="0.5"
                            value={agriDraft.qty || ''}
                            onChange={(e) => {
                              const qty = Number(e.target.value) || 0;
                              setAgriDraft({
                                ...agriDraft,
                                qty,
                                netAmount: Math.round(qty * agriDraft.ratePerUnit * 100) / 100,
                              });
                            }}
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'भाव (₹)' : 'Rate (₹)'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={agriDraft.ratePerUnit || ''}
                            onChange={(e) => {
                              const ratePerUnit = Number(e.target.value) || 0;
                              setAgriDraft({
                                ...agriDraft,
                                ratePerUnit,
                                netAmount: Math.round(agriDraft.qty * ratePerUnit * 100) / 100,
                              });
                            }}
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'कुल (₹)' : 'Total (₹)'}
                          </label>
                          <div className="min-h-[42px] rounded-xl bg-[var(--debit-tint)] px-2.5 flex items-center text-sm font-extrabold font-tabular text-[var(--debit-green)]">
                            {formatINR(agriDraft.netAmount)}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'cash', label: hi ? 'नकद' : 'Cash' },
                            { id: 'upi_bank', label: hi ? 'बैंक / यूपीआई' : 'Bank / UPI' },
                            { id: 'vyapari_credit', label: hi ? 'उधार' : 'Credit' },
                          ] as Array<{ id: AgriSalePaymentMode; label: string }>
                        ).map((pm) => (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() =>
                              setAgriDraft({ ...agriDraft, paymentMode: pm.id })
                            }
                            className={`min-h-[40px] rounded-xl font-bold transition ${
                              agriDraft.paymentMode === pm.id
                                ? pm.id === 'vyapari_credit'
                                  ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                                  : 'bg-[var(--debit-green)] text-white'
                                : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {pm.label}
                          </button>
                        ))}
                      </div>

                      {agriDraft.paymentMode === 'vyapari_credit' && (
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)]">
                            {hi
                              ? 'खरीदार / व्यापारी नाम (लेने हैं खाते में जुड़ेगा)'
                              : 'Buyer / Trader Name (Syncs to Buyers · Receivable)'}
                          </label>
                          <input
                            type="text"
                            value={agriDraft.buyerName || ''}
                            onChange={(e) =>
                              setAgriDraft({ ...agriDraft, buyerName: e.target.value })
                            }
                            placeholder={hi ? 'जैसे: पटेल गल्ला मंडी' : 'e.g. Patel Grain Traders'}
                            className={`w-full min-h-[42px] rounded-xl bg-[var(--surface)] border px-3 text-sm font-bold text-[var(--ink)] outline-none ${
                              !(agriDraft.buyerName || '').trim()
                                ? 'border-[var(--credit-red)]'
                                : 'border-[var(--glass-border)]'
                            }`}
                          />
                          {accounts.some((a) => a.kind === 'customer') && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                              {accounts
                                .filter((a) => a.kind === 'customer')
                                .slice(0, 8)
                                .map((acc) => (
                                  <button
                                    key={acc.id}
                                    type="button"
                                    onClick={() =>
                                      setAgriDraft({ ...agriDraft, buyerName: acc.name })
                                    }
                                    className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                                      (agriDraft.buyerName || '').trim().toLowerCase() ===
                                      acc.name.toLowerCase()
                                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                                        : 'bg-[var(--surface)] border border-[var(--glass-border)] text-[var(--ink)]'
                                    }`}
                                  >
                                    {acc.name}
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {confirmError && (
                  <p className="text-xs font-semibold text-[var(--credit-red)]">{confirmError}</p>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setStage('listen')}
                    className="min-h-[48px] rounded-2xl bg-[var(--app-bg)] text-[var(--ink)] font-bold text-sm active:scale-95 transition"
                  >
                    {hi ? 'बदलें / फिर बोलें' : 'Edit / Re-Record'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setConfirmError('');
                      setSaving(true);
                      try {
                        if (agriDraft.kind === 'expense') {
                          if (!agriDraft.cropName.trim() || agriDraft.amount <= 0) {
                            setConfirmError(hi ? 'फसल का नाम और राशि डालें।' : 'Enter crop name and amount.');
                            setSaving(false);
                            return;
                          }
                          if (
                            agriDraft.paymentMode === 'dealer_credit' &&
                            !(agriDraft.dealerName || '').trim()
                          ) {
                            setConfirmError(hi ? 'उधार के लिए डीलर का नाम डालें।' : 'Enter dealer name for credit.');
                            setSaving(false);
                            return;
                          }
                          const crop =
                            agriDraft.cropName.trim().toLowerCase() === 'general farm & maintenance'
                              ? ensureGeneralFarmCrop(business.id)
                              : findOrCreateAgriCropByName(business.id, agriDraft.cropName.trim());

                          let linkedDealerTxId: string | undefined;
                          let linkedAccountId: string | undefined;
                          if (agriDraft.paymentMode === 'dealer_credit' && agriDraft.dealerName) {
                            const syncRes = await onSaveEntry({
                              customerName: agriDraft.dealerName.trim(),
                              direction: 'received',
                              amount: agriDraft.amount,
                              note: `${getLocalizedCropName(crop.name, hi)}: ${
                                getLocalizedCategoryMeta(hi)[agriDraft.category].shortLabel
                              }${agriDraft.quantityNote ? ` (${agriDraft.quantityNote})` : ''}`,
                              voiceRaw: rawPhrase,
                              kind: 'supplier',
                            });
                            if (syncRes && typeof syncRes === 'object') {
                              linkedDealerTxId = syncRes.txId;
                              linkedAccountId = syncRes.accountId;
                            }
                          }
                          addCropExpenseWithWorkerSync({
                            businessId: business.id,
                            cropId: crop.id,
                            category: agriDraft.category,
                            amount: agriDraft.amount,
                            quantityNote: agriDraft.quantityNote,
                            paymentMode: agriDraft.paymentMode,
                            dealerName: agriDraft.dealerName,
                            linkedDealerTxId,
                            linkedAccountId,
                          });
                          setSavedSnapshot({
                            partyName: getLocalizedCropName(crop.name, hi),
                            previousBalance: 0,
                            newBalance: -agriDraft.amount,
                            amount: agriDraft.amount,
                            direction: 'given',
                          });
                          onAgriEntrySaved?.('home');
                        } else if (agriDraft.kind === 'labour') {
                          if (!agriDraft.cropName.trim() || agriDraft.amount <= 0) {
                            setConfirmError(hi ? 'फसल और मजदूरी राशि डालें।' : 'Enter crop and wage amount.');
                            setSaving(false);
                            return;
                          }
                          const crop = findOrCreateAgriCropByName(
                            business.id,
                            agriDraft.cropName.trim()
                          );
                          const hasWorker = Boolean(agriDraft.workerName.trim());
                          addCropExpenseWithWorkerSync({
                            businessId: business.id,
                            cropId: crop.id,
                            category: 'labour',
                            amount: agriDraft.amount,
                            workerName: hasWorker ? agriDraft.workerName.trim() : undefined,
                            workerCount: agriDraft.workerCount,
                            daysWorked: agriDraft.daysWorked || 1,
                            paymentStatus: hasWorker ? agriDraft.paymentStatus || 'unpaid' : 'paid',
                            paymentMode: 'cash',
                            note: agriDraft.workerCount && agriDraft.workerCount > 1
                              ? `${getLocalizedCropName(crop.name, hi)} (${agriDraft.workerCount} ${hi ? 'मजदूर' : 'workers'})`
                              : `${getLocalizedCropName(crop.name, hi)} (${agriDraft.daysWorked || 1}${hi ? ' दिन' : 'd'})`,
                          });
                          setSavedSnapshot({
                            partyName: hasWorker
                              ? `${agriDraft.workerName.trim()} (${getLocalizedCropName(crop.name, hi)})`
                              : `${hi ? 'दैनिक टोली' : 'Daily Crew'} (${getLocalizedCropName(crop.name, hi)})`,
                            previousBalance: 0,
                            newBalance: agriDraft.amount,
                            amount: agriDraft.amount,
                            direction: 'given',
                          });
                          onAgriEntrySaved?.('labour');
                        } else if (agriDraft.kind === 'worker_advance') {
                          if (!agriDraft.workerName.trim() || agriDraft.amount <= 0) {
                            setConfirmError(
                              hi ? 'मजदूर का नाम और अग्रिम राशि डालें।' : 'Enter worker name and advance amount.'
                            );
                            setSaving(false);
                            return;
                          }
                          recordWorkerAdvance({
                            businessId: business.id,
                            workerName: agriDraft.workerName.trim(),
                            amount: agriDraft.amount,
                            note: agriDraft.note || (hi ? 'नकद अग्रिम' : 'Cash advance'),
                          });
                          setSavedSnapshot({
                            partyName: `${agriDraft.workerName.trim()} · ${hi ? 'अग्रिम' : 'Advance'}`,
                            previousBalance: 0,
                            newBalance: agriDraft.amount,
                            amount: agriDraft.amount,
                            direction: 'given',
                          });
                          onAgriEntrySaved?.('labour');
                        } else if (agriDraft.kind === 'sale') {
                          if (
                            !agriDraft.cropName.trim() ||
                            agriDraft.qty <= 0 ||
                            agriDraft.ratePerUnit <= 0
                          ) {
                            setConfirmError(hi ? 'फसल, मात्रा और भाव डालें।' : 'Enter crop, quantity, and rate.');
                            setSaving(false);
                            return;
                          }
                          if (
                            agriDraft.paymentMode === 'vyapari_credit' &&
                            !(agriDraft.buyerName || '').trim()
                          ) {
                            setConfirmError(hi ? 'उधार बिक्री के लिए खरीदार का नाम डालें।' : 'Enter buyer name for credit.');
                            setSaving(false);
                            return;
                          }
                          const crop = findOrCreateAgriCropByName(
                            business.id,
                            agriDraft.cropName.trim()
                          );
                          let linkedDealerTxId: string | undefined;
                          let linkedAccountId: string | undefined;
                          if (agriDraft.paymentMode === 'vyapari_credit' && agriDraft.buyerName) {
                            const syncRes = await onSaveEntry({
                              customerName: agriDraft.buyerName.trim(),
                              direction: 'given',
                              amount: agriDraft.netAmount,
                              note: `${hi ? 'बिक्री' : 'Sold'} ${agriDraft.qty} ${getLocalizedSaleUnit(agriDraft.unit, hi)} ${getLocalizedCropName(crop.name, hi)}`,
                              voiceRaw: rawPhrase,
                              kind: 'customer',
                            });
                            if (syncRes && typeof syncRes === 'object') {
                              linkedDealerTxId = syncRes.txId;
                              linkedAccountId = syncRes.accountId;
                            }
                          }
                          addCropSale({
                            businessId: business.id,
                            cropId: crop.id,
                            qty: agriDraft.qty,
                            unit: agriDraft.unit,
                            ratePerUnit: agriDraft.ratePerUnit,
                            paymentMode: agriDraft.paymentMode,
                            buyerName: agriDraft.buyerName,
                            linkedDealerTxId,
                            linkedAccountId,
                          });
                          setSavedSnapshot({
                            partyName: `${getLocalizedCropName(crop.name, hi)} · ${hi ? 'बिक्री' : 'Sale'}`,
                            previousBalance: 0,
                            newBalance: agriDraft.netAmount,
                            amount: agriDraft.netAmount,
                            direction: 'received',
                          });
                          onAgriEntrySaved?.('home');
                        }

                        haptic.success();
                        setSaving(false);
                        setStage('saved');
                        setTimeout(() => {
                          onClose();
                        }, 1100);
                      } catch (err) {
                        setSaving(false);
                        setConfirmError(
                          err instanceof Error
                            ? err.message
                            : hi
                              ? 'खेती एंट्री सेव नहीं हो सकी।'
                              : 'Failed to save farm entry.'
                        );
                      }
                    }}
                    className="min-h-[48px] rounded-2xl bg-emerald-500 text-black font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20 active:scale-95 transition"
                  >
                    <Check className="w-4 h-4" />
                    <span>{saving ? (hi ? 'सेव हो रहा...' : 'Saving...') : (hi ? 'पक्का कर सेव करें' : 'Confirm & Save')}</span>
                  </button>
                </div>
              </div>
            )}

            {stage === 'saved' && (
              <SmartEntrySavedStage
                partyName={
                  savedSnapshot?.partyName ||
                  (batchItems.length > 1
                    ? `${batchItems.filter((i) => i.selected).length} ${hi ? 'पार्टियाँ' : 'Parties'}`
                    : name)
                }
                previousBalance={savedSnapshot?.previousBalance ?? 0}
                newBalance={
                  savedSnapshot?.newBalance ??
                  (direction === 'given' ? amount : -amount)
                }
                amount={savedSnapshot?.amount ?? amount}
                direction={savedSnapshot?.direction ?? direction}
                language={language}
              />
            )}
          </motion.div>
        </div>
        </>
      )}
    </AnimatePresence>
  );
};
