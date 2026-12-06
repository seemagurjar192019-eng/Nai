'use client';

import { formatExactINR } from './i18n';

export type InterestRatePeriod = 'month' | 'year';
export type InterestType = 'simple' | 'compound';
export type CompoundFrequency = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly';
export type LoanDirection = 'given' | 'taken'; // 'given' = You Lent (Receivable), 'taken' = You Borrowed (Payable)
export type PaymentAllocation = 'interest-first' | 'principal-only' | 'interest-only';

export interface InterestLoanPayment {
  id: string;
  loanId: string;
  paymentDate: string; // 'YYYY-MM-DD'
  amount: number;
  allocation: PaymentAllocation;
  interestDeducted: number;
  principalDeducted: number;
  note?: string;
  createdAt: string;
}

export interface InterestLoanPrincipalAddition {
  id: string;
  loanId: string;
  date: string; // 'YYYY-MM-DD'
  amount: number;
  note?: string;
  isBahiBadli?: boolean;
  interestCapitalized?: number;
  createdAt: string;
}

export interface InterestRateRevision {
  id: string;
  effectiveDate: string; // 'YYYY-MM-DD' — applies from this date onward
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  interestType: InterestType;
  compoundFrequency?: CompoundFrequency;
  note?: string;
  createdAt: string;
}

export interface InterestPausePeriod {
  id: string;
  pausedFrom: string; // 'YYYY-MM-DD'
  resumedOn?: string; // 'YYYY-MM-DD'
  note?: string;
}

export type InterestWaiverCategory = 'kati' | 'dharmada' | 'bad_debt' | 'discount';
export type DayCountConvention = 'calendar' | 'mahajani_30';
export type GirviCollateral = InterestGirviCollateral;

export interface InterestWaiver {
  id: string;
  date: string; // 'YYYY-MM-DD'
  waivedInterest: number;
  waivedPrincipal: number;
  totalWaived: number;
  waiverCategory?: InterestWaiverCategory;
  note?: string;
  createdAt: string;
}

export interface InterestGirviCollateral {
  itemType: string;
  description: string;
  weightGrams?: number;
  estimatedValue?: number;
  photoRef?: string;
  photoUri?: string;
  verifiedAt?: string;
}

export interface InterestLoan {
  id: string;
  businessId: string;
  personName: string;
  personPhone?: string;
  direction: LoanDirection;
  principal: number; // initial principal on startDate
  currentPrincipal: number; // latest principal balance
  ratePct: number; // initial rate e.g. 2 for 2%
  ratePeriod: InterestRatePeriod; // 'month' | 'year'
  interestType: InterestType; // 'simple' | 'compound'
  compoundFrequency?: CompoundFrequency; // 'monthly' | 'quarterly' | 'half-yearly' | 'yearly'
  dayCountConvention?: 'calendar' | 'mahajani_30';
  includeStartDay?: boolean;
  minimumInterestDays?: number;
  reminderDayOfMonth?: number;
  girviCollateral?: InterestGirviCollateral;
  startDate: string; // 'YYYY-MM-DD'
  dueDate?: string; // 'YYYY-MM-DD'
  isPaused: boolean;
  pausedAt?: string; // 'YYYY-MM-DD'
  accruedInterestPaused?: number;
  pausePeriods?: InterestPausePeriod[];
  rateRevisions?: InterestRateRevision[];
  waivers?: InterestWaiver[];
  settledAt?: string; // 'YYYY-MM-DD' when settled/closed cleanly
  isBahiBadli?: boolean;
  note?: string;
  attachmentUrl?: string;
  payments: InterestLoanPayment[];
  principalAdditions: InterestLoanPrincipalAddition[];
  createdAt: string;
  updatedAt: string;
}

export interface DateSliceBreakdown {
  fromDate: string;
  toDate: string;
  days: number;
  principal: number;
  compoundedBase?: number;
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  interestType: InterestType;
  compoundFrequency?: CompoundFrequency;
  isPaused: boolean;
  isCompoundRollover?: boolean;
  interestAccrued: number;
}

export interface LoanMetrics {
  daysElapsed: number;
  activeDays: number;
  dailyRate: number; // ₹ per day right now
  accruedInterest: number;
  totalPaid: number;
  totalInterestPaid: number;
  totalPrincipalPaid: number;
  totalWaived: number;
  netInterestDue: number;
  currentPrincipal: number;
  totalDue: number; // currentPrincipal + netInterestDue
  isOverdue: boolean;
  isPausedNow: boolean;
  isSettled: boolean;
  activeRatePct: number;
  activeRatePeriod: InterestRatePeriod;
  activeInterestType: InterestType;
  activeCompoundFrequency: CompoundFrequency;
  slices: DateSliceBreakdown[];
}

export interface InterestPortfolioSummary {
  totalPrincipal: number;
  totalLiveInterest: number;
  totalDailyRate: number;
  totalDue: number;
  givenPrincipal: number;
  givenInterest: number;
  givenDailyRate: number;
  givenDue: number;
  givenCount: number;
  takenPrincipal: number;
  takenInterest: number;
  takenDailyRate: number;
  takenDue: number;
  takenCount: number;
  netDue: number; // givenDue - takenDue (positive = net receivable, negative = net payable)
  netDailyRate: number; // givenDailyRate - takenDailyRate
  activeCount: number;
  overdueCount: number;
  settledCount: number;
}

export interface InterestHeroSummary {
  headlineAmount: number;
  headlineTone: 'positive' | 'negative' | 'neutral';
  statusLabel: string;
  subtitle: string;
  principalLabel: string;
  principalAmount: number;
  interestLabel: string;
  interestAmount: number;
  dailyRateAmount: number;
  dailyRateDirection: 'earn' | 'owe' | 'net';
  givenDailyRate: number;
  takenDailyRate: number;
  givenPrincipal: number;
  givenInterest: number;
  takenPrincipal: number;
  takenInterest: number;
  givenCount: number;
  takenCount: number;
  count: number;
}

export interface PersonLoanGroup {
  personKey: string;
  personName: string;
  personPhone?: string;
  loans: Array<{ loan: InterestLoan; metrics: LoanMetrics }>;
  totalPrincipal: number;
  totalLiveInterest: number;
  totalDue: number;
  totalDailyRate: number;
  givenPrincipal: number;
  givenInterest: number;
  givenDailyRate: number;
  givenDue: number;
  takenPrincipal: number;
  takenInterest: number;
  takenDailyRate: number;
  takenDue: number;
  activeCount: number;
  overdueCount: number;
  isAllPaused: boolean;
  isAllSettled: boolean;
  highestRateLoanId: string;
}

export type PassbookEventType =
  | 'loan_start'
  | 'topup'
  | 'capitalized'
  | 'payment'
  | 'rate_change'
  | 'pause'
  | 'resume'
  | 'waiver';

export interface PartyPassbookEntry {
  id: string;
  loanId: string;
  loanNumber: number;
  direction: LoanDirection;
  date: string;
  type: PassbookEventType;
  amount: number;
  interestPart?: number;
  principalPart?: number;
  ratePct?: number;
  ratePeriod?: InterestRatePeriod;
  interestType?: InterestType;
  note?: string;
  runningNetPrincipal: number;
}

export const INTEREST_LOANS_STORAGE_KEY = 'ucred_interest_loans_v1';
export const INTEREST_LOANS_EVENT = 'ucred:interest_loans_changed';

function parseIsoDayMs(value: string): number | null {
  const clean = String(value || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function msToIsoDay(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  // Use UTC day consistently with Date.UTC
  const mUtc = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dUtc = String(dt.getUTCDate()).padStart(2, '0');
  void m;
  void d;
  return `${y}-${mUtc}-${dUtc}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Mahajani (Desi Saikda 30/360) telescopic day count between two UTC midnight timestamps:
 * Each full calendar month equals 30 days exactly, additive across any sub-slice partition.
 */
export function computeMahajaniDayEquivalent(fromMs: number, toMs: number): number {
  if (toMs <= fromMs) return 0;
  const a = new Date(fromMs);
  const b = new Date(toMs);
  const diff =
    (b.getUTCFullYear() - a.getUTCFullYear()) * 360 +
    (b.getUTCMonth() - a.getUTCMonth()) * 30 +
    (b.getUTCDate() - a.getUTCDate());
  return Math.max(0, diff);
}

/**
 * Subtle real-time live second-by-second accrual since local midnight based on dailyRate.
 */
export function computeLiveSecondFractionAccrual(
  dailyRate: number,
  now: Date = new Date()
): number {
  if (!dailyRate || dailyRate <= 0) return 0;
  const elapsedSeconds =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const fraction = Math.min(1, Math.max(0, elapsedSeconds / 86_400));
  return Math.round(dailyRate * fraction * 10000) / 10000;
}

/**
 * Returns normalized monthly-equivalent rate % so 2%/month > 18%/year (1.5%/month)
 * when picking Highest Interest Rate First.
 */
export function getMonthlyEquivalentRate(
  ratePct: number,
  ratePeriod: InterestRatePeriod
): number {
  return ratePeriod === 'month' ? ratePct : ratePct / 12;
}

/**
 * Formats an interest rate with traditional Indian ₹ Saikda/month context.
 * e.g. 2%/month -> "2%/mo · ₹2 सैकड़ा", 24%/year -> "24%/yr · ₹2 सैकड़ा/माह"
 */
export function formatSaikdaRate(
  ratePct: number,
  ratePeriod: InterestRatePeriod,
  hi = false
): string {
  const monthlyEq = round2(getMonthlyEquivalentRate(ratePct, ratePeriod));
  const cleanPct = Number.isInteger(ratePct) ? String(ratePct) : String(round2(ratePct));
  const cleanSaikda = Number.isInteger(monthlyEq) ? String(monthlyEq) : String(monthlyEq);
  if (hi) {
    return ratePeriod === 'month'
      ? `${cleanPct}%/माह · ₹${cleanSaikda} सैकड़ा`
      : `${cleanPct}%/साल · ₹${cleanSaikda} सैकड़ा/माह`;
  }
  return ratePeriod === 'month'
    ? `${cleanPct}%/mo · ₹${cleanSaikda} saikda`
    : `${cleanPct}%/yr · ₹${cleanSaikda}/100 mo`;
}

/**
 * Clean strictly separated rate display (pure Hindi or pure English, zero mixed Hinglish).
 */
export function formatCleanRateLabel(
  ratePct: number,
  ratePeriod: InterestRatePeriod,
  hi = false
): string {
  const monthlyEq = round2(getMonthlyEquivalentRate(ratePct, ratePeriod));
  const cleanPct = Number.isInteger(ratePct) ? String(ratePct) : String(round2(ratePct));
  const cleanMonthly = Number.isInteger(monthlyEq) ? String(monthlyEq) : String(monthlyEq);
  if (hi) {
    return ratePeriod === 'month'
      ? `${cleanPct}%/माह · ₹${cleanMonthly} सैकड़ा`
      : `${cleanPct}%/साल · ₹${cleanMonthly}/माह`;
  }
  return ratePeriod === 'month'
    ? `${cleanPct}%/mo`
    : `${cleanPct}%/yr (${cleanMonthly}%/mo)`;
}

export function getCompoundFrequencyDays(freq?: CompoundFrequency): number {
  switch (freq) {
    case 'quarterly':
      return 90;
    case 'half-yearly':
      return 180;
    case 'yearly':
      return 365;
    case 'monthly':
    default:
      return 30;
  }
}

export function getCompoundFrequencyLabel(freq: CompoundFrequency, hi = false): string {
  switch (freq) {
    case 'quarterly':
      return hi ? 'तिमाही (3 माह)' : 'Quarterly (3 mo)';
    case 'half-yearly':
      return hi ? 'छमाही (6 माह)' : 'Half-Yearly (6 mo)';
    case 'yearly':
      return hi ? 'सालाना (12 माह)' : 'Yearly (12 mo)';
    case 'monthly':
    default:
      return hi ? 'मासिक (हर माह)' : 'Monthly (1 mo)';
  }
}

function getEffectivePausePeriods(loan: InterestLoan): InterestPausePeriod[] {
  if (loan.pausePeriods && loan.pausePeriods.length > 0) {
    return loan.pausePeriods;
  }
  if (loan.isPaused && loan.pausedAt) {
    return [{ id: 'legacy-pause', pausedFrom: loan.pausedAt }];
  }
  return [];
}

function isMsPaused(ms: number, periods: InterestPausePeriod[], settledMs: number | null): boolean {
  if (settledMs !== null && ms >= settledMs) return true;
  for (const p of periods) {
    const fromMs = parseIsoDayMs(p.pausedFrom);
    if (fromMs === null) continue;
    const toMs = p.resumedOn ? parseIsoDayMs(p.resumedOn) : null;
    if (ms >= fromMs && (toMs === null || ms < toMs)) {
      return true;
    }
  }
  return false;
}

/**
 * Exact Date-Slice Interest Engine:
 * Splits [startDate, refDateIso] at every principal top-up, payment, rate revision,
 * pause/resume boundary, and waiver date so mid-term changes never distort past or future slices.
 */
export function calculateLoanMetrics(
  loan: InterestLoan,
  refDateIso = getTodayIso()
): LoanMetrics {
  const startMs = parseIsoDayMs(loan.startDate) ?? parseIsoDayMs(refDateIso) ?? Date.now();
  const refMs = parseIsoDayMs(refDateIso) ?? startMs;
  const endMs = Math.max(startMs, refMs);
  const settledMs = loan.settledAt ? parseIsoDayMs(loan.settledAt) : null;

  const totalDaysElapsed = Math.max(0, Math.round((endMs - startMs) / 86_400_000));
  const pausePeriods = getEffectivePausePeriods(loan);

  const revisions = [...(loan.rateRevisions || [])]
    .filter((r) => parseIsoDayMs(r.effectiveDate) !== null)
    .sort((a, b) => (parseIsoDayMs(a.effectiveDate) || 0) - (parseIsoDayMs(b.effectiveDate) || 0));

  const additions = (loan.principalAdditions || []).filter((a) => {
    const ms = parseIsoDayMs(a.date);
    return ms !== null && ms <= endMs;
  });

  const payments = (loan.payments || []).filter((p) => {
    const ms = parseIsoDayMs(p.paymentDate);
    return ms !== null && ms <= endMs;
  });

  const waivers = (loan.waivers || []).filter((w) => {
    const ms = parseIsoDayMs(w.date);
    return ms !== null && ms <= endMs;
  });

  // Collect all unique boundary timestamps strictly inside (startMs, endMs) plus startMs and endMs
  const boundarySet = new Set<number>([startMs, endMs]);
  const addBoundary = (ms: number | null) => {
    if (ms !== null && ms > startMs && ms < endMs) {
      boundarySet.add(ms);
    }
  };

  for (const a of additions) addBoundary(parseIsoDayMs(a.date));
  for (const p of payments) addBoundary(parseIsoDayMs(p.paymentDate));
  for (const w of waivers) addBoundary(parseIsoDayMs(w.date));
  for (const r of revisions) addBoundary(parseIsoDayMs(r.effectiveDate));
  for (const pp of pausePeriods) {
    addBoundary(parseIsoDayMs(pp.pausedFrom));
    if (pp.resumedOn) addBoundary(parseIsoDayMs(pp.resumedOn));
  }
  if (settledMs !== null) addBoundary(settledMs);

  // Build effective rate segments so compound rollovers align strictly with each compound segment's start date
  const defaultFreq: CompoundFrequency = loan.compoundFrequency || 'monthly';
  const compoundRolloverMsSet = new Set<number>();

  interface RateSegment {
    startMs: number;
    endMs: number;
    interestType: InterestType;
    compoundFrequency: CompoundFrequency;
  }
  const segments: RateSegment[] = [];
  let segStart = startMs;
  let segType: InterestType = loan.interestType;
  let segFreq: CompoundFrequency = defaultFreq;

  for (const rev of revisions) {
    const revMs = parseIsoDayMs(rev.effectiveDate);
    if (revMs === null) continue;
    if (revMs <= startMs) {
      segType = rev.interestType;
      if (rev.compoundFrequency) segFreq = rev.compoundFrequency;
      continue;
    }
    if (revMs >= endMs) break;
    segments.push({
      startMs: segStart,
      endMs: revMs,
      interestType: segType,
      compoundFrequency: segFreq,
    });
    segStart = revMs;
    segType = rev.interestType;
    if (rev.compoundFrequency) segFreq = rev.compoundFrequency;
  }
  segments.push({
    startMs: segStart,
    endMs,
    interestType: segType,
    compoundFrequency: segFreq,
  });

  for (const seg of segments) {
    if (seg.interestType !== 'compound') continue;
    const stepDays = getCompoundFrequencyDays(seg.compoundFrequency);
    let cursor = seg.startMs + stepDays * 86_400_000;
    let guard = 0;
    while (cursor < seg.endMs && cursor < endMs && guard < 240) {
      boundarySet.add(cursor);
      compoundRolloverMsSet.add(cursor);
      cursor += stepDays * 86_400_000;
      guard++;
    }
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  // Track cumulative events up to each boundary
  const getPrincipalAt = (atMs: number): number => {
    let p = Math.max(0, Number(loan.principal) || 0);
    for (const a of additions) {
      const ms = parseIsoDayMs(a.date);
      if (ms !== null && ms <= atMs) {
        p += Math.max(0, Number(a.amount) || 0);
      }
    }
    for (const pay of payments) {
      const ms = parseIsoDayMs(pay.paymentDate);
      if (ms !== null && ms <= atMs) {
        p -= Math.max(0, Number(pay.principalDeducted) || 0);
      }
    }
    for (const w of waivers) {
      const ms = parseIsoDayMs(w.date);
      if (ms !== null && ms <= atMs) {
        p -= Math.max(0, Number(w.waivedPrincipal) || 0);
      }
    }
    return Math.max(0, round2(p));
  };

  const getRateAt = (atMs: number): {
    ratePct: number;
    ratePeriod: InterestRatePeriod;
    interestType: InterestType;
    compoundFrequency: CompoundFrequency;
  } => {
    let ratePct = Math.max(0, Number(loan.ratePct) || 0);
    let ratePeriod: InterestRatePeriod = loan.ratePeriod;
    let interestType: InterestType = loan.interestType;
    let compoundFrequency: CompoundFrequency = loan.compoundFrequency || 'monthly';

    for (const rev of revisions) {
      const revMs = parseIsoDayMs(rev.effectiveDate);
      if (revMs !== null && revMs <= atMs) {
        ratePct = Math.max(0, Number(rev.ratePct) || 0);
        ratePeriod = rev.ratePeriod;
        interestType = rev.interestType;
        if (rev.compoundFrequency) compoundFrequency = rev.compoundFrequency;
      }
    }
    return { ratePct, ratePeriod, interestType, compoundFrequency };
  };

  const isMahajani = loan.dayCountConvention === 'mahajani_30';
  const daysPerYear = isMahajani ? 360 : 365;

  let rawGrossInterest = 0;
  let uncompoundedCycleInterest = 0; // Interest earned in current compounding cycle, not yet rolled over
  let compoundedUnpaidInterest = 0;  // Prior cycles' unpaid interest that has already rolled into base
  let activeDays = 0;
  let startDayApplied = false;
  const slices: DateSliceBreakdown[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const sliceStart = boundaries[i];
    const sliceEnd = boundaries[i + 1];
    const baseSliceDays = isMahajani
      ? computeMahajaniDayEquivalent(sliceStart, sliceEnd)
      : Math.max(0, Math.round((sliceEnd - sliceStart) / 86_400_000));
    if (baseSliceDays <= 0) continue;

    // Roll over uncompounded cycle interest into compounding base when reaching a cycle boundary
    const isRolloverBoundary = compoundRolloverMsSet.has(sliceStart);
    if (isRolloverBoundary) {
      compoundedUnpaidInterest += uncompoundedCycleInterest;
      uncompoundedCycleInterest = 0;
    }

    // Apply any interest payments/waivers/Bahi Badli capitalizations on sliceStart cleanly
    for (const pay of payments) {
      const ms = parseIsoDayMs(pay.paymentDate);
      if (ms !== null && (i === 0 ? ms <= sliceStart : ms === sliceStart)) {
        let payRem = Math.max(0, pay.interestDeducted || 0);
        const deductCycle = Math.min(payRem, uncompoundedCycleInterest);
        uncompoundedCycleInterest -= deductCycle;
        payRem -= deductCycle;
        if (payRem > 0) {
          compoundedUnpaidInterest = Math.max(0, compoundedUnpaidInterest - payRem);
        }
      }
    }
    for (const w of waivers) {
      const ms = parseIsoDayMs(w.date);
      if (ms !== null && (i === 0 ? ms <= sliceStart : ms === sliceStart)) {
        let waiveRem = Math.max(0, w.waivedInterest || 0);
        const deductCycle = Math.min(waiveRem, uncompoundedCycleInterest);
        uncompoundedCycleInterest -= deductCycle;
        waiveRem -= deductCycle;
        if (waiveRem > 0) {
          compoundedUnpaidInterest = Math.max(0, compoundedUnpaidInterest - waiveRem);
        }
      }
    }
    for (const a of additions) {
      const ms = parseIsoDayMs(a.date);
      if (ms !== null && a.interestCapitalized && a.interestCapitalized > 0 && (i === 0 ? ms <= sliceStart : ms === sliceStart)) {
        let capRem = Math.max(0, a.interestCapitalized);
        const deductCycle = Math.min(capRem, uncompoundedCycleInterest);
        uncompoundedCycleInterest -= deductCycle;
        capRem -= deductCycle;
        if (capRem > 0) {
          compoundedUnpaidInterest = Math.max(0, compoundedUnpaidInterest - capRem);
        }
      }
    }

    const slicePrincipal = getPrincipalAt(sliceStart);
    const { ratePct, ratePeriod, interestType, compoundFrequency } = getRateAt(sliceStart);
    const pausedSlice = isMsPaused(sliceStart, pausePeriods, settledMs);
    const compoundingBase =
      interestType === 'compound' ? round2(slicePrincipal + compoundedUnpaidInterest) : slicePrincipal;

    let sliceDays = baseSliceDays;
    if (loan.includeStartDay && !startDayApplied && !pausedSlice && compoundingBase > 0) {
      sliceDays += 1;
      startDayApplied = true;
    }

    let sliceInterest = 0;
    if (!pausedSlice && compoundingBase > 0 && ratePct > 0) {
      activeDays += sliceDays;
      if (interestType === 'compound') {
        if (compoundFrequency === 'monthly') {
          const monthlyRate = ratePeriod === 'month' ? ratePct : ratePct / 12;
          const months = sliceDays / 30;
          sliceInterest = compoundingBase * (Math.pow(1 + monthlyRate / 100, months) - 1);
        } else {
          const dailyPct =
            ratePeriod === 'month' ? ratePct / 100 / 30 : ratePct / 100 / daysPerYear;
          sliceInterest = compoundingBase * dailyPct * sliceDays;
        }
      } else {
        const dailyPct =
          ratePeriod === 'month' ? ratePct / 100 / 30 : ratePct / 100 / daysPerYear;
        sliceInterest = slicePrincipal * dailyPct * sliceDays;
      }
    }

    const roundedSliceInterest = Math.max(0, round2(sliceInterest));
    rawGrossInterest += sliceInterest;
    uncompoundedCycleInterest += sliceInterest;

    slices.push({
      fromDate: msToIsoDay(sliceStart),
      toDate: msToIsoDay(sliceEnd),
      days: sliceDays,
      principal: slicePrincipal,
      compoundedBase: interestType === 'compound' ? compoundingBase : slicePrincipal,
      ratePct,
      ratePeriod,
      interestType,
      compoundFrequency,
      isPaused: pausedSlice,
      isCompoundRollover: isRolloverBoundary,
      interestAccrued: roundedSliceInterest,
    });
  }

  // Same-day Day-0 inclusive rule when startMs === endMs (no boundary intervals exist yet)
  const isPausedNowEarly = isMsPaused(endMs, pausePeriods, settledMs);
  if (loan.includeStartDay && !startDayApplied && endMs === startMs && !isPausedNowEarly) {
    const baseP = getPrincipalAt(endMs);
    const activeRate0 = getRateAt(endMs);
    if (baseP > 0 && activeRate0.ratePct > 0) {
      const dailyPct0 =
        activeRate0.ratePeriod === 'month'
          ? activeRate0.ratePct / 100 / 30
          : activeRate0.ratePct / 100 / daysPerYear;
      const day0Interest = baseP * dailyPct0;
      rawGrossInterest += day0Interest;
      activeDays += 1;
      slices.push({
        fromDate: msToIsoDay(startMs),
        toDate: msToIsoDay(endMs),
        days: 1,
        principal: baseP,
        compoundedBase: baseP,
        ratePct: activeRate0.ratePct,
        ratePeriod: activeRate0.ratePeriod,
        interestType: activeRate0.interestType,
        compoundFrequency: activeRate0.compoundFrequency,
        isPaused: false,
        interestAccrued: round2(day0Interest),
      });
    }
  }

  // Minimum interest period floor (Katti rule, e.g. 15 or 30 days minimum interest)
  const minDays = Math.max(0, Math.round(Number(loan.minimumInterestDays) || 0));
  if (minDays > 0 && activeDays < minDays && !isPausedNowEarly && (settledMs === null || settledMs > endMs)) {
    const extraMinDays = minDays - activeDays;
    const baseP = getPrincipalAt(startMs);
    const activeRateMin = getRateAt(startMs);
    if (baseP > 0 && activeRateMin.ratePct > 0) {
      const dailyPctMin =
        activeRateMin.ratePeriod === 'month'
          ? activeRateMin.ratePct / 100 / 30
          : activeRateMin.ratePct / 100 / daysPerYear;
      const extraInt = baseP * dailyPctMin * extraMinDays;
      rawGrossInterest += extraInt;
      activeDays = minDays;
    }
  }

  // Legacy frozen interest support when paused with legacy accruedInterestPaused and no slices/revisions
  const hasLegacyPausedSnapshot =
    loan.isPaused &&
    loan.accruedInterestPaused !== undefined &&
    (!loan.pausePeriods || loan.pausePeriods.length === 0) &&
    (!loan.rateRevisions || loan.rateRevisions.length === 0);

  const grossInterest = hasLegacyPausedSnapshot
    ? Math.max(0, loan.accruedInterestPaused ?? 0)
    : Math.max(0, round2(rawGrossInterest));

  let totalInterestPaid = 0;
  let totalPrincipalPaid = 0;
  for (const p of payments) {
    totalInterestPaid += p.interestDeducted || 0;
    totalPrincipalPaid += p.principalDeducted || 0;
  }

  let totalInterestWaived = 0;
  let totalWaived = 0;
  for (const w of waivers) {
    totalInterestWaived += w.waivedInterest || 0;
    totalWaived += w.totalWaived || 0;
  }

  let totalInterestCapitalized = 0;
  for (const a of additions) {
    totalInterestCapitalized += Math.max(0, Number(a.interestCapitalized) || 0);
  }

  const currentPrincipal = getPrincipalAt(endMs);
  const totalPaid = round2(totalInterestPaid + totalPrincipalPaid);
  const netInterestDue = Math.max(
    0,
    round2(grossInterest - totalInterestPaid - totalInterestWaived - totalInterestCapitalized)
  );
  const totalDue =
    settledMs !== null && endMs >= settledMs
      ? 0
      : round2(currentPrincipal + netInterestDue);

  const activeRate = getRateAt(endMs);
  const isPausedNow = isMsPaused(endMs, pausePeriods, settledMs);
  const dailyPctNow =
    activeRate.ratePeriod === 'month'
      ? activeRate.ratePct / 100 / 30
      : activeRate.ratePct / 100 / daysPerYear;
  const dailyRate =
    isPausedNow || currentPrincipal <= 0 ? 0 : round2(currentPrincipal * dailyPctNow);

  const dueMs = loan.dueDate ? parseIsoDayMs(loan.dueDate) : null;
  const isOverdue = dueMs !== null && endMs > dueMs && totalDue > 0;
  const isSettled = totalDue <= 0;

  return {
    daysElapsed: Math.max(totalDaysElapsed, loan.includeStartDay && endMs === startMs && activeDays > 0 ? 1 : 0),
    activeDays,
    dailyRate,
    accruedInterest: grossInterest,
    totalPaid,
    totalInterestPaid: round2(totalInterestPaid),
    totalPrincipalPaid: round2(totalPrincipalPaid),
    totalWaived: round2(totalWaived),
    netInterestDue,
    currentPrincipal,
    totalDue,
    isOverdue,
    isPausedNow,
    isSettled,
    activeRatePct: activeRate.ratePct,
    activeRatePeriod: activeRate.ratePeriod,
    activeInterestType: activeRate.interestType,
    activeCompoundFrequency: activeRate.compoundFrequency,
    slices,
  };
}

/**
 * Groups all loans belonging to the same person (preserving multiple independent rate tranches).
 */
export function groupLoansByPerson(
  loans: InterestLoan[],
  refDateIso = getTodayIso()
): PersonLoanGroup[] {
  const map = new Map<string, InterestLoan[]>();
  for (const loan of loans) {
    const key = loan.personName.trim().toLowerCase() || loan.id;
    const list = map.get(key) || [];
    list.push(loan);
    map.set(key, list);
  }

  const groups: PersonLoanGroup[] = [];
  for (const [personKey, personLoans] of map.entries()) {
    const enriched = personLoans.map((loan) => ({
      loan,
      metrics: calculateLoanMetrics(loan, refDateIso),
    }));

    // Sort active loans first, highest monthly-equivalent rate first
    enriched.sort((a, b) => {
      if (a.metrics.isSettled !== b.metrics.isSettled) {
        return a.metrics.isSettled ? 1 : -1;
      }
      const rateA = getMonthlyEquivalentRate(a.metrics.activeRatePct, a.metrics.activeRatePeriod);
      const rateB = getMonthlyEquivalentRate(b.metrics.activeRatePct, b.metrics.activeRatePeriod);
      return rateB - rateA;
    });

    let totalPrincipal = 0;
    let totalLiveInterest = 0;
    let totalDue = 0;
    let totalDailyRate = 0;
    let givenPrincipal = 0;
    let givenInterest = 0;
    let givenDailyRate = 0;
    let givenDue = 0;
    let takenPrincipal = 0;
    let takenInterest = 0;
    let takenDailyRate = 0;
    let takenDue = 0;
    let activeCount = 0;
    let overdueCount = 0;
    let phone: string | undefined;

    for (const item of enriched) {
      if (!phone && item.loan.personPhone) phone = item.loan.personPhone;
      totalPrincipal += item.metrics.currentPrincipal;
      totalLiveInterest += item.metrics.netInterestDue;
      totalDue += item.metrics.totalDue;
      totalDailyRate += item.metrics.dailyRate;
      if (!item.metrics.isSettled) activeCount++;
      if (item.metrics.isOverdue) overdueCount++;
      if (item.loan.direction === 'given') {
        givenPrincipal += item.metrics.currentPrincipal;
        givenInterest += item.metrics.netInterestDue;
        givenDailyRate += item.metrics.dailyRate;
        givenDue += item.metrics.totalDue;
      } else {
        takenPrincipal += item.metrics.currentPrincipal;
        takenInterest += item.metrics.netInterestDue;
        takenDailyRate += item.metrics.dailyRate;
        takenDue += item.metrics.totalDue;
      }
    }

    const activeItems = enriched.filter((e) => !e.metrics.isSettled);
    const highestRateLoanId = activeItems[0]?.loan.id || enriched[0]?.loan.id || '';

    groups.push({
      personKey,
      personName: enriched[0].loan.personName,
      personPhone: phone,
      loans: enriched,
      totalPrincipal: round2(totalPrincipal),
      totalLiveInterest: round2(totalLiveInterest),
      totalDue: round2(totalDue),
      totalDailyRate: round2(totalDailyRate),
      givenPrincipal: round2(givenPrincipal),
      givenInterest: round2(givenInterest),
      givenDailyRate: round2(givenDailyRate),
      givenDue: round2(givenDue),
      takenPrincipal: round2(takenPrincipal),
      takenInterest: round2(takenInterest),
      takenDailyRate: round2(takenDailyRate),
      takenDue: round2(takenDue),
      activeCount,
      overdueCount,
      isAllPaused: activeItems.length > 0 && activeItems.every((e) => e.metrics.isPausedNow),
      isAllSettled: activeItems.length === 0,
      highestRateLoanId,
    });
  }

  return groups;
}

/**
 * Builds a unified chronological passbook statement across all loans of a party up to refDateIso.
 */
export function buildPartyPassbookEntries(
  loans: InterestLoan[],
  refDateIso = getTodayIso()
): PartyPassbookEntry[] {
  interface RawEvent extends Omit<PartyPassbookEntry, 'runningNetPrincipal'> {
    sortOrder: number;
    principalDelta: number;
  }

  const events: RawEvent[] = [];

  loans.forEach((loan, idx) => {
    const loanNumber = idx + 1;
    const sign = loan.direction === 'given' ? 1 : -1;

    if (loan.startDate <= refDateIso) {
      events.push({
        id: `start_${loan.id}`,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        date: loan.startDate,
        type: 'loan_start',
        amount: loan.principal,
        ratePct: loan.ratePct,
        ratePeriod: loan.ratePeriod,
        interestType: loan.interestType,
        note: loan.note,
        sortOrder: 0,
        principalDelta: sign * loan.principal,
      });
    }

    for (const a of loan.principalAdditions || []) {
      if (a.date > refDateIso) continue;
      events.push({
        id: a.id,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        date: a.date,
        type: a.isBahiBadli ? 'capitalized' : 'topup',
        amount: a.amount,
        note: a.note,
        sortOrder: 1,
        principalDelta: sign * a.amount,
      });
    }

    for (const r of loan.rateRevisions || []) {
      if (r.effectiveDate > refDateIso) continue;
      events.push({
        id: r.id,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        date: r.effectiveDate,
        type: 'rate_change',
        amount: 0,
        ratePct: r.ratePct,
        ratePeriod: r.ratePeriod,
        interestType: r.interestType,
        note: r.note,
        sortOrder: 2,
        principalDelta: 0,
      });
    }

    for (const pp of loan.pausePeriods || []) {
      if (pp.pausedFrom <= refDateIso) {
        events.push({
          id: `${pp.id}_pause`,
          loanId: loan.id,
          loanNumber,
          direction: loan.direction,
          date: pp.pausedFrom,
          type: 'pause',
          amount: 0,
          note: pp.note,
          sortOrder: 3,
          principalDelta: 0,
        });
      }
      if (pp.resumedOn && pp.resumedOn <= refDateIso) {
        events.push({
          id: `${pp.id}_resume`,
          loanId: loan.id,
          loanNumber,
          direction: loan.direction,
          date: pp.resumedOn,
          type: 'resume',
          amount: 0,
          note: pp.note,
          sortOrder: 4,
          principalDelta: 0,
        });
      }
    }

    for (const p of loan.payments || []) {
      if (p.paymentDate > refDateIso) continue;
      events.push({
        id: p.id,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        date: p.paymentDate,
        type: 'payment',
        amount: p.amount,
        interestPart: p.interestDeducted,
        principalPart: p.principalDeducted,
        note: p.note,
        sortOrder: 5,
        principalDelta: -sign * (p.principalDeducted || 0),
      });
    }

    for (const w of loan.waivers || []) {
      if (w.date > refDateIso) continue;
      events.push({
        id: w.id,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        date: w.date,
        type: 'waiver',
        amount: w.totalWaived,
        interestPart: w.waivedInterest,
        principalPart: w.waivedPrincipal,
        note: w.note,
        sortOrder: 6,
        principalDelta: -sign * (w.waivedPrincipal || 0),
      });
    }
  });

  // Sort chronologically to compute exact running principal balance
  events.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.sortOrder - b.sortOrder;
  });

  let runningNetPrincipal = 0;
  const ledger: PartyPassbookEntry[] = events.map((ev) => {
    runningNetPrincipal = round2(runningNetPrincipal + ev.principalDelta);
    return {
      id: ev.id,
      loanId: ev.loanId,
      loanNumber: ev.loanNumber,
      direction: ev.direction,
      date: ev.date,
      type: ev.type,
      amount: ev.amount,
      interestPart: ev.interestPart,
      principalPart: ev.principalPart,
      ratePct: ev.ratePct,
      ratePeriod: ev.ratePeriod,
      interestType: ev.interestType,
      note: ev.note,
      runningNetPrincipal,
    };
  });

  return ledger.reverse();
}

/**
 * Computes portfolio-wide aggregates with strict Lend vs Borrow separation for dashboard cards.
 */
export function computeInterestPortfolioSummary(
  loans: InterestLoan[],
  refDateIso = getTodayIso()
): InterestPortfolioSummary {
  let totalPrincipal = 0;
  let totalLiveInterest = 0;
  let totalDailyRate = 0;
  let totalDue = 0;
  let givenPrincipal = 0;
  let givenInterest = 0;
  let givenDailyRate = 0;
  let givenDue = 0;
  let givenCount = 0;
  let takenPrincipal = 0;
  let takenInterest = 0;
  let takenDailyRate = 0;
  let takenDue = 0;
  let takenCount = 0;
  let activeCount = 0;
  let overdueCount = 0;
  let settledCount = 0;

  for (const loan of loans) {
    const m = calculateLoanMetrics(loan, refDateIso);
    if (m.totalDue > 0) activeCount++;
    else settledCount++;
    if (m.isOverdue) overdueCount++;

    totalPrincipal += m.currentPrincipal;
    totalLiveInterest += m.netInterestDue;
    totalDailyRate += m.dailyRate;
    totalDue += m.totalDue;

    if (loan.direction === 'given') {
      givenCount++;
      givenPrincipal += m.currentPrincipal;
      givenInterest += m.netInterestDue;
      givenDailyRate += m.dailyRate;
      givenDue += m.totalDue;
    } else {
      takenCount++;
      takenPrincipal += m.currentPrincipal;
      takenInterest += m.netInterestDue;
      takenDailyRate += m.dailyRate;
      takenDue += m.totalDue;
    }
  }

  const netDue = round2(givenDue - takenDue);
  const netDailyRate = round2(givenDailyRate - takenDailyRate);

  return {
    totalPrincipal: round2(totalPrincipal),
    totalLiveInterest: round2(totalLiveInterest),
    totalDailyRate: round2(totalDailyRate),
    totalDue: round2(totalDue),
    givenPrincipal: round2(givenPrincipal),
    givenInterest: round2(givenInterest),
    givenDailyRate: round2(givenDailyRate),
    givenDue: round2(givenDue),
    givenCount,
    takenPrincipal: round2(takenPrincipal),
    takenInterest: round2(takenInterest),
    takenDailyRate: round2(takenDailyRate),
    takenDue: round2(takenDue),
    takenCount,
    netDue,
    netDailyRate,
    activeCount,
    overdueCount,
    settledCount,
  };
}

/**
 * Filter-Linked Dynamic Hero Summary for Byaj Khata:
 * Guarantees Borrowed loans never show in Emerald Green, and tapping Given/Taken/Overdue/Settled
 * updates the Hero headline & semantic colour to reflect that exact subset.
 */
export function computeFilteredInterestHero(
  loans: InterestLoan[],
  filter: 'all' | 'given' | 'taken' | 'overdue' | 'settled',
  hi = false,
  refDateIso = getTodayIso()
): InterestHeroSummary {
  const full = computeInterestPortfolioSummary(loans, refDateIso);

  if (filter === 'given') {
    const givenActive = loans.filter(
      (l) => l.direction === 'given' && !calculateLoanMetrics(l, refDateIso).isSettled
    );
    return {
      headlineAmount: full.givenDue,
      headlineTone: full.givenDue > 0 ? 'positive' : 'neutral',
      statusLabel: hi ? 'दिया गया ब्याज (लेना है)' : 'Lent Portfolio (You Get)',
      subtitle: hi
        ? `${givenActive.length} चालू खाते · +₹${full.givenDailyRate}/दिन`
        : `${givenActive.length} active lent · +₹${full.givenDailyRate}/day`,
      principalLabel: hi ? 'मूलधन दिया' : 'Principal Lent',
      principalAmount: full.givenPrincipal,
      interestLabel: hi ? 'लेने वाला ब्याज' : 'Interest Receivable',
      interestAmount: full.givenInterest,
      dailyRateAmount: full.givenDailyRate,
      dailyRateDirection: 'earn',
      givenDailyRate: full.givenDailyRate,
      takenDailyRate: 0,
      givenPrincipal: full.givenPrincipal,
      givenInterest: full.givenInterest,
      takenPrincipal: 0,
      takenInterest: 0,
      givenCount: givenActive.length,
      takenCount: 0,
      count: givenActive.length,
    };
  }

  if (filter === 'taken') {
    const takenActive = loans.filter(
      (l) => l.direction === 'taken' && !calculateLoanMetrics(l, refDateIso).isSettled
    );
    return {
      headlineAmount: full.takenDue,
      headlineTone: full.takenDue > 0 ? 'negative' : 'neutral',
      statusLabel: hi ? 'लिया गया ब्याज (देना है)' : 'Borrowed Portfolio (You Owe)',
      subtitle: hi
        ? `${takenActive.length} चालू खाते · -₹${full.takenDailyRate}/दिन`
        : `${takenActive.length} active borrowed · -₹${full.takenDailyRate}/day`,
      principalLabel: hi ? 'मूलधन लिया' : 'Principal Borrowed',
      principalAmount: full.takenPrincipal,
      interestLabel: hi ? 'देने वाला ब्याज' : 'Interest Payable',
      interestAmount: full.takenInterest,
      dailyRateAmount: full.takenDailyRate,
      dailyRateDirection: 'owe',
      givenDailyRate: 0,
      takenDailyRate: full.takenDailyRate,
      givenPrincipal: 0,
      givenInterest: 0,
      takenPrincipal: full.takenPrincipal,
      takenInterest: full.takenInterest,
      givenCount: 0,
      takenCount: takenActive.length,
      count: takenActive.length,
    };
  }

  if (filter === 'overdue') {
    const overdueLoans = loans.filter((l) => calculateLoanMetrics(l, refDateIso).isOverdue);
    const overSum = computeInterestPortfolioSummary(overdueLoans, refDateIso);
    return {
      headlineAmount: overSum.totalDue,
      headlineTone: overSum.totalDue > 0 ? 'negative' : 'neutral',
      statusLabel: hi ? 'तारीख पार खाते' : 'Overdue Interest Loans',
      subtitle: hi
        ? `${overdueLoans.length} खाते तारीख पार`
        : `${overdueLoans.length} ${overdueLoans.length === 1 ? 'loan' : 'loans'} past due date`,
      principalLabel: hi ? 'बकाया मूलधन' : 'Overdue Principal',
      principalAmount: overSum.totalPrincipal,
      interestLabel: hi ? 'बकाया ब्याज' : 'Overdue Interest',
      interestAmount: overSum.totalLiveInterest,
      dailyRateAmount: overSum.totalDailyRate,
      dailyRateDirection: 'owe',
      givenDailyRate: overSum.givenDailyRate,
      takenDailyRate: overSum.takenDailyRate,
      givenPrincipal: overSum.givenPrincipal,
      givenInterest: overSum.givenInterest,
      takenPrincipal: overSum.takenPrincipal,
      takenInterest: overSum.takenInterest,
      givenCount: overSum.givenCount,
      takenCount: overSum.takenCount,
      count: overdueLoans.length,
    };
  }

  if (filter === 'settled') {
    const settledLoans = loans.filter((l) => calculateLoanMetrics(l, refDateIso).isSettled);
    const paidSum = settledLoans.reduce(
      (sum, l) => sum + calculateLoanMetrics(l, refDateIso).totalPaid,
      0
    );
    return {
      headlineAmount: round2(paidSum),
      headlineTone: 'neutral',
      statusLabel: hi ? 'चुकता खाते' : 'Settled & Closed Loans',
      subtitle: hi
        ? `${settledLoans.length} बंद खाते`
        : `${settledLoans.length} closed ${settledLoans.length === 1 ? 'loan' : 'loans'}`,
      principalLabel: hi ? 'चुकता खाते' : 'Closed Accounts',
      principalAmount: settledLoans.length,
      interestLabel: hi ? 'कुल चुकता राशि' : 'Total Repaid',
      interestAmount: round2(paidSum),
      dailyRateAmount: 0,
      dailyRateDirection: 'net',
      givenDailyRate: 0,
      takenDailyRate: 0,
      givenPrincipal: 0,
      givenInterest: 0,
      takenPrincipal: 0,
      takenInterest: 0,
      givenCount: 0,
      takenCount: 0,
      count: settledLoans.length,
    };
  }

  // Default 'all': Net headline, while keeping Lent & Borrowed daily accruals strictly separate!
  const netAbs = Math.abs(full.netDue);
  return {
    headlineAmount: netAbs,
    headlineTone: full.netDue > 0 ? 'positive' : full.netDue < 0 ? 'negative' : 'neutral',
    statusLabel:
      full.netDue > 0
        ? hi
          ? 'कुल ब्याज स्थिति · लेना है'
          : 'Net Position · You Get'
        : full.netDue < 0
          ? hi
            ? 'कुल ब्याज स्थिति · देना है'
            : 'Net Position · You Owe'
          : hi
            ? 'कुल ब्याज स्थिति · बराबर'
            : 'Net Position · Balanced',
    subtitle: hi
      ? `दिया: ${formatExactINR(full.givenDue)} · लिया: ${formatExactINR(full.takenDue)}`
      : `Lent ${full.givenCount} · Borrowed ${full.takenCount}`,
    principalLabel: hi ? 'दिया (लेना है)' : 'Lent (You Get)',
    principalAmount: full.givenDue,
    interestLabel: hi ? 'लिया (देना है)' : 'Borrowed (You Owe)',
    interestAmount: full.takenDue,
    dailyRateAmount: Math.abs(full.netDailyRate),
    dailyRateDirection: full.netDailyRate >= 0 ? 'earn' : 'owe',
    givenDailyRate: full.givenDailyRate,
    takenDailyRate: full.takenDailyRate,
    givenPrincipal: full.givenPrincipal,
    givenInterest: full.givenInterest,
    takenPrincipal: full.takenPrincipal,
    takenInterest: full.takenInterest,
    givenCount: full.givenCount,
    takenCount: full.takenCount,
    count: full.activeCount,
  };
}

/**
 * Filters Interest loans by Indian Financial Year (Apr 1 - Mar 31) without deleting old records.
 * Carried-over active loans started before FY start remain visible when viewing current/selected FY
 * if they were not already settled before that FY began!
 */
export function filterLoansByFinancialYear(
  loans: InterestLoan[],
  fyStartIso: string | null,
  fyEndIso: string | null
): InterestLoan[] {
  if (!fyStartIso || !fyEndIso) return loans;
  return loans.filter((loan) => {
    const started = String(loan.startDate || '').slice(0, 10);
    if (!started) return true;
    // Loan started in the future after this FY -> exclude
    if (started > fyEndIso) return false;
    // Loan started inside this FY -> include
    if (started >= fyStartIso && started <= fyEndIso) return true;
    // Loan started BEFORE this FY: include if still open OR settled/transacted during/after fyStartIso!
    if (!loan.settledAt) return true;
    return loan.settledAt >= fyStartIso;
  });
}

/**
 * Builds a clear WhatsApp statement string strictly in Hindi or English.
 */
export function generateInterestWhatsAppText(
  loan: InterestLoan,
  refDateIso = getTodayIso(),
  hi = false
): string {
  const m = calculateLoanMetrics(loan, refDateIso);
  if (hi) {
    const directionStr = loan.direction === 'given' ? 'दिया गया (लेना है)' : 'लिया गया (देना है)';
    const periodLabel = m.activeRatePeriod === 'month' ? 'माह' : 'साल';
    const typeLabel = m.activeInterestType === 'compound' ? 'चक्रवृद्धि' : 'साधारण';
    return (
      `*Ucred ब्याज विवरण*\n\n` +
      `नाम: ${loan.personName}\n` +
      `प्रकार: ${directionStr}\n` +
      `मूलधन बाकी: ${formatExactINR(m.currentPrincipal)}\n` +
      `ब्याज दर: ${m.activeRatePct}% प्रति ${periodLabel} (${typeLabel})\n` +
      `शुरू तारीख: ${loan.startDate}\n` +
      `अवधि: ${m.daysElapsed} दिन\n` +
      `अब तक का ब्याज: ${formatExactINR(m.netInterestDue)}\n` +
      (m.totalPaid > 0 ? `कुल जमा: ${formatExactINR(m.totalPaid)}\n` : '') +
      (m.totalWaived > 0 ? `छूट: ${formatExactINR(m.totalWaived)}\n` : '') +
      `--------------------------------\n` +
      `कुल बाकी राशि: ${formatExactINR(m.totalDue)}\n` +
      `--------------------------------\n` +
      `Ucred द्वारा तैयार`
    );
  }
  const directionStr = loan.direction === 'given' ? 'Lent (Receivable)' : 'Borrowed (Payable)';
  const rateStr = `${m.activeRatePct}% per ${m.activeRatePeriod} (${m.activeInterestType} interest)`;

  return (
    `*Ucred Interest Statement*\n\n` +
    `Name: ${loan.personName}\n` +
    `Type: ${directionStr}\n` +
    `Principal Balance: ${formatExactINR(m.currentPrincipal)}\n` +
    `Interest Rate: ${rateStr}\n` +
    `Start Date: ${loan.startDate}\n` +
    `Duration: ${m.daysElapsed} days\n` +
    `Live Interest Accrued: ${formatExactINR(m.netInterestDue)}\n` +
    (m.totalPaid > 0 ? `Total Paid Back: ${formatExactINR(m.totalPaid)}\n` : '') +
    (m.totalWaived > 0 ? `Waived Off: ${formatExactINR(m.totalWaived)}\n` : '') +
    `--------------------------------\n` +
    `Total Amount Due: ${formatExactINR(m.totalDue)}\n` +
    `--------------------------------\n` +
    `Generated via Ucred`
  );
}

export function generatePersonCombinedWhatsAppText(
  group: PersonLoanGroup,
  refDateIso = getTodayIso(),
  hi = false
): string {
  if (hi) {
    const lines = group.loans.map((item, idx) => {
      const m = calculateLoanMetrics(item.loan, refDateIso);
      const dirLabel = item.loan.direction === 'given' ? 'दिया' : 'लिया';
      const pLabel = m.activeRatePeriod === 'month' ? 'माह' : 'साल';
      return (
        `${idx + 1}. ${dirLabel} (${item.loan.startDate}) @ ${m.activeRatePct}%/${pLabel}\n` +
        `   मूलधन: ${formatExactINR(m.currentPrincipal)} + ब्याज: ${formatExactINR(m.netInterestDue)} = कुल: ${formatExactINR(m.totalDue)}`
      );
    });

    return (
      `*Ucred ब्याज पासबुक विवरण*\n\n` +
      `नाम: ${group.personName}\n` +
      `सक्रिय खाते: ${group.activeCount}\n\n` +
      `${lines.join('\n\n')}\n\n` +
      `--------------------------------\n` +
      `कुल मूलधन: ${formatExactINR(group.totalPrincipal)}\n` +
      `कुल ब्याज: ${formatExactINR(group.totalLiveInterest)}\n` +
      `कुल शेष: ${formatExactINR(group.totalDue)}\n` +
      `--------------------------------\n` +
      `Ucred द्वारा तैयार`
    );
  }

  const lines = group.loans.map((item, idx) => {
    const m = calculateLoanMetrics(item.loan, refDateIso);
    return (
      `${idx + 1}. ${item.loan.direction === 'given' ? 'Lent' : 'Borrowed'} on ${item.loan.startDate} @ ${m.activeRatePct}%/${m.activeRatePeriod}\n` +
      `   Principal: ${formatExactINR(m.currentPrincipal)} + Interest: ${formatExactINR(m.netInterestDue)} = Due: ${formatExactINR(m.totalDue)}`
    );
  });

  return (
    `*Ucred Combined Interest Statement*\n\n` +
    `Name: ${group.personName}\n` +
    `Active Loans: ${group.activeCount}\n\n` +
    `${lines.join('\n\n')}\n\n` +
    `--------------------------------\n` +
    `Total Principal: ${formatExactINR(group.totalPrincipal)}\n` +
    `Total Live Interest: ${formatExactINR(group.totalLiveInterest)}\n` +
    `Grand Total Due: ${formatExactINR(group.totalDue)}\n` +
    `--------------------------------\n` +
    `Generated via Ucred`
  );
}

let memoryLoans: InterestLoan[] = [];

export function clearInterestLoansForTests(): void {
  memoryLoans = [];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(INTEREST_LOANS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function getStarterLoans(): InterestLoan[] {
  return [];
}

export function loadInterestLoans(): InterestLoan[] {
  if (typeof window === 'undefined') return memoryLoans;
  try {
    const raw = window.localStorage.getItem(INTEREST_LOANS_STORAGE_KEY);
    if (!raw) {
      return memoryLoans;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // Strip unmodified auto-seeded starter loans from earlier builds
      const cleaned = parsed.filter(
        (l: InterestLoan) =>
          !(
            l &&
            l.businessId === 'starter-personal' &&
            typeof l.id === 'string' &&
            l.id.startsWith('loan-starter-') &&
            (!Array.isArray(l.payments) || l.payments.length === 0) &&
            (!Array.isArray(l.principalAdditions) || l.principalAdditions.length === 0)
          )
      );
      if (cleaned.length !== parsed.length) {
        saveInterestLoans(cleaned);
      }
      memoryLoans = cleaned;
      return cleaned;
    }
    return memoryLoans;
  } catch {
    return memoryLoans;
  }
}

export function saveInterestLoans(loans: InterestLoan[]): void {
  memoryLoans = loans;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INTEREST_LOANS_STORAGE_KEY, JSON.stringify(loans));
    window.dispatchEvent(new CustomEvent(INTEREST_LOANS_EVENT));
  } catch {
    // ignore
  }
}

export function createInterestLoan(payload: {
  businessId?: string;
  personName: string;
  personPhone?: string;
  direction: LoanDirection;
  principal: number;
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  interestType: InterestType;
  compoundFrequency?: CompoundFrequency;
  dayCountConvention?: 'calendar' | 'mahajani_30';
  includeStartDay?: boolean;
  minimumInterestDays?: number;
  reminderDayOfMonth?: number;
  girviCollateral?: InterestGirviCollateral;
  startDate?: string;
  dueDate?: string;
  note?: string;
  attachmentUrl?: string;
}): InterestLoan {
  const current = loadInterestLoans();
  const newLoan: InterestLoan = {
    id: `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    businessId: payload.businessId || 'default',
    personName: payload.personName.trim(),
    personPhone: payload.personPhone?.trim(),
    direction: payload.direction,
    principal: Math.max(0, Number(payload.principal) || 0),
    currentPrincipal: Math.max(0, Number(payload.principal) || 0),
    ratePct: Math.max(0, Number(payload.ratePct) || 0),
    ratePeriod: payload.ratePeriod,
    interestType: payload.interestType,
    compoundFrequency:
      payload.interestType === 'compound' ? payload.compoundFrequency || 'half-yearly' : undefined,
    dayCountConvention: payload.dayCountConvention || 'calendar',
    includeStartDay: Boolean(payload.includeStartDay),
    ...(payload.minimumInterestDays && payload.minimumInterestDays > 0
      ? { minimumInterestDays: Math.round(payload.minimumInterestDays) }
      : {}),
    ...(payload.reminderDayOfMonth && payload.reminderDayOfMonth >= 1 && payload.reminderDayOfMonth <= 28
      ? { reminderDayOfMonth: Math.round(payload.reminderDayOfMonth) }
      : {}),
    ...(payload.girviCollateral ? { girviCollateral: payload.girviCollateral } : {}),
    startDate: payload.startDate || getTodayIso(),
    dueDate: payload.dueDate || undefined,
    isPaused: false,
    pausePeriods: [],
    rateRevisions: [],
    waivers: [],
    note: payload.note?.trim(),
    attachmentUrl: payload.attachmentUrl,
    payments: [],
    principalAdditions: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const next = [newLoan, ...current];
  saveInterestLoans(next);
  return newLoan;
}

export function applyPaymentToLoanObject(
  target: InterestLoan,
  payload: {
    amount: number;
    allocation: PaymentAllocation;
    paymentDate?: string;
    note?: string;
    waiveRemaining?: boolean;
  }
): InterestLoan {
  const paymentDate = payload.paymentDate || getTodayIso();
  const metricsAtDate = calculateLoanMetrics(target, paymentDate);
  const paymentAmount = Math.max(0, Number(payload.amount) || 0);
  let interestDeducted = 0;
  let principalDeducted = 0;

  if (payload.allocation === 'interest-first') {
    interestDeducted = Math.min(paymentAmount, metricsAtDate.netInterestDue);
    const rem = paymentAmount - interestDeducted;
    principalDeducted = Math.min(rem, metricsAtDate.currentPrincipal);
  } else if (payload.allocation === 'principal-only') {
    principalDeducted = Math.min(paymentAmount, metricsAtDate.currentPrincipal);
    interestDeducted = 0;
  } else if (payload.allocation === 'interest-only') {
    interestDeducted = Math.min(paymentAmount, metricsAtDate.netInterestDue);
    principalDeducted = 0;
  }

  const nextPayments = [...(target.payments || [])];
  if (paymentAmount > 0) {
    nextPayments.push({
      id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      loanId: target.id,
      paymentDate,
      amount: round2(paymentAmount),
      allocation: payload.allocation,
      interestDeducted: round2(interestDeducted),
      principalDeducted: round2(principalDeducted),
      note: payload.note?.trim(),
      createdAt: new Date().toISOString(),
    });
  }

  let nextWaivers = [...(target.waivers || [])];
  let settledAt = target.settledAt;

  const afterPayLoan: InterestLoan = {
    ...target,
    payments: nextPayments,
  };

  if (payload.waiveRemaining) {
    const remMetrics = calculateLoanMetrics(afterPayLoan, paymentDate);
    const waivedInt = remMetrics.netInterestDue;
    const waivedPrin = remMetrics.currentPrincipal;
    const totalWaived = round2(waivedInt + waivedPrin);
    if (totalWaived > 0) {
      nextWaivers = [
        ...nextWaivers,
        {
          id: `waive_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          date: paymentDate,
          waivedInterest: round2(waivedInt),
          waivedPrincipal: round2(waivedPrin),
          totalWaived,
          note: payload.note?.trim() || 'Final settlement waiver',
          createdAt: new Date().toISOString(),
        },
      ];
    }
    settledAt = paymentDate;
  }

  const updatedLoan: InterestLoan = {
    ...afterPayLoan,
    waivers: nextWaivers,
    settledAt,
    updatedAt: new Date().toISOString(),
  };

  const finalMetrics = calculateLoanMetrics(updatedLoan);
  return {
    ...updatedLoan,
    currentPrincipal: finalMetrics.currentPrincipal,
    isPaused: finalMetrics.isPausedNow,
  };
}

export function recordLoanPayment(
  loanId: string,
  payload: {
    amount: number;
    allocation: PaymentAllocation;
    paymentDate?: string;
    note?: string;
    waiveRemaining?: boolean;
  }
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;

  const updated = applyPaymentToLoanObject(current[idx], payload);
  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

export function addLoanPrincipal(
  loanId: string,
  payload: {
    amount: number;
    date?: string;
    note?: string;
  }
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;

  const target = current[idx];
  const additionAmount = Math.max(0, Number(payload.amount) || 0);
  const date = payload.date || getTodayIso();

  const additionRecord: InterestLoanPrincipalAddition = {
    id: `add_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    loanId,
    date,
    amount: round2(additionAmount),
    note: payload.note?.trim(),
    createdAt: new Date().toISOString(),
  };

  const updatedDraft: InterestLoan = {
    ...target,
    settledAt: undefined, // re-opens if topped up
    principalAdditions: [...(target.principalAdditions || []), additionRecord],
    updatedAt: new Date().toISOString(),
  };
  const m = calculateLoanMetrics(updatedDraft);
  const updated: InterestLoan = {
    ...updatedDraft,
    currentPrincipal: m.currentPrincipal,
  };

  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

export function reviseLoanRate(
  loanId: string,
  payload: {
    effectiveDate: string;
    ratePct: number;
    ratePeriod: InterestRatePeriod;
    interestType: InterestType;
    compoundFrequency?: CompoundFrequency;
    note?: string;
  }
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;

  const target = current[idx];
  const revision: InterestRateRevision = {
    id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    effectiveDate: payload.effectiveDate || getTodayIso(),
    ratePct: Math.max(0, Number(payload.ratePct) || 0),
    ratePeriod: payload.ratePeriod,
    interestType: payload.interestType,
    compoundFrequency: payload.compoundFrequency,
    note: payload.note?.trim(),
    createdAt: new Date().toISOString(),
  };

  // Replace if same effectiveDate exists, otherwise append
  const existing = (target.rateRevisions || []).filter(
    (r) => r.effectiveDate !== revision.effectiveDate
  );

  const updated: InterestLoan = {
    ...target,
    rateRevisions: [...existing, revision],
    updatedAt: new Date().toISOString(),
  };

  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

export function togglePauseInterest(
  loanId: string,
  actionDate = getTodayIso()
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;

  const target = current[idx];
  const existingPeriods = [...getEffectivePausePeriods(target)];
  const openIdx = existingPeriods.findIndex((p) => !p.resumedOn);

  let updated: InterestLoan;
  if (openIdx === -1) {
    // Pause starting from actionDate
    const m = calculateLoanMetrics(target, actionDate);
    existingPeriods.push({
      id: `pause_${Date.now()}`,
      pausedFrom: actionDate,
    });
    updated = {
      ...target,
      isPaused: true,
      pausedAt: actionDate,
      accruedInterestPaused: m.accruedInterest,
      pausePeriods: existingPeriods,
      updatedAt: new Date().toISOString(),
    };
  } else {
    // Resume starting from actionDate
    existingPeriods[openIdx] = {
      ...existingPeriods[openIdx],
      resumedOn: actionDate,
    };
    updated = {
      ...target,
      isPaused: false,
      pausedAt: undefined,
      accruedInterestPaused: undefined,
      pausePeriods: existingPeriods,
      updatedAt: new Date().toISOString(),
    };
  }

  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

export function settleLoanWithWaiver(
  loanId: string,
  payload: {
    paidAmount: number;
    allocation: PaymentAllocation;
    paymentDate?: string;
    waiverCategory?: InterestWaiverCategory;
    note?: string;
  }
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;
  const updated = applyPaymentToLoanObject(current[idx], {
    amount: payload.paidAmount,
    allocation: payload.allocation,
    paymentDate: payload.paymentDate,
    note: payload.note || 'Settled & waived remaining balance',
    waiveRemaining: true,
  });
  if (payload.waiverCategory && updated.waivers && updated.waivers.length > 0) {
    const lastIdx = updated.waivers.length - 1;
    updated.waivers[lastIdx] = {
      ...updated.waivers[lastIdx],
      waiverCategory: payload.waiverCategory,
    };
  }
  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

/**
 * Panchayati Bahi Badli: Capitalizes unpaid accrued interest cleanly into principal
 * on `actionDate` without inflating totalPaid or totalWaived.
 */
export function capitalizeInterestBahiBadli(
  loanId: string,
  actionDate = getTodayIso(),
  note?: string
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;
  const target = current[idx];
  const m = calculateLoanMetrics(target, actionDate);
  if (m.netInterestDue <= 0) return target;

  const capAmt = round2(m.netInterestDue);
  const capRecord: InterestLoanPrincipalAddition = {
    id: `badli_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    loanId,
    date: actionDate,
    amount: capAmt,
    isBahiBadli: true,
    interestCapitalized: capAmt,
    note: note?.trim() || 'Bahi Badli · Interest capitalized into Principal',
    createdAt: new Date().toISOString(),
  };

  const draft: InterestLoan = {
    ...target,
    principalAdditions: [...(target.principalAdditions || []), capRecord],
    updatedAt: new Date().toISOString(),
  };
  const nextMetrics = calculateLoanMetrics(draft, actionDate);
  const updated: InterestLoan = {
    ...draft,
    currentPrincipal: nextMetrics.currentPrincipal,
  };
  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

/**
 * Pure waterfall helper allocating a lump-sum payment across multiple loans of one person
 * ordered by highest effective monthly interest rate first.
 */
export function applyCascadingPaymentToLoansList(
  loans: InterestLoan[],
  personKey: string,
  businessId: string,
  payload: {
    amount: number;
    direction?: LoanDirection;
    allocation?: PaymentAllocation;
    paymentDate?: string;
    note?: string;
  }
): {
  nextLoans: InterestLoan[];
  appliedBreakdown: Array<{ loanId: string; amountApplied: number; remainingDue: number }>;
  unappliedSurplus: number;
} {
  const paymentDate = payload.paymentDate || getTodayIso();
  const allocation: PaymentAllocation = payload.allocation || 'interest-first';
  let remainingPayment = Math.max(0, Number(payload.amount) || 0);
  const normalizedPerson = personKey.trim().toLowerCase();

  const matchingIndices = loans
    .map((loan, idx) => ({ loan, idx, metrics: calculateLoanMetrics(loan, paymentDate) }))
    .filter(
      ({ loan, metrics }) =>
        loan.businessId === businessId &&
        loan.personName.trim().toLowerCase() === normalizedPerson &&
        (!payload.direction || loan.direction === payload.direction) &&
        !metrics.isSettled &&
        metrics.totalDue > 0
    )
    .sort((a, b) => {
      const rA = getMonthlyEquivalentRate(a.metrics.activeRatePct, a.metrics.activeRatePeriod);
      const rB = getMonthlyEquivalentRate(b.metrics.activeRatePct, b.metrics.activeRatePeriod);
      return rB - rA;
    });

  const nextLoans = [...loans];
  const appliedBreakdown: Array<{ loanId: string; amountApplied: number; remainingDue: number }> = [];

  for (const item of matchingIndices) {
    if (remainingPayment <= 0) break;
    const maxPayable =
      allocation === 'principal-only'
        ? item.metrics.currentPrincipal
        : allocation === 'interest-only'
          ? item.metrics.netInterestDue
          : item.metrics.totalDue;
    const applyAmt = round2(Math.min(remainingPayment, maxPayable));
    if (applyAmt <= 0) continue;

    const updatedLoan = applyPaymentToLoanObject(item.loan, {
      amount: applyAmt,
      allocation,
      paymentDate,
      note: payload.note || 'Multi-loan waterfall payment',
    });
    nextLoans[item.idx] = updatedLoan;
    const postMetrics = calculateLoanMetrics(updatedLoan, paymentDate);
    appliedBreakdown.push({
      loanId: item.loan.id,
      amountApplied: applyAmt,
      remainingDue: postMetrics.totalDue,
    });
    remainingPayment = round2(Math.max(0, remainingPayment - applyAmt));
  }

  return { nextLoans, appliedBreakdown, unappliedSurplus: remainingPayment };
}

export function recordCascadingPersonPayment(
  personKey: string,
  businessId: string,
  payload: {
    amount: number;
    direction?: LoanDirection;
    allocation?: PaymentAllocation;
    paymentDate?: string;
    note?: string;
  }
) {
  const current = loadInterestLoans();
  const res = applyCascadingPaymentToLoansList(current, personKey, businessId, payload);
  if (res.appliedBreakdown.length > 0) {
    saveInterestLoans(res.nextLoans);
  }
  return res;
}

export function updateInterestLoanDetails(
  loanId: string,
  patch: Partial<
    Pick<
      InterestLoan,
      | 'personPhone'
      | 'dueDate'
      | 'note'
      | 'dayCountConvention'
      | 'includeStartDay'
      | 'minimumInterestDays'
      | 'reminderDayOfMonth'
      | 'girviCollateral'
    >
  >
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;
  const updated: InterestLoan = {
    ...current[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

export function deleteInterestLoan(loanId: string): void {
  const current = loadInterestLoans();
  const filtered = current.filter((l) => l.id !== loanId);
  saveInterestLoans(filtered);
}
