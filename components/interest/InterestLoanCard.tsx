'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileSignature,
  FileText,
  Pause,
  Play,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Scale,
  Settings2,
  Share2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  formatSaikdaRate,
  getCompoundFrequencyLabel,
  getDayCountRuleLabel,
  getKhataTypeLabel,
  type InstallmentStatus,
  type InterestLoan,
  type LoanMetrics,
} from '@/lib/interest-store';
import { formatExactINR, type AppCopy } from '@/lib/i18n';
import { haptics } from '@/utils/haptics';

export interface InterestLoanCardProps {
  loan: InterestLoan;
  metrics: LoanMetrics;
  index: number;
  hi: boolean;
  copy: AppCopy;
  asOfDate: string;
  expandedSlices: boolean;
  expandedTools: boolean;
  onToggleSlices: () => void;
  onToggleTools: () => void;
  onOpenPayment: (loanId: string, prefillAmount?: number) => void;
  onOpenTopUp: (loanId: string) => void;
  onOpenReviseRate: (loan: InterestLoan) => void;
  onOpenEditRules: (loan: InterestLoan) => void;
  onOpenPause: (loanId: string) => void;
  onOpenSettle: (loan: InterestLoan) => void;
  onOpenReopen: (loan: InterestLoan) => void;
  onDelete: (loan: InterestLoan) => void;
  onExportPdf: (loan: InterestLoan, index: number) => void;
  onShareWhatsApp: (loan: InterestLoan) => void;
  onBahiBadli: (loanId: string) => void;
  onPrintThermal: (loan: InterestLoan) => void;
  onExportPromissory: (loan: InterestLoan) => void;
  onExportNotice: (loan: InterestLoan) => void;
  onExportNoDuesPdf: (loan: InterestLoan) => void;
  onShareNoDuesText: (loan: InterestLoan) => void;
}

export const InterestLoanCard: React.FC<InterestLoanCardProps> = ({
  loan,
  metrics,
  index,
  hi,
  copy,
  expandedSlices,
  expandedTools,
  onToggleSlices,
  onToggleTools,
  onOpenPayment,
  onOpenTopUp,
  onOpenReviseRate,
  onOpenEditRules,
  onOpenPause,
  onOpenSettle,
  onOpenReopen,
  onDelete,
  onExportPdf,
  onShareWhatsApp,
  onBahiBadli,
  onPrintThermal,
  onExportPromissory,
  onExportNotice,
  onExportNoDuesPdf,
  onShareNoDuesText,
}) => {
  const [showSchedule, setShowSchedule] = useState(
    Boolean(metrics.installmentSummary && !metrics.isSettled)
  );
  const isGiven = loan.direction === 'given';
  const emiSummary = metrics.installmentSummary;

  const getInstallmentStatusBadge = (status: InstallmentStatus) => {
    switch (status) {
      case 'paid':
        return {
          label: hi ? 'जमा' : 'Paid',
          cls: 'bg-[var(--debit-tint)] text-[var(--debit-green)]',
        };
      case 'partial':
        return {
          label: hi ? 'आंशिक' : 'Partial',
          cls: 'bg-[var(--alert-tint)] text-[var(--alert-amber)]',
        };
      case 'overdue':
        return {
          label: hi ? 'बाकी पार' : 'Overdue',
          cls: 'bg-[var(--credit-tint)] text-[var(--credit-red)]',
        };
      case 'settled':
        return {
          label: hi ? 'चुकता' : 'Settled',
          cls: 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]',
        };
      case 'upcoming':
      default:
        return {
          label: hi ? 'आगामी' : 'Upcoming',
          cls: 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]',
        };
    }
  };

  const ruleMetaParts: string[] = [getDayCountRuleLabel(loan.dayCountConvention, hi)];
  if (loan.includeStartDay) {
    ruleMetaParts.push(hi ? 'शुरू दिन शामिल' : 'Start-day incl.');
  }
  if (loan.includeEndDay) {
    ruleMetaParts.push(hi ? 'अंतिम दिन शामिल' : 'End-day incl.');
  }
  if (loan.minimumInterestDays && loan.minimumInterestDays > 0) {
    ruleMetaParts.push(
      hi ? `न्यूनतम ${loan.minimumInterestDays} दिन` : `Min ${loan.minimumInterestDays}d`
    );
  }
  if (loan.roundingMode === 'nearest_rupee') {
    ruleMetaParts.push(hi ? '₹1 राउंडिंग' : 'Nearest ₹1');
  }

  const completedCompoundCycles = metrics.compoundCycles.filter((c) => c.isCompleted);
  const latestCompletedCycle =
    completedCompoundCycles.length > 0
      ? completedCompoundCycles[completedCompoundCycles.length - 1]
      : undefined;

  return (
    <div className="rounded-[22px] ios27-ceramic-tile p-4 space-y-3 font-tabular">
      {!metrics.shadowCheck.matched && (
        <div
          role="alert"
          className="rounded-xl bg-[var(--credit-tint)] border border-[var(--credit-red)] px-3 py-2 text-[11px] text-[var(--credit-red)] font-bold flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="block">Calculation mismatch, do not trust this number</span>
            {metrics.shadowCheck.diffDetails && (
              <span className="block font-normal opacity-90 text-[10px] mt-0.5 break-words">
                {metrics.shadowCheck.diffDetails}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
            <span className="font-bold text-[var(--ink)]">
              {hi ? `खाता #${index + 1}` : `Loan #${index + 1}`}
            </span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span
              className={`font-semibold ${
                isGiven ? 'text-[var(--debit-green)]' : 'text-[var(--credit-red)]'
              }`}
            >
              {isGiven ? (hi ? 'दिया' : 'Lent') : hi ? 'लिया' : 'Borrowed'}
            </span>
            <span className="text-[var(--ink-muted)]">·</span>
            {metrics.activeInterestType === 'compound' ? (
              <span className="font-bold text-amber-700 dark:text-amber-300">
                {hi ? 'चक्रवृद्धि' : 'Compound'}
              </span>
            ) : (
              <span className="font-medium text-[var(--ink-muted)]">
                {getKhataTypeLabel(metrics.khataType, hi)}
              </span>
            )}
            {metrics.isPausedNow && !metrics.isSettled && (
              <span className="font-semibold text-[var(--alert-amber)]">
                · {hi ? 'रुका हुआ' : 'Paused'}
              </span>
            )}
            {metrics.isOverdue && (
              <span className="font-semibold text-[var(--credit-red)]">
                · {copy.overdue}
              </span>
            )}
            {metrics.isSettled && (
              <span className="font-semibold text-[var(--debit-green)]">
                · {copy.settled}
              </span>
            )}
          </div>

          <p className="text-[11px] text-[var(--ink-muted)] leading-snug truncate">
            {loan.startDate} ·{' '}
            <span className="font-semibold text-[var(--ink)]">
              {hi ? metrics.humanDurationHi : metrics.humanDurationEn}
            </span>{' '}
            ({metrics.daysElapsed}
            {hi ? ' दि' : 'd'})
          </p>

          <p className="text-[11px] text-[var(--ink-muted)] leading-snug truncate">
            {metrics.khataType === 'no_interest'
              ? `${hi ? '0% · बिना ब्याज' : '0% Free'} · ${ruleMetaParts.join(' · ')}`
              : `${formatSaikdaRate(metrics.activeRatePct, metrics.activeRatePeriod, hi)} · ${
                  metrics.activeInterestType === 'compound'
                    ? getCompoundFrequencyLabel(metrics.activeCompoundFrequency, hi)
                    : ruleMetaParts.join(' · ')
                }`}
          </p>

          {(metrics.activeInterestType === 'compound' || latestCompletedCycle) && (
            <p className="text-[11px] text-amber-800 dark:text-amber-300 font-medium leading-snug">
              {latestCompletedCycle
                ? latestCompletedCycle.interestCapitalized > 0
                  ? hi
                    ? `अंतिम चक्रवृद्धि ${latestCompletedCycle.endDate}: +${formatExactINR(latestCompletedCycle.interestCapitalized)}`
                    : `Last compounded ${latestCompletedCycle.endDate}: +${formatExactINR(latestCompletedCycle.interestCapitalized)}`
                  : hi
                    ? `चक्र #${latestCompletedCycle.cycleIndex} (${latestCompletedCycle.endDate}): समय पर चुकता (₹0 जुड़ा)`
                    : `Cycle #${latestCompletedCycle.cycleIndex} (${latestCompletedCycle.endDate}): Paid on time (₹0 compounded)`
                : hi
                  ? `चक्रवृद्धि नियम: ${getCompoundFrequencyLabel(metrics.activeCompoundFrequency, true)}`
                  : `Compounding: ${getCompoundFrequencyLabel(metrics.activeCompoundFrequency, false)}`}
              {metrics.nextCompoundDate && !metrics.isSettled
                ? ` · ${hi ? 'अगला:' : 'Next:'} ${metrics.nextCompoundDate}`
                : ''}
            </p>
          )}

          {metrics.activeInterestType === 'compound' && ruleMetaParts.length > 0 && (
            <p className="text-[10px] text-[var(--ink-muted)] truncate">
              {ruleMetaParts.join(' · ')}
            </p>
          )}

          {loan.note && (
            <p className="text-[11px] text-[var(--ink-muted)] italic break-words">{loan.note}</p>
          )}

          {loan.girviCollateral && (
            <p className="text-[11px] text-[var(--ink-muted)] pt-0.5 truncate">
              <span className="font-semibold text-[var(--ink)]">
                {hi ? 'गिरवी:' : 'Collateral:'} {loan.girviCollateral.description}
              </span>
              {loan.girviCollateral.weightGrams ? ` · ${loan.girviCollateral.weightGrams}g` : ''}
              {loan.girviCollateral.estimatedValue
                ? ` · ${formatExactINR(loan.girviCollateral.estimatedValue)}`
                : ''}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onOpenEditRules(loan)}
            aria-label={hi ? 'नियम व शर्तें बदलें' : 'Edit calculation rules'}
            title={hi ? 'नियम व शर्तें बदलें' : 'Edit calculation rules'}
            className="min-w-[34px] min-h-[34px] rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onExportPdf(loan, index)}
            aria-label={hi ? 'PDF डाउनलोड' : 'Download Loan PDF'}
            title={hi ? 'PDF डाउनलोड' : 'Download Loan PDF'}
            className="min-w-[34px] min-h-[34px] rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
          >
            <FileText className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onShareWhatsApp(loan)}
            aria-label={hi ? 'भेजें' : 'Share Loan Statement'}
            title={hi ? 'भेजें' : 'Share Loan Statement'}
            className="min-w-[34px] min-h-[34px] rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(loan)}
            aria-label={copy.deleteLabel}
            title={copy.deleteLabel}
            className="min-w-[34px] min-h-[34px] rounded-full bg-[var(--credit-tint)] text-[var(--credit-red)] flex items-center justify-center active:scale-95 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Hairline 3-Metric Strip (Zero Box Nesting) */}
      <div className="grid grid-cols-3 divide-x divide-[var(--glass-border)] border-y border-[var(--glass-border)] py-2.5 text-xs">
        <div className="min-w-0 pr-2">
          <span className="text-[10px] text-[var(--ink-muted)] block">
            {hi ? 'मूलधन' : 'Principal'}
          </span>
          <span className="font-bold text-[var(--ink)] truncate block mt-0.5">
            {formatExactINR(metrics.currentPrincipal)}
          </span>
        </div>
        <div className="min-w-0 px-2">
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
            className={`font-bold truncate block mt-0.5 ${
              metrics.khataType === 'no_interest'
                ? 'text-[var(--ink-muted)]'
                : isGiven
                  ? 'text-[var(--debit-green)]'
                  : 'text-[var(--credit-red)]'
            }`}
          >
            {metrics.khataType === 'no_interest'
              ? '₹0'
              : `${isGiven ? '+' : '-'}${formatExactINR(metrics.netInterestDue)}`}
          </span>
        </div>
        <div className="min-w-0 pl-2 text-right">
          <span className="text-[10px] text-[var(--ink-muted)] block">
            {isGiven ? (hi ? 'कुल लेना' : 'Total Get') : hi ? 'कुल देना' : 'Total Owe'}
          </span>
          <span
            className={`font-extrabold truncate block mt-0.5 ${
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

      {Math.abs(metrics.roundingAdjustment) >= 0.005 && (
        <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] px-1">
          <span>{hi ? '₹1 राउंडिंग अंतर' : 'Rounding Difference (Nearest ₹1)'}</span>
          <span className="font-semibold text-[var(--ink)]">
            {metrics.roundingAdjustment >= 0 ? '+' : '-'}
            {formatExactINR(Math.abs(metrics.roundingAdjustment))}
          </span>
        </div>
      )}

      {metrics.totalOverpayment > 0 && (
        <div className="flex items-center justify-between text-[10px] text-[var(--alert-amber)] font-semibold px-1">
          <span>{hi ? 'अतिरिक्त भुगतान (Overpayment)' : 'Overpayment excess'}</span>
          <span>{formatExactINR(metrics.totalOverpayment)}</span>
        </div>
      )}

      {/* Installment (EMI) Schedule Drawer */}
      {emiSummary && (
        <div className="border-t border-[var(--glass-border)] pt-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSchedule((prev) => !prev)}
              className="flex-1 min-w-0 flex items-center justify-between text-left text-xs font-bold text-[var(--ink)]"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Calendar className="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
                <span className="truncate">
                  {hi
                    ? `किस्त सूची (${emiSummary.paidCount}/${emiSummary.config.count} जमा)`
                    : `Installment Schedule (${emiSummary.paidCount}/${emiSummary.config.count} paid)`}
                </span>
              </span>
              {showSchedule ? (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
              )}
            </button>
          </div>

          {!metrics.isSettled && emiSummary.nextDueAmount > 0 && emiSummary.nextDueDate && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--glass-border)] text-[11px]">
              <div className="min-w-0">
                <span
                  className={`font-bold block ${
                    emiSummary.overdueCount > 0 ? 'text-[var(--credit-red)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {emiSummary.overdueCount > 0
                    ? hi
                      ? `${emiSummary.overdueCount} किस्त तारीख पार`
                      : `${emiSummary.overdueCount} installment overdue`
                    : hi
                      ? `अगली किस्त: ${emiSummary.nextDueDate}`
                      : `Next due: ${emiSummary.nextDueDate}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onOpenPayment(loan.id, emiSummary.nextDueAmount);
                }}
                className="min-h-[30px] px-2.5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-[10px] shrink-0 active:scale-95 transition"
              >
                {hi
                  ? `किस्त भरें ${formatExactINR(emiSummary.nextDueAmount)}`
                  : `Pay EMI ${formatExactINR(emiSummary.nextDueAmount)}`}
              </button>
            </div>
          )}

          {showSchedule && (
            <div className="space-y-1.5 pt-1 border-t border-[var(--glass-border)] max-h-[220px] overflow-y-auto pr-0.5">
              {emiSummary.items.map((item) => {
                const badge = getInstallmentStatusBadge(item.status);
                return (
                  <div
                    key={item.sequence}
                    className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-[var(--glass-border)]/50 last:border-b-0"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-bold text-[var(--ink)] w-5 shrink-0">
                        #{item.sequence}
                      </span>
                      <span className="text-[var(--ink-muted)] shrink-0">{item.dueDate}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-[var(--ink)] block">
                        {formatExactINR(item.expectedAmount)}
                      </span>
                      {(item.principalComponent > 0 || item.interestComponent > 0) && (
                        <span className="text-[10px] text-[var(--ink-muted)] block">
                          P: {formatExactINR(item.principalComponent)} + I: {formatExactINR(item.interestComponent)}
                        </span>
                      )}
                      {item.paidAmount > 0 && item.remainingAmount > 0 && (
                        <span className="text-[10px] text-[var(--ink-muted)] block">
                          {hi ? 'बाकी:' : 'Left:'} {formatExactINR(item.remainingAmount)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Date-Slice Breakdown Toggle */}
      {metrics.slices.length > 0 && metrics.khataType !== 'no_interest' && (
        <div>
          <button
            type="button"
            onClick={onToggleSlices}
            className="w-full min-h-[34px] flex items-center justify-between text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] py-1 transition"
          >
            <span>
              {hi
                ? `तारीख अनुसार गणना (${metrics.slices.length})`
                : `Date-Slice Breakdown (${metrics.slices.length})`}
            </span>
            {expandedSlices ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {expandedSlices && (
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
                        ({sl.timeFractionLabel || `${sl.days}${hi ? ' दिन' : 'd'}`})
                      </span>
                      <div className="text-[10px]">
                        {sl.isPaused
                          ? hi
                            ? 'ब्याज रुका (₹0/दिन)'
                            : 'Paused (₹0/day)'
                          : sl.formulaText ||
                            `${hi ? 'आधार' : 'Base'} ${formatExactINR(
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

      {/* Proof Equation Line */}
      <p className="border-t border-[var(--glass-border)]/70 pt-2 text-[10px] text-[var(--ink-muted)] font-tabular break-words leading-relaxed">
        {metrics.proofEquation}
      </p>

      {/* Active Loan Controls OR Settled Loan No-Dues / Re-open Strip */}
      {!metrics.isSettled ? (
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenPayment(loan.id);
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
                {isGiven ? (hi ? 'भुगतान लें' : 'Receive') : hi ? 'भुगतान करें' : 'Pay'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onOpenTopUp(loan.id);
              }}
              className="min-h-[40px] rounded-xl ios-liquid-glass-regular text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1 active:scale-[0.965] transition"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span className="truncate">{hi ? 'मूलधन बढ़ाएं' : 'Top Up'}</span>
            </button>

            {metrics.khataType !== 'no_interest' && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onOpenReviseRate(loan);
                }}
                className="min-h-[38px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1 active:scale-95 transition"
              >
                <Edit3 className="w-3 h-3 shrink-0" />
                <span>{hi ? 'दर बदलें' : 'Revise Rate'}</span>
              </button>
            )}

            <div
              className={`grid gap-1.5 ${
                metrics.khataType === 'no_interest' ? 'col-span-2 grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {metrics.khataType !== 'no_interest' && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onOpenPause(loan.id);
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
              )}

              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onOpenSettle(loan);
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
            onClick={onToggleTools}
            className="w-full min-h-[32px] flex items-center justify-between text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] pt-1 border-t border-[var(--glass-border)] transition"
          >
            <span>{hi ? 'दस्तावेज़ व रसीद' : 'Documents & Receipt'}</span>
            {expandedTools ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {expandedTools && (
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              {metrics.netInterestDue > 0 && metrics.khataType !== 'no_interest' && (
                <button
                  type="button"
                  onClick={() => onBahiBadli(loan.id)}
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
                onClick={() => onPrintThermal(loan)}
                className="min-h-[36px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Printer className="w-3 h-3 shrink-0" />
                <span className="truncate">{hi ? '58mm पर्ची' : '58mm Receipt'}</span>
              </button>
              <button
                type="button"
                onClick={() => onExportPromissory(loan)}
                className="min-h-[36px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <FileSignature className="w-3 h-3 shrink-0" />
                <span className="truncate">{hi ? 'इकरारनामा' : 'Promissory Note'}</span>
              </button>
              <button
                type="button"
                onClick={() => onExportNotice(loan)}
                className="min-h-[36px] rounded-xl bg-[var(--credit-tint)] text-[var(--credit-red)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Scale className="w-3 h-3 shrink-0" />
                <span className="truncate">{hi ? 'बकाया नोटिस' : 'Demand Notice'}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2 pt-1.5 border-t border-[var(--glass-border)]">
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1 font-bold text-[var(--debit-green)]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {hi
                  ? `चुकता तारीख: ${loan.settledAt || '-'}`
                  : `Closed cleanly on ${loan.settledAt || '-'}`}
              </span>
            </span>
            <span className="text-[var(--ink-muted)] font-semibold">
              {hi ? `कुल जमा ${formatExactINR(metrics.totalPaid)}` : `Paid ${formatExactINR(metrics.totalPaid)}`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onExportNoDuesPdf(loan)}
              className="min-h-[36px] rounded-xl bg-[var(--debit-tint)] text-[var(--debit-green)] font-bold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <FileText className="w-3 h-3 shrink-0" />
              <span className="truncate">{hi ? 'नो-ड्यूज़ PDF' : 'No-Dues PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => onShareNoDuesText(loan)}
              className="min-h-[36px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <Share2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{hi ? 'नो-ड्यूज़ भेजें' : 'Share No-Dues'}</span>
            </button>
            <button
              type="button"
              onClick={() => onPrintThermal(loan)}
              className="min-h-[36px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <Printer className="w-3 h-3 shrink-0" />
              <span className="truncate">{hi ? '58mm रसीद' : '58mm Slip'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenReopen(loan)}
              className="min-h-[36px] rounded-xl bg-[var(--alert-tint)] text-[var(--alert-amber)] font-bold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span className="truncate">{hi ? 'फिर खोलें' : 'Re-open Loan'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
