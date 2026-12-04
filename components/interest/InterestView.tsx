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
  Pause,
  Percent,
  Play,
  Plus,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateLoanMetrics,
  computeInterestPortfolioSummary,
  createInterestLoan,
  deleteInterestLoan,
  generateInterestWhatsAppText,
  generatePersonCombinedWhatsAppText,
  getMonthlyEquivalentRate,
  getTodayIso,
  groupLoansByPerson,
  loadInterestLoans,
  recordLoanPayment,
  reviseLoanRate,
  addLoanPrincipal,
  settleLoanWithWaiver,
  togglePauseInterest,
  INTEREST_LOANS_EVENT,
  type InterestLoan,
  type InterestRatePeriod,
  type InterestType,
  type LoanDirection,
  type PaymentAllocation,
} from '@/lib/interest-store';
import { formatINR, getAppCopy } from '@/lib/i18n';
import { shareTextNatively } from '@/lib/native-permissions';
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
import type { LanguageCode, LedgerAccount } from '@/types';

const emptySubscribe = () => () => {};

export interface InterestViewProps {
  accounts: LedgerAccount[];
  language?: LanguageCode;
  onOpenVoice?: () => void;
}

type FilterTab = 'all' | 'given' | 'taken' | 'overdue' | 'settled';

export const InterestView: React.FC<InterestViewProps> = ({ accounts, language = 'en' }) => {
  const copy = getAppCopy(language);
  const [loans, setLoans] = useState<InterestLoan[]>(() => loadInterestLoans());
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [selectedPersonKey, setSelectedPersonKey] = useState<string | null>(null);
  const [expandedSlicesLoanId, setExpandedSlicesLoanId] = useState<string | null>(null);

  // Modals & Sheets
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPaymentSheet, setShowPaymentSheet] = useState(false);
  const [showAddPrincipalModal, setShowAddPrincipalModal] = useState(false);
  const [showReviseRateModal, setShowReviseRateModal] = useState(false);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [deleteTargetLoan, setDeleteTargetLoan] = useState<InterestLoan | null>(null);

  useBackStack(Boolean(selectedPersonKey), () => setSelectedPersonKey(null));
  useBackStack(showAddModal, () => setShowAddModal(false));
  useBackStack(showPaymentSheet, () => setShowPaymentSheet(false));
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
  const [newStartDate, setNewStartDate] = useState(() => getTodayIso());
  const [newDueDate, setNewDueDate] = useState('');
  const [newNote, setNewNote] = useState('');

  // Form states for Payment
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentAllocation, setPaymentAllocation] = useState<PaymentAllocation>('interest-first');
  const [paymentDate, setPaymentDate] = useState(() => getTodayIso());
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentWaiveDust, setPaymentWaiveDust] = useState(false);

  // Form states for Add Principal
  const [additionAmount, setAdditionAmount] = useState('');
  const [additionDate, setAdditionDate] = useState(() => getTodayIso());
  const [additionNote, setAdditionNote] = useState('');

  // Form states for Revise Rate
  const [revRatePct, setRevRatePct] = useState('2');
  const [revRatePeriod, setRevRatePeriod] = useState<InterestRatePeriod>('month');
  const [revInterestType, setRevInterestType] = useState<InterestType>('simple');
  const [revEffectiveDate, setRevEffectiveDate] = useState(() => getTodayIso());
  const [revNote, setRevNote] = useState('');

  // Form states for Pause / Resume
  const [pauseDate, setPauseDate] = useState(() => getTodayIso());

  // Form states for Settle & Waive Off
  const [settlePaidAmount, setSettlePaidAmount] = useState('');
  const [settleDate, setSettleDate] = useState(() => getTodayIso());
  const [settleNote, setSettleNote] = useState('');

  const refreshLoans = useCallback(() => {
    setLoans(loadInterestLoans());
  }, []);

  useEffect(() => {
    const handleSync = () => refreshLoans();
    window.addEventListener(INTEREST_LOANS_EVENT, handleSync);
    return () => window.removeEventListener(INTEREST_LOANS_EVENT, handleSync);
  }, [refreshLoans]);

  const showToast = (msg: string) => {
    dispatchIslandToast({ kind: 'info', title: msg });
  };

  const portfolio = useMemo(() => computeInterestPortfolioSummary(loans), [loans]);

  const personGroups = useMemo(() => groupLoansByPerson(loans), [loans]);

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

    const created = createInterestLoan({
      personName: newName.trim(),
      personPhone: newPhone.trim() || undefined,
      direction: newDirection,
      principal: principalNum,
      ratePct: rateNum,
      ratePeriod: newRatePeriod,
      interestType: newInterestType,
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
    });

    haptics.success();
    setShowSettleModal(false);
    showToast('Loan settled cleanly (₹0 due)');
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
                  shareText(
                    generatePersonCombinedWhatsAppText(selectedGroup),
                    selectedGroup.personPhone
                  )
                }
                aria-label="Share Combined Statement"
                className="w-10 h-10 rounded-full ios-liquid-glass-tinted-jama text-[var(--debit-green)] flex items-center justify-center active:scale-[0.965] transition shrink-0"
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
            <span className="text-xs font-semibold text-[var(--ink-muted)] shrink-0">
              {selectedGroup.givenDue > 0 && selectedGroup.takenDue > 0
                ? 'Mixed'
                : selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0
                  ? 'You Borrowed'
                  : 'You Lent'}
            </span>
          </div>

          {/* Person Combined Summary Card */}
          <div className="rounded-[24px] ios27-ceramic-tile p-4 space-y-3 font-tabular">
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] border-b border-[var(--glass-border)] pb-2.5">
              <span>Total Principal</span>
              <span className="font-semibold text-[var(--ink)] truncate">
                ₹{selectedGroup.totalPrincipal.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs border-b border-[var(--glass-border)] pb-2.5">
              <span className="text-[var(--ink-muted)]">Total Live Interest</span>
              <span className="font-semibold text-[var(--debit-green)] truncate">
                +₹{selectedGroup.totalLiveInterest.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2 pt-1">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block">
                  Combined Grand Total
                </span>
                <span className="text-[11px] text-[var(--ink-muted)] block truncate">
                  {selectedGroup.isAllSettled
                    ? 'All loans settled'
                    : selectedGroup.isAllPaused
                      ? 'Interest paused'
                      : `+${formatINR(selectedGroup.totalDailyRate)}/day across active loans`}
                </span>
              </div>
              <span className="font-display text-2xl font-extrabold text-[var(--ink)] shrink-0">
                ₹{selectedGroup.totalDue.toLocaleString('en-IN')}
              </span>
            </div>

            {activeLoansForSelectedGroup.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  openPaymentModal();
                }}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--debit-green)] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition"
              >
                <ArrowDownLeft className="w-4 h-4" />
                <span>
                  {selectedGroup.takenDue > 0 && selectedGroup.givenDue === 0
                    ? 'Make Payment'
                    : 'Receive Payment'}
                </span>
              </button>
            )}
          </div>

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
                      </div>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        Started {loan.startDate} · {metrics.daysElapsed} days ·{' '}
                        {metrics.activeRatePct}%/{metrics.activeRatePeriod} (
                        {metrics.activeInterestType})
                      </p>
                      {loan.note && (
                        <p className="text-[11px] text-[var(--ink-muted)] italic break-words">{loan.note}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          shareText(generateInterestWhatsAppText(loan), loan.personPhone)
                        }
                        aria-label="Share Loan Statement"
                        className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                        title="Share Loan Statement"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetLoan(loan)}
                        aria-label="Delete Loan"
                        className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--credit-tint)] text-[var(--credit-red)] flex items-center justify-center active:scale-95 transition"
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
                      <span className="text-[10px] text-[var(--ink-muted)] block">Live Interest</span>
                      <span className="font-bold text-[var(--debit-green)] truncate block">
                        +₹{metrics.netInterestDue.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="min-w-0 text-right">
                      <span className="text-[10px] text-[var(--ink-muted)] block">Total Due</span>
                      <span className="font-extrabold text-[var(--ink)] truncate block">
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
                                <div className="text-[10px]">
                                  {sl.isPaused
                                    ? 'Paused (₹0/day)'
                                    : `₹${sl.principal.toLocaleString('en-IN')} @ ${sl.ratePct}%/${sl.ratePeriod}`}
                                </div>
                              </div>
                              <span
                                className={`font-semibold shrink-0 ${
                                  sl.isPaused ? 'text-[var(--alert-amber)]' : 'text-[var(--debit-green)]'
                                }`}
                              >
                                +₹{sl.interestAccrued.toLocaleString('en-IN')}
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
                        className="min-h-[40px] rounded-xl ios-liquid-glass-tinted-jama text-[var(--debit-green)] font-bold text-[11px] flex items-center justify-center gap-1 active:scale-[0.965] transition"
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
          {/* Top Header Row with Add Button */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold tracking-tight text-[var(--ink)] truncate">
                {copy.isHindi ? 'ब्याज खाता' : 'Interest Book'}
              </h1>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                {copy.isHindi
                  ? `${portfolio.activeCount} सक्रिय · ${personGroups.length} ${copy.contacts}`
                  : `${portfolio.activeCount} active ${portfolio.activeCount === 1 ? 'loan' : 'loans'} · ${personGroups.length} ${personGroups.length === 1 ? 'person' : 'people'}`}
              </p>
            </div>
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

          {/* Top Portfolio Summary Dashboard */}
          <div className="rounded-[24px] ios-liquid-glass-thick p-4 space-y-3 font-tabular">
            <div className="grid grid-cols-2 gap-3 border-b border-[var(--glass-border)] pb-3">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block truncate">
                  {copy.isHindi ? 'मूलधन' : 'Total Principal'}
                </span>
                <span className="font-display text-base sm:text-lg font-bold text-[var(--ink)] mt-0.5 block truncate">
                  <OdometerNumber
                    value={portfolio.totalPrincipal}
                    compact={portfolio.totalPrincipal >= 10000000}
                  />
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block truncate">
                  {copy.isHindi ? 'ब्याज' : 'Live Interest Accrued'}
                </span>
                <span className="font-display text-base sm:text-lg font-bold text-[var(--debit-green)] mt-0.5 block truncate">
                  <OdometerNumber
                    value={portfolio.totalLiveInterest}
                    prefix="+"
                    compact={portfolio.totalLiveInterest >= 10000000}
                  />
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-2 pt-1">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] block">
                  {copy.isHindi ? 'कुल बाकी' : 'Total Portfolio Due'}
                </span>
                <span className="text-[11px] text-[var(--debit-green)] font-semibold">
                  +{formatINR(portfolio.totalDailyRate)}/{copy.isHindi ? 'दिन' : 'day'}
                </span>
              </div>
              <span className="font-display text-2xl font-extrabold text-[var(--ink)] shrink-0">
                <OdometerNumber
                  value={portfolio.totalDue}
                  compact={portfolio.totalDue >= 10000000}
                />
              </span>
            </div>
          </div>

          {/* Filter Pills */}
          <SegmentedGlassStrip
            ariaLabel="Filter interest ledger"
            items={[
              { id: 'all', label: copy.all },
              { id: 'given', label: copy.isHindi ? 'दिया' : 'Given (Lent)' },
              { id: 'taken', label: copy.isHindi ? 'लिया' : 'Taken (Borrowed)' },
              { id: 'overdue', label: copy.overdue },
              { id: 'settled', label: copy.settled },
            ]}
            activeId={activeFilter}
            onSelect={(id) => setActiveFilter(id as FilterTab)}
            layoutId="interestFilterPill"
            variant="pills"
            scrollMask
          />

          {/* Person Cards List (Groups Multiple Loans Per Person) */}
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
                const rateLabels = Array.from(
                  new Set(
                    group.loans.map(
                      ({ metrics }) => `${metrics.activeRatePct}%/${metrics.activeRatePeriod}`
                    )
                  )
                ).join(' · ');

                return (
                  <SmoothListItem key={group.personKey}>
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
                              group.takenDue > 0 && group.givenDue === 0
                                ? 'text-[var(--credit-red)]'
                                : 'text-[var(--debit-green)]'
                            }`}
                          >
                            {group.takenDue > 0 && group.givenDue === 0 ? 'Borrowed' : 'Lent'}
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
                          <span className="text-[var(--debit-green)] shrink-0">
                            +{formatINR(group.totalDailyRate)}/day
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[10px] font-medium text-[var(--ink-muted)] block">
                          Total Due
                        </span>
                        <span className="font-display text-base font-extrabold text-[var(--ink)]">
                          <OdometerNumber
                            value={group.totalDue}
                            compact={group.totalDue >= 10000000}
                          />
                        </span>
                      </div>
                    </motion.button>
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
