'use client';

import { formatExactINR } from './i18n';
import {
  actualDaysBetweenIso,
  addDaysIso,
  addMonthsClampedIso,
  calculateLoanWithEngine,
  computeStandardEmiPaise,
  evaluateEmiSchedule,
  formatPaiseToExactInr,
  formatSliceDurationHonest,
  getLocalTodayIso,
  getWholeCalendarMonthsAndDays,
  normalizeDayCountMode,
  paiseToNumber,
  toPaiseBig,
  verifyLoanWithShadowCheck,
  type EngineCompoundCycle,
  type EngineCompoundSettlementOutcome,
  type EngineShadowCheckResult,
  type NormalizedDayCountMode,
} from './calcEngine';

export type InterestRatePeriod = 'month' | 'year';
export type InterestType = 'simple' | 'compound';
export type KhataType = 'no_interest' | 'simple' | 'compound' | 'installment';
export type RateInputMode = 'saikda_month' | 'pct_month' | 'pct_day' | 'pct_year';
export type InstallmentFrequency = 'daily' | 'weekly' | 'monthly';
export type InstallmentStatus = 'upcoming' | 'partial' | 'paid' | 'overdue' | 'settled';
export type RoundingMode = 'exact_paise' | 'nearest_rupee';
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
  entryGroupId?: string;
  reversedAt?: string;
  reversalReason?: string;
  createdAt: string;
}

export interface InterestLoanPrincipalAddition {
  id: string;
  loanId: string;
  date: string; // 'YYYY-MM-DD'
  amount: number;
  note?: string;
  entryGroupId?: string;
  isBahiBadli?: boolean;
  interestCapitalized?: number;
  reversedAt?: string;
  reversalReason?: string;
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
  reversedAt?: string;
  reversalReason?: string;
  createdAt: string;
}

export interface InterestPausePeriod {
  id: string;
  pausedFrom: string; // 'YYYY-MM-DD'
  resumedOn?: string; // 'YYYY-MM-DD'
  note?: string;
}

export type InterestWaiverCategory = 'kati' | 'dharmada' | 'bad_debt' | 'discount';
export type DayCountConvention = 'calendar' | 'actual_30' | 'mahajani_30' | 'actual_365';
export type GirviCollateral = InterestGirviCollateral;

export interface InterestWaiver {
  id: string;
  date: string; // 'YYYY-MM-DD'
  waivedInterest: number;
  waivedPrincipal: number;
  totalWaived: number;
  waiverCategory?: InterestWaiverCategory;
  note?: string;
  reversedAt?: string;
  reversalReason?: string;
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

export interface InstallmentConfig {
  frequency: InstallmentFrequency;
  count: number;
  installmentAmount: number;
  startDate?: string; // first due date; defaults to 1 period after loan startDate
  autoComputed?: boolean;
}

export interface InstallmentItem {
  sequence: number;
  dueDate: string;
  expectedAmount: number;
  principalComponent: number;
  interestComponent: number;
  remainingBalanceAfter: number;
  paidAmount: number;
  remainingAmount: number;
  status: InstallmentStatus;
}

export interface InstallmentSummary {
  config: InstallmentConfig;
  items: InstallmentItem[];
  totalExpected: number;
  totalInterestExpected: number;
  totalPaid: number;
  paidCount: number;
  partialCount: number;
  overdueCount: number;
  upcomingCount: number;
  nextDueDate?: string;
  nextDueAmount: number;
}

export interface ReversedLedgerEvent {
  id: string;
  eventId: string;
  eventType: 'payment' | 'topup' | 'capitalized' | 'waiver' | 'rate_change' | 'settlement_reopen';
  reversedAt: string;
  reason?: string;
}

export interface InterestLoan {
  id: string;
  businessId: string;
  personName: string;
  personPhone?: string;
  direction: LoanDirection;
  khataType?: KhataType;
  rateInputMode?: RateInputMode;
  principal: number; // initial principal on startDate
  currentPrincipal: number; // latest principal balance
  ratePct: number; // initial rate e.g. 2 for 2%
  ratePeriod: InterestRatePeriod; // 'month' | 'year'
  interestType: InterestType; // 'simple' | 'compound'
  compoundFrequency?: CompoundFrequency; // 'monthly' | 'quarterly' | 'half-yearly' | 'yearly'
  dayCountConvention?: DayCountConvention;
  includeStartDay?: boolean;
  includeEndDay?: boolean;
  roundingMode?: RoundingMode;
  minimumInterestDays?: number;
  reminderDayOfMonth?: number;
  installmentConfig?: InstallmentConfig;
  girviCollateral?: InterestGirviCollateral;
  startDate: string; // 'YYYY-MM-DD'
  dueDate?: string; // 'YYYY-MM-DD'
  isPaused: boolean;
  pausedAt?: string; // 'YYYY-MM-DD'
  accruedInterestPaused?: number;
  pausePeriods?: InterestPausePeriod[];
  rateRevisions?: InterestRateRevision[];
  waivers?: InterestWaiver[];
  reversedEvents?: ReversedLedgerEvent[];
  settledAt?: string; // 'YYYY-MM-DD' when settled/closed cleanly
  isBahiBadli?: boolean;
  entryGroupId?: string;
  reversedAt?: string;
  reversalReason?: string;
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
  actualDays?: number;
  timeNum?: number;
  timeDen?: number;
  timeDecimalStr?: string;
  timeFractionLabel?: string;
  principal: number;
  compoundedBase?: number;
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  interestType: InterestType;
  compoundFrequency?: CompoundFrequency;
  dayCountMode?: NormalizedDayCountMode;
  isPaused: boolean;
  isCompoundRollover?: boolean;
  isFloorSlice?: boolean;
  formulaText?: string;
  interestAccrued: number;
}

export interface LoanMetrics {
  khataType: KhataType;
  dayCountMode: NormalizedDayCountMode;
  daysElapsed: number;
  activeDays: number;
  humanDurationEn: string;
  humanDurationHi: string;
  shortDurationEn: string;
  shortDurationHi: string;
  dailyRate: number; // ₹ per day right now
  accruedInterest: number;
  totalPaid: number;
  totalInterestPaid: number;
  totalPrincipalPaid: number;
  totalWaived: number;
  totalOverpayment: number;
  netInterestDue: number;
  currentPrincipal: number;
  rawTotalDue: number;
  roundingAdjustment: number;
  totalDue: number; // currentPrincipal + netInterestDue (+ roundingAdjustment if nearest_rupee)
  isOverdue: boolean;
  isPausedNow: boolean;
  isSettled: boolean;
  activeRatePct: number;
  activeRatePeriod: InterestRatePeriod;
  activeInterestType: InterestType;
  activeCompoundFrequency: CompoundFrequency;
  nextCompoundDate?: string;
  proofEquation: string;
  installmentSummary?: InstallmentSummary;
  slices: DateSliceBreakdown[];
  compoundCycles: EngineCompoundCycle[];
  shadowCheck: EngineShadowCheckResult;
}

export interface InterestPortfolioSummary {
  totalPrincipal: number;
  totalLiveInterest: number;
  totalPaidInterest: number;
  givenPaidInterest: number;
  takenPaidInterest: number;
  totalDailyRate: number;
  totalDue: number;
  dueTodayCount: number;
  dueTodayAmount: number;
  overdueAmount: number;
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
  installmentCount: number;
  noInterestCount: number;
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
  netDue: number;
  netDirection: 'given' | 'taken' | 'settled';
  activeCount: number;
  overdueCount: number;
  hasInstallment: boolean;
  isAllPaused: boolean;
  isAllSettled: boolean;
  highestRateLoanId: string;
  hasMixedRates: boolean;
  rateSummaryLabelEn: string;
  rateSummaryLabelHi: string;
  roundingAdjustment: number;
  totalOverpayment: number;
  shadowMismatchCount: number;
  shadowMismatchDetails: string[];
  hasAnyCompoundLoan: boolean;
  allLoansCompound: boolean;
  latestCompoundEvent?: {
    loanId: string;
    loanNumber: number;
    date: string;
    cycleIndex: number;
    amountCapitalized: number;
    settlementOutcome: EngineCompoundSettlementOutcome;
  };
  nextCompoundDate?: string;
  proofEquation: string;
}

export type PassbookEventType =
  | 'loan_start'
  | 'topup'
  | 'capitalized'
  | 'compound_auto'
  | 'payment'
  | 'rate_change'
  | 'pause'
  | 'resume'
  | 'waiver';

export interface PartyPassbookEntry {
  id: string;
  entryGroupId?: string;
  loanId: string;
  loanNumber: number;
  direction: LoanDirection;
  entrySide: 'gave' | 'got' | 'system';
  date: string;
  type: PassbookEventType;
  amount: number;
  interestPart?: number;
  principalPart?: number;
  ratePct?: number;
  ratePeriod?: InterestRatePeriod;
  interestType?: InterestType;
  compoundFrequency?: CompoundFrequency;
  dayCountConvention?: DayCountConvention;
  durationDaysToRef?: number;
  note?: string;
  compoundCycleMeta?: {
    cycleIndex: number;
    startDate: string;
    endDate: string;
    principalBefore: number;
    interestEarned: number;
    interestPaidInCycle: number;
    interestCapitalized: number;
    principalPaidInCycle: number;
    principalAfter: number;
    settlementOutcome: EngineCompoundSettlementOutcome;
    frequency: CompoundFrequency;
  };
  isReversed?: boolean;
  reversedAt?: string;
  reversalReason?: string;
  reversible?: boolean;
  runningNetPrincipal: number;
}

export interface CalculationStepItem {
  index: number;
  groupId: string;
  loanId: string;
  date: string;
  entrySide: 'gave' | 'got' | 'adjust';
  title: string;
  amount: number;
  principalAmount: number;
  interestAmount: number;
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  interestType: InterestType;
  dayCountConvention: DayCountConvention;
  khataType: KhataType;
  fromDate: string;
  toDate: string;
  months: number;
  days: number;
  totalDays: number;
  durationLabel: string;
  timeMonths: number;
  timeDecimalStr: string;
  timeFormulaLabel: string;
  interestOnPrincipal: number;
  formulaLine: string;
  totalInterestImpact: number;
  effectiveAmount: number;
  principalDelta: number;
  interestDelta: number;
  isCompoundRollover?: boolean;
  isPaused?: boolean;
  note?: string;
}

export interface PartyCalculationBreakdown {
  personName: string;
  refDateIso: string;
  primaryRatePct: number;
  primaryRatePeriod: InterestRatePeriod;
  primaryInterestType: InterestType;
  primaryDayCountConvention: DayCountConvention;
  hasMixedRates: boolean;
  rateSummaryLabel: string;
  dayCountRuleLabel: string;
  formulaHeadline: string;
  steps: CalculationStepItem[];
  principalTerms: number[];
  interestTerms: number[];
  netPrincipalPending: number; // + = you'll get, - = you'll give
  netInterestPending: number;  // + = you'll get, - = you'll give
  roundingAdjustment: number;
  totalOverpayment: number;
  netTotalPending: number;     // + = you'll get, - = you'll give
  totalYouGave: number;
  totalYouGot: number;
  netInterestCostOrEarned: number;
  proofEquation: string;
  compoundCycles: Array<EngineCompoundCycle & { loanId: string }>;
  shadowMismatchCount: number;
  shadowMismatchDetails: string[];
}

export interface PortfolioDueReminder {
  loan: InterestLoan;
  metrics: LoanMetrics;
  reasonType: 'overdue_due_date' | 'due_today' | 'installment_overdue' | 'installment_upcoming' | 'monthly_reminder';
  dueDateIso: string;
  dueAmount: number;
  urgency: 'high' | 'medium';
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
  const mUtc = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dUtc = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${mUtc}-${dUtc}`;
}

export function addDaysToIso(isoDate: string, days: number): string {
  return addDaysIso(isoDate || getTodayIso(), days);
}

export function addMonthsToIso(isoDate: string, months: number): string {
  return addMonthsClampedIso(isoDate || getTodayIso(), months);
}

export function getTodayIso(): string {
  return getLocalTodayIso();
}

function toPaise(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Number(toPaiseBig(n));
}

function round2(n: number): number {
  return paiseToNumber(toPaiseBig(n));
}

export function getDayCountRuleLabel(
  convention?: DayCountConvention | NormalizedDayCountMode,
  hi = false
): string {
  const mode = normalizeDayCountMode(convention);
  if (mode === 'mahajani_30') {
    return hi ? 'महाजनी (पूरे महीने + दिन/30)' : 'Mahajani (Months + Days/30)';
  }
  if (mode === 'actual_365') {
    return hi ? 'असली दिन / 365' : 'Actual / 365';
  }
  return hi ? 'असली दिन / 30' : 'Actual days / 30';
}

export function resolveKhataType(loan: Pick<InterestLoan, 'khataType' | 'interestType' | 'ratePct' | 'installmentConfig'>): KhataType {
  if (loan.khataType) return loan.khataType;
  if (loan.installmentConfig) return 'installment';
  if ((Number(loan.ratePct) || 0) <= 0) return 'no_interest';
  return loan.interestType === 'compound' ? 'compound' : 'simple';
}

export function getKhataTypeLabel(khataType: KhataType, hi = false): string {
  switch (khataType) {
    case 'no_interest':
      return hi ? 'बिना ब्याज' : 'No Interest';
    case 'compound':
      return hi ? 'चक्रवृद्धि' : 'Compound';
    case 'installment':
      return hi ? 'किस्त खाता' : 'Installment';
    case 'simple':
    default:
      return hi ? 'सरल ब्याज' : 'Simple';
  }
}

/**
 * Formats honest human-readable duration matching the real day-count rule:
 * - Mahajani ('mahajani_30'): "3 months 14 days" / "3m 14d"
 * - Actual days ('calendar' / 'actual_30' / 'actual_365'): "104 days" / "104d" (NEVER "3m 14d")
 */
export function formatHumanDuration(
  startDate: string,
  endDate: string,
  convention: DayCountConvention = 'calendar',
  hi = false
): { months: number; days: number; totalDays: number; label: string; shortLabel: string } {
  const actual = actualDaysBetweenIso(startDate, endDate);
  if (actual <= 0) {
    return {
      months: 0,
      days: 0,
      totalDays: 0,
      label: hi ? 'आज (0 दिन)' : 'Today (0d)',
      shortLabel: hi ? '0 दि' : '0d',
    };
  }
  const mode = normalizeDayCountMode(convention);
  const res = formatSliceDurationHonest(mode, startDate, endDate, 0, hi);
  return {
    months: res.months,
    days: res.remDays,
    totalDays: res.timeNum,
    label: hi ? res.durationHi : res.durationEn,
    shortLabel: hi ? res.shortHi : res.shortEn,
  };
}

/**
 * Delegates Installment (EMI) reducing-balance schedule evaluation strictly to calcEngine.ts.
 */
export function evaluateInstallmentSchedule(
  loan: InterestLoan,
  refDateIso = getTodayIso(),
  isSettledOverride = false
): InstallmentSummary | undefined {
  const res = evaluateEmiSchedule(loan, refDateIso, isSettledOverride);
  if (!res) return undefined;
  return {
    config: res.config,
    items: res.items,
    totalExpected: res.totalExpected,
    totalInterestExpected: res.totalInterestExpected,
    totalPaid: res.totalPaid,
    paidCount: res.paidCount,
    partialCount: res.partialCount,
    overdueCount: res.overdueCount,
    upcomingCount: res.upcomingCount,
    nextDueDate: res.nextDueDate,
    nextDueAmount: res.nextDueAmount,
  };
}

/**
 * Computes standard reducing-balance EMI using calcEngine.ts (zero duplicated math).
 */
export { computeStandardEmiPaise };

/**
 * Builds crisp UPI intent link when business UPI ID is configured.
 */
export function buildUpiPaymentLink(params: {
  upiId?: string;
  payeeName: string;
  amount: number;
  note?: string;
}): string | null {
  const cleanUpi = String(params.upiId || '').trim();
  if (!cleanUpi || !cleanUpi.includes('@') || params.amount <= 0) return null;
  const amt = round2(params.amount).toFixed(2);
  const pn = encodeURIComponent((params.payeeName || 'Ucred').slice(0, 40));
  const tn = encodeURIComponent((params.note || 'Byaj Khata Settlement').slice(0, 50));
  return `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${pn}&am=${amt}&cu=INR&tn=${tn}`;
}

/**
 * Mahajani (months + leftover days/30, month-end clamped) day equivalent via calcEngine.ts.
 */
export function computeMahajaniDayEquivalent(fromMs: number, toMs: number): number {
  if (toMs <= fromMs) return 0;
  const fromIso = msToIsoDay(fromMs);
  const toIso = msToIsoDay(toMs);
  const cal = getWholeCalendarMonthsAndDays(fromIso, toIso);
  return Math.max(0, cal.months * 30 + cal.remDays);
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
export function dailyRateToMonthlyRate(dailyRatePct: number): number {
  if (!Number.isFinite(dailyRatePct) || dailyRatePct <= 0) return 0;
  return Math.round(dailyRatePct * 30 * 10000) / 10000;
}

export function monthlyRateToDailyRate(monthlyRatePct: number): number {
  if (!Number.isFinite(monthlyRatePct) || monthlyRatePct <= 0) return 0;
  return Math.round((monthlyRatePct / 30) * 10000) / 10000;
}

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
  hi = false,
  rateInputMode?: RateInputMode
): string {
  if (rateInputMode === 'pct_day' && ratePeriod === 'month') {
    const dailyPct = monthlyRateToDailyRate(ratePct);
    const cleanDaily = Number.isInteger(dailyPct) ? String(dailyPct) : String(dailyPct);
    const cleanMo = Number.isInteger(ratePct) ? String(ratePct) : String(round2(ratePct));
    return hi
      ? `${cleanDaily}%/दिन (${cleanMo}%/माह)`
      : `${cleanDaily}%/day (${cleanMo}%/mo)`;
  }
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
  hi = false,
  rateInputMode?: RateInputMode
): string {
  if (rateInputMode === 'pct_day' && ratePeriod === 'month') {
    const dailyPct = monthlyRateToDailyRate(ratePct);
    const cleanDaily = Number.isInteger(dailyPct) ? String(dailyPct) : String(dailyPct);
    const cleanMo = Number.isInteger(ratePct) ? String(ratePct) : String(round2(ratePct));
    return hi ? `${cleanDaily}%/दिन · ${cleanMo}%/माह` : `${cleanDaily}%/day (${cleanMo}%/mo)`;
  }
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
 * Single Source of Truth Financial Metrics via calcEngine.ts + independent day-by-day shadow verification.
 */
export function calculateLoanMetrics(
  loan: InterestLoan,
  refDateIso = getTodayIso()
): LoanMetrics {
  const engineRes = calculateLoanWithEngine(loan, refDateIso);
  const shadowCheck = verifyLoanWithShadowCheck(loan, refDateIso, engineRes);

  const slices: DateSliceBreakdown[] = engineRes.slices.map((s) => ({
    fromDate: s.fromDate,
    toDate: s.toDate,
    days: s.days,
    actualDays: s.actualDays,
    timeNum: s.timeNum,
    timeDen: s.timeDen,
    timeDecimalStr: s.timeDecimalStr,
    timeFractionLabel: s.timeFractionLabel,
    principal: s.principal,
    compoundedBase: s.compoundedBase,
    ratePct: s.ratePct,
    ratePeriod: s.ratePeriod,
    interestType: s.interestType,
    compoundFrequency: s.compoundFrequency,
    dayCountMode: s.dayCountMode,
    isPaused: s.isPaused,
    isCompoundRollover: s.isCompoundRollover,
    isFloorSlice: s.isFloorSlice,
    formulaText: s.formulaText,
    interestAccrued: s.interestAccrued,
  }));

  return {
    khataType: engineRes.khataType,
    dayCountMode: engineRes.dayCountMode,
    daysElapsed: engineRes.daysElapsed,
    activeDays: engineRes.activeDays,
    humanDurationEn: engineRes.humanDurationEn,
    humanDurationHi: engineRes.humanDurationHi,
    shortDurationEn: engineRes.shortDurationEn,
    shortDurationHi: engineRes.shortDurationHi,
    dailyRate: engineRes.dailyRate,
    accruedInterest: engineRes.accruedInterest,
    totalPaid: engineRes.totalPaid,
    totalInterestPaid: engineRes.totalInterestPaid,
    totalPrincipalPaid: engineRes.totalPrincipalPaid,
    totalWaived: engineRes.totalWaived,
    totalOverpayment: engineRes.totalOverpayment,
    netInterestDue: engineRes.netInterestDue,
    currentPrincipal: engineRes.currentPrincipal,
    rawTotalDue: engineRes.rawTotalDue,
    roundingAdjustment: engineRes.roundingAdjustment,
    totalDue: engineRes.totalDue,
    isOverdue: engineRes.isOverdue,
    isPausedNow: engineRes.isPausedNow,
    isSettled: engineRes.isSettled,
    activeRatePct: engineRes.activeRatePct,
    activeRatePeriod: engineRes.activeRatePeriod,
    activeInterestType: engineRes.activeInterestType,
    activeCompoundFrequency: engineRes.activeCompoundFrequency,
    nextCompoundDate: engineRes.nextCompoundDate,
    proofEquation: engineRes.proofEquation,
    installmentSummary: engineRes.installmentSummary,
    slices,
    compoundCycles: engineRes.compoundCycles,
    shadowCheck,
  };
}

/**
 * Groups all loans belonging to the same person, detecting Mixed rates cleanly across loans.
 */
export function groupLoansByPerson(
  loans: InterestLoan[],
  refDateIso = getTodayIso()
): PersonLoanGroup[] {
  const activeInputLoans = loans.filter((l) => !l.reversedAt);
  const map = new Map<string, InterestLoan[]>();
  for (const loan of activeInputLoans) {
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

    let totalPrincipalPaise = BigInt(0);
    let totalLiveInterestPaise = BigInt(0);
    let totalDuePaise = BigInt(0);
    let totalDailyRatePaise = BigInt(0);
    let givenPrincipalPaise = BigInt(0);
    let givenInterestPaise = BigInt(0);
    let givenDailyRatePaise = BigInt(0);
    let givenDuePaise = BigInt(0);
    let takenPrincipalPaise = BigInt(0);
    let takenInterestPaise = BigInt(0);
    let takenDailyRatePaise = BigInt(0);
    let takenDuePaise = BigInt(0);
    let roundingAdjPaise = BigInt(0);
    let totalOverpaymentPaise = BigInt(0);
    let netAccruedSignedPaise = BigInt(0);
    let netOrigPrinSignedPaise = BigInt(0);
    let netPaidSignedPaise = BigInt(0);
    let netWaivedSignedPaise = BigInt(0);
    let activeCount = 0;
    let overdueCount = 0;
    let shadowMismatchCount = 0;
    const shadowMismatchDetails: string[] = [];
    let phone: string | undefined;

    for (const item of enriched) {
      if (!phone && item.loan.personPhone) phone = item.loan.personPhone;
      const m = item.metrics;
      const pP = toPaiseBig(m.currentPrincipal);
      const iP = toPaiseBig(m.netInterestDue);
      const dP = toPaiseBig(m.totalDue);
      const drP = toPaiseBig(m.dailyRate);
      const rAdj = toPaiseBig(m.roundingAdjustment);
      const ovP = toPaiseBig(m.totalOverpayment);

      totalPrincipalPaise += pP;
      totalLiveInterestPaise += iP;
      totalDuePaise += dP;
      totalDailyRatePaise += drP;
      roundingAdjPaise += rAdj;
      totalOverpaymentPaise += ovP;

      const sign = item.loan.direction === 'given' ? BigInt(1) : BigInt(-1);
      const loanOrigPlusTopup = toPaiseBig(item.loan.principal) +
        (item.loan.principalAdditions || [])
          .filter((a) => !a.reversedAt && !a.isBahiBadli && a.date <= refDateIso)
          .reduce((s, a) => s + toPaiseBig(a.amount), BigInt(0));
      netOrigPrinSignedPaise += sign * loanOrigPlusTopup;
      netAccruedSignedPaise += sign * toPaiseBig(m.accruedInterest);
      netPaidSignedPaise += sign * toPaiseBig(m.totalPaid);
      netWaivedSignedPaise += sign * toPaiseBig(m.totalWaived);

      if (!m.isSettled) activeCount++;
      if (m.isOverdue) overdueCount++;
      if (!m.shadowCheck.matched) {
        shadowMismatchCount++;
        if (m.shadowCheck.diffDetails) shadowMismatchDetails.push(m.shadowCheck.diffDetails);
      }

      if (item.loan.direction === 'given') {
        givenPrincipalPaise += pP;
        givenInterestPaise += iP;
        givenDailyRatePaise += drP;
        givenDuePaise += dP;
      } else {
        takenPrincipalPaise += pP;
        takenInterestPaise += iP;
        takenDailyRatePaise += drP;
        takenDuePaise += dP;
      }
    }

    const activeItems = enriched.filter((e) => !e.metrics.isSettled);
    const highestRateLoanId = activeItems[0]?.loan.id || enriched[0]?.loan.id || '';

    // Mixed rates detection across party's loans
    const rateCheckPool = activeItems.length >= 2 ? activeItems : enriched;
    const rateSignatures = new Set(
      rateCheckPool.map(({ metrics }) =>
        metrics.khataType === 'no_interest'
          ? `no_interest|0`
          : `${metrics.khataType}|${metrics.activeRatePct}|${metrics.activeRatePeriod}|${metrics.activeInterestType}|${metrics.dayCountMode}`
      )
    );
    const hasMixedRates = rateSignatures.size > 1;
    const leadItem = activeItems[0] || enriched[0];
    const rateSummaryLabelEn = hasMixedRates
      ? 'Mixed rates'
      : leadItem?.metrics.khataType === 'no_interest' || (leadItem?.metrics.activeRatePct ?? 0) === 0
        ? '0% Free'
        : formatSaikdaRate(
            leadItem.metrics.activeRatePct,
            leadItem.metrics.activeRatePeriod,
            false,
            leadItem.loan.rateInputMode
          );
    const rateSummaryLabelHi = hasMixedRates
      ? 'अलग-अलग दरें · Mixed rates'
      : leadItem?.metrics.khataType === 'no_interest' || (leadItem?.metrics.activeRatePct ?? 0) === 0
        ? 'बिना ब्याज (0%)'
        : formatSaikdaRate(
            leadItem.metrics.activeRatePct,
            leadItem.metrics.activeRatePeriod,
            true,
            leadItem.loan.rateInputMode
          );

    const netDuePaise = givenDuePaise - takenDuePaise;
    const netDue = paiseToNumber(netDuePaise);

    const pAbs = formatPaiseToExactInr(netOrigPrinSignedPaise < BigInt(0) ? -netOrigPrinSignedPaise : netOrigPrinSignedPaise);
    const iAbs = formatPaiseToExactInr(netAccruedSignedPaise < BigInt(0) ? -netAccruedSignedPaise : netAccruedSignedPaise);
    const payAbs = formatPaiseToExactInr(netPaidSignedPaise < BigInt(0) ? -netPaidSignedPaise : netPaidSignedPaise);
    const balAbs = formatPaiseToExactInr(netDuePaise < BigInt(0) ? -netDuePaise : netDuePaise);
    const dirTag = netDuePaise < BigInt(0) ? ' (Payable)' : '';
    const proofParts: string[] = [
      `Principal ${pAbs}`,
      `+ Interest ${iAbs}`,
      `- Payments ${payAbs}`,
    ];
    if (netWaivedSignedPaise !== BigInt(0)) {
      proofParts.push(
        `- Waivers ${formatPaiseToExactInr(netWaivedSignedPaise < BigInt(0) ? -netWaivedSignedPaise : netWaivedSignedPaise)}`
      );
    }
    if (roundingAdjPaise !== BigInt(0)) {
      const signR = roundingAdjPaise > BigInt(0) ? '+' : '-';
      proofParts.push(
        `${signR} Rounding ${formatPaiseToExactInr(roundingAdjPaise > BigInt(0) ? roundingAdjPaise : -roundingAdjPaise)}`
      );
    }
    const proofEquation =
      enriched.length === 1
        ? enriched[0].metrics.proofEquation
        : `${proofParts.join(' ')} = Balance ${balAbs}${dirTag}`;

    const completedCompoundEvents: Array<{
      loanId: string;
      loanNumber: number;
      date: string;
      cycleIndex: number;
      amountCapitalized: number;
      settlementOutcome: EngineCompoundSettlementOutcome;
    }> = [];
    const upcomingCompoundDates: string[] = [];

    enriched.forEach(({ loan, metrics }, idx) => {
      if (metrics.nextCompoundDate && !metrics.isSettled) {
        upcomingCompoundDates.push(metrics.nextCompoundDate);
      }
      for (const cyc of metrics.compoundCycles) {
        if (!cyc.isCompleted) continue;
        completedCompoundEvents.push({
          loanId: loan.id,
          loanNumber: idx + 1,
          date: cyc.endDate,
          cycleIndex: cyc.cycleIndex,
          amountCapitalized: cyc.interestCapitalized,
          settlementOutcome: cyc.settlementOutcome,
        });
      }
    });

    completedCompoundEvents.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.cycleIndex - a.cycleIndex;
    });
    upcomingCompoundDates.sort((a, b) => a.localeCompare(b));

    const hasAnyCompoundLoan = enriched.some(
      (e) =>
        e.metrics.activeInterestType === 'compound' ||
        e.metrics.compoundCycles.some((c) => c.isCompleted)
    );
    const allLoansCompound =
      activeItems.length > 0 && activeItems.every((e) => e.metrics.activeInterestType === 'compound');

    groups.push({
      personKey,
      personName: enriched[0].loan.personName,
      personPhone: phone,
      loans: enriched,
      totalPrincipal: paiseToNumber(totalPrincipalPaise),
      totalLiveInterest: paiseToNumber(totalLiveInterestPaise),
      totalDue: paiseToNumber(totalDuePaise),
      totalDailyRate: paiseToNumber(totalDailyRatePaise),
      givenPrincipal: paiseToNumber(givenPrincipalPaise),
      givenInterest: paiseToNumber(givenInterestPaise),
      givenDailyRate: paiseToNumber(givenDailyRatePaise),
      givenDue: paiseToNumber(givenDuePaise),
      takenPrincipal: paiseToNumber(takenPrincipalPaise),
      takenInterest: paiseToNumber(takenInterestPaise),
      takenDailyRate: paiseToNumber(takenDailyRatePaise),
      takenDue: paiseToNumber(takenDuePaise),
      netDue,
      netDirection: netDue > 0.005 ? 'given' : netDue < -0.005 ? 'taken' : 'settled',
      activeCount,
      overdueCount,
      hasInstallment: enriched.some((e) => e.metrics.khataType === 'installment'),
      isAllPaused: activeItems.length > 0 && activeItems.every((e) => e.metrics.isPausedNow),
      isAllSettled: activeItems.length === 0,
      highestRateLoanId,
      hasMixedRates,
      rateSummaryLabelEn,
      rateSummaryLabelHi,
      roundingAdjustment: paiseToNumber(roundingAdjPaise),
      totalOverpayment: paiseToNumber(totalOverpaymentPaise),
      shadowMismatchCount,
      shadowMismatchDetails,
      hasAnyCompoundLoan,
      allLoansCompound,
      latestCompoundEvent: completedCompoundEvents[0],
      nextCompoundDate: upcomingCompoundDates[0],
      proofEquation,
    });
  }

  return groups;
}

/**
 * Builds a unified chronological passbook statement across all loans of a party up to refDateIso.
 * Collapses multi-leg settlement + flip entries sharing an `entryGroupId` into a single intuitive
 * "You Gave / You Got" passbook row, and marks reversed entries cleanly.
 */
export function buildPartyPassbookEntries(
  loans: InterestLoan[],
  refDateIso = getTodayIso(),
  options?: { includeReversed?: boolean }
): PartyPassbookEntry[] {
  const includeReversed = Boolean(options?.includeReversed);

  interface RawEvent extends Omit<PartyPassbookEntry, 'runningNetPrincipal'> {
    sortOrder: number;
    principalDelta: number;
    timestampRank: string;
  }

  const rawEvents: RawEvent[] = [];

  loans.forEach((loan, idx) => {
    if (loan.reversedAt && !includeReversed) return;
    const loanNumber = idx + 1;
    const sign = loan.direction === 'given' ? 1 : -1;
    const loanIsReversed = Boolean(loan.reversedAt);
    const conv: DayCountConvention = loan.dayCountConvention || 'calendar';

    if (loan.startDate <= refDateIso) {
      rawEvents.push({
        id: `start_${loan.id}`,
        entryGroupId: loan.entryGroupId,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        entrySide: loan.direction === 'given' ? 'gave' : 'got',
        date: loan.startDate,
        type: 'loan_start',
        amount: loan.principal,
        principalPart: loan.principal,
        interestPart: 0,
        ratePct: loan.ratePct,
        ratePeriod: loan.ratePeriod,
        interestType: loan.interestType,
        compoundFrequency: loan.compoundFrequency,
        dayCountConvention: conv,
        note: loan.note,
        isReversed: loanIsReversed,
        reversedAt: loan.reversedAt,
        reversalReason: loan.reversalReason,
        reversible: Boolean(loan.entryGroupId) && !loanIsReversed,
        sortOrder: 0,
        principalDelta: loanIsReversed ? 0 : sign * loan.principal,
        timestampRank: loan.createdAt || loan.startDate,
      });
    }

    for (const a of loan.principalAdditions || []) {
      if (a.date > refDateIso) continue;
      const isRev = loanIsReversed || Boolean(a.reversedAt);
      if (isRev && !includeReversed) continue;
      rawEvents.push({
        id: a.id,
        entryGroupId: a.entryGroupId,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        entrySide: a.isBahiBadli
          ? 'system'
          : loan.direction === 'given'
            ? 'gave'
            : 'got',
        date: a.date,
        type: a.isBahiBadli ? 'capitalized' : 'topup',
        amount: a.amount,
        principalPart: a.amount,
        interestPart: a.interestCapitalized || 0,
        interestType: loan.interestType,
        compoundFrequency: loan.compoundFrequency,
        dayCountConvention: conv,
        note: a.note,
        isReversed: isRev,
        reversedAt: a.reversedAt || loan.reversedAt,
        reversalReason: a.reversalReason || loan.reversalReason,
        reversible: !isRev,
        sortOrder: 1,
        principalDelta: isRev ? 0 : sign * a.amount,
        timestampRank: a.createdAt || a.date,
      });
    }

    for (const r of loan.rateRevisions || []) {
      if (r.effectiveDate > refDateIso) continue;
      const isRev = loanIsReversed || Boolean(r.reversedAt);
      if (isRev && !includeReversed) continue;
      rawEvents.push({
        id: r.id,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        entrySide: 'system',
        date: r.effectiveDate,
        type: 'rate_change',
        amount: 0,
        ratePct: r.ratePct,
        ratePeriod: r.ratePeriod,
        interestType: r.interestType,
        compoundFrequency: r.compoundFrequency,
        dayCountConvention: conv,
        note: r.note,
        isReversed: isRev,
        reversedAt: r.reversedAt || loan.reversedAt,
        reversalReason: r.reversalReason || loan.reversalReason,
        reversible: !isRev,
        sortOrder: 2,
        principalDelta: 0,
        timestampRank: r.createdAt || r.effectiveDate,
      });
    }

    for (const pp of loan.pausePeriods || []) {
      if (loanIsReversed) continue;
      if (pp.pausedFrom <= refDateIso) {
        rawEvents.push({
          id: `${pp.id}_pause`,
          loanId: loan.id,
          loanNumber,
          direction: loan.direction,
          entrySide: 'system',
          date: pp.pausedFrom,
          type: 'pause',
          amount: 0,
          dayCountConvention: conv,
          note: pp.note,
          reversible: false,
          sortOrder: 3,
          principalDelta: 0,
          timestampRank: pp.pausedFrom,
        });
      }
      if (pp.resumedOn && pp.resumedOn <= refDateIso) {
        rawEvents.push({
          id: `${pp.id}_resume`,
          loanId: loan.id,
          loanNumber,
          direction: loan.direction,
          entrySide: 'system',
          date: pp.resumedOn,
          type: 'resume',
          amount: 0,
          dayCountConvention: conv,
          note: pp.note,
          reversible: false,
          sortOrder: 4,
          principalDelta: 0,
          timestampRank: pp.resumedOn,
        });
      }
    }

    for (const p of loan.payments || []) {
      if (p.paymentDate > refDateIso) continue;
      const isRev = loanIsReversed || Boolean(p.reversedAt);
      if (isRev && !includeReversed) continue;
      rawEvents.push({
        id: p.id,
        entryGroupId: p.entryGroupId,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        entrySide: loan.direction === 'given' ? 'got' : 'gave',
        date: p.paymentDate,
        type: 'payment',
        amount: p.amount,
        interestPart: p.interestDeducted,
        principalPart: p.principalDeducted,
        interestType: loan.interestType,
        compoundFrequency: loan.compoundFrequency,
        dayCountConvention: conv,
        note: p.note,
        isReversed: isRev,
        reversedAt: p.reversedAt || loan.reversedAt,
        reversalReason: p.reversalReason || loan.reversalReason,
        reversible: !isRev,
        sortOrder: 5,
        principalDelta: isRev ? 0 : -sign * (p.principalDeducted || 0),
        timestampRank: p.createdAt || p.paymentDate,
      });
    }

    for (const w of loan.waivers || []) {
      if (w.date > refDateIso) continue;
      const isRev = loanIsReversed || Boolean(w.reversedAt);
      if (isRev && !includeReversed) continue;
      rawEvents.push({
        id: w.id,
        loanId: loan.id,
        loanNumber,
        direction: loan.direction,
        entrySide: loan.direction === 'given' ? 'got' : 'gave',
        date: w.date,
        type: 'waiver',
        amount: w.totalWaived,
        interestPart: w.waivedInterest,
        principalPart: w.waivedPrincipal,
        interestType: loan.interestType,
        compoundFrequency: loan.compoundFrequency,
        dayCountConvention: conv,
        note: w.note,
        isReversed: isRev,
        reversedAt: w.reversedAt || loan.reversedAt,
        reversalReason: w.reversalReason || loan.reversalReason,
        reversible: !isRev,
        sortOrder: 6,
        principalDelta: isRev ? 0 : -sign * (w.waivedPrincipal || 0),
        timestampRank: w.createdAt || w.date,
      });
    }

    // Strict Automatic Compound Rollover Passbook Entries on exact cycle settlement dates
    if (!loanIsReversed) {
      const engineRes = calculateLoanWithEngine(loan, refDateIso);
      for (const cyc of engineRes.compoundCycles) {
        if (!cyc.isCompleted || cyc.endDate > refDateIso) continue;
        rawEvents.push({
          id: `compound_${loan.id}_c${cyc.cycleIndex}_${cyc.endDate}`,
          loanId: loan.id,
          loanNumber,
          direction: loan.direction,
          entrySide: 'system',
          date: cyc.endDate,
          type: 'compound_auto',
          amount: cyc.interestCapitalized,
          interestPart: cyc.interestCapitalized,
          principalPart: cyc.principalAfter,
          ratePct: cyc.ratePct,
          ratePeriod: cyc.ratePeriod,
          interestType: 'compound',
          compoundFrequency: cyc.frequency,
          dayCountConvention: conv,
          compoundCycleMeta: {
            cycleIndex: cyc.cycleIndex,
            startDate: cyc.startDate,
            endDate: cyc.endDate,
            principalBefore: cyc.principalBefore,
            interestEarned: cyc.interestEarned,
            interestPaidInCycle: cyc.interestPaidOrWaivedInCycle,
            interestCapitalized: cyc.interestCapitalized,
            principalPaidInCycle: cyc.principalPaidInCycle,
            principalAfter: cyc.principalAfter,
            settlementOutcome: cyc.settlementOutcome,
            frequency: cyc.frequency,
          },
          reversible: false,
          sortOrder: 7,
          principalDelta: 0,
          timestampRank: `${cyc.endDate}_c${String(cyc.cycleIndex).padStart(4, '0')}`,
        });
      }
    }
  });

  // Sort chronologically first so grouped events merge cleanly in chronological order
  rawEvents.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.timestampRank.localeCompare(b.timestampRank);
  });

  // Merge multi-leg cash transactions sharing an `entryGroupId` (e.g. surplus flip payment + new opposite loan)
  const mergedEvents: RawEvent[] = [];
  const groupIdxMap = new Map<string, number>();

  for (const ev of rawEvents) {
    if (ev.entryGroupId && ev.entrySide !== 'system') {
      const existingIdx = groupIdxMap.get(ev.entryGroupId);
      if (existingIdx !== undefined) {
        const target = mergedEvents[existingIdx];
        target.amount = round2(target.amount + ev.amount);
        target.principalPart = round2((target.principalPart || 0) + (ev.principalPart || 0));
        target.interestPart = round2((target.interestPart || 0) + (ev.interestPart || 0));
        target.principalDelta = round2(target.principalDelta + ev.principalDelta);
        if (!target.note && ev.note) target.note = ev.note;
        if (target.type === 'payment' && (ev.type === 'loan_start' || ev.type === 'topup')) {
          target.type = ev.type;
          target.interestType = ev.interestType;
          target.compoundFrequency = ev.compoundFrequency;
          target.ratePct = ev.ratePct ?? target.ratePct;
          target.ratePeriod = ev.ratePeriod ?? target.ratePeriod;
        }
        continue;
      }
      groupIdxMap.set(ev.entryGroupId, mergedEvents.length);
    }
    mergedEvents.push({ ...ev });
  }

  let runningNetPrincipal = 0;
  const ledger: PartyPassbookEntry[] = mergedEvents.map((ev) => {
    runningNetPrincipal = round2(runningNetPrincipal + ev.principalDelta);
    const dur = formatHumanDuration(ev.date, refDateIso, ev.dayCountConvention || 'calendar', false);
    return {
      id: ev.id,
      entryGroupId: ev.entryGroupId,
      loanId: ev.loanId,
      loanNumber: ev.loanNumber,
      direction: ev.direction,
      entrySide: ev.entrySide,
      date: ev.date,
      type: ev.type,
      amount: ev.amount,
      interestPart: ev.interestPart,
      principalPart: ev.principalPart,
      ratePct: ev.ratePct,
      ratePeriod: ev.ratePeriod,
      interestType: ev.interestType,
      compoundFrequency: ev.compoundFrequency,
      dayCountConvention: ev.dayCountConvention,
      durationDaysToRef: dur.totalDays,
      note: ev.note,
      compoundCycleMeta: ev.compoundCycleMeta,
      isReversed: ev.isReversed,
      reversedAt: ev.reversedAt,
      reversalReason: ev.reversalReason,
      reversible: ev.reversible,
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
  const Z = BigInt(0);
  let totalPrincipalP = Z;
  let totalLiveInterestP = Z;
  let totalPaidInterestP = Z;
  let givenPaidInterestP = Z;
  let takenPaidInterestP = Z;
  let totalDailyRateP = Z;
  let totalDueP = Z;
  let dueTodayCount = 0;
  let dueTodayAmountP = Z;
  let overdueAmountP = Z;
  let givenPrincipalP = Z;
  let givenInterestP = Z;
  let givenDailyRateP = Z;
  let givenDueP = Z;
  let givenCount = 0;
  let takenPrincipalP = Z;
  let takenInterestP = Z;
  let takenDailyRateP = Z;
  let takenDueP = Z;
  let takenCount = 0;
  let activeCount = 0;
  let overdueCount = 0;
  let settledCount = 0;
  let installmentCount = 0;
  let noInterestCount = 0;

  const refMs = parseIsoDayMs(refDateIso);
  const currentMonthPrefix = refDateIso.slice(0, 7);

  for (const loan of loans) {
    if (loan.reversedAt) continue;
    const m = calculateLoanMetrics(loan, refDateIso);
    if (m.totalDue > 0) activeCount++;
    else settledCount++;
    if (m.isOverdue) {
      overdueCount++;
      overdueAmountP += toPaiseBig(m.totalDue);
    }
    if (m.khataType === 'installment' && !m.isSettled) installmentCount++;
    if (m.khataType === 'no_interest' && !m.isSettled) noInterestCount++;

    // Determine whether this active loan has a payment/settlement due today (`refDateIso`)
    if (!m.isSettled && m.totalDue > 0) {
      let isDueToday = false;
      let dueTodayAmt = m.totalDue;
      if (m.installmentSummary?.nextDueDate === refDateIso) {
        isDueToday = true;
        dueTodayAmt = m.installmentSummary.nextDueAmount;
      } else if (loan.dueDate === refDateIso) {
        isDueToday = true;
        dueTodayAmt = m.totalDue;
      } else if (
        loan.reminderDayOfMonth &&
        loan.reminderDayOfMonth >= 1 &&
        loan.reminderDayOfMonth <= 28 &&
        refMs !== null &&
        loan.startDate <= refDateIso
      ) {
        const refDt = new Date(refMs);
        const remIso = msToIsoDay(
          Date.UTC(refDt.getUTCFullYear(), refDt.getUTCMonth(), loan.reminderDayOfMonth)
        );
        const paidThisMonth = (loan.payments || []).some(
          (p) => !p.reversedAt && p.paymentDate.startsWith(currentMonthPrefix)
        );
        if (!paidThisMonth && remIso === refDateIso) {
          isDueToday = true;
          dueTodayAmt = m.netInterestDue > 0 ? m.netInterestDue : m.totalDue;
        }
      }
      if (isDueToday) {
        dueTodayCount++;
        dueTodayAmountP += toPaiseBig(dueTodayAmt);
      }
    }

    const curPrinP = toPaiseBig(m.currentPrincipal);
    const netIntP = toPaiseBig(m.netInterestDue);
    const paidIntP = toPaiseBig(m.totalInterestPaid);
    const dailyP = toPaiseBig(m.dailyRate);
    const dueP = toPaiseBig(m.totalDue);

    totalPrincipalP += curPrinP;
    totalLiveInterestP += netIntP;
    totalPaidInterestP += paidIntP;
    totalDailyRateP += dailyP;
    totalDueP += dueP;

    if (loan.direction === 'given') {
      givenCount++;
      givenPrincipalP += curPrinP;
      givenInterestP += netIntP;
      givenPaidInterestP += paidIntP;
      givenDailyRateP += dailyP;
      givenDueP += dueP;
    } else {
      takenCount++;
      takenPrincipalP += curPrinP;
      takenInterestP += netIntP;
      takenPaidInterestP += paidIntP;
      takenDailyRateP += dailyP;
      takenDueP += dueP;
    }
  }

  const netDue = paiseToNumber(givenDueP - takenDueP);
  const netDailyRate = paiseToNumber(givenDailyRateP - takenDailyRateP);

  return {
    totalPrincipal: paiseToNumber(totalPrincipalP),
    totalLiveInterest: paiseToNumber(totalLiveInterestP),
    totalPaidInterest: paiseToNumber(totalPaidInterestP),
    givenPaidInterest: paiseToNumber(givenPaidInterestP),
    takenPaidInterest: paiseToNumber(takenPaidInterestP),
    totalDailyRate: paiseToNumber(totalDailyRateP),
    totalDue: paiseToNumber(totalDueP),
    dueTodayCount,
    dueTodayAmount: paiseToNumber(dueTodayAmountP),
    overdueAmount: paiseToNumber(overdueAmountP),
    givenPrincipal: paiseToNumber(givenPrincipalP),
    givenInterest: paiseToNumber(givenInterestP),
    givenDailyRate: paiseToNumber(givenDailyRateP),
    givenDue: paiseToNumber(givenDueP),
    givenCount,
    takenPrincipal: paiseToNumber(takenPrincipalP),
    takenInterest: paiseToNumber(takenInterestP),
    takenDailyRate: paiseToNumber(takenDailyRateP),
    takenDue: paiseToNumber(takenDueP),
    takenCount,
    netDue,
    netDailyRate,
    activeCount,
    overdueCount,
    settledCount,
    installmentCount,
    noInterestCount,
  };
}

/**
 * Automatically surfaces overdue loans, due-today loans, missed/upcoming EMIs, and monthly due reminders.
 */
export function getPortfolioDueReminders(
  loans: InterestLoan[],
  refDateIso = getTodayIso()
): PortfolioDueReminder[] {
  const refMs = parseIsoDayMs(refDateIso) ?? Date.now();
  const soonIso = addDaysToIso(refDateIso, 3);
  const currentMonthPrefix = refDateIso.slice(0, 7);
  const reminders: PortfolioDueReminder[] = [];

  for (const loan of loans) {
    if (loan.reversedAt) continue;
    const m = calculateLoanMetrics(loan, refDateIso);
    if (m.isSettled || m.totalDue <= 0) continue;

    // 1. Installment overdue or due within 3 days
    if (m.installmentSummary) {
      if (m.installmentSummary.overdueCount > 0 && m.installmentSummary.nextDueDate) {
        reminders.push({
          loan,
          metrics: m,
          reasonType: 'installment_overdue',
          dueDateIso: m.installmentSummary.nextDueDate,
          dueAmount: m.installmentSummary.nextDueAmount,
          urgency: 'high',
        });
        continue;
      }
      if (
        m.installmentSummary.nextDueDate &&
        m.installmentSummary.nextDueDate <= soonIso
      ) {
        reminders.push({
          loan,
          metrics: m,
          reasonType: 'installment_upcoming',
          dueDateIso: m.installmentSummary.nextDueDate,
          dueAmount: m.installmentSummary.nextDueAmount,
          urgency: m.installmentSummary.nextDueDate === refDateIso ? 'high' : 'medium',
        });
        continue;
      }
    }

    // 2. Overall loan repayment dueDate today or passed
    if (loan.dueDate && m.isOverdue) {
      reminders.push({
        loan,
        metrics: m,
        reasonType: 'overdue_due_date',
        dueDateIso: loan.dueDate,
        dueAmount: m.totalDue,
        urgency: 'high',
      });
      continue;
    }
    if (loan.dueDate === refDateIso) {
      reminders.push({
        loan,
        metrics: m,
        reasonType: 'due_today',
        dueDateIso: loan.dueDate,
        dueAmount: m.totalDue,
        urgency: 'high',
      });
      continue;
    }

    // 3. Monthly reminder day (within 2 days of reminderDayOfMonth and unpaid this month)
    if (loan.reminderDayOfMonth && loan.reminderDayOfMonth >= 1 && loan.reminderDayOfMonth <= 28) {
      const refDt = new Date(refMs);
      const y = refDt.getUTCFullYear();
      const mo = refDt.getUTCMonth();
      const remIso = msToIsoDay(Date.UTC(y, mo, loan.reminderDayOfMonth));
      const paidThisMonth = (loan.payments || []).some(
        (p) => !p.reversedAt && p.paymentDate.startsWith(currentMonthPrefix)
      );
      if (!paidThisMonth && remIso <= soonIso && loan.startDate <= remIso) {
        reminders.push({
          loan,
          metrics: m,
          reasonType: 'monthly_reminder',
          dueDateIso: remIso,
          dueAmount: m.netInterestDue > 0 ? m.netInterestDue : m.totalDue,
          urgency: remIso <= refDateIso ? 'high' : 'medium',
        });
      }
    }
  }

  return reminders.sort((a, b) => {
    if (a.urgency !== b.urgency) return a.urgency === 'high' ? -1 : 1;
    return a.dueDateIso.localeCompare(b.dueDateIso);
  });
}

/**
 * Filter-Linked Dynamic Hero Summary for Byaj Khata:
 * Guarantees Borrowed loans never show in Emerald Green, and tapping Given/Taken/Overdue/Settled
 * updates the Hero headline & semantic colour to reflect that exact subset.
 */
export function computeFilteredInterestHero(
  loans: InterestLoan[],
  filter: 'all' | 'given' | 'taken' | 'installment' | 'overdue' | 'settled',
  hi = false,
  refDateIso = getTodayIso()
): InterestHeroSummary {
  const activeLoans = loans.filter((l) => !l.reversedAt);
  const full = computeInterestPortfolioSummary(activeLoans, refDateIso);

  if (filter === 'given') {
    const givenActive = activeLoans.filter(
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
    const takenActive = activeLoans.filter(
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

  if (filter === 'installment') {
    const emiLoans = activeLoans.filter((l) => resolveKhataType(l) === 'installment');
    const emiSum = computeInterestPortfolioSummary(emiLoans, refDateIso);
    const emiNet = Math.abs(emiSum.netDue);
    return {
      headlineAmount: emiNet,
      headlineTone: emiSum.netDue > 0 ? 'positive' : emiSum.netDue < 0 ? 'negative' : 'neutral',
      statusLabel: hi ? 'किस्त खाते (EMI)' : 'Installment Accounts (EMI)',
      subtitle: hi
        ? `${emiSum.activeCount} सक्रिय किस्त खाते`
        : `${emiSum.activeCount} active installment ${emiSum.activeCount === 1 ? 'loan' : 'loans'}`,
      principalLabel: hi ? 'बाकी मूलधन' : 'Remaining Principal',
      principalAmount: emiSum.totalPrincipal,
      interestLabel: hi ? 'बाकी ब्याज' : 'Interest Due',
      interestAmount: emiSum.totalLiveInterest,
      dailyRateAmount: Math.abs(emiSum.netDailyRate),
      dailyRateDirection: emiSum.netDailyRate >= 0 ? 'earn' : 'owe',
      givenDailyRate: emiSum.givenDailyRate,
      takenDailyRate: emiSum.takenDailyRate,
      givenPrincipal: emiSum.givenPrincipal,
      givenInterest: emiSum.givenInterest,
      takenPrincipal: emiSum.takenPrincipal,
      takenInterest: emiSum.takenInterest,
      givenCount: emiSum.givenCount,
      takenCount: emiSum.takenCount,
      count: emiLoans.length,
    };
  }

  if (filter === 'overdue') {
    const overdueLoans = activeLoans.filter((l) => calculateLoanMetrics(l, refDateIso).isOverdue);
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
    const settledLoans = activeLoans.filter((l) => calculateLoanMetrics(l, refDateIso).isSettled);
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

export interface WhatsAppStatementOptions {
  tone?: 'polite' | 'urgent';
  upiId?: string;
  businessName?: string;
}

/**
 * Builds a clear WhatsApp statement string strictly in Hindi or English with human duration + optional UPI link.
 */
export function generateInterestWhatsAppText(
  loan: InterestLoan,
  refDateIso = getTodayIso(),
  hi = false,
  options?: WhatsAppStatementOptions
): string {
  const m = calculateLoanMetrics(loan, refDateIso);
  const tone = options?.tone || (m.isOverdue ? 'urgent' : 'polite');
  const payLink =
    loan.direction === 'given' && m.totalDue > 0 && options?.upiId
      ? buildUpiPaymentLink({
          upiId: options.upiId,
          payeeName: options.businessName || 'Ucred',
          amount: m.totalDue,
          note: `${loan.personName} Byaj Hisab`,
        })
      : null;

  if (hi) {
    const directionStr = loan.direction === 'given' ? 'दिया गया (लेना है)' : 'लिया गया (देना है)';
    const ruleLabel = getDayCountRuleLabel(loan.dayCountConvention, true);
    const rateLine =
      m.khataType === 'no_interest'
        ? '0% (बिना ब्याज)'
        : `${formatSaikdaRate(m.activeRatePct, m.activeRatePeriod, true)} (${
            m.activeInterestType === 'compound' ? 'चक्रवृद्धि' : 'साधारण'
          } · ${ruleLabel})`;
    const headerGreeting =
      tone === 'urgent'
        ? `नमस्ते ${loan.personName} जी, कृपया बकाया हिसाब शीघ्र चुकता करें:\n\n`
        : `नमस्ते ${loan.personName} जी, आपका ब्याज खाता विवरण:\n\n`;
    const installmentLine = m.installmentSummary
      ? `किस्त स्थिति: ${m.installmentSummary.paidCount}/${m.installmentSummary.config.count} जमा${
          m.installmentSummary.nextDueDate
            ? ` (अगली किस्त: ${m.installmentSummary.nextDueDate})`
            : ''
        }\n`
      : '';

    return (
      `*${options?.businessName || 'Ucred'} · ब्याज विवरण*\n` +
      headerGreeting +
      `प्रकार: ${directionStr} · ${getKhataTypeLabel(m.khataType, true)}\n` +
      `मूलधन बाकी: ${formatExactINR(m.currentPrincipal)}\n` +
      `ब्याज दर: ${rateLine}\n` +
      `शुरू तारीख: ${loan.startDate}\n` +
      `अवधि: ${m.humanDurationHi}\n` +
      (m.khataType !== 'no_interest' ? `अब तक का ब्याज: ${formatExactINR(m.netInterestDue)}\n` : '') +
      installmentLine +
      (m.totalPaid > 0 ? `कुल जमा: ${formatExactINR(m.totalPaid)}\n` : '') +
      (m.totalWaived > 0 ? `छूट: ${formatExactINR(m.totalWaived)}\n` : '') +
      (m.roundingAdjustment !== 0 ? `राउंड-ऑफ अंतर: ${m.roundingAdjustment > 0 ? '+' : '-'}${formatExactINR(Math.abs(m.roundingAdjustment))}\n` : '') +
      `--------------------------------\n` +
      `कुल बाकी राशि: ${formatExactINR(m.totalDue)}\n` +
      `${m.proofEquation}\n` +
      `--------------------------------\n` +
      (payLink ? `UPI द्वारा भुगतान करें:\n${payLink}\n\n` : '') +
      `Ucred द्वारा तैयार`
    );
  }

  const directionStr = loan.direction === 'given' ? 'Lent (Receivable)' : 'Borrowed (Payable)';
  const ruleLabel = getDayCountRuleLabel(loan.dayCountConvention, false);
  const rateStr =
    m.khataType === 'no_interest'
      ? '0% (No Interest)'
      : `${formatSaikdaRate(m.activeRatePct, m.activeRatePeriod, false)} (${m.activeInterestType} · ${ruleLabel})`;
  const headerGreeting =
    tone === 'urgent'
      ? `Dear ${loan.personName}, please settle the overdue balance at the earliest:\n\n`
      : `Dear ${loan.personName}, here is your updated interest statement:\n\n`;
  const installmentLine = m.installmentSummary
    ? `Installments: ${m.installmentSummary.paidCount}/${m.installmentSummary.config.count} paid${
        m.installmentSummary.nextDueDate
          ? ` (Next due: ${m.installmentSummary.nextDueDate})`
          : ''
      }\n`
    : '';

  return (
    `*${options?.businessName || 'Ucred'} · Interest Statement*\n` +
    headerGreeting +
    `Type: ${directionStr} · ${getKhataTypeLabel(m.khataType, false)}\n` +
    `Principal Balance: ${formatExactINR(m.currentPrincipal)}\n` +
    `Interest Rate: ${rateStr}\n` +
    `Start Date: ${loan.startDate}\n` +
    `Duration: ${m.humanDurationEn}\n` +
    (m.khataType !== 'no_interest' ? `Interest Accrued: ${formatExactINR(m.netInterestDue)}\n` : '') +
    installmentLine +
    (m.totalPaid > 0 ? `Total Paid Back: ${formatExactINR(m.totalPaid)}\n` : '') +
    (m.totalWaived > 0 ? `Waived Off: ${formatExactINR(m.totalWaived)}\n` : '') +
    (m.roundingAdjustment !== 0 ? `Rounding Adj: ${m.roundingAdjustment > 0 ? '+' : '-'}${formatExactINR(Math.abs(m.roundingAdjustment))}\n` : '') +
    `--------------------------------\n` +
    `Total Amount Due: ${formatExactINR(m.totalDue)}\n` +
    `${m.proofEquation}\n` +
    `--------------------------------\n` +
    (payLink ? `Pay quickly via UPI:\n${payLink}\n\n` : '') +
    `Generated via Ucred`
  );
}

export function generatePersonCombinedWhatsAppText(
  group: PersonLoanGroup,
  refDateIso = getTodayIso(),
  hi = false,
  options?: WhatsAppStatementOptions
): string {
  const netReceivable = round2(group.givenDue - group.takenDue);
  const payLink =
    netReceivable > 0 && options?.upiId
      ? buildUpiPaymentLink({
          upiId: options.upiId,
          payeeName: options.businessName || 'Ucred',
          amount: netReceivable,
          note: `${group.personName} Passbook`,
        })
      : null;

  if (hi) {
    const lines = group.loans.map((item, idx) => {
      const m = calculateLoanMetrics(item.loan, refDateIso);
      const dirLabel = item.loan.direction === 'given' ? 'दिया' : 'लिया';
      const pLabel = m.activeRatePeriod === 'month' ? 'माह' : 'साल';
      const ruleLabel = getDayCountRuleLabel(item.loan.dayCountConvention, true);
      const ratePart =
        m.khataType === 'no_interest' ? 'बिना ब्याज' : `${m.activeRatePct}%/${pLabel} (${ruleLabel})`;
      return (
        `${idx + 1}. ${dirLabel} (${item.loan.startDate} · ${m.humanDurationHi}) @ ${ratePart}\n` +
        `   मूलधन: ${formatExactINR(m.currentPrincipal)} + ब्याज: ${formatExactINR(m.netInterestDue)} = कुल: ${formatExactINR(m.totalDue)}`
      );
    });

    return (
      `*${options?.businessName || 'Ucred'} · ब्याज पासबुक विवरण*\n\n` +
      `नाम: ${group.personName}\n` +
      `ब्याज दर: ${group.rateSummaryLabelHi}\n` +
      `सक्रिय खाते: ${group.activeCount}\n\n` +
      `${lines.join('\n\n')}\n\n` +
      `--------------------------------\n` +
      `कुल मूलधन: ${formatExactINR(group.totalPrincipal)}\n` +
      `कुल ब्याज: ${formatExactINR(group.totalLiveInterest)}\n` +
      (group.roundingAdjustment !== 0 ? `राउंड-ऑफ अंतर: ${group.roundingAdjustment > 0 ? '+' : '-'}${formatExactINR(Math.abs(group.roundingAdjustment))}\n` : '') +
      `कुल शेष: ${formatExactINR(group.totalDue)}\n` +
      `${group.proofEquation}\n` +
      `--------------------------------\n` +
      (payLink ? `UPI भुगतान लिंक:\n${payLink}\n\n` : '') +
      `Ucred द्वारा तैयार`
    );
  }

  const lines = group.loans.map((item, idx) => {
    const m = calculateLoanMetrics(item.loan, refDateIso);
    const ruleLabel = getDayCountRuleLabel(item.loan.dayCountConvention, false);
    const ratePart =
      m.khataType === 'no_interest' ? '0% No Interest' : `${m.activeRatePct}%/${m.activeRatePeriod} (${ruleLabel})`;
    return (
      `${idx + 1}. ${item.loan.direction === 'given' ? 'Lent' : 'Borrowed'} on ${item.loan.startDate} (${m.humanDurationEn}) @ ${ratePart}\n` +
      `   Principal: ${formatExactINR(m.currentPrincipal)} + Interest: ${formatExactINR(m.netInterestDue)} = Due: ${formatExactINR(m.totalDue)}`
    );
  });

  return (
    `*${options?.businessName || 'Ucred'} · Combined Interest Statement*\n\n` +
    `Name: ${group.personName}\n` +
    `Rate Policy: ${group.rateSummaryLabelEn}\n` +
    `Active Loans: ${group.activeCount}\n\n` +
    `${lines.join('\n\n')}\n\n` +
    `--------------------------------\n` +
    `Total Principal: ${formatExactINR(group.totalPrincipal)}\n` +
    `Total Live Interest: ${formatExactINR(group.totalLiveInterest)}\n` +
    (group.roundingAdjustment !== 0 ? `Rounding Adj: ${group.roundingAdjustment > 0 ? '+' : '-'}${formatExactINR(Math.abs(group.roundingAdjustment))}\n` : '') +
    `Grand Total Due: ${formatExactINR(group.totalDue)}\n` +
    `${group.proofEquation}\n` +
    `--------------------------------\n` +
    (payLink ? `Pay via UPI:\n${payLink}\n\n` : '') +
    `Generated via Ucred`
  );
}

/**
 * Generates an official No-Dues / Full Settlement Receipt message for settled loans.
 */
export function generateNoDuesCertificateText(
  loan: InterestLoan,
  businessName = 'Ucred',
  hi = false
): string {
  const settleDate = loan.settledAt || getTodayIso();
  const m = calculateLoanMetrics(loan, settleDate);
  if (hi) {
    return (
      `*हिसाब चुकता / नो-ड्यूज़ प्रमाणपत्र*\n` +
      `जारीकर्ता: ${businessName}\n\n` +
      `व्यक्ति: ${loan.personName}\n` +
      `मूलधन दिया/लिया: ${formatExactINR(loan.principal)}\n` +
      `शुरू तारीख: ${loan.startDate}\n` +
      `चुकता तारीख: ${settleDate} (${m.humanDurationHi})\n` +
      `कुल जमा राशि: ${formatExactINR(m.totalPaid)}\n` +
      (m.totalWaived > 0 ? `दी गई छूट: ${formatExactINR(m.totalWaived)}\n` : '') +
      `--------------------------------\n` +
      `शेष बाकी: ₹0 (खाता पूरा चुकता)\n` +
      `--------------------------------\n` +
      `Ucred डिजिटल बही द्वारा प्रमाणित`
    );
  }
  return (
    `*NO-DUES / FULL SETTLEMENT RECEIPT*\n` +
    `Issued by: ${businessName}\n\n` +
    `Party: ${loan.personName}\n` +
    `Original Principal: ${formatExactINR(loan.principal)}\n` +
    `Start Date: ${loan.startDate}\n` +
    `Settled On: ${settleDate} (${m.humanDurationEn})\n` +
    `Total Paid: ${formatExactINR(m.totalPaid)}\n` +
    (m.totalWaived > 0 ? `Waiver / Discount: ${formatExactINR(m.totalWaived)}\n` : '') +
    `--------------------------------\n` +
    `Remaining Balance: ₹0 (Account Closed Cleanly)\n` +
    `--------------------------------\n` +
    `Verified via Ucred`
  );
}

export interface PostSaveNotificationParams {
  kind: 'new_loan' | 'payment' | 'gave_entry' | 'got_entry' | 'settled';
  businessName: string;
  personName: string;
  date: string;
  amount: number;
  principalPart?: number;
  interestPart?: number;
  updatedBalanceDue: number;
  balanceDirection: 'receivable' | 'payable' | 'settled';
  rateLabel?: string;
  upiId?: string;
  hi?: boolean;
}

export function buildPostSaveNotificationMessage(params: PostSaveNotificationParams): string {
  const {
    kind,
    businessName,
    personName,
    date,
    amount,
    principalPart = 0,
    interestPart = 0,
    updatedBalanceDue,
    balanceDirection,
    rateLabel,
    upiId,
    hi = false,
  } = params;

  const payLink =
    balanceDirection === 'receivable' && updatedBalanceDue > 0 && upiId
      ? buildUpiPaymentLink({
          upiId,
          payeeName: businessName || 'Ucred',
          amount: updatedBalanceDue,
          note: `${personName} Khata`,
        })
      : null;

  if (hi) {
    const actionLine =
      kind === 'new_loan'
        ? `नया ब्याज खाता दर्ज: ${formatExactINR(amount)}${rateLabel ? ` (${rateLabel})` : ''}`
        : kind === 'settled'
          ? `हिसाब चुकता दर्ज: ${formatExactINR(amount)} प्राप्त`
          : kind === 'gave_entry'
            ? `आपने दिए / लेन-देन दर्ज: ${formatExactINR(amount)}`
            : `भुगतान प्राप्त: ${formatExactINR(amount)}`;

    const splitLine =
      (kind === 'payment' || kind === 'got_entry') && (interestPart > 0 || principalPart > 0)
        ? `समायोजन: ब्याज ${formatExactINR(interestPart)} + मूलधन ${formatExactINR(principalPart)}\n`
        : '';

    const balLabel =
      balanceDirection === 'settled'
        ? 'शेष बाकी: ₹0 (चुकता)'
        : balanceDirection === 'receivable'
          ? `नया बाकी (देय): ${formatExactINR(updatedBalanceDue)}`
          : `नया बाकी (लेना): ${formatExactINR(updatedBalanceDue)}`;

    return (
      `नमस्ते ${personName} जी,\n` +
      `${businessName} खाता अपडेट (${date}):\n` +
      `${actionLine}\n` +
      splitLine +
      `${balLabel}` +
      (payLink ? `\nUPI लिंक: ${payLink}` : '')
    );
  }

  const actionLine =
    kind === 'new_loan'
      ? `New Khata Recorded: ${formatExactINR(amount)}${rateLabel ? ` (${rateLabel})` : ''}`
      : kind === 'settled'
        ? `Account Settled: ${formatExactINR(amount)} paid`
        : kind === 'gave_entry'
          ? `Entry Recorded (Given): ${formatExactINR(amount)}`
          : `Payment Recorded: ${formatExactINR(amount)}`;

  const splitLine =
    (kind === 'payment' || kind === 'got_entry') && (interestPart > 0 || principalPart > 0)
      ? `Split: Interest ${formatExactINR(interestPart)} + Principal ${formatExactINR(principalPart)}\n`
      : '';

  const balLabel =
    balanceDirection === 'settled'
      ? 'Remaining Balance: ₹0 (Settled)'
      : balanceDirection === 'receivable'
        ? `Updated Balance Due: ${formatExactINR(updatedBalanceDue)}`
        : `Updated Balance Payable: ${formatExactINR(updatedBalanceDue)}`;

  return (
    `Dear ${personName},\n` +
    `${businessName} Khata Update (${date}):\n` +
    `${actionLine}\n` +
    splitLine +
    `${balLabel}` +
    (payLink ? `\nPay via UPI: ${payLink}` : '')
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
  khataType?: KhataType;
  rateInputMode?: RateInputMode;
  principal: number;
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  interestType: InterestType;
  compoundFrequency?: CompoundFrequency;
  dayCountConvention?: DayCountConvention;
  includeStartDay?: boolean;
  includeEndDay?: boolean;
  roundingMode?: RoundingMode;
  minimumInterestDays?: number;
  reminderDayOfMonth?: number;
  installmentConfig?: InstallmentConfig;
  girviCollateral?: InterestGirviCollateral;
  startDate?: string;
  dueDate?: string;
  note?: string;
  attachmentUrl?: string;
}): InterestLoan {
  const current = loadInterestLoans();
  const resolvedKhata =
    payload.khataType ||
    (payload.installmentConfig
      ? 'installment'
      : payload.ratePct <= 0
        ? 'no_interest'
        : payload.interestType === 'compound'
          ? 'compound'
          : 'simple');
  const effectiveInterestType: InterestType =
    resolvedKhata === 'compound'
      ? 'compound'
      : resolvedKhata === 'no_interest'
        ? 'simple'
        : payload.interestType;
  const effectiveRate = resolvedKhata === 'no_interest' ? 0 : Math.max(0, Number(payload.ratePct) || 0);

  const newLoan: InterestLoan = {
    id: `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    businessId: payload.businessId || 'default',
    personName: payload.personName.trim(),
    personPhone: payload.personPhone?.trim(),
    direction: payload.direction,
    khataType: resolvedKhata,
    rateInputMode: payload.rateInputMode || (payload.ratePeriod === 'year' ? 'pct_year' : 'saikda_month'),
    principal: Math.max(0, Number(payload.principal) || 0),
    currentPrincipal: Math.max(0, Number(payload.principal) || 0),
    ratePct: effectiveRate,
    ratePeriod: payload.ratePeriod,
    interestType: effectiveInterestType,
    compoundFrequency:
      effectiveInterestType === 'compound' ? payload.compoundFrequency || 'half-yearly' : undefined,
    dayCountConvention: payload.dayCountConvention || 'calendar',
    includeStartDay: Boolean(payload.includeStartDay),
    includeEndDay: Boolean(payload.includeEndDay),
    roundingMode: payload.roundingMode || 'exact_paise',
    ...(payload.minimumInterestDays && payload.minimumInterestDays > 0
      ? { minimumInterestDays: Math.round(payload.minimumInterestDays) }
      : {}),
    ...(payload.reminderDayOfMonth && payload.reminderDayOfMonth >= 1 && payload.reminderDayOfMonth <= 28
      ? { reminderDayOfMonth: Math.round(payload.reminderDayOfMonth) }
      : {}),
    ...(payload.installmentConfig ? { installmentConfig: payload.installmentConfig } : {}),
    ...(payload.girviCollateral ? { girviCollateral: payload.girviCollateral } : {}),
    startDate: payload.startDate || getTodayIso(),
    dueDate: payload.dueDate || undefined,
    isPaused: false,
    pausePeriods: [],
    rateRevisions: [],
    waivers: [],
    reversedEvents: [],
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

/**
 * Chronologically re-reconciles every active payment's interest/principal split
 * via calcEngine.ts when backdated top-ups, rate revisions, rule changes, or event reversals alter history.
 */
export function reconcileLoanTimeline(target: InterestLoan): InterestLoan {
  const allPayments = target.payments || [];
  const activePayments = allPayments.filter((p) => !p.reversedAt);
  let maxEvalDate = getTodayIso();
  if (target.startDate > maxEvalDate) maxEvalDate = target.startDate;
  for (const p of activePayments) {
    if (p.paymentDate > maxEvalDate) maxEvalDate = p.paymentDate;
  }

  const engineReplay = calculateLoanWithEngine(
    { ...target, settledAt: undefined },
    maxEvalDate
  );
  const splitMap = new Map<string, { interestDeducted: number; principalDeducted: number }>();
  for (const cp of engineReplay.computedPayments) {
    splitMap.set(cp.id, {
      interestDeducted: cp.interestDeducted,
      principalDeducted: cp.principalDeducted,
    });
  }

  const mergedPayments = allPayments.map((p) => {
    const comp = splitMap.get(p.id);
    if (!comp) return p;
    return {
      ...p,
      interestDeducted: comp.interestDeducted,
      principalDeducted: comp.principalDeducted,
    };
  });

  const draft: InterestLoan = {
    ...target,
    payments: mergedPayments,
  };
  const todayIso = getTodayIso();
  const checkToday = calculateLoanWithEngine(draft, todayIso);
  const sortedActive = [...activePayments].sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
  const resolvedSettledAt =
    target.settledAt && checkToday.isSettled
      ? target.settledAt
      : checkToday.totalDue <= 0
        ? sortedActive[sortedActive.length - 1]?.paymentDate || target.settledAt
        : undefined;

  const finalDraft: InterestLoan = {
    ...draft,
    settledAt: resolvedSettledAt,
  };
  const finalMetrics = calculateLoanWithEngine(finalDraft, todayIso);
  return {
    ...finalDraft,
    currentPrincipal: finalMetrics.currentPrincipal,
    isPaused: finalMetrics.isPausedNow,
  };
}

export function applyPaymentToLoanObject(
  target: InterestLoan,
  payload: {
    amount: number;
    allocation: PaymentAllocation;
    paymentDate?: string;
    note?: string;
    waiveRemaining?: boolean;
    entryGroupId?: string;
    createdAt?: string;
  }
): InterestLoan {
  const paymentDate = payload.paymentDate || getTodayIso();
  const paymentAmount = Math.max(0, Number(payload.amount) || 0);
  const payId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const nextPayments = [...(target.payments || [])];
  if (paymentAmount > 0) {
    nextPayments.push({
      id: payId,
      loanId: target.id,
      paymentDate,
      amount: round2(paymentAmount),
      allocation: payload.allocation,
      interestDeducted: 0,
      principalDeducted: 0,
      entryGroupId: payload.entryGroupId,
      note: payload.note?.trim() || undefined,
      createdAt: payload.createdAt || new Date().toISOString(),
    });
  }

  let nextWaivers = [...(target.waivers || [])];
  let settledAt = target.settledAt;

  const afterPayLoan = reconcileLoanTimeline({
    ...target,
    payments: nextPayments,
  });

  const postMetricsAtPayDate = calculateLoanWithEngine(afterPayLoan, paymentDate);
  if (payload.waiveRemaining) {
    const waivedInt = postMetricsAtPayDate.netInterestDue;
    const waivedPrin = postMetricsAtPayDate.currentPrincipal;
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
          note: payload.note?.trim() || undefined,
          createdAt: new Date().toISOString(),
        },
      ];
    }
    settledAt = paymentDate;
  } else if (postMetricsAtPayDate.totalDue <= 0.009) {
    settledAt = paymentDate;
  }

  const updatedLoan: InterestLoan = {
    ...afterPayLoan,
    waivers: nextWaivers,
    settledAt,
    updatedAt: new Date().toISOString(),
  };

  const finalMetrics = calculateLoanWithEngine(updatedLoan, getTodayIso());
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

  const updatedDraft = reconcileLoanTimeline({
    ...target,
    settledAt: undefined, // re-opens if topped up
    principalAdditions: [...(target.principalAdditions || []), additionRecord],
    updatedAt: new Date().toISOString(),
  });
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
    note: payload.note?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  // Replace if same effectiveDate exists, otherwise append
  const existing = (target.rateRevisions || []).filter(
    (r) => r.effectiveDate !== revision.effectiveDate
  );

  const updated = reconcileLoanTimeline({
    ...target,
    rateRevisions: [...existing, revision],
    updatedAt: new Date().toISOString(),
  });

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
    note: payload.note?.trim() || undefined,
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
    note: note?.trim() || undefined,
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
      | 'khataType'
      | 'rateInputMode'
      | 'dayCountConvention'
      | 'includeStartDay'
      | 'includeEndDay'
      | 'roundingMode'
      | 'minimumInterestDays'
      | 'reminderDayOfMonth'
      | 'installmentConfig'
      | 'girviCollateral'
    >
  >
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;
  const draft = reconcileLoanTimeline({
    ...current[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  });
  const m = calculateLoanMetrics(draft);
  const updated: InterestLoan = {
    ...draft,
    currentPrincipal: m.currentPrincipal,
  };
  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

/**
 * Audit-safe event reversal: marks a posted payment, top-up, rate revision, or waiver as reversed
 * without destroying historical records, and deterministically replays all remaining active events.
 */
export function reverseLoanEvent(
  loanId: string,
  eventType: 'payment' | 'topup' | 'capitalized' | 'waiver' | 'rate_change',
  eventId: string,
  reason?: string
): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;

  const target = current[idx];
  const nowIso = new Date().toISOString();
  const cleanReason = reason?.trim() || 'Reversed entry';
  let found = false;

  const nextPayments = (target.payments || []).map((p) => {
    if (eventType === 'payment' && p.id === eventId && !p.reversedAt) {
      found = true;
      return { ...p, reversedAt: nowIso, reversalReason: cleanReason };
    }
    return p;
  });

  const nextAdditions = (target.principalAdditions || []).map((a) => {
    if ((eventType === 'topup' || eventType === 'capitalized') && a.id === eventId && !a.reversedAt) {
      found = true;
      return { ...a, reversedAt: nowIso, reversalReason: cleanReason };
    }
    return a;
  });

  const nextWaivers = (target.waivers || []).map((w) => {
    if (eventType === 'waiver' && w.id === eventId && !w.reversedAt) {
      found = true;
      return { ...w, reversedAt: nowIso, reversalReason: cleanReason };
    }
    return w;
  });

  const nextRevisions = (target.rateRevisions || []).map((r) => {
    if (eventType === 'rate_change' && r.id === eventId && !r.reversedAt) {
      found = true;
      return { ...r, reversedAt: nowIso, reversalReason: cleanReason };
    }
    return r;
  });

  if (!found) return null;

  const nextReversedLog: ReversedLedgerEvent[] = [
    ...(target.reversedEvents || []),
    {
      id: `revlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      eventId,
      eventType,
      reversedAt: nowIso,
      reason: cleanReason,
    },
  ];

  // Clear settledAt when reversing a settlement waiver or payment so loan automatically reopens cleanly
  const shouldClearSettled = eventType === 'waiver' || eventType === 'payment';

  const draft = reconcileLoanTimeline({
    ...target,
    payments: nextPayments,
    principalAdditions: nextAdditions,
    waivers: nextWaivers,
    rateRevisions: nextRevisions,
    reversedEvents: nextReversedLog,
    settledAt: shouldClearSettled ? undefined : target.settledAt,
    updatedAt: nowIso,
  });

  const replayed = calculateLoanMetrics(draft);
  const updated: InterestLoan = {
    ...draft,
    currentPrincipal: replayed.currentPrincipal,
    isPaused: replayed.isPausedNow,
    settledAt: replayed.isSettled ? draft.settledAt : undefined,
  };

  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

/**
 * Re-opens a settled loan cleanly while recording an audit entry (optionally reverses settlement waivers).
 */
export function reopenSettledLoan(loanId: string, reason?: string): InterestLoan | null {
  const current = loadInterestLoans();
  const idx = current.findIndex((l) => l.id === loanId);
  if (idx === -1) return null;

  const target = current[idx];
  const nowIso = new Date().toISOString();
  const cleanReason = reason?.trim() || 'Loan reopened';

  const nextWaivers = (target.waivers || []).map((w) =>
    !w.reversedAt ? { ...w, reversedAt: nowIso, reversalReason: cleanReason } : w
  );

  const draft = reconcileLoanTimeline({
    ...target,
    waivers: nextWaivers,
    settledAt: undefined,
    reversedEvents: [
      ...(target.reversedEvents || []),
      {
        id: `reopen_${Date.now()}`,
        eventId: target.id,
        eventType: 'settlement_reopen',
        reversedAt: nowIso,
        reason: cleanReason,
      },
    ],
    updatedAt: nowIso,
  });

  const m = calculateLoanMetrics(draft);
  const updated: InterestLoan = {
    ...draft,
    currentPrincipal: m.currentPrincipal,
  };

  current[idx] = updated;
  saveInterestLoans(current);
  return updated;
}

/**
 * Pure ByajKhata "You Gave / You Got" transactional entry engine:
 * - 'gave' settles any active 'taken' (borrowed) loans highest-rate-first, then carries surplus
 *   into a matching open 'given' loan top-up or creates a fresh 'given' loan (flipping balance cleanly!).
 * - 'got' settles any active 'given' (lent) loans highest-rate-first, then carries surplus
 *   into a matching open 'taken' loan top-up or creates a fresh 'taken' loan!
 * All generated legs share `entryGroupId` so Passbook, Undo, and Proofsheet stay 100% atomic.
 */
interface PartyGaveGotStepPayload {
  businessId: string;
  personName: string;
  personPhone?: string;
  entrySide: 'gave' | 'got';
  amount: number;
  date?: string;
  allocation?: PaymentAllocation;
  khataType?: KhataType;
  ratePct?: number;
  ratePeriod?: InterestRatePeriod;
  interestType?: InterestType;
  compoundFrequency?: CompoundFrequency;
  dayCountConvention?: DayCountConvention;
  entryGroupId?: string;
  note?: string;
  createdAt?: string;
  preferredLoanId?: string;
}

interface PartyGaveGotResult {
  nextLoans: InterestLoan[];
  entryGroupId: string;
  settledAmount: number;
  surplusFlippedAmount: number;
  createdLoanId?: string;
  accruedInterestAtDate: number;
  totalInterestDeducted: number;
  totalPrincipalDeducted: number;
}

function applyPartyGaveOrGotSingleStep(
  loans: InterestLoan[],
  payload: PartyGaveGotStepPayload
): PartyGaveGotResult {
  const cleanAmount = round2(Math.max(0, Number(payload.amount) || 0));
  const cleanName = payload.personName.trim();
  const entryDate = payload.date || getTodayIso();
  const entryGroupId =
    payload.entryGroupId || `grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const stampIso = payload.createdAt || new Date().toISOString();

  if (!cleanName || cleanAmount <= 0) {
    return {
      nextLoans: loans,
      entryGroupId,
      settledAmount: 0,
      surplusFlippedAmount: 0,
      accruedInterestAtDate: 0,
      totalInterestDeducted: 0,
      totalPrincipalDeducted: 0,
    };
  }

  const personKey = cleanName.toLowerCase();
  const oppositeDir: LoanDirection = payload.entrySide === 'got' ? 'given' : 'taken';
  const sameDir: LoanDirection = payload.entrySide === 'gave' ? 'given' : 'taken';
  const allocation: PaymentAllocation = payload.allocation || 'interest-first';

  // Inherit party's latest non-reversed terms if caller omits rate overrides
  const partyLoans = loans.filter(
    (l) => !l.reversedAt && l.businessId === payload.businessId && l.personName.trim().toLowerCase() === personKey
  );
  const templateLoan = partyLoans[0];
  const ratePct =
    payload.ratePct !== undefined ? Math.max(0, payload.ratePct) : templateLoan?.ratePct ?? 2;
  const ratePeriod: InterestRatePeriod = payload.ratePeriod || templateLoan?.ratePeriod || 'month';
  const khataType: KhataType =
    payload.khataType ||
    (payload.interestType === 'compound'
      ? 'compound'
      : ratePct === 0
        ? 'no_interest'
        : payload.interestType === 'simple'
          ? 'simple'
          : templateLoan
            ? resolveKhataType(templateLoan)
            : 'simple');
  const interestType: InterestType =
    payload.interestType ||
    (khataType === 'compound'
      ? 'compound'
      : khataType === 'no_interest'
        ? 'simple'
        : templateLoan?.interestType || 'simple');
  const compoundFrequency =
    interestType === 'compound'
      ? payload.compoundFrequency || templateLoan?.compoundFrequency || 'half-yearly'
      : undefined;
  const dayCountConvention: DayCountConvention =
    payload.dayCountConvention || templateLoan?.dayCountConvention || 'calendar';

  let remaining = cleanAmount;
  const nextLoans = [...loans];
  let settledAmount = 0;
  let totalInterestDeducted = 0;
  let totalPrincipalDeducted = 0;

  // 1. Settle active opposite-direction loans on `entryDate`, highest monthly-equivalent rate first
  const oppositeCandidates = nextLoans
    .map((loan, idx) => ({ loan, idx, metrics: calculateLoanMetrics(loan, entryDate) }))
    .filter(
      ({ loan, metrics }) =>
        !loan.reversedAt &&
        loan.businessId === payload.businessId &&
        loan.personName.trim().toLowerCase() === personKey &&
        loan.direction === oppositeDir &&
        loan.startDate <= entryDate &&
        !metrics.isSettled &&
        metrics.totalDue > 0
    )
    .sort((a, b) => {
      const rA = getMonthlyEquivalentRate(a.metrics.activeRatePct, a.metrics.activeRatePeriod);
      const rB = getMonthlyEquivalentRate(b.metrics.activeRatePct, b.metrics.activeRatePeriod);
      if (rB !== rA) return rB - rA;
      return a.loan.startDate.localeCompare(b.loan.startDate);
    });

  const accruedInterestAtDate = round2(
    oppositeCandidates.reduce((s, item) => s + Math.max(0, item.metrics.netInterestDue), 0)
  );

  for (const item of oppositeCandidates) {
    if (remaining <= 0.009) break;
    const maxPayable =
      allocation === 'principal-only'
        ? item.metrics.currentPrincipal
        : allocation === 'interest-only'
          ? item.metrics.netInterestDue
          : item.metrics.totalDue;
    const applyAmt = round2(Math.min(remaining, maxPayable));
    if (applyAmt <= 0) continue;

    const updated = applyPaymentToLoanObject(item.loan, {
      amount: applyAmt,
      allocation,
      paymentDate: entryDate,
      note: payload.note,
      entryGroupId,
      createdAt: stampIso,
    });
    nextLoans[item.idx] = updated;

    const addedPay = updated.payments?.[updated.payments.length - 1];
    if (addedPay) {
      totalInterestDeducted = round2(totalInterestDeducted + (addedPay.interestDeducted || 0));
      totalPrincipalDeducted = round2(totalPrincipalDeducted + (addedPay.principalDeducted || 0));
    }

    settledAmount = round2(settledAmount + applyAmt);
    remaining = round2(Math.max(0, remaining - applyAmt));
  }

  // 2. Carry remaining surplus into same-direction loan (top up matching open loan, or create a new loan tranche)
  let surplusFlippedAmount = 0;
  let createdLoanId: string | undefined;

  if (remaining > 0.009) {
    surplusFlippedAmount = remaining;
    const matchingOpenIdx = nextLoans.findIndex((loan) => {
      if (
        loan.reversedAt ||
        loan.businessId !== payload.businessId ||
        loan.personName.trim().toLowerCase() !== personKey ||
        loan.direction !== sameDir
      ) {
        return false;
      }
      if (loan.startDate > entryDate) return false;
      const m = calculateLoanMetrics(loan, entryDate);
      if (m.isSettled) return false;
      const targetFreq = khataType === 'compound' ? (compoundFrequency || 'half-yearly') : undefined;
      return (
        resolveKhataType(loan) === khataType &&
        (loan.interestType || 'simple') === interestType &&
        m.activeRatePct === ratePct &&
        m.activeRatePeriod === ratePeriod &&
        (loan.dayCountConvention || 'calendar') === dayCountConvention &&
        (khataType !== 'compound' || (m.activeCompoundFrequency || 'half-yearly') === targetFreq)
      );
    });

    if (matchingOpenIdx !== -1) {
      const target = nextLoans[matchingOpenIdx];
      const topUp: InterestLoanPrincipalAddition = {
        id: `add_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        loanId: target.id,
        date: entryDate,
        amount: remaining,
        entryGroupId,
        note: payload.note?.trim(),
        createdAt: stampIso,
      };
      const reconciled = reconcileLoanTimeline({
        ...target,
        settledAt: undefined,
        principalAdditions: [...(target.principalAdditions || []), topUp],
        updatedAt: stampIso,
      });
      nextLoans[matchingOpenIdx] = reconciled;
    } else {
      const newLoanId =
        payload.preferredLoanId || `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      createdLoanId = newLoanId;
      const effectiveRate = khataType === 'no_interest' ? 0 : ratePct;
      const createdLoan: InterestLoan = {
        id: newLoanId,
        businessId: payload.businessId,
        personName: cleanName,
        personPhone: payload.personPhone?.trim() || templateLoan?.personPhone,
        direction: sameDir,
        khataType,
        rateInputMode: ratePeriod === 'year' ? 'pct_year' : 'saikda_month',
        principal: remaining,
        currentPrincipal: remaining,
        ratePct: effectiveRate,
        ratePeriod,
        interestType,
        compoundFrequency,
        dayCountConvention,
        includeStartDay: Boolean(templateLoan?.includeStartDay),
        includeEndDay: Boolean(templateLoan?.includeEndDay),
        roundingMode: templateLoan?.roundingMode || 'exact_paise',
        startDate: entryDate,
        isPaused: false,
        pausePeriods: [],
        rateRevisions: [],
        waivers: [],
        reversedEvents: [],
        entryGroupId,
        note: payload.note?.trim(),
        payments: [],
        principalAdditions: [],
        createdAt: stampIso,
        updatedAt: stampIso,
      };
      const postMetrics = calculateLoanMetrics(createdLoan);
      nextLoans.unshift({
        ...createdLoan,
        currentPrincipal: postMetrics.currentPrincipal,
      });
    }
  }

  return {
    nextLoans,
    entryGroupId,
    settledAmount,
    surplusFlippedAmount,
    createdLoanId,
    accruedInterestAtDate,
    totalInterestDeducted,
    totalPrincipalDeducted,
  };
}

interface ExtractedGroupedEvent {
  entryGroupId: string;
  entrySide: 'gave' | 'got';
  date: string;
  amount: number;
  allocation?: PaymentAllocation;
  khataType?: KhataType;
  ratePct?: number;
  ratePeriod?: InterestRatePeriod;
  interestType?: InterestType;
  compoundFrequency?: CompoundFrequency;
  dayCountConvention?: DayCountConvention;
  note?: string;
  createdAt: string;
  preferredLoanId?: string;
  hadLoanStart: boolean;
}

function replayPartyWaterfallTimeline(
  loans: InterestLoan[],
  businessId: string,
  personName: string,
  personPhone: string | undefined,
  options: {
    targetEvent?: PartyGaveGotStepPayload;
    replaceExistingGroupId?: boolean;
  }
): PartyGaveGotResult {
  const cleanName = personName.trim();
  const personKey = cleanName.toLowerCase();
  const otherLoans: InterestLoan[] = [];
  const activePartyLoans: InterestLoan[] = [];

  for (const loan of loans) {
    if (
      !loan.reversedAt &&
      loan.businessId === businessId &&
      loan.personName.trim().toLowerCase() === personKey
    ) {
      activePartyLoans.push(loan);
    } else {
      otherLoans.push(loan);
    }
  }

  const eventsMap = new Map<string, ExtractedGroupedEvent>();
  const basePartyLoans: InterestLoan[] = [];

  const ensureEvent = (gid: string, fallbackDate: string, side: 'gave' | 'got', createdAt: string) => {
    let ev = eventsMap.get(gid);
    if (!ev) {
      ev = {
        entryGroupId: gid,
        entrySide: side,
        date: fallbackDate,
        amount: 0,
        createdAt,
        hadLoanStart: false,
      };
      eventsMap.set(gid, ev);
    }
    return ev;
  };

  for (const loan of activePartyLoans) {
    if (loan.entryGroupId) {
      const ev = ensureEvent(
        loan.entryGroupId,
        loan.startDate,
        loan.direction === 'given' ? 'gave' : 'got',
        loan.createdAt || loan.startDate
      );
      ev.amount = round2(ev.amount + (Number(loan.principal) || 0));
      ev.hadLoanStart = true;
      ev.preferredLoanId = loan.id;
      ev.khataType = resolveKhataType(loan);
      ev.ratePct = loan.ratePct;
      ev.ratePeriod = loan.ratePeriod;
      ev.interestType = loan.interestType;
      ev.compoundFrequency = loan.compoundFrequency;
      ev.dayCountConvention = loan.dayCountConvention || 'calendar';
      if (!ev.note && loan.note) ev.note = loan.note;
    } else {
      // Standalone base loan: keep it & strip only active grouped children so they replay cleanly
      const cleanedBase = reconcileLoanTimeline({
        ...loan,
        settledAt: undefined,
        payments: (loan.payments || []).filter((p) => Boolean(p.reversedAt) || !p.entryGroupId),
        principalAdditions: (loan.principalAdditions || []).filter(
          (a) => Boolean(a.reversedAt) || !a.entryGroupId
        ),
      });
      basePartyLoans.push(cleanedBase);
    }

    for (const a of loan.principalAdditions || []) {
      if (a.reversedAt || !a.entryGroupId) continue;
      const ev = ensureEvent(
        a.entryGroupId,
        a.date,
        loan.direction === 'given' ? 'gave' : 'got',
        a.createdAt || a.date
      );
      ev.amount = round2(ev.amount + (Number(a.amount) || 0));
      if (!ev.note && a.note) ev.note = a.note;
      if (a.createdAt && a.createdAt < ev.createdAt) ev.createdAt = a.createdAt;
    }

    for (const p of loan.payments || []) {
      if (p.reversedAt || !p.entryGroupId) continue;
      const ev = ensureEvent(
        p.entryGroupId,
        p.paymentDate,
        loan.direction === 'given' ? 'got' : 'gave',
        p.createdAt || p.paymentDate
      );
      ev.amount = round2(ev.amount + (Number(p.amount) || 0));
      ev.allocation = ev.allocation || p.allocation;
      if (!ev.note && p.note) ev.note = p.note;
      if (p.createdAt && p.createdAt < ev.createdAt) ev.createdAt = p.createdAt;
    }
  }

  let targetGroupId = options.targetEvent?.entryGroupId || '';
  if (options.targetEvent) {
    const tgt = options.targetEvent;
    targetGroupId =
      tgt.entryGroupId || `grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const prev = eventsMap.get(targetGroupId);
    const mergedDate = tgt.date || prev?.date || getTodayIso();
    const resolvedInterestType = tgt.interestType ?? prev?.interestType;
    const resolvedKhataType: KhataType | undefined =
      tgt.khataType ??
      (tgt.ratePct === 0
        ? 'no_interest'
        : resolvedInterestType === 'compound'
          ? 'compound'
          : prev?.khataType && prev.khataType !== 'no_interest'
            ? prev.khataType
            : tgt.ratePct !== undefined
              ? 'simple'
              : prev?.khataType);
    eventsMap.set(targetGroupId, {
      entryGroupId: targetGroupId,
      entrySide: tgt.entrySide,
      date: mergedDate,
      amount: round2(tgt.amount),
      allocation: tgt.allocation || prev?.allocation,
      khataType: resolvedKhataType,
      ratePct: tgt.ratePct !== undefined ? tgt.ratePct : prev?.ratePct,
      ratePeriod: tgt.ratePeriod || prev?.ratePeriod,
      interestType: resolvedInterestType,
      compoundFrequency: tgt.compoundFrequency || prev?.compoundFrequency,
      dayCountConvention: tgt.dayCountConvention || prev?.dayCountConvention,
      note: tgt.note !== undefined ? tgt.note : prev?.note,
      createdAt: tgt.createdAt || prev?.createdAt || new Date().toISOString(),
      preferredLoanId: tgt.preferredLoanId || prev?.preferredLoanId,
      hadLoanStart: prev?.hadLoanStart || tgt.ratePct !== undefined,
    });
  }

  const orderedEvents = Array.from(eventsMap.values()).sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.createdAt.localeCompare(b.createdAt);
  });

  let workingLoans: InterestLoan[] = [...otherLoans, ...basePartyLoans];
  let targetResult: PartyGaveGotResult | null = null;

  for (const ev of orderedEvents) {
    const stepRes = applyPartyGaveOrGotSingleStep(workingLoans, {
      businessId,
      personName: cleanName,
      personPhone,
      entrySide: ev.entrySide,
      amount: ev.amount,
      date: ev.date,
      allocation: ev.allocation,
      khataType: ev.hadLoanStart ? ev.khataType : undefined,
      ratePct: ev.hadLoanStart ? ev.ratePct : undefined,
      ratePeriod: ev.hadLoanStart ? ev.ratePeriod : undefined,
      interestType: ev.hadLoanStart ? ev.interestType : undefined,
      compoundFrequency: ev.hadLoanStart ? ev.compoundFrequency : undefined,
      dayCountConvention: ev.hadLoanStart ? ev.dayCountConvention : undefined,
      entryGroupId: ev.entryGroupId,
      note: ev.note,
      createdAt: ev.createdAt,
      preferredLoanId: ev.preferredLoanId,
    });
    workingLoans = stepRes.nextLoans;
    if (targetGroupId && ev.entryGroupId === targetGroupId) {
      targetResult = stepRes;
    }
  }

  if (targetResult) {
    return {
      ...targetResult,
      nextLoans: workingLoans,
    };
  }

  return {
    nextLoans: workingLoans,
    entryGroupId: targetGroupId,
    settledAmount: 0,
    surplusFlippedAmount: 0,
    accruedInterestAtDate: 0,
    totalInterestDeducted: 0,
    totalPrincipalDeducted: 0,
  };
}

/**
 * Pure ByajKhata "You Gave / You Got" transactional entry engine:
 * - 'gave' settles any active 'taken' (borrowed) loans highest-rate-first, then carries surplus
 *   into a matching open 'given' loan top-up or creates a fresh 'given' loan (flipping balance cleanly!).
 * - 'got' settles any active 'given' (lent) loans highest-rate-first, then carries surplus
 *   into a matching open 'taken' loan top-up or creates a fresh 'taken' loan!
 * - If backdated before existing entries of the party, replays the full Interest Deduction Waterfall chronologically.
 * All generated legs share `entryGroupId` so Passbook, Edit, Undo, and Proofsheet stay 100% atomic.
 */
export function applyPartyGaveOrGotToLoansList(
  loans: InterestLoan[],
  payload: PartyGaveGotStepPayload
): PartyGaveGotResult {
  const cleanName = payload.personName.trim();
  const entryDate = payload.date || getTodayIso();
  const personKey = cleanName.toLowerCase();

  // Detect if there is any active grouped transaction strictly AFTER `entryDate` for this party
  let hasLaterGroupedEvent = false;
  for (const l of loans) {
    if (
      l.reversedAt ||
      l.businessId !== payload.businessId ||
      l.personName.trim().toLowerCase() !== personKey
    ) {
      continue;
    }
    if (l.entryGroupId && l.startDate > entryDate) {
      hasLaterGroupedEvent = true;
      break;
    }
    if ((l.payments || []).some((p) => !p.reversedAt && p.entryGroupId && p.paymentDate > entryDate)) {
      hasLaterGroupedEvent = true;
      break;
    }
    if ((l.principalAdditions || []).some((a) => !a.reversedAt && a.entryGroupId && a.date > entryDate)) {
      hasLaterGroupedEvent = true;
      break;
    }
  }

  if (hasLaterGroupedEvent) {
    return replayPartyWaterfallTimeline(loans, payload.businessId, cleanName, payload.personPhone, {
      targetEvent: payload,
      replaceExistingGroupId: Boolean(payload.entryGroupId),
    });
  }

  return applyPartyGaveOrGotSingleStep(loans, payload);
}

/**
 * Pure preview & simulation of modifying an existing passbook entry using the Interest Deduction Waterfall.
 */
export function previewModifyPartyPassbookEntry(
  loans: InterestLoan[],
  entry: Pick<PartyPassbookEntry, 'id' | 'loanId' | 'type' | 'entryGroupId' | 'entrySide'>,
  updates: {
    amount: number;
    date: string;
    note?: string;
    khataType?: KhataType;
    ratePct?: number;
    ratePeriod?: InterestRatePeriod;
    interestType?: InterestType;
    compoundFrequency?: CompoundFrequency;
    dayCountConvention?: DayCountConvention;
  }
): {
  success: boolean;
  updatedLoans: InterestLoan[];
  settledAmount: number;
  surplusFlippedAmount: number;
  accruedInterestAtDate: number;
  totalInterestDeducted: number;
  totalPrincipalDeducted: number;
} {
  const cleanAmount = round2(Math.max(0, Number(updates.amount) || 0));
  const cleanDate = updates.date || getTodayIso();
  const cleanNote = updates.note !== undefined ? updates.note.trim() : undefined;
  if (cleanAmount <= 0) {
    return {
      success: false,
      updatedLoans: loans,
      settledAmount: 0,
      surplusFlippedAmount: 0,
      accruedInterestAtDate: 0,
      totalInterestDeducted: 0,
      totalPrincipalDeducted: 0,
    };
  }

  const targetLoan = loans.find((l) => l.id === entry.loanId);
  if (!targetLoan) {
    return {
      success: false,
      updatedLoans: loans,
      settledAmount: 0,
      surplusFlippedAmount: 0,
      accruedInterestAtDate: 0,
      totalInterestDeducted: 0,
      totalPrincipalDeducted: 0,
    };
  }

  if (entry.entryGroupId) {
    const entrySide = entry.entrySide === 'got' ? 'got' : 'gave';
    const replayRes = replayPartyWaterfallTimeline(
      loans,
      targetLoan.businessId,
      targetLoan.personName,
      targetLoan.personPhone,
      {
        replaceExistingGroupId: true,
        targetEvent: {
          businessId: targetLoan.businessId,
          personName: targetLoan.personName,
          personPhone: targetLoan.personPhone,
          entryGroupId: entry.entryGroupId,
          entrySide,
          amount: cleanAmount,
          date: cleanDate,
          khataType: updates.khataType,
          ratePct: updates.ratePct,
          ratePeriod: updates.ratePeriod,
          interestType: updates.interestType,
          compoundFrequency: updates.compoundFrequency,
          dayCountConvention: updates.dayCountConvention,
          note: cleanNote,
        },
      }
    );
    return {
      success: true,
      updatedLoans: replayRes.nextLoans,
      settledAmount: replayRes.settledAmount,
      surplusFlippedAmount: replayRes.surplusFlippedAmount,
      accruedInterestAtDate: replayRes.accruedInterestAtDate,
      totalInterestDeducted: replayRes.totalInterestDeducted,
      totalPrincipalDeducted: replayRes.totalPrincipalDeducted,
    };
  }

  // Standalone event (non-grouped loan_start / payment / topup)
  let touched = false;
  let accruedInterestAtDate = 0;
  let totalInterestDeducted = 0;
  let totalPrincipalDeducted = 0;

  let nextLoans = loans.map((loan) => {
    if (loan.id !== entry.loanId) return loan;

    if (entry.type === 'loan_start') {
      touched = true;
      const effectiveRate =
        updates.ratePct !== undefined ? Math.max(0, updates.ratePct) : loan.ratePct;
      const nextInterestType: InterestType =
        effectiveRate === 0
          ? 'simple'
          : updates.interestType ||
            (updates.khataType === 'compound'
              ? 'compound'
              : updates.khataType === 'simple'
                ? 'simple'
                : loan.interestType);
      const nextKhataType: KhataType =
        effectiveRate === 0
          ? 'no_interest'
          : updates.khataType ||
            (nextInterestType === 'compound'
              ? 'compound'
              : loan.khataType === 'installment'
                ? 'installment'
                : 'simple');
      const nextCompoundFreq =
        nextInterestType === 'compound'
          ? updates.compoundFrequency || loan.compoundFrequency || 'half-yearly'
          : undefined;
      return reconcileLoanTimeline({
        ...loan,
        principal: cleanAmount,
        startDate: cleanDate,
        note: cleanNote !== undefined ? cleanNote : loan.note,
        khataType: nextKhataType,
        ratePct: effectiveRate,
        ratePeriod: updates.ratePeriod || loan.ratePeriod,
        interestType: nextInterestType,
        compoundFrequency: nextCompoundFreq,
        dayCountConvention: updates.dayCountConvention || loan.dayCountConvention,
        updatedAt: new Date().toISOString(),
      });
    }

    if (entry.type === 'payment') {
      const prePayments = (loan.payments || []).filter((p) => p.id !== entry.id);
      const preMetrics = calculateLoanMetrics({ ...loan, settledAt: undefined, payments: prePayments }, cleanDate);
      accruedInterestAtDate = preMetrics.netInterestDue;
      const nextPayments = (loan.payments || []).map((p) => {
        if (p.id === entry.id) {
          touched = true;
          return {
            ...p,
            amount: cleanAmount,
            paymentDate: cleanDate,
            note: cleanNote !== undefined ? cleanNote : p.note,
          };
        }
        return p;
      });
      if (!touched) return loan;
      const reconciled = reconcileLoanTimeline({
        ...loan,
        settledAt: undefined,
        payments: nextPayments,
        updatedAt: new Date().toISOString(),
      });
      const updatedPay = reconciled.payments?.find((p) => p.id === entry.id);
      if (updatedPay) {
        totalInterestDeducted = updatedPay.interestDeducted || 0;
        totalPrincipalDeducted = updatedPay.principalDeducted || 0;
      }
      return reconciled;
    }

    if (entry.type === 'topup') {
      const nextAdditions = (loan.principalAdditions || []).map((a) => {
        if (a.id === entry.id) {
          touched = true;
          return {
            ...a,
            amount: cleanAmount,
            date: cleanDate,
            note: cleanNote !== undefined ? cleanNote : a.note,
          };
        }
        return a;
      });
      if (!touched) return loan;
      return reconcileLoanTimeline({
        ...loan,
        settledAt: undefined,
        principalAdditions: nextAdditions,
        updatedAt: new Date().toISOString(),
      });
    }

    return loan;
  });

  if (touched) {
    // Also replay any grouped events for this party so subsequent flips stay synchronized
    nextLoans = replayPartyWaterfallTimeline(
      nextLoans,
      targetLoan.businessId,
      targetLoan.personName,
      targetLoan.personPhone,
      {}
    ).nextLoans;
  }

  const settledAmount = round2(totalInterestDeducted + totalPrincipalDeducted);
  return {
    success: touched,
    updatedLoans: nextLoans,
    settledAmount,
    surplusFlippedAmount:
      entry.type === 'payment' ? round2(Math.max(0, cleanAmount - settledAmount)) : cleanAmount,
    accruedInterestAtDate,
    totalInterestDeducted,
    totalPrincipalDeducted,
  };
}

/**
 * Modifies an existing transaction or passbook entry (amount, date, note, rate).
 * Executes the Interest Deduction Waterfall across the party's full timeline and persists changes.
 */
export function modifyPartyPassbookEntry(
  entry: Pick<PartyPassbookEntry, 'id' | 'loanId' | 'type' | 'entryGroupId' | 'entrySide'>,
  updates: {
    amount: number;
    date: string;
    note?: string;
    khataType?: KhataType;
    ratePct?: number;
    ratePeriod?: InterestRatePeriod;
    interestType?: InterestType;
    compoundFrequency?: CompoundFrequency;
    dayCountConvention?: DayCountConvention;
    reason?: string;
  }
): {
  success: boolean;
  updatedLoans: InterestLoan[];
  settledAmount: number;
  surplusFlippedAmount: number;
  accruedInterestAtDate: number;
  totalInterestDeducted: number;
  totalPrincipalDeducted: number;
} {
  const current = loadInterestLoans();
  const res = previewModifyPartyPassbookEntry(current, entry, updates);
  if (res.success) {
    saveInterestLoans(res.updatedLoans);
  }
  return res;
}

export function recordPartyGaveOrGotEntry(payload: PartyGaveGotStepPayload) {
  const current = loadInterestLoans();
  const res = applyPartyGaveOrGotToLoansList(current, payload);
  saveInterestLoans(res.nextLoans);
  return res;
}

/**
 * Audit-safely reverses a Passbook entry (or an entire multi-leg `entryGroupId` cash transaction
 * across settled & newly flipped loans atomically) and deterministically replays all remaining entries.
 */
export function reversePartyPassbookEntry(
  entry: Pick<PartyPassbookEntry, 'id' | 'loanId' | 'type' | 'entryGroupId'>,
  reason?: string
): boolean {
  if (entry.entryGroupId) {
    const current = loadInterestLoans();
    const nowIso = new Date().toISOString();
    const cleanReason = reason?.trim() || 'Reversed entry';
    let touched = false;

    const nextLoans = current.map((loan) => {
      let modified = false;
      let loanReversedAt = loan.reversedAt;
      let loanReversalReason = loan.reversalReason;

      if (loan.entryGroupId === entry.entryGroupId && !loan.reversedAt) {
        loanReversedAt = nowIso;
        loanReversalReason = cleanReason;
        modified = true;
      }

      const nextPayments = (loan.payments || []).map((p) => {
        if (p.entryGroupId === entry.entryGroupId && !p.reversedAt) {
          modified = true;
          return { ...p, reversedAt: nowIso, reversalReason: cleanReason };
        }
        return p;
      });

      const nextAdditions = (loan.principalAdditions || []).map((a) => {
        if (a.entryGroupId === entry.entryGroupId && !a.reversedAt) {
          modified = true;
          return { ...a, reversedAt: nowIso, reversalReason: cleanReason };
        }
        return a;
      });

      if (!modified) return loan;
      touched = true;
      return reconcileLoanTimeline({
        ...loan,
        reversedAt: loanReversedAt,
        reversalReason: loanReversalReason,
        payments: nextPayments,
        principalAdditions: nextAdditions,
        settledAt: undefined,
        updatedAt: nowIso,
      });
    });

    if (touched) {
      saveInterestLoans(nextLoans);
    }
    return touched;
  }

  if (
    entry.type === 'payment' ||
    entry.type === 'topup' ||
    entry.type === 'capitalized' ||
    entry.type === 'waiver' ||
    entry.type === 'rate_change'
  ) {
    return Boolean(reverseLoanEvent(entry.loanId, entry.type, entry.id, reason));
  }
  return false;
}

/**
 * Builds ByajKhata-style mathematical Calculation Breakdown Proofsheet for a party up to `refDateIso`.
 * Guarantees exact parity between individual equation sums and `groupLoansByPerson(loans, refDateIso)` to ₹0.01!
 */
/**
 * Builds calculator-reproducible Calculation Breakdown Proofsheet for a party up to `refDateIso`.
 * Uses ONLY `calcEngine.ts` integer-paise results — shows exact rate (2.5%, never 0.03),
 * honest day-count mode & time fraction (>= 4 decimals), rounding adjustment line, and exact proof equation.
 */
export function buildPartyCalculationBreakdown(
  loans: InterestLoan[],
  refDateIso = getTodayIso(),
  hi = false
): PartyCalculationBreakdown {
  const activeLoans = loans.filter((l) => !l.reversedAt);
  const group = groupLoansByPerson(activeLoans, refDateIso)[0];
  const personName = group?.personName || activeLoans[0]?.personName || '';
  const leadLoan = group?.loans[0]?.loan || activeLoans[0];
  const primaryRatePct = group?.loans[0]?.metrics.activeRatePct ?? leadLoan?.ratePct ?? 0;
  const primaryRatePeriod: InterestRatePeriod =
    group?.loans[0]?.metrics.activeRatePeriod ?? leadLoan?.ratePeriod ?? 'month';
  const primaryInterestType: InterestType =
    group?.loans[0]?.metrics.activeInterestType ?? leadLoan?.interestType ?? 'simple';
  const primaryDayCountConvention: DayCountConvention = leadLoan?.dayCountConvention || 'calendar';
  const hasMixedRates = group?.hasMixedRates ?? false;

  const fmtFormulaLine = (
    amt: number,
    ratePct: number,
    ratePeriod: InterestRatePeriod,
    conv: DayCountConvention,
    fromDate: string,
    toDate: string
  ) => {
    const mode = normalizeDayCountMode(conv);
    const dur = formatSliceDurationHonest(mode, fromDate, toDate, 0, hi);
    const rateExpr =
      mode === 'actual_365'
        ? ratePeriod === 'month'
          ? `(${ratePct}% × 12)/yr`
          : `${ratePct}%`
        : ratePeriod === 'year'
          ? `(${ratePct}% ÷ 12)/mo`
          : `${ratePct}%`;
    const timeExpr = `${dur.timeNum}/${dur.timeDen} [= ${dur.timeDecimalStr}]`;
    const singleLoanPreview = calculateLoanWithEngine(
      {
        id: 'calc_leg',
        personName: '',
        direction: 'given',
        principal: amt,
        ratePct,
        ratePeriod,
        interestType: 'simple',
        dayCountConvention: conv,
        startDate: fromDate,
      },
      toDate
    );
    return {
      dur,
      intAmt: singleLoanPreview.accruedInterest,
      formulaLine: `${formatExactINR(amt)} × ${rateExpr} × (${timeExpr}) = ${formatExactINR(singleLoanPreview.accruedInterest)}`,
    };
  };

  interface RawCalcLeg {
    groupId: string;
    loanId: string;
    date: string;
    sortOrder: number;
    timestampRank: string;
    entrySide: 'gave' | 'got' | 'adjust';
    title: string;
    amount: number;
    principalAmount: number;
    interestAmount: number;
    ratePct: number;
    ratePeriod: InterestRatePeriod;
    interestType: InterestType;
    dayCountConvention: DayCountConvention;
    khataType: KhataType;
    fromDate: string;
    toDate: string;
    months: number;
    days: number;
    totalDays: number;
    durationLabel: string;
    timeMonths: number;
    timeDecimalStr: string;
    timeFormulaLabel: string;
    interestOnPrincipal: number;
    formulaLine: string;
    principalDelta: number;
    interestDelta: number;
    note?: string;
    youGaveCash: number;
    youGotCash: number;
  }

  const rawLegs: RawCalcLeg[] = [];
  const allCompoundCycles: Array<EngineCompoundCycle & { loanId: string }> = [];

  for (const loan of activeLoans) {
    if (loan.startDate > refDateIso) continue;
    const conv: DayCountConvention = loan.dayCountConvention || 'calendar';
    const khata = resolveKhataType(loan);
    const sign = loan.direction === 'given' ? 1 : -1;
    const engineRes = calculateLoanWithEngine(loan, refDateIso);

    for (const cyc of engineRes.compoundCycles) {
      allCompoundCycles.push({ ...cyc, loanId: loan.id });
    }

    const buildLegCalc = (amt: number, fromIso: string, rPct: number, rPeriod: InterestRatePeriod) => {
      if (khata === 'no_interest' || rPct <= 0 || amt <= 0) {
        const mode = normalizeDayCountMode(conv);
        const dur = formatSliceDurationHonest(mode, fromIso, refDateIso, 0, hi);
        return {
          intAmt: 0,
          months: dur.months,
          days: dur.remDays,
          totalDays: dur.timeNum,
          durLabel: hi ? dur.durationHi : dur.durationEn,
          timeMonths: Number(dur.timeDecimalStr),
          timeDecimalStr: dur.timeDecimalStr,
          timeFormulaLabel: dur.timeFractionLabel,
          formulaLine: hi ? 'बिना ब्याज खाता = ₹0' : 'No-interest account = ₹0',
        };
      }
      const res = fmtFormulaLine(amt, rPct, rPeriod, conv, fromIso, refDateIso);
      return {
        intAmt: res.intAmt,
        months: res.dur.months,
        days: res.dur.remDays,
        totalDays: res.dur.timeNum,
        durLabel: hi ? res.dur.durationHi : res.dur.durationEn,
        timeMonths: Number(res.dur.timeDecimalStr),
        timeDecimalStr: res.dur.timeDecimalStr,
        timeFormulaLabel: res.dur.timeFractionLabel,
        formulaLine: res.formulaLine,
      };
    };

    const startRes = buildLegCalc(loan.principal, loan.startDate, loan.ratePct, loan.ratePeriod);
    const rawDirectTotalInt =
      startRes.intAmt +
      (loan.principalAdditions || [])
        .filter((a) => !a.reversedAt && !a.isBahiBadli && a.date <= refDateIso)
        .reduce(
          (s, a) => s + buildLegCalc(a.amount, a.date, loan.ratePct, loan.ratePeriod).intAmt,
          0
        ) -
      engineRes.computedPayments
        .filter((cp) => cp.principalDeducted > 0)
        .reduce(
          (s, cp) =>
            s + buildLegCalc(cp.principalDeducted, cp.paymentDate, loan.ratePct, loan.ratePeriod).intAmt,
          0
        );

    const exactTargetAccrued = engineRes.accruedInterest;
    const correctionOnStart = round2(exactTargetAccrued - rawDirectTotalInt);
    const startIntAdjusted = round2(startRes.intAmt + correctionOnStart);

    // Check if the loan has compound/revisions/pauses/includeStartDay/minDays so start slice formula is 100% reproducible
    const usesExactSlicesFormula =
      Math.abs(correctionOnStart) > 0.01 && engineRes.slices.length > 0;
    const startFormula =
      khata === 'no_interest'
        ? hi ? 'बिना ब्याज = ₹0' : 'Interest-free = ₹0'
        : !usesExactSlicesFormula
          ? startRes.formulaLine
          : engineRes.slices.map((s) => s.formulaText).join(' + ');

    const startLegIdx = rawLegs.length;
    rawLegs.push({
      groupId: loan.entryGroupId || `loan_${loan.id}`,
      loanId: loan.id,
      date: loan.startDate,
      sortOrder: 0,
      timestampRank: loan.createdAt || loan.startDate,
      entrySide: loan.direction === 'given' ? 'gave' : 'got',
      title: loan.direction === 'given' ? (hi ? 'आपने दिया' : 'You Gave') : hi ? 'आपको मिला' : 'You Got',
      amount: loan.principal,
      principalAmount: loan.principal,
      interestAmount: 0,
      ratePct: loan.ratePct,
      ratePeriod: loan.ratePeriod,
      interestType: loan.interestType,
      dayCountConvention: conv,
      khataType: khata,
      fromDate: loan.startDate,
      toDate: refDateIso,
      months: startRes.months,
      days: startRes.days,
      totalDays: startRes.totalDays,
      durationLabel: startRes.durLabel,
      timeMonths: startRes.timeMonths,
      timeDecimalStr: startRes.timeDecimalStr,
      timeFormulaLabel: startRes.timeFormulaLabel,
      interestOnPrincipal: round2(Math.max(0, startIntAdjusted)),
      formulaLine: startFormula,
      principalDelta: round2(sign * loan.principal),
      interestDelta: round2(sign * startIntAdjusted),
      note: loan.note,
      youGaveCash: loan.direction === 'given' ? loan.principal : 0,
      youGotCash: loan.direction === 'taken' ? loan.principal : 0,
    });

    for (const a of loan.principalAdditions || []) {
      if (a.reversedAt || a.date > refDateIso) continue;
      const addRes = a.isBahiBadli
        ? buildLegCalc(0, a.date, loan.ratePct, loan.ratePeriod)
        : buildLegCalc(a.amount, a.date, loan.ratePct, loan.ratePeriod);
      const capInt = a.isBahiBadli ? a.interestCapitalized || a.amount : 0;
      const intImpact = round2(sign * addRes.intAmt - sign * capInt);
      rawLegs.push({
        groupId: a.entryGroupId || `add_${a.id}`,
        loanId: loan.id,
        date: a.date,
        sortOrder: 1,
        timestampRank: a.createdAt || a.date,
        entrySide: a.isBahiBadli ? 'adjust' : loan.direction === 'given' ? 'gave' : 'got',
        title: a.isBahiBadli
          ? hi ? 'बही बदली (ब्याज मूलधन में)' : 'Interest Capitalized'
          : loan.direction === 'given'
            ? hi ? 'आपने दिया' : 'You Gave'
            : hi ? 'आपको मिला' : 'You Got',
        amount: a.amount,
        principalAmount: a.amount,
        interestAmount: 0,
        ratePct: loan.ratePct,
        ratePeriod: loan.ratePeriod,
        interestType: loan.interestType,
        dayCountConvention: conv,
        khataType: khata,
        fromDate: a.date,
        toDate: refDateIso,
        months: addRes.months,
        days: addRes.days,
        totalDays: addRes.totalDays,
        durationLabel: addRes.durLabel,
        timeMonths: addRes.timeMonths,
        timeDecimalStr: addRes.timeDecimalStr,
        timeFormulaLabel: addRes.timeFormulaLabel,
        interestOnPrincipal: addRes.intAmt,
        formulaLine: a.isBahiBadli
          ? hi
            ? `मूलधन में जुड़ा ब्याज = ${formatExactINR(a.amount)}`
            : `Capitalized to principal = ${formatExactINR(a.amount)}`
          : addRes.formulaLine,
        principalDelta: round2(sign * a.amount),
        interestDelta: intImpact,
        note: a.note,
        youGaveCash: !a.isBahiBadli && loan.direction === 'given' ? a.amount : 0,
        youGotCash: !a.isBahiBadli && loan.direction === 'taken' ? a.amount : 0,
      });
    }

    const payById = new Map((loan.payments || []).map((p) => [p.id, p]));
    for (const cp of engineRes.computedPayments) {
      const origPay = payById.get(cp.id);
      const payRes = buildLegCalc(cp.principalDeducted, cp.paymentDate, loan.ratePct, loan.ratePeriod);
      const totalIntImpact = round2((cp.interestDeducted || 0) + payRes.intAmt);
      rawLegs.push({
        groupId: origPay?.entryGroupId || `pay_${cp.id}`,
        loanId: loan.id,
        date: cp.paymentDate,
        sortOrder: 5,
        timestampRank: origPay?.createdAt || cp.paymentDate,
        entrySide: loan.direction === 'given' ? 'got' : 'gave',
        title: loan.direction === 'given' ? (hi ? 'आपको मिला' : 'You Got') : hi ? 'आपने दिया' : 'You Gave',
        amount: cp.amount,
        principalAmount: cp.principalDeducted,
        interestAmount: cp.interestDeducted,
        ratePct: loan.ratePct,
        ratePeriod: loan.ratePeriod,
        interestType: loan.interestType,
        dayCountConvention: conv,
        khataType: khata,
        fromDate: cp.paymentDate,
        toDate: refDateIso,
        months: payRes.months,
        days: payRes.days,
        totalDays: payRes.totalDays,
        durationLabel: payRes.durLabel,
        timeMonths: payRes.timeMonths,
        timeDecimalStr: payRes.timeDecimalStr,
        timeFormulaLabel: payRes.timeFormulaLabel,
        interestOnPrincipal: payRes.intAmt,
        formulaLine:
          cp.principalDeducted > 0
            ? payRes.formulaLine
            : hi
              ? `ब्याज में कटा = ${formatExactINR(cp.interestDeducted)}`
              : `Applied to Interest = ${formatExactINR(cp.interestDeducted)}`,
        principalDelta: round2(-sign * cp.principalDeducted),
        interestDelta: round2(-sign * totalIntImpact),
        note: origPay?.note,
        youGaveCash: loan.direction === 'taken' ? cp.amount : 0,
        youGotCash: loan.direction === 'given' ? cp.amount : 0,
      });
    }

    for (const w of loan.waivers || []) {
      if (w.reversedAt || w.date > refDateIso) continue;
      rawLegs.push({
        groupId: `waive_${w.id}`,
        loanId: loan.id,
        date: w.date,
        sortOrder: 6,
        timestampRank: w.createdAt || w.date,
        entrySide: 'adjust',
        title: hi ? 'छूट / माफ़ी' : 'Waiver / Settlement Discount',
        amount: w.totalWaived,
        principalAmount: w.waivedPrincipal,
        interestAmount: w.waivedInterest,
        ratePct: loan.ratePct,
        ratePeriod: loan.ratePeriod,
        interestType: loan.interestType,
        dayCountConvention: conv,
        khataType: khata,
        fromDate: w.date,
        toDate: refDateIso,
        months: 0,
        days: 0,
        totalDays: 0,
        durationLabel: hi ? '0 दिन' : '0 days',
        timeMonths: 0,
        timeDecimalStr: '0.0000',
        timeFormulaLabel: hi ? '0 = 0.0000' : '0 = 0.0000',
        interestOnPrincipal: 0,
        formulaLine: hi ? `माफ़ी राशि = ${formatExactINR(w.totalWaived)}` : `Waiver applied = ${formatExactINR(w.totalWaived)}`,
        principalDelta: round2(-sign * (w.waivedPrincipal || 0)),
        interestDelta: round2(-sign * (w.waivedInterest || 0)),
        note: w.note,
        youGaveCash: 0,
        youGotCash: 0,
      });
    }

    // Reconcile this loan's legs strictly to `sign * engineRes.netInterestDue`
    const loanLegs = rawLegs.slice(startLegIdx);
    const loanIntSum = round2(loanLegs.reduce((s, l) => s + l.interestDelta, 0));
    const expectedLoanInt = round2(sign * engineRes.netInterestDue);
    if (Math.abs(expectedLoanInt - loanIntSum) > 0.001) {
      rawLegs[startLegIdx].interestDelta = round2(
        rawLegs[startLegIdx].interestDelta + (expectedLoanInt - loanIntSum)
      );
    }
  }

  rawLegs.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.timestampRank.localeCompare(b.timestampRank);
  });

  // Merge grouped settlement+flip legs into single coherent step items
  const mergedLegs: RawCalcLeg[] = [];
  const legGroupIdx = new Map<string, number>();

  for (const leg of rawLegs) {
    const idx = legGroupIdx.get(leg.groupId);
    if (idx !== undefined) {
      const target = mergedLegs[idx];
      target.amount = round2(target.amount + leg.amount);
      target.principalAmount = round2(target.principalAmount + leg.principalAmount);
      target.interestAmount = round2(target.interestAmount + leg.interestAmount);
      target.principalDelta = round2(target.principalDelta + leg.principalDelta);
      target.interestDelta = round2(target.interestDelta + leg.interestDelta);
      target.interestOnPrincipal = round2(target.interestOnPrincipal + leg.interestOnPrincipal);
      target.youGaveCash = round2(target.youGaveCash + leg.youGaveCash);
      target.youGotCash = round2(target.youGotCash + leg.youGotCash);
      const recalculated = fmtFormulaLine(
        target.principalAmount,
        target.ratePct,
        target.ratePeriod,
        target.dayCountConvention,
        target.fromDate,
        target.toDate
      );
      target.formulaLine = recalculated.formulaLine;
      continue;
    }
    legGroupIdx.set(leg.groupId, mergedLegs.length);
    mergedLegs.push({ ...leg });
  }

  const netPrincipalPending = group ? round2(group.givenPrincipal - group.takenPrincipal) : 0;
  const netInterestPending = group ? round2(group.givenInterest - group.takenInterest) : 0;
  const netTotalPending = group ? round2(group.givenDue - group.takenDue) : 0;
  const roundingAdjustment = group
    ? round2(
        group.loans.reduce(
          (s, item) => s + (item.loan.direction === 'given' ? 1 : -1) * item.metrics.roundingAdjustment,
          0
        )
      )
    : 0;

  // Align sub-paisa drift on equation terms cleanly
  const sumStepPrincipal = round2(mergedLegs.reduce((s, l) => s + l.principalDelta, 0));
  const sumStepInterest = round2(mergedLegs.reduce((s, l) => s + l.interestDelta, 0));
  if (mergedLegs.length > 0 && Math.abs(netInterestPending - sumStepInterest) > 0 && Math.abs(netInterestPending - sumStepInterest) <= 0.1) {
    const firstIntIdx = mergedLegs.findIndex((l) => Math.abs(l.interestDelta) > 0);
    if (firstIntIdx !== -1) {
      mergedLegs[firstIntIdx].interestDelta = round2(
        mergedLegs[firstIntIdx].interestDelta + (netInterestPending - sumStepInterest)
      );
    }
  }
  if (mergedLegs.length > 0 && Math.abs(netPrincipalPending - sumStepPrincipal) > 0 && Math.abs(netPrincipalPending - sumStepPrincipal) <= 0.1) {
    const firstPrinIdx = mergedLegs.findIndex((l) => Math.abs(l.principalDelta) > 0);
    if (firstPrinIdx !== -1) {
      mergedLegs[firstPrinIdx].principalDelta = round2(
        mergedLegs[firstPrinIdx].principalDelta + (netPrincipalPending - sumStepPrincipal)
      );
    }
  }

  const steps: CalculationStepItem[] = mergedLegs.map((leg, i) => ({
    index: i + 1,
    groupId: leg.groupId,
    loanId: leg.loanId,
    date: leg.date,
    entrySide: leg.entrySide,
    title: leg.title,
    amount: leg.amount,
    principalAmount: leg.principalAmount,
    interestAmount: leg.interestAmount,
    ratePct: leg.ratePct,
    ratePeriod: leg.ratePeriod,
    interestType: leg.interestType,
    dayCountConvention: leg.dayCountConvention,
    khataType: leg.khataType,
    fromDate: leg.fromDate,
    toDate: leg.toDate,
    months: leg.months,
    days: leg.days,
    totalDays: leg.totalDays,
    durationLabel: leg.durationLabel,
    timeMonths: leg.timeMonths,
    timeDecimalStr: leg.timeDecimalStr,
    timeFormulaLabel: leg.timeFormulaLabel,
    interestOnPrincipal: leg.interestOnPrincipal,
    formulaLine: leg.formulaLine,
    totalInterestImpact: round2(Math.abs(leg.interestDelta)),
    effectiveAmount: round2(leg.principalAmount + Math.abs(leg.interestDelta)),
    principalDelta: leg.principalDelta,
    interestDelta: leg.interestDelta,
    note: leg.note,
  }));

  const totalYouGave = round2(mergedLegs.reduce((s, l) => s + l.youGaveCash, 0));
  const totalYouGot = round2(mergedLegs.reduce((s, l) => s + l.youGotCash, 0));
  const netInterestCostOrEarned = round2(Math.abs(netTotalPending - (totalYouGave - totalYouGot)));

  const dayCountRuleLabel = hasMixedRates
    ? hi ? 'मिश्रित नियम (प्रत्येक खाते के अनुसार)' : 'Mixed rules (per loan)'
    : getDayCountRuleLabel(primaryDayCountConvention, hi);

  const formulaHeadline =
    primaryInterestType === 'compound'
      ? hi
        ? 'चक्रवृद्धि ब्याज = हर चक्र समापन पर ब्याज मूलधन में जुड़कर अगला साधारण ब्याज'
        : 'Compound Interest = Simple accrual per cycle, unpaid interest added at settlement dates'
      : primaryDayCountConvention === 'actual_365'
        ? hi
          ? 'ब्याज = मूलधन × (सालाना दर %) × (असली दिन / 365)'
          : 'Interest = Principal × (Annual Rate %) × (Actual Days / 365)'
        : primaryDayCountConvention === 'mahajani_30'
          ? hi
            ? 'ब्याज = मूलधन × (मासिक दर %) × (पूरे माह + बचे दिन/30)'
            : 'Interest = Principal × (Monthly Rate %) × (Whole Months + Leftover Days/30)'
          : hi
            ? 'ब्याज = मूलधन × (मासिक दर %) × (असली दिन / 30)'
            : 'Interest = Principal × (Monthly Rate %) × (Actual Days / 30)';

  return {
    personName,
    refDateIso,
    primaryRatePct,
    primaryRatePeriod,
    primaryInterestType,
    primaryDayCountConvention,
    hasMixedRates,
    rateSummaryLabel: hi
      ? group?.rateSummaryLabelHi || formatSaikdaRate(primaryRatePct, primaryRatePeriod, true)
      : group?.rateSummaryLabelEn || formatSaikdaRate(primaryRatePct, primaryRatePeriod, false),
    dayCountRuleLabel,
    formulaHeadline,
    steps,
    principalTerms: steps.map((s) => s.principalDelta),
    interestTerms: steps.map((s) => s.interestDelta),
    netPrincipalPending,
    netInterestPending,
    roundingAdjustment,
    totalOverpayment: group?.totalOverpayment ?? 0,
    netTotalPending,
    totalYouGave,
    totalYouGot,
    netInterestCostOrEarned,
    proofEquation:
      group?.proofEquation ||
      `Principal ₹0 + Interest ₹0 - Payments ₹0 = Balance ₹0`,
    compoundCycles: allCompoundCycles,
    shadowMismatchCount: group?.shadowMismatchCount ?? 0,
    shadowMismatchDetails: group?.shadowMismatchDetails ?? [],
  };
}

export function deleteInterestLoan(loanId: string): void {
  const current = loadInterestLoans();
  const filtered = current.filter((l) => l.id !== loanId);
  saveInterestLoans(filtered);
}

export interface CompoundMilestoneItem {
  cycleIndex: number;
  startDate: string;
  endDate: string;
  isCompleted: boolean;
  days: number;
  principalBefore: number;
  interestEarned: number;
  interestPaidOrWaivedInCycle: number;
  interestCapitalized: number;
  principalPaidInCycle: number;
  principalAddedInCycle: number;
  principalAfter: number;
  settlementOutcome: EngineCompoundSettlementOutcome;
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  frequency: CompoundFrequency;
}

export function buildCompoundCapitalizationMilestones(
  loan: InterestLoan,
  refDateIso = getTodayIso()
): CompoundMilestoneItem[] {
  const engineRes = calculateLoanWithEngine(loan, refDateIso);
  return engineRes.compoundCycles.map((c) => ({
    cycleIndex: c.cycleIndex,
    startDate: c.startDate,
    endDate: c.endDate,
    isCompleted: c.isCompleted,
    days: c.days,
    principalBefore: c.principalBefore,
    interestEarned: c.interestEarned,
    interestPaidOrWaivedInCycle: c.interestPaidOrWaivedInCycle,
    interestCapitalized: c.interestCapitalized,
    principalPaidInCycle: c.principalPaidInCycle,
    principalAddedInCycle: c.principalAddedInCycle,
    principalAfter: c.principalAfter,
    settlementOutcome: c.settlementOutcome,
    ratePct: c.ratePct,
    ratePeriod: c.ratePeriod,
    frequency: c.frequency,
  }));
}


