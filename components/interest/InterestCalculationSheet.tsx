'use client';

import React, { useMemo } from 'react';
import { AlertTriangle, Calendar, Share2 } from 'lucide-react';
import {
  addDaysToIso,
  addMonthsToIso,
  buildPartyCalculationBreakdown,
  buildCompoundCapitalizationMilestones,
  calculateLoanMetrics,
  getCompoundFrequencyLabel,
  getTodayIso,
  type InterestLoan,
} from '@/lib/interest-store';
import { formatExactINR } from '@/lib/i18n';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';

export interface InterestCalculationSheetProps {
  open: boolean;
  onClose: () => void;
  hi: boolean;
  personName: string;
  loans: InterestLoan[];
  calcDateIso: string;
  onChangeCalcDate: (iso: string) => void;
  onShareProofText?: () => void;
}

function formatReadableDate(iso: string, hi: boolean): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString(hi ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatSignedTerms(terms: number[]): string {
  if (terms.length === 0) return '₹0';
  return terms
    .map((val, idx) => {
      const absStr = formatExactINR(Math.abs(val)).replace('₹', '');
      if (val < -0.001) return `${idx === 0 ? '- ' : ' - '}₹${absStr}`;
      if (val > 0.001) return `${idx === 0 ? '+ ' : ' + '}₹${absStr}`;
      return `${idx === 0 ? '+ ' : ' + '}₹0`;
    })
    .join('');
}

function formatSignedINR(val: number): string {
  if (Math.abs(val) < 0.005) return '₹0';
  const absFormatted = formatExactINR(Math.abs(val));
  return val < 0 ? `- ${absFormatted}` : absFormatted;
}

export const InterestCalculationSheet: React.FC<InterestCalculationSheetProps> = ({
  open,
  onClose,
  hi,
  personName,
  loans,
  calcDateIso,
  onChangeCalcDate,
  onShareProofText,
}) => {
  const todayIso = getTodayIso();

  const breakdown = useMemo(
    () => buildPartyCalculationBreakdown(loans, calcDateIso, hi),
    [loans, calcDateIso, hi]
  );

  const convLabel = breakdown.dayCountRuleLabel;

  const typeLabel =
    breakdown.primaryInterestType === 'compound'
      ? hi
        ? 'चक्रवृद्धि'
        : 'Compound'
      : hi
        ? 'साधारण'
        : 'Simple';

  const subtitle = [
    personName,
    breakdown.hasMixedRates
      ? breakdown.rateSummaryLabel
      : breakdown.primaryRatePct > 0
        ? breakdown.rateSummaryLabel
        : hi
          ? 'बिना ब्याज'
          : 'No Interest',
    breakdown.hasMixedRates ? '' : convLabel,
    breakdown.hasMixedRates ? '' : typeLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  const netIsPositive = breakdown.netTotalPending > 0.005;
  const netIsNegative = breakdown.netTotalPending < -0.005;
  const netStatusText = netIsPositive
    ? hi
      ? 'आपको मिलेंगे'
      : 'You will get'
    : netIsNegative
      ? hi
        ? 'आपको देने हैं'
        : 'You will give'
      : hi
        ? 'हिसाब बराबर'
        : 'Settled';

  const footerNode = onShareProofText ? (
    <button
      type="button"
      onClick={onShareProofText}
      className="w-full min-h-[44px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition shadow-sm"
    >
      <Share2 className="w-4 h-4" />
      <span>{hi ? 'पूरा हिसाब WhatsApp पर भेजें' : 'Share Calculation Proof'}</span>
    </button>
  ) : undefined;

  return (
    <DetentSheetOverlay
      open={open}
      onClose={onClose}
      title={hi ? 'ब्याज गणना विवरण' : 'Calculation Breakdown'}
      subtitle={subtitle}
      initialDetent="full"
      maxWidthClass="max-w-[520px]"
      footer={footerNode}
    >
      <div className="space-y-4 pb-2">
        {breakdown.shadowMismatchCount > 0 && (
          <div
            role="alert"
            className="rounded-2xl bg-[var(--credit-tint)] border border-[var(--credit-red)] px-3.5 py-2.5 text-xs text-[var(--credit-red)] font-bold flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="block">Calculation mismatch, do not trust this number</span>
              {breakdown.shadowMismatchDetails.map((det, idx) => (
                <span key={idx} className="block font-normal text-[10px] mt-0.5 break-words opacity-90">
                  {det}
                </span>
              ))}
            </div>
          </div>
        )}

        {breakdown.totalOverpayment > 0 && (
          <div className="rounded-2xl bg-[var(--alert-tint)] border border-[var(--alert-amber)]/40 px-3.5 py-2 text-[11px] text-[var(--alert-amber)] font-semibold">
            {hi
              ? `अतिरिक्त भुगतान (Overpayment): ${formatExactINR(breakdown.totalOverpayment)}`
              : `Overpayment warning: ${formatExactINR(breakdown.totalOverpayment)} exceeds due balance.`}
          </div>
        )}

        {/* Interactive Calculation Date Selector */}
        <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-1 h-7 rounded-full bg-[var(--brand)] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {hi ? 'गणना की तारीख' : 'Calculation date'}
                </p>
                <p className="text-sm font-bold text-[var(--ink)] font-tabular truncate">
                  {calcDateIso === todayIso
                    ? hi
                      ? `आज (${formatReadableDate(calcDateIso, true)})`
                      : `Today (${formatReadableDate(calcDateIso, false)})`
                    : formatReadableDate(calcDateIso, hi)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {calcDateIso !== todayIso && (
                <button
                  type="button"
                  onClick={() => onChangeCalcDate(todayIso)}
                  className="min-h-[44px] px-3 rounded-xl bg-[var(--brand-tint)] text-[var(--brand)] text-xs font-bold active:scale-95 transition"
                >
                  {hi ? 'आज' : 'Today'}
                </button>
              )}
              <label className="relative flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] text-[var(--brand)] cursor-pointer hover:opacity-80 transition">
                <Calendar className="w-4 h-4 pointer-events-none" />
                <input
                  type="date"
                  aria-label={hi ? 'गणना की तारीख चुनें' : 'Select calculation date'}
                  value={calcDateIso}
                  onChange={(e) => {
                    if (e.target.value) onChangeCalcDate(e.target.value);
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-[var(--glass-border)]/70">
            {[
              { label: '-1d', target: addDaysToIso(calcDateIso || todayIso, -1) },
              { label: '+1d', target: addDaysToIso(calcDateIso || todayIso, 1) },
              { label: '+1m', target: addMonthsToIso(calcDateIso || todayIso, 1) },
              { label: '+6m', target: addMonthsToIso(calcDateIso || todayIso, 6) },
            ].map((step) => (
              <button
                key={step.label}
                type="button"
                onClick={() => onChangeCalcDate(step.target)}
                className="min-h-[44px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] text-[var(--ink)] text-xs font-bold active:scale-95 transition"
              >
                {step.label}
              </button>
            ))}
          </div>
        </div>

        {/* Formula Banner */}
        <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 py-2.5 text-center">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
            {breakdown.formulaHeadline}
          </p>
        </div>

        {/* Compound Interest Capitalization Schedule (Strict Outcome & Date Breakdown) */}
        {breakdown.compoundCycles.length > 0 && (
          <div className="rounded-3xl bg-[var(--surface-subtle)] border border-amber-500/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-amber-500/20">
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  {hi ? 'चक्रवृद्धि ब्याज चक्र व तारीख (Compound Schedule)' : 'Compound Settlement Schedule'}
                </h4>
                <p className="text-[10px] text-[var(--ink-muted)] mt-0.5">
                  {hi
                    ? 'समय पर ब्याज देने पर ₹0 जुड़ता है; बाकी बचा ब्याज तय तारीख पर मूलधन में जुड़ जाता है।'
                    : 'Paying full interest by due date compounds ₹0; unpaid cycle interest capitalizes on rollover date.'}
                </p>
              </div>
            </div>

            <div className="divide-y divide-[var(--glass-border)]">
              {loans
                .filter((l) => !l.reversedAt)
                .map((loan, loanIdx) => {
                  const milestones = buildCompoundCapitalizationMilestones(loan, calcDateIso);
                  if (milestones.length === 0) return null;
                  const metrics = calculateLoanMetrics(loan, calcDateIso);
                  const freqLabel = getCompoundFrequencyLabel(
                    metrics.activeCompoundFrequency || loan.compoundFrequency || 'half-yearly',
                    hi
                  );

                  return (
                    <div key={`${loan.id}_sched`} className="py-2.5 first:pt-1 last:pb-0 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        <span>
                          {hi ? `खाता #${loanIdx + 1}` : `Loan #${loanIdx + 1}`} · {freqLabel}
                        </span>
                        {metrics.nextCompoundDate && (
                          <span className="text-[10px] font-semibold text-[var(--ink-muted)]">
                            {hi ? 'अगली चक्रवृद्धि:' : 'Next rollover:'} {formatReadableDate(metrics.nextCompoundDate, hi)}
                          </span>
                        )}
                      </div>

                      <div className="divide-y divide-[var(--glass-border)]/70">
                        {milestones.map((m) => {
                          const outcomeText = !m.isCompleted
                            ? hi
                              ? 'चल रहा है'
                              : 'Accruing'
                            : m.settlementOutcome === 'paid_on_time'
                              ? hi
                                ? 'समय पर ब्याज जमा (₹0 जुड़ा)'
                                : 'Paid on time (₹0 compounded)'
                              : m.settlementOutcome === 'principal_reduced'
                                ? hi
                                  ? 'ब्याज + मूलधन जमा (₹0 जुड़ा)'
                                  : 'Interest + Principal paid'
                                : m.settlementOutcome === 'compounded_partial'
                                  ? hi
                                    ? 'आंशिक भुगतान · शेष जुड़ा'
                                    : 'Partial paid · Remainder compounded'
                                  : hi
                                    ? 'बिना भुगतान · पूरा ब्याज जुड़ा'
                                    : 'Unpaid · Full interest compounded';

                          const outcomeTone = !m.isCompleted
                            ? 'text-[var(--brand)]'
                            : m.settlementOutcome === 'paid_on_time' || m.settlementOutcome === 'principal_reduced'
                              ? 'text-[var(--debit-green)]'
                              : 'text-amber-700 dark:text-amber-300';

                          return (
                            <div key={`${loan.id}_c${m.cycleIndex}`} className="py-2 first:pt-0.5 last:pb-0 space-y-1 text-xs font-tabular">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[var(--ink)]">
                                  {hi ? `चक्र #${m.cycleIndex}` : `Cycle #${m.cycleIndex}`} · {formatReadableDate(m.startDate, hi)} → {formatReadableDate(m.endDate, hi)}
                                </span>
                                <span className={`font-bold shrink-0 text-[10px] ${outcomeTone}`}>
                                  {outcomeText}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[11px] pt-0.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[var(--ink-muted)]">{hi ? 'शुरुआती आधार' : 'Base'}</span>
                                  <span className="font-semibold text-[var(--ink)]">{formatExactINR(m.principalBefore)}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-[var(--ink-muted)]">{hi ? 'अर्जित ब्याज' : 'Earned'}</span>
                                  <span className="font-semibold text-[var(--ink)]">{formatExactINR(m.interestEarned)}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-[var(--ink-muted)]">{hi ? 'चक्र में जमा' : 'Paid in cycle'}</span>
                                  <span className="font-semibold text-[var(--debit-green)]">
                                    {formatExactINR(m.interestPaidOrWaivedInCycle + m.principalPaidInCycle)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-[var(--ink-muted)]">{hi ? 'मूलधन में जुड़ा' : 'Compounded'}</span>
                                  <span className={`font-bold ${m.interestCapitalized > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--debit-green)]'}`}>
                                    +{formatExactINR(m.interestCapitalized)}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink)] pt-0.5">
                                <span>{m.isCompleted ? (hi ? `${formatReadableDate(m.endDate, hi)} को नया आधार` : `New base on ${formatReadableDate(m.endDate, hi)}`) : (hi ? 'अनुमानित आधार' : 'Current base + due')}</span>
                                <span className="text-[var(--brand)]">{formatExactINR(m.principalAfter)}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Numbered Step-by-Step Chronological Cards */}
        {breakdown.steps.length === 0 ? (
          <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-6 text-center text-xs text-[var(--ink-muted)]">
            {hi
              ? 'इस तारीख तक कोई सक्रिय प्रविष्टि नहीं है।'
              : 'No active transactions recorded up to this date.'}
          </div>
        ) : (
          <div className="space-y-3">
            {breakdown.steps.map((step) => {
              const isGave = step.entrySide === 'gave';
              const isGot = step.entrySide === 'got';
              const shellClasses = isGave
                ? 'bg-[var(--credit-tint)] border-[var(--credit-red)]/25'
                : isGot
                  ? 'bg-[var(--debit-tint)] border-[var(--debit-green)]/25'
                  : 'bg-[var(--surface-subtle)] border-[var(--glass-border)]';
              const titleColor = isGave
                ? 'text-[var(--credit-red)]'
                : isGot
                  ? 'text-[var(--debit-green)]'
                  : 'text-[var(--ink)]';
              const pDeltaSign = step.principalDelta >= 0 ? '+' : '-';
              const iDeltaSign = step.interestDelta >= 0 ? '+' : '-';

              return (
                <div
                  key={`${step.groupId}_${step.index}`}
                  className={`rounded-3xl border p-3.5 space-y-2.5 ${shellClasses}`}
                >
                  {/* Step Header */}
                  <div className="flex items-start justify-between gap-2 px-0.5">
                    <div>
                      <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                        {formatReadableDate(step.date, hi)}
                      </p>
                      <h4 className={`text-sm font-bold ${titleColor}`}>
                        {step.index}. {step.title}
                      </h4>
                    </div>
                    <p className={`text-base font-bold font-tabular ${titleColor}`}>
                      {formatExactINR(step.amount)}
                    </p>
                  </div>

                  {/* Hairline Mathematical Breakdown (No nested card box) */}
                  <div className="border-t border-[var(--glass-border)] pt-2.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-tabular">
                      <span className="text-[var(--ink-muted)]">
                        {hi ? 'मूलधन राशि' : 'Principal Amount'}
                      </span>
                      <span className="font-bold text-[var(--ink)]">
                        {formatExactINR(step.principalAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-tabular">
                      <span className="text-[var(--ink-muted)]">
                        {hi ? 'ब्याज राशि (समायोजित)' : 'Interest Amount'}
                      </span>
                      <span className="font-bold text-[var(--ink)]">
                        {formatExactINR(step.interestAmount)}
                      </span>
                    </div>

                    <div className="border-t border-[var(--glass-border)]/70 pt-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--ink)]">
                          {hi ? 'समय की गणना' : 'Time Calculation'}
                        </span>
                        <span className="text-[var(--brand)] font-semibold">
                          {formatReadableDate(step.fromDate, hi)} →{' '}
                          {formatReadableDate(step.toDate, hi)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-tabular">
                        <span className="text-[var(--ink-muted)]">
                          {hi ? 'कुल अवधि' : 'Total duration'}
                        </span>
                        <span className="font-semibold text-[var(--ink)]">
                          {step.durationLabel}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-[var(--ink)] font-tabular">
                        {hi ? 'समय' : 'Time'} = {step.timeFormulaLabel}
                      </p>
                    </div>

                    <div className="border-t border-[var(--glass-border)]/70 pt-2 space-y-1 font-tabular">
                      <p className="text-[11px] text-[var(--ink)] font-medium break-words">
                        {hi ? 'मूलधन पर ब्याज' : 'Interest on Principal'} ={' '}
                        <span className="font-bold">{step.formulaLine}</span>
                      </p>
                      <div className="flex items-center justify-between text-[11px] pt-0.5">
                        <span className={titleColor + ' font-semibold'}>
                          {hi ? 'कुल ब्याज प्रभाव' : 'Total Interest Impact'}
                        </span>
                        <span className={titleColor + ' font-bold'}>
                          {formatExactINR(step.totalInterestImpact)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={titleColor + ' font-semibold'}>
                          {hi ? 'प्रभावी कुल राशि' : 'Effective Amount'}
                        </span>
                        <span className={titleColor + ' font-bold'}>
                          {formatExactINR(step.effectiveAmount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Ledger Effect Attribution Footer */}
                  <div className={`border-t border-[var(--glass-border)]/70 pt-2 space-y-0.5 text-[11px] font-semibold font-tabular ${titleColor}`}>
                    <p>
                      {pDeltaSign} {formatExactINR(Math.abs(step.principalDelta))}{' '}
                      {hi ? 'मूलधन शेष में' : 'to Principal Balance'}
                    </p>
                    <p>
                      {iDeltaSign} {formatExactINR(Math.abs(step.interestDelta))}{' '}
                      {hi ? 'ब्याज शेष में' : 'to Interest Balance'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Grand Equation Box (Brand Liquid Glass Highlight) */}
        <div className="rounded-3xl bg-[var(--brand)] text-[var(--brand-fg)] p-4 space-y-3 shadow-md">
          <div className="space-y-1">
            <p className="text-[11px] opacity-85 leading-relaxed font-tabular">
              {hi ? 'मूलधन शेष गणना' : 'Principal Balance Calculation'} (
              {formatReadableDate(calcDateIso, hi)}) ={' '}
              {formatSignedTerms(breakdown.principalTerms)}
            </p>
            <p className="text-[11px] font-semibold opacity-90">
              {hi ? 'शुद्ध मूलधन शेष' : 'Net Principal Pending'}
            </p>
            <p className="text-xl font-bold font-tabular tracking-tight">
              {formatSignedINR(breakdown.netPrincipalPending)}
            </p>
          </div>

          <div className="border-t border-current/20 pt-3 space-y-1">
            <p className="text-[11px] opacity-85 leading-relaxed font-tabular">
              {hi ? 'ब्याज शेष गणना' : 'Interest Balance Calculation'} (
              {formatReadableDate(calcDateIso, hi)}) ={' '}
              {formatSignedTerms(breakdown.interestTerms)}
            </p>
            <p className="text-[11px] font-semibold opacity-90">
              {hi ? 'शुद्ध ब्याज शेष' : 'Interest Pending'}
            </p>
            <p className="text-xl font-bold font-tabular tracking-tight">
              {formatSignedINR(breakdown.netInterestPending)}
            </p>
          </div>

          {Math.abs(breakdown.roundingAdjustment) >= 0.005 && (
            <div className="border-t border-current/20 pt-2.5 flex items-center justify-between text-[11px] font-tabular">
              <span className="opacity-90">
                {hi ? '₹1 राउंडिंग अंतर (Rounding Diff)' : 'Rounding Difference (Nearest ₹1)'}
              </span>
              <span className="font-bold">
                {breakdown.roundingAdjustment >= 0 ? '+' : '-'}
                {formatExactINR(Math.abs(breakdown.roundingAdjustment))}
              </span>
            </div>
          )}

          <div className="border-t border-current/20 pt-3 space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">
                {hi ? 'कुल शुद्ध शेष' : 'Net Total Pending'}
              </span>
              <span className="text-xs font-semibold opacity-90">{netStatusText}</span>
            </div>
            <p className="text-[11px] opacity-85 font-tabular">
              = {formatSignedINR(breakdown.netPrincipalPending)}{' '}
              {breakdown.netInterestPending < 0 ? '-' : '+'}{' '}
              {formatExactINR(Math.abs(breakdown.netInterestPending))}
              {Math.abs(breakdown.roundingAdjustment) >= 0.005
                ? ` ${breakdown.roundingAdjustment < 0 ? '-' : '+'} ${formatExactINR(
                    Math.abs(breakdown.roundingAdjustment)
                  )} (₹1 round)`
                : ''}
            </p>
            <p className="text-2xl font-extrabold font-tabular tracking-tight pt-0.5">
              {formatExactINR(Math.abs(breakdown.netTotalPending))}
            </p>
            <p className="text-[10px] opacity-85 font-tabular pt-1 border-t border-current/15 break-words">
              {breakdown.proofEquation}
            </p>
          </div>
        </div>

        {/* Khata Summary Totals */}
        <div className="rounded-3xl bg-[var(--surface)] border border-[var(--glass-border)] p-4 space-y-2.5">
          <h4 className="text-sm font-bold text-[var(--ink)]">
            {hi ? 'खाता सारांश' : 'Khata Summary'}
          </h4>
          <div className="grid grid-cols-1 gap-2 font-tabular">
            <div className="rounded-2xl bg-[var(--credit-tint)] border border-[var(--credit-red)]/20 px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--credit-red)]">
                {hi ? 'कुल आपने दिया' : 'Total You Gave'}
              </span>
              <span className="text-base font-bold text-[var(--credit-red)]">
                {formatExactINR(breakdown.totalYouGave)}
              </span>
            </div>
            <div className="rounded-2xl bg-[var(--debit-tint)] border border-[var(--debit-green)]/20 px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--debit-green)]">
                {hi ? 'कुल आपको मिला' : 'Total You Got'}
              </span>
              <span className="text-base font-bold text-[var(--debit-green)]">
                {formatExactINR(breakdown.totalYouGot)}
              </span>
            </div>
            <div className="rounded-2xl bg-[var(--brand-tint)] border border-[var(--brand)]/20 px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--brand)]">
                {netIsNegative
                  ? hi
                    ? 'कुल ब्याज खर्च / देय'
                    : 'Total Interest Cost'
                  : hi
                    ? 'कुल अर्जित ब्याज'
                    : 'Total Interest Earned'}
              </span>
              <span className="text-base font-bold text-[var(--brand)]">
                {formatExactINR(breakdown.netInterestCostOrEarned)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </DetentSheetOverlay>
  );
};
