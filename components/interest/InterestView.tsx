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
  MessageSquare,
  Pause,
  Percent,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateLoanMetrics,
  computeFilteredInterestHero,
  computeInterestPortfolioSummary,
  createInterestLoan,
  deleteInterestLoan,
  filterLoansByFinancialYear,
  formatSaikdaRate,
  generateInterestWhatsAppText,
  generatePersonCombinedWhatsAppText,
  getCompoundFrequencyLabel,
  getMonthlyEquivalentRate,
  getTodayIso,
  groupLoansByPerson,
  loadInterestLoans,
  recordLoanPayment,
  reviseLoanRate,
  addLoanPrincipal,
  settleLoanWithWaiver,
  togglePauseInterest,
  capitalizeInterestBahiBadli,
  recordCascadingPersonPayment,
  computeLiveSecondFractionAccrual,
  INTEREST_LOANS_EVENT,
  type CompoundFrequency,
  type InterestLoan,
  type InterestRatePeriod,
  type InterestType,
  type LoanDirection,
  type PaymentAllocation,
  type DayCountConvention,
  type GirviCollateral,
  type InterestWaiverCategory,
} from '@/lib/interest-store';
import { getFinancialYearRange, type FinancialYearId } from '@/lib/fy-session';
import {
  buildInterestStatementPdfBase64,
  buildPromissoryNotePdfBase64,
  buildLegalDemandNoticePdfBase64,
} from '@/lib/pdf-statement';
import {
  formatEscPosLoanReceipt,
  printEscPosViaBluetooth,
} from '@/lib/thermal-printer';
import { saveMediaDataUrlToIdb } from '@/lib/idb-vault';
import { formatINR, getAppCopy, buildSmsUrl } from '@/lib/i18n';
import { formatStealthSafeAmount } from '@/lib/ux-helpers';
import { getStealthModeEnabled } from '@/lib/security';
import { saveAndShareDocument, shareTextNatively } from '@/lib/native-permissions';
import { useBackStack } from '@/hooks/useBackStack';
import { haptics } from '@/utils/haptics';
import {
  IOS26_SPRING,
  SegmentedGlassStrip,
  dispatchIslandToast,
  setSheetDragProgress,
  useModalDepthRegistration,
} from '@/src/components/LiquidGlassSystem';
import {
  computeSheetDragRatio,
  shouldDismissSheetDrag,
} from '@/lib/motion-physics';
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
  businessName?: string;
  upiId?: string;
  onOpenVoice?: () => void;
}

type FilterTab = 'all' | 'given' | 'taken' | 'overdue' | 'settled';

export const InterestView: React.FC<InterestViewProps> = ({
  accounts,
  language = 'en',
  activeFyId = 'all',
  fyLabel,
  onCycleFy,
  businessName = 'Ucred Byaj Khata',
  upiId,
}) => {
  const copy = getAppCopy(language);
  const [loans, setLoans] = useState<InterestLoan[]>(() => loadInterestLoans());
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [selectedPersonKey, setSelectedPersonKey] = useState<string | null>(null);
  const [expandedSlicesLoanId, setExpandedSlicesLoanId] = useState<string | null>(null);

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
  useModalDepthRegistration(
    showAddModal ||
      showPaymentSheet ||
      showWaterfallSheet ||
      showAddPrincipalModal ||
      showReviseRateModal ||
      showPauseModal ||
      showSettleModal ||
      Boolean(deleteTargetLoan)
  );

  // Target loan ID for loan-level modals
  const [actionLoanId, setActionLoanId] = useState<string>('');

  // Form states for New Loan
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newDirection, setNewDirection] = useState<LoanDirection>('given');
  const [newPrincipal, setNewPrincipal] = useState('');
  const [newRatePct, setNewRatePct] = useState('2');
  const [newRatePeriod, setNewRatePeriod] = useState<InterestRatePeriod>('month');
  const [newInterestType, setNewInterestType] = useState<InterestType>('simple');
  const [newCompoundFrequency, setNewCompoundFrequency] =
    useState<CompoundFrequency>('half-yearly');
  const [newDayCountConvention, setNewDayCountConvention] =
    useState<DayCountConvention>('calendar');
  const [newIncludeStartDay, setNewIncludeStartDay] = useState(false);
  const [newMinimumInterestDays, setNewMinimumInterestDays] = useState<number>(0);
  const [newReminderDayOfMonth, setNewReminderDayOfMonth] = useState<string>('');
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

  // Live second fraction tick + midnight rollover watcher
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
        refreshLoans();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [refreshLoans]);

  useEffect(() => {
    const handleSync = () => refreshLoans();
    window.addEventListener(INTEREST_LOANS_EVENT, handleSync);
    return () => window.removeEventListener(INTEREST_LOANS_EVENT, handleSync);
  }, [refreshLoans]);

  const showToast = (msg: string) => {
    dispatchIslandToast({ kind: 'info', title: msg });
  };

  const fyLoans = useMemo(() => {
    if (!activeFyId || activeFyId === 'all') return loans;
    const range = getFinancialYearRange(activeFyId);
    return range ? filterLoansByFinancialYear(loans, range.startIso, range.endIso) : loans;
  }, [loans, activeFyId]);

  const portfolio = useMemo(() => computeInterestPortfolioSummary(fyLoans), [fyLoans]);

  const heroSummary = useMemo(
    () => computeFilteredInterestHero(fyLoans, activeFilter, copy.isHindi),
    [fyLoans, activeFilter, copy.isHindi]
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

  const selectedGroup = useMemo(() => {
    if (!selectedPersonKey) return null;
    return personGroups.find((g) => g.personKey === selectedPersonKey) || null;
  }, [personGroups, selectedPersonKey]);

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

  const openAddLoanModal = (prefillName = '', prefillPhone = '') => {
    setNewName(prefillName);
    setNewPhone(prefillPhone);
    setNewDirection('given');
    setNewPrincipal('');
    setNewRatePct('2');
    setNewRatePeriod('month');
    setNewInterestType('simple');
    setNewCompoundFrequency('half-yearly');
    setNewDayCountConvention('calendar');
    setNewIncludeStartDay(false);
    setNewMinimumInterestDays(0);
    setNewReminderDayOfMonth('');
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
      showToast('Please enter a person name');
      return;
    }
    if (isNaN(principalNum) || principalNum <= 0) {
      showToast('Please enter a valid principal amount');
      return;
    }
    if (isNaN(rateNum) || rateNum < 0) {
      showToast('Please enter a valid interest rate');
      return;
    }

    const parsedRemDay = parseInt(newReminderDayOfMonth, 10);
    const reminderDay =
      !isNaN(parsedRemDay) && parsedRemDay >= 1 && parsedRemDay <= 28
        ? parsedRemDay
        : undefined;

    let collateral: GirviCollateral | undefined = undefined;
    if (
      hasCollateral &&
      (collateralDescription.trim() || parseFloat(collateralEstimatedValue) > 0)
    ) {
      collateral = {
        itemType: collateralItemType || 'gold',
        description: collateralDescription.trim() || 'Pawn / Security Item',
        weightGrams: parseFloat(collateralWeightGrams) || undefined,
        estimatedValue: parseFloat(collateralEstimatedValue) || undefined,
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
      dayCountConvention: newDayCountConvention,
      includeStartDay: newIncludeStartDay,
      minimumInterestDays:
        newMinimumInterestDays > 0 ? newMinimumInterestDays : undefined,
      reminderDayOfMonth: reminderDay,
      girviCollateral: collateral,
      startDate: newStartDate,
      dueDate: newDueDate || undefined,
      note: newNote.trim() || undefined,
    });

    haptics.success();
    setShowAddModal(false);
    showToast(`Added loan for ${created.personName}`);
    setSelectedPersonKey(created.personName.trim().toLowerCase());
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const amountNum = parseFloat(paymentAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      showToast('Please enter a valid payment amount');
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
        ? 'Payment recorded & loan marked Settled'
        : `Recorded payment of ₹${amountNum.toLocaleString('en-IN')}`
    );
  };

  const handleAddPrincipal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const amountNum = parseFloat(additionAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      showToast('Please enter a valid top-up amount');
      return;
    }

    addLoanPrincipal(actionLoan.id, {
      amount: amountNum,
      date: additionDate,
      note: additionNote.trim() || undefined,
    });

    haptics.success();
    setShowAddPrincipalModal(false);
    showToast(`Added ₹${amountNum.toLocaleString('en-IN')} from ${additionDate}`);
  };

  const handleReviseRate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const rateNum = parseFloat(revRatePct);
    if (isNaN(rateNum) || rateNum < 0) {
      showToast('Please enter a valid interest rate');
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
    showToast(`Rate updated to ${rateNum}%/${revRatePeriod} from ${revEffectiveDate}`);
  };

  const handleConfirmPauseToggle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    haptics.tap();
    const updated = togglePauseInterest(actionLoan.id, pauseDate);
    setShowPauseModal(false);
    if (updated?.isPaused) {
      showToast(`Interest paused from ${pauseDate}`);
    } else {
      showToast(`Interest resumed from ${pauseDate}`);
    }
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const paidNum = Math.max(0, parseFloat(settlePaidAmount) || 0);
    settleLoanWithWaiver(actionLoan.id, {
      paidAmount: paidNum,
      allocation: 'interest-first',
      paymentDate: settleDate,
      note: settleNote.trim() || 'Final settlement waiver',
      waiverCategory: settleWaiverCategory,
    });

    haptics.success();
    setShowSettleModal(false);
    showToast('Loan settled cleanly (₹0 due)');
  };

  const handleBahiBadli = (loanId: string) => {
    haptics.tap();
    const updated = capitalizeInterestBahiBadli(
      loanId,
      getTodayIso(),
      copy.isHindi
        ? 'बही बदली (ब्याज मूलधन में जोड़ा गया)'
        : 'Bahi Badli (Interest Capitalized)'
    );
    if (updated) {
      showToast(
        copy.isHindi
          ? 'बही बदली पूरी हुई: नया मूलधन अपडेट हो गया'
          : 'Bahi Badli applied: Principal updated'
      );
      refreshLoans();
    }
  };

  const handleWaterfallPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup) return;
    const amountNum = parseFloat(waterfallAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      showToast('Please enter a valid amount');
      return;
    }
    const result = recordCascadingPersonPayment(selectedGroup.personName, 'default-business', {
      amount: amountNum,
      paymentDate: waterfallDate,
      note: waterfallNote.trim() || undefined,
    });
    haptics.success();
    setShowWaterfallSheet(false);
    showToast(
      `Paid ₹${amountNum.toLocaleString('en-IN')} across ${result.appliedBreakdown.length} loans`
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
      showToast('Could not generate promissory note');
      return;
    }
    const res = await saveAndShareDocument({
      fileName: `ucred-iqrarnama-${loan.personName.toLowerCase().replace(/[^a-z0-9]/g, '-')}.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: 'Iqrarnama / Promissory Note',
      text: `Promissory note for loan taken by ${loan.personName}`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success
        ? 'Iqrarnama PDF saved & ready'
        : res.error || 'Failed to save PDF',
    });
  };

  const handleExportLegalNotice = async (loan: InterestLoan) => {
    haptics.tap();
    const metrics = calculateLoanMetrics(loan);
    const base64 = buildLegalDemandNoticePdfBase64({
      senderBusinessName: businessName,
      recipientName: loan.personName,
      recipientPhone: loan.personPhone,
      principalOrInvoiceDue: metrics.currentPrincipal,
      interestDue: metrics.netInterestDue,
      totalDue: metrics.totalDue,
      dueSinceDate: loan.startDate,
      referenceSummary: `Interest-bearing loan started on ${loan.startDate} with principal ₹${metrics.currentPrincipal.toLocaleString('en-IN')}`,
      noticeDays: 15,
      generatedDate: getTodayIso(),
    });
    if (!base64) {
      showToast('Could not generate legal notice');
      return;
    }
    const res = await saveAndShareDocument({
      fileName: `ucred-legal-notice-${loan.personName.toLowerCase().replace(/[^a-z0-9]/g, '-')}.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: 'Legal Demand Notice',
      text: `15-day statutory demand notice for ${loan.personName}`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success
        ? 'Legal Demand Notice saved'
        : res.error || 'Failed to save PDF',
    });
  };

  const handlePrintThermalReceipt = async (loan: InterestLoan) => {
    haptics.tap();
    try {
      const bytes = formatEscPosLoanReceipt(loan, businessName, getTodayIso());
      await printEscPosViaBluetooth(bytes);
      dispatchIslandToast({
        kind: 'added',
        title: copy.isHindi ? 'थर्मल पर्ची प्रिंट हो गई' : 'Thermal receipt printed successfully',
      });
    } catch (err) {
      dispatchIslandToast({
        kind: 'error',
        title: err instanceof Error ? err.message : 'Could not connect to thermal printer',
      });
    }
  };

  const handleCollateralPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const idbRef = await saveMediaDataUrlToIdb(dataUrl);
      setCollateralPhotoUri(idbRef);
      showToast('Girvi photo attached');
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
    showToast('Loan deleted');
  };

  const shareText = (text: string, phone?: string) => {
    haptics.tap();
    const cleanPhone = (phone || '').replace(/\D/g, '');
    const phoneParam = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const url = phoneParam
      ? `https://wa.me/${phoneParam}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    void shareTextNatively({
      title: 'Interest Statement',
      text,
      fallbackUrl: url,
    });
  };

  const handleExportInterestPdf = async (targetLoans: InterestLoan[], titleSlug: string, titleOverride?: string) => {
    haptics.tap();
    if (targetLoans.length === 0) {
      showToast(copy.isHindi ? 'कोई ब्याज खाता नहीं मिला' : 'No interest loans to export');
      return;
    }
    const todayIso = getTodayIso();
    const base64 = buildInterestStatementPdfBase64({
      businessName,
      upiId,
      loans: targetLoans,
      fyLabel: fyLabel || 'All Time',
      refDateIso: todayIso,
      titleOverride,
    });
    if (!base64) {
      showToast('Could not generate PDF statement');
      return;
    }
    const cleanSlug = titleSlug.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'byaj';
    const res = await saveAndShareDocument({
      fileName: `ucred-${cleanSlug}-interest-statement.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: titleOverride || 'Byaj Khata Interest Statement',
      text: `Standard interest statement (${fyLabel || 'All Time'})`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success
        ? copy.isHindi
          ? 'स्टैंडर्ड PDF डाउनलोड हो गई'
          : 'Standard PDF statement saved'
        : res.error || 'Could not export PDF statement',
    });
  };

  const activeLoansForSelectedGroup = useMemo(() => {
    if (!selectedGroup) return [];
    return selectedGroup.loans.filter((item) => !item.metrics.isSettled);
  }, [selectedGroup]);

  return (
    <div className="w-full max-w-[480px] mx-auto min-h-0 flex-1 flex flex-col relative px-1 pt-2 pb-32 text-[var(--ink)]">
      {/* DETAIL VIEW: Person Multi-Loan Hub */}
      {selectedGroup ? (
        <motion.div
          key="person-detail"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="space-y-4 pb-6"
        >
          {/* Top Bar */}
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
              <span>All People</span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  openAddLoanModal(selectedGroup.personName, selectedGroup.personPhone || '');
                }}
                className="min-h-[40px] inline-flex items-center gap-1 px-3.5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold tactile-key-primary active:scale-[0.965] transition"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Add Loan</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleExportInterestPdf(
                    selectedGroup.loans.map((item) => item.loan),
                    selectedGroup.personName,
                    `${selectedGroup.personName} Interest Statement`
                  )
                }
                aria-label="Download PDF Statement"
                className="w-10 h-10 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
                title="Download PDF Statement"
              >
                <FileText className="w-4 h-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() =>
                  shareText(
                    generatePersonCombinedWhatsAppText(selectedGroup),
                    selectedGroup.personPhone
                  )
                }
                aria-label="Share Combined Statement"
                className="w-10 h-10 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
                title="Share Combined Statement"
              >
                <Share2 className="w-4 h-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>

          {/* Person Header */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold tracking-tight text-[var(--ink)] truncate">
                {selectedGroup.personName}
              </h1>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                {selectedGroup.loans.length}{' '}
                {selectedGroup.loans.length === 1 ? 'loan' : 'loans'}
                {selectedGroup.personPhone ? ` · ${selectedGroup.personPhone}` : ''}
              </p>
            </div>
            <span
              className={`text-xs font-bold shrink-0 px-2.5 py-1 rounded-full ${
                selectedGroup.givenDue > 0 && selectedGroup.takenDue > 0
                  ? 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                  : selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0
                    ? 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                    : 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
              }`}
            >
              {selectedGroup.givenDue > 0 && selectedGroup.takenDue > 0
                ? 'Mixed'
                : selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0
                  ? 'You Borrowed'
                  : 'You Lent'}
            </span>
          </div>

          {/* Person Combined Summary Card */}
          {(() => {
            const isPureBorrow = selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0;
            const isMixed = selectedGroup.takenDue > 0 && selectedGroup.givenDue > 0;
            const netInterestTone = isPureBorrow
              ? 'text-[var(--credit-red)]'
              : isMixed && selectedGroup.takenDue > selectedGroup.givenDue
                ? 'text-[var(--credit-red)]'
                : 'text-[var(--debit-green)]';
            const netDueDir = Math.round((selectedGroup.givenDue - selectedGroup.takenDue) * 100) / 100;
            return (
              <div className="rounded-[24px] ios27-ceramic-tile p-4 space-y-3 font-tabular">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] border-b border-[var(--glass-border)] pb-2.5">
                  <span>Total Principal</span>
                  <span className="font-semibold text-[var(--ink)] truncate">
                    ₹{selectedGroup.totalPrincipal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs border-b border-[var(--glass-border)] pb-2.5">
                  <span className="text-[var(--ink-muted)]">
                    {isPureBorrow ? 'Interest Payable' : 'Live Interest Accrued'}
                  </span>
                  <span className={`font-semibold truncate ${netInterestTone}`}>
                    {isPureBorrow ? '-' : '+'}₹{selectedGroup.totalLiveInterest.toLocaleString('en-IN')}
                  </span>
                </div>

                {isMixed && (
                  <div className="grid grid-cols-2 gap-2 text-[11px] border-b border-[var(--glass-border)] pb-2.5">
                    <div className="min-w-0">
                      <span className="text-[var(--ink-muted)] block">Lent (Get)</span>
                      <span className="font-bold text-[var(--debit-green)] truncate block">
                        +₹{selectedGroup.givenDue.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="min-w-0 text-right">
                      <span className="text-[var(--ink-muted)] block">Borrowed (Owe)</span>
                      <span className="font-bold text-[var(--credit-red)] truncate block">
                        -₹{selectedGroup.takenDue.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex items-baseline justify-between gap-2 pt-1">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block">
                      {isMixed
                        ? netDueDir >= 0
                          ? 'Net Receivable'
                          : 'Net Payable'
                        : isPureBorrow
                          ? 'Total Payable (Owe)'
                          : 'Total Receivable (Get)'}
                    </span>
                    <span className={`text-[11px] font-semibold block truncate ${netInterestTone}`}>
                      {selectedGroup.isAllSettled
                        ? 'All loans settled'
                        : selectedGroup.isAllPaused
                          ? 'Interest paused'
                          : `${isPureBorrow ? '-' : '+'}${formatINR(selectedGroup.totalDailyRate)}/day across active loans`}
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
                    ₹{(isMixed ? Math.abs(netDueDir) : selectedGroup.totalDue).toLocaleString('en-IN')}
                  </span>
                </div>

                {activeLoansForSelectedGroup.length > 0 && (
                  <div className="space-y-2">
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
                        {isPureBorrow ? 'Make Payment' : 'Receive Payment'}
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
                        <span>Pay All Waterfall (Auto-settles highest rate first)</span>
                      </button>
                    )}

                    {selectedGroup.personPhone && (
                      <a
                        href={buildSmsUrl(
                          selectedGroup.personPhone,
                          `Ucred: Dear ${selectedGroup.personName}, your current balance with ${businessName} is ₹${Math.round(selectedGroup.totalDue).toLocaleString('en-IN')}. Please contact for settlement details.`
                        )}
                        className="w-full min-h-[36px] rounded-xl bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Send Offline SMS (बिना इंटरनेट SMS भेजें)</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Individual Active & Settled Loan Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wider">
                Individual Loans ({selectedGroup.loans.length})
              </h2>
            </div>

            {selectedGroup.loans.map(({ loan, metrics }, idx) => {
              const isGiven = loan.direction === 'given';
              const showSlices = expandedSlicesLoanId === loan.id;

              return (
                <div
                  key={loan.id}
                  className="rounded-[22px] ios27-ceramic-tile p-4 space-y-3 font-tabular"
                >
                  {/* Loan Tranche Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-bold text-[var(--ink)]">Loan #{idx + 1}</span>
                        <span className="text-[var(--ink-muted)]">·</span>
                        <span
                          className={`font-semibold ${
                            isGiven ? 'text-[var(--debit-green)]' : 'text-[var(--credit-red)]'
                          }`}
                        >
                          {isGiven ? 'Lent' : 'Borrowed'}
                        </span>
                        {metrics.isPausedNow && !metrics.isSettled && (
                          <>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <span className="text-[var(--alert-amber)] font-semibold">Paused</span>
                          </>
                        )}
                        {metrics.isOverdue && (
                          <>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <span className="text-[var(--credit-red)] font-semibold">Overdue</span>
                          </>
                        )}
                        {metrics.isSettled && (
                          <>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <span className="text-[var(--debit-green)] font-semibold">Settled (₹0)</span>
                          </>
                        )}
                        {loan.dayCountConvention === 'mahajani_30' && (
                          <>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <span className="text-[var(--brand)] font-semibold">30/360 Mahajani</span>
                          </>
                        )}
                        {loan.includeStartDay && (
                          <>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <span className="text-[var(--ink-muted)] font-medium">Day-0 Incl.</span>
                          </>
                        )}
                        {loan.minimumInterestDays && (
                          <>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <span className="text-[var(--ink-muted)] font-medium">Min {loan.minimumInterestDays}d</span>
                          </>
                        )}
                        {loan.isBahiBadli && (
                          <>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <span className="text-[var(--debit-green)] font-bold">बही बदली (Rolled)</span>
                          </>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        Started {loan.startDate} · {metrics.daysElapsed}d ·{' '}
                        {formatSaikdaRate(metrics.activeRatePct, metrics.activeRatePeriod, copy.isHindi)}{' '}
                        (
                        {metrics.activeInterestType === 'compound'
                          ? getCompoundFrequencyLabel(metrics.activeCompoundFrequency, copy.isHindi)
                          : copy.isHindi
                            ? 'साधारण'
                            : 'Simple'}
                        )
                      </p>
                      {loan.note && (
                        <p className="text-[11px] text-[var(--ink-muted)] italic break-words">{loan.note}</p>
                      )}
                      {loan.girviCollateral && (
                        <div className="mt-1.5 p-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-bold text-[var(--ink)] block">
                              Girvi: {loan.girviCollateral.itemType.toUpperCase()} · {loan.girviCollateral.description}
                            </span>
                            <span className="text-[10px] text-[var(--ink-muted)]">
                              {loan.girviCollateral.weightGrams ? `${loan.girviCollateral.weightGrams}g` : ''}
                              {loan.girviCollateral.estimatedValue ? ` · Est. ₹${loan.girviCollateral.estimatedValue.toLocaleString('en-IN')}` : ''}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--alert-tint)] text-[var(--alert-amber)]">
                            Secured
                          </span>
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
                            `${loan.personName} · Loan #${idx + 1}`
                          )
                        }
                        aria-label="Download Loan PDF"
                        className="min-w-[38px] min-h-[38px] rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                        title="Download Loan PDF"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          shareText(generateInterestWhatsAppText(loan), loan.personPhone)
                        }
                        aria-label="Share Loan Statement"
                        className="min-w-[38px] min-h-[38px] rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                        title="Share Loan Statement"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetLoan(loan)}
                        aria-label="Delete Loan"
                        className="min-w-[38px] min-h-[38px] rounded-full bg-[var(--credit-tint)] text-[var(--credit-red)] flex items-center justify-center active:scale-95 transition"
                        title="Delete Loan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* 3-Metric Row */}
                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="text-[10px] text-[var(--ink-muted)] block">Principal</span>
                      <span className="font-bold text-[var(--ink)] truncate block">
                        ₹{metrics.currentPrincipal.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-[var(--ink-muted)] block">
                        {isGiven ? 'Interest Earn' : 'Interest Payable'}
                      </span>
                      <span
                        className={`font-bold truncate block ${
                          isGiven ? 'text-[var(--debit-green)]' : 'text-[var(--credit-red)]'
                        }`}
                      >
                        {isGiven ? '+' : '-'}₹{metrics.netInterestDue.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="min-w-0 text-right">
                      <span className="text-[10px] text-[var(--ink-muted)] block">
                        {isGiven ? 'Total Get' : 'Total Owe'}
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
                        ₹{metrics.totalDue.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Date-Slice Toggle */}
                  {metrics.slices.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSlicesLoanId(showSlices ? null : loan.id)
                        }
                        className="w-full min-h-[36px] flex items-center justify-between text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] py-1 transition"
                      >
                        <span>
                          Date-Slice Breakdown ({metrics.slices.length}{' '}
                          {metrics.slices.length === 1 ? 'period' : 'periods'})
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
                                <span>({sl.days}d)</span>
                                {sl.isCompoundRollover && (
                                  <span className="ml-1.5 text-[10px] font-bold text-[var(--alert-amber)]">
                                    · Cycle Rollover
                                  </span>
                                )}
                                <div className="text-[10px]">
                                  {sl.isPaused
                                    ? 'Paused (₹0/day)'
                                    : `Base ₹${(sl.compoundedBase ?? sl.principal).toLocaleString('en-IN')} @ ${sl.ratePct}%/${sl.ratePeriod}`}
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
                                {isGiven ? '+' : '-'}₹{sl.interestAccrued.toLocaleString('en-IN')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Per-Loan Controls */}
                  {!metrics.isSettled && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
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
                        <span className="truncate">{isGiven ? 'Receive Payment' : 'Make Payment'}</span>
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
                        <span className="truncate">Top Up Principal</span>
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
                        <span>Revise Rate</span>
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
                              <span>Resume</span>
                            </>
                          ) : (
                            <>
                              <Pause className="w-3 h-3 shrink-0" />
                              <span>Pause</span>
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
                          <span>Settle</span>
                        </button>
                      </div>

                      {/* Bahi Badli & Legal Tools Row */}
                      <div className="col-span-2 pt-1 border-t border-[var(--glass-border)] grid grid-cols-4 gap-1.5">
                        {metrics.netInterestDue > 0 && !metrics.isSettled ? (
                          <button
                            type="button"
                            onClick={() => handleBahiBadli(loan.id)}
                            className="min-h-[36px] rounded-xl bg-[var(--brand-tint)] text-[var(--ink)] font-semibold text-[10px] flex items-center justify-center gap-1 active:scale-95 transition"
                            title="बही बदली (ब्याज मूलधन में जोड़ें)"
                          >
                            <RefreshCw className="w-3 h-3 text-[var(--brand)] shrink-0" />
                            <span className="truncate">बही बदली</span>
                          </button>
                        ) : (
                          <div />
                        )}

                        <button
                          type="button"
                          onClick={() => void handlePrintThermalReceipt(loan)}
                          className="min-h-[36px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[10px] flex items-center justify-center gap-1 active:scale-95 transition"
                          title="Print 58mm POS receipt over Bluetooth"
                        >
                          <Printer className="w-3 h-3 shrink-0" />
                          <span className="truncate">58mm</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleExportPromissoryNote(loan)}
                          className="min-h-[36px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[10px] flex items-center justify-center gap-1 active:scale-95 transition"
                          title="Promissory Note (इकरारनामा) PDF"
                        >
                          <FileSignature className="w-3 h-3 shrink-0" />
                          <span className="truncate">इकरारनामा</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleExportLegalNotice(loan)}
                          className="min-h-[36px] rounded-xl bg-[var(--credit-tint)] text-[var(--credit-red)] font-semibold text-[10px] flex items-center justify-center gap-1 active:scale-95 transition"
                          title="15-day statutory legal demand notice"
                        >
                          <Scale className="w-3 h-3 shrink-0" />
                          <span className="truncate">Notice</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Loan Event History */}
                  {((loan.payments && loan.payments.length > 0) ||
                    (loan.principalAdditions && loan.principalAdditions.length > 0) ||
                    (loan.rateRevisions && loan.rateRevisions.length > 0) ||
                    (loan.waivers && loan.waivers.length > 0)) && (
                    <div className="pt-2 border-t border-[var(--glass-border)] space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Activity History
                      </p>
                      {(loan.payments || []).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]"
                        >
                          <div className="min-w-0">
                            <span className="text-[var(--ink)] font-medium">Payment</span>{' '}
                            <span>({p.paymentDate})</span>
                            <div className="text-[10px]">
                              {p.interestDeducted > 0 &&
                                `Interest: ₹${p.interestDeducted.toLocaleString('en-IN')}`}
                              {p.interestDeducted > 0 && p.principalDeducted > 0 && ' · '}
                              {p.principalDeducted > 0 &&
                                `Principal: ₹${p.principalDeducted.toLocaleString('en-IN')}`}
                            </div>
                          </div>
                          <span className="font-bold text-[var(--debit-green)] shrink-0">
                            -₹{p.amount.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}

                      {(loan.principalAdditions || []).map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]"
                        >
                          <div className="min-w-0">
                            <span className="text-[var(--ink)] font-medium">Top Up</span>{' '}
                            <span>({a.date})</span>
                            {a.note && <div className="text-[10px] italic truncate">{a.note}</div>}
                          </div>
                          <span className="font-bold text-[var(--credit-red)] shrink-0">
                            +₹{a.amount.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}

                      {(loan.rateRevisions || []).map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]"
                        >
                          <span>Rate revised from {r.effectiveDate}</span>
                          <span className="font-semibold text-[var(--ink)] shrink-0">
                            {r.ratePct}%/{r.ratePeriod} ({r.interestType})
                          </span>
                        </div>
                      ))}

                      {(loan.waivers || []).map((w) => (
                        <div
                          key={w.id}
                          className="flex items-center justify-between gap-2 text-[11px] text-[var(--alert-amber)]"
                        >
                          <span>Waived off on {w.date}</span>
                          <span className="font-bold shrink-0">
                            -₹{w.totalWaived.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>
      ) : (
        /* PORTFOLIO VIEW: Top Summary Dashboard + Filter Pills + Person Cards */
        <motion.div
          key="portfolio-list"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="space-y-3"
        >
          {/* Top Header Row with FY Chip, PDF Export & Add Button */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold tracking-tight text-[var(--ink)] truncate">
                  {copy.isHindi ? 'ब्याज खाता' : 'Interest Book'}
                </h1>
                {fyLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onCycleFy?.();
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] whitespace-nowrap shrink-0 active:scale-95 transition"
                    title="Switch Financial Year"
                  >
                    {fyLabel}
                  </button>
                )}
              </div>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                {copy.isHindi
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
                    'all-byaj',
                    `Byaj Khata Statement (${fyLabel || 'All Time'})`
                  )
                }
                aria-label="Export Byaj PDF Statement"
                title="Export Standard PDF Statement"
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
                <span>{copy.isHindi ? 'जोड़ें' : 'Add Loan'}</span>
              </motion.button>
            </div>
          </div>

          {/* Filter-Adaptive Portfolio Hero Card (Strict Lend Green vs Borrow Coral Red Separation) */}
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

            {heroSummary.dailyRateAmount > 0 && (
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[var(--glass-border)]">
                <span className="text-[var(--ink-muted)] font-medium">
                  {copy.isHindi ? 'दैनिक ब्याज दर' : 'Daily Interest Accrual'}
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
                  {formatINR(heroSummary.dailyRateAmount)}/{copy.isHindi ? 'दिन' : 'day'}
                </span>
              </div>
            )}
          </div>

          {/* Filter Pills */}
          <SegmentedGlassStrip
            ariaLabel="Filter interest ledger"
            items={[
              { id: 'all', label: copy.all },
              { id: 'given', label: copy.isHindi ? 'दिया (लेना है)' : 'Given (Lent)' },
              { id: 'taken', label: copy.isHindi ? 'लिया (देना है)' : 'Taken (Borrowed)' },
              { id: 'overdue', label: copy.overdue },
              { id: 'settled', label: copy.settled },
            ]}
            activeId={activeFilter}
            onSelect={(id) => setActiveFilter(id as FilterTab)}
            layoutId="interestFilterPill"
            variant="pills"
            scrollMask
          />

          {/* Person Cards List (Swipe Right = Payment, Swipe Left = Settle/Delete) */}
          <SmoothListContainer className="space-y-2">
            {filteredGroups.length === 0 ? (
              <SmoothListItem key="interest-empty">
                <div className="rounded-[22px] ios-liquid-glass-regular p-6 text-center space-y-2">
                  <Percent className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-50" strokeWidth={1.6} />
                  <p className="text-xs font-semibold text-[var(--ink)]">No interest loans found</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Tap &ldquo;Add Loan&rdquo; to track money given or taken with exact daily interest.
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
                      formatSaikdaRate(metrics.activeRatePct, metrics.activeRatePeriod, copy.isHindi)
                    )
                  )
                ).join(' · ');

                return (
                  <SmoothListItem key={group.personKey}>
                    <SwipeActionRow
                      rightLabel={isPureBorrow ? 'Pay' : 'Receive'}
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
                      leftLabel={group.isAllSettled ? 'Delete' : 'Settle'}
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
                        onClick={() => {
                          haptics.tap();
                          setSelectedPersonKey(group.personKey);
                        }}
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
                                ? 'Mixed'
                                : isPureBorrow
                                  ? 'Borrowed (Owe)'
                                  : 'Lent (Get)'}
                            </span>
                            {group.loans.length > 1 && (
                              <>
                                <span className="text-[var(--ink-muted)]">·</span>
                                <span className="text-[var(--ink-muted)] font-medium">
                                  {group.loans.length} loans
                                </span>
                              </>
                            )}
                            {group.isAllPaused && (
                              <>
                                <span className="text-[var(--ink-muted)]">·</span>
                                <span className="text-[var(--alert-amber)] font-semibold">Paused</span>
                              </>
                            )}
                            {group.overdueCount > 0 && (
                              <>
                                <span className="text-[var(--ink-muted)]">·</span>
                                <span className="text-[var(--credit-red)] font-semibold">Overdue</span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] truncate">
                            <span className="shrink-0">₹{group.totalPrincipal.toLocaleString('en-IN')}</span>
                            <span>·</span>
                            <span className="truncate">{rateLabels}</span>
                            <span>·</span>
                            <span
                              className={`shrink-0 font-semibold ${
                                isPureBorrow ? 'text-[var(--credit-red)]' : 'text-[var(--debit-green)]'
                              }`}
                            >
                              {isPureBorrow ? '-' : '+'}
                              {formatINR(group.totalDailyRate)}/d
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-medium text-[var(--ink-muted)] block">
                            {group.isAllSettled
                              ? 'Settled'
                              : isPureBorrow
                                ? 'You Owe'
                                : isMixed
                                  ? 'Combined'
                                  : 'You Get'}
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
                              value={group.totalDue}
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

      {isClient &&
        createPortal(
          <>
            {/* MODAL 1: Add New Interest Loan */}
            <AnimatePresence>
              {showAddModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="fixed inset-0 z-40 ios-glass-scrim"
            />
            <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 100 }}
                transition={IOS26_SPRING}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.12, bottom: 0.42 }}
                onDrag={(_, info) =>
                  setSheetDragProgress(computeSheetDragRatio(info.offset.y))
                }
                onDragEnd={(_, info) => {
                  setSheetDragProgress(0);
                  if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                    haptics.swipe();
                    setShowAddModal(false);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[440px] rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet p-5 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto ios-bounce-scroll no-scrollbar"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35 mx-auto -mt-1" />
              <div className="flex items-center justify-between pb-1 border-b border-[var(--glass-border)]">
                <h2 className="font-display text-base font-bold text-[var(--ink)]">Add Interest Loan</h2>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateLoan} className="space-y-3 text-xs">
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
                    <span>I Gave (Lent)</span>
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
                    <span>I Took (Borrowed)</span>
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    Person Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Naitik"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  />
                  {accounts.length > 0 && !newName && (
                    <div className="flex items-center gap-1.5 mt-1.5 overflow-x-auto no-scrollbar">
                      <span className="text-[10px] text-[var(--ink-muted)] shrink-0">Quick pick:</span>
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
                    Mobile Number (Optional)
                  </label>
                  <input
                    type="tel"
                    placeholder="10-digit mobile number"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    Principal Amount (₹)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    required
                    min="1"
                    step="any"
                    placeholder="e.g. 100000"
                    value={newPrincipal}
                    onChange={(e) => setNewPrincipal(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      Rate (%)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      required
                      min="0"
                      step="0.01"
                      placeholder="e.g. 2"
                      value={newRatePct}
                      onChange={(e) => setNewRatePct(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-bold outline-none focus:ring-2 focus:ring-[var(--brand)]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      Period
                    </label>
                    <select
                      value={newRatePeriod}
                      onChange={(e) => setNewRatePeriod(e.target.value as InterestRatePeriod)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none"
                    >
                      <option value="month">Per Month (% monthly)</option>
                      <option value="year">Per Year (% yearly)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    Interest Mode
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
                      Simple Interest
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
                      Compound Interest
                    </button>
                  </div>
                </div>

                {newInterestType === 'compound' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      Compound Rollover Cycle (चक्रवृद्धि पलटी)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        ['monthly', 'quarterly', 'half-yearly', 'yearly'] as CompoundFrequency[]
                      ).map((freq) => (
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
                          {getCompoundFrequencyLabel(freq, copy.isHindi)}
                        </button>
                      ))}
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
                      const monthlyAmt =
                        newRatePeriod === 'month' ? (p * r) / 100 : (p * r) / 100 / 12;
                      return `${formatSaikdaRate(r, newRatePeriod, copy.isHindi)} · Approx ₹${Math.round(monthlyAmt).toLocaleString('en-IN')}/month ${newDirection === 'given' ? 'earned' : 'payable'}`;
                    })()}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      Start Date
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
                      Due Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={newDueDate}
                      onChange={(e) => setNewDueDate(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Day Count & Desi Mahajani Conventions */}
                <div className="p-3 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[var(--ink)]">
                      Day Count / गणना नियम
                    </span>
                    <span className="text-[10px] text-[var(--ink-muted)]">
                      {newDayCountConvention === 'mahajani_30' ? '30/360 महाजनी' : 'Exact Calendar'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNewDayCountConvention('calendar')}
                      className={`min-h-[36px] rounded-xl text-[11px] font-semibold transition ${
                        newDayCountConvention === 'calendar'
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                      }`}
                    >
                      Calendar (365d)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewDayCountConvention('mahajani_30')}
                      className={`min-h-[36px] rounded-xl text-[11px] font-semibold transition ${
                        newDayCountConvention === 'mahajani_30'
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                      }`}
                    >
                      Mahajani (30d/mo)
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-[var(--ink)] font-medium">
                      <input
                        type="checkbox"
                        checked={newIncludeStartDay}
                        onChange={(e) => setNewIncludeStartDay(e.target.checked)}
                        className="rounded accent-[var(--brand)]"
                      />
                      <span>Include Day-0 (पहला दिन)</span>
                    </label>

                    <div className="min-w-0">
                      <select
                        value={newMinimumInterestDays}
                        onChange={(e) => setNewMinimumInterestDays(parseInt(e.target.value, 10))}
                        className="w-full min-h-[34px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2 text-[10px] font-semibold text-[var(--ink)] outline-none"
                      >
                        <option value={0}>No Minimum Days</option>
                        <option value={15}>Min 15 Days Floor (कट्टी)</option>
                        <option value={30}>Min 30 Days (1 Month Floor)</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-1">
                    <label className="block text-[10px] font-semibold text-[var(--ink-muted)] mb-1">
                      Monthly Reminder Day (1–28)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="28"
                      placeholder="e.g. 5 (Send reminder on 5th of every month)"
                      value={newReminderDayOfMonth}
                      onChange={(e) => setNewReminderDayOfMonth(e.target.value)}
                      className="w-full min-h-[36px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Girvi / Collateral Security Toggle */}
                <div className="p-3 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-[11px] font-bold text-[var(--ink)] flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-[var(--alert-amber)]" />
                      <span>Girvi / Collateral Security (गिरवी वस्तु)</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={hasCollateral}
                      onChange={(e) => setHasCollateral(e.target.checked)}
                      className="rounded accent-[var(--alert-amber)]"
                    />
                  </label>

                  {hasCollateral && (
                    <div className="space-y-2 pt-1 border-t border-[var(--glass-border)]">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={collateralItemType}
                          onChange={(e) => setCollateralItemType(e.target.value)}
                          className="min-h-[36px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2 text-[11px] text-[var(--ink)] font-semibold outline-none"
                        >
                          <option value="gold">Gold (सोना)</option>
                          <option value="silver">Silver (चांदी)</option>
                          <option value="property">Land / Property</option>
                          <option value="vehicle">Vehicle (गाड़ी)</option>
                          <option value="documents">Stamp / Cheque</option>
                          <option value="other">Other</option>
                        </select>

                        <input
                          type="number"
                          placeholder="Weight (grams)"
                          value={collateralWeightGrams}
                          onChange={(e) => setCollateralWeightGrams(e.target.value)}
                          className="min-h-[36px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Item Description (e.g. 2 Bangles)"
                          value={collateralDescription}
                          onChange={(e) => setCollateralDescription(e.target.value)}
                          className="min-h-[36px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] outline-none"
                        />
                        <input
                          type="number"
                          placeholder="Est. Value (₹)"
                          value={collateralEstimatedValue}
                          onChange={(e) => setCollateralEstimatedValue(e.target.value)}
                          className="min-h-[36px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] font-bold outline-none"
                        />
                      </div>

                      <label className="min-h-[34px] rounded-xl bg-[var(--glass-bg)] border border-dashed border-[var(--glass-border)] px-3 text-[10px] text-[var(--ink-muted)] flex items-center justify-center gap-1.5 cursor-pointer">
                        <span>{collateralPhotoUri ? 'Photo Attached ✓' : '+ Attach Collateral Photo'}</span>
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
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Home repair, cash given"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition mt-2"
                >
                  Create Interest Loan
                </button>
              </form>
            </motion.div>
          </div>
          </>
        )}
      </AnimatePresence>

      {/* MODAL 2: Smart Receive / Make Payment (Multi-Loan Selector + 3-Way Allocation) */}
      <AnimatePresence>
        {showPaymentSheet && actionLoan && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPaymentSheet(false)}
              className="fixed inset-0 z-40 ios-glass-scrim"
            />
            <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 100 }}
                transition={IOS26_SPRING}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.12, bottom: 0.42 }}
                onDrag={(_, info) =>
                  setSheetDragProgress(computeSheetDragRatio(info.offset.y))
                }
                onDragEnd={(_, info) => {
                  setSheetDragProgress(0);
                  if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                    haptics.swipe();
                    setShowPaymentSheet(false);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[440px] rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet p-5 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto ios-bounce-scroll no-scrollbar"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35 mx-auto -mt-1" />
              <div className="flex items-center justify-between pb-1 border-b border-[var(--glass-border)]">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-[var(--ink)]">
                    {actionLoan.direction === 'given' ? 'Receive Payment' : 'Make Payment'}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] truncate">{actionLoan.personName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPaymentSheet(false)}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
                {/* Multi-Loan Selector (Highest Interest Rate First by default) */}
                {activeLoansForSelectedGroup.length > 1 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">
                      Apply Payment To Loan (Highest Rate First)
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
                                Loan #{idx + 1} · {metrics.activeRatePct}%/{metrics.activeRatePeriod}
                                {idx === 0 && monthlyEq > 0 ? ' (Highest Rate)' : ''}
                              </span>
                              <span className="text-[10px] text-[var(--ink-muted)]">
                                Started {loan.startDate} · Due: ₹
                                {metrics.totalDue.toLocaleString('en-IN')}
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
                    Payment Amount (₹)
                    {actionLoanMetrics && (
                      <span className="text-[var(--ink-muted)] font-normal">
                        {' '}
                        (Total due on {paymentDate}: ₹
                        {actionLoanMetrics.totalDue.toLocaleString('en-IN')})
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    placeholder="Enter amount"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">
                    Deduction Rule
                  </label>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentAllocation('interest-first')}
                      className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                        paymentAllocation === 'interest-first'
                          ? 'bg-[var(--brand-tint)] border-[var(--brand-accent)] text-[var(--ink)]'
                          : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink-muted)]'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-xs block text-[var(--ink)]">1. Deduct from Interest First</span>
                        <span className="text-[10px] text-[var(--ink-muted)]">
                          Clears accrued interest first; remaining reduces principal.
                        </span>
                      </div>
                      {paymentAllocation === 'interest-first' && (
                        <Check className="w-4 h-4 text-[var(--debit-green)] shrink-0" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentAllocation('principal-only')}
                      className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                        paymentAllocation === 'principal-only'
                          ? 'bg-[var(--brand-tint)] border-[var(--brand-accent)] text-[var(--ink)]'
                          : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink-muted)]'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-xs block text-[var(--ink)]">
                          2. Deduct from Principal Directly
                        </span>
                        <span className="text-[10px] text-[var(--ink-muted)]">
                          Lowers principal immediately to reduce daily interest from this date.
                        </span>
                      </div>
                      {paymentAllocation === 'principal-only' && (
                        <Check className="w-4 h-4 text-[var(--debit-green)] shrink-0" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentAllocation('interest-only')}
                      className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                        paymentAllocation === 'interest-only'
                          ? 'bg-[var(--brand-tint)] border-[var(--brand-accent)] text-[var(--ink)]'
                          : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink-muted)]'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-xs block text-[var(--ink)]">3. Interest-Only Payment</span>
                        <span className="text-[10px] text-[var(--ink-muted)]">
                          Pays toward accrued interest only; principal stays unchanged.
                        </span>
                      </div>
                      {paymentAllocation === 'interest-only' && (
                        <Check className="w-4 h-4 text-[var(--debit-green)] shrink-0" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Live Split Preview */}
                {paymentPreview && parseFloat(paymentAmount) > 0 && (
                  <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3 space-y-1.5 font-tabular">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--ink-muted)]">Goes to Interest</span>
                      <span className="font-bold text-[var(--debit-green)]">
                        ₹{paymentPreview.interestCut.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--ink-muted)]">Goes to Principal</span>
                      <span className="font-bold text-[var(--ink)]">
                        ₹{paymentPreview.principalCut.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] border-t border-[var(--glass-border)] pt-1">
                      <span className="text-[var(--ink-muted)]">Remaining Due After Payment</span>
                      <span className="font-bold text-[var(--ink)]">
                        ₹{paymentPreview.remDue.toLocaleString('en-IN')}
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
                          Waive remaining ₹{paymentPreview.remDue.toLocaleString('en-IN')} &amp; mark
                          Settled
                        </span>
                      </label>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      Payment Date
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
                      Note
                    </label>
                    <input
                      type="text"
                      placeholder="UPI / Cash"
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-full bg-[var(--debit-green)] text-white font-extrabold text-sm active:scale-95 transition shadow-sm mt-2"
                >
                  Save Payment
                </button>
              </form>
            </motion.div>
          </div>
          </>
        )}
      </AnimatePresence>

      {/* MODAL 3: Top Up Principal */}
      <AnimatePresence>
        {showAddPrincipalModal && actionLoan && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddPrincipalModal(false)}
              className="fixed inset-0 z-40 ios-glass-scrim"
            />
            <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 100 }}
                transition={IOS26_SPRING}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.12, bottom: 0.42 }}
                onDrag={(_, info) =>
                  setSheetDragProgress(computeSheetDragRatio(info.offset.y))
                }
                onDragEnd={(_, info) => {
                  setSheetDragProgress(0);
                  if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                    haptics.swipe();
                    setShowAddPrincipalModal(false);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[440px] rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet p-5 pb-safe space-y-4"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35 mx-auto -mt-1" />
              <div className="flex items-center justify-between pb-1 border-b border-[var(--glass-border)]">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-[var(--ink)]">Top Up Principal</h2>
                  <p className="text-xs text-[var(--ink-muted)] truncate">{actionLoan.personName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddPrincipalModal(false)}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddPrincipal} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    Addition Amount (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    placeholder="Enter additional principal"
                    value={additionAmount}
                    onChange={(e) => setAdditionAmount(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      Top-Up Date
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
                      Note
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Extra cash given"
                      value={additionNote}
                      onChange={(e) => setAdditionNote(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition mt-2"
                >
                  Add to Principal
                </button>
              </form>
            </motion.div>
          </div>
          </>
        )}
      </AnimatePresence>

      {/* MODAL 4: Revise Interest Rate */}
      <AnimatePresence>
        {showReviseRateModal && actionLoan && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowReviseRateModal(false)}
              className="fixed inset-0 z-40 ios-glass-scrim"
            />
            <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 100 }}
                transition={IOS26_SPRING}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.12, bottom: 0.42 }}
                onDrag={(_, info) =>
                  setSheetDragProgress(computeSheetDragRatio(info.offset.y))
                }
                onDragEnd={(_, info) => {
                  setSheetDragProgress(0);
                  if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                    haptics.swipe();
                    setShowReviseRateModal(false);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[440px] rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet p-5 pb-safe space-y-4"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35 mx-auto -mt-1" />
              <div className="flex items-center justify-between pb-1 border-b border-[var(--glass-border)]">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-[var(--ink)]">
                    Revise Interest Rate
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Past interest remains untouched; new rate starts from effective date.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReviseRateModal(false)}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleReviseRate} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    Effective From Date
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
                      New Rate (%)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      required
                      min="0"
                      step="0.01"
                      value={revRatePct}
                      onChange={(e) => setRevRatePct(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-sm font-bold outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      Period
                    </label>
                    <select
                      value={revRatePeriod}
                      onChange={(e) => setRevRatePeriod(e.target.value as InterestRatePeriod)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                    >
                      <option value="month">Per Month</option>
                      <option value="year">Per Year</option>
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
                    Simple Interest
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
                    Compound Interest
                  </button>
                </div>

                {revInterestType === 'compound' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      ['monthly', 'quarterly', 'half-yearly', 'yearly'] as CompoundFrequency[]
                    ).map((freq) => (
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
                        {getCompoundFrequencyLabel(freq, copy.isHindi)}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Agreed to lower rate"
                    value={revNote}
                    onChange={(e) => setRevNote(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition mt-2"
                >
                  Apply New Rate
                </button>
              </form>
            </motion.div>
          </div>
          </>
        )}
      </AnimatePresence>

      {/* MODAL 5: Pause / Resume Interest From Date */}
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
                    ? 'Resume Interest'
                    : 'Pause Interest'}
                </h3>
              </div>
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                {calculateLoanMetrics(actionLoan).isPausedNow
                  ? 'Choose the date from which daily interest should start accruing again.'
                  : 'Choose the date from which daily interest should freeze at ₹0/day.'}
              </p>

              <form onSubmit={handleConfirmPauseToggle} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    Effective Date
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
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-xl bg-[var(--alert-amber)] text-slate-950 font-bold text-xs"
                  >
                    {calculateLoanMetrics(actionLoan).isPausedNow ? 'Resume Now' : 'Freeze Interest'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
          </>
        )}
      </AnimatePresence>

      {/* MODAL 6: Settle & Waive Off Remaining Balance */}
      <AnimatePresence>
        {showSettleModal && actionLoan && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettleModal(false)}
              className="fixed inset-0 z-40 ios-glass-scrim"
            />
            <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 100 }}
                transition={IOS26_SPRING}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.12, bottom: 0.42 }}
                onDrag={(_, info) =>
                  setSheetDragProgress(computeSheetDragRatio(info.offset.y))
                }
                onDragEnd={(_, info) => {
                  setSheetDragProgress(0);
                  if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                    haptics.swipe();
                    setShowSettleModal(false);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[440px] rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet p-5 pb-safe space-y-4"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35 mx-auto -mt-1" />
              <div className="flex items-center justify-between pb-1 border-b border-[var(--glass-border)]">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-[var(--ink)]">
                    Settle &amp; Waive Balance
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Close loan cleanly at an agreed final amount with ₹0 remaining.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSettleModal(false)}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(() => {
                const m = calculateLoanMetrics(actionLoan, settleDate || getTodayIso());
                const agreedNum = Math.max(0, parseFloat(settlePaidAmount) || 0);
                const waivedNum = Math.max(0, Math.round((m.totalDue - agreedNum) * 100) / 100);
                return (
                  <form onSubmit={handleConfirmSettle} className="space-y-3 text-xs font-tabular">
                    <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3 flex items-center justify-between">
                      <span className="text-[var(--ink-muted)]">Exact Total Due ({settleDate})</span>
                      <span className="font-bold text-[var(--ink)] text-sm">
                        ₹{m.totalDue.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                        Final Agreed Payment Amount (₹)
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        step="any"
                        value={settlePaidAmount}
                        onChange={(e) => setSettlePaidAmount(e.target.value)}
                        className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold outline-none"
                      />
                    </div>

                    <div className="rounded-xl bg-[var(--alert-tint)] border border-[var(--glass-border)] p-3 flex items-center justify-between">
                      <span className="text-[var(--alert-amber)] font-semibold">Amount Waived Off</span>
                      <span className="font-bold text-[var(--alert-amber)] text-sm">
                        ₹{waivedNum.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="min-w-0">
                        <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                          Settlement Date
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
                          Note
                        </label>
                        <input
                          type="text"
                          placeholder="Full & final settlement"
                          value={settleNote}
                          onChange={(e) => setSettleNote(e.target.value)}
                          className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                        Waiver Category / छूट का कारण
                      </label>
                      <select
                        value={settleWaiverCategory}
                        onChange={(e) => setSettleWaiverCategory(e.target.value as InterestWaiverCategory)}
                        className="w-full min-h-[40px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none"
                      >
                        <option value="discount">Mutual Discount (आपसी समझौता / डिस्काउंट)</option>
                        <option value="kati">Katti / Round-off (कट्टी / राउंड-ऑफ)</option>
                        <option value="dharmada">Dharmada / Charity (धर्मदा / दान-पुण्य)</option>
                        <option value="bad_debt">Bad Debt / Loss (डूबा खाता / नुकसान)</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[48px] rounded-full bg-[var(--debit-green)] text-white font-extrabold text-sm active:scale-95 transition mt-2"
                    >
                      Settle &amp; Mark ₹0 Due
                    </button>
                  </form>
                );
              })()}
            </motion.div>
          </div>
          </>
        )}
      </AnimatePresence>

      {/* MODAL 7: Waterfall Cascading Payment */}
      <AnimatePresence>
        {showWaterfallSheet && selectedGroup && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowWaterfallSheet(false)}
              className="fixed inset-0 z-40 ios-glass-scrim"
            />
            <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 100 }}
                transition={IOS26_SPRING}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.12, bottom: 0.42 }}
                onDrag={(_, info) =>
                  setSheetDragProgress(computeSheetDragRatio(info.offset.y))
                }
                onDragEnd={(_, info) => {
                  setSheetDragProgress(0);
                  if (shouldDismissSheetDrag({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                    haptics.swipe();
                    setShowWaterfallSheet(false);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto w-full max-w-[440px] rounded-t-[32px] sm:rounded-[32px] ios-glass-sheet p-5 pb-safe space-y-4"
              >
                <div className="w-10 h-1.5 rounded-full bg-[var(--ink-subtle)]/35 mx-auto -mt-1" />
                <div className="flex items-center justify-between pb-1 border-b border-[var(--glass-border)]">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-[var(--ink)] flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[var(--brand)]" />
                      <span>Waterfall Payment (झरना भुगतान)</span>
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] truncate">{selectedGroup.personName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWaterfallSheet(false)}
                    aria-label="Close"
                    className="w-10 h-10 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleWaterfallPayment} className="space-y-3 text-xs font-tabular">
                  <div className="p-3 rounded-2xl bg-[var(--brand-tint)] text-[var(--ink)] space-y-1">
                    <p className="font-bold text-xs">Auto Waterfall Allocation</p>
                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                      Money automatically clears the highest interest-rate loan first (interest first, then principal), rolling into lower rate loans automatically.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                      Total Lump-Sum Payment (₹)
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="any"
                      value={waterfallAmount}
                      onChange={(e) => setWaterfallAmount(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-base font-bold outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                        Payment Date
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
                        Note
                      </label>
                      <input
                        type="text"
                        placeholder="Combined waterfall pay"
                        value={waterfallNote}
                        onChange={(e) => setWaterfallNote(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition mt-2"
                  >
                    Execute Waterfall Payment
                  </button>
                </form>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      {/* CONFIRMATION DIALOG: Delete Loan */}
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
                <h3 className="text-base font-bold text-[var(--ink)]">Delete This Loan?</h3>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  This will permanently remove this ₹
                  {deleteTargetLoan.principal.toLocaleString('en-IN')} loan for{' '}
                  {deleteTargetLoan.personName} and its payment history.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeleteTargetLoan(null)}
                    className="min-h-[42px] rounded-xl bg-[var(--surface-subtle)] text-[var(--ink)] font-semibold text-xs active:scale-95 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteLoan}
                    className="min-h-[42px] rounded-xl bg-[var(--credit-red)] text-white font-bold text-xs active:scale-95 transition shadow-sm"
                  >
                    Delete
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
