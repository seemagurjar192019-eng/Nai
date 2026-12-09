'use client';

import React, { useState, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  Layers,
  Pencil,
  Percent,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { previewPaymentAllocation } from '@/lib/calcEngine';
import {
  addDaysToIso,
  addLoanPrincipal,
  addMonthsToIso,
  applyPartyGaveOrGotToLoansList,
  buildPartyCalculationBreakdown,
  buildPartyPassbookEntries,
  buildPostSaveNotificationMessage,
  calculateLoanMetrics,
  capitalizeInterestBahiBadli,
  computeFilteredInterestHero,
  computeInterestPortfolioSummary,
  computeLiveSecondFractionAccrual,
  createInterestLoan,
  dailyRateToMonthlyRate,
  deleteInterestLoan,
  filterLoansByFinancialYear,
  formatCleanRateLabel,
  formatSaikdaRate,
  generateInterestWhatsAppText,
  generateNoDuesCertificateText,
  generatePersonCombinedWhatsAppText,
  getCompoundFrequencyLabel,
  getDayCountRuleLabel,
  getKhataTypeLabel,
  getMonthlyEquivalentRate,
  getPortfolioDueReminders,
  getTodayIso,
  groupLoansByPerson,
  INTEREST_LOANS_EVENT,
  loadInterestLoans,
  modifyPartyPassbookEntry,
  monthlyRateToDailyRate,
  previewModifyPartyPassbookEntry,
  recordCascadingPersonPayment,
  recordLoanPayment,
  recordPartyGaveOrGotEntry,
  reopenSettledLoan,
  reverseLoanEvent,
  reversePartyPassbookEntry,
  reviseLoanRate,
  settleLoanWithWaiver,
  togglePauseInterest,
  updateInterestLoanDetails,
  type CompoundFrequency,
  type DayCountConvention,
  type GirviCollateral,
  type InterestLoan,
  type InterestRatePeriod,
  type InterestType,
  type InterestWaiverCategory,
  type PartyPassbookEntry,
  type PassbookEventType,
  type PaymentAllocation,
  type RateInputMode,
  type LoanDirection,
} from '@/lib/interest-store';
import { getFinancialYearRange, type FinancialYearId } from '@/lib/fy-session';
import {
  buildInterestStatementPdfBase64,
  buildLegalDemandNoticePdfBase64,
  buildNoDuesCertificatePdfBase64,
  buildPromissoryNotePdfBase64,
} from '@/lib/pdf-statement';
import {
  formatEscPosLoanReceipt,
  printEscPosViaBluetooth,
} from '@/lib/thermal-printer';
import { saveMediaDataUrlToIdb } from '@/lib/idb-vault';
import {
  buildSmsUrl,
  formatExactINR,
  formatINR,
  getAppCopy,
  MAX_SAFE_MONEY_AMOUNT,
} from '@/lib/i18n';
import { copyTextNatively, saveAndShareDocument, shareTextNatively } from '@/lib/native-permissions';
import { useBackStack } from '@/hooks/useBackStack';
import { haptics } from '@/utils/haptics';
import {
  IOS26_SPRING,
  SegmentedGlassStrip,
  dispatchIslandToast,
  useModalDepthRegistration,
} from '@/src/components/LiquidGlassSystem';
import { OdometerNumber } from '../motion/OdometerNumber';
import { SmoothListContainer, SmoothListItem } from '../motion/SmoothListContainer';
import { SwipeActionRow } from '../motion/SwipeActionRow';
import { InterestCalculationSheet } from './InterestCalculationSheet';
import { InterestLoanCard } from './InterestLoanCard';
import {
  InterestModals,
  type EditRulesFormState,
  type NewLoanFormState,
} from './InterestModals';
import type { LanguageCode, LedgerAccount } from '@/types';

const emptySubscribe = () => () => {};

export interface InterestViewProps {
  businessId?: string;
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

type FilterTab = 'all' | 'given' | 'taken' | 'installment' | 'overdue' | 'settled';
type SortMode = 'due_desc' | 'recent' | 'overdue_first' | 'rate_desc';

const INITIAL_NEW_FORM = (): NewLoanFormState => ({
  name: '',
  phone: '',
  direction: 'given',
  khataType: 'simple',
  rateInputMode: 'saikda_month',
  principal: '',
  ratePct: '2',
  compoundFrequency: 'half-yearly',
  dayCountConvention: 'calendar',
  includeStartDay: false,
  includeEndDay: false,
  roundingMode: 'exact_paise',
  minimumInterestDays: '',
  reminderDayOfMonth: '',
  installmentFrequency: 'monthly',
  installmentCount: '6',
  installmentAmount: '',
  installmentStartDate: '',
  hasCollateral: false,
  collateralItemType: 'gold',
  collateralDescription: '',
  collateralWeightGrams: '',
  collateralEstimatedValue: '',
  collateralPhotoUri: '',
  startDate: getTodayIso(),
  dueDate: '',
  note: '',
});

const INITIAL_EDIT_RULES = (): EditRulesFormState => ({
  phone: '',
  dueDate: '',
  dayCountConvention: 'calendar',
  includeStartDay: false,
  includeEndDay: false,
  roundingMode: 'exact_paise',
  minimumInterestDays: '',
  reminderDayOfMonth: '',
  note: '',
});

export const InterestView: React.FC<InterestViewProps> = ({
  businessId = 'default',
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
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('due_desc');
  const [portfolioAsOfDate, setPortfolioAsOfDate] = useState<string>(() => getTodayIso());
  const [showAllReminders, setShowAllReminders] = useState(false);

  const [selectedPersonKey, setSelectedPersonKey] = useState<string | null>(null);
  const [passbookAsOfDate, setPassbookAsOfDate] = useState<string>(() => getTodayIso());
  const [includeReversedPassbook, setIncludeReversedPassbook] = useState(false);
  const [showPortfolioAsOfBar, setShowPortfolioAsOfBar] = useState(false);
  const [showPassbookAsOfBar, setShowPassbookAsOfBar] = useState(false);

  // Modals & Dialogs
  const [showAddModal, setShowAddModal] = useState(false);
  const [showNewRules, setShowNewRules] = useState(false);
  const [showEditRulesModal, setShowEditRulesModal] = useState(false);
  const [showPaymentSheet, setShowPaymentSheet] = useState(false);
  const [showWaterfallSheet, setShowWaterfallSheet] = useState(false);
  const [showAddPrincipalModal, setShowAddPrincipalModal] = useState(false);
  const [showReviseRateModal, setShowReviseRateModal] = useState(false);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [showCalculationSheet, setShowCalculationSheet] = useState(false);
  const [youGaveGotSide, setYouGaveGotSide] = useState<'gave' | 'got' | null>(null);
  const [youGaveGotAmount, setYouGaveGotAmount] = useState('');
  const [youGaveGotDate, setYouGaveGotDate] = useState(() => getTodayIso());
  const [youGaveGotAllocation, setYouGaveGotAllocation] =
    useState<PaymentAllocation>('interest-first');
  const [youGaveGotRatePct, setYouGaveGotRatePct] = useState('2');
  const [youGaveGotRatePeriod, setYouGaveGotRatePeriod] =
    useState<InterestRatePeriod>('month');
  const [youGaveGotRateInputMode, setYouGaveGotRateInputMode] =
    useState<RateInputMode>('saikda_month');
  const [youGaveGotDayConv, setYouGaveGotDayConv] =
    useState<DayCountConvention>('mahajani_30');
  const [youGaveGotInterestType, setYouGaveGotInterestType] =
    useState<InterestType>('simple');
  const [youGaveGotCompoundFreq, setYouGaveGotCompoundFreq] =
    useState<CompoundFrequency>('half-yearly');
  const [youGaveGotNote, setYouGaveGotNote] = useState('');
  const [editingPassbookEntry, setEditingPassbookEntry] = useState<PartyPassbookEntry | null>(null);
  const [showPassbookLoanCards, setShowPassbookLoanCards] = useState(false);
  const [expandedLoanSlicesMap, setExpandedLoanSlicesMap] = useState<Record<string, boolean>>({});
  const [expandedLoanToolsMap, setExpandedLoanToolsMap] = useState<Record<string, boolean>>({});
  const [deleteTargetLoan, setDeleteTargetLoan] = useState<InterestLoan | null>(null);
  const [reverseTarget, setReverseTarget] = useState<{
    entry: ReturnType<typeof buildPartyPassbookEntries>[number];
  } | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reopenTargetLoan, setReopenTargetLoan] = useState<InterestLoan | null>(null);
  const [postSavePreview, setPostSavePreview] = useState<{
    title: string;
    personName: string;
    phone?: string;
    message: string;
  } | null>(null);
  const [pdfExportTarget, setPdfExportTarget] = useState<{
    loans: InterestLoan[];
    titleSlug: string;
    titleOverride?: string;
  } | null>(null);
  const [pdfFromDate, setPdfFromDate] = useState('');
  const [pdfToDate, setPdfToDate] = useState(() => getTodayIso());

  useBackStack(Boolean(selectedPersonKey), () => setSelectedPersonKey(null));
  useBackStack(showAddModal, () => setShowAddModal(false));
  useBackStack(showEditRulesModal, () => setShowEditRulesModal(false));
  useBackStack(showPaymentSheet, () => setShowPaymentSheet(false));
  useBackStack(showWaterfallSheet, () => setShowWaterfallSheet(false));
  useBackStack(showAddPrincipalModal, () => setShowAddPrincipalModal(false));
  useBackStack(showReviseRateModal, () => setShowReviseRateModal(false));
  useBackStack(showPauseModal, () => setShowPauseModal(false));
  useBackStack(showSettleModal, () => setShowSettleModal(false));
  useBackStack(showCalculationSheet, () => setShowCalculationSheet(false));
  useBackStack(Boolean(youGaveGotSide), () => {
    setYouGaveGotSide(null);
    setEditingPassbookEntry(null);
  });
  useBackStack(Boolean(postSavePreview), () => setPostSavePreview(null));
  useBackStack(Boolean(pdfExportTarget), () => setPdfExportTarget(null));
  useBackStack(Boolean(deleteTargetLoan), () => setDeleteTargetLoan(null));
  useBackStack(Boolean(reverseTarget), () => setReverseTarget(null));
  useBackStack(Boolean(reopenTargetLoan), () => setReopenTargetLoan(null));

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  useModalDepthRegistration(
    showPauseModal ||
      showCalculationSheet ||
      Boolean(youGaveGotSide) ||
      Boolean(postSavePreview) ||
      Boolean(pdfExportTarget) ||
      Boolean(deleteTargetLoan) ||
      Boolean(reverseTarget) ||
      Boolean(reopenTargetLoan)
  );

  // Target loan ID for loan-level modals
  const [actionLoanId, setActionLoanId] = useState<string>('');

  // Form states
  const [newForm, setNewForm] = useState<NewLoanFormState>(INITIAL_NEW_FORM);
  const [editRulesForm, setEditRulesForm] = useState<EditRulesFormState>(INITIAL_EDIT_RULES);

  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentAllocation, setPaymentAllocation] = useState<PaymentAllocation>('interest-first');
  const [paymentDate, setPaymentDate] = useState(() => getTodayIso());
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentWaiveDust, setPaymentWaiveDust] = useState(false);

  const [waterfallAmount, setWaterfallAmount] = useState('');
  const [waterfallDate, setWaterfallDate] = useState(() => getTodayIso());
  const [waterfallNote, setWaterfallNote] = useState('');

  const [additionAmount, setAdditionAmount] = useState('');
  const [additionDate, setAdditionDate] = useState(() => getTodayIso());
  const [additionNote, setAdditionNote] = useState('');

  const [revRatePct, setRevRatePct] = useState('2');
  const [revRatePeriod, setRevRatePeriod] = useState<InterestRatePeriod>('month');
  const [revInterestType, setRevInterestType] = useState<InterestType>('simple');
  const [revCompoundFrequency, setRevCompoundFrequency] =
    useState<CompoundFrequency>('half-yearly');
  const [revEffectiveDate, setRevEffectiveDate] = useState(() => getTodayIso());
  const [revNote, setRevNote] = useState('');

  const [pauseDate, setPauseDate] = useState(() => getTodayIso());

  const [settlePaidAmount, setSettlePaidAmount] = useState('');
  const [settleDate, setSettleDate] = useState(() => getTodayIso());
  const [settleNote, setSettleNote] = useState('');
  const [settleWaiverCategory, setSettleWaiverCategory] =
    useState<InterestWaiverCategory>('discount');

  // Subtle live tick watcher (5s tick for smooth subtle second-fraction display)
  const [liveTickNow, setLiveTickNow] = useState<Date>(() => new Date());

  const refreshLoans = useCallback(() => {
    setLoans(loadInterestLoans());
  }, []);

  useEffect(() => {
    let lastDate = getTodayIso();
    const interval = setInterval(() => {
      setLiveTickNow(new Date());
      const curr = getTodayIso();
      if (curr !== lastDate) {
        lastDate = curr;
        setPassbookAsOfDate((prev) => (prev === lastDate ? curr : prev));
        setPortfolioAsOfDate((prev) => (prev === lastDate ? curr : prev));
        refreshLoans();
      }
    }, 5000);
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

  // Business-scoped loans (preserves legacy 'default' loans cleanly while isolating multi-business spaces)
  const scopedLoans = useMemo(() => {
    return loans.filter(
      (l) => !l.businessId || l.businessId === businessId || l.businessId === 'default'
    );
  }, [loans, businessId]);

  const fyLoans = useMemo(() => {
    if (!activeFyId || activeFyId === 'all') return scopedLoans;
    const range = getFinancialYearRange(activeFyId);
    return range ? filterLoansByFinancialYear(scopedLoans, range.startIso, range.endIso) : scopedLoans;
  }, [scopedLoans, activeFyId]);

  const portfolioEvalDate = portfolioAsOfDate || todayIso;
  const isPortfolioSimulated = portfolioEvalDate !== todayIso;

  const portfolio = useMemo(
    () => computeInterestPortfolioSummary(fyLoans, portfolioEvalDate),
    [fyLoans, portfolioEvalDate]
  );

  const heroSummary = useMemo(
    () => computeFilteredInterestHero(fyLoans, activeFilter, hi, portfolioEvalDate),
    [fyLoans, activeFilter, hi, portfolioEvalDate]
  );

  const personGroups = useMemo(
    () => groupLoansByPerson(fyLoans, portfolioEvalDate),
    [fyLoans, portfolioEvalDate]
  );

  const dueReminders = useMemo(
    () => getPortfolioDueReminders(fyLoans, portfolioEvalDate),
    [fyLoans, portfolioEvalDate]
  );

  const portfolioShadowMismatches = useMemo(() => {
    const issues: string[] = [];
    for (const g of personGroups) {
      if (g.shadowMismatchCount > 0) {
        issues.push(...g.shadowMismatchDetails);
      }
    }
    return issues;
  }, [personGroups]);

  useEffect(() => {
    if (portfolioShadowMismatches.length > 0) {
      console.error('[calcEngine shadow check mismatch]', portfolioShadowMismatches);
    }
  }, [portfolioShadowMismatches]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = personGroups.filter((group) => {
      if (activeFilter === 'given' && group.givenDue <= 0) return false;
      if (activeFilter === 'taken' && group.takenDue <= 0) return false;
      if (activeFilter === 'installment' && !group.hasInstallment) return false;
      if (activeFilter === 'overdue' && group.overdueCount <= 0) return false;
      if (activeFilter === 'settled' && !group.isAllSettled) return false;

      if (q) {
        const nameMatch = group.personName.toLowerCase().includes(q);
        const phoneMatch = (group.personPhone || '').toLowerCase().includes(q);
        const noteMatch = group.loans.some((x) => (x.loan.note || '').toLowerCase().includes(q));
        if (!nameMatch && !phoneMatch && !noteMatch) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'overdue_first') {
        if ((b.overdueCount > 0 ? 1 : 0) !== (a.overdueCount > 0 ? 1 : 0)) {
          return (b.overdueCount > 0 ? 1 : 0) - (a.overdueCount > 0 ? 1 : 0);
        }
        return b.totalDue - a.totalDue;
      }
      if (sortMode === 'rate_desc') {
        const topRate = (g: typeof a) =>
          Math.max(
            0,
            ...g.loans.map((x) =>
              getMonthlyEquivalentRate(x.metrics.activeRatePct, x.metrics.activeRatePeriod)
            )
          );
        return topRate(b) - topRate(a);
      }
      if (sortMode === 'recent') {
        const latest = (g: typeof a) =>
          g.loans.reduce(
            (max, x) => (x.loan.updatedAt > max ? x.loan.updatedAt : max),
            ''
          );
        return latest(b).localeCompare(latest(a));
      }
      return b.totalDue - a.totalDue;
    });
  }, [personGroups, activeFilter, searchQuery, sortMode]);

  const selectedGroupBase = useMemo(() => {
    if (!selectedPersonKey) return null;
    return personGroups.find((g) => g.personKey === selectedPersonKey) || null;
  }, [personGroups, selectedPersonKey]);

  const selectedGroup = useMemo(() => {
    if (!selectedGroupBase) return null;
    const targetDate = passbookAsOfDate || getTodayIso();
    const rawLoans = selectedGroupBase.loans.map((item) => item.loan);
    return groupLoansByPerson(rawLoans, targetDate)[0] || selectedGroupBase;
  }, [selectedGroupBase, passbookAsOfDate]);

  const passbookEntries = useMemo(() => {
    if (!selectedGroup) return [];
    const rawLoans = selectedGroup.loans.map((item) => item.loan);
    return buildPartyPassbookEntries(rawLoans, passbookAsOfDate || getTodayIso(), {
      includeReversed: includeReversedPassbook,
    });
  }, [selectedGroup, passbookAsOfDate, includeReversedPassbook]);

  const reversedEventsCount = useMemo(() => {
    if (!selectedGroup) return 0;
    return selectedGroup.loans.reduce((s, x) => s + (x.loan.reversedEvents?.length || 0), 0);
  }, [selectedGroup]);

  const actionLoan = useMemo(() => {
    return loans.find((l) => l.id === actionLoanId) || null;
  }, [loans, actionLoanId]);

  const actionLoanMetrics = useMemo(() => {
    return actionLoan ? calculateLoanMetrics(actionLoan, paymentDate || getTodayIso()) : null;
  }, [actionLoan, paymentDate]);

  const paymentPreview = useMemo(() => {
    if (!actionLoan) return null;
    const amt = Math.max(0, parseFloat(paymentAmount) || 0);
    return previewPaymentAllocation({
      loan: actionLoan,
      paymentAmount: amt,
      allocation: paymentAllocation,
      paymentDate: paymentDate || getTodayIso(),
    });
  }, [actionLoan, paymentAmount, paymentAllocation, paymentDate]);

  const youGaveGotPreview = useMemo(() => {
    if (!selectedGroup || !youGaveGotSide) return null;
    const amt = Math.max(0, parseFloat(youGaveGotAmount) || 0);
    if (amt <= 0) return null;
    const bizId = selectedGroup.loans[0]?.loan.businessId || businessId;
    const rawLoans = selectedGroup.loans.map((item) => item.loan);
    const rawRateNum = Math.max(0, parseFloat(youGaveGotRatePct) || 0);
    const rateNum =
      youGaveGotRateInputMode === 'pct_day' ? dailyRateToMonthlyRate(rawRateNum) : rawRateNum;
    const resolvedPeriod: InterestRatePeriod =
      youGaveGotRateInputMode === 'pct_day' ? 'month' : youGaveGotRatePeriod;
    const refDate = passbookAsOfDate || getTodayIso();

    if (editingPassbookEntry) {
      const canEditRate =
        editingPassbookEntry.type === 'loan_start' || editingPassbookEntry.entrySide === 'gave';
      const editRes = previewModifyPartyPassbookEntry(rawLoans, editingPassbookEntry, {
        amount: amt,
        date: youGaveGotDate || getTodayIso(),
        ratePct: canEditRate ? rateNum : undefined,
        ratePeriod: canEditRate ? resolvedPeriod : undefined,
        dayCountConvention: canEditRate ? youGaveGotDayConv : undefined,
        interestType: canEditRate ? youGaveGotInterestType : undefined,
        compoundFrequency:
          canEditRate && youGaveGotInterestType === 'compound' ? youGaveGotCompoundFreq : undefined,
        note: youGaveGotNote.trim() || undefined,
      });
      if (!editRes.success) return null;
      const projectedGroup = groupLoansByPerson(editRes.updatedLoans, refDate)[0];
      const projectedNetBalance =
        Math.round(((projectedGroup?.givenDue || 0) - (projectedGroup?.takenDue || 0)) * 100) / 100;
      const prevNetSigned =
        Math.round((selectedGroup.givenDue - selectedGroup.takenDue) * 100) / 100;
      const willFlipDirection =
        (prevNetSigned > 0.005 && projectedNetBalance < -0.005) ||
        (prevNetSigned < -0.005 && projectedNetBalance > 0.005);
      return {
        accruedInterestAtDate: editRes.accruedInterestAtDate,
        interestDeducted: editRes.totalInterestDeducted,
        principalDeducted: editRes.totalPrincipalDeducted,
        settledAmount: editRes.settledAmount,
        surplusFlippedAmount: editRes.surplusFlippedAmount,
        willFlipDirection,
        projectedNetBalance,
      };
    }

    const res = applyPartyGaveOrGotToLoansList(rawLoans, {
      businessId: bizId,
      personName: selectedGroup.personName,
      personPhone: selectedGroup.personPhone,
      entrySide: youGaveGotSide,
      amount: amt,
      date: youGaveGotDate || getTodayIso(),
      allocation: youGaveGotAllocation,
      ratePct: youGaveGotSide === 'gave' ? rateNum : undefined,
      ratePeriod: resolvedPeriod,
      dayCountConvention: youGaveGotDayConv,
      interestType: youGaveGotSide === 'gave' ? youGaveGotInterestType : undefined,
      compoundFrequency:
        youGaveGotSide === 'gave' && youGaveGotInterestType === 'compound'
          ? youGaveGotCompoundFreq
          : undefined,
    });
    const projectedGroup = groupLoansByPerson(res.nextLoans, refDate)[0];
    const projectedNetBalance =
      Math.round(((projectedGroup?.givenDue || 0) - (projectedGroup?.takenDue || 0)) * 100) / 100;
    const willFlipDirection =
      (youGaveGotSide === 'gave' && selectedGroup.takenDue > 0.005 && res.surplusFlippedAmount > 0.005) ||
      (youGaveGotSide === 'got' && selectedGroup.givenDue > 0.005 && res.surplusFlippedAmount > 0.005);
    return {
      accruedInterestAtDate: res.accruedInterestAtDate,
      interestDeducted: res.totalInterestDeducted,
      principalDeducted: res.totalPrincipalDeducted,
      settledAmount: res.settledAmount,
      surplusFlippedAmount: res.surplusFlippedAmount,
      willFlipDirection,
      projectedNetBalance,
    };
  }, [
    selectedGroup,
    youGaveGotSide,
    youGaveGotAmount,
    youGaveGotDate,
    youGaveGotAllocation,
    youGaveGotRatePct,
    youGaveGotRatePeriod,
    youGaveGotRateInputMode,
    youGaveGotDayConv,
    youGaveGotInterestType,
    youGaveGotCompoundFreq,
    youGaveGotNote,
    editingPassbookEntry,
    passbookAsOfDate,
    businessId,
  ]);

  const openPersonPassbook = (personKey: string) => {
    haptics.tap();
    setSelectedPersonKey(personKey);
    setPassbookAsOfDate(portfolioAsOfDate || getTodayIso());
    setShowPassbookAsOfBar(false);
    setIncludeReversedPassbook(false);
    setShowPassbookLoanCards(false);
  };

  const openYouGaveGotSheet = (side: 'gave' | 'got') => {
    if (!selectedGroup) return;
    haptics.tap();
    const leadLoan = selectedGroup.loans[0]?.loan;
    const leadMetrics = leadLoan ? calculateLoanMetrics(leadLoan) : null;
    const leadMode: RateInputMode =
      leadLoan?.rateInputMode ||
      (leadLoan?.ratePeriod === 'year' ? 'pct_year' : 'saikda_month');
    setEditingPassbookEntry(null);
    setYouGaveGotSide(side);
    setYouGaveGotAmount('');
    setYouGaveGotDate(passbookAsOfDate || getTodayIso());
    setYouGaveGotAllocation(
      leadLoan?.khataType === 'no_interest' ? 'principal-only' : 'interest-first'
    );
    setYouGaveGotRateInputMode(leadMode);
    setYouGaveGotRatePct(
      leadLoan
        ? leadMode === 'pct_day'
          ? String(monthlyRateToDailyRate(leadLoan.ratePct))
          : String(leadLoan.ratePct)
        : '2'
    );
    setYouGaveGotRatePeriod(leadLoan?.ratePeriod || 'month');
    setYouGaveGotDayConv(leadLoan?.dayCountConvention || 'mahajani_30');
    setYouGaveGotInterestType(leadMetrics?.activeInterestType || leadLoan?.interestType || 'simple');
    setYouGaveGotCompoundFreq(
      leadMetrics?.activeCompoundFrequency || leadLoan?.compoundFrequency || 'half-yearly'
    );
    setYouGaveGotNote('');
  };

  const openEditPassbookEntry = (entry: PartyPassbookEntry) => {
    if (!selectedGroup) return;
    haptics.tap();
    const leadLoan =
      selectedGroup.loans.find((x) => x.loan.id === entry.loanId)?.loan || selectedGroup.loans[0]?.loan;
    const leadMetrics = leadLoan ? calculateLoanMetrics(leadLoan) : null;
    const resolvedIntType =
      entry.interestType || leadMetrics?.activeInterestType || leadLoan?.interestType || 'simple';
    const resolvedCompFreq =
      entry.compoundFrequency ||
      leadMetrics?.activeCompoundFrequency ||
      leadLoan?.compoundFrequency ||
      'half-yearly';
    const entryPeriod = entry.ratePeriod || leadLoan?.ratePeriod || 'month';
    const entryMode: RateInputMode =
      leadLoan?.rateInputMode === 'pct_day' && entryPeriod === 'month'
        ? 'pct_day'
        : entryPeriod === 'year'
          ? 'pct_year'
          : leadLoan?.rateInputMode || 'saikda_month';
    const baseRateVal =
      entry.ratePct !== undefined ? entry.ratePct : leadLoan ? leadLoan.ratePct : 2;
    setEditingPassbookEntry(entry);
    setYouGaveGotSide(entry.entrySide === 'got' ? 'got' : 'gave');
    setYouGaveGotAmount(String(entry.amount));
    setYouGaveGotDate(entry.date);
    setYouGaveGotAllocation(
      leadLoan?.khataType === 'no_interest' ? 'principal-only' : 'interest-first'
    );
    setYouGaveGotRateInputMode(entryMode);
    setYouGaveGotRatePct(
      entryMode === 'pct_day' ? String(monthlyRateToDailyRate(baseRateVal)) : String(baseRateVal)
    );
    setYouGaveGotRatePeriod(entryPeriod);
    setYouGaveGotDayConv(entry.dayCountConvention || leadLoan?.dayCountConvention || 'mahajani_30');
    setYouGaveGotInterestType(resolvedIntType);
    setYouGaveGotCompoundFreq(resolvedCompFreq);
    setYouGaveGotNote(entry.note || '');
  };

  const openAddLoanModal = (prefillName = '', prefillPhone = '') => {
    setNewForm({
      ...INITIAL_NEW_FORM(),
      name: prefillName,
      phone: prefillPhone,
    });
    setShowNewRules(false);
    setShowAddModal(true);
  };

  const openEditRulesModal = (loan: InterestLoan) => {
    setActionLoanId(loan.id);
    setEditRulesForm({
      phone: loan.personPhone || '',
      dueDate: loan.dueDate || '',
      dayCountConvention: loan.dayCountConvention || 'calendar',
      includeStartDay: Boolean(loan.includeStartDay),
      includeEndDay: Boolean(loan.includeEndDay),
      roundingMode: loan.roundingMode || 'exact_paise',
      minimumInterestDays: loan.minimumInterestDays ? String(loan.minimumInterestDays) : '',
      reminderDayOfMonth: loan.reminderDayOfMonth ? String(loan.reminderDayOfMonth) : '',
      note: loan.note || '',
    });
    setShowEditRulesModal(true);
  };

  const openPaymentModal = (preferredLoanId?: string, prefillAmount?: number) => {
    const defaultId = preferredLoanId || selectedGroup?.highestRateLoanId || '';
    const target = loans.find((l) => l.id === defaultId);
    setActionLoanId(defaultId);
    setPaymentAmount(prefillAmount && prefillAmount > 0 ? String(prefillAmount) : '');
    setPaymentAllocation(
      target?.khataType === 'no_interest' ? 'principal-only' : 'interest-first'
    );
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
    const principalNum = parseFloat(newForm.principal);
    const isZeroInt = newForm.khataType === 'no_interest';
    const rateNum = isZeroInt ? 0 : parseFloat(newForm.ratePct);

    if (!newForm.name.trim()) {
      showToast(hi ? 'कृपया व्यक्ति का नाम लिखें' : 'Please enter a person name', 'error');
      return;
    }
    if (!Number.isFinite(principalNum) || principalNum <= 0 || principalNum > MAX_SAFE_MONEY_AMOUNT) {
      showToast(hi ? 'कृपया सही मूलधन राशि लिखें' : 'Please enter a valid principal amount', 'error');
      return;
    }
    if (!isZeroInt && (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 1000)) {
      showToast(hi ? 'कृपया सही ब्याज दर लिखें' : 'Please enter a valid interest rate', 'error');
      return;
    }

    let installmentConfig = undefined;
    if (newForm.khataType === 'installment') {
      const cnt = Math.max(1, parseInt(newForm.installmentCount || '0', 10) || 0);
      const emiAmt = parseFloat(newForm.installmentAmount || '0');
      if (cnt <= 0 || !Number.isFinite(emiAmt) || emiAmt <= 0) {
        showToast(
          hi ? 'कृपया किस्त की संख्या व राशि सही भरें' : 'Please enter valid installment count & amount',
          'error'
        );
        return;
      }
      installmentConfig = {
        frequency: newForm.installmentFrequency,
        count: cnt,
        installmentAmount: emiAmt,
        startDate: newForm.installmentStartDate || undefined,
      };
    }

    let collateral: GirviCollateral | undefined = undefined;
    if (
      newForm.hasCollateral &&
      (newForm.collateralDescription.trim() || parseFloat(newForm.collateralEstimatedValue) > 0)
    ) {
      collateral = {
        itemType: newForm.collateralItemType || 'gold',
        description: newForm.collateralDescription.trim() || (hi ? 'गिरवी वस्तु' : 'Security Item'),
        weightGrams: parseFloat(newForm.collateralWeightGrams) || undefined,
        estimatedValue:
          Math.min(MAX_SAFE_MONEY_AMOUNT, parseFloat(newForm.collateralEstimatedValue) || 0) ||
          undefined,
        photoUri: newForm.collateralPhotoUri.trim() || undefined,
      };
    }

    const ratePeriod: InterestRatePeriod =
      newForm.rateInputMode === 'pct_year' ? 'year' : 'month';
    const storedRateNum = isZeroInt
      ? 0
      : newForm.rateInputMode === 'pct_day'
        ? dailyRateToMonthlyRate(rateNum)
        : rateNum;
    const interestType: InterestType =
      newForm.khataType === 'compound' ? 'compound' : 'simple';

    const created = createInterestLoan({
      businessId,
      personName: newForm.name.trim(),
      personPhone: newForm.phone.trim() || undefined,
      direction: newForm.direction,
      khataType: newForm.khataType,
      rateInputMode: isZeroInt ? 'pct_month' : newForm.rateInputMode,
      principal: principalNum,
      ratePct: storedRateNum,
      ratePeriod,
      interestType,
      compoundFrequency: interestType === 'compound' ? newForm.compoundFrequency : undefined,
      dayCountConvention: newForm.dayCountConvention,
      includeStartDay: newForm.includeStartDay,
      includeEndDay: newForm.includeEndDay,
      roundingMode: newForm.roundingMode,
      minimumInterestDays: parseInt(newForm.minimumInterestDays || '0', 10) || undefined,
      reminderDayOfMonth: parseInt(newForm.reminderDayOfMonth || '0', 10) || undefined,
      installmentConfig,
      girviCollateral: collateral,
      startDate: newForm.startDate,
      dueDate: newForm.dueDate || undefined,
      note: newForm.note.trim() || undefined,
    });

    haptics.success();
    setShowAddModal(false);
    showToast(
      hi ? `${created.personName} का ब्याज खाता जुड़ गया` : `Added loan for ${created.personName}`,
      'added'
    );
    openPersonPassbook(created.personName.trim().toLowerCase());
    const createdMetrics = calculateLoanMetrics(created, passbookAsOfDate || todayIso);
    const rateSummary = isZeroInt
      ? undefined
      : formatSaikdaRate(created.ratePct, created.ratePeriod, hi, created.rateInputMode);
    setPostSavePreview({
      title: hi ? 'नया खाता दर्ज हुआ' : 'Khata Saved · Share Update?',
      personName: created.personName,
      phone: created.personPhone,
      message: buildPostSaveNotificationMessage({
        kind: 'new_loan',
        businessName,
        personName: created.personName,
        date: created.startDate,
        amount: created.principal,
        updatedBalanceDue: createdMetrics.totalDue,
        balanceDirection:
          createdMetrics.totalDue <= 0
            ? 'settled'
            : created.direction === 'given'
              ? 'receivable'
              : 'payable',
        rateLabel: rateSummary,
        upiId,
        hi,
      }),
    });
  };

  const handleSaveEditRules = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    updateInterestLoanDetails(actionLoan.id, {
      personPhone: editRulesForm.phone.trim() || undefined,
      dueDate: editRulesForm.dueDate || undefined,
      dayCountConvention: editRulesForm.dayCountConvention,
      includeStartDay: editRulesForm.includeStartDay,
      includeEndDay: editRulesForm.includeEndDay,
      roundingMode: editRulesForm.roundingMode,
      minimumInterestDays: parseInt(editRulesForm.minimumInterestDays || '0', 10) || 0,
      reminderDayOfMonth: parseInt(editRulesForm.reminderDayOfMonth || '0', 10) || undefined,
      note: editRulesForm.note.trim() || undefined,
    });
    haptics.success();
    setShowEditRulesModal(false);
    showToast(hi ? 'हिसाब के नियम अपडेट हो गए' : 'Calculation rules updated', 'added');
    refreshLoans();
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLoan) return;
    const amountNum = parseFloat(paymentAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > MAX_SAFE_MONEY_AMOUNT) {
      showToast(hi ? 'कृपया सही राशि लिखें' : 'Please enter a valid payment amount', 'error');
      return;
    }

    const updatedLoan = recordLoanPayment(actionLoan.id, {
      amount: amountNum,
      allocation:
        actionLoanMetrics?.khataType === 'no_interest' ? 'principal-only' : paymentAllocation,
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
    const targetLoan = updatedLoan || actionLoan;
    const postMetrics = calculateLoanMetrics(targetLoan, passbookAsOfDate || paymentDate || todayIso);
    const latestPay = targetLoan.payments[targetLoan.payments.length - 1];
    setPostSavePreview({
      title: paymentWaiveDust
        ? hi
          ? 'खाता चुकता हो गया'
          : 'Loan Settled · Share Update?'
        : hi
          ? 'भुगतान दर्ज हुआ'
          : 'Payment Saved · Share Update?',
      personName: targetLoan.personName,
      phone: targetLoan.personPhone,
      message: buildPostSaveNotificationMessage({
        kind: paymentWaiveDust ? 'settled' : 'payment',
        businessName,
        personName: targetLoan.personName,
        date: paymentDate || todayIso,
        amount: amountNum,
        principalPart: latestPay?.principalDeducted ?? paymentPreview?.principalCut ?? 0,
        interestPart: latestPay?.interestDeducted ?? paymentPreview?.interestCut ?? 0,
        updatedBalanceDue: postMetrics.totalDue,
        balanceDirection:
          postMetrics.totalDue <= 0
            ? 'settled'
            : targetLoan.direction === 'given'
              ? 'receivable'
              : 'payable',
        upiId,
        hi,
      }),
    });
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
      note: settleNote.trim() || undefined,
      waiverCategory: settleWaiverCategory,
    });

    haptics.success();
    setShowSettleModal(false);
    showToast(hi ? 'खाता पूरा चुकता हो गया (₹0 बाकी)' : 'Loan settled cleanly (₹0 due)', 'added');
    setPostSavePreview({
      title: hi ? 'खाता चुकता हो गया' : 'Loan Settled · Share Update?',
      personName: actionLoan.personName,
      phone: actionLoan.personPhone,
      message: buildPostSaveNotificationMessage({
        kind: 'settled',
        businessName,
        personName: actionLoan.personName,
        date: settleDate || todayIso,
        amount: paidNum,
        updatedBalanceDue: 0,
        balanceDirection: 'settled',
        upiId,
        hi,
      }),
    });
  };

  const handleBahiBadli = (loanId: string) => {
    haptics.tap();
    const updated = capitalizeInterestBahiBadli(loanId, getTodayIso());
    if (updated) {
      showToast(
        hi ? 'ब्याज मूलधन में जुड़ गया' : 'Interest capitalized into principal',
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
    const bizId = selectedGroup.loans[0]?.loan.businessId || businessId;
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
    const updatedAll = loadInterestLoans();
    const updatedGroup = groupLoansByPerson(
      updatedAll.filter((l) => l.personName.trim().toLowerCase() === selectedGroup.personKey),
      passbookAsOfDate || waterfallDate || todayIso
    )[0];
    const appliedLoanIds = new Set(result.appliedBreakdown.map((b) => b.loanId));
    const affectedLoans = updatedAll.filter((l) => appliedLoanIds.has(l.id));
    const totalIntCut = affectedLoans.reduce((s, l) => {
      const lp = l.payments[l.payments.length - 1];
      return s + (lp?.interestDeducted || 0);
    }, 0);
    const totalPrinCut = affectedLoans.reduce((s, l) => {
      const lp = l.payments[l.payments.length - 1];
      return s + (lp?.principalDeducted || 0);
    }, 0);
    const nextNet = updatedGroup?.netDue ?? 0;
    setPostSavePreview({
      title: hi ? 'भुगतान दर्ज हुआ' : 'Payment Saved · Share Update?',
      personName: selectedGroup.personName,
      phone: selectedGroup.personPhone,
      message: buildPostSaveNotificationMessage({
        kind: 'payment',
        businessName,
        personName: selectedGroup.personName,
        date: waterfallDate || todayIso,
        amount: amountNum,
        principalPart: Math.round(totalPrinCut * 100) / 100,
        interestPart: Math.round(totalIntCut * 100) / 100,
        updatedBalanceDue: Math.abs(nextNet),
        balanceDirection:
          Math.abs(nextNet) < 0.01 ? 'settled' : nextNet > 0 ? 'receivable' : 'payable',
        upiId,
        hi,
      }),
    });
    refreshLoans();
  };

  const handleSubmitYouGaveGot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !youGaveGotSide) return;
    const amountNum = parseFloat(youGaveGotAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > MAX_SAFE_MONEY_AMOUNT) {
      showToast(hi ? 'कृपया सही राशि लिखें' : 'Please enter a valid amount', 'error');
      return;
    }
    const bizId = selectedGroup.loans[0]?.loan.businessId || businessId;
    const rawRateNum = Math.max(0, parseFloat(youGaveGotRatePct) || 0);
    const rateNum =
      youGaveGotRateInputMode === 'pct_day' ? dailyRateToMonthlyRate(rawRateNum) : rawRateNum;
    const effectiveRatePeriod: InterestRatePeriod =
      youGaveGotRateInputMode === 'pct_day' ? 'month' : youGaveGotRatePeriod;

    if (editingPassbookEntry) {
      const canEditRate =
        editingPassbookEntry.type === 'loan_start' || editingPassbookEntry.entrySide === 'gave';
      const editRes = modifyPartyPassbookEntry(editingPassbookEntry, {
        amount: amountNum,
        date: youGaveGotDate || getTodayIso(),
        ratePct: canEditRate ? rateNum : undefined,
        ratePeriod: canEditRate ? effectiveRatePeriod : undefined,
        dayCountConvention: canEditRate ? youGaveGotDayConv : undefined,
        interestType: canEditRate ? youGaveGotInterestType : undefined,
        compoundFrequency:
          canEditRate && youGaveGotInterestType === 'compound' ? youGaveGotCompoundFreq : undefined,
        note: youGaveGotNote.trim() || undefined,
      });
      if (!editRes.success) {
        showToast(hi ? 'प्रविष्टि अपडेट नहीं हो सकी' : 'Could not update transaction', 'error');
        return;
      }
      haptics.success();
      setEditingPassbookEntry(null);
      setYouGaveGotSide(null);
      showToast(
        editRes.totalInterestDeducted > 0 || editRes.totalPrincipalDeducted > 0
          ? hi
            ? `सुधार सेव · ${formatExactINR(editRes.totalInterestDeducted)} ब्याज + ${formatExactINR(editRes.totalPrincipalDeducted)} मूलधन घटा`
            : `Updated · Deducted ${formatExactINR(editRes.totalInterestDeducted)} Int + ${formatExactINR(editRes.totalPrincipalDeducted)} Prin`
          : hi
            ? 'लेन-देन सुधारा गया व ब्याज हिसाब अपडेट हुआ'
            : 'Transaction updated & balance recalculated',
        'added'
      );
      refreshLoans();
      return;
    }

    const res = recordPartyGaveOrGotEntry({
      businessId: bizId,
      personName: selectedGroup.personName,
      personPhone: selectedGroup.personPhone,
      entrySide: youGaveGotSide,
      amount: amountNum,
      date: youGaveGotDate || getTodayIso(),
      allocation: youGaveGotAllocation,
      ratePct: rateNum,
      ratePeriod: effectiveRatePeriod,
      dayCountConvention: youGaveGotDayConv,
      interestType: youGaveGotSide === 'gave' ? youGaveGotInterestType : undefined,
      compoundFrequency:
        youGaveGotSide === 'gave' && youGaveGotInterestType === 'compound'
          ? youGaveGotCompoundFreq
          : undefined,
      note: youGaveGotNote.trim() || undefined,
    });
    haptics.success();
    const savedSide = youGaveGotSide;
    setYouGaveGotSide(null);
    const dirLabel = savedSide === 'gave' ? (hi ? 'दिए' : 'You Gave') : hi ? 'मिले' : 'You Got';
    showToast(
      res.settledAmount > 0 && res.surplusFlippedAmount > 0
        ? hi
          ? `${dirLabel} ${formatExactINR(amountNum)} · पिछला हिसाब पूरा, शेष ${formatExactINR(res.surplusFlippedAmount)} आगे जुड़ा`
          : `${dirLabel} ${formatExactINR(amountNum)} · Settled & carried ${formatExactINR(res.surplusFlippedAmount)}`
        : res.totalInterestDeducted > 0
          ? hi
            ? `${dirLabel} ${formatExactINR(amountNum)} · ${formatExactINR(res.totalInterestDeducted)} ब्याज + ${formatExactINR(res.totalPrincipalDeducted)} मूलधन`
            : `${dirLabel} ${formatExactINR(amountNum)} · ${formatExactINR(res.totalInterestDeducted)} Int + ${formatExactINR(res.totalPrincipalDeducted)} Prin`
          : `${dirLabel} ${formatExactINR(amountNum)}`,
      'added'
    );
    const updatedAll = loadInterestLoans();
    const updatedGroup = groupLoansByPerson(
      updatedAll.filter((l) => l.personName.trim().toLowerCase() === selectedGroup.personKey),
      passbookAsOfDate || youGaveGotDate || todayIso
    )[0];
    const nextNet = updatedGroup?.netDue ?? 0;
    setPostSavePreview({
      title: hi ? 'लेन-देन सेव हुआ' : 'Entry Saved · Share Update?',
      personName: selectedGroup.personName,
      phone: selectedGroup.personPhone,
      message: buildPostSaveNotificationMessage({
        kind: savedSide === 'gave' ? 'gave_entry' : 'got_entry',
        businessName,
        personName: selectedGroup.personName,
        date: youGaveGotDate || todayIso,
        amount: amountNum,
        principalPart: res.totalPrincipalDeducted,
        interestPart: res.totalInterestDeducted,
        updatedBalanceDue: Math.abs(nextNet),
        balanceDirection:
          Math.abs(nextNet) < 0.01 ? 'settled' : nextNet > 0 ? 'receivable' : 'payable',
        rateLabel:
          savedSide === 'gave' && rateNum > 0
            ? formatSaikdaRate(rateNum, effectiveRatePeriod, hi, youGaveGotRateInputMode)
            : undefined,
        upiId,
        hi,
      }),
    });
    refreshLoans();
  };

  const handleConfirmReverseEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget) return;
    const entry = reverseTarget.entry;
    const ok = reversePartyPassbookEntry(entry, reverseReason.trim() || undefined);
    if (
      !ok &&
      (entry.type === 'payment' ||
        entry.type === 'topup' ||
        entry.type === 'capitalized' ||
        entry.type === 'waiver' ||
        entry.type === 'rate_change')
    ) {
      reverseLoanEvent(entry.loanId, entry.type, entry.id, reverseReason.trim() || undefined);
    }
    haptics.tap();
    showToast(
      hi ? 'प्रविष्टि रद्द की गई व हिसाब अपडेट हुआ' : 'Entry reversed and ledger recalculated',
      'added'
    );
    refreshLoans();
    setReverseTarget(null);
    setReverseReason('');
  };

  const handleConfirmReopenLoan = () => {
    if (!reopenTargetLoan) return;
    reopenSettledLoan(
      reopenTargetLoan.id,
      hi ? 'खाता फिर खोला गया' : 'Settled loan reopened'
    );
    haptics.tap();
    setReopenTargetLoan(null);
    showToast(hi ? 'चुकता खाता फिर से खुल गया' : 'Settled loan reopened', 'added');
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

  const handleExportNoDuesPdf = async (loan: InterestLoan) => {
    haptics.tap();
    const base64 = buildNoDuesCertificatePdfBase64({
      businessName,
      loan,
      generatedDate: getTodayIso(),
    });
    if (!base64) {
      showToast(hi ? 'नो-ड्यूज़ PDF तैयार नहीं हो सकी' : 'Could not generate No-Dues PDF', 'error');
      return;
    }
    const res = await saveAndShareDocument({
      fileName: `ucred-no-dues-${loan.personName.toLowerCase().replace(/[^a-z0-9]/g, '-')}.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: hi ? 'नो-ड्यूज़ प्रमाणपत्र' : 'No-Dues Certificate',
      text: hi ? `${loan.personName} का चुकता प्रमाणपत्र` : `No-Dues receipt for ${loan.personName}`,
    });
    dispatchIslandToast({
      kind: res.success ? 'added' : 'error',
      title: res.success
        ? hi
          ? 'नो-ड्यूज़ PDF सेव हो गया'
          : 'No-Dues PDF saved'
        : res.error || (hi ? 'PDF सेव नहीं हो सकी' : 'Could not save PDF'),
    });
  };

  const handlePrintThermalReceipt = async (loan: InterestLoan) => {
    haptics.tap();
    try {
      const refDate = passbookAsOfDate || getTodayIso();
      const metrics = calculateLoanMetrics(loan, refDate);
      const bytes = formatEscPosLoanReceipt(loan, businessName, refDate, metrics);
      await printEscPosViaBluetooth(bytes);
      dispatchIslandToast({
        kind: 'added',
        title: hi ? 'थर्मल पर्ची प्रिंट हो गई' : 'Thermal receipt printed',
      });
    } catch (err) {
      dispatchIslandToast({
        kind: 'error',
        title:
          err instanceof Error
            ? err.message
            : hi
              ? 'प्रिंटर से जुड़ नहीं सका'
              : 'Could not connect to thermal printer',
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
      setNewForm((p) => ({ ...p, collateralPhotoUri: idbRef }));
      showToast(hi ? 'फोटो जुड़ गया' : 'Photo attached');
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteLoan = () => {
    if (!deleteTargetLoan) return;
    haptics.swipe();
    const targetPersonKey = deleteTargetLoan.personName.trim().toLowerCase();
    const remainingForPerson = scopedLoans.filter(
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

  const handleExportInterestPdf = (
    targetLoans: InterestLoan[],
    titleSlug: string,
    titleOverride?: string
  ) => {
    haptics.tap();
    if (targetLoans.length === 0) {
      showToast(hi ? 'कोई ब्याज खाता नहीं मिला' : 'No interest loans to export', 'error');
      return;
    }
    const evalDate = selectedPersonKey ? passbookAsOfDate || getTodayIso() : portfolioEvalDate;
    setPdfFromDate('');
    setPdfToDate(evalDate);
    setPdfExportTarget({
      loans: targetLoans,
      titleSlug,
      titleOverride,
    });
  };

  const pdfCurrentFyRange = useMemo(() => {
    if (!activeFyId || activeFyId === 'all') return null;
    return getFinancialYearRange(activeFyId);
  }, [activeFyId]);

  const pdfMatchStats = useMemo(() => {
    if (!pdfExportTarget) return { loanCount: 0, txCount: 0 };
    const evalDate = selectedPersonKey ? passbookAsOfDate || todayIso : portfolioEvalDate;
    const effectiveTo = pdfToDate && pdfToDate >= (pdfFromDate || '') ? pdfToDate : evalDate;
    const effectiveFrom = pdfFromDate && pdfFromDate <= effectiveTo ? pdfFromDate : '';
    const matchingLoans = pdfExportTarget.loans.filter((l) => {
      if (l.reversedAt) return false;
      if (l.startDate > effectiveTo) return false;
      if (effectiveFrom && l.settledAt && l.settledAt < effectiveFrom) return false;
      return true;
    });
    const entries = buildPartyPassbookEntries(matchingLoans, effectiveTo, {
      includeReversed: false,
    }).filter((e) => !effectiveFrom || e.date >= effectiveFrom);
    return { loanCount: matchingLoans.length, txCount: entries.length };
  }, [pdfExportTarget, pdfFromDate, pdfToDate, selectedPersonKey, passbookAsOfDate, portfolioEvalDate, todayIso]);

  const handleConfirmExportPdf = async () => {
    if (!pdfExportTarget) return;
    haptics.tap();
    const target = pdfExportTarget;
    const evalDate = selectedPersonKey ? passbookAsOfDate || getTodayIso() : portfolioEvalDate;
    const effectiveTo = pdfToDate && pdfToDate >= (pdfFromDate || '') ? pdfToDate : evalDate;
    const effectiveFrom = pdfFromDate && pdfFromDate <= effectiveTo ? pdfFromDate : undefined;

    const base64 = buildInterestStatementPdfBase64({
      businessName,
      upiId,
      loans: target.loans,
      fyLabel: fyLabel || (hi ? 'सभी वर्ष' : 'All Time'),
      refDateIso: effectiveTo,
      fromDate: effectiveFrom,
      toDate: effectiveTo,
      titleOverride: target.titleOverride,
    });
    setPdfExportTarget(null);
    if (!base64) {
      showToast(hi ? 'PDF तैयार नहीं हो सकी' : 'Could not generate PDF statement', 'error');
      return;
    }
    const cleanSlug = target.titleSlug.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'interest';
    const rangeTag = effectiveFrom ? `${effectiveFrom} to ${effectiveTo}` : fyLabel || (hi ? 'सभी वर्ष' : 'All Time');
    const res = await saveAndShareDocument({
      fileName: `ucred-${cleanSlug}-interest-statement.pdf`,
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: target.titleOverride || (hi ? 'ब्याज खाता विवरण' : 'Interest Statement'),
      text: `${hi ? 'ब्याज विवरण' : 'Interest statement'} (${rangeTag})`,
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
      case 'compound_auto':
        return hi ? 'चक्रवृद्धि ब्याज (ऑटो)' : 'Auto Compounded';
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

  const liveFractionToday = !isPortfolioSimulated
    ? computeLiveSecondFractionAccrual(heroSummary.dailyRateAmount, liveTickNow)
    : 0;

  return (
    <div className="w-full max-w-[480px] mx-auto min-h-0 flex-1 flex flex-col relative px-1 pt-2 pb-32 text-[var(--ink)]">
      {selectedGroup ? (
        /* BYAJ KHATA PARTY PASSBOOK */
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
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-full ios-liquid-glass-regular text-xs font-semibold text-[var(--ink)] active:scale-[0.965] transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.6} />
              <span>{hi ? 'वापस' : 'Back'}</span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleExportInterestPdf(
                    selectedGroup.loans.map((item) => item.loan),
                    selectedGroup.personName,
                    `${selectedGroup.personName} · ${hi ? 'ब्याज पासबुक' : 'Interest Passbook'}`
                  )
                }
                aria-label={hi ? 'PDF विवरण' : 'Download PDF Statement'}
                className="w-11 h-11 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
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
                      hi,
                      {
                        upiId,
                        businessName,
                        tone: selectedGroup.overdueCount > 0 ? 'urgent' : 'polite',
                      }
                    ),
                    selectedGroup.personPhone
                  )
                }
                aria-label={hi ? 'भेजें' : 'Share Statement'}
                className="w-11 h-11 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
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
                className="min-h-[44px] inline-flex items-center gap-1 px-3.5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold tactile-key-primary active:scale-[0.965] transition"
              >
                <Plus className="w-4 h-4" strokeWidth={1.6} />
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
                    className="w-11 h-11 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                  >
                    <Phone className="w-4 h-4" strokeWidth={1.6} />
                  </a>
                  <a
                    href={buildSmsUrl(
                      selectedGroup.personPhone,
                      hi
                        ? `Ucred: नमस्ते ${selectedGroup.personName} जी, ${businessName} पर आपका कुल ब्याज हिसाब ${formatExactINR(selectedGroup.totalDue)} है।`
                        : `Ucred: Dear ${selectedGroup.personName}, your current interest balance with ${businessName} is ${formatExactINR(selectedGroup.totalDue)}.`
                    )}
                    aria-label={hi ? 'SMS भेजें' : 'Send SMS'}
                    className="w-11 h-11 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                  >
                    <Smartphone className="w-4 h-4" strokeWidth={1.6} />
                  </a>
                </>
              )}
              {(() => {
                const selHasGiven = selectedGroup.loans.some((x) => x.loan.direction === 'given');
                const selHasTaken = selectedGroup.loans.some((x) => x.loan.direction === 'taken');
                const selIsMixed =
                  (selectedGroup.givenDue > 0 && selectedGroup.takenDue > 0) ||
                  (selectedGroup.givenDue === 0 &&
                    selectedGroup.takenDue === 0 &&
                    selHasGiven &&
                    selHasTaken);
                const selIsBorrow =
                  (selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0) ||
                  (selectedGroup.givenDue === 0 &&
                    selectedGroup.takenDue === 0 &&
                    selHasTaken &&
                    !selHasGiven);

                return (
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                      selIsMixed
                        ? 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                        : selIsBorrow
                          ? 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                          : 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                    }`}
                  >
                    {selIsMixed
                      ? hi
                        ? 'लेना व देना'
                        : 'Lent & Borrowed'
                      : selIsBorrow
                        ? hi
                          ? 'देना है'
                          : 'You Borrowed'
                        : hi
                          ? 'लेना है'
                          : 'You Lent'}
                  </span>
                );
              })()}
            </div>
          </div>

          {/* Collapsible As-Of Date Simulator Strip (toggled cleanly from Balance Card) */}
          {showPassbookAsOfBar && (
            <div className="rounded-2xl ios-liquid-glass-regular px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar className="w-4 h-4 text-[var(--brand)] shrink-0" strokeWidth={1.7} />
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)] truncate">
                    {hi ? 'तारीख तक हिसाब' : 'Calculate As Of'}
                  </span>
                </div>
                <input
                  type="date"
                  value={passbookAsOfDate}
                  onChange={(e) => setPassbookAsOfDate(e.target.value || getTodayIso())}
                  aria-label={hi ? 'तारीख तक हिसाब' : 'Calculate interest as of date'}
                  className="min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-2.5 text-xs font-semibold text-[var(--ink)] outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { label: copy.today, target: todayIso },
                  { label: '+15d', target: addDaysToIso(passbookAsOfDate || todayIso, 15) },
                  { label: '+1m', target: addMonthsToIso(passbookAsOfDate || todayIso, 1) },
                  { label: '+6m', target: addMonthsToIso(passbookAsOfDate || todayIso, 6) },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setPassbookAsOfDate(preset.target);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                      preset.label === copy.today && passbookAsOfDate === todayIso
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedGroup.shadowMismatchCount > 0 && (
            <div
              role="alert"
              className="rounded-2xl bg-[var(--credit-tint)] border border-[var(--credit-red)] px-3.5 py-2.5 text-xs text-[var(--credit-red)] font-bold flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="block">Calculation mismatch, do not trust this number</span>
                {selectedGroup.shadowMismatchDetails.map((det, idx) => (
                  <span key={idx} className="block font-normal text-[10px] mt-0.5 break-words opacity-90">
                    {det}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* ByajKhata-Clarity Passbook Balance Card + See Calculation Proof Trigger */}
          {(() => {
            const netDueSigned = selectedGroup.netDue;
            const netPrincipalSigned =
              Math.round((selectedGroup.givenPrincipal - selectedGroup.takenPrincipal) * 100) / 100;
            const netInterestSigned =
              Math.round((selectedGroup.givenInterest - selectedGroup.takenInterest) * 100) / 100;
            const isReceivable = netDueSigned > 0.005;
            const isPayable = netDueSigned < -0.005;

            return (
              <div className="rounded-[24px] ios27-ceramic-tile p-4 space-y-3 font-tabular">
                <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-[var(--glass-border)]">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-[var(--ink)] block">
                      {isReceivable
                        ? hi
                          ? 'बकाया (आपको मिलेंगे)'
                          : "Balance (you'll get)"
                        : isPayable
                          ? hi
                            ? 'बकाया (आपको देने हैं)'
                            : "Balance (you'll give)"
                          : hi
                            ? 'हिसाब चुकता'
                            : 'Balance Settled'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPassbookAsOfBar((v) => !v)}
                      className="min-h-[44px] -my-2 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--brand)] hover:underline"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        {passbookAsOfDate === todayIso
                          ? hi
                            ? 'आज तक'
                            : 'As of today'
                          : `${hi ? 'तारीख:' : 'As of'} ${passbookAsOfDate}`}
                      </span>
                    </button>
                  </div>

                  <span
                    className={`font-display text-2xl font-extrabold shrink-0 ${
                      isReceivable
                        ? 'text-[var(--debit-green)]'
                        : isPayable
                          ? 'text-[var(--credit-red)]'
                          : 'text-[var(--ink)]'
                    }`}
                  >
                    <OdometerNumber
                      value={Math.abs(netDueSigned)}
                      exact
                    />
                  </span>
                </div>

                {/* Hairline Pending Principal / Pending Interest / Daily Rate */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--ink-muted)] block">
                      {hi ? 'बकाया मूलधन' : 'Pending Principal'}
                    </span>
                    <span className="font-bold text-[var(--ink)] truncate block mt-0.5">
                      {netPrincipalSigned < -0.005 ? '-' : ''}
                      {formatExactINR(Math.abs(netPrincipalSigned))}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--ink-muted)] block">
                      {hi ? 'बकाया ब्याज' : 'Pending Interest'}
                    </span>
                    <span
                      className={`font-bold truncate block mt-0.5 ${
                        netInterestSigned > 0.005
                          ? 'text-[var(--debit-green)]'
                          : netInterestSigned < -0.005
                            ? 'text-[var(--credit-red)]'
                            : 'text-[var(--ink)]'
                      }`}
                    >
                      {netInterestSigned > 0.005 ? '+' : netInterestSigned < -0.005 ? '-' : ''}
                      {formatExactINR(Math.abs(netInterestSigned))}
                    </span>
                  </div>
                  <div className="min-w-0 text-right">
                    <span className="text-[10px] text-[var(--ink-muted)] block">
                      {hi ? 'दैनिक ब्याज' : 'Daily Rate'}
                    </span>
                    <span
                      className={`font-bold truncate block mt-0.5 ${
                        selectedGroup.isAllPaused || selectedGroup.isAllSettled
                          ? 'text-[var(--ink-muted)]'
                          : isPayable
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
                          : `${isPayable ? '-' : '+'}${formatExactINR(selectedGroup.totalDailyRate)}/${
                              hi ? 'दि' : 'd'
                            }`}
                    </span>
                  </div>
                </div>

                {Math.abs(selectedGroup.roundingAdjustment) >= 0.005 && (
                  <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] pt-1 border-t border-[var(--glass-border)]/60">
                    <span>{hi ? '₹1 राउंडिंग अंतर' : 'Rounding Difference (Nearest ₹1)'}</span>
                    <span className="font-semibold text-[var(--ink)]">
                      {selectedGroup.roundingAdjustment >= 0 ? '+' : '-'}
                      {formatExactINR(Math.abs(selectedGroup.roundingAdjustment))}
                    </span>
                  </div>
                )}

                {selectedGroup.totalOverpayment > 0 && (
                  <div className="flex items-center justify-between text-[10px] text-[var(--alert-amber)] font-semibold">
                    <span>{hi ? 'अतिरिक्त भुगतान (Overpayment)' : 'Overpayment excess'}</span>
                    <span>{formatExactINR(selectedGroup.totalOverpayment)}</span>
                  </div>
                )}

                {selectedGroup.nextCompoundDate && (
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 pt-1 border-t border-[var(--glass-border)]/60">
                    {hi
                      ? `अगली चक्रवृद्धि तारीख: ${selectedGroup.nextCompoundDate}`
                      : `Next compounding rollover: ${selectedGroup.nextCompoundDate}`}
                  </p>
                )}

                {/* Proof Line */}
                <p className="text-[10px] text-[var(--ink-muted)] pt-1 border-t border-[var(--glass-border)]/60 break-words">
                  {selectedGroup.proofEquation}
                </p>

                {/* Compact Proofsheet & Utility Row */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {selectedGroup.loans[0]?.loan && (
                      <button
                        type="button"
                        onClick={() => openEditRulesModal(selectedGroup.loans[0].loan)}
                        className="min-h-[44px] text-[var(--ink-muted)] hover:text-[var(--ink)] font-semibold text-[11px] inline-flex items-center gap-1 active:scale-95 transition truncate"
                        title={hi ? 'ब्याज दर व नियम बदलें' : 'Change Rate & Rules'}
                      >
                        <span className="truncate underline decoration-dotted underline-offset-2">
                          {selectedGroup.hasMixedRates
                            ? hi
                              ? selectedGroup.rateSummaryLabelHi
                              : selectedGroup.rateSummaryLabelEn
                            : `${formatCleanRateLabel(
                                selectedGroup.loans[0].loan.ratePct,
                                selectedGroup.loans[0].loan.ratePeriod,
                                hi,
                                selectedGroup.loans[0].loan.rateInputMode
                              )} · ${getDayCountRuleLabel(
                                selectedGroup.loans[0].loan.dayCountConvention,
                                hi
                              )}`}
                        </span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setShowCalculationSheet(true);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[var(--brand-tint)] text-[var(--brand)] font-bold text-xs inline-flex items-center gap-1.5 active:scale-95 transition shrink-0 ml-auto"
                  >
                    <Calculator className="w-4 h-4" />
                    <span>{hi ? 'तारीख़वार हिसाब देखें' : 'See calculations'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Dual Thumb-Zone Primary CTAs: ↑ You Gave / ↓ You Got */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => openYouGaveGotSheet('gave')}
              className="min-h-[46px] rounded-2xl bg-[var(--credit-red)] text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.97] transition"
            >
              <ArrowUpRight className="w-4 h-4" strokeWidth={2.2} />
              <span>{hi ? 'आपने दिया' : 'You Gave'}</span>
            </button>
            <button
              type="button"
              onClick={() => openYouGaveGotSheet('got')}
              className="min-h-[46px] rounded-2xl bg-[var(--debit-green)] text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.97] transition"
            >
              <ArrowDownLeft className="w-4 h-4" strokeWidth={2.2} />
              <span>{hi ? 'आपको मिला' : 'You Got'}</span>
            </button>
          </div>

          {/* 2-COLUMN "YOU GAVE / YOU GOT" PASSBOOK LEDGER TABLE */}
          {(() => {
            const activeRows = passbookEntries.filter((e) => !e.isReversed);
            const totalGaveCol =
              Math.round(
                activeRows
                  .filter((e) => e.entrySide === 'gave')
                  .reduce((s, e) => s + e.amount, 0) * 100
              ) / 100;
            const totalGotCol =
              Math.round(
                activeRows
                  .filter((e) => e.entrySide === 'got')
                  .reduce((s, e) => s + e.amount, 0) * 100
              ) / 100;

            return (
              <div className="space-y-2">
                {reversedEventsCount > 0 && (
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] text-[var(--ink-muted)] font-medium">
                      {hi
                        ? `${reversedEventsCount} रद्द प्रविष्टियां मौजूद`
                        : `${reversedEventsCount} reversed ${reversedEventsCount === 1 ? 'entry' : 'entries'} in log`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIncludeReversedPassbook((v) => !v)}
                      className="min-h-[44px] px-3.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-bold text-[var(--brand)] active:scale-95 transition"
                    >
                      {includeReversedPassbook
                        ? hi
                          ? 'रद्द प्रविष्टियां छुपाएं'
                          : 'Hide Reversed'
                        : hi
                          ? 'रद्द प्रविष्टियां दिखाएं'
                          : 'Show Reversed'}
                    </button>
                  </div>
                )}

                {passbookEntries.length === 0 ? (
                  <div className="rounded-[22px] ios-liquid-glass-regular p-5 text-center text-xs text-[var(--ink-muted)]">
                    {hi
                      ? `${passbookAsOfDate} तक कोई लेन-देन दर्ज नहीं है`
                      : `No passbook entries up to ${passbookAsOfDate}`}
                  </div>
                ) : (
                  <div className="rounded-[22px] ios-liquid-glass-regular overflow-hidden border border-[var(--glass-border)] font-tabular">
                    {/* 3-Column Sticky Ledger Header */}
                    <div className="grid grid-cols-[1.28fr_1fr_1fr] bg-[var(--surface-subtle)] border-b border-[var(--glass-border)] text-[11px]">
                      <div className="px-3 py-2.5 flex flex-col justify-center">
                        <span className="font-bold text-[var(--ink)]">
                          {hi ? 'कुल' : 'Total'}
                        </span>
                        <span className="text-[10px] text-[var(--ink-muted)]">
                          {hi ? `प्रविष्टि: ${activeRows.length}` : `Entries: ${activeRows.length}`}
                        </span>
                      </div>
                      <div className="px-2.5 py-2.5 text-right border-l border-[var(--glass-border)] bg-[var(--credit-tint)]/55">
                        <span className="text-[10px] font-medium text-[var(--ink-muted)] block">
                          {hi ? 'आपने दिया' : 'You Gave'}
                        </span>
                        <span className="font-bold text-[var(--credit-red)] text-xs">
                          {formatExactINR(totalGaveCol)}
                        </span>
                      </div>
                      <div className="px-2.5 py-2.5 text-right border-l border-[var(--glass-border)] bg-[var(--debit-tint)]/55">
                        <span className="text-[10px] font-medium text-[var(--ink-muted)] block">
                          {hi ? 'आपको मिला' : 'You Got'}
                        </span>
                        <span className="font-bold text-[var(--debit-green)] text-xs">
                          {formatExactINR(totalGotCol)}
                        </span>
                      </div>
                    </div>

                    {/* Chronological Rows (Latest on top) */}
                    <div className="divide-y divide-[var(--glass-border)]">
                      {passbookEntries.map((entry) => {
                        const isGave = entry.entrySide === 'gave';
                        const isGot = entry.entrySide === 'got';
                        const isCompoundAuto = entry.type === 'compound_auto';
                        const daysBadge = `${entry.durationDaysToRef ?? 0}${hi ? 'दि' : 'D'}`;

                        if (isCompoundAuto) {
                          const meta = entry.compoundCycleMeta;
                          const outcomeLabel =
                            meta?.settlementOutcome === 'paid_on_time'
                              ? hi
                                ? 'समय पर ब्याज जमा · ₹0 जुड़ा'
                                : 'Paid on time · ₹0 compounded'
                              : meta?.settlementOutcome === 'principal_reduced'
                                ? hi
                                  ? 'ब्याज + मूलधन जमा · ₹0 जुड़ा'
                                  : 'Interest + Principal paid · ₹0'
                                : meta?.settlementOutcome === 'compounded_partial'
                                  ? hi
                                    ? 'आंशिक भुगतान · शेष ब्याज जुड़ा'
                                    : 'Partial paid · Remainder compounded'
                                  : hi
                                    ? 'चक्रवृद्धि पर पूरा ब्याज जुड़ा'
                                    : 'Unpaid · Full interest compounded';

                          const freqTxt = entry.compoundFrequency
                            ? getCompoundFrequencyLabel(entry.compoundFrequency, hi)
                            : '';

                          const showOnGaveSide = entry.direction === 'given';

                          return (
                            <div
                              key={entry.id}
                              className="grid grid-cols-[1.28fr_1fr_1fr] items-stretch bg-amber-500/[0.06]"
                            >
                              <div className="px-3 py-2.5 min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-[var(--ink)]">
                                    {entry.date}
                                  </span>
                                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                    · {hi ? `चक्र #${meta?.cycleIndex || 1}` : `Cycle #${meta?.cycleIndex || 1}`}
                                  </span>
                                </div>
                                <p className="text-[10px] font-bold text-amber-800 dark:text-amber-200 truncate">
                                  #{entry.loanNumber} · {hi ? 'चक्रवृद्धि' : 'Compound'}
                                  {freqTxt ? ` (${freqTxt})` : ''}
                                </p>
                                <p className="text-[10px] font-semibold text-[var(--ink-muted)] leading-snug">
                                  {outcomeLabel}
                                </p>
                                {meta && (
                                  <p className="text-[10px] text-[var(--ink-muted)] truncate">
                                    {hi ? 'आधार:' : 'Base:'} {formatExactINR(meta.principalBefore)} →{' '}
                                    <span className="font-bold text-[var(--ink)]">
                                      {formatExactINR(meta.principalAfter)}
                                    </span>
                                  </p>
                                )}
                              </div>

                              <div className="px-2.5 py-2.5 text-right border-l border-[var(--glass-border)] bg-[var(--credit-tint)]/25 flex flex-col justify-center">
                                {showOnGaveSide ? (
                                  <>
                                    <span
                                      className={`text-xs font-extrabold block ${
                                        entry.amount > 0
                                          ? 'text-amber-700 dark:text-amber-300'
                                          : 'text-[var(--debit-green)]'
                                      }`}
                                    >
                                      {entry.amount > 0 ? `+${formatExactINR(entry.amount)}` : '₹0'}
                                    </span>
                                    <span className="text-[10px] text-[var(--ink-muted)] block mt-0.5">
                                      {entry.amount > 0
                                        ? hi
                                          ? 'मूलधन में जुड़ा'
                                          : 'Into base'
                                        : hi
                                          ? 'समय पर जमा'
                                          : 'Cleared'}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-xs text-[var(--ink-muted)]/40">—</span>
                                )}
                              </div>

                              <div className="px-2.5 py-2.5 text-right border-l border-[var(--glass-border)] bg-[var(--debit-tint)]/25 flex flex-col justify-center">
                                {!showOnGaveSide ? (
                                  <>
                                    <span
                                      className={`text-xs font-extrabold block ${
                                        entry.amount > 0
                                          ? 'text-amber-700 dark:text-amber-300'
                                          : 'text-[var(--debit-green)]'
                                      }`}
                                    >
                                      {entry.amount > 0 ? `+${formatExactINR(entry.amount)}` : '₹0'}
                                    </span>
                                    <span className="text-[10px] text-[var(--ink-muted)] block mt-0.5">
                                      {entry.amount > 0
                                        ? hi
                                          ? 'मूलधन में जुड़ा'
                                          : 'Into base'
                                        : hi
                                          ? 'समय पर जमा'
                                          : 'Cleared'}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-xs text-[var(--ink-muted)]/40">—</span>
                                )}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={entry.id}
                            className={`grid grid-cols-[1.28fr_1fr_1fr] items-stretch ${
                              entry.isReversed ? 'opacity-55' : ''
                            }`}
                          >
                            {/* Left Metadata Cell */}
                            <div className="px-3 py-2.5 min-w-0 flex flex-col justify-between gap-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-[var(--ink)]">
                                  {entry.date}
                                </span>
                                <span className="text-[10px] font-semibold text-[var(--ink-muted)]">
                                  · {daysBadge}
                                </span>
                                {entry.isReversed && (
                                  <span className="text-[10px] font-bold text-[var(--credit-red)]">
                                    · {hi ? 'रद्द' : 'Rev'}
                                  </span>
                                )}
                              </div>

                              <p className="text-[10px] text-[var(--ink-muted)] truncate">
                                {entry.entrySide === 'system'
                                  ? formatPassbookEventLabel(entry.type, entry.direction)
                                  : `#${entry.loanNumber}${
                                      entry.ratePct !== undefined && entry.ratePeriod
                                        ? ` · ${formatCleanRateLabel(
                                            entry.ratePct,
                                            entry.ratePeriod,
                                            hi,
                                            selectedGroup.loans.find((x) => x.loan.id === entry.loanId)
                                              ?.loan.rateInputMode
                                          )}`
                                        : ''
                                    }`}
                                {entry.interestType === 'compound' && (
                                  <span className="text-amber-700 dark:text-amber-300 font-bold">
                                    {' '}
                                    · {hi ? 'चक्रवृद्धि' : 'Compound'}
                                    {entry.compoundFrequency
                                      ? ` (${getCompoundFrequencyLabel(entry.compoundFrequency, hi)})`
                                      : ''}
                                  </span>
                                )}
                              </p>

                              {entry.note && (
                                <p className="text-[10px] text-[var(--ink-muted)] italic truncate">
                                  {entry.note}
                                </p>
                              )}

                              {!entry.isReversed && (
                                <div className="flex items-center gap-1 flex-wrap -ml-1.5">
                                  {entry.entrySide !== 'system' &&
                                    (entry.type === 'loan_start' ||
                                      entry.type === 'topup' ||
                                      entry.type === 'payment') && (
                                      <button
                                        type="button"
                                        onClick={() => openEditPassbookEntry(entry)}
                                        aria-label={hi ? 'बदलें' : 'Edit entry'}
                                        className="min-h-[44px] px-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand)] hover:opacity-80 transition"
                                      >
                                        <Pencil className="w-3 h-3" />
                                        <span>{hi ? 'बदलें' : 'Edit'}</span>
                                      </button>
                                    )}
                                  {(entry.reversible || Boolean(entry.entryGroupId)) && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        haptics.tap();
                                        setReverseReason('');
                                        setReverseTarget({ entry });
                                      }}
                                      aria-label={hi ? 'रद्द करें' : 'Undo entry'}
                                      className="min-h-[44px] px-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--alert-amber)] transition"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>{hi ? 'रद्द' : 'Undo'}</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Middle Column: You Gave */}
                            <div className="px-2.5 py-2.5 text-right border-l border-[var(--glass-border)] bg-[var(--credit-tint)]/35 flex flex-col justify-center">
                              {isGave && entry.amount > 0 ? (
                                <>
                                  <span
                                    className={`text-sm font-extrabold block ${
                                      entry.isReversed
                                        ? 'line-through text-[var(--ink-muted)]'
                                        : 'text-[var(--credit-red)]'
                                    }`}
                                  >
                                    {formatExactINR(entry.amount)}
                                  </span>
                                  {(entry.type === 'payment' ||
                                    entry.type === 'waiver' ||
                                    (entry.principalPart || 0) > 0 ||
                                    (entry.interestPart || 0) > 0) && (
                                    <span className="text-[10px] text-[var(--ink-muted)] leading-tight mt-0.5 block">
                                      {hi ? 'मूलधन जमा' : 'Prin Paid'}:{' '}
                                      {formatExactINR(entry.principalPart || 0)}
                                      <br />
                                      {hi ? 'ब्याज जमा' : 'Int Paid'}:{' '}
                                      {formatExactINR(entry.interestPart || 0)}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-xs text-[var(--ink-muted)]/40">—</span>
                              )}
                            </div>

                            {/* Right Column: You Got */}
                            <div className="px-2.5 py-2.5 text-right border-l border-[var(--glass-border)] bg-[var(--debit-tint)]/35 flex flex-col justify-center">
                              {isGot && entry.amount > 0 ? (
                                <>
                                  <span
                                    className={`text-sm font-extrabold block ${
                                      entry.isReversed
                                        ? 'line-through text-[var(--ink-muted)]'
                                        : 'text-[var(--debit-green)]'
                                    }`}
                                  >
                                    {formatExactINR(entry.amount)}
                                  </span>
                                  {(entry.type === 'payment' ||
                                    entry.type === 'waiver' ||
                                    (entry.principalPart || 0) > 0 ||
                                    (entry.interestPart || 0) > 0) && (
                                    <span className="text-[10px] text-[var(--ink-muted)] leading-tight mt-0.5 block">
                                      {hi ? 'मूलधन जमा' : 'Prin Paid'}:{' '}
                                      {formatExactINR(entry.principalPart || 0)}
                                      <br />
                                      {hi ? 'ब्याज जमा' : 'Int Paid'}:{' '}
                                      {formatExactINR(entry.interestPart || 0)}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-xs text-[var(--ink-muted)]/40">—</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Collapsible Individual Loan Accounts & Actions Drawer (Strictly Tags Compound Loans Only) */}
          {selectedGroup.loans.length > 0 && (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setShowPassbookLoanCards((v) => !v);
                }}
                className="w-full min-h-[44px] rounded-[20px] ios-liquid-glass-regular px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:scale-[0.99] transition"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Layers className="w-4 h-4 text-[var(--brand)] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-[var(--ink)] block truncate">
                      {hi
                        ? `खाता नियम व व्यक्तिगत ऋण (${selectedGroup.loans.length})`
                        : `Loan Accounts & Rules (${selectedGroup.loans.length})`}
                    </span>
                    <span className="text-[10px] text-[var(--ink-muted)] block truncate">
                      {selectedGroup.hasAnyCompoundLoan
                        ? hi
                          ? 'चक्रवृद्धि नियम, ब्याज रोक, दर बदलाव व PDF'
                          : 'Compound schedules, pause, revise rate & documents'
                        : hi
                          ? 'ब्याज रोक, दर बदलाव, चुकता व PDF'
                          : 'Pause interest, revise rate, settle & PDF'}
                    </span>
                  </div>
                </div>
                {showPassbookLoanCards ? (
                  <ChevronUp className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                )}
              </button>

              {showPassbookLoanCards && (
                <div className="space-y-2.5">
                  {selectedGroup.loans.map(({ loan, metrics }, idx) => (
                    <InterestLoanCard
                      key={loan.id}
                      loan={loan}
                      metrics={metrics}
                      index={idx}
                      hi={hi}
                      copy={copy}
                      asOfDate={passbookAsOfDate || todayIso}
                      expandedSlices={Boolean(expandedLoanSlicesMap[loan.id])}
                      expandedTools={Boolean(expandedLoanToolsMap[loan.id])}
                      onToggleSlices={() =>
                        setExpandedLoanSlicesMap((prev) => ({
                          ...prev,
                          [loan.id]: !prev[loan.id],
                        }))
                      }
                      onToggleTools={() =>
                        setExpandedLoanToolsMap((prev) => ({
                          ...prev,
                          [loan.id]: !prev[loan.id],
                        }))
                      }
                      onOpenPayment={openPaymentModal}
                      onOpenTopUp={openAddPrincipal}
                      onOpenReviseRate={openReviseRate}
                      onOpenEditRules={openEditRulesModal}
                      onOpenPause={openPauseModal}
                      onOpenSettle={openSettleModal}
                      onOpenReopen={(target) => setReopenTargetLoan(target)}
                      onDelete={(target) => setDeleteTargetLoan(target)}
                      onExportPdf={(target, cardIndex) =>
                        handleExportInterestPdf(
                          [target],
                          `${target.personName}-loan-${cardIndex + 1}`,
                          `${target.personName} · Loan #${cardIndex + 1}`
                        )
                      }
                      onShareWhatsApp={(target) =>
                        shareText(
                          generateInterestWhatsAppText(
                            target,
                            passbookAsOfDate || todayIso,
                            hi,
                            { upiId, businessName }
                          ),
                          target.personPhone
                        )
                      }
                      onBahiBadli={handleBahiBadli}
                      onPrintThermal={(target) => void handlePrintThermalReceipt(target)}
                      onExportPromissory={(target) => void handleExportPromissoryNote(target)}
                      onExportNotice={(target) => void handleExportLegalNotice(target)}
                      onExportNoDuesPdf={(target) => void handleExportNoDuesPdf(target)}
                      onShareNoDuesText={(target) =>
                        shareText(
                          generateNoDuesCertificateText(target, businessName, hi),
                          target.personPhone
                        )
                      }
                    />
                  ))}
                </div>
              )}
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
          <div className="flex items-start justify-between gap-2 px-1">
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-lg font-bold tracking-tight text-[var(--ink)] whitespace-nowrap">
                {hi ? 'ब्याज खाता' : 'Interest Book'}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                {fyLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      fyClick?.();
                    }}
                    className="min-h-[44px] -my-2 px-2.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-bold text-[var(--ink)] whitespace-nowrap shrink-0 active:scale-95 transition inline-flex items-center gap-1"
                    title={hi ? 'वित्तीय वर्ष चुनें' : 'Select Financial Year'}
                  >
                    <span>{fyLabel}</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                  </button>
                )}
                <p className="text-xs text-[var(--ink-muted)] truncate">
                  {hi
                    ? `${portfolio.activeCount} सक्रिय · ${personGroups.length} ${copy.contacts}`
                    : `${portfolio.activeCount} active ${portfolio.activeCount === 1 ? 'loan' : 'loans'} · ${personGroups.length} ${personGroups.length === 1 ? 'person' : 'people'}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleExportInterestPdf(
                    fyLoans,
                    'all-interest',
                    `${hi ? 'ब्याज खाता विवरण' : 'Interest Statement'} (${fyLabel || (hi ? 'सभी वर्ष' : 'All Time')})`
                  )
                }
                aria-label={hi ? 'PDF विवरण' : 'Export PDF Statement'}
                title={hi ? 'PDF विवरण' : 'Export PDF Statement'}
                className="w-11 h-11 rounded-full ios-liquid-glass-regular text-[var(--ink)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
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
                className="min-h-[44px] px-4 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-bold inline-flex items-center gap-1.5 tactile-key-primary transition shrink-0 will-change-transform"
              >
                <Plus className="w-4 h-4" strokeWidth={1.6} />
                <span>{hi ? 'नया खाता' : 'Add Loan'}</span>
              </motion.button>
            </div>
          </div>

          {portfolioShadowMismatches.length > 0 && (
            <div
              role="alert"
              className="rounded-2xl bg-[var(--credit-tint)] border border-[var(--credit-red)] px-3.5 py-2.5 text-xs text-[var(--credit-red)] font-bold flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="block">Calculation mismatch, do not trust this number</span>
                <span className="block font-normal text-[10px] mt-0.5 break-words opacity-90">
                  {portfolioShadowMismatches[0]}
                </span>
              </div>
            </div>
          )}

          {/* Portfolio Hero Card (Strictly Separated Lent vs Borrowed + Integrated As-Of Toggle) */}
          <div className="rounded-[24px] ios-liquid-glass-thick p-4 space-y-3 font-tabular">
            <div className="flex items-baseline justify-between gap-2 border-b border-[var(--glass-border)] pb-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    {heroSummary.statusLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPortfolioAsOfBar((v) => !v)}
                    aria-label={hi ? 'पोर्टफोलियो तारीख बदलें' : 'Toggle As Of date'}
                    className="min-h-[44px] -my-2 inline-flex items-center gap-1 px-2 rounded-lg bg-[var(--surface-subtle)] text-[11px] font-semibold text-[var(--brand)] shrink-0"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{isPortfolioSimulated ? portfolioEvalDate : copy.today}</span>
                  </button>
                </div>
                <span className="text-[11px] text-[var(--ink-muted)] font-medium block truncate mt-0.5">
                  {heroSummary.subtitle}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span
                  className={`font-display text-2xl font-extrabold block ${
                    heroSummary.headlineTone === 'positive'
                      ? 'text-[var(--debit-green)]'
                      : heroSummary.headlineTone === 'negative'
                        ? 'text-[var(--credit-red)]'
                        : 'text-[var(--ink)]'
                  }`}
                >
                  <OdometerNumber
                    value={heroSummary.headlineAmount}
                    exact
                  />
                </span>
                {liveFractionToday > 0 && activeFilter !== 'settled' && (
                  <span className="text-[10px] font-semibold text-[var(--ink-muted)] block">
                    {hi
                      ? `आज तक +${formatExactINR(liveFractionToday)}`
                      : `Today +${formatExactINR(liveFractionToday)}`}
                  </span>
                )}
              </div>
            </div>

            {showPortfolioAsOfBar && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--glass-border)]">
                <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  {hi ? 'दिनांक तक:' : 'Simulate As Of:'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="date"
                    value={portfolioAsOfDate}
                    onChange={(e) => setPortfolioAsOfDate(e.target.value || getTodayIso())}
                    aria-label={hi ? 'पोर्टफोलियो तारीख' : 'Portfolio evaluation date'}
                    className="min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-2.5 text-xs font-semibold text-[var(--ink)] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setPortfolioAsOfDate(addMonthsToIso(portfolioEvalDate, 1));
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-bold text-[var(--ink)] active:scale-95 transition"
                  >
                    +1m
                  </button>
                  {isPortfolioSimulated && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setPortfolioAsOfDate(todayIso);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--brand-tint)] text-[var(--brand)] text-xs font-bold active:scale-95 transition"
                    >
                      {copy.today}
                    </button>
                  )}
                </div>
              </div>
            )}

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
                    formatExactINR(heroSummary.principalAmount)
                  ) : (
                    <OdometerNumber
                      value={heroSummary.principalAmount}
                      exact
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
                    exact
                  />
                </span>
              </div>
            </div>

            {/* Smart Portfolio Dashboard KPIs: Principal Out, Accrued Interest, Paid Interest, Total Due, Due Today & Overdue */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--glass-border)] text-xs">
              <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 py-2 min-w-0">
                <span className="text-[10px] font-semibold text-[var(--ink-muted)] block truncate">
                  {hi ? 'बाहर गया मूलधन' : 'Principal Out'}
                </span>
                <span className="font-bold text-[var(--ink)] text-sm block truncate mt-0.5">
                  {formatExactINR(portfolio.givenPrincipal)}
                </span>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 py-2 min-w-0">
                <span className="text-[10px] font-semibold text-[var(--ink-muted)] block truncate">
                  {hi ? 'बकाया अर्जित ब्याज' : 'Accrued Interest'}
                </span>
                <span className="font-bold text-[var(--brand)] text-sm block truncate mt-0.5">
                  {formatExactINR(portfolio.totalLiveInterest)}
                </span>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 py-2 min-w-0">
                <span className="text-[10px] font-semibold text-[var(--ink-muted)] block truncate">
                  {hi ? 'मिला/जमा ब्याज' : 'Paid Interest'}
                </span>
                <span className="font-bold text-[var(--debit-green)] text-sm block truncate mt-0.5">
                  {formatExactINR(portfolio.totalPaidInterest)}
                </span>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 py-2 min-w-0">
                <span className="text-[10px] font-semibold text-[var(--ink-muted)] block truncate">
                  {hi ? 'कुल देय / बकाया' : 'Total Due'}
                </span>
                <span className="font-bold text-[var(--ink)] text-sm block truncate mt-0.5">
                  {formatExactINR(portfolio.totalDue)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  if (dueReminders.length > 0) {
                    const dueTodayItem = dueReminders.find((r) => r.reasonType === 'due_today');
                    if (dueTodayItem) {
                      openPersonPassbook(dueTodayItem.loan.personName.trim().toLowerCase());
                    }
                  }
                }}
                className="min-h-[44px] rounded-2xl bg-[var(--alert-tint)] border border-[var(--alert-amber)]/30 px-3 py-2 flex items-center justify-between gap-2 text-left active:scale-[0.98] transition"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-[var(--alert-amber)] block truncate">
                    {hi ? 'आज देय' : 'Due Today'} ({portfolio.dueTodayCount})
                  </span>
                  <span className="font-extrabold text-[var(--ink)] text-xs block truncate">
                    {formatExactINR(portfolio.dueTodayAmount)}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setActiveFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'));
                }}
                className={`min-h-[44px] rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 text-left active:scale-[0.98] transition ${
                  activeFilter === 'overdue'
                    ? 'bg-[var(--credit-red)] text-white border-[var(--credit-red)]'
                    : 'bg-[var(--credit-tint)] border-[var(--credit-red)]/30'
                }`}
              >
                <div className="min-w-0">
                  <span
                    className={`text-[10px] font-bold block truncate ${
                      activeFilter === 'overdue' ? 'text-white/90' : 'text-[var(--credit-red)]'
                    }`}
                  >
                    {hi ? 'तारीख पार (Overdue)' : 'Overdue'} ({portfolio.overdueCount})
                  </span>
                  <span
                    className={`font-extrabold text-xs block truncate ${
                      activeFilter === 'overdue' ? 'text-white' : 'text-[var(--ink)]'
                    }`}
                  >
                    {formatExactINR(portfolio.overdueAmount)}
                  </span>
                </div>
              </button>
            </div>

            {activeFilter === 'all' ? (
              (heroSummary.givenDailyRate > 0 || heroSummary.takenDailyRate > 0) && (
                <div
                  className={`grid pt-2 border-t border-[var(--glass-border)] text-[11px] ${
                    heroSummary.givenDailyRate > 0 && heroSummary.takenDailyRate > 0
                      ? 'grid-cols-2 divide-x divide-[var(--glass-border)]'
                      : 'grid-cols-1'
                  }`}
                >
                  {heroSummary.givenDailyRate > 0 && (
                    <div
                      className={`min-w-0 ${
                        heroSummary.takenDailyRate <= 0
                          ? 'flex items-center justify-between gap-2'
                          : 'pr-2'
                      }`}
                    >
                      <span className="text-[10px] font-semibold text-[var(--ink-muted)] block truncate">
                        {hi ? 'दैनिक ब्याज (लेना है)' : 'Daily Earned (Lent)'}
                      </span>
                      <span className="font-bold text-[var(--debit-green)] truncate block">
                        +{formatExactINR(heroSummary.givenDailyRate)}/{hi ? 'दिन' : 'day'}
                      </span>
                    </div>
                  )}
                  {heroSummary.takenDailyRate > 0 && (
                    <div
                      className={`min-w-0 ${
                        heroSummary.givenDailyRate <= 0
                          ? 'flex items-center justify-between gap-2'
                          : 'pl-2 text-right'
                      }`}
                    >
                      <span className="text-[10px] font-semibold text-[var(--ink-muted)] block truncate">
                        {hi ? 'दैनिक ब्याज (देना है)' : 'Daily Owed (Borrowed)'}
                      </span>
                      <span className="font-bold text-[var(--credit-red)] truncate block">
                        -{formatExactINR(heroSummary.takenDailyRate)}/{hi ? 'दिन' : 'day'}
                      </span>
                    </div>
                  )}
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

          {/* Smart Due & Installment Reminders Strip */}
          {dueReminders.length > 0 && (
            <div className="rounded-[22px] ios-liquid-glass-regular p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[var(--alert-amber)]" />
                  <span>
                    {hi
                      ? `बकाया व किस्त रिमाइंडर (${dueReminders.length})`
                      : `Due & EMI Reminders (${dueReminders.length})`}
                  </span>
                </span>
                {dueReminders.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowAllReminders((v) => !v)}
                    className="min-h-[44px] -my-2 px-2 text-[11px] font-bold text-[var(--brand)]"
                  >
                    {showAllReminders
                      ? hi
                        ? 'कम दिखाएं'
                        : 'Show less'
                      : hi
                        ? `सभी देखें (${dueReminders.length})`
                        : `View all (${dueReminders.length})`}
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {(showAllReminders ? dueReminders : dueReminders.slice(0, 2)).map((rem) => {
                  const reasonText =
                    rem.reasonType === 'installment_overdue'
                      ? hi
                        ? 'किस्त तारीख पार'
                        : 'EMI Overdue'
                      : rem.reasonType === 'installment_upcoming'
                        ? hi
                          ? 'आगामी किस्त'
                          : 'Upcoming EMI'
                        : rem.reasonType === 'overdue_due_date'
                          ? hi
                            ? 'वापसी तारीख पार'
                            : 'Past Due Date'
                          : rem.reasonType === 'due_today'
                            ? hi
                              ? 'आज देय'
                              : 'Due Today'
                            : hi
                              ? 'मासिक देय'
                              : 'Monthly Due';

                  return (
                    <div
                      key={`${rem.loan.id}-${rem.reasonType}`}
                      className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 py-2 flex items-center justify-between gap-2 font-tabular"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          openPersonPassbook(rem.loan.personName.trim().toLowerCase())
                        }
                        className="min-w-0 min-h-[44px] flex-1 text-left flex flex-col justify-center"
                      >
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-bold text-[var(--ink)] truncate">
                            {rem.loan.personName}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              rem.urgency === 'high'
                                ? 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                                : 'bg-[var(--alert-tint)] text-[var(--alert-amber)]'
                            }`}
                          >
                            {reasonText}
                          </span>
                        </div>
                        <span className="text-[10px] text-[var(--ink-muted)] block truncate">
                          {rem.dueDateIso} · {formatExactINR(rem.dueAmount)}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            shareText(
                              generateInterestWhatsAppText(rem.loan, portfolioEvalDate, hi, {
                                upiId,
                                businessName,
                                tone: rem.urgency === 'high' ? 'urgent' : 'polite',
                              }),
                              rem.loan.personPhone
                            )
                          }
                          aria-label={hi ? 'तकाज़ा भेजें' : `Remind ${rem.loan.personName}`}
                          className="min-h-[44px] px-3 rounded-xl bg-[var(--brand-tint)] text-[var(--brand)] text-[11px] font-bold active:scale-95 transition"
                        >
                          {hi ? 'तकाज़ा' : 'Remind'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openPaymentModal(rem.loan.id, rem.dueAmount)}
                          className={`min-h-[44px] px-3 rounded-xl text-[11px] font-bold active:scale-95 transition ${
                            rem.loan.direction === 'given'
                              ? 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                              : 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                          }`}
                        >
                          {rem.loan.direction === 'given' ? (hi ? 'लें' : 'Recv') : hi ? 'दें' : 'Pay'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search & Sort Controls */}
          {personGroups.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={hi ? 'नाम, फ़ोन या नोट से खोजें' : 'Search name, phone or note'}
                  aria-label={hi ? 'ब्याज खाता खोजें' : 'Search interest accounts'}
                  className="w-full min-h-[44px] rounded-xl ios-liquid-glass-regular pl-9 pr-11 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={hi ? 'खोज साफ़ करें' : 'Clear search'}
                    className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--ink-muted)] absolute right-0 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label={hi ? 'क्रम चुनें' : 'Sort loans by'}
                className="min-h-[44px] rounded-xl ios-liquid-glass-regular px-2.5 text-xs font-semibold text-[var(--ink)] outline-none shrink-0"
              >
                <option value="due_desc">{hi ? 'ज्यादा बाकी' : 'Highest Due'}</option>
                <option value="overdue_first">{hi ? 'तारीख पार' : 'Overdue First'}</option>
                <option value="rate_desc">{hi ? 'ज्यादा दर' : 'Highest Rate'}</option>
                <option value="recent">{hi ? 'सबसे नया' : 'Most Recent'}</option>
              </select>
            </div>
          )}

          {/* Filter Pills */}
          <SegmentedGlassStrip
            ariaLabel={hi ? 'ब्याज खाता फ़िल्टर' : 'Filter interest ledger'}
            items={[
              { id: 'all', label: copy.all },
              { id: 'given', label: hi ? 'दिया' : 'Lent' },
              { id: 'taken', label: hi ? 'लिया' : 'Borrowed' },
              { id: 'installment', label: hi ? 'किस्त' : 'EMI' },
              { id: 'overdue', label: copy.overdue },
              { id: 'settled', label: copy.settled },
            ]}
            activeId={activeFilter}
            onSelect={(id) => setActiveFilter(id as FilterTab)}
            layoutId="interestFilterPill"
            variant="pills"
            scrollMask={false}
            className="gap-1 [&_[role=tab]]:!px-2.5 [&_[role=tab]]:!text-[11px]"
          />

          {/* Person Cards List */}
          <SmoothListContainer className="space-y-2">
            {filteredGroups.length === 0 ? (
              <SmoothListItem key="interest-empty">
                <div className="rounded-[22px] ios-liquid-glass-regular p-6 text-center space-y-2">
                  <Percent
                    className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-50"
                    strokeWidth={1.6}
                  />
                  <p className="text-xs font-semibold text-[var(--ink)]">
                    {hi ? 'कोई ब्याज खाता नहीं मिला' : 'No interest loans found'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {hi
                      ? 'रोज़ के ब्याज, बिना ब्याज या किस्त खाता जोड़ने के लिए "नया खाता" दबाएं।'
                      : 'Tap "Add Loan" to track interest, 0% informal, or installment loans.'}
                  </p>
                </div>
              </SmoothListItem>
            ) : (
              filteredGroups.map((group) => {
                const hasGivenLoan = group.loans.some((x) => x.loan.direction === 'given');
                const hasTakenLoan = group.loans.some((x) => x.loan.direction === 'taken');
                const isMixed =
                  (group.takenDue > 0 && group.givenDue > 0) ||
                  (group.takenDue === 0 &&
                    group.givenDue === 0 &&
                    hasGivenLoan &&
                    hasTakenLoan);
                const isPureBorrow =
                  (group.takenDue > 0 && group.givenDue === 0) ||
                  (group.takenDue === 0 &&
                    group.givenDue === 0 &&
                    hasTakenLoan &&
                    !hasGivenLoan);
                const primaryItem =
                  group.loans.find((x) => x.loan.id === group.highestRateLoanId) ||
                  group.loans[0];
                const targetSwipeLoan = primaryItem?.loan;
                const primaryMetrics = primaryItem?.metrics;

                const nonZeroRates = group.loans
                  .filter(({ metrics }) => metrics.khataType !== 'no_interest' && metrics.activeRatePct > 0)
                  .map(({ loan, metrics }) =>
                    formatSaikdaRate(metrics.activeRatePct, metrics.activeRatePeriod, hi, loan.rateInputMode)
                  );
                const rateLabels = group.hasMixedRates
                  ? hi
                    ? group.rateSummaryLabelHi
                    : group.rateSummaryLabelEn
                  : nonZeroRates.length > 0
                    ? Array.from(new Set(nonZeroRates)).join(' · ')
                    : hi ? 'बिना ब्याज (0%)' : '0% Free';



                return (
                  <SmoothListItem key={group.personKey}>
                    <div className="rounded-[22px] ios-liquid-glass-regular overflow-hidden">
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
                            <span className="text-xs font-bold">×</span>
                          ) : (
                            <span className="text-xs font-bold">✓</span>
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
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => openPersonPassbook(group.personKey)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openPersonPassbook(group.personKey);
                            }
                          }}
                          className="w-full p-3.5 text-left transition flex items-center justify-between gap-3 font-tabular cursor-pointer active:bg-[var(--surface-subtle)]/50 overflow-hidden"
                        >
                          <div className="min-w-0 flex-1 overflow-hidden space-y-1">
                            {/* Line 1: Name + Direction + Duration + concise inline flags */}
                            <div className="flex items-center gap-1.5 text-xs min-w-0">
                              <span className="font-semibold text-sm text-[var(--ink)] truncate min-w-0">
                                {group.personName}
                              </span>
                              <span className="text-[var(--ink-muted)] shrink-0">·</span>
                              <span
                                className={`font-semibold shrink-0 ${
                                  isMixed
                                    ? group.netDue < -0.005
                                      ? 'text-[var(--credit-red)]'
                                      : 'text-[var(--debit-green)]'
                                    : isPureBorrow
                                      ? 'text-[var(--credit-red)]'
                                      : 'text-[var(--debit-green)]'
                                }`}
                              >
                                {isMixed
                                  ? group.netDue < -0.005
                                    ? hi
                                      ? 'देना है'
                                      : 'Borrowed'
                                    : hi
                                      ? 'लेना है'
                                      : 'Lent'
                                  : isPureBorrow
                                    ? hi
                                      ? 'देना है'
                                      : 'Borrowed'
                                    : hi
                                      ? 'लेना है'
                                      : 'Lent'}
                              </span>
                              {primaryMetrics && (
                                <span className="text-[11px] font-medium text-[var(--ink-muted)] shrink-0">
                                  · {hi ? primaryMetrics.shortDurationHi : primaryMetrics.shortDurationEn}
                                </span>
                              )}
                              {group.hasInstallment && (
                                <span className="text-[10px] font-bold text-[var(--brand)] shrink-0">
                                  · {getKhataTypeLabel('installment', hi)}
                                </span>
                              )}
                              {group.isAllPaused && (
                                <span className="text-[var(--alert-amber)] font-semibold shrink-0">
                                  · {hi ? 'रुका' : 'Paused'}
                                </span>
                              )}
                              {group.overdueCount > 0 && (
                                <span className="text-[var(--credit-red)] font-semibold shrink-0">
                                  · {copy.overdue}
                                </span>
                              )}
                            </div>

                            {/* Line 2: Clean single-line truncating Principal + Rate + Daily + Compound Date (never wraps or collides) */}
                            <p className="text-[11px] text-[var(--ink-muted)] truncate">
                              <span>{formatExactINR(group.totalPrincipal)}</span>
                              <span> · {rateLabels}</span>
                              {group.totalDailyRate > 0 && (
                                <span
                                  className={`font-semibold ${
                                    isPureBorrow || (isMixed && group.netDue < -0.005)
                                      ? 'text-[var(--credit-red)]'
                                      : 'text-[var(--debit-green)]'
                                  }`}
                                >
                                  {' · '}
                                  {isPureBorrow || (isMixed && group.netDue < -0.005) ? '-' : '+'}
                                  {formatExactINR(group.totalDailyRate)}/{hi ? 'दि' : 'd'}
                                </span>
                              )}
                              {group.hasAnyCompoundLoan && (
                                <span className="text-amber-700 dark:text-amber-300 font-semibold">
                                  {' · '}
                                  {group.latestCompoundEvent
                                    ? hi
                                      ? `चक्रवृद्धि ${group.latestCompoundEvent.date}`
                                      : `Comp ${group.latestCompoundEvent.date}`
                                    : group.nextCompoundDate
                                      ? hi
                                        ? `चक्रवृद्धि ${group.nextCompoundDate}`
                                        : `Comp ${group.nextCompoundDate}`
                                      : hi
                                        ? 'चक्रवृद्धि'
                                        : 'Compound'}
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="text-right shrink-0 flex items-center gap-2 pl-1">
                            <div>
                              <span className="text-[10px] font-medium text-[var(--ink-muted)] block">
                                {group.isAllSettled
                                  ? copy.settled
                                  : group.netDue < -0.005
                                    ? copy.payable
                                    : copy.receivable}
                              </span>
                              <span
                                className={`font-display text-base font-extrabold ${
                                  group.isAllSettled
                                    ? 'text-[var(--ink-muted)]'
                                    : group.netDue < -0.005
                                      ? 'text-[var(--credit-red)]'
                                      : 'text-[var(--debit-green)]'
                                }`}
                              >
                                <OdometerNumber
                                  value={Math.abs(group.netDue)}
                                  exact
                                />
                              </span>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] opacity-60 shrink-0" />
                          </div>
                        </div>
                      </SwipeActionRow>
                    </div>
                  </SmoothListItem>
                );
              })
            )}
          </SmoothListContainer>
        </motion.div>
      )}

      <InterestModals
        hi={hi}
        copy={copy}
        isClient={isClient}
        accounts={accounts}
        selectedGroup={selectedGroup}
        activeLoansForSelectedGroup={activeLoansForSelectedGroup}
        actionLoan={actionLoan}
        actionLoanId={actionLoanId}
        setActionLoanId={setActionLoanId}
        actionLoanMetrics={actionLoanMetrics}
        showAddModal={showAddModal}
        setShowAddModal={setShowAddModal}
        newForm={newForm}
        setNewForm={setNewForm}
        showNewRules={showNewRules}
        setShowNewRules={setShowNewRules}
        onCreateLoan={handleCreateLoan}
        onCollateralPhotoChange={(e) => void handleCollateralPhotoChange(e)}
        showEditRulesModal={showEditRulesModal}
        setShowEditRulesModal={setShowEditRulesModal}
        editRulesForm={editRulesForm}
        setEditRulesForm={setEditRulesForm}
        onSaveEditRules={handleSaveEditRules}
        showPaymentSheet={showPaymentSheet}
        setShowPaymentSheet={setShowPaymentSheet}
        paymentAmount={paymentAmount}
        setPaymentAmount={setPaymentAmount}
        paymentAllocation={paymentAllocation}
        setPaymentAllocation={setPaymentAllocation}
        paymentDate={paymentDate}
        setPaymentDate={setPaymentDate}
        paymentNote={paymentNote}
        setPaymentNote={setPaymentNote}
        paymentWaiveDust={paymentWaiveDust}
        setPaymentWaiveDust={setPaymentWaiveDust}
        paymentPreview={paymentPreview}
        onRecordPayment={handleRecordPayment}
        showAddPrincipalModal={showAddPrincipalModal}
        setShowAddPrincipalModal={setShowAddPrincipalModal}
        additionAmount={additionAmount}
        setAdditionAmount={setAdditionAmount}
        additionDate={additionDate}
        setAdditionDate={setAdditionDate}
        additionNote={additionNote}
        setAdditionNote={setAdditionNote}
        onAddPrincipal={handleAddPrincipal}
        showReviseRateModal={showReviseRateModal}
        setShowReviseRateModal={setShowReviseRateModal}
        revRatePct={revRatePct}
        setRevRatePct={setRevRatePct}
        revRatePeriod={revRatePeriod}
        setRevRatePeriod={setRevRatePeriod}
        revInterestType={revInterestType}
        setRevInterestType={setRevInterestType}
        revCompoundFrequency={revCompoundFrequency}
        setRevCompoundFrequency={setRevCompoundFrequency}
        revEffectiveDate={revEffectiveDate}
        setRevEffectiveDate={setRevEffectiveDate}
        revNote={revNote}
        setRevNote={setRevNote}
        onReviseRate={handleReviseRate}
        showSettleModal={showSettleModal}
        setShowSettleModal={setShowSettleModal}
        settlePaidAmount={settlePaidAmount}
        setSettlePaidAmount={setSettlePaidAmount}
        settleDate={settleDate}
        setSettleDate={setSettleDate}
        settleNote={settleNote}
        setSettleNote={setSettleNote}
        settleWaiverCategory={settleWaiverCategory}
        setSettleWaiverCategory={setSettleWaiverCategory}
        onConfirmSettle={handleConfirmSettle}
        showWaterfallSheet={showWaterfallSheet}
        setShowWaterfallSheet={setShowWaterfallSheet}
        waterfallAmount={waterfallAmount}
        setWaterfallAmount={setWaterfallAmount}
        waterfallDate={waterfallDate}
        setWaterfallDate={setWaterfallDate}
        waterfallNote={waterfallNote}
        setWaterfallNote={setWaterfallNote}
        onWaterfallPayment={handleWaterfallPayment}
        showPauseModal={showPauseModal}
        setShowPauseModal={setShowPauseModal}
        pauseDate={pauseDate}
        setPauseDate={setPauseDate}
        onConfirmPauseToggle={handleConfirmPauseToggle}
        deleteTargetLoan={deleteTargetLoan}
        setDeleteTargetLoan={setDeleteTargetLoan}
        onConfirmDeleteLoan={handleDeleteLoan}
        reverseTarget={reverseTarget?.entry || null}
        setReverseTarget={(entry) => setReverseTarget(entry ? { entry } : null)}
        reverseReason={reverseReason}
        setReverseReason={setReverseReason}
        onConfirmReverseEvent={handleConfirmReverseEvent}
        reopenTargetLoan={reopenTargetLoan}
        setReopenTargetLoan={setReopenTargetLoan}
        onConfirmReopenLoan={handleConfirmReopenLoan}
        youGaveGotSide={youGaveGotSide}
        setYouGaveGotSide={(side) => {
          setYouGaveGotSide(side);
          if (!side) setEditingPassbookEntry(null);
        }}
        editingPassbookEntry={editingPassbookEntry}
        youGaveGotAmount={youGaveGotAmount}
        setYouGaveGotAmount={setYouGaveGotAmount}
        youGaveGotDate={youGaveGotDate}
        setYouGaveGotDate={setYouGaveGotDate}
        youGaveGotAllocation={youGaveGotAllocation}
        setYouGaveGotAllocation={setYouGaveGotAllocation}
        youGaveGotRatePct={youGaveGotRatePct}
        setYouGaveGotRatePct={setYouGaveGotRatePct}
        youGaveGotRatePeriod={youGaveGotRatePeriod}
        setYouGaveGotRatePeriod={setYouGaveGotRatePeriod}
        youGaveGotRateInputMode={youGaveGotRateInputMode}
        setYouGaveGotRateInputMode={setYouGaveGotRateInputMode}
        youGaveGotDayConv={youGaveGotDayConv}
        setYouGaveGotDayConv={setYouGaveGotDayConv}
        youGaveGotInterestType={youGaveGotInterestType}
        setYouGaveGotInterestType={setYouGaveGotInterestType}
        youGaveGotCompoundFreq={youGaveGotCompoundFreq}
        setYouGaveGotCompoundFreq={setYouGaveGotCompoundFreq}
        youGaveGotNote={youGaveGotNote}
        setYouGaveGotNote={setYouGaveGotNote}
        youGaveGotPreview={youGaveGotPreview}
        onSubmitYouGaveGot={handleSubmitYouGaveGot}
        postSavePreview={postSavePreview}
        onClosePostSavePreview={() => setPostSavePreview(null)}
        onUpdatePostSaveMessage={(msg) =>
          setPostSavePreview((prev) => (prev ? { ...prev, message: msg } : null))
        }
        onSendPostSaveWhatsApp={(msg, phone) => shareText(msg, phone)}
        onCopyPostSaveMessage={(msg) => {
          void copyTextNatively(msg).then((ok) => {
            showToast(
              ok
                ? hi
                  ? 'संदेश कॉपी हो गया'
                  : 'Message copied'
                : hi
                  ? 'कॉपी नहीं हो सका'
                  : 'Could not copy message',
              ok ? 'added' : 'error'
            );
          });
        }}
        showPdfRangeModal={Boolean(pdfExportTarget)}
        onClosePdfRangeModal={() => setPdfExportTarget(null)}
        pdfTitle={pdfExportTarget?.titleOverride || (hi ? 'ब्याज खाता विवरण' : 'Interest Statement')}
        pdfFromDate={pdfFromDate}
        setPdfFromDate={setPdfFromDate}
        pdfToDate={pdfToDate}
        setPdfToDate={setPdfToDate}
        pdfCurrentFyRange={pdfCurrentFyRange}
        pdfMatchStats={pdfMatchStats}
        onConfirmExportPdf={() => void handleConfirmExportPdf()}
      />

      {selectedGroup && (
        <InterestCalculationSheet
          open={showCalculationSheet}
          onClose={() => setShowCalculationSheet(false)}
          hi={hi}
          personName={selectedGroup.personName}
          loans={selectedGroup.loans.map((item) => item.loan)}
          calcDateIso={passbookAsOfDate || todayIso}
          onChangeCalcDate={(iso) => setPassbookAsOfDate(iso)}
          onShareProofText={() => {
            const proof = buildPartyCalculationBreakdown(
              selectedGroup.loans.map((item) => item.loan),
              passbookAsOfDate || todayIso,
              hi
            );
            const netLabel =
              proof.netTotalPending < 0
                ? hi
                  ? 'देने हैं'
                  : 'You will give'
                : proof.netTotalPending > 0
                  ? hi
                    ? 'लेने हैं'
                    : 'You will get'
                  : hi
                    ? 'चुकता'
                    : 'Settled';
            const text = [
              `*${businessName} · ${selectedGroup.personName}* (${proof.refDateIso})`,
              `${hi ? 'कुल आपने दिया' : 'Total You Gave'}: ${formatExactINR(proof.totalYouGave)}`,
              `${hi ? 'कुल आपको मिला' : 'Total You Got'}: ${formatExactINR(proof.totalYouGot)}`,
              `${hi ? 'बकाया मूलधन' : 'Net Principal'}: ${formatExactINR(proof.netPrincipalPending)}`,
              `${hi ? 'बकाया ब्याज' : 'Interest Pending'}: ${formatExactINR(proof.netInterestPending)}`,
              `*${netLabel}: ${formatExactINR(Math.abs(proof.netTotalPending))}*`,
            ].join('\n');
            shareText(text, selectedGroup.personPhone);
          }}
        />
      )}
    </div>
  );
};
