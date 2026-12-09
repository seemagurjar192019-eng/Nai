'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  MessageCircle,
  RotateCcw,
  Scale,
  Smartphone,
} from 'lucide-react';
import {
  computeStandardEmiPaise,
  previewRateAccrual,
} from '@/lib/calcEngine';
import {
  addDaysToIso,
  calculateLoanMetrics,
  dailyRateToMonthlyRate,
  formatSaikdaRate,
  getCompoundFrequencyLabel,
  getTodayIso,
  type CompoundFrequency,
  type DayCountConvention,
  type InstallmentFrequency,
  type InterestLoan,
  type InterestRatePeriod,
  type InterestType,
  type InterestWaiverCategory,
  type KhataType,
  type LoanDirection,
  type LoanMetrics,
  type PartyPassbookEntry,
  type PaymentAllocation,
  type PersonLoanGroup,
  type RateInputMode,
  type RoundingMode,
} from '@/lib/interest-store';
import {
  blockNonNumericKeys,
  buildSmsUrl,
  formatExactINR,
  sanitizeAmountInput,
  type AppCopy,
} from '@/lib/i18n';
import { IOS26_SPRING } from '@/src/components/LiquidGlassSystem';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import type { LedgerAccount } from '@/types';

export interface NewLoanFormState {
  name: string;
  phone: string;
  direction: LoanDirection;
  khataType: KhataType;
  rateInputMode: RateInputMode;
  principal: string;
  ratePct: string;
  compoundFrequency: CompoundFrequency;
  dayCountConvention: DayCountConvention;
  includeStartDay: boolean;
  includeEndDay: boolean;
  roundingMode: RoundingMode;
  minimumInterestDays: string;
  reminderDayOfMonth: string;
  installmentFrequency: InstallmentFrequency;
  installmentCount: string;
  installmentAmount: string;
  installmentStartDate: string;
  hasCollateral: boolean;
  collateralItemType: string;
  collateralDescription: string;
  collateralWeightGrams: string;
  collateralEstimatedValue: string;
  collateralPhotoUri: string;
  startDate: string;
  dueDate: string;
  note: string;
}

export interface EditRulesFormState {
  phone: string;
  dueDate: string;
  dayCountConvention: DayCountConvention;
  includeStartDay: boolean;
  includeEndDay: boolean;
  roundingMode: RoundingMode;
  minimumInterestDays: string;
  reminderDayOfMonth: string;
  note: string;
}

export interface InterestModalsProps {
  hi: boolean;
  copy: AppCopy;
  isClient: boolean;
  accounts: LedgerAccount[];
  selectedGroup: PersonLoanGroup | null;
  activeLoansForSelectedGroup: Array<{ loan: InterestLoan; metrics: LoanMetrics }>;
  actionLoan: InterestLoan | null;
  actionLoanId: string;
  setActionLoanId: (id: string) => void;
  actionLoanMetrics: LoanMetrics | null;

  // Add Loan Sheet
  showAddModal: boolean;
  setShowAddModal: (v: boolean) => void;
  newForm: NewLoanFormState;
  setNewForm: React.Dispatch<React.SetStateAction<NewLoanFormState>>;
  showNewRules: boolean;
  setShowNewRules: (v: boolean) => void;
  onCreateLoan: (e: React.FormEvent) => void;
  onCollateralPhotoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;

  // Edit Rules Sheet
  showEditRulesModal: boolean;
  setShowEditRulesModal: (v: boolean) => void;
  editRulesForm: EditRulesFormState;
  setEditRulesForm: React.Dispatch<React.SetStateAction<EditRulesFormState>>;
  onSaveEditRules: (e: React.FormEvent) => void;

  // Payment Sheet
  showPaymentSheet: boolean;
  setShowPaymentSheet: (v: boolean) => void;
  paymentAmount: string;
  setPaymentAmount: (v: string) => void;
  paymentAllocation: PaymentAllocation;
  setPaymentAllocation: (v: PaymentAllocation) => void;
  paymentDate: string;
  setPaymentDate: (v: string) => void;
  paymentNote: string;
  setPaymentNote: (v: string) => void;
  paymentWaiveDust: boolean;
  setPaymentWaiveDust: (v: boolean) => void;
  paymentPreview: {
    interestCut: number;
    principalCut: number;
    overpayment?: number;
    remDue: number;
  } | null;
  onRecordPayment: (e: React.FormEvent) => void;

  // Top Up Sheet
  showAddPrincipalModal: boolean;
  setShowAddPrincipalModal: (v: boolean) => void;
  additionAmount: string;
  setAdditionAmount: (v: string) => void;
  additionDate: string;
  setAdditionDate: (v: string) => void;
  additionNote: string;
  setAdditionNote: (v: string) => void;
  onAddPrincipal: (e: React.FormEvent) => void;

  // Revise Rate Sheet
  showReviseRateModal: boolean;
  setShowReviseRateModal: (v: boolean) => void;
  revRatePct: string;
  setRevRatePct: (v: string) => void;
  revRatePeriod: InterestRatePeriod;
  setRevRatePeriod: (v: InterestRatePeriod) => void;
  revInterestType: InterestType;
  setRevInterestType: (v: InterestType) => void;
  revCompoundFrequency: CompoundFrequency;
  setRevCompoundFrequency: (v: CompoundFrequency) => void;
  revEffectiveDate: string;
  setRevEffectiveDate: (v: string) => void;
  revNote: string;
  setRevNote: (v: string) => void;
  onReviseRate: (e: React.FormEvent) => void;

  // Settle Sheet
  showSettleModal: boolean;
  setShowSettleModal: (v: boolean) => void;
  settlePaidAmount: string;
  setSettlePaidAmount: (v: string) => void;
  settleDate: string;
  setSettleDate: (v: string) => void;
  settleNote: string;
  setSettleNote: (v: string) => void;
  settleWaiverCategory: InterestWaiverCategory;
  setSettleWaiverCategory: (v: InterestWaiverCategory) => void;
  onConfirmSettle: (e: React.FormEvent) => void;

  // Waterfall Sheet
  showWaterfallSheet: boolean;
  setShowWaterfallSheet: (v: boolean) => void;
  waterfallAmount: string;
  setWaterfallAmount: (v: string) => void;
  waterfallDate: string;
  setWaterfallDate: (v: string) => void;
  waterfallNote: string;
  setWaterfallNote: (v: string) => void;
  onWaterfallPayment: (e: React.FormEvent) => void;

  // Pause / Delete / Reverse / Reopen Dialogs
  showPauseModal: boolean;
  setShowPauseModal: (v: boolean) => void;
  pauseDate: string;
  setPauseDate: (v: string) => void;
  onConfirmPauseToggle: (e: React.FormEvent) => void;

  deleteTargetLoan: InterestLoan | null;
  setDeleteTargetLoan: (loan: InterestLoan | null) => void;
  onConfirmDeleteLoan: () => void;

  reverseTarget: PartyPassbookEntry | null;
  setReverseTarget: (entry: PartyPassbookEntry | null) => void;
  reverseReason: string;
  setReverseReason: (v: string) => void;
  onConfirmReverseEvent: (e: React.FormEvent) => void;

  reopenTargetLoan: InterestLoan | null;
  setReopenTargetLoan: (loan: InterestLoan | null) => void;
  onConfirmReopenLoan: () => void;

  // Unified You Gave / You Got Quick Entry & Edit Sheet
  youGaveGotSide: 'gave' | 'got' | null;
  setYouGaveGotSide: (side: 'gave' | 'got' | null) => void;
  editingPassbookEntry: PartyPassbookEntry | null;
  youGaveGotAmount: string;
  setYouGaveGotAmount: (v: string) => void;
  youGaveGotDate: string;
  setYouGaveGotDate: (v: string) => void;
  youGaveGotAllocation: PaymentAllocation;
  setYouGaveGotAllocation: (v: PaymentAllocation) => void;
  youGaveGotRatePct: string;
  setYouGaveGotRatePct: (v: string) => void;
  youGaveGotRatePeriod: InterestRatePeriod;
  setYouGaveGotRatePeriod: (v: InterestRatePeriod) => void;
  youGaveGotRateInputMode: RateInputMode;
  setYouGaveGotRateInputMode: (v: RateInputMode) => void;
  youGaveGotInterestType: InterestType;
  setYouGaveGotInterestType: (v: InterestType) => void;
  youGaveGotCompoundFreq: CompoundFrequency;
  setYouGaveGotCompoundFreq: (v: CompoundFrequency) => void;
  youGaveGotDayConv: DayCountConvention;
  setYouGaveGotDayConv: (v: DayCountConvention) => void;
  youGaveGotNote: string;
  setYouGaveGotNote: (v: string) => void;
  youGaveGotPreview: {
    accruedInterestAtDate: number;
    interestDeducted: number;
    principalDeducted: number;
    settledAmount: number;
    surplusFlippedAmount: number;
    willFlipDirection: boolean;
    projectedNetBalance: number;
  } | null;
  onSubmitYouGaveGot: (e: React.FormEvent) => void;

  // Optional Post-Save WhatsApp/SMS Message Preview
  postSavePreview: {
    title: string;
    personName: string;
    phone?: string;
    message: string;
  } | null;
  onClosePostSavePreview: () => void;
  onUpdatePostSaveMessage: (msg: string) => void;
  onSendPostSaveWhatsApp: (msg: string, phone?: string) => void;
  onCopyPostSaveMessage: (msg: string) => void;

  // Mobile-friendly PDF Statement Date Range Sheet
  showPdfRangeModal: boolean;
  onClosePdfRangeModal: () => void;
  pdfTitle: string;
  pdfFromDate: string;
  setPdfFromDate: (v: string) => void;
  pdfToDate: string;
  setPdfToDate: (v: string) => void;
  pdfCurrentFyRange: { startIso: string; endIso: string } | null;
  pdfMatchStats: { loanCount: number; txCount: number };
  onConfirmExportPdf: () => void;
}

export const InterestModals: React.FC<InterestModalsProps> = ({
  hi,
  copy,
  isClient,
  accounts,
  selectedGroup,
  activeLoansForSelectedGroup,
  actionLoan,
  actionLoanId,
  setActionLoanId,
  actionLoanMetrics,
  showAddModal,
  setShowAddModal,
  newForm,
  setNewForm,
  showNewRules,
  setShowNewRules,
  onCreateLoan,
  onCollateralPhotoChange,
  showEditRulesModal,
  setShowEditRulesModal,
  editRulesForm,
  setEditRulesForm,
  onSaveEditRules,
  showPaymentSheet,
  setShowPaymentSheet,
  paymentAmount,
  setPaymentAmount,
  paymentAllocation,
  setPaymentAllocation,
  paymentDate,
  setPaymentDate,
  paymentNote,
  setPaymentNote,
  paymentWaiveDust,
  setPaymentWaiveDust,
  paymentPreview,
  onRecordPayment,
  showAddPrincipalModal,
  setShowAddPrincipalModal,
  additionAmount,
  setAdditionAmount,
  additionDate,
  setAdditionDate,
  additionNote,
  setAdditionNote,
  onAddPrincipal,
  showReviseRateModal,
  setShowReviseRateModal,
  revRatePct,
  setRevRatePct,
  revRatePeriod,
  setRevRatePeriod,
  revInterestType,
  setRevInterestType,
  revCompoundFrequency,
  setRevCompoundFrequency,
  revEffectiveDate,
  setRevEffectiveDate,
  revNote,
  setRevNote,
  onReviseRate,
  showSettleModal,
  setShowSettleModal,
  settlePaidAmount,
  setSettlePaidAmount,
  settleDate,
  setSettleDate,
  settleNote,
  setSettleNote,
  settleWaiverCategory,
  setSettleWaiverCategory,
  onConfirmSettle,
  showWaterfallSheet,
  setShowWaterfallSheet,
  waterfallAmount,
  setWaterfallAmount,
  waterfallDate,
  setWaterfallDate,
  waterfallNote,
  setWaterfallNote,
  onWaterfallPayment,
  showPauseModal,
  setShowPauseModal,
  pauseDate,
  setPauseDate,
  onConfirmPauseToggle,
  deleteTargetLoan,
  setDeleteTargetLoan,
  onConfirmDeleteLoan,
  reverseTarget,
  setReverseTarget,
  reverseReason,
  setReverseReason,
  onConfirmReverseEvent,
  reopenTargetLoan,
  setReopenTargetLoan,
  onConfirmReopenLoan,
  youGaveGotSide,
  setYouGaveGotSide,
  editingPassbookEntry,
  youGaveGotAmount,
  setYouGaveGotAmount,
  youGaveGotDate,
  setYouGaveGotDate,
  youGaveGotAllocation,
  setYouGaveGotAllocation,
  youGaveGotRatePct,
  setYouGaveGotRatePct,
  youGaveGotRatePeriod,
  setYouGaveGotRatePeriod,
  youGaveGotRateInputMode,
  setYouGaveGotRateInputMode,
  youGaveGotDayConv,
  setYouGaveGotDayConv,
  youGaveGotInterestType,
  setYouGaveGotInterestType,
  youGaveGotCompoundFreq,
  setYouGaveGotCompoundFreq,
  youGaveGotNote,
  setYouGaveGotNote,
  youGaveGotPreview,
  onSubmitYouGaveGot,
  postSavePreview,
  onClosePostSavePreview,
  onUpdatePostSaveMessage,
  onSendPostSaveWhatsApp,
  onCopyPostSaveMessage,
  showPdfRangeModal,
  onClosePdfRangeModal,
  pdfTitle,
  pdfFromDate,
  setPdfFromDate,
  pdfToDate,
  setPdfToDate,
  pdfCurrentFyRange,
  pdfMatchStats,
  onConfirmExportPdf,
}) => {
  const newRatePeriod: InterestRatePeriod =
    newForm.rateInputMode === 'pct_year' ? 'year' : 'month';
  const effectiveNewRatePct =
    newForm.rateInputMode === 'pct_day'
      ? dailyRateToMonthlyRate(parseFloat(newForm.ratePct) || 0)
      : parseFloat(newForm.ratePct) || 0;

  const [showRateEdit, setShowRateEdit] = useState(false);

  const splitEmiEqual = () => {
    const p = parseFloat(newForm.principal) || 0;
    const c = Math.max(1, parseInt(newForm.installmentCount || '1', 10) || 1);
    if (p <= 0) return;
    const emiAmt = computeStandardEmiPaise(
      p,
      effectiveNewRatePct,
      newRatePeriod,
      newForm.installmentFrequency,
      c
    );
    setNewForm((prev) => ({
      ...prev,
      installmentAmount: String(emiAmt),
    }));
  };

  return (
    <>
      {/* SHEET 1: New Interest Loan (4 Khata Types + Direct Saikda/Month/Year + Installments + Rules) */}
      <DetentSheetOverlay
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={hi ? 'नया ब्याज खाता जोड़ें' : 'Add Interest Loan'}
        initialDetent="full"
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
        <form id="byaj-add-loan-form" onSubmit={onCreateLoan} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNewForm((p) => ({ ...p, direction: 'given' }))}
              className={`min-h-[44px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                newForm.direction === 'given'
                  ? 'bg-[var(--debit-green)] text-white shadow-sm'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" />
              <span>{hi ? 'मैंने दिया (लेना है)' : 'I Lent (You Get)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setNewForm((p) => ({ ...p, direction: 'taken' }))}
              className={`min-h-[44px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                newForm.direction === 'taken'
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
              value={newForm.name}
              onChange={(e) => setNewForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs font-semibold outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
            {accounts.length > 0 && !newForm.name && (
              <div className="flex items-center gap-1.5 mt-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] text-[var(--ink-muted)] shrink-0">
                  {hi ? 'जल्दी चुनें:' : 'Quick pick:'}
                </span>
                {accounts.slice(0, 4).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() =>
                      setNewForm((p) => ({
                        ...p,
                        name: a.name,
                        phone: a.phone || p.phone,
                      }))
                    }
                    className="min-h-[44px] px-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] text-[var(--ink)] whitespace-nowrap"
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'मोबाइल नंबर (वैकल्पिक)' : 'Mobile (Optional)'}
              </label>
              <input
                type="tel"
                placeholder={hi ? '10 अंकों का नंबर' : '10-digit number'}
                value={newForm.phone}
                onChange={(e) => setNewForm((p) => ({ ...p, phone: e.target.value }))}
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
                placeholder="50000"
                value={newForm.principal}
                onKeyDown={blockNonNumericKeys}
                onChange={(e) =>
                  setNewForm((p) => ({ ...p, principal: sanitizeAmountInput(e.target.value, 12, 2) }))
                }
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-sm font-bold font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
            </div>
          </div>

          {/* 4 ByajKhata Account Types */}
          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">
              {hi ? 'खाता प्रकार चुनें' : 'Account Type'}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  {
                    id: 'simple' as KhataType,
                    title: hi ? 'सरल ब्याज' : 'Simple Interest',
                    sub: hi ? 'मूलधन पर सीधा ब्याज' : 'Flat rate on principal',
                  },
                  {
                    id: 'compound' as KhataType,
                    title: hi ? 'चक्रवृद्धि ब्याज' : 'Compound Interest',
                    sub: hi ? 'पलटी / ब्याज पर ब्याज' : 'Periodic rollover',
                  },
                  {
                    id: 'no_interest' as KhataType,
                    title: hi ? 'बिना ब्याज (0%)' : 'No Interest (0%)',
                    sub: hi ? 'केवल मूलधन उधार' : 'Interest-free ledger',
                  },
                  {
                    id: 'installment' as KhataType,
                    title: hi ? 'किस्त खाता (EMI)' : 'Installment (EMI)',
                    sub: hi ? 'तय किस्तों में वापसी' : 'Scheduled repayments',
                  },
                ] as const
              ).map((kt) => (
                <button
                  key={kt.id}
                  type="button"
                  onClick={() =>
                    setNewForm((p) => ({
                      ...p,
                      khataType: kt.id,
                      ratePct: kt.id === 'no_interest' ? '0' : p.ratePct === '0' ? '2' : p.ratePct,
                    }))
                  }
                  className={`min-h-[48px] p-2.5 rounded-xl border text-left transition ${
                    newForm.khataType === kt.id
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-transparent shadow-sm'
                      : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink)]'
                  }`}
                >
                  <span className="font-bold text-xs block">{kt.title}</span>
                  <span
                    className={`text-[10px] block ${
                      newForm.khataType === kt.id ? 'opacity-85' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {kt.sub}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Rate Mode + Input (Hidden for 0% No Interest) */}
          {newForm.khataType !== 'no_interest' && (
            <div className="space-y-2 p-3 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'saikda_month' as RateInputMode, label: hi ? '₹ सैकड़ा/माह' : '₹ Saikda/mo' },
                    { id: 'pct_month' as RateInputMode, label: hi ? '% मासिक' : '% Monthly' },
                    { id: 'pct_day' as RateInputMode, label: hi ? '% दैनिक' : '% Daily' },
                    { id: 'pct_year' as RateInputMode, label: hi ? '% सालाना' : '% Yearly' },
                  ] as const
                ).map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() =>
                      setNewForm((p) => ({
                        ...p,
                        rateInputMode: rm.id,
                        ratePct:
                          rm.id === 'pct_day' && p.ratePct === '2'
                            ? '0.1'
                            : rm.id !== 'pct_day' && p.rateInputMode === 'pct_day' && p.ratePct === '0.1'
                              ? '2'
                              : p.ratePct,
                      }))
                    }
                    className={`min-h-[44px] px-2 rounded-lg text-[11px] font-bold transition ${
                      newForm.rateInputMode === rm.id
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {rm.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                  {newForm.rateInputMode === 'saikda_month'
                    ? hi
                      ? 'प्रति ₹100 मासिक दर (सैकड़ा)'
                      : 'Rate per ₹100 / month (Saikda)'
                    : newForm.rateInputMode === 'pct_day'
                      ? hi
                        ? 'दैनिक ब्याज दर (% प्रति दिन)'
                        : 'Daily Rate (% per day)'
                      : newForm.rateInputMode === 'pct_year'
                        ? hi
                          ? 'सालाना ब्याज दर (%)'
                          : 'Annual Rate (%)'
                        : hi
                          ? 'मासिक ब्याज दर (%)'
                          : 'Monthly Rate (%)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder={
                    newForm.rateInputMode === 'pct_year'
                      ? '24'
                      : newForm.rateInputMode === 'pct_day'
                        ? '0.1'
                        : '2'
                  }
                  value={newForm.ratePct}
                  onKeyDown={blockNonNumericKeys}
                  onChange={(e) =>
                    setNewForm((p) => ({ ...p, ratePct: sanitizeAmountInput(e.target.value, 5, 3) }))
                  }
                  className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-sm font-bold font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
              </div>

              {newForm.khataType === 'compound' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    {hi ? 'ब्याज जुड़ने का समय (पलटी)' : 'Compound Rollover Cycle'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['monthly', 'quarterly', 'half-yearly', 'yearly'] as CompoundFrequency[]).map(
                      (freq) => (
                        <button
                          key={freq}
                          type="button"
                          onClick={() => setNewForm((p) => ({ ...p, compoundFrequency: freq }))}
                          className={`min-h-[44px] px-2 rounded-lg text-[11px] font-semibold transition ${
                            newForm.compoundFrequency === freq
                              ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                              : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {getCompoundFrequencyLabel(freq, hi)}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              {parseFloat(newForm.principal) > 0 && effectiveNewRatePct > 0 && (
                <div
                  className={`rounded-xl px-2.5 py-2 text-[11px] font-semibold ${
                    newForm.direction === 'given'
                      ? 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                      : 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                  }`}
                >
                  {(() => {
                    const p = parseFloat(newForm.principal) || 0;
                    const prev = previewRateAccrual({
                      principal: p,
                      ratePct: effectiveNewRatePct,
                      ratePeriod: newRatePeriod,
                      dayCountConvention: newForm.dayCountConvention,
                    });
                    return `${formatSaikdaRate(effectiveNewRatePct, newRatePeriod, hi, newForm.rateInputMode)} · +${formatExactINR(prev.dailyAmount)}/${
                      hi ? 'दिन' : 'day'
                    } (${formatExactINR(prev.monthlyAmount)}/${hi ? 'माह' : 'mo'})`;
                  })()}
                </div>
              )}
            </div>
          )}

          {/* Installment (EMI) Builder Section */}
          {newForm.khataType === 'installment' && (
            <div className="p-3 rounded-2xl bg-[var(--brand-tint)] border border-[var(--glass-border)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--ink)]">
                  {hi ? 'किस्त योजना (EMI)' : 'Installment Schedule Setup'}
                </span>
                <button
                  type="button"
                  onClick={splitEmiEqual}
                  className="min-h-[44px] px-3 rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[11px] font-bold text-[var(--brand)] active:scale-95 transition"
                >
                  {hi ? 'मूलधन बराबर बाँटें' : 'Auto Split Principal'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'daily' as InstallmentFrequency, label: hi ? 'दैनिक' : 'Daily' },
                    { id: 'weekly' as InstallmentFrequency, label: hi ? 'साप्ताहिक' : 'Weekly' },
                    { id: 'monthly' as InstallmentFrequency, label: hi ? 'मासिक' : 'Monthly' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setNewForm((p) => ({ ...p, installmentFrequency: f.id }))}
                    className={`min-h-[44px] rounded-lg text-[11px] font-semibold transition ${
                      newForm.installmentFrequency === f.id
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-[var(--ink-muted)] mb-1">
                    {hi ? 'कुल किस्त संख्या' : 'No. of Installments'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newForm.installmentCount}
                    onKeyDown={blockNonNumericKeys}
                    onChange={(e) =>
                      setNewForm((p) => ({
                        ...p,
                        installmentCount: sanitizeAmountInput(e.target.value, 3, 0),
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs font-bold text-[var(--ink)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[var(--ink-muted)] mb-1">
                    {hi ? 'हर किस्त राशि (₹)' : 'Each EMI Amount (₹)'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="2500"
                    value={newForm.installmentAmount}
                    onKeyDown={blockNonNumericKeys}
                    onChange={(e) =>
                      setNewForm((p) => ({
                        ...p,
                        installmentAmount: sanitizeAmountInput(e.target.value, 10, 2),
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs font-bold text-[var(--ink)] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-[var(--ink-muted)] mb-1">
                  {hi ? 'पहली किस्त तारीख (वैकल्पिक)' : 'First Installment Date (Optional)'}
                </label>
                <input
                  type="date"
                  value={newForm.installmentStartDate}
                  onChange={(e) =>
                    setNewForm((p) => ({ ...p, installmentStartDate: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] outline-none"
                />
              </div>
            </div>
          )}

          {/* Loan Date, Due Date & Monthly Reminder (First-class Khata Schedule) */}
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'लोन तारीख (शुरू)' : 'Loan Date (Start)'}
              </label>
              <input
                type="date"
                value={newForm.startDate}
                onChange={(e) => setNewForm((p) => ({ ...p, startDate: e.target.value }))}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'वापसी तारीख (देय)' : 'Due Date (Optional)'}
              </label>
              <input
                type="date"
                value={newForm.dueDate}
                onChange={(e) => setNewForm((p) => ({ ...p, dueDate: e.target.value }))}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'मासिक ब्याज रिमाइंडर' : 'Monthly Reminder'}
            </label>
            <select
              value={newForm.reminderDayOfMonth}
              onChange={(e) =>
                setNewForm((p) => ({ ...p, reminderDayOfMonth: e.target.value }))
              }
              className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs text-[var(--ink)] font-semibold outline-none"
            >
              <option value="">{hi ? 'बंद (केवल देय तारीख पर याद दिलाएं)' : 'Off (Remind on Due Date only)'}</option>
              {[1, 5, 10, 15, 20, 25, 28].map((d) => (
                <option key={d} value={String(d)}>
                  {hi ? `हर महीने ${d} तारीख को रिमाइंडर` : `Remind on ${d}th of every month`}
                </option>
              ))}
            </select>
          </div>

          {/* Expandable Calculation Rules */}
          <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowNewRules(!showNewRules)}
              className="w-full min-h-[44px] p-3 flex items-center justify-between text-[11px] font-bold text-[var(--ink)]"
            >
              <span>
                {hi
                  ? 'हिसाब के नियम (महाजनी / दिन / राउंडिंग)'
                  : 'Calculation Rules (Day-Count / Rounding)'}
              </span>
              {showNewRules ? (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
              )}
            </button>

            {showNewRules && (
              <div className="px-3 pb-3 pt-2 border-t border-[var(--glass-border)] space-y-2.5 text-[11px]">
                <div className="space-y-1">
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => setNewForm((p) => ({ ...p, dayCountConvention: 'calendar' }))}
                      className={`min-h-[44px] rounded-xl px-1.5 font-semibold text-[10px] transition ${
                        newForm.dayCountConvention === 'calendar' ||
                        newForm.dayCountConvention === 'actual_30'
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {hi ? 'असली दिन / 30' : 'Actual / 30'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewForm((p) => ({ ...p, dayCountConvention: 'mahajani_30' }))}
                      className={`min-h-[44px] rounded-xl px-1.5 font-semibold text-[10px] transition ${
                        newForm.dayCountConvention === 'mahajani_30'
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {hi ? 'महाजनी 30' : 'Mahajani'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewForm((p) => ({ ...p, dayCountConvention: 'actual_365' }))}
                      className={`min-h-[44px] rounded-xl px-1.5 font-semibold text-[10px] transition ${
                        newForm.dayCountConvention === 'actual_365'
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {hi ? 'असली / 365' : 'Actual / 365'}
                    </button>
                  </div>
                  <p className="text-[10px] text-[var(--ink-muted)] leading-snug">
                    {newForm.dayCountConvention === 'mahajani_30'
                      ? hi
                        ? 'पूरे कैलेंडर महीने + बचे दिन ÷ 30 से ब्याज गिनती।'
                        : 'Mahajani: whole calendar months + leftover days / 30.'
                      : newForm.dayCountConvention === 'actual_365'
                        ? hi
                          ? 'सालाना दर पर असली दिन ÷ 365 से ब्याज गिनती।'
                          : 'Actual / 365: exact calendar days divided by 365 for yearly rates.'
                        : hi
                          ? 'तारीखों के बीच असली दिन ÷ 30 से ब्याज गिनती।'
                          : 'Actual days / 30: exact days between dates divided by 30.'}
                  </p>
                </div>

                <div>
                  <label className="min-h-[44px] flex items-center justify-between cursor-pointer py-1">
                    <span className="text-[var(--ink)] font-medium">
                      {hi ? 'शुरू दिन भी ब्याज में जोड़ें (Day-0)' : 'Include Start Day in Interest'}
                    </span>
                    <input
                      type="checkbox"
                      checked={newForm.includeStartDay}
                      onChange={(e) => setNewForm((p) => ({ ...p, includeStartDay: e.target.checked }))}
                      className="w-5 h-5 rounded accent-[var(--brand)]"
                    />
                  </label>
                  <p className="text-[10px] text-[var(--ink-muted)]">
                    {hi
                      ? 'कर्ज देने वाले दिन (Day-0) को भी 1 ब्याज दिन मानें।'
                      : 'Counts the loan start date itself as +1 extra interest day.'}
                  </p>
                </div>

                <div>
                  <label className="min-h-[44px] flex items-center justify-between cursor-pointer py-1">
                    <span className="text-[var(--ink)] font-medium">
                      {hi ? 'अंतिम दिन भी ब्याज में जोड़ें' : 'Include Closing Day in Interest'}
                    </span>
                    <input
                      type="checkbox"
                      checked={newForm.includeEndDay}
                      onChange={(e) => setNewForm((p) => ({ ...p, includeEndDay: e.target.checked }))}
                      className="w-5 h-5 rounded accent-[var(--brand)]"
                    />
                  </label>
                  <p className="text-[10px] text-[var(--ink-muted)]">
                    {hi
                      ? 'हिसाब या चुकता होने की अंतिम तारीख को भी +1 ब्याज दिन जोड़ें।'
                      : 'Adds +1 extra day for the closing/as-of date.'}
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] text-[var(--ink-muted)] mb-1">
                    {hi ? 'न्यूनतम ब्याज दिन' : 'Min Interest Days'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={newForm.minimumInterestDays}
                    onKeyDown={blockNonNumericKeys}
                    onChange={(e) =>
                      setNewForm((p) => ({
                        ...p,
                        minimumInterestDays: sanitizeAmountInput(e.target.value, 3, 0),
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] outline-none"
                  />
                  <p className="text-[9.5px] text-[var(--ink-muted)] mt-0.5 leading-tight">
                    {hi
                      ? 'चाहे कम दिन हों, कम से कम इतने दिन का ब्याज लगेगा।'
                      : 'Charges at least this many days even if settled sooner.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewForm((p) => ({ ...p, roundingMode: 'exact_paise' }))}
                    className={`min-h-[44px] rounded-xl px-2 font-semibold transition ${
                      newForm.roundingMode === 'exact_paise'
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {hi ? 'सटीक पैसे (.00)' : 'Exact Paise (.00)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewForm((p) => ({ ...p, roundingMode: 'nearest_rupee' }))}
                    className={`min-h-[44px] rounded-xl px-2 font-semibold transition ${
                      newForm.roundingMode === 'nearest_rupee'
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--glass-bg)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {hi ? '₹1 राउंड-ऑफ' : 'Nearest ₹1'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Optional Security / Collateral */}
          <div className="p-3 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2">
            <label className="min-h-[44px] flex items-center justify-between cursor-pointer">
              <span className="text-[11px] font-bold text-[var(--ink)] flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-[var(--alert-amber)]" />
                <span>{hi ? 'गिरवी वस्तु जोड़ें (वैकल्पिक)' : 'Security / Collateral (Optional)'}</span>
              </span>
              <input
                type="checkbox"
                checked={newForm.hasCollateral}
                onChange={(e) => setNewForm((p) => ({ ...p, hasCollateral: e.target.checked }))}
                className="w-5 h-5 rounded accent-[var(--alert-amber)]"
              />
            </label>

            {newForm.hasCollateral && (
              <div className="space-y-2 pt-1.5 border-t border-[var(--glass-border)]">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newForm.collateralItemType}
                    onChange={(e) =>
                      setNewForm((p) => ({ ...p, collateralItemType: e.target.value }))
                    }
                    className="min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2 text-[11px] text-[var(--ink)] font-semibold outline-none"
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
                    value={newForm.collateralWeightGrams}
                    onKeyDown={blockNonNumericKeys}
                    onChange={(e) =>
                      setNewForm((p) => ({
                        ...p,
                        collateralWeightGrams: sanitizeAmountInput(e.target.value, 6, 2),
                      }))
                    }
                    className="min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder={hi ? 'वस्तु का नाम' : 'Item description'}
                    value={newForm.collateralDescription}
                    onChange={(e) =>
                      setNewForm((p) => ({ ...p, collateralDescription: e.target.value }))
                    }
                    className="min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] outline-none"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={hi ? 'अनुमानित कीमत (₹)' : 'Estimated value (₹)'}
                    value={newForm.collateralEstimatedValue}
                    onKeyDown={blockNonNumericKeys}
                    onChange={(e) =>
                      setNewForm((p) => ({
                        ...p,
                        collateralEstimatedValue: sanitizeAmountInput(e.target.value, 12, 0),
                      }))
                    }
                    className="min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 text-xs text-[var(--ink)] font-bold outline-none"
                  />
                </div>

                <label className="min-h-[44px] rounded-xl bg-[var(--glass-bg)] border border-dashed border-[var(--glass-border)] px-3 text-[11px] text-[var(--ink-muted)] flex items-center justify-center gap-1.5 cursor-pointer">
                  <span>
                    {newForm.collateralPhotoUri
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
                    onChange={onCollateralPhotoChange}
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
              value={newForm.note}
              onChange={(e) => setNewForm((p) => ({ ...p, note: e.target.value }))}
              className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>
        </form>
      </DetentSheetOverlay>

      {/* SHEET 1B: Edit Calculation Rules & Terms */}
      <DetentSheetOverlay
        open={showEditRulesModal && Boolean(actionLoan)}
        onClose={() => setShowEditRulesModal(false)}
        title={hi ? 'हिसाब के नियम व विवरण बदलें' : 'Edit Calculation Rules & Terms'}
        subtitle={actionLoan?.personName}
        initialDetent="full"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="submit"
            form="byaj-edit-rules-form"
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary active:scale-95 transition"
          >
            {hi ? 'नियम अपडेट करें' : 'Save Updated Rules'}
          </button>
        }
      >
        <form id="byaj-edit-rules-form" onSubmit={onSaveEditRules} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'मोबाइल नंबर' : 'Mobile Number'}
              </label>
              <input
                type="tel"
                value={editRulesForm.phone}
                onChange={(e) => setEditRulesForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'वापसी तारीख' : 'Due Date'}
              </label>
              <input
                type="date"
                value={editRulesForm.dueDate}
                onChange={(e) => setEditRulesForm((p) => ({ ...p, dueDate: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setEditRulesForm((p) => ({ ...p, dayCountConvention: 'calendar' }))}
                className={`min-h-[44px] rounded-xl px-1.5 text-[11px] font-semibold transition ${
                  editRulesForm.dayCountConvention === 'calendar' ||
                  editRulesForm.dayCountConvention === 'actual_30'
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                }`}
              >
                {hi ? 'असली दिन / 30' : 'Actual / 30'}
              </button>
              <button
                type="button"
                onClick={() => setEditRulesForm((p) => ({ ...p, dayCountConvention: 'mahajani_30' }))}
                className={`min-h-[44px] rounded-xl px-1.5 text-[11px] font-semibold transition ${
                  editRulesForm.dayCountConvention === 'mahajani_30'
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                }`}
              >
                {hi ? 'महाजनी 30' : 'Mahajani'}
              </button>
              <button
                type="button"
                onClick={() => setEditRulesForm((p) => ({ ...p, dayCountConvention: 'actual_365' }))}
                className={`min-h-[44px] rounded-xl px-1.5 text-[11px] font-semibold transition ${
                  editRulesForm.dayCountConvention === 'actual_365'
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                }`}
              >
                {hi ? 'असली / 365' : 'Actual / 365'}
              </button>
            </div>
            <p className="text-[10px] text-[var(--ink-muted)] px-0.5 leading-snug">
              {editRulesForm.dayCountConvention === 'mahajani_30'
                ? hi
                  ? 'पूरे कैलेंडर महीने + बचे दिन ÷ 30 से ब्याज गिनती।'
                  : 'Mahajani: whole calendar months + leftover days / 30.'
                : editRulesForm.dayCountConvention === 'actual_365'
                  ? hi
                    ? 'सालाना दर पर असली दिन ÷ 365 से ब्याज गिनती।'
                    : 'Actual / 365: exact calendar days divided by 365 for yearly rates.'
                  : hi
                    ? 'तारीखों के बीच असली दिन ÷ 30 से ब्याज गिनती।'
                    : 'Actual days / 30: exact days between dates divided by 30.'}
            </p>
          </div>

          <label className="block cursor-pointer p-2.5 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[var(--ink)]">
                {hi ? 'शुरू दिन ब्याज में जोड़ें' : 'Include Start Day'}
              </span>
              <input
                type="checkbox"
                checked={editRulesForm.includeStartDay}
                onChange={(e) =>
                  setEditRulesForm((p) => ({ ...p, includeStartDay: e.target.checked }))
                }
                className="w-5 h-5 rounded accent-[var(--brand)]"
              />
            </div>
            <span className="block text-[10px] text-[var(--ink-muted)]">
              {hi
                ? 'कर्ज शुरू होने वाले दिन (Day-0) को +1 अतिरिक्त ब्याज दिन मानता है।'
                : 'Adds +1 extra day to count the loan start date itself.'}
            </span>
          </label>

          <label className="block cursor-pointer p-2.5 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[var(--ink)]">
                {hi ? 'अंतिम दिन ब्याज में जोड़ें' : 'Include Closing Day'}
              </span>
              <input
                type="checkbox"
                checked={editRulesForm.includeEndDay}
                onChange={(e) =>
                  setEditRulesForm((p) => ({ ...p, includeEndDay: e.target.checked }))
                }
                className="w-5 h-5 rounded accent-[var(--brand)]"
              />
            </div>
            <span className="block text-[10px] text-[var(--ink-muted)]">
              {hi
                ? 'अंतिम / हिसाब की तारीख को भी +1 अतिरिक्त दिन में गिनता है।'
                : 'Adds +1 extra day for the closing/settlement date.'}
            </span>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'न्यूनतम दिन' : 'Min Interest Days'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={editRulesForm.minimumInterestDays}
                onKeyDown={blockNonNumericKeys}
                onChange={(e) =>
                  setEditRulesForm((p) => ({
                    ...p,
                    minimumInterestDays: sanitizeAmountInput(e.target.value, 3, 0),
                  }))
                }
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
              <p className="text-[10px] text-[var(--ink-muted)] mt-0.5 leading-tight">
                {hi
                  ? 'जल्दी चुकता होने पर भी कम से कम इतने दिनों का ब्याज लगेगा।'
                  : 'Minimum number of days billed if settled earlier.'}
              </p>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'मासिक रिमाइंडर' : 'Monthly Reminder'}
              </label>
              <select
                value={editRulesForm.reminderDayOfMonth}
                onChange={(e) =>
                  setEditRulesForm((p) => ({ ...p, reminderDayOfMonth: e.target.value }))
                }
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              >
                <option value="">{hi ? 'बंद' : 'Off'}</option>
                {[1, 5, 10, 15, 20, 25, 28].map((d) => (
                  <option key={d} value={String(d)}>
                    {hi ? `हर महीने ${d} तारीख` : `${d}th of month`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setEditRulesForm((p) => ({ ...p, roundingMode: 'exact_paise' }))}
              className={`min-h-[44px] rounded-xl font-semibold transition ${
                editRulesForm.roundingMode === 'exact_paise'
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {hi ? 'सटीक पैसे (.00)' : 'Exact Paise (.00)'}
            </button>
            <button
              type="button"
              onClick={() => setEditRulesForm((p) => ({ ...p, roundingMode: 'nearest_rupee' }))}
              className={`min-h-[44px] rounded-xl font-semibold transition ${
                editRulesForm.roundingMode === 'nearest_rupee'
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {hi ? '₹1 राउंड-ऑफ' : 'Nearest ₹1'}
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
              {hi ? 'नोट' : 'Note'}
            </label>
            <input
              type="text"
              value={editRulesForm.note}
              onChange={(e) => setEditRulesForm((p) => ({ ...p, note: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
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
          <form id="byaj-payment-form" onSubmit={onRecordPayment} className="space-y-3 text-xs">
            {activeLoansForSelectedGroup.length > 1 && (
              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">
                  {hi ? 'किस खाते में जमा करना है' : 'Apply Payment To Loan'}
                </label>
                <div className="space-y-1.5">
                  {activeLoansForSelectedGroup.map(({ loan, metrics }, idx) => {
                    const selected = loan.id === actionLoanId;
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
                            {metrics.khataType === 'no_interest'
                              ? hi
                                ? 'बिना ब्याज'
                                : '0% No Interest'
                              : formatSaikdaRate(
                                  metrics.activeRatePct,
                                  metrics.activeRatePeriod,
                                  hi
                                )}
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

            {actionLoanMetrics?.khataType !== 'no_interest' && (
              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1.5">
                  {hi ? 'राशि समायोजन नियम' : 'Deduction Rule'}
                </label>
                <div className="space-y-1.5">
                  {(
                    [
                      {
                        id: 'interest-first' as PaymentAllocation,
                        title: hi
                          ? '1. पहले ब्याज, फिर मूलधन'
                          : '1. Deduct from Interest First',
                        desc: hi
                          ? 'पहले जमा ब्याज घटेगा, बचा पैसा मूलधन से कटेगा।'
                          : 'Clears accrued interest first; remaining reduces principal.',
                      },
                      {
                        id: 'principal-only' as PaymentAllocation,
                        title: hi
                          ? '2. सीधे मूलधन से घटाएं'
                          : '2. Deduct from Principal Directly',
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
                        <span className="font-bold text-xs block text-[var(--ink)]">
                          {rule.title}
                        </span>
                        <span className="text-[10px] text-[var(--ink-muted)]">{rule.desc}</span>
                      </div>
                      {paymentAllocation === rule.id && (
                        <Check className="w-4 h-4 text-[var(--debit-green)] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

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

                {(paymentPreview.overpayment ?? 0) > 0 && (
                  <div className="rounded-lg bg-[var(--alert-tint)] border border-[var(--alert-amber)]/40 px-2.5 py-1.5 text-[11px] text-[var(--alert-amber)] font-semibold flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      {hi
                        ? `सावधान: यह भुगतान कुल बकाया से ${formatExactINR(paymentPreview.overpayment!)} अधिक है (Overpayment)।`
                        : `Overpayment warning: exceeds total due by ${formatExactINR(paymentPreview.overpayment!)}.`}
                    </span>
                  </div>
                )}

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
        <form id="byaj-topup-form" onSubmit={onAddPrincipal} className="space-y-3 text-xs">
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

      {/* SHEET 4: Revise Interest Rate with Before vs After Comparison */}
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
        {actionLoan && (() => {
          const prevMetrics = calculateLoanMetrics(actionLoan, revEffectiveDate || getTodayIso());
          const nextRate = Math.max(0, parseFloat(revRatePct) || 0);
          const newDaily = previewRateAccrual({
            principal: prevMetrics.currentPrincipal,
            ratePct: nextRate,
            ratePeriod: revRatePeriod,
            dayCountConvention: actionLoan.dayCountConvention,
          }).dailyAmount;

          return (
            <form id="byaj-revise-rate-form" onSubmit={onReviseRate} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3 font-tabular">
                <div>
                  <span className="text-[10px] text-[var(--ink-muted)] block">
                    {hi ? 'पुरानी दर' : 'Current Rate'}
                  </span>
                  <span className="font-bold text-[var(--ink)] block">
                    {formatSaikdaRate(
                      prevMetrics.activeRatePct,
                      prevMetrics.activeRatePeriod,
                      hi
                    )}
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)]">
                    {formatExactINR(prevMetrics.dailyRate)}/{hi ? 'दिन' : 'd'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-[var(--ink-muted)] block">
                    {hi ? 'नई दर' : 'New Rate'}
                  </span>
                  <span className="font-bold text-[var(--brand)] block">
                    {formatSaikdaRate(nextRate, revRatePeriod, hi)}
                  </span>
                  <span className="text-[10px] text-[var(--brand)] font-semibold">
                    {formatExactINR(newDaily)}/{hi ? 'दिन' : 'd'}
                  </span>
                </div>
              </div>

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
                        className={`min-h-[44px] px-2.5 rounded-xl text-[11px] font-semibold transition ${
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
          );
        })()}
      </DetentSheetOverlay>

      {/* SHEET 6: Settle & Waive Off */}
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
                onSubmit={onConfirmSettle}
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
                    onChange={(e) =>
                      setSettleWaiverCategory(e.target.value as InterestWaiverCategory)
                    }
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
          onSubmit={onWaterfallPayment}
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

      {/* SHEET 8: Unified Directional Quick Entry & Edit ("You Gave" / "You Got") */}
      <DetentSheetOverlay
        open={Boolean(youGaveGotSide && selectedGroup)}
        onClose={() => setYouGaveGotSide(null)}
        title={
          editingPassbookEntry
            ? hi
              ? `${selectedGroup?.personName || ''} · प्रविष्टि सुधारें`
              : `Edit Entry · ${selectedGroup?.personName || ''}`
            : youGaveGotSide === 'gave'
              ? hi
                ? `${selectedGroup?.personName || ''} को दिए`
                : `You Gave to ${selectedGroup?.personName || ''}`
              : hi
                ? `${selectedGroup?.personName || ''} से मिले`
                : `You Got from ${selectedGroup?.personName || ''}`
        }
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="submit"
            form="byaj-you-gave-got-form"
            className={`w-full min-h-[48px] rounded-full font-extrabold text-sm active:scale-95 transition shadow-sm ${
              youGaveGotSide === 'gave'
                ? 'bg-[var(--credit-red)] text-white'
                : 'bg-[var(--debit-green)] text-white'
            }`}
          >
            {editingPassbookEntry
              ? hi
                ? 'बदलाव सेव करें व हिसाब अपडेट करें'
                : 'Update & Recalculate'
              : youGaveGotSide === 'gave'
                ? hi
                  ? 'दिया हुआ सेव करें'
                  : 'Save You Gave'
                : hi
                  ? 'मिला हुआ सेव करें'
                  : 'Save You Got'}
          </button>
        }
      >
        {selectedGroup && youGaveGotSide && (
          <form id="byaj-you-gave-got-form" onSubmit={onSubmitYouGaveGot} className="space-y-3 text-xs">
            {/* Switch between You Gave & You Got cleanly (locked indicator during edit) */}
            {editingPassbookEntry ? (
              <div
                className={`min-h-[38px] rounded-xl font-bold flex items-center justify-center gap-1.5 px-3 border ${
                  youGaveGotSide === 'gave'
                    ? 'bg-[var(--credit-tint)] border-[var(--credit-red)]/30 text-[var(--credit-red)]'
                    : 'bg-[var(--debit-tint)] border-[var(--debit-green)]/30 text-[var(--debit-green)]'
                }`}
              >
                {youGaveGotSide === 'gave' ? (
                  <ArrowUpRight className="w-4 h-4" />
                ) : (
                  <ArrowDownLeft className="w-4 h-4" />
                )}
                <span>
                  {youGaveGotSide === 'gave'
                    ? hi
                      ? 'प्रकार: आपने दिया (You Gave)'
                      : 'Editing: You Gave'
                    : hi
                      ? 'प्रकार: आपको मिला (You Got)'
                      : 'Editing: You Got'}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setYouGaveGotSide('gave')}
                  className={`min-h-[40px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                    youGaveGotSide === 'gave'
                      ? 'bg-[var(--credit-red)] text-white shadow-sm'
                      : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>{hi ? 'आपने दिया' : 'You Gave'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setYouGaveGotSide('got')}
                  className={`min-h-[40px] rounded-xl font-bold flex items-center justify-center gap-1.5 transition ${
                    youGaveGotSide === 'got'
                      ? 'bg-[var(--debit-green)] text-white shadow-sm'
                      : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>{hi ? 'आपको मिला' : 'You Got'}</span>
                </button>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'राशि (₹)' : 'Amount (₹)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                autoFocus
                placeholder="0.00"
                value={youGaveGotAmount}
                onKeyDown={blockNonNumericKeys}
                onChange={(e) => setYouGaveGotAmount(sanitizeAmountInput(e.target.value, 12, 2))}
                className="w-full min-h-[48px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-[var(--ink)] text-xl font-extrabold font-tabular outline-none focus:border-[var(--brand)]"
              />
            </div>

            {youGaveGotPreview && (
              <div
                className={`rounded-2xl border p-3 space-y-1.5 text-[11px] font-tabular ${
                  youGaveGotSide === 'gave'
                    ? 'bg-[var(--credit-tint)] border-[var(--credit-red)]/25'
                    : 'bg-[var(--debit-tint)] border-[var(--debit-green)]/25'
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  {hi ? 'ऑटो ब्याज कटौती विवरण (Waterfall)' : 'Auto Interest Deduction Waterfall'}
                </p>

                {youGaveGotPreview.settledAmount > 0 && (
                  <div className="space-y-1">
                    {(youGaveGotPreview.interestDeducted > 0 || youGaveGotPreview.accruedInterestAtDate > 0) && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--ink-muted)]">
                          {hi ? 'ब्याज में कटा' : 'Interest Deducted'}
                          {youGaveGotPreview.accruedInterestAtDate > youGaveGotPreview.interestDeducted + 0.01
                            ? ` (${hi ? 'कुल' : 'of'} ${formatExactINR(youGaveGotPreview.accruedInterestAtDate)})`
                            : ''}
                        </span>
                        <span className="font-bold text-[var(--ink)]">
                          {formatExactINR(youGaveGotPreview.interestDeducted)}
                        </span>
                      </div>
                    )}
                    {youGaveGotPreview.principalDeducted > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--ink-muted)]">
                          {hi ? 'मूलधन में कटा' : 'Principal Deducted'}
                        </span>
                        <span className="font-bold text-[var(--ink)]">
                          {formatExactINR(youGaveGotPreview.principalDeducted)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {youGaveGotPreview.surplusFlippedAmount > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">
                      {youGaveGotPreview.willFlipDirection
                        ? youGaveGotSide === 'gave'
                          ? hi
                            ? 'शेष आगे (लेना है)'
                            : 'Flips to Receivable'
                          : hi
                            ? 'शेष आगे (देना है)'
                            : 'Flips to Payable'
                        : hi
                          ? 'मूलधन में जुड़ेगा'
                          : 'Added to Principal'}
                    </span>
                    <span className="font-bold text-[var(--ink)]">
                      {formatExactINR(youGaveGotPreview.surplusFlippedAmount)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--glass-border)]">
                  <span className="font-semibold text-[var(--ink)]">
                    {hi ? 'नया कुल बकाया' : 'Updated Balance'}
                  </span>
                  <span
                    className={`font-extrabold ${
                      youGaveGotPreview.projectedNetBalance > 0.005
                        ? 'text-[var(--debit-green)]'
                        : youGaveGotPreview.projectedNetBalance < -0.005
                          ? 'text-[var(--credit-red)]'
                          : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {Math.abs(youGaveGotPreview.projectedNetBalance) < 0.01
                      ? hi
                        ? '₹0 (चुकता)'
                        : '₹0 (Settled)'
                      : `${formatExactINR(Math.abs(youGaveGotPreview.projectedNetBalance))} · ${
                          youGaveGotPreview.projectedNetBalance > 0
                            ? hi
                              ? 'लेना है'
                              : "You'll Get"
                            : hi
                              ? 'देना है'
                              : "You'll Give"
                        }`}
                  </span>
                </div>
              </div>
            )}

            {youGaveGotSide === 'got' ? (
              /* When receiving money: ONLY Date and Note needed. Settlement is automated interest-first */
              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                  {hi ? 'तारीख' : 'Date'}
                </label>
                <input
                  type="date"
                  required
                  value={youGaveGotDate}
                  onChange={(e) => setYouGaveGotDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                />
              </div>
            ) : (
              /* When giving money: Date + Smart Auto-Rate Bar */
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                    {hi ? 'तारीख' : 'Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={youGaveGotDate}
                    onChange={(e) => setYouGaveGotDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                  />
                </div>

                {/* Smart Automated Rate Bar */}
                <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] text-[var(--ink-muted)] block">
                        {hi ? 'लागू ब्याज दर (ऑटो):' : 'Applied Rate (Auto):'}
                      </span>
                      <span className="font-bold text-xs text-[var(--ink)] truncate block">
                        {parseFloat(youGaveGotRatePct) === 0
                          ? hi
                            ? 'बिना ब्याज (0%)'
                            : '0% No Interest'
                          : `${youGaveGotRatePct}% / ${
                              youGaveGotRateInputMode === 'pct_day'
                                ? hi
                                  ? 'दिन'
                                  : 'day'
                                : youGaveGotRatePeriod === 'month'
                                  ? hi
                                    ? 'माह'
                                    : 'mo'
                                  : hi
                                    ? 'साल'
                                    : 'yr'
                            } · ${
                              youGaveGotInterestType === 'compound'
                                ? `${hi ? 'चक्रवृद्धि' : 'Compound'} (${getCompoundFrequencyLabel(youGaveGotCompoundFreq, hi)})`
                                : hi
                                  ? 'साधारण'
                                  : 'Simple'
                            } · ${
                              youGaveGotDayConv === 'mahajani_30'
                                ? hi
                                  ? 'महाजनी 30'
                                  : 'Mahajani 30'
                                : youGaveGotDayConv === 'actual_365'
                                  ? hi
                                    ? 'असली / 365'
                                    : 'Actual / 365'
                                  : hi
                                    ? 'असली दिन / 30'
                                    : 'Actual / 30'
                            }`}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (parseFloat(youGaveGotRatePct) === 0) {
                            const defaultRate = selectedGroup?.loans[0]?.loan.ratePct || 2;
                            setYouGaveGotRatePct(String(defaultRate));
                          } else {
                            setYouGaveGotRatePct('0');
                          }
                        }}
                        className={`min-h-[44px] px-3 rounded-lg text-[11px] font-bold transition ${
                          parseFloat(youGaveGotRatePct) === 0
                            ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                            : 'bg-[var(--surface)] border border-[var(--glass-border)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {hi ? '0% बिना ब्याज' : '0% Free'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRateEdit((v) => !v)}
                        className="min-h-[44px] px-3 rounded-lg bg-[var(--surface)] border border-[var(--glass-border)] text-[11px] font-bold text-[var(--brand)] active:scale-95 transition"
                      >
                        {showRateEdit ? (hi ? 'छुपाएं' : 'Hide') : hi ? 'दर बदलें' : 'Change'}
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Rate & Compounding Editor */}
                  {showRateEdit && (
                    <div className="pt-2 border-t border-[var(--glass-border)] space-y-2 font-tabular">
                      <div className="grid grid-cols-3 gap-1.5">
                        <div>
                          <label className="block text-[10px] text-[var(--ink-muted)] mb-0.5">
                            {hi ? 'दर (%)' : 'Rate (%)'}
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={youGaveGotRatePct}
                            onKeyDown={blockNonNumericKeys}
                            onChange={(e) =>
                              setYouGaveGotRatePct(sanitizeAmountInput(e.target.value, 5, 3))
                            }
                            className="w-full min-h-[44px] rounded-lg bg-[var(--surface)] border border-[var(--glass-border)] px-2 text-xs font-bold text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-[var(--ink-muted)] mb-0.5">
                            {hi ? 'अवधि' : 'Period'}
                          </label>
                          <select
                            value={
                              youGaveGotRateInputMode === 'pct_day'
                                ? 'day'
                                : youGaveGotRatePeriod
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'day') {
                                setYouGaveGotRateInputMode('pct_day');
                                setYouGaveGotRatePeriod('month');
                              } else {
                                setYouGaveGotRateInputMode(val === 'year' ? 'pct_year' : 'pct_month');
                                setYouGaveGotRatePeriod(val as InterestRatePeriod);
                              }
                            }}
                            className="w-full min-h-[44px] rounded-lg bg-[var(--surface)] border border-[var(--glass-border)] px-1.5 text-xs text-[var(--ink)] outline-none"
                          >
                            <option value="month">{hi ? 'माह' : 'Month'}</option>
                            <option value="day">{hi ? 'दैनिक' : 'Daily'}</option>
                            <option value="year">{hi ? 'साल' : 'Year'}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-[var(--ink-muted)] mb-0.5">
                            {hi ? 'दिन नियम' : 'Day Rule'}
                          </label>
                          <select
                            value={youGaveGotDayConv}
                            onChange={(e) =>
                              setYouGaveGotDayConv(e.target.value as DayCountConvention)
                            }
                            className="w-full min-h-[44px] rounded-lg bg-[var(--surface)] border border-[var(--glass-border)] px-1.5 text-xs text-[var(--ink)] outline-none"
                          >
                            <option value="mahajani_30">{hi ? 'महाजनी 30' : 'Mahajani'}</option>
                            <option value="calendar">{hi ? 'असली दिन / 30' : 'Actual / 30'}</option>
                            <option value="actual_365">{hi ? 'असली / 365' : 'Actual / 365'}</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="block text-[10px] text-[var(--ink-muted)] mb-0.5">
                            {hi ? 'ब्याज प्रकार' : 'Interest Type'}
                          </label>
                          <select
                            value={youGaveGotInterestType}
                            onChange={(e) =>
                              setYouGaveGotInterestType(e.target.value as InterestType)
                            }
                            className="w-full min-h-[44px] rounded-lg bg-[var(--surface)] border border-[var(--glass-border)] px-1.5 text-xs font-semibold text-[var(--ink)] outline-none"
                          >
                            <option value="simple">{hi ? 'साधारण (Simple)' : 'Simple'}</option>
                            <option value="compound">{hi ? 'चक्रवृद्धि (Compound)' : 'Compound'}</option>
                          </select>
                        </div>

                        {youGaveGotInterestType === 'compound' && (
                          <div>
                            <label className="block text-[10px] text-[var(--ink-muted)] mb-0.5">
                              {hi ? 'चक्रवृद्धि समय' : 'Compounding'}
                            </label>
                            <select
                              value={youGaveGotCompoundFreq}
                              onChange={(e) =>
                                setYouGaveGotCompoundFreq(e.target.value as CompoundFrequency)
                              }
                              className="w-full min-h-[44px] rounded-lg bg-[var(--surface)] border border-[var(--glass-border)] px-1.5 text-xs font-semibold text-[var(--ink)] outline-none"
                            >
                              <option value="monthly">{hi ? 'मासिक' : 'Monthly'}</option>
                              <option value="quarterly">{hi ? 'तिमाही' : 'Quarterly'}</option>
                              <option value="half-yearly">{hi ? 'छमाही (6 माह)' : 'Half-Yearly'}</option>
                              <option value="yearly">{hi ? 'सालाना' : 'Yearly'}</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'विवरण / नोट (वैकल्पिक)' : 'Note (Optional)'}
              </label>
              <input
                type="text"
                placeholder={hi ? 'जैसे: नकद, UPI, बिल...' : 'e.g. Cash, UPI, settlement'}
                value={youGaveGotNote}
                onChange={(e) => setYouGaveGotNote(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
              />
            </div>
          </form>
        )}
      </DetentSheetOverlay>

      {/* SHEET 9: Optional Post-Save WhatsApp / SMS Preview */}
      <DetentSheetOverlay
        open={Boolean(postSavePreview)}
        onClose={onClosePostSavePreview}
        title={postSavePreview?.title || (hi ? 'सेव हो गया · संदेश भेजें?' : 'Saved · Share Update?')}
        subtitle={
          postSavePreview
            ? `${postSavePreview.personName}${postSavePreview.phone ? ` · ${postSavePreview.phone}` : ''}`
            : undefined
        }
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="button"
            onClick={onClosePostSavePreview}
            className="w-full min-h-[48px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-bold text-sm active:scale-95 transition"
          >
            {hi ? 'पूरा हुआ (बंद करें)' : 'Done'}
          </button>
        }
      >
        {postSavePreview && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'WhatsApp / SMS संदेश प्रीव्यू (बदल सकते हैं)' : 'Message Preview (Optional · Editable)'}
              </label>
              <textarea
                rows={5}
                value={postSavePreview.message}
                onChange={(e) => onUpdatePostSaveMessage(e.target.value)}
                className="w-full rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3 text-xs text-[var(--ink)] leading-relaxed font-tabular outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onSendPostSaveWhatsApp(postSavePreview.message, postSavePreview.phone)}
                className="min-h-[44px] rounded-xl bg-[var(--debit-green)] text-white font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp</span>
              </button>
              <a
                href={buildSmsUrl(postSavePreview.phone || '', postSavePreview.message)}
                className="min-h-[44px] rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>SMS</span>
              </a>
              <button
                type="button"
                onClick={() => onCopyPostSaveMessage(postSavePreview.message)}
                className="min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Copy className="w-4 h-4 shrink-0" />
                <span>{hi ? 'कॉपी' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </DetentSheetOverlay>

      {/* SHEET 10: Mobile-Friendly PDF Statement Date Range Picker */}
      <DetentSheetOverlay
        open={showPdfRangeModal}
        onClose={onClosePdfRangeModal}
        title={hi ? 'PDF स्टेटमेंट तारीख चुनें' : 'PDF Statement Date Range'}
        subtitle={pdfTitle}
        initialDetent="peek"
        allowDetentToggle={false}
        maxWidthClass="max-w-[440px]"
        footer={
          <button
            type="button"
            onClick={onConfirmExportPdf}
            disabled={pdfMatchStats.loanCount === 0}
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-extrabold text-sm tactile-key-primary flex items-center justify-center gap-2 active:scale-95 transition disabled:opacity-45"
          >
            <FileText className="w-4 h-4" />
            <span>{hi ? 'PDF स्टेटमेंट डाउनलोड करें' : 'Download PDF Statement'}</span>
          </button>
        }
      >
        <div className="space-y-3 text-xs font-tabular">
          <div className="grid grid-cols-2 gap-1.5">
            {(() => {
              const today = getTodayIso();
              const monthStart = `${today.slice(0, 7)}-01`;
              const last30 = addDaysToIso(today, -30);
              const presets: Array<{ id: string; label: string; from: string; to: string }> = [
                { id: 'all', label: hi ? 'सभी तारीख' : 'All Time', from: '', to: today },
                { id: 'month', label: hi ? 'इस महीने' : 'This Month', from: monthStart, to: today },
                { id: '30d', label: hi ? 'पिछले 30 दिन' : 'Last 30 Days', from: last30, to: today },
                ...(pdfCurrentFyRange
                  ? [
                      {
                        id: 'fy',
                        label: hi ? 'चालू वित्त वर्ष' : 'Current FY',
                        from: pdfCurrentFyRange.startIso,
                        to: pdfCurrentFyRange.endIso < today ? pdfCurrentFyRange.endIso : today,
                      },
                    ]
                  : []),
              ];
              return presets.map((preset) => {
                const isSelected = pdfFromDate === preset.from && pdfToDate === preset.to;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPdfFromDate(preset.from);
                      setPdfToDate(preset.to);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl font-bold text-xs transition ${
                      isSelected
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              });
            })()}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'तारीख से (From)' : 'From Date'}
              </label>
              <input
                type="date"
                value={pdfFromDate}
                max={pdfToDate || undefined}
                onChange={(e) => setPdfFromDate(e.target.value)}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs text-[var(--ink)] outline-none"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                {hi ? 'तारीख तक (To)' : 'To Date'}
              </label>
              <input
                type="date"
                value={pdfToDate}
                min={pdfFromDate || undefined}
                onChange={(e) => setPdfToDate(e.target.value || getTodayIso())}
                className="w-full min-w-0 min-h-[44px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs text-[var(--ink)] outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-[11px] text-[var(--ink-muted)] font-medium">
              {hi ? 'चयनित अवधि का सारांश' : 'Matching Summary'}
            </span>
            <span className="text-xs font-bold text-[var(--ink)]">
              {hi
                ? `${pdfMatchStats.loanCount} खाते · ${pdfMatchStats.txCount} प्रविष्टियां`
                : `${pdfMatchStats.loanCount} ${pdfMatchStats.loanCount === 1 ? 'loan' : 'loans'} · ${pdfMatchStats.txCount} entries`}
            </span>
          </div>
        </div>
      </DetentSheetOverlay>

      {/* DIALOGS: Pause, Delete, Reverse Event, Re-open Loan */}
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

                      <form onSubmit={onConfirmPauseToggle} className="space-y-3 text-xs">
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
              {reverseTarget && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setReverseTarget(null)}
                    className="fixed inset-0 z-40 ios-glass-scrim"
                  />
                  <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={IOS26_SPRING}
                      onClick={(e) => e.stopPropagation()}
                      className="pointer-events-auto w-full max-w-[360px] rounded-[32px] ios-glass-sheet p-5 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <RotateCcw className="w-4 h-4 text-[var(--alert-amber)]" />
                        <h3 className="text-base font-bold text-[var(--ink)]">
                          {hi ? 'प्रविष्टि रद्द करें?' : 'Reverse Entry?'}
                        </h3>
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        {reverseTarget.entryGroupId
                          ? hi
                            ? 'इस प्रविष्टि से जुड़े सभी समायोजन व नया खाता एक साथ रद्द हो जाएंगे और शेष राशि अपने आप सही हो जाएगी।'
                            : 'All linked settlement and carry-forward legs of this entry will reverse atomically and recalculate balances.'
                          : hi
                            ? 'यह प्रविष्टि रद्द कर दी जाएगी और ब्याज व मूलधन अपने आप फिर से हिसाब हो जाएंगे। इतिहास सुरक्षित रहेगा।'
                            : 'This marks the entry as reversed in the audit trail and automatically recalculates principal and interest.'}
                      </p>
                      <form onSubmit={onConfirmReverseEvent} className="space-y-3 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                            {hi ? 'रद्द करने का कारण (वैकल्पिक)' : 'Reason (Optional)'}
                          </label>
                          <input
                            type="text"
                            placeholder={hi ? 'जैसे: गलत राशि दर्ज हो गई' : 'e.g. Entered wrong amount'}
                            value={reverseReason}
                            onChange={(e) => setReverseReason(e.target.value)}
                            className="w-full min-h-[42px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[var(--ink)] text-xs outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setReverseTarget(null)}
                            className="min-h-[42px] rounded-xl bg-[var(--surface-subtle)] text-[var(--ink)] font-semibold text-xs"
                          >
                            {copy.cancel}
                          </button>
                          <button
                            type="submit"
                            className="min-h-[42px] rounded-xl bg-[var(--alert-amber)] text-slate-950 font-bold text-xs"
                          >
                            {hi ? 'रद्द करें' : 'Confirm Reverse'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                </>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {reopenTargetLoan && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setReopenTargetLoan(null)}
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
                        {hi ? 'चुकता खाता फिर खोलें?' : 'Re-open Settled Loan?'}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        {hi
                          ? `${reopenTargetLoan.personName} का बंद किया गया खाता फिर से चालू हो जाएगा और अंतिम छूट हट जाएगी।`
                          : `Re-opening ${reopenTargetLoan.personName}'s settled loan reverses the final closure waiver so remaining balance resumes accurately.`}
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setReopenTargetLoan(null)}
                          className="min-h-[42px] rounded-xl bg-[var(--surface-subtle)] text-[var(--ink)] font-semibold text-xs active:scale-95 transition"
                        >
                          {copy.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={onConfirmReopenLoan}
                          className="min-h-[42px] rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-xs active:scale-95 transition shadow-sm"
                        >
                          {hi ? 'फिर खोलें' : 'Re-open Loan'}
                        </button>
                      </div>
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
                          onClick={onConfirmDeleteLoan}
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
    </>
  );
};
