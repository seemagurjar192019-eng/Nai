'use client';

import React, { useMemo } from 'react';
import { Calendar, Share2 } from 'lucide-react';
import {
  buildPartyCalculationBreakdown,
  buildCompoundCapitalizationMilestones,
  formatCleanRateLabel,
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

  const convLabel =
    breakdown.primaryDayCountConvention === 'mahajani_30'
      ? hi
        ? 'महाजनी 30-दिन'
        : 'Mahajani 30-day'
      : hi
        ? 'कैलेंडर दिन'
        : 'Calendar days';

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
    breakdown.primaryRatePct > 0
      ? formatCleanRateLabel(breakdown.primaryRatePct, breakdown.primaryRatePeriod, hi)
      : hi
        ? 'बिना ब्याज'
        : 'No Interest',
    convLabel,
    typeLabel,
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
        {/* Interactive Calculation Date Selector */}
        <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 py-2.5 flex items-center justify-between gap-3">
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
          <div className="flex items-center gap-2 shrink-0">
            {calcDateIso !== todayIso && (
              <button
                type="button"
                onClick={() => onChangeCalcDate(todayIso)}
                className="px-2.5 py-1.5 rounded-xl bg-[var(--brand-tint)] text-[var(--brand)] text-[11px] font-bold active:scale-95 transition"
              >
                {hi ? 'आज' : 'Today'}
              </button>
            )}
            <label className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] text-[var(--brand)] cursor-pointer hover:opacity-80 transition">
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

        {/* Formula Banner */}
        <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 py-2.5 text-center">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
            {breakdown.formulaHeadline}
          </p>
        </div>

        {/* Compound Interest Capitalization Transparency Notice */}
        {breakdown.primaryInterestType === 'compound' && (
          <div className="rounded-2xl bg-amber-500/15 border border-amber-500/35 px-3.5 py-3 space-y-1.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span>{hi ? 'चक्रवृद्धि ब्याज (Compound Interest) विवरण' : 'Compound Interest & Capitalization Transparency'}</span>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
              {hi
                ? 'इस खाते में चक्रवृद्धि नियम सक्रिय है — नियत अवधि पूर्ण होने पर अर्जित ब्याज स्वतः मूलधन में जुड़ जाता है (Capitalize होता है) और आगे का ब्याज बढ़े हुए कुल मूलधन पर गणना किया जाता है।'
                : 'Compound interest is active: Accrued interest automatically capitalizes into the principal at scheduled compounding intervals, compounding future calculations.'}
            </p>
          </div>
        )}

        {/* Compound Interest Capitalization Milestones Timeline */}
        {breakdown.primaryInterestType === 'compound' && loans.some(l => l.interestType === 'compound' && !l.reversedAt) && (
          <div className="rounded-3xl bg-[var(--surface-subtle)] border border-amber-500/30 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300">
                {hi ? '🔄 चक्रवृद्धि ब्याज चक्र (Compound Capitalization Schedule)' : '🔄 Compound Capitalization Schedule'}
              </h4>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                {hi ? 'ऑटो-कैपिटलाइजेशन' : 'Auto-Capitalized'}
              </span>
            </div>
            <div className="space-y-2">
              {loans.filter(l => l.interestType === 'compound' && !l.reversedAt).map(loan => {
                const milestones = buildCompoundCapitalizationMilestones(loan, calcDateIso);
                if (milestones.length === 0) return null;
                return (
                  <div key={loan.id} className="space-y-2">
                    {milestones.map(m => (
                      <div key={m.cycleIndex} className="rounded-2xl bg-[var(--surface)] border border-[var(--glass-border)] p-3 space-y-1.5 text-xs font-tabular">
                        <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                          <span>{hi ? `चक्र #${m.cycleIndex}` : `Cycle #${m.cycleIndex}`} · {formatReadableDate(m.startDate, hi)} → {formatReadableDate(m.endDate, hi)}</span>
                          <span className="font-bold text-[var(--brand)]">{m.frequency}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--ink-muted)]">{hi ? 'शुरुआती मूलधन' : 'Principal Before'}</span>
                          <span className="font-semibold text-[var(--ink)]">{formatExactINR(m.principalBefore)}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 font-semibold">
                          <span>+ {hi ? 'ब्याज अर्जित & जुड़ा' : 'Interest Earned & Added'}</span>
                          <span>{formatExactINR(m.interestEarned)}</span>
                        </div>
                        <div className="border-t border-[var(--glass-border)] pt-1.5 flex items-center justify-between text-xs font-bold text-[var(--ink)]">
                          <span>= {hi ? 'नया चक्रवृद्धि मूलधन' : 'New Compounded Principal'}</span>
                          <span className="text-[var(--brand)]">{formatExactINR(m.principalAfter)}</span>
                        </div>
                      </div>
                    ))}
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

                  {/* Mathematical Inner Sheet */}
                  <div className="rounded-2xl bg-[var(--surface)]/95 border border-[var(--glass-border)] p-3 space-y-2 text-xs">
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

                    {step.interestAmount > 0 && (
                      <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                        {hi
                          ? 'नोट: जमा किए गए ब्याज पर अलग से अतिरिक्त ब्याज नहीं लगता।'
                          : 'Note: Additional interest is not applied on settled interest.'}
                      </p>
                    )}

                    <div className="border-t border-[var(--glass-border)] pt-2 space-y-1">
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

                    <div className="border-t border-[var(--glass-border)] pt-2 space-y-1 font-tabular">
                      <p className="text-[11px] text-[var(--ink)] font-medium">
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
                  <div className={`px-1 space-y-0.5 text-[11px] font-semibold font-tabular ${titleColor}`}>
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
            </p>
            <p className="text-2xl font-extrabold font-tabular tracking-tight pt-0.5">
              {formatExactINR(Math.abs(breakdown.netTotalPending))}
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
