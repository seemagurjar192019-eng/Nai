'use client';

import React, { useState, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileSignature,
  FileText,
  Layers,
  Pause,
  Percent,
  Phone,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  addLoanPrincipal,
  buildPartyPassbookEntries,
  calculateLoanMetrics,
  capitalizeInterestBahiBadli,
  computeFilteredInterestHero,
  computeInterestPortfolioSummary,
  createInterestLoan,
  deleteInterestLoan,
  filterLoansByFinancialYear,
  formatCleanRateLabel,
  generateInterestWhatsAppText,
  generatePersonCombinedWhatsAppText,
  getCompoundFrequencyLabel,
  getMonthlyEquivalentRate,
  getTodayIso,
  groupLoansByPerson,
  INTEREST_LOANS_EVENT,
  loadInterestLoans,
  recordCascadingPersonPayment,
  recordLoanPayment,
  reviseLoanRate,
  settleLoanWithWaiver,
  togglePauseInterest,
  type CompoundFrequency,
  type GirviCollateral,
  type InterestLoan,
  type InterestRatePeriod,
  type InterestType,
  type InterestWaiverCategory,
  type LoanDirection,
  type PassbookEventType,
  type PaymentAllocation,
} from '@/lib/interest-store';
import { getFinancialYearRange, type FinancialYearId } from '@/lib/fy-session';
import {
  buildInterestStatementPdfBase64,
  buildLegalDemandNoticePdfBase64,
  buildPromissoryNotePdfBase64,
} from '@/lib/pdf-statement';
import {
  formatEscPosLoanReceipt,
  printEscPosViaBluetooth,
} from '@/lib/thermal-printer';
import { saveMediaDataUrlToIdb } from '@/lib/idb-vault';
import {
  blockNonNumericKeys,
  buildSmsUrl,
  formatExactINR,
  formatINR,
  getAppCopy,
  MAX_SAFE_MONEY_AMOUNT,
  sanitizeAmountInput,
} from '@/lib/i18n';
import { saveAndShareDocument, shareTextNatively } from '@/lib/native-permissions';
import { useBackStack } from '@/hooks/useBackStack';
import { haptics } from '@/utils/haptics';
import {
  IOS26_SPRING,
  SegmentedGlassStrip,
  dispatchIslandToast,
  useModalDepthRegistration,
} from '@/src/components/LiquidGlassSystem';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import { OdometerNumber } from '../motion/OdometerNumber';
import { SmoothListContainer, SmoothListItem } from '../motion/SmoothListContainer';
import { SwipeActionRow } from '../motion/SwipeActionRow';
import type { LanguageCode, LedgerAccount } from '@/types';

const emptySubscribe = () => () => {};

export interface InterestViewProps {
  accounts: LedgerAccount[];
  language?: LanguageCode;
  activeFyId?: FinancialYearId;
  fyLabel?: string;
  onCycleFy?: () => void;
  onOpenFySelector?: () => void;
  businessName?: string;
  upiId?: string;
  onOpenVoice?: () => void;
}

type FilterTab = 'all' | 'given' | 'taken' | 'overdue' | 'settled';
type PassbookSubTab = 'passbook' | 'loans';

export const InterestView: React.FC<InterestViewProps> = ({
  accounts,
  language = 'en',
  activeFyId = 'all',
  fyLabel,
  onCycleFy,
  onOpenFySelector,
  businessName = 'Ucred',
  upiId,
}) => {
  const copy = getAppCopy(language);
  const hi = copy.isHindi;

  const [loans, setLoans] = useState<InterestLoan[]>(() => loadInterestLoans());
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [selectedPersonKey, setSelectedPersonKey] = useState<string | null>(null);
  const [passbookSubTab, setPassbookSubTab] = useState<PassbookSubTab>('passbook');
  const [passbookAsOfDate, setPassbookAsOfDate] = useState<string>(() => getTodayIso());
  const [expandedSlicesLoanId, setExpandedSlicesLoanId] = useState<string | null>(null);
  const [expandedToolsLoanId, setExpandedToolsLoanId] = useState<string | null>(null);

  // Modals & Sheets
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPaymentSheet, setShowPaymentSheet] = useState(false);
  const [showWaterfallSheet, setShowWaterfallSheet] = useState(false);
  const [showAddPrincipalModal, setShowAddPrincipalModal] = useState(false);
  const [showReviseRateModal, setShowReviseRateModal] = useState(false);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [deleteTargetLoan, setDeleteTargetLoan] = useState<InterestLoan | null>(null);

  useBackStack(Boolean(selectedPersonKey), () => setSelectedPersonKey(null));
  useBackStack(showAddModal, () => setShowAddModal(false));
  useBackStack(showPaymentSheet, () => setShowPaymentSheet(false));
  useBackStack(showWaterfallSheet, () => setShowWaterfallSheet(false));
  useBackStack(showAddPrincipalModal, () => setShowAddPrincipalModal(false));
  useBackStack(showReviseRateModal, () => setShowReviseRateModal(false));
  useBackStack(showPauseModal, () => setShowPauseModal(false));
  useBackStack(showSettleModal, () => setShowSettleModal(false));
  useBackStack(Boolean(deleteTargetLoan), () => setDeleteTargetLoan(null));

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  useModalDepthRegistration(showPauseModal || Boolean(deleteTargetLoan));

  // Target loan ID for loan-level modals
  const [actionLoanId, setActionLoanId] = useState<string>('');

  // Form states for Simplified New Loan
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newDirection, setNewDirection] = useState<LoanDirection>('given');
  const [newPrincipal, setNewPrincipal] = useState('');
  const [newRatePct, setNewRatePct] = useState('2');
  const [newRatePeriod, setNewRatePeriod] = useState<InterestRatePeriod>('month');
  const [newInterestType, setNewInterestType] = useState<InterestType>('simple');
  const [newCompoundFrequency, setNewCompoundFrequency] =
    useState<CompoundFrequency>('half-yearly');
  const [hasCollateral, setHasCollateral] = useState(false);
  const [collateralItemType, setCollateralItemType] = useState('gold');
  const [collateralDescription, setCollateralDescription] = useState('');
  const [collateralWeightGrams, setCollateralWeightGrams] = useState('');
  const [collateralEstimatedValue, setCollateralEstimatedValue] = useState('');
  const [collateralPhotoUri, setCollateralPhotoUri] = useState('');
  const [newStartDate, setNewStartDate] = useState(() => getTodayIso());
  const [newDueDate, setNewDueDate] = useState('');
  const [newNote, setNewNote] = useState('');

  // Form states for Payment
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentAllocation, setPaymentAllocation] = useState<PaymentAllocation>('interest-first');
  const [paymentDate, setPaymentDate] = useState(() => getTodayIso());
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentWaiveDust, setPaymentWaiveDust] = useState(false);

  // Form states for Waterfall Payment
  const [waterfallAmount, setWaterfallAmount] = useState('');
  const [waterfallDate, setWaterfallDate] = useState(() => getTodayIso());
  const [waterfallNote, setWaterfallNote] = useState('');

  // Form states for Add Principal
  const [additionAmount, setAdditionAmount] = useState('');
  const [additionDate, setAdditionDate] = useState(() => getTodayIso());
  const [additionNote, setAdditionNote] = useState('');

  // Form states for Revise Rate
  const [revRatePct, setRevRatePct] = useState('2');
  const [revRatePeriod, setRevRatePeriod] = useState<InterestRatePeriod>('month');
  const [revInterestType, setRevInterestType] = useState<InterestType>('simple');
  const [revCompoundFrequency, setRevCompoundFrequency] =
    useState<CompoundFrequency>('half-yearly');
  const [revEffectiveDate, setRevEffectiveDate] = useState(() => getTodayIso());
  const [revNote, setRevNote] = useState('');

  // Form states for Pause / Resume
  const [pauseDate, setPauseDate] = useState(() => getTodayIso());

  // Form states for Settle & Waive Off
  const [settlePaidAmount, setSettlePaidAmount] = useState('');
  const [settleDate, setSettleDate] = useState(() => getTodayIso());
  const [settleNote, setSettleNote] = useState('');
  const [settleWaiverCategory, setSettleWaiverCategory] =
    useState<InterestWaiverCategory>('discount');

  // Midnight rollover watcher
  const [, setLiveTick] = useState(0);

  const refreshLoans = useCallback(() => {
    setLoans(loadInterestLoans());
  }, []);

  useEffect(() => {
    let lastDate = getTodayIso();
    const interval = setInterval(() => {
      setLiveTick((t) => (t + 1) % 60);
      const curr = getTodayIso();
      if (curr !== lastDate) {
        lastDate = curr;
        setPassbookAsOfDate((prev) => (prev === lastDate ? curr : prev));
        refreshLoans();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [refreshLoans]);

  useEffect(() => {
    const handleSync = () => refreshLoans();
    window.addEventListener(INTEREST_LOANS_EVENT, handleSync);
    return () => window.removeEventListener(INTEREST_LOANS_EVENT, handleSync);
  }, [refreshLoans]);

  const showToast = (msg: string, kind: 'info' | 'added' | 'error' = 'info') => {
    dispatchIslandToast({ kind, title: msg });
  };

  const todayIso = getTodayIso();

  const fyLoans = useMemo(() => {
    if (!activeFyId || activeFyId === 'all') return loans;
    const range = getFinancialYearRange(activeFyId);
    return range ? filterLoansByFinancialYear(loans, range.startIso, range.endIso) : loans;
  }, [loans, activeFyId]);

  const portfolio = useMemo(() => computeInterestPortfolioSummary(fyLoans), [fyLoans]);

  const heroSummary = useMemo(
    () => computeFilteredInterestHero(fyLoans, activeFilter, hi),
    [fyLoans, activeFilter, hi]
  );

  const personGroups = useMemo(() => groupLoansByPerson(fyLoans), [fyLoans]);

  const filteredGroups = useMemo(() => {
    return personGroups.filter((group) => {
      if (activeFilter === 'given') return group.givenDue > 0;
      if (activeFilter === 'taken') return group.takenDue > 0;
      if (activeFilter === 'overdue') return group.overdueCount > 0;
      if (activeFilter === 'settled') return group.isAllSettled;
      return true;
    });
  }, [personGroups, activeFilter]);

  const selectedGroupBase = useMemo(() => {
    if (!selectedPersonKey) return null;
    return personGroups.find((g) => g.personKey === selectedPersonKey) || null;
  }, [personGroups, selectedPersonKey]);

  // Simulated group evaluated dynamically at passbookAsOfDate for the Party Passbook
  const selectedGroup = useMemo(() => {
    if (!selectedGroupBase) return null;
    const targetDate = passbookAsOfDate || getTodayIso();
    const rawLoans = selectedGroupBase.loans.map((item) => item.loan);
    return groupLoansByPerson(rawLoans, targetDate)[0] || selectedGroupBase;
  }, [selectedGroupBase, passbookAsOfDate]);

  const passbookEntries = useMemo(() => {
    if (!selectedGroup) return [];
    const rawLoans = selectedGroup.loans.map((item) => item.loan);
    return buildPartyPassbookEntries(rawLoans, passbookAsOfDate || getTodayIso());
  }, [selectedGroup, passbookAsOfDate]);

  const actionLoan = useMemo(() => {
    return loans.find((l) => l.id === actionLoanId) || null;
  }, [loans, actionLoanId]);

  const actionLoanMetrics = useMemo(() => {
    return actionLoan ? calculateLoanMetrics(actionLoan, paymentDate || getTodayIso()) : null;
  }, [actionLoan, paymentDate]);

  // Live preview of payment allocation split
  const paymentPreview = useMemo(() => {
    if (!actionLoan || !actionLoanMetrics) return null;
    const amt = Math.max(0, parseFloat(paymentAmount) || 0);
    let interestCut = 0;
    let principalCut = 0;

    if (paymentAllocation === 'interest-first') {
      interestCut = Math.min(amt, actionLoanMetrics.netInterestDue);
      principalCut = Math.min(amt - interestCut, actionLoanMetrics.currentPrincipal);
    } else if (paymentAllocation === 'principal-only') {
      principalCut = Math.min(amt, actionLoanMetrics.currentPrincipal);
    } else if (paymentAllocation === 'interest-only') {
      interestCut = Math.min(amt, actionLoanMetrics.netInterestDue);
    }

    const remDue = Math.max(
      0,
      Math.round((actionLoanMetrics.totalDue - interestCut - principalCut) * 100) / 100
    );
    return {
      interestCut: Math.round(interestCut * 100) / 100,
      principalCut: Math.round(principalCut * 100) / 100,
      remDue,
    };
  }, [actionLoan, actionLoanMetrics, paymentAmount, paymentAllocation]);

  const openPersonPassbook = (personKey: string) => {
    haptics.tap();
    setSelectedPersonKey(personKey);
    setPassbookSubTab('passbook');
    setPassbookAsOfDate(getTodayIso());
    setExpandedSlicesLoanId(null);
    setExpandedToolsLoanId(null);
  };

  const openAddLoanModal = (prefillName = '', prefillPhone = '') => {
    setNewName(prefillName);
    setNewPhone(prefillPhone);
    setNewDirection('given');
    setNewPrincipal('');
    setNewRatePct('2');
    setNewRatePeriod('month');
    setNewInterestType('simple');
    setNewCompoundFrequency('half-yearly');
    setHasCollateral(false);
    setCollateralItemType('gold');
    setCollateralDescription('');
    setCollateralWeightGrams('');
    setCollateralEstimatedValue('');
    setCollateralPhotoUri('');
    setNewStartDate(getTodayIso());
    setNewDueDate('');
    setNewNote('');
    setShowAddModal(true);
  };

  const openPaymentModal = (preferredLoanId?: string) => {
    const defaultId = preferredLoanId || selectedGroup?.highestRateLoanId || '';
    setActionLoanId(defaultId);
    setPaymentAmount('');
    setPaymentAllocation('interest-first');
    setPaymentDate(getTodayIso());
    setPaymentNote('');
    setPaymentWaiveDust(false);
    setShowPaymentSheet(true);
  };

  const openWaterfallModal = () => {
    if (!selectedGroup) return;
    setWaterfallAmount(String(Math.round(selectedGroup.totalDue)));
    setWaterfallDate(getTodayIso());
    setWaterfallNote('');
    setShowWaterfallSheet(true);
  };

  const openAddPrincipal = (loanId: string) => {
    setActionLoanId(loanId);
    setAdditionAmount('');
    setAdditionDate(getTodayIso());
    setAdditionNote('');
    setShowAddPrincipalModal(true);
  };

  const openReviseRate = (loan: InterestLoan) => {
    const m = calculateLoanMetrics(loan);
    setActionLoanId(loan.id);
    setRevRatePct(String(m.activeRatePct));
    setRevRatePeriod(m.activeRatePeriod);
    setRevInterestType(m.activeInterestType);
    setRevCompoundFrequency(m.activeCompoundFrequency || 'half-yearly');
    setRevEffectiveDate(getTodayIso());
    setRevNote('');
    setShowReviseRateModal(true);
  };

  const openPauseModal = (loanId: string) => {
    setActionLoanId(loanId);
    setPauseDate(getTodayIso());
    setShowPauseModal(true);
  };

  const openSettleModal = (loan: InterestLoan) => {
    const m = calculateLoanMetrics(loan);
    setActionLoanId(loan.id);
    setSettlePaidAmount(String(Math.round(m.totalDue)));
    setSettleDate(getTodayIso());
    setSettleNote('');
    setSettleWaiverCategory('discount');
    setShowSettleModal(true);
  };

  const handleCreateLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const principalNum = parseFloat(newPrincipal);
    const rateNum = parseFloat(newRatePct);
    if (!newName.trim()) {
      showToast(hi ? 'कृपया व्यक्ति का नाम लिखें' : 'Please enter a person name', 'error');
      return;
    }
    if (!Number.isFinite(principalNum) || principalNum <= 0 || principalNum > MAX_SAFE_MONEY_AMOUNT) {
      showToast(hi ? 'कृपया सही मूलधन राशि लिखें' : 'Please enter a valid principal amount', 'error');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 1000) {
      showToast(hi ? 'कृपया सही ब्याज दर लिखें' : 'Please enter a valid interest rate', 'error');
      return;
    }

    let collateral: GirviCollateral | undefined = undefined;
    if (
      hasCollateral &&
      (collateralDescription.trim() || parseFloat(collateralEstimatedValue) > 0)
    ) {
      collateral = {
        itemType: collateralItemType || 'gold',
        description: collateralDescription.trim() || (hi ? 'गिरवी वस्तु' : 'Security Item'),
        weightGrams: parseFloat(collateralWeightGrams) || undefined,
        estimatedValue: Math.min(MAX_SAFE_MONEY_AMOUNT, parseFloat(collateralEstimatedValue) || 0) || undefined,
        photoUri: collateralPhotoUri.trim() || undefined,
      };
    }

    const created = createInterestLoan({
      personName: newName.trim(),
      personPhone: newPhone.trim() || undefined,
      direction: newDirection,
      principal: principalNum,
      ratePct: rateNum,
      ratePeriod: newRatePeriod,
      interestType: newInterestType,
      compoundFrequency:
        newInterestType === 'compound' ? newCompoundFrequency : undefined,
      dayCountConvention: 'calendar',
      includeStartDay: false,
      girviCollateral: collateral,
      startDate: newStartDate,
      dueDate: newDueDate || undefined,
      note: newNote.trim() || undefined,
    });

    haptics.success();
    setShowAddModal(false);
    showToast(
      hi ? `${created.personName} का ब्याज खाता जुड़ गया` : `Added loan for ${created.personName}`,
      'added'
    );
    openPersonPassbook(created.personName.trim().toLowerCase());
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const amountNum = parseFloat(paymentAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > MAX_SAFE_MONEY_AMOUNT) {
      showToast(hi ? 'कृपया सही राशि लिखें' : 'Please enter a valid payment amount', 'error');
      return;
    }

    recordLoanPayment(actionLoan.id, {
      amount: amountNum,
      allocation: paymentAllocation,
      paymentDate,
      note: paymentNote.trim() || undefined,
      waiveRemaining: paymentWaiveDust,
    });

    haptics.success();
    setShowPaymentSheet(false);
    showToast(
      paymentWaiveDust
        ? hi
          ? 'भुगतान दर्ज हुआ और खाता चुकता हो गया'
          : 'Payment recorded and loan settled'
        : hi
          ? `${formatExactINR(amountNum)} भुगतान दर्ज हुआ`
          : `Recorded payment of ${formatExactINR(amountNum)}`,
      'added'
    );
  };

  const handleAddPrincipal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const amountNum = parseFloat(additionAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > MAX_SAFE_MONEY_AMOUNT) {
      showToast(hi ? 'कृपया सही राशि लिखें' : 'Please enter a valid top-up amount', 'error');
      return;
    }

    addLoanPrincipal(actionLoan.id, {
      amount: amountNum,
      date: additionDate,
      note: additionNote.trim() || undefined,
    });

    haptics.success();
    setShowAddPrincipalModal(false);
    showToast(
      hi
        ? `${formatExactINR(amountNum)} मूलधन में जोड़ा गया`
        : `Added ${formatExactINR(amountNum)} from ${additionDate}`,
      'added'
    );
  };

  const handleReviseRate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const rateNum = parseFloat(revRatePct);
    if (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 1000) {
      showToast(hi ? 'कृपया सही ब्याज दर लिखें' : 'Please enter a valid interest rate', 'error');
      return;
    }

    reviseLoanRate(actionLoan.id, {
      effectiveDate: revEffectiveDate,
      ratePct: rateNum,
      ratePeriod: revRatePeriod,
      interestType: revInterestType,
      compoundFrequency: revInterestType === 'compound' ? revCompoundFrequency : undefined,
      note: revNote.trim() || undefined,
    });

    haptics.success();
    setShowReviseRateModal(false);
    const pStr = hi ? (revRatePeriod === 'month' ? 'माह' : 'साल') : revRatePeriod;
    showToast(
      hi
        ? `${revEffectiveDate} से नई दर ${rateNum}%/${pStr} लागू`
        : `Rate updated to ${rateNum}%/${pStr} from ${revEffectiveDate}`,
      'added'
    );
  };

  const handleConfirmPauseToggle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    haptics.tap();
    const updated = togglePauseInterest(actionLoan.id, pauseDate);
    setShowPauseModal(false);
    if (updated?.isPaused) {
      showToast(hi ? `${pauseDate} से ब्याज रोका गया` : `Interest paused from ${pauseDate}`);
    } else {
      showToast(hi ? `${pauseDate} से ब्याज फिर शुरू` : `Interest resumed from ${pauseDate}`);
    }
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const paidNum = Math.min(MAX_SAFE_MONEY_AMOUNT, Math.max(0, parseFloat(settlePaidAmount) || 0));
    settleLoanWithWaiver(actionLoan.id, {
      paidAmount: paidNum,
      allocation: 'interest-first',
      paymentDate: settleDate,
      note: settleNote.trim() || (hi ? 'अंतिम समझौता' : 'Final settlement waiver'),
      waiverCategory: settleWaiverCategory,
    });

    haptics.success();
    setShowSettleModal(false);
    showToast(hi ? 'खाता पूरा चुकता हो गया (₹0 बाकी)' : 'Loan settled cleanly (₹0 due)', 'added');
  };

  const handleBahiBadli = (loanId: string) => {
    haptics.tap();
    const updated = capitalizeInterestBahiBadli(
      loanId,
      getTodayIso(),
      hi ? 'ब्याज मूलधन में जोड़ा गया' : 'Interest capitalized into principal'
    );
    if (updated) {
      showToast(
        hi
          ? 'ब्याज मूलधन में जुड़ गया'
          : 'Interest capitalized into principal',
        'added'
      );
      refreshLoans();
    }
  };

  const handleWaterfallPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup) return;
    const amountNum = parseFloat(waterfallAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > MAX_SAFE_MONEY_AMOUNT) {
      showToast(hi ? 'कृपया सही राशि लिखें' : 'Please enter a valid amount', 'error');
      return;
    }
    const bizId = selectedGroup.loans[0]?.loan.businessId || 'default';
    const result = recordCascadingPersonPayment(selectedGroup.personName, bizId, {
      amount: amountNum,
      paymentDate: waterfallDate,
      note: waterfallNote.trim() || undefined,
    });
    haptics.success();
    setShowWaterfallSheet(false);
    showToast(
      hi
        ? `${formatExactINR(amountNum)} राशि ${result.appliedBreakdown.length} खातों में जमा हुई`
        : `Paid ${formatExactINR(amountNum)} across ${result.appliedBreakdown.length} loans`,
      'added'
    );
    refreshLoans();
  };

  const handleExportPromissoryNote = async (loan: InterestLoan) => {
    haptics.tap();
    const base64 = buildPromissoryNotePdfBase64({
      businessName,
      loan,
      generatedDate: getTodayIso(),
    });
    if (!base64) {
      showToast(hi ? 'इकरारनामा तैयार नहीं हो सका' : 'Could not generate promissory note', 'error');
      return;
    }
    const res = await saveAndShareDocument({
      fileName: `ucred-promissory-note-${loan.personName.toLowerCase().replace(/[^a-z0-9]/g, '-')}.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: hi ? 'इकरारनामा' : 'Promissory Note',
      text: hi ? `${loan.personName} के खाते का इकरारनामा` : `Promissory note for ${loan.personName}`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success
        ? hi
          ? 'इकरारनामा सेव हो गया'
          : 'Promissory Note PDF saved'
        : res.error || (hi ? 'सेव करने में त्रुटि' : 'Failed to save PDF'),
    });
  };

  const handleExportLegalNotice = async (loan: InterestLoan) => {
    haptics.tap();
    const metrics = calculateLoanMetrics(loan, passbookAsOfDate || getTodayIso());
    const base64 = buildLegalDemandNoticePdfBase64({
      senderBusinessName: businessName,
      recipientName: loan.personName,
      recipientPhone: loan.personPhone,
      principalOrInvoiceDue: metrics.currentPrincipal,
      interestDue: metrics.netInterestDue,
      totalDue: metrics.totalDue,
      dueSinceDate: loan.startDate,
      referenceSummary: `Interest loan started on ${loan.startDate} with principal ${formatExactINR(metrics.currentPrincipal)}`,
      noticeDays: 15,
      generatedDate: getTodayIso(),
    });
    if (!base64) {
      showToast(hi ? 'नोटिस तैयार नहीं हो सका' : 'Could not generate demand notice', 'error');
      return;
    }
    const res = await saveAndShareDocument({
      fileName: `ucred-demand-notice-${loan.personName.toLowerCase().replace(/[^a-z0-9]/g, '-')}.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: hi ? 'बकाया नोटिस' : 'Demand Notice',
      text: hi ? `${loan.personName} के लिए 15 दिन का नोटिस` : `15-day demand notice for ${loan.personName}`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success
        ? hi
          ? 'नोटिस PDF सेव हो गया'
          : 'Demand Notice saved'
        : res.error || (hi ? 'सेव करने में त्रुटि' : 'Failed to save PDF'),
    });
  };

  const handlePrintThermalReceipt = async (loan: InterestLoan) => {
    haptics.tap();
    try {
      const bytes = formatEscPosLoanReceipt(loan, businessName, passbookAsOfDate || getTodayIso());
      await printEscPosViaBluetooth(bytes);
      dispatchIslandToast({
        kind: 'added',
        title: hi ? 'थर्मल पर्ची प्रिंट हो गई' : 'Thermal receipt printed',
      });
    } catch (err) {
      dispatchIslandToast({
        kind: 'error',
        title: err instanceof Error ? err.message : (hi ? 'प्रिंटर से जुड़ नहीं सका' : 'Could not connect to thermal printer'),
      });
    }
  };

  const handleCollateralPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const idbRef = await saveMediaDataUrlToIdb(dataUrl);
      setCollateralPhotoUri(idbRef);
      showToast(hi ? 'फोटो जुड़ गया' : 'Photo attached');
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteLoan = () => {
    if (!deleteTargetLoan) return;
    haptics.swipe();
    const targetPersonKey = deleteTargetLoan.personName.trim().toLowerCase();
    const remainingForPerson = loans.filter(
      (l) => l.id !== deleteTargetLoan.id && l.personName.trim().toLowerCase() === targetPersonKey
    );
    deleteInterestLoan(deleteTargetLoan.id);
    setDeleteTargetLoan(null);
    if (remainingForPerson.length === 0) {
      setSelectedPersonKey(null);
    }
    showToast(hi ? 'खाता हटा दिया गया' : 'Loan deleted');
  };

  const shareText = (text: string, phone?: string) => {
    haptics.tap();
    const cleanPhone = (phone || '').replace(/\D/g, '');
    const phoneParam = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const url = phoneParam
      ? `https://wa.me/${phoneParam}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    void shareTextNatively({
      title: hi ? 'ब्याज विवरण' : 'Interest Statement',
      text,
      fallbackUrl: url,
    });
  };

  const handleExportInterestPdf = async (
    targetLoans: InterestLoan[],
    titleSlug: string,
    titleOverride?: string
  ) => {
    haptics.tap();
    if (targetLoans.length === 0) {
      showToast(hi ? 'कोई ब्याज खाता नहीं मिला' : 'No interest loans to export', 'error');
      return;
    }
    const evalDate = selectedPersonKey ? passbookAsOfDate || getTodayIso() : getTodayIso();
    const base64 = buildInterestStatementPdfBase64({
      businessName,
      upiId,
      loans: targetLoans,
      fyLabel: fyLabel || (hi ? 'सभी वर्ष' : 'All Time'),
      refDateIso: evalDate,
      titleOverride,
    });
    if (!base64) {
      showToast(hi ? 'PDF तैयार नहीं हो सकी' : 'Could not generate PDF statement', 'error');
      return;
    }
    const cleanSlug = titleSlug.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'interest';
    const res = await saveAndShareDocument({
      fileName: `ucred-${cleanSlug}-interest-statement.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: titleOverride || (hi ? 'ब्याज खाता विवरण' : 'Interest Statement'),
      text: `${hi ? 'ब्याज विवरण' : 'Interest statement'} (${fyLabel || (hi ? 'सभी वर्ष' : 'All Time')})`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success
        ? hi
          ? 'PDF डाउनलोड हो गई'
          : 'PDF statement saved'
        : res.error || (hi ? 'PDF सेव नहीं हो सकी' : 'Could not export PDF statement'),
    });
  };

  const activeLoansForSelectedGroup = useMemo(() => {
    if (!selectedGroup) return [];
    return selectedGroup.loans.filter((item) => !item.metrics.isSettled);
  }, [selectedGroup]);

  const formatPassbookEventLabel = (type: PassbookEventType, direction: LoanDirection): string => {
    switch (type) {
      case 'loan_start':
        return direction === 'given'
          ? hi
            ? 'दिया गया मूलधन'
            : 'Principal Lent'
          : hi
            ? 'लिया गया मूलधन'
            : 'Principal Borrowed';
      case 'topup':
        return hi ? 'अतिरिक्त मूलधन' : 'Principal Top Up';
      case 'capitalized':
        return hi ? 'ब्याज मूलधन में जुड़ा' : 'Interest Capitalized';
      case 'payment':
        return direction === 'given'
          ? hi
            ? 'भुगतान मिला'
            : 'Payment Received'
          : hi
            ? 'भुगतान किया'
            : 'Payment Made';
      case 'rate_change':
        return hi ? 'ब्याज दर बदली' : 'Rate Revised';
      case 'pause':
        return hi ? 'ब्याज रोका गया' : 'Interest Paused';
      case 'resume':
        return hi ? 'ब्याज फिर शुरू' : 'Interest Resumed';
      case 'waiver':
        return hi ? 'छूट / समझौता' : 'Settlement Waiver';
    }
  };

  const fyClick = onOpenFySelector || onCycleFy;

  return (
    <div className="w-full max-w-[480px] mx-auto min-h-0 flex-1 flex flex-col relative px-1 pt-2 pb-32 text-[var(--ink)]">
      {selectedGroup ? (
        /* REDESIGNED BYAJ KHATA PARTY PASSBOOK */
        <motion.div
          key="person-passbook"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={IOS26_SPRING}
          className="space-y-3.5 pb-6"
        >
          {/* Compact Top Navigation */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setSelectedPersonKey(null);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-full ios-liquid-glass-regular text-xs font-semibold text-[var(--ink)] active:scale-[0.965] transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{hi ? 'वापस' : 'Back'}</span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void handleExportInterestPdf(
                    selectedGroup.loans.map((item) => item.loan),
                    selectedGroup.personName,
                    `${selectedGroup.personName} · ${hi ? 'ब्याज पासबुक' : 'Interest Passbook'}`
                  )
                }
                aria-label={hi ? 'PDF विवरण' : 'Download PDF Statement'}
                className="w-10 h-10 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
                title={hi ? 'PDF विवरण' : 'Download PDF Statement'}
              >
                <FileText className="w-4 h-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() =>
                  shareText(
                    generatePersonCombinedWhatsAppText(
                      selectedGroup,
                      passbookAsOfDate || getTodayIso(),
                      hi
                    ),
                    selectedGroup.personPhone
                  )
                }
                aria-label={hi ? 'भेजें' : 'Share Statement'}
                className="w-10 h-10 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
                title={hi ? 'भेजें' : 'Share Statement'}
              >
                <Share2 className="w-4 h-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  openAddLoanModal(selectedGroup.personName, selectedGroup.personPhone || '');
                }}
                className="min-h-[40px] inline-flex items-center gap-1 px-3.5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold tactile-key-primary active:scale-[0.965] transition"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>{hi ? 'नया खाता' : 'Add Loan'}</span>
              </button>
            </div>
          </div>

          {/* Party Identity & Quick Direct Contact */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold tracking-tight text-[var(--ink)] truncate">
                {selectedGroup.personName}
              </h1>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                {selectedGroup.loans.length}{' '}
                {hi ? 'खाते' : selectedGroup.loans.length === 1 ? 'loan' : 'loans'}
                {selectedGroup.personPhone ? ` · ${selectedGroup.personPhone}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {selectedGroup.personPhone && (
                <>
                  <a
                    href={`tel:${selectedGroup.personPhone.replace(/\s+/g, '')}`}
                    aria-label={copy.call}
                    className="w-9 h-9 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                  >
                    <Phone className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </a>
                  <a
                    href={buildSmsUrl(
                      selectedGroup.personPhone,
                      hi
                        ? `Ucred: नमस्ते ${selectedGroup.personName} जी, ${businessName} पर आपका कुल ब्याज हिसाब ${formatExactINR(selectedGroup.totalDue)} है।`
                        : `Ucred: Dear ${selectedGroup.personName}, your current interest balance with ${businessName} is ${formatExactINR(selectedGroup.totalDue)}.`
                    )}
                    aria-label={hi ? 'SMS भेजें' : 'Send SMS'}
                    className="w-9 h-9 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                  >
                    <Smartphone className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </a>
                </>
              )}
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                  selectedGroup.givenDue > 0 && selectedGroup.takenDue > 0
                    ? 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                    : selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0
                      ? 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                      : 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                }`}
              >
                {selectedGroup.givenDue > 0 && selectedGroup.takenDue > 0
                  ? hi
                    ? 'लेना व देना'
                    : 'Lent & Borrowed'
                  : selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0
                    ? hi
                      ? 'लेना नहीं · देना है'
                      : 'You Borrowed'
                    : hi
                      ? 'लेना है'
                      : 'You Lent'}
              </span>
            </div>
          </div>

          {/* As-Of Date Simulator Strip */}
          <div className="rounded-2xl ios-liquid-glass-regular px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-4 h-4 text-[var(--brand)] shrink-0" strokeWidth={1.7} />
              <span className="text-[11px] font-semibold text-[var(--ink-muted)] truncate">
                {hi ? 'तारीख तक हिसाब देखें' : 'Calculate As Of'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="date"
                value={passbookAsOfDate}
                onChange={(e) => setPassbookAsOfDate(e.target.value || getTodayIso())}
                aria-label={hi ? 'तारीख तक हिसाब' : 'Calculate interest as of date'}
                className="min-h-[34px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-2.5 text-xs font-semibold text-[var(--ink)] outline-none"
              />
              {passbookAsOfDate !== todayIso && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setPassbookAsOfDate(todayIso);
                  }}
                  className="min-h-[34px] px-2.5 rounded-xl bg-[var(--brand-tint)] text-[var(--brand)] text-[11px] font-bold active:scale-95 transition"
                >
                  {copy.today}
                </button>
              )}
            </div>
          </div>

          {/* Passbook Balance Card */}
          {(() => {
            const isPureBorrow = selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0;
            const isMixed = selectedGroup.takenDue > 0 && selectedGroup.givenDue > 0;
            const netDueDir =
              Math.round((selectedGroup.givenDue - selectedGroup.takenDue) * 100) / 100;

            return (
              <div className="rounded-[24px] ios27-ceramic-tile p-4 space-y-3 font-tabular">
                <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-[var(--glass-border)]">
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block">
                      {isMixed
                        ? netDueDir >= 0
                          ? hi
                            ? 'कुल लेना बाकी'
                            : 'Net Receivable'
                          : hi
                            ? 'कुल देना बाकी'
                            : 'Net Payable'
                        : isPureBorrow
                          ? hi
                            ? 'कुल देना बाकी'
                            : 'Total Payable'
                          : hi
                            ? 'कुल लेना बाकी'
                            : 'Total Receivable'}
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)] block truncate mt-0.5">
                      {passbookAsOfDate === todayIso
                        ? hi
                          ? 'आज की स्थिति'
                          : 'As of today'
                        : `${hi ? 'तारीख:' : 'As of'} ${passbookAsOfDate}`}
                    </span>
                  </div>
                  <span
                    className={`font-display text-2xl font-extrabold shrink-0 ${
                      selectedGroup.isAllSettled
                        ? 'text-[var(--ink)]'
                        : isMixed
                          ? netDueDir >= 0
                            ? 'text-[var(--debit-green)]'
                            : 'text-[var(--credit-red)]'
                          : isPureBorrow
                            ? 'text-[var(--credit-red)]'
                            : 'text-[var(--debit-green)]'
                    }`}
                  >
                    <OdometerNumber
                      value={isMixed ? Math.abs(netDueDir) : selectedGroup.totalDue}
                      compact={(isMixed ? Math.abs(netDueDir) : selectedGroup.totalDue) >= 10000000}
                    />
                  </span>
                </div>

                {/* Strictly Separated Lent vs Borrowed Breakdown when Mixed */}
                {isMixed ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-[var(--debit-tint)]/55 border border-[var(--glass-border)] p-3 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--debit-green)] block">
                        {hi ? 'दिया (लेना है)' : 'Lent (You Get)'}
                      </span>
                      <span className="font-display text-base font-extrabold text-[var(--debit-green)] block truncate">
                        {formatExactINR(selectedGroup.givenDue)}
                      </span>
                      <span className="text-[10px] text-[var(--ink-muted)] block truncate">
                        {hi ? 'मूल:' : 'Prin:'} {formatINR(selectedGroup.givenPrincipal)} · {hi ? 'ब्याज:' : 'Int:'}{' '}
                        {formatINR(selectedGroup.givenInterest)}
                      </span>
                      <span className="text-[10px] font-bold text-[var(--debit-green)] block">
                        +{formatINR(selectedGroup.givenDailyRate)}/{hi ? 'दिन' : 'day'}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[var(--credit-tint)]/55 border border-[var(--glass-border)] p-3 space-y-1 text-right">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--credit-red)] block">
                        {hi ? 'लिया (देना है)' : 'Borrowed (You Owe)'}
                      </span>
                      <span className="font-display text-base font-extrabold text-[var(--credit-red)] block truncate">
                        {formatExactINR(selectedGroup.takenDue)}
                      </span>
                      <span className="text-[10px] text-[var(--ink-muted)] block truncate">
                        {hi ? 'मूल:' : 'Prin:'} {formatINR(selectedGroup.takenPrincipal)} · {hi ? 'ब्याज:' : 'Int:'}{' '}
                        {formatINR(selectedGroup.takenInterest)}
                      </span>
                      <span className="text-[10px] font-bold text-[var(--credit-red)] block">
                        -{formatINR(selectedGroup.takenDailyRate)}/{hi ? 'दिन' : 'day'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="text-[10px] text-[var(--ink-muted)] block">
                        {hi ? 'मूलधन' : 'Principal'}
                      </span>
                      <span className="font-bold text-[var(--ink)] truncate block">
                        {formatExactINR(selectedGroup.totalPrincipal)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-[var(--ink-muted)] block">
                        {isPureBorrow
                          ? hi
                            ? 'देय ब्याज'
                            : 'Interest Owed'
                          : hi
                            ? 'अर्जित ब्याज'
                            : 'Interest Earned'}
                      </span>
                      <span
                        className={`font-bold truncate block ${
                          isPureBorrow ? 'text-[var(--credit-red)]' : 'text-[var(--debit-green)]'
                        }`}
                      >
                        {isPureBorrow ? '-' : '+'}
                        {formatExactINR(selectedGroup.totalLiveInterest)}
                      </span>
                    </div>
                    <div className="min-w-0 text-right">
                      <span className="text-[10px] text-[var(--ink-muted)] block">
                        {hi ? 'दैनिक ब्याज' : 'Daily Rate'}
                      </span>
                      <span
                        className={`font-bold truncate block ${
                          selectedGroup.isAllPaused || selectedGroup.isAllSettled
                            ? 'text-[var(--ink-muted)]'
                            : isPureBorrow
                              ? 'text-[var(--credit-red)]'
                              : 'text-[var(--debit-green)]'
                        }`}
                      >
                        {selectedGroup.isAllSettled
                          ? hi
                            ? 'बंद'
                            : 'Closed'
                          : selectedGroup.isAllPaused
                            ? hi
                              ? 'रुका हुआ'
                              : 'Paused'
                            : `${isPureBorrow ? '-' : '+'}${formatINR(selectedGroup.totalDailyRate)}/${hi ? 'दिन' : 'd'}`}
                      </span>
                    </div>
                  </div>
                )}

                {activeLoansForSelectedGroup.length > 0 && (
                  <div className="space-y-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        openPaymentModal();
                      }}
                      className={`w-full min-h-[46px] rounded-2xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition ${
                        isPureBorrow ? 'bg-[var(--credit-red)]' : 'bg-[var(--debit-green)]'
                      }`}
                    >
                      {isPureBorrow ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4" />
                      )}
                      <span>
                        {isPureBorrow
                          ? hi
                            ? 'भुगतान करें'
                            : 'Make Payment'
                          : hi
                            ? 'भुगतान लें'
                            : 'Receive Payment'}
                      </span>
                    </button>

                    {activeLoansForSelectedGroup.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          openWaterfallModal();
                        }}
                        className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                      >
                        <Layers className="w-4 h-4 text-[var(--brand)]" />
                        <span>
                          {hi ? 'एक साथ सभी खातों में भरें' : 'Pay Across All Loans (Highest Rate First)'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Segmented Sub-Tab: Passbook Timeline vs Individual Loan Accounts */}
          <SegmentedGlassStrip
            ariaLabel={hi ? 'पासबुक दृश्य बदलें' : 'Switch passbook view'}
            items={[
              {
                id: 'passbook',
                label: hi ? `पासबुक (${passbookEntries.length})` : `Passbook (${passbookEntries.length})`,
              },
              {
                id: 'loans',
                label: hi
                  ? `खाते (${selectedGroup.loans.length})`
                  : `Loans (${selectedGroup.loans.length})`,
              },
            ]}
            activeId={passbookSubTab}
            onSelect={(id) => setPassbookSubTab(id as PassbookSubTab)}
            layoutId="passbookSubTabPill"
            variant="pills"
          />

          {passbookSubTab === 'passbook' ? (
            /* UNIFIED PASSBOOK LEDGER */
            <div className="space-y-2">
              {passbookEntries.length === 0 ? (
                <div className="rounded-[22px] ios-liquid-glass-regular p-5 text-center text-xs text-[var(--ink-muted)]">
                  {hi
                    ? `${passbookAsOfDate} तक कोई लेन-देन दर्ज नहीं है`
                    : `No passbook entries up to ${passbookAsOfDate}`}
                </div>
              ) : (
                passbookEntries.map((entry) => {
                  const isPositiveEvent =
                    (entry.direction === 'given' &&
                      (entry.type === 'loan_start' ||
                        entry.type === 'topup' ||
                        entry.type === 'capitalized')) ||
                    (entry.direction === 'taken' &&
                      (entry.type === 'payment' || entry.type === 'waiver'));
                  const isMonetary = entry.amount > 0;

                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl ios-liquid-glass-regular px-3.5 py-3 flex items-center justify-between gap-3 font-tabular"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-bold text-[var(--ink)] truncate">
                            {formatPassbookEventLabel(entry.type, entry.direction)}
                          </span>
                          <span className="text-[var(--ink-muted)]">·</span>
                          <span className="text-[10px] font-semibold text-[var(--ink-muted)]">
                            #{entry.loanNumber}
                          </span>
                        </div>

                        <p className="text-[11px] text-[var(--ink-muted)]">
                          {entry.date}
                          {entry.type === 'loan_start' && entry.ratePct !== undefined && entry.ratePeriod
                            ? ` · ${formatCleanRateLabel(entry.ratePct, entry.ratePeriod, hi)}`
                            : ''}
                          {entry.type === 'rate_change' && entry.ratePct !== undefined && entry.ratePeriod
                            ? ` · ${formatCleanRateLabel(entry.ratePct, entry.ratePeriod, hi)}`
                            : ''}
                        </p>

                        {entry.type === 'payment' &&
                          ((entry.interestPart || 0) > 0 || (entry.principalPart || 0) > 0) && (
                            <p className="text-[10px] text-[var(--ink-muted)]">
                              {(entry.interestPart || 0) > 0 &&
                                `${hi ? 'ब्याज:' : 'Int:'} ${formatExactINR(entry.interestPart || 0)}`}
                              {(entry.interestPart || 0) > 0 &&
                                (entry.principalPart || 0) > 0 &&
                                ' · '}
                              {(entry.principalPart || 0) > 0 &&
                                `${hi ? 'मूल:' : 'Prin:'} ${formatExactINR(entry.principalPart || 0)}`}
                            </p>
                          )}

                        {entry.note && (
                          <p className="text-[10px] text-[var(--ink-muted)] italic truncate">
                            {entry.note}
                          </p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        {isMonetary && (
                          <span
                            className={`text-sm font-extrabold block ${
                              entry.type === 'payment' || entry.type === 'waiver'
                                ? 'text-[var(--debit-green)]'
                                : isPositiveEvent
                                  ? 'text-[var(--debit-green)]'
                                  : 'text-[var(--credit-red)]'
                            }`}
                          >
                            {entry.type === 'payment' || entry.type === 'waiver'
                              ? `-${formatExactINR(entry.amount)}`
                              : `${entry.direction === 'given' ? '+' : '-'}${formatExactINR(entry.amount)}`}
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-[var(--ink-muted)] block">
                          {hi ? 'मूलधन:' : 'Bal:'}{' '}
                          {formatExactINR(Math.abs(entry.runningNetPrincipal))}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* INDIVIDUAL LOAN ACCOUNTS */
            <div className="space-y-3">
              {selectedGroup.loans.map(({ loan, metrics }, idx) => {
                const isGiven = loan.direction === 'given';
                const showSlices = expandedSlicesLoanId === loan.id;
                const showTools = expandedToolsLoanId === loan.id;

                return (
                  <div
                    key={loan.id}
                    className="rounded-[22px] ios27-ceramic-tile p-4 space-y-3 font-tabular"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-bold text-[var(--ink)]">
                            {hi ? `खाता #${idx + 1}` : `Loan #${idx + 1}`}
                          </span>
                          <span className="text-[var(--ink-muted)]">·</span>
                          <span
                            className={`font-semibold ${
                              isGiven ? 'text-[var(--debit-green)]' : 'text-[var(--credit-red)]'
                            }`}
                          >
                            {isGiven ? (hi ? 'दिया' : 'Lent') : hi ? 'लिया' : 'Borrowed'}
                          </span>
                          {metrics.isPausedNow && !metrics.isSettled && (
                            <>
                              <span className="text-[var(--ink-muted)]">·</span>
                              <span className="text-[var(--alert-amber)] font-semibold">
                                {hi ? 'रुका हुआ' : 'Paused'}
                              </span>
                            </>
                          )}
                          {metrics.isOverdue && (
                            <>
                              <span className="text-[var(--ink-muted)]">·</span>
                              <span className="text-[var(--credit-red)] font-semibold">
                                {copy.overdue}
                              </span>
                            </>
                          )}
                          {metrics.isSettled && (
                            <>
                              <span className="text-[var(--ink-muted)]">·</span>
                              <span className="text-[var(--debit-green)] font-semibold">
                                {copy.settled}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)]">
                          {hi ? 'शुरू:' : 'Started'} {loan.startDate} · {metrics.daysElapsed}
                          {hi ? ' दिन' : 'd'} ·{' '}
                          {formatCleanRateLabel(
                            metrics.activeRatePct,
                            metrics.activeRatePeriod,
                            hi
                          )}{' '}
                          (
                          {metrics.activeInterestType === 'compound'
                            ? getCompoundFrequencyLabel(metrics.activeCompoundFrequency, hi)
                            : hi
                              ? 'साधारण'
                              : 'Simple'}
                          )
                        </p>
                        {loan.note && (
                          <p className="text-[11px] text-[var(--ink-muted)] italic break-words">
                            {loan.note}
                          </p>
                        )}
                        {loan.girviCollateral && (
                          <div className="mt-1.5 p-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-bold text-[var(--ink)] block">
                                {hi ? 'गिरवी:' : 'Collateral:'} {loan.girviCollateral.description}
                              </span>
                              <span className="text-[10px] text-[var(--ink-muted)]">
                                {loan.girviCollateral.weightGrams
                                  ? `${loan.girviCollateral.weightGrams}g`
                                  : ''}
                                {loan.girviCollateral.estimatedValue
                                  ? ` · ${formatExactINR(loan.girviCollateral.estimatedValue)}`
                                  : ''}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void handleExportInterestPdf(
                              [loan],
                              `${loan.personName}-${idx + 1}`,
                              `${loan.personName} · #${idx + 1}`
                            )
                          }
                          aria-label={hi ? 'PDF डाउनलोड' : 'Download Loan PDF'}
                          className="min-w-[36px] min-h-[36px] rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            shareText(
                              generateInterestWhatsAppText(
                                loan,
                                passbookAsOfDate || getTodayIso(),
                                hi
                              ),
                              loan.personPhone
                            )
                          }
                          aria-label={hi ? 'शेयर करें' : 'Share Loan Statement'}
                          className="min-w-[36px] min-h-[36px] rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetLoan(loan)}
                          aria-label={copy.deleteLabel}
                          className="min-w-[36px] min-h-[36px] rounded-full bg-[var(--credit-tint)] text-[var(--credit-red)] flex items-center justify-center active:scale-95 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 3-Metric Row */}
                    <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-2.5 text-xs">
                      <div className="min-w-0">
                        <span className="text-[10px] text-[var(--ink-muted)] block">
                          {hi ? 'मूलधन' : 'Principal'}
                        </span>
                        <span className="font-bold text-[var(--ink)] truncate block">
                          {formatExactINR(metrics.currentPrincipal)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-[var(--ink-muted)] block">
                          {isGiven
                            ? hi
                              ? 'ब्याज लेना'
                              : 'Interest Earn'
                            : hi
                              ? 'ब्याज देना'
                              : 'Interest Owe'}
                        </span>
                        <span
                          className={`font-bold truncate block ${
                            isGiven ? 'text-[var(--debit-green)]' : 'text-[var(--credit-red)]'
                          }`}
                        >
                          {isGiven ? '+' : '-'}
                          {formatExactINR(metrics.netInterestDue)}
                        </span>
                      </div>
                      <div className="min-w-0 text-right">
                        <span className="text-[10px] text-[var(--ink-muted)] block">
                          {isGiven ? (hi ? 'कुल लेना' : 'Total Get') : hi ? 'कुल देना' : 'Total Owe'}
                        </span>
                        <span
                          className={`font-extrabold truncate block ${
                            metrics.isSettled
                              ? 'text-[var(--ink)]'
                              : isGiven
                                ? 'text-[var(--debit-green)]'
                                : 'text-[var(--credit-red)]'
                          }`}
                        >
                          {formatExactINR(metrics.totalDue)}
                        </span>
                      </div>
                    </div>

                    {/* Date-Slice Breakdown Toggle */}
                    {metrics.slices.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSlicesLoanId(showSlices ? null : loan.id)
                          }
                          className="w-full min-h-[34px] flex items-center justify-between text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] py-1 transition"
                        >
                          <span>
                            {hi
                              ? `तारीख अनुसार गणना (${metrics.slices.length})`
                              : `Date-Slice Breakdown (${metrics.slices.length})`}
                          </span>
                          {showSlices ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {showSlices && (
                          <div className="mt-1.5 space-y-1.5 border-t border-[var(--glass-border)] pt-2">
                            {metrics.slices.map((sl, sIdx) => (
                              <div
                                key={`${sl.fromDate}-${sl.toDate}-${sIdx}`}
                                className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]"
                              >
                                <div className="min-w-0 pr-2">
                                  <span className="text-[var(--ink)] font-medium">
                                    {sl.fromDate} → {sl.toDate}
                                  </span>{' '}
                                  <span>
                                    ({sl.days}
                                    {hi ? ' दिन' : 'd'})
                                  </span>
                                  <div className="text-[10px]">
                                    {sl.isPaused
                                      ? hi
                                        ? 'ब्याज रुका (₹0/दिन)'
                                        : 'Paused (₹0/day)'
                                      : `${hi ? 'आधार' : 'Base'} ${formatExactINR(
                                          sl.compoundedBase ?? sl.principal
                                        )} @ ${sl.ratePct}%/${
                                          hi ? (sl.ratePeriod === 'month' ? 'माह' : 'साल') : sl.ratePeriod
                                        }`}
                                  </div>
                                </div>
                                <span
                                  className={`font-semibold shrink-0 ${
                                    sl.isPaused
                                      ? 'text-[var(--alert-amber)]'
                                      : isGiven
                                        ? 'text-[var(--debit-green)]'
                                        : 'text-[var(--credit-red)]'
                                  }`}
                                >
                                  {isGiven ? '+' : '-'}
                                  {formatExactINR(sl.interestAccrued)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Clean Primary Controls + Expandable Document Tools */}
                    {!metrics.isSettled && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              haptics.tap();
                              openPaymentModal(loan.id);
                            }}
                            className={`min-h-[40px] rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 active:scale-[0.965] transition ${
                              isGiven
                                ? 'ios-liquid-glass-tinted-jama text-[var(--debit-green)]'
                                : 'ios-liquid-glass-tinted-udhar text-[var(--credit-red)]'
                            }`}
                          >
                            {isGiven ? (
                              <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                            )}
                            <span className="truncate">
                              {isGiven
                                ? hi
                                  ? 'भुगतान लें'
                                  : 'Receive'
                                : hi
                                  ? 'भुगतान करें'
                                  : 'Pay'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              haptics.tap();
                              openAddPrincipal(loan.id);
                            }}
                            className="min-h-[40px] rounded-xl ios-liquid-glass-regular text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1 active:scale-[0.965] transition"
                          >
                            <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                            <span className="truncate">
                              {hi ? 'मूलधन बढ़ाएं' : 'Top Up'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              haptics.tap();
                              openReviseRate(loan);
                            }}
                            className="min-h-[38px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1 active:scale-95 transition"
                          >
                            <Edit3 className="w-3 h-3 shrink-0" />
                            <span>{hi ? 'दर बदलें' : 'Revise Rate'}</span>
                          </button>

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                haptics.tap();
                                openPauseModal(loan.id);
                              }}
                              className="min-h-[38px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--alert-amber)] font-semibold text-[11px] flex items-center justify-center gap-1 active:scale-95 transition"
                            >
                              {metrics.isPausedNow ? (
                                <>
                                  <Play className="w-3 h-3 shrink-0" />
                                  <span>{hi ? 'शुरू' : 'Resume'}</span>
                                </>
                              ) : (
                                <>
                                  <Pause className="w-3 h-3 shrink-0" />
                                  <span>{hi ? 'रोकें' : 'Pause'}</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                haptics.tap();
                                openSettleModal(loan);
                              }}
                              className="min-h-[38px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--debit-green)] font-semibold text-[11px] flex items-center justify-center gap-1 active:scale-95 transition"
                            >
                              <ShieldCheck className="w-3 h-3 shrink-0" />
                              <span>{hi ? 'चुकता' : 'Settle'}</span>
                            </button>
                          </div>
                        </div>

                        {/* Collapsible Documents & Tools Strip */}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedToolsLoanId(showTools ? null : loan.id)
                          }
                          className="w-full min-h-[32px] flex items-center justify-between text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] pt-1 border-t border-[var(--glass-border)] transition"
                        >
                          <span>{hi ? 'दस्तावेज़ व रसीद' : 'Documents & Receipt'}</span>
                          {showTools ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {showTools && (
                          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                            {metrics.netInterestDue > 0 && (
                              <button
                                type="button"
                                onClick={() => handleBahiBadli(loan.id)}
                                className="min-h-[36px] rounded-xl bg-[var(--brand-tint)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
                              >
                                <RefreshCw className="w-3 h-3 text-[var(--brand)] shrink-0" />
                                <span className="truncate">
                                  {hi ? 'बही बदली' : 'Capitalize Interest'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handlePrintThermalReceipt(loan)}
                              className="min-h-[36px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
                            >
                              <Printer className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {hi ? '58mm पर्ची' : '58mm Receipt'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleExportPromissoryNote(loan)}
                              className="min-h-[36px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
                            >
                              <FileSignature className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {hi ? 'इकरारनामा' : 'Promissory Note'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleExportLegalNotice(loan)}
                              className="min-h-[36px] rounded-xl bg-[var(--credit-tint)] text-[var(--credit-red)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
                            >
                              <Scale className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {hi ? 'बकाया नोटिस' : 'Demand Notice'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      ) : (
        /* PORTFOLIO VIEW */
        <motion.div
          key="portfolio-list"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="space-y-3"
        >
          {/* Top Header Row */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold tracking-tight text-[var(--ink)] truncate">
                  {hi ? 'ब्याज खाता' : 'Interest Book'}
                </h1>
                {fyLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      fyClick?.();
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] whitespace-nowrap shrink-0 active:scale-95 transition inline-flex items-center gap-1"
                    title={hi ? 'वित्तीय वर्ष चुनें' : 'Select Financial Year'}
                  >
                    <span>{fyLabel}</span>
                    <ChevronDown className="w-3 h-3 opacity-70" />
                  </button>
                )}
              </div>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                {hi
                  ? `${portfolio.activeCount} सक्रिय · ${personGroups.length} ${copy.contacts}`
                  : `${portfolio.activeCount} active ${portfolio.activeCount === 1 ? 'loan' : 'loans'} · ${personGroups.length} ${personGroups.length === 1 ? 'person' : 'people'}`}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void handleExportInterestPdf(
                    fyLoans,
                    'all-interest',
                    `${hi ? 'ब्याज खाता विवरण' : 'Interest Statement'} (${fyLabel || (hi ? 'सभी वर्ष' : 'All Time')})`
                  )
                }
                aria-label={hi ? 'PDF विवरण' : 'Export PDF Statement'}
                title={hi ? 'PDF विवरण' : 'Export PDF Statement'}
                className="w-10 h-10 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
              >
                <FileText className="w-4 h-4" strokeWidth={1.6} />
              </button>
              <motion.button
                whileTap={{ scale: 0.965 }}
                transition={IOS26_SPRING}
                type="button"
                onPointerDown={(e) => haptics.pointerTap(e)}
                onClick={(e) => {
                  haptics.clickFallbackTap(e.detail);
                  openAddLoanModal();
                }}
                className="min-h-[42px] px-4 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold inline-flex items-center gap-1.5 tactile-key-primary transition shrink-0 will-change-transform"
              >
                <Plus className="w-4 h-4" strokeWidth={1.6} />
                <span>{hi ? 'नया खाता' : 'Add Loan'}</span>
              </motion.button>
            </div>
          </div>

          {/* Portfolio Hero Card (Strictly Separated Lent vs Borrowed Daily Interest) */}
          <div className="rounded-[24px] ios-liquid-glass-thick p-4 space-y-3 font-tabular">
            <div className="flex items-baseline justify-between gap-2 border-b border-[var(--glass-border)] pb-3">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block truncate">
                  {heroSummary.statusLabel}
                </span>
                <span className="text-[11px] text-[var(--ink-muted)] font-medium block truncate mt-0.5">
                  {heroSummary.subtitle}
                </span>
              </div>
              <span
                className={`font-display text-2xl font-extrabold shrink-0 ${
                  heroSummary.headlineTone === 'positive'
                    ? 'text-[var(--debit-green)]'
                    : heroSummary.headlineTone === 'negative'
                      ? 'text-[var(--credit-red)]'
                      : 'text-[var(--ink)]'
                }`}
              >
                <OdometerNumber
                  value={heroSummary.headlineAmount}
                  compact={heroSummary.headlineAmount >= 10000000}
                />
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-0.5">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block truncate">
                  {heroSummary.principalLabel}
                </span>
                <span
                  className={`font-display text-base font-bold mt-0.5 block truncate ${
                    activeFilter === 'all' ? 'text-[var(--debit-green)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {activeFilter === 'settled' ? (
                    `${heroSummary.principalAmount}`
                  ) : (
                    <OdometerNumber
                      value={heroSummary.principalAmount}
                      compact={heroSummary.principalAmount >= 10000000}
                    />
                  )}
                </span>
              </div>
              <div className="min-w-0 text-right">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block truncate">
                  {heroSummary.interestLabel}
                </span>
                <span
                  className={`font-display text-base font-bold mt-0.5 block truncate ${
                    activeFilter === 'all'
                      ? 'text-[var(--credit-red)]'
                      : activeFilter === 'given'
                        ? 'text-[var(--debit-green)]'
                        : activeFilter === 'taken' || activeFilter === 'overdue'
                          ? 'text-[var(--credit-red)]'
                          : 'text-[var(--ink)]'
                  }`}
                >
                  <OdometerNumber
                    value={heroSummary.interestAmount}
                    compact={heroSummary.interestAmount >= 10000000}
                  />
                </span>
              </div>
            </div>

            {/* Separate Daily Accrual Row — Never combine Lent & Borrowed */}
            {activeFilter === 'all' ? (
              (heroSummary.givenDailyRate > 0 || heroSummary.takenDailyRate > 0) && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--glass-border)] text-[11px]">
                  <div className="rounded-xl bg-[var(--debit-tint)]/55 px-2.5 py-1.5 min-w-0">
                    <span className="text-[10px] font-semibold text-[var(--ink-muted)] block truncate">
                      {hi ? 'दैनिक ब्याज (लेना है)' : 'Daily Earned (Lent)'}
                    </span>
                    <span className="font-bold text-[var(--debit-green)] truncate block">
                      +{formatExactINR(heroSummary.givenDailyRate)}/{hi ? 'दिन' : 'day'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[var(--credit-tint)]/55 px-2.5 py-1.5 min-w-0 text-right">
                    <span className="text-[10px] font-semibold text-[var(--ink-muted)] block truncate">
                      {hi ? 'दैनिक ब्याज (देना है)' : 'Daily Owed (Borrowed)'}
                    </span>
                    <span className="font-bold text-[var(--credit-red)] truncate block">
                      -{formatExactINR(heroSummary.takenDailyRate)}/{hi ? 'दिन' : 'day'}
                    </span>
                  </div>
                </div>
              )
            ) : (
              heroSummary.dailyRateAmount > 0 && (
                <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-[var(--glass-border)]">
                  <span className="text-[var(--ink-muted)] font-medium">
                    {hi ? 'दैनिक ब्याज दर' : 'Daily Interest Accrual'}
                  </span>
                  <span
                    className={`font-bold ${
                      heroSummary.dailyRateDirection === 'earn'
                        ? 'text-[var(--debit-green)]'
                        : heroSummary.dailyRateDirection === 'owe'
                          ? 'text-[var(--credit-red)]'
                          : 'text-[var(--ink)]'
                    }`}
                  >
                    {heroSummary.dailyRateDirection === 'earn'
                      ? '+'
                      : heroSummary.dailyRateDirection === 'owe'
                        ? '-'
                        : ''}
                    {formatExactINR(heroSummary.dailyRateAmount)}/{hi ? 'दिन' : 'day'}
                  </span>
                </div>
              )
            )}
          </div>

          {/* Filter Pills */}
          <SegmentedGlassStrip
            ariaLabel={hi ? 'ब्याज खाता फ़िल्टर' : 'Filter interest ledger'}
            items={[
              { id: 'all', label: copy.all },
              { id: 'given', label: hi ? 'दिया (लेना है)' : 'Lent (You Get)' },
              { id: 'taken', label: hi ? 'लिया (देना है)' : 'Borrowed (You Owe)' },
              { id: 'overdue', label: copy.overdue },
              { id: 'settled', label: copy.settled },
            ]}
            activeId={activeFilter}
            onSelect={(id) => setActiveFilter(id as FilterTab)}
            layoutId="interestFilterPill"
            variant="pills"
            scrollMask
          />

          {/* Person Cards List */}
          <SmoothListContainer className="space-y-2">
            {filteredGroups.length === 0 ? (
              <SmoothListItem key="interest-empty">
                <div className="rounded-[22px] ios-liquid-glass-regular p-6 text-center space-y-2">
                  <Percent className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-50" strokeWidth={1.6} />
                  <p className="text-xs font-semibold text-[var(--ink)]">
                    {hi ? 'कोई ब्याज खाता नहीं मिला' : 'No interest loans found'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {hi
                      ? 'रोज़ के ब्याज के साथ दिया या लिया पैसा जोड़ने के लिए "नया खाता" दबाएं।'
                      : 'Tap "Add Loan" to track money lent or borrowed with exact daily interest.'}
                  </p>
                </div>
              </SmoothListItem>
            ) : (
              filteredGroups.map((group) => {
                const isPureBorrow = group.takenDue > 0 && group.givenDue === 0;
                const isMixed = group.takenDue > 0 && group.givenDue > 0;
                const targetSwipeLoan =
                  group.loans.find((x) => x.loan.id === group.highestRateLoanId)?.loan ||
                  group.loans[0]?.loan;
                const rateLabels = Array.from(
                  new Set(
                    group.loans.map(({ metrics }) =>
                      formatCleanRateLabel(metrics.activeRatePct, metrics.activeRatePeriod, hi)
                    )
                  )
                ).join(' · ');

                return (
                  <SmoothListItem key={group.personKey}>
                    <SwipeActionRow
                      rightLabel={isPureBorrow ? (hi ? 'भुगतान' : 'Pay') : hi ? 'प्राप्त' : 'Receive'}
                      rightIcon={
                        isPureBorrow ? (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                        )
                      }
                      onSwipeRight={() => {
                        if (targetSwipeLoan) openPaymentModal(targetSwipeLoan.id);
                      }}
                      leftLabel={
                        group.isAllSettled ? copy.deleteLabel : hi ? 'चुकता' : 'Settle'
                      }
                      leftIcon={
                        group.isAllSettled ? (
                          <Trash2 className="w-3.5 h-3.5" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )
                      }
                      leftTone={group.isAllSettled ? 'danger' : 'amber'}
                      onSwipeLeft={() => {
                        if (!targetSwipeLoan) return;
                        if (group.isAllSettled) {
                          setDeleteTargetLoan(targetSwipeLoan);
                        } else {
                          openSettleModal(targetSwipeLoan);
                        }
                      }}
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.965 }}
                        transition={IOS26_SPRING}
                        onClick={() => openPersonPassbook(group.personKey)}
                        className="w-full rounded-[22px] ios-liquid-glass-regular p-3.5 text-left transition flex items-center justify-between gap-3 font-tabular will-change-transform"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-semibold text-sm text-[var(--ink)] truncate">
                              {group.personName}
                            </span>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <span
                              className={`font-semibold ${
                                isMixed
                                  ? 'text-[var(--ink)]'
                                  : isPureBorrow
                                    ? 'text-[var(--credit-red)]'
                                    : 'text-[var(--debit-green)]'
                              }`}
                            >
                              {isMixed
                                ? hi
                                  ? 'लेना व देना'
                                  : 'Mixed'
                                : isPureBorrow
                                  ? hi
                                    ? 'देना है'
                                    : 'Borrowed'
                                  : hi
                                    ? 'लेना है'
                                    : 'Lent'}
                            </span>
                            {group.loans.length > 1 && (
                              <>
                                <span className="text-[var(--ink-muted)]">·</span>
                                <span className="text-[var(--ink-muted)] font-medium">
                                  {group.loans.length} {hi ? 'खाते' : 'loans'}
                                </span>
                              </>
                            )}
                            {group.isAllPaused && (
                              <>
                                <span className="text-[var(--ink-muted)]">·</span>
                                <span className="text-[var(--alert-amber)] font-semibold">
                                  {hi ? 'रुका' : 'Paused'}
                                </span>
                              </>
                            )}
                            {group.overdueCount > 0 && (
                              <>
                                <span className="text-[var(--ink-muted)]">·</span>
                                <span className="text-[var(--credit-red)] font-semibold">
                                  {copy.overdue}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] truncate">
                            <span className="shrink-0">{formatExactINR(group.totalPrincipal)}</span>
                            <span>·</span>
                            <span className="truncate">{rateLabels}</span>
                            <span>·</span>
                            {isMixed && group.givenDailyRate > 0 && group.takenDailyRate > 0 ? (
                              <span className="shrink-0 font-semibold flex items-center gap-1">
                                <span className="text-[var(--debit-green)]">
                                  +{formatINR(group.givenDailyRate)}/{hi ? 'दि' : 'd'}
                                </span>
                                <span className="text-[var(--credit-red)]">
                                  -{formatINR(group.takenDailyRate)}/{hi ? 'दि' : 'd'}
                                </span>
                              </span>
                            ) : (
                              <span
                                className={`shrink-0 font-semibold ${
                                  isPureBorrow
                                    ? 'text-[var(--credit-red)]'
                                    : 'text-[var(--debit-green)]'
                                }`}
                              >
                                {isPureBorrow ? '-' : '+'}
                                {formatINR(group.totalDailyRate)}/{hi ? 'दि' : 'd'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-medium text-[var(--ink-muted)] block">
                            {group.isAllSettled
                              ? copy.settled
                              : isPureBorrow
                                ? copy.payable
                                : isMixed
                                  ? hi
                                    ? 'कुल हिसाब'
                                    : 'Net'
                                  : copy.receivable}
                          </span>
                          <span
                            className={`font-display text-base font-extrabold ${
                              group.isAllSettled
                                ? 'text-[var(--ink-muted)]'
                                : isPureBorrow
                                  ? 'text-[var(--credit-red)]'
                                  : isMixed && group.takenDue > group.givenDue
                                    ? 'text-[var(--credit-red)]'
                                    : 'text-[var(--debit-green)]'
                            }`}
                          >
                            <OdometerNumber
                              value={
                                isMixed
                                  ? Math.abs(group.givenDue - group.takenDue)
                                  : group.totalDue
                              }
                              compact={group.totalDue >= 10000000}
                            />
                          </span>
                        </div>
                      </motion.button>
                    </SwipeActionRow>
                  </SmoothListItem>
                );
              })
            )}
          </SmoothListContainer>
        </motion.div>
      )}

      {/* SHEET 1: Simplified New Interest Loan (Keyboard & Nav Safe Sticky Footer) */}
      <DetentSheetOverlay
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={hi ? 'नया ब्याज खाता जोड़ें' : 'Add Interest Loan'}
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="submit"
            form="byaj-add-loan-form"
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition"
          >
            {hi ? 'ब्याज खाता सेव करें' : 'Save Interest Loan'}
          </button>
        }
      >
        <form id="byaj-add-loan-form" onSubmit={handleCreateLoan} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNewDirection('given')}
              className={`min-h-[42px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                newDirection === 'given'
                  ? 'bg-[var(--debit-green)] text-white shadow-sm'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" />
              <span>{hi ? 'मैंने दिया (लेना है)' : 'I Lent (You Get)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setNewDirection('taken')}
              className={`min-h-[42px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                newDirection === 'taken'
                  ? 'bg-[var(--credit-red)] text-white shadow-sm'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4 shrink-0" />
              <span>{hi ? 'मैंने लिया (देना है)' : 'I Borrowed (You Owe)'}</span>
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'व्यक्ति का नाम' : 'Person Name'}
            </label>
            <input
              type="text"
              required
              placeholder={hi ? 'जैसे: रमेश भाई' : 'e.g. Ramesh Patel'}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
            {accounts.length > 0 && !newName && (
              <div className="flex items-center gap-1.5 mt-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] text-[var(--ink-muted)] shrink-0">
                  {hi ? 'जल्दी चुनें:' : 'Quick pick:'}
                </span>
                {accounts.slice(0, 4).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setNewName(a.name);
                      if (a.phone) setNewPhone(a.phone);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] text-[var(--ink)] whitespace-nowrap"
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'मोबाइल नंबर (वैकल्पिक)' : 'Mobile Number (Optional)'}
            </label>
            <input
              type="tel"
              placeholder={hi ? '10 अंकों का मोबाइल नंबर' : '10-digit mobile number'}
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'मूलधन राशि (₹)' : 'Principal Amount (₹)'}
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              placeholder={hi ? 'जैसे: 50000' : 'e.g. 50000'}
              value={newPrincipal}
              onKeyDown={blockNonNumericKeys}
              onChange={(e) => setNewPrincipal(sanitizeAmountInput(e.target.value, 12, 2))}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'ब्याज दर (%)' : 'Rate (%)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder="2"
                value={newRatePct}
                onKeyDown={blockNonNumericKeys}
                onChange={(e) => setNewRatePct(sanitizeAmountInput(e.target.value, 3, 2))}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-bold outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'अवधि' : 'Period'}
              </label>
              <select
                value={newRatePeriod}
                onChange={(e) => setNewRatePeriod(e.target.value as InterestRatePeriod)}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none"
              >
                <option value="month">{hi ? 'प्रति माह (% मासिक)' : 'Per Month (% monthly)'}</option>
                <option value="year">{hi ? 'प्रति साल (% वार्षिक)' : 'Per Year (% yearly)'}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'ब्याज प्रकार' : 'Interest Mode'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewInterestType('simple')}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition ${
                  newInterestType === 'simple'
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                }`}
              >
                {hi ? 'साधारण ब्याज' : 'Simple Interest'}
              </button>
              <button
                type="button"
                onClick={() => setNewInterestType('compound')}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition ${
                  newInterestType === 'compound'
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                }`}
              >
                {hi ? 'चक्रवृद्धि ब्याज' : 'Compound Interest'}
              </button>
            </div>
          </div>

          {newInterestType === 'compound' && (
            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'ब्याज जुड़ने का समय' : 'Compound Cycle'}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['monthly', 'quarterly', 'half-yearly', 'yearly'] as CompoundFrequency[]).map(
                  (freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setNewCompoundFrequency(freq)}
                      className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-semibold transition ${
                        newCompoundFrequency === freq
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {getCompoundFrequencyLabel(freq, hi)}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {parseFloat(newPrincipal) > 0 && parseFloat(newRatePct) >= 0 && (
            <div
              className={`rounded-xl px-3 py-2 text-[11px] border ${
                newDirection === 'given'
                  ? 'bg-[var(--debit-tint)] border-[var(--debit-green)]/20 text-[var(--debit-green)]'
                  : 'bg-[var(--credit-tint)] border-[var(--credit-red)]/20 text-[var(--credit-red)]'
              }`}
            >
              {(() => {
                const p = parseFloat(newPrincipal) || 0;
                const r = parseFloat(newRatePct) || 0;
                const monthlyAmt = newRatePeriod === 'month' ? (p * r) / 100 : (p * r) / 100 / 12;
                const rateText = formatCleanRateLabel(r, newRatePeriod, hi);
                return hi
                  ? `${rateText} · लगभग ${formatExactINR(Math.round(monthlyAmt))}/माह ${newDirection === 'given' ? 'मिलेगा' : 'देना होगा'}`
                  : `${rateText} · Approx ${formatExactINR(Math.round(monthlyAmt))}/month ${newDirection === 'given' ? 'earned' : 'payable'}`;
              })()}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'शुरू तारीख' : 'Start Date'}
              </label>
              <input
                type="date"
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'वापसी तारीख (वैकल्पिक)' : 'Due Date (Optional)'}
              </label>
              <input
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
          </div>

          {/* Optional Security / Collateral */}
          <div className="p-3 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[11px] font-bold text-[var(--ink)] flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-[var(--alert-amber)]" />
                <span>{hi ? 'गिरवी वस्तु जोड़ें (वैकल्पिक)' : 'Security / Collateral (Optional)'}</span>
              </span>
              <input
                type="checkbox"
                checked={hasCollateral}
                onChange={(e) => setHasCollateral(e.target.checked)}
                className="rounded accent-[var(--alert-amber)]"
              />
            </label>

            {hasCollateral && (
              <div className="space-y-2 pt-1.5 border-t border-[var(--glass-border)]">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={collateralItemType}
                    onChange={(e) => setCollateralItemType(e.target.value)}
                    className="min-h-[38px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2 text-[11px] text-[var(--ink)] font-semibold outline-none"
                  >
                    <option value="gold">{hi ? 'सोना' : 'Gold'}</option>
                    <option value="silver">{hi ? 'चांदी' : 'Silver'}</option>
                    <option value="property">{hi ? 'जमीन / मकान' : 'Property'}</option>
                    <option value="vehicle">{hi ? 'वाहन' : 'Vehicle'}</option>
                    <option value="documents">{hi ? 'कागज / चेक' : 'Documents'}</option>
                    <option value="other">{hi ? 'अन्य' : 'Other'}</option>
                  </select>

                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={hi ? 'वजन (ग्राम)' : 'Weight (grams)'}
                    value={collateralWeightGrams}
                    onKeyDown={blockNonNumericKeys}
                    onChange={(e) => setCollateralWeightGrams(sanitizeAmountInput(e.target.value, 6, 2))}
                    className="min-h-[38px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder={hi ? 'वस्तु का नाम' : 'Item description'}
                    value={collateralDescription}
                    onChange={(e) => setCollateralDescription(e.target.value)}
                    className="min-h-[38px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] outline-none"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={hi ? 'अनुमानित कीमत (₹)' : 'Estimated value (₹)'}
                    value={collateralEstimatedValue}
                    onKeyDown={blockNonNumericKeys}
                    onChange={(e) =>
                      setCollateralEstimatedValue(sanitizeAmountInput(e.target.value, 12, 0))
                    }
                    className="min-h-[38px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] font-bold outline-none"
                  />
                </div>

                <label className="min-h-[34px] rounded-xl bg-[var(--glass-bg)] border border-dashed border-[var(--glass-border)] px-3 text-[10px] text-[var(--ink-muted)] flex items-center justify-center gap-1.5 cursor-pointer">
                  <span>
                    {collateralPhotoUri
                      ? hi
                        ? 'फोटो जुड़ गया ✓'
                        : 'Photo attached ✓'
                      : hi
                        ? '+ गिरवी वस्तु का फोटो जोड़ें'
                        : '+ Attach photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleCollateralPhotoChange(e)}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'नोट (वैकल्पिक)' : 'Note (Optional)'}
            </label>
            <input
              type="text"
              placeholder={hi ? 'जैसे: नकद दिया' : 'e.g. Cash given'}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>
        </form>
      </DetentSheetOverlay>

      {/* SHEET 2: Receive / Make Payment */}
      <DetentSheetOverlay
        open={showPaymentSheet && Boolean(actionLoan)}
        onClose={() => setShowPaymentSheet(false)}
        title={
          actionLoan?.direction === 'given'
            ? hi
              ? 'भुगतान लें'
              : 'Receive Payment'
            : hi
              ? 'भुगतान करें'
              : 'Make Payment'
        }
        subtitle={actionLoan?.personName}
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="submit"
            form="byaj-payment-form"
            className="w-full min-h-[48px] rounded-full bg-[var(--debit-green)] text-white font-extrabold text-sm active:scale-95 transition shadow-sm"
          >
            {hi ? 'भुगतान सेव करें' : 'Save Payment'}
          </button>
        }
      >
        {actionLoan && (
          <form id="byaj-payment-form" onSubmit={handleRecordPayment} className="space-y-3 text-xs">
            {activeLoansForSelectedGroup.length > 1 && (
              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">
                  {hi ? 'किस खाते में जमा करना है' : 'Apply Payment To Loan'}
                </label>
                <div className="space-y-1.5">
                  {activeLoansForSelectedGroup.map(({ loan, metrics }, idx) => {
                    const selected = loan.id === actionLoan.id;
                    const monthlyEq = getMonthlyEquivalentRate(
                      metrics.activeRatePct,
                      metrics.activeRatePeriod
                    );
                    return (
                      <button
                        key={loan.id}
                        type="button"
                        onClick={() => setActionLoanId(loan.id)}
                        className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-[var(--brand-tint)] border-[var(--brand-accent)] text-[var(--ink)]'
                            : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink-muted)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-xs block text-[var(--ink)]">
                            #{idx + 1} ·{' '}
                            {formatCleanRateLabel(
                              metrics.activeRatePct,
                              metrics.activeRatePeriod,
                              hi
                            )}
                            {idx === 0 && monthlyEq > 0
                              ? hi
                                ? ' (सबसे अधिक दर)'
                                : ' (Highest Rate)'
                              : ''}
                          </span>
                          <span className="text-[10px] text-[var(--ink-muted)]">
                            {loan.startDate} · {hi ? 'बाकी:' : 'Due:'}{' '}
                            {formatExactINR(metrics.totalDue)}
                          </span>
                        </div>
                        {selected && <Check className="w-4 h-4 text-[var(--debit-green)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'भुगतान राशि (₹)' : 'Payment Amount (₹)'}
                {actionLoanMetrics && (
                  <span className="text-[var(--ink-muted)] font-normal">
                    {' '}
                    ({hi ? 'कुल बाकी' : 'Due'}: {formatExactINR(actionLoanMetrics.totalDue)})
                  </span>
                )}
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder={hi ? 'राशि लिखें' : 'Enter amount'}
                value={paymentAmount}
                onKeyDown={blockNonNumericKeys}
                onChange={(e) => setPaymentAmount(sanitizeAmountInput(e.target.value, 12, 2))}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">
                {hi ? 'राशि समायोजन नियम' : 'Deduction Rule'}
              </label>
              <div className="space-y-1.5">
                {(
                  [
                    {
                      id: 'interest-first' as PaymentAllocation,
                      title: hi ? '1. पहले ब्याज, फिर मूलधन' : '1. Deduct from Interest First',
                      desc: hi
                        ? 'पहले जमा ब्याज घटेगा, बचा पैसा मूलधन से कटेगा।'
                        : 'Clears accrued interest first; remaining reduces principal.',
                    },
                    {
                      id: 'principal-only' as PaymentAllocation,
                      title: hi ? '2. सीधे मूलधन से घटाएं' : '2. Deduct from Principal Directly',
                      desc: hi
                        ? 'सीधे मूलधन कम होगा जिससे आगे का ब्याज घटेगा।'
                        : 'Lowers principal immediately to reduce daily interest.',
                    },
                    {
                      id: 'interest-only' as PaymentAllocation,
                      title: hi ? '3. केवल ब्याज जमा' : '3. Interest-Only Payment',
                      desc: hi
                        ? 'केवल ब्याज में जुड़ेगा, मूलधन वही रहेगा।'
                        : 'Pays toward accrued interest only; principal stays same.',
                    },
                  ] as const
                ).map((rule) => (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => setPaymentAllocation(rule.id)}
                    className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                      paymentAllocation === rule.id
                        ? 'bg-[var(--brand-tint)] border-[var(--brand-accent)] text-[var(--ink)]'
                        : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink-muted)]'
                    }`}
                  >
                    <div>
                      <span className="font-bold text-xs block text-[var(--ink)]">{rule.title}</span>
                      <span className="text-[10px] text-[var(--ink-muted)]">{rule.desc}</span>
                    </div>
                    {paymentAllocation === rule.id && (
                      <Check className="w-4 h-4 text-[var(--debit-green)] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {paymentPreview && parseFloat(paymentAmount) > 0 && (
              <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3 space-y-1.5 font-tabular">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--ink-muted)]">
                    {hi ? 'ब्याज में कटेगा' : 'Applied to Interest'}
                  </span>
                  <span className="font-bold text-[var(--debit-green)]">
                    {formatExactINR(paymentPreview.interestCut)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--ink-muted)]">
                    {hi ? 'मूलधन में कटेगा' : 'Applied to Principal'}
                  </span>
                  <span className="font-bold text-[var(--ink)]">
                    {formatExactINR(paymentPreview.principalCut)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] border-t border-[var(--glass-border)] pt-1">
                  <span className="text-[var(--ink-muted)]">
                    {hi ? 'भुगतान के बाद बाकी' : 'Remaining Due'}
                  </span>
                  <span className="font-bold text-[var(--ink)]">
                    {formatExactINR(paymentPreview.remDue)}
                  </span>
                </div>

                {paymentPreview.remDue > 0 && (
                  <label className="flex items-center gap-2 pt-1 cursor-pointer text-[11px] text-[var(--alert-amber)] font-semibold">
                    <input
                      type="checkbox"
                      checked={paymentWaiveDust}
                      onChange={(e) => setPaymentWaiveDust(e.target.checked)}
                      className="rounded accent-[var(--debit-green)]"
                    />
                    <span>
                      {hi
                        ? `बचे ${formatExactINR(paymentPreview.remDue)} माफ़ कर खाता चुकता करें`
                        : `Waive remaining ${formatExactINR(paymentPreview.remDue)} & settle`}
                    </span>
                  </label>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                  {hi ? 'तारीख' : 'Date'}
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                  {hi ? 'नोट' : 'Note'}
                </label>
                <input
                  type="text"
                  placeholder={hi ? 'नकद / ऑनलाइन' : 'Cash / Online'}
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                />
              </div>
            </div>
          </form>
        )}
      </DetentSheetOverlay>

      {/* SHEET 3: Top Up Principal */}
      <DetentSheetOverlay
        open={showAddPrincipalModal && Boolean(actionLoan)}
        onClose={() => setShowAddPrincipalModal(false)}
        title={hi ? 'मूलधन बढ़ाएं' : 'Top Up Principal'}
        subtitle={actionLoan?.personName}
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="submit"
            form="byaj-topup-form"
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition"
          >
            {hi ? 'मूलधन में जोड़ें' : 'Add to Principal'}
          </button>
        }
      >
        <form id="byaj-topup-form" onSubmit={handleAddPrincipal} className="space-y-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'अतिरिक्त राशि (₹)' : 'Additional Principal (₹)'}
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              placeholder={hi ? 'राशि लिखें' : 'Enter amount'}
              value={additionAmount}
              onKeyDown={blockNonNumericKeys}
              onChange={(e) => setAdditionAmount(sanitizeAmountInput(e.target.value, 12, 2))}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'तारीख' : 'Date'}
              </label>
              <input
                type="date"
                value={additionDate}
                onChange={(e) => setAdditionDate(e.target.value)}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'नोट' : 'Note'}
              </label>
              <input
                type="text"
                placeholder={hi ? 'जैसे: और नकद दिया' : 'e.g. Extra amount'}
                value={additionNote}
                onChange={(e) => setAdditionNote(e.target.value)}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
          </div>
        </form>
      </DetentSheetOverlay>

      {/* SHEET 4: Revise Interest Rate */}
      <DetentSheetOverlay
        open={showReviseRateModal && Boolean(actionLoan)}
        onClose={() => setShowReviseRateModal(false)}
        title={hi ? 'ब्याज दर बदलें' : 'Revise Interest Rate'}
        subtitle={
          hi
            ? 'पिछला ब्याज सुरक्षित रहेगा; नई दर चुनी गई तारीख से लागू होगी।'
            : 'Past interest stays exact; new rate applies from effective date.'
        }
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="submit"
            form="byaj-revise-rate-form"
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition"
          >
            {hi ? 'नई दर लागू करें' : 'Apply New Rate'}
          </button>
        }
      >
        <form id="byaj-revise-rate-form" onSubmit={handleReviseRate} className="space-y-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'किस तारीख से लागू' : 'Effective From Date'}
            </label>
            <input
              type="date"
              required
              value={revEffectiveDate}
              onChange={(e) => setRevEffectiveDate(e.target.value)}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'नई दर (%)' : 'New Rate (%)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={revRatePct}
                onKeyDown={blockNonNumericKeys}
                onChange={(e) => setRevRatePct(sanitizeAmountInput(e.target.value, 3, 2))}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-sm font-bold outline-none"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'अवधि' : 'Period'}
              </label>
              <select
                value={revRatePeriod}
                onChange={(e) => setRevRatePeriod(e.target.value as InterestRatePeriod)}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              >
                <option value="month">{hi ? 'प्रति माह' : 'Per Month'}</option>
                <option value="year">{hi ? 'प्रति साल' : 'Per Year'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRevInterestType('simple')}
              className={`min-h-[40px] rounded-xl text-xs font-semibold transition ${
                revInterestType === 'simple'
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {hi ? 'साधारण ब्याज' : 'Simple Interest'}
            </button>
            <button
              type="button"
              onClick={() => setRevInterestType('compound')}
              className={`min-h-[40px] rounded-xl text-xs font-semibold transition ${
                revInterestType === 'compound'
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {hi ? 'चक्रवृद्धि ब्याज' : 'Compound Interest'}
            </button>
          </div>

          {revInterestType === 'compound' && (
            <div className="grid grid-cols-2 gap-1.5">
              {(['monthly', 'quarterly', 'half-yearly', 'yearly'] as CompoundFrequency[]).map(
                (freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => setRevCompoundFrequency(freq)}
                    className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-semibold transition ${
                      revCompoundFrequency === freq
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {getCompoundFrequencyLabel(freq, hi)}
                  </button>
                )
              )}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'नोट (वैकल्पिक)' : 'Note (Optional)'}
            </label>
            <input
              type="text"
              placeholder={hi ? 'जैसे: आपसी सहमति से नई दर' : 'e.g. Revised rate agreed'}
              value={revNote}
              onChange={(e) => setRevNote(e.target.value)}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
            />
          </div>
        </form>
      </DetentSheetOverlay>

      {/* SHEET 6: Settle & Waive Off Remaining Balance */}
      <DetentSheetOverlay
        open={showSettleModal && Boolean(actionLoan)}
        onClose={() => setShowSettleModal(false)}
        title={hi ? 'खाता चुकता करें' : 'Settle & Close Loan'}
        subtitle={
          hi
            ? 'अंतिम राशि लेकर खाता ₹0 बाकी पर बंद करें।'
            : 'Close loan cleanly at an agreed final amount.'
        }
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="submit"
            form="byaj-settle-form"
            className="w-full min-h-[48px] rounded-full bg-[var(--debit-green)] text-white font-extrabold text-sm active:scale-95 transition"
          >
            {hi ? 'चुकता कर खाता बंद करें' : 'Settle & Mark ₹0 Due'}
          </button>
        }
      >
        {actionLoan &&
          (() => {
            const m = calculateLoanMetrics(actionLoan, settleDate || getTodayIso());
            const agreedNum = Math.max(0, parseFloat(settlePaidAmount) || 0);
            const waivedNum = Math.max(0, Math.round((m.totalDue - agreedNum) * 100) / 100);
            return (
              <form
                id="byaj-settle-form"
                onSubmit={handleConfirmSettle}
                className="space-y-3 text-xs font-tabular"
              >
                <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3 flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">
                    {hi ? `कुल बाकी (${settleDate})` : `Exact Due (${settleDate})`}
                  </span>
                  <span className="font-bold text-[var(--ink)] text-sm">
                    {formatExactINR(m.totalDue)}
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    {hi ? 'अंतिम तय राशि (₹)' : 'Final Agreed Amount (₹)'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={settlePaidAmount}
                    onKeyDown={blockNonNumericKeys}
                    onChange={(e) => setSettlePaidAmount(sanitizeAmountInput(e.target.value, 12, 2))}
                    className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold outline-none"
                  />
                </div>

                <div className="rounded-xl bg-[var(--alert-tint)] border border-[var(--glass-border)] p-3 flex items-center justify-between">
                  <span className="text-[var(--alert-amber)] font-semibold">
                    {hi ? 'छूट / माफ़ राशि' : 'Amount Waived'}
                  </span>
                  <span className="font-bold text-[var(--alert-amber)] text-sm">
                    {formatExactINR(waivedNum)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      {hi ? 'तारीख' : 'Date'}
                    </label>
                    <input
                      type="date"
                      value={settleDate}
                      onChange={(e) => setSettleDate(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      {hi ? 'नोट' : 'Note'}
                    </label>
                    <input
                      type="text"
                      placeholder={hi ? 'अंतिम निपटान' : 'Full & final'}
                      value={settleNote}
                      onChange={(e) => setSettleNote(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    {hi ? 'छूट का कारण' : 'Waiver Category'}
                  </label>
                  <select
                    value={settleWaiverCategory}
                    onChange={(e) => setSettleWaiverCategory(e.target.value as InterestWaiverCategory)}
                    className="w-full min-h-[42px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none"
                  >
                    <option value="discount">{hi ? 'आपसी छूट' : 'Mutual Discount'}</option>
                    <option value="kati">{hi ? 'राउंड-ऑफ छूट' : 'Round-Off Discount'}</option>
                    <option value="dharmada">{hi ? 'दान / धर्मार्थ' : 'Charity Waiver'}</option>
                    <option value="bad_debt">{hi ? 'डूबा खाता' : 'Bad Debt / Loss'}</option>
                  </select>
                </div>
              </form>
            );
          })()}
      </DetentSheetOverlay>

      {/* SHEET 7: Combined Multi-Loan Cascading Payment */}
      <DetentSheetOverlay
        open={showWaterfallSheet && Boolean(selectedGroup)}
        onClose={() => setShowWaterfallSheet(false)}
        title={hi ? 'सभी खातों में एक साथ भुगतान' : 'Combined Loan Payment'}
        subtitle={selectedGroup?.personName}
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="submit"
            form="byaj-waterfall-form"
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition"
          >
            {hi ? 'सभी में भुगतान दर्ज करें' : 'Apply Payment Across Loans'}
          </button>
        }
      >
        <form
          id="byaj-waterfall-form"
          onSubmit={handleWaterfallPayment}
          className="space-y-3 text-xs font-tabular"
        >
          <div className="p-3 rounded-2xl bg-[var(--brand-tint)] text-[var(--ink)] space-y-1">
            <p className="font-bold text-xs">
              {hi ? 'स्वचालित खाता निपटान' : 'Automatic Highest-Rate Priority'}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
              {hi
                ? 'राशि सबसे ज्यादा ब्याज दर वाले खाते में पहले जमा होगी और बची राशि अगले खातों में अपने आप जुड़ेगी।'
                : 'Amount clears the highest interest-rate loan first (interest then principal) and rolls surplus into remaining loans.'}
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'कुल एकमुश्त राशि (₹)' : 'Total Payment Amount (₹)'}
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={waterfallAmount}
              onKeyDown={blockNonNumericKeys}
              onChange={(e) => setWaterfallAmount(sanitizeAmountInput(e.target.value, 12, 2))}
              className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'तारीख' : 'Date'}
              </label>
              <input
                type="date"
                value={waterfallDate}
                onChange={(e) => setWaterfallDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'नोट' : 'Note'}
              </label>
              <input
                type="text"
                placeholder={hi ? 'एकमुश्त जमा' : 'Combined payment'}
                value={waterfallNote}
                onChange={(e) => setWaterfallNote(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
          </div>
        </form>
      </DetentSheetOverlay>

      {/* DIALOGS: Pause & Delete */}
      {isClient &&
        createPortal(
          <>
            <AnimatePresence>
              {showPauseModal && actionLoan && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowPauseModal(false)}
                    className="fixed inset-0 z-40 ios-glass-scrim"
                  />
                  <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={IOS26_SPRING}
                      onClick={(e) => e.stopPropagation()}
                      className="pointer-events-auto w-full max-w-[360px] rounded-[32px] ios-glass-sheet p-5 space-y-4"
                    >
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[var(--alert-amber)]" />
                        <h3 className="text-base font-bold text-[var(--ink)]">
                          {calculateLoanMetrics(actionLoan).isPausedNow
                            ? hi
                              ? 'ब्याज फिर शुरू करें'
                              : 'Resume Interest'
                            : hi
                              ? 'ब्याज रोकें'
                              : 'Pause Interest'}
                        </h3>
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        {calculateLoanMetrics(actionLoan).isPausedNow
                          ? hi
                            ? 'चुनें कि किस तारीख से रोज़ का ब्याज फिर शुरू करना है।'
                            : 'Choose the date from which daily interest starts accruing again.'
                          : hi
                            ? 'चुनें कि किस तारीख से रोज़ का ब्याज ₹0/दिन पर रोकना है।'
                            : 'Choose the date from which daily interest freezes at ₹0/day.'}
                      </p>

                      <form onSubmit={handleConfirmPauseToggle} className="space-y-3 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'प्रभावी तारीख' : 'Effective Date'}
                          </label>
                          <input
                            type="date"
                            required
                            value={pauseDate}
                            onChange={(e) => setPauseDate(e.target.value)}
                            className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setShowPauseModal(false)}
                            className="min-h-[42px] rounded-xl bg-[var(--surface-subtle)] text-[var(--ink)] font-semibold text-xs"
                          >
                            {copy.cancel}
                          </button>
                          <button
                            type="submit"
                            className="min-h-[42px] rounded-xl bg-[var(--alert-amber)] text-slate-950 font-bold text-xs"
                          >
                            {calculateLoanMetrics(actionLoan).isPausedNow
                              ? hi
                                ? 'शुरू करें'
                                : 'Resume'
                              : hi
                                ? 'ब्याज रोकें'
                                : 'Freeze Interest'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                </>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {deleteTargetLoan && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setDeleteTargetLoan(null)}
                    className="fixed inset-0 z-40 ios-glass-scrim"
                  />
                  <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={IOS26_SPRING}
                      onClick={(e) => e.stopPropagation()}
                      className="pointer-events-auto w-full max-w-[360px] rounded-[32px] ios-glass-sheet p-5 space-y-3 text-center"
                    >
                      <h3 className="text-base font-bold text-[var(--ink)]">
                        {hi ? 'यह खाता हटाएं?' : 'Delete This Loan?'}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        {hi
                          ? `${deleteTargetLoan.personName} का ${formatExactINR(deleteTargetLoan.principal)} वाला यह खाता और इसका पूरा इतिहास हमेशा के लिए हट जाएगा।`
                          : `This permanently removes this ${formatExactINR(deleteTargetLoan.principal)} loan for ${deleteTargetLoan.personName} and its history.`}
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setDeleteTargetLoan(null)}
                          className="min-h-[42px] rounded-xl bg-[var(--surface-subtle)] text-[var(--ink)] font-semibold text-xs active:scale-95 transition"
                        >
                          {copy.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteLoan}
                          className="min-h-[42px] rounded-xl bg-[var(--credit-red)] text-white font-bold text-xs active:scale-95 transition shadow-sm"
                        >
                          {copy.deleteLabel}
                        </button>
                      </div>
                    </motion.div>
                  </div>
                </>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </div>
  );
};
