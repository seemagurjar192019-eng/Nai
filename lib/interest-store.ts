'use client';

import { formatExactINR } from './i18n';

export type InterestRatePeriod = 'month' | 'year';
export type InterestType = 'simple' | 'compound';
export type KhataType = 'no_interest' | 'simple' | 'compound' | 'installment';
export type RateInputMode = 'saikda_month' | 'pct_month' | 'pct_year';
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
}

export interface InstallmentItem {
  sequence: number;
  dueDate: string;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: InstallmentStatus;
}

export interface InstallmentSummary {
  config: InstallmentConfig;
  items: InstallmentItem[];
  totalExpected: number;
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
  dayCountConvention?: 'calendar' | 'mahajani_30';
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
  khataType: KhataType;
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
  installmentSummary?: InstallmentSummary;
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
  dayCountConvention?: DayCountConvention;
  durationDaysToRef?: number;
  note?: string;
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
  timeFormulaLabel: string;
  interestOnPrincipal: number;
  formulaLine: string;
  totalInterestImpact: number;
  effectiveAmount: number;
  principalDelta: number;
  interestDelta: number;
  note?: string;
}

export interface PartyCalculationBreakdown {
  personName: string;
  refDateIso: string;
  primaryRatePct: number;
  primaryRatePeriod: InterestRatePeriod;
  primaryInterestType: InterestType;
  primaryDayCountConvention: DayCountConvention;
  formulaHeadline: string;
  steps: CalculationStepItem[];
  principalTerms: number[];
  interestTerms: number[];
  netPrincipalPending: number; // + = you'll get, - = you'll give
  netInterestPending: number;  // + = you'll get, - = you'll give
  netTotalPending: number;     // + = you'll get, - = you'll give
  totalYouGave: number;
  totalYouGot: number;
  netInterestCostOrEarned: number;
}

export interface PortfolioDueReminder {
  loan: InterestLoan;
  metrics: LoanMetrics;
  reasonType: 'overdue_due_date' | 'installment_overdue' | 'installment_upcoming' | 'monthly_reminder';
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
  const ms = parseIsoDayMs(isoDate) ?? parseIsoDayMs(getTodayIso()) ?? Date.now();
  return msToIsoDay(ms + days * 86_400_000);
}

export function addMonthsToIso(isoDate: string, months: number): string {
  const ms = parseIsoDayMs(isoDate) ?? parseIsoDayMs(getTodayIso()) ?? Date.now();
  const dt = new Date(ms);
  const origDay = dt.getUTCDate();
  const targetYear = dt.getUTCFullYear() + Math.floor((dt.getUTCMonth() + months) / 12);
  const targetMonth = ((dt.getUTCMonth() + months) % 12 + 12) % 12;
  const lastDayOfTarget = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const day = Math.min(origDay, lastDayOfTarget);
  return msToIsoDay(Date.UTC(targetYear, targetMonth, day));
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toPaise(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100);
}

function round2(n: number): number {
  return toPaise(n) / 100;
}

function applyRounding(n: number, mode?: RoundingMode): number {
  if (mode === 'nearest_rupee') {
    return Math.round(n + Number.EPSILON);
  }
  return round2(n);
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
 * Formats exact human-readable duration like ByajKhata ("3 months 14 days" / "3 महीने 14 दिन").
 */
export function formatHumanDuration(
  startDate: string,
  endDate: string,
  convention: DayCountConvention = 'calendar',
  hi = false
): { months: number; days: number; totalDays: number; label: string; shortLabel: string } {
  const startMs = parseIsoDayMs(startDate);
  const endMs = parseIsoDayMs(endDate);
  if (startMs === null || endMs === null || endMs <= startMs) {
    return {
      months: 0,
      days: 0,
      totalDays: 0,
      label: hi ? 'आज (0 दिन)' : 'Today (0d)',
      shortLabel: hi ? '0 दि' : '0d',
    };
  }

  let months = 0;
  let days = 0;
  let totalDays = 0;

  if (convention === 'mahajani_30') {
    totalDays = computeMahajaniDayEquivalent(startMs, endMs);
    months = Math.floor(totalDays / 30);
    days = totalDays % 30;
  } else {
    totalDays = Math.max(0, Math.round((endMs - startMs) / 86_400_000));
    const s = new Date(startMs);
    const e = new Date(endMs);
    let mDiff = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth());
    const anchorAfterMonths = Date.parse(addMonthsToIso(startDate, mDiff) + 'T00:00:00Z');
    if (anchorAfterMonths > endMs) {
      mDiff = Math.max(0, mDiff - 1);
    }
    const anchorMs = Date.parse(addMonthsToIso(startDate, mDiff) + 'T00:00:00Z');
    months = Math.max(0, mDiff);
    days = Math.max(0, Math.round((endMs - anchorMs) / 86_400_000));
  }

  const label = hi
    ? months > 0 && days > 0
      ? `${months} महीने ${days} दिन`
      : months > 0
        ? `${months} महीने`
        : `${days} दिन`
    : months > 0 && days > 0
      ? `${months} ${months === 1 ? 'month' : 'months'} ${days} ${days === 1 ? 'day' : 'days'}`
      : months > 0
        ? `${months} ${months === 1 ? 'month' : 'months'}`
        : `${days} ${days === 1 ? 'day' : 'days'}`;

  const shortLabel = hi
    ? months > 0 && days > 0
      ? `${months}माह ${days}दि`
      : months > 0
        ? `${months}माह`
        : `${days}दि`
    : months > 0 && days > 0
      ? `${months}m ${days}d`
      : months > 0
        ? `${months}m`
        : `${days}d`;

  return { months, days, totalDays, label, shortLabel };
}

/**
 * Generates an itemized installment schedule & evaluates Paid/Partial/Overdue status dynamically from cumulative payments.
 */
export function evaluateInstallmentSchedule(
  loan: InterestLoan,
  refDateIso = getTodayIso(),
  isSettledOverride = false
): InstallmentSummary | undefined {
  const cfg = loan.installmentConfig;
  if (!cfg || cfg.count <= 0 || cfg.installmentAmount <= 0) return undefined;

  const activePayments = (loan.payments || []).filter(
    (p) => !p.reversedAt && p.paymentDate <= refDateIso
  );
  const totalPaid = round2(activePayments.reduce((s, p) => s + Math.max(0, Number(p.amount) || 0), 0));
  let remainingPaidPool = totalPaid;

  const firstDueDate = cfg.startDate || (
    cfg.frequency === 'daily'
      ? addDaysToIso(loan.startDate, 1)
      : cfg.frequency === 'weekly'
        ? addDaysToIso(loan.startDate, 7)
        : addMonthsToIso(loan.startDate, 1)
  );

  const items: InstallmentItem[] = [];
  let paidCount = 0;
  let partialCount = 0;
  let overdueCount = 0;
  let upcomingCount = 0;
  let nextDueDate: string | undefined;
  let nextDueAmount = 0;

  for (let i = 0; i < cfg.count; i++) {
    const dueDate =
      cfg.frequency === 'daily'
        ? addDaysToIso(firstDueDate, i)
        : cfg.frequency === 'weekly'
          ? addDaysToIso(firstDueDate, i * 7)
          : addMonthsToIso(firstDueDate, i);

    const expected = round2(cfg.installmentAmount);
    const allocated = round2(Math.min(expected, Math.max(0, remainingPaidPool)));
    remainingPaidPool = round2(Math.max(0, remainingPaidPool - allocated));
    const rem = round2(Math.max(0, expected - allocated));

    let status: InstallmentStatus;
    if (isSettledOverride || rem <= 0) {
      status = isSettledOverride && allocated < expected ? 'settled' : 'paid';
      paidCount++;
    } else if (dueDate < refDateIso) {
      status = 'overdue';
      overdueCount++;
      if (allocated > 0) partialCount++;
      if (!nextDueDate) {
        nextDueDate = dueDate;
        nextDueAmount = rem;
      }
    } else if (allocated > 0) {
      status = 'partial';
      partialCount++;
      if (!nextDueDate) {
        nextDueDate = dueDate;
        nextDueAmount = rem;
      }
    } else {
      status = 'upcoming';
      upcomingCount++;
      if (!nextDueDate) {
        nextDueDate = dueDate;
        nextDueAmount = rem;
      }
    }

    items.push({
      sequence: i + 1,
      dueDate,
      expectedAmount: expected,
      paidAmount: allocated,
      remainingAmount: rem,
      status,
    });
  }

  return {
    config: cfg,
    items,
    totalExpected: round2(cfg.count * cfg.installmentAmount),
    totalPaid,
    paidCount,
    partialCount,
    overdueCount,
    upcomingCount,
    nextDueDate,
    nextDueAmount,
  };
}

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
 * Supports: No-Interest (0%), Simple, Compound (monthly/quarterly/half-yearly/yearly), Installment/EMI,
 * Reversed-event deterministic replay, Mahajani 30-day vs Calendar, Start/End day inclusivity, and Rounding.
 */
export function calculateLoanMetrics(
  loan: InterestLoan,
  refDateIso = getTodayIso()
): LoanMetrics {
  const resolvedType = resolveKhataType(loan);
  const isNoInterest = resolvedType === 'no_interest';
  const startIso = loan.startDate || refDateIso;
  const startMs = parseIsoDayMs(startIso) ?? parseIsoDayMs(refDateIso) ?? Date.now();
  const refMs = parseIsoDayMs(refDateIso) ?? startMs;
  const endMs = Math.max(startMs, refMs);
  const effectiveEndIso = msToIsoDay(endMs);
  const settledMs = loan.settledAt ? parseIsoDayMs(loan.settledAt) : null;

  const convention: DayCountConvention = loan.dayCountConvention || 'calendar';
  const durationEn = formatHumanDuration(startIso, effectiveEndIso, convention, false);
  const durationHi = formatHumanDuration(startIso, effectiveEndIso, convention, true);
  const totalDaysElapsed =
    convention === 'mahajani_30'
      ? computeMahajaniDayEquivalent(startMs, endMs)
      : Math.max(0, Math.round((endMs - startMs) / 86_400_000));
  const pausePeriods = getEffectivePausePeriods(loan);

  const revisions = isNoInterest
    ? []
    : [...(loan.rateRevisions || [])]
        .filter((r) => !r.reversedAt && parseIsoDayMs(r.effectiveDate) !== null)
        .sort((a, b) => (parseIsoDayMs(a.effectiveDate) || 0) - (parseIsoDayMs(b.effectiveDate) || 0));

  const additions = (loan.principalAdditions || []).filter((a) => {
    if (a.reversedAt) return false;
    const ms = parseIsoDayMs(a.date);
    return ms !== null && ms <= endMs;
  });

  const payments = (loan.payments || []).filter((p) => {
    if (p.reversedAt) return false;
    const ms = parseIsoDayMs(p.paymentDate);
    return ms !== null && ms <= endMs;
  });

  const waivers = (loan.waivers || []).filter((w) => {
    if (w.reversedAt) return false;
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
  let segType: InterestType = isNoInterest ? 'simple' : loan.interestType;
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

  if (!isNoInterest) {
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
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  // Track cumulative principal using integer paise to prevent float drift
  const getPrincipalAt = (atMs: number): number => {
    let paise = toPaise(Math.max(0, Number(loan.principal) || 0));
    for (const a of additions) {
      const ms = parseIsoDayMs(a.date);
      if (ms !== null && ms <= atMs) {
        paise += toPaise(Math.max(0, Number(a.amount) || 0));
      }
    }
    for (const pay of payments) {
      const ms = parseIsoDayMs(pay.paymentDate);
      if (ms !== null && ms <= atMs) {
        paise -= toPaise(Math.max(0, Number(pay.principalDeducted) || 0));
      }
    }
    for (const w of waivers) {
      const ms = parseIsoDayMs(w.date);
      if (ms !== null && ms <= atMs) {
        paise -= toPaise(Math.max(0, Number(w.waivedPrincipal) || 0));
      }
    }
    return Math.max(0, paise / 100);
  };

  const getRateAt = (atMs: number): {
    ratePct: number;
    ratePeriod: InterestRatePeriod;
    interestType: InterestType;
    compoundFrequency: CompoundFrequency;
  } => {
    if (isNoInterest) {
      return {
        ratePct: 0,
        ratePeriod: loan.ratePeriod || 'month',
        interestType: 'simple',
        compoundFrequency: 'monthly',
      };
    }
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

  const isMahajani = convention === 'mahajani_30';
  const daysPerYear = isMahajani ? 360 : 365;

  let rawGrossInterest = 0;
  let uncompoundedCycleInterest = 0; // Interest earned in current compounding cycle, not yet rolled over
  let compoundedUnpaidInterest = 0;  // Prior cycles' unpaid interest that has already rolled into base
  let activeDays = 0;
  let startDayApplied = false;
  let endDayApplied = false;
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
    if (loan.includeStartDay && !startDayApplied && !pausedSlice && compoundingBase > 0 && !isNoInterest) {
      sliceDays += 1;
      startDayApplied = true;
    }
    const isLastSlice = i === boundaries.length - 2;
    if (loan.includeEndDay && isLastSlice && !endDayApplied && !pausedSlice && compoundingBase > 0 && !isNoInterest) {
      sliceDays += 1;
      endDayApplied = true;
    }

    let sliceInterest = 0;
    if (!isNoInterest && !pausedSlice && compoundingBase > 0 && ratePct > 0) {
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
  if (!isNoInterest && (loan.includeStartDay || loan.includeEndDay) && !startDayApplied && !endDayApplied && endMs === startMs && !isPausedNowEarly) {
    const baseP = getPrincipalAt(endMs);
    const activeRate0 = getRateAt(endMs);
    if (baseP > 0 && activeRate0.ratePct > 0) {
      const dayCount0 = (loan.includeStartDay ? 1 : 0) + (loan.includeEndDay && !loan.includeStartDay ? 1 : 0);
      const dailyPct0 =
        activeRate0.ratePeriod === 'month'
          ? activeRate0.ratePct / 100 / 30
          : activeRate0.ratePct / 100 / daysPerYear;
      const day0Interest = baseP * dailyPct0 * dayCount0;
      rawGrossInterest += day0Interest;
      activeDays += dayCount0;
      slices.push({
        fromDate: msToIsoDay(startMs),
        toDate: msToIsoDay(endMs),
        days: dayCount0,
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
  if (!isNoInterest && minDays > 0 && activeDays < minDays && !isPausedNowEarly && (settledMs === null || settledMs > endMs)) {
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
    !isNoInterest &&
    loan.isPaused &&
    loan.accruedInterestPaused !== undefined &&
    (!loan.pausePeriods || loan.pausePeriods.length === 0) &&
    revisions.length === 0;

  const grossInterest = isNoInterest
    ? 0
    : hasLegacyPausedSnapshot
      ? Math.max(0, loan.accruedInterestPaused ?? 0)
      : Math.max(0, applyRounding(rawGrossInterest, loan.roundingMode));

  let totalInterestPaidPaise = 0;
  let totalPrincipalPaidPaise = 0;
  for (const p of payments) {
    totalInterestPaidPaise += toPaise(p.interestDeducted || 0);
    totalPrincipalPaidPaise += toPaise(p.principalDeducted || 0);
  }

  let totalInterestWaivedPaise = 0;
  let totalWaivedPaise = 0;
  for (const w of waivers) {
    totalInterestWaivedPaise += toPaise(w.waivedInterest || 0);
    totalWaivedPaise += toPaise(w.totalWaived || 0);
  }

  let totalInterestCapitalizedPaise = 0;
  for (const a of additions) {
    totalInterestCapitalizedPaise += toPaise(Math.max(0, Number(a.interestCapitalized) || 0));
  }

  const currentPrincipal = getPrincipalAt(endMs);
  const totalInterestPaid = totalInterestPaidPaise / 100;
  const totalPrincipalPaid = totalPrincipalPaidPaise / 100;
  const totalPaid = (totalInterestPaidPaise + totalPrincipalPaidPaise) / 100;
  const totalInterestWaived = totalInterestWaivedPaise / 100;
  const totalWaived = totalWaivedPaise / 100;
  const totalInterestCapitalized = totalInterestCapitalizedPaise / 100;

  const netInterestDue = isNoInterest
    ? 0
    : Math.max(
        0,
        applyRounding(
          grossInterest - totalInterestPaid - totalInterestWaived - totalInterestCapitalized,
          loan.roundingMode
        )
      );
  const totalDue =
    settledMs !== null && endMs >= settledMs
      ? 0
      : applyRounding(currentPrincipal + netInterestDue, loan.roundingMode);

  const activeRate = getRateAt(endMs);
  const isPausedNow = isMsPaused(endMs, pausePeriods, settledMs);
  const dailyPctNow = isNoInterest
    ? 0
    : activeRate.ratePeriod === 'month'
      ? activeRate.ratePct / 100 / 30
      : activeRate.ratePct / 100 / daysPerYear;
  const dailyRate =
    isNoInterest || isPausedNow || currentPrincipal <= 0
      ? 0
      : round2(currentPrincipal * dailyPctNow);

  const isSettled = totalDue <= 0;
  const installmentSummary = evaluateInstallmentSchedule(loan, effectiveEndIso, isSettled);

  const dueMs = loan.dueDate ? parseIsoDayMs(loan.dueDate) : null;
  const isOverdue =
    !isSettled &&
    ((dueMs !== null && endMs > dueMs && totalDue > 0) ||
      (installmentSummary ? installmentSummary.overdueCount > 0 : false));

  const extraDay = (loan.includeStartDay && endMs === startMs && activeDays > 0) ? 1 : 0;

  return {
    khataType: resolvedType,
    daysElapsed: Math.max(totalDaysElapsed, extraDay),
    activeDays,
    humanDurationEn: durationEn.label,
    humanDurationHi: durationHi.label,
    shortDurationEn: durationEn.shortLabel,
    shortDurationHi: durationHi.shortLabel,
    dailyRate,
    accruedInterest: grossInterest,
    totalPaid,
    totalInterestPaid,
    totalPrincipalPaid,
    totalWaived,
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
    installmentSummary,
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
      netDue: round2(givenDue - takenDue),
      netDirection: round2(givenDue - takenDue) > 0.005 ? 'given' : round2(givenDue - takenDue) < -0.005 ? 'taken' : 'settled',
      activeCount,
      overdueCount,
      hasInstallment: enriched.some((e) => e.metrics.khataType === 'installment'),
      isAllPaused: activeItems.length > 0 && activeItems.every((e) => e.metrics.isPausedNow),
      isAllSettled: activeItems.length === 0,
      highestRateLoanId,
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
      dayCountConvention: ev.dayCountConvention,
      durationDaysToRef: dur.totalDays,
      note: ev.note,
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
  let installmentCount = 0;
  let noInterestCount = 0;

  for (const loan of loans) {
    if (loan.reversedAt) continue;
    const m = calculateLoanMetrics(loan, refDateIso);
    if (m.totalDue > 0) activeCount++;
    else settledCount++;
    if (m.isOverdue) overdueCount++;
    if (m.khataType === 'installment' && !m.isSettled) installmentCount++;
    if (m.khataType === 'no_interest' && !m.isSettled) noInterestCount++;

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
    installmentCount,
    noInterestCount,
  };
}

/**
 * Automatically surfaces overdue loans, missed/upcoming EMIs, and monthly due reminders.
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

    // 2. Overall loan repayment dueDate passed or within 3 days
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
    const rateLine =
      m.khataType === 'no_interest'
        ? '0% (बिना ब्याज)'
        : `${formatSaikdaRate(m.activeRatePct, m.activeRatePeriod, true)} (${
            m.activeInterestType === 'compound' ? 'चक्रवृद्धि' : 'साधारण'
          })`;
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
      `अवधि: ${m.humanDurationHi} (${m.daysElapsed} दिन)\n` +
      (m.khataType !== 'no_interest' ? `अब तक का ब्याज: ${formatExactINR(m.netInterestDue)}\n` : '') +
      installmentLine +
      (m.totalPaid > 0 ? `कुल जमा: ${formatExactINR(m.totalPaid)}\n` : '') +
      (m.totalWaived > 0 ? `छूट: ${formatExactINR(m.totalWaived)}\n` : '') +
      `--------------------------------\n` +
      `कुल बाकी राशि: ${formatExactINR(m.totalDue)}\n` +
      `--------------------------------\n` +
      (payLink ? `UPI द्वारा भुगतान करें:\n${payLink}\n\n` : '') +
      `Ucred द्वारा तैयार`
    );
  }

  const directionStr = loan.direction === 'given' ? 'Lent (Receivable)' : 'Borrowed (Payable)';
  const rateStr =
    m.khataType === 'no_interest'
      ? '0% (No Interest)'
      : `${formatSaikdaRate(m.activeRatePct, m.activeRatePeriod, false)} (${m.activeInterestType})`;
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
    `Duration: ${m.humanDurationEn} (${m.daysElapsed} days)\n` +
    (m.khataType !== 'no_interest' ? `Interest Accrued: ${formatExactINR(m.netInterestDue)}\n` : '') +
    installmentLine +
    (m.totalPaid > 0 ? `Total Paid Back: ${formatExactINR(m.totalPaid)}\n` : '') +
    (m.totalWaived > 0 ? `Waived Off: ${formatExactINR(m.totalWaived)}\n` : '') +
    `--------------------------------\n` +
    `Total Amount Due: ${formatExactINR(m.totalDue)}\n` +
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
      const ratePart =
        m.khataType === 'no_interest' ? 'बिना ब्याज' : `${m.activeRatePct}%/${pLabel}`;
      return (
        `${idx + 1}. ${dirLabel} (${item.loan.startDate} · ${m.humanDurationHi}) @ ${ratePart}\n` +
        `   मूलधन: ${formatExactINR(m.currentPrincipal)} + ब्याज: ${formatExactINR(m.netInterestDue)} = कुल: ${formatExactINR(m.totalDue)}`
      );
    });

    return (
      `*${options?.businessName || 'Ucred'} · ब्याज पासबुक विवरण*\n\n` +
      `नाम: ${group.personName}\n` +
      `सक्रिय खाते: ${group.activeCount}\n\n` +
      `${lines.join('\n\n')}\n\n` +
      `--------------------------------\n` +
      `कुल मूलधन: ${formatExactINR(group.totalPrincipal)}\n` +
      `कुल ब्याज: ${formatExactINR(group.totalLiveInterest)}\n` +
      `कुल शेष: ${formatExactINR(group.totalDue)}\n` +
      `--------------------------------\n` +
      (payLink ? `UPI भुगतान लिंक:\n${payLink}\n\n` : '') +
      `Ucred द्वारा तैयार`
    );
  }

  const lines = group.loans.map((item, idx) => {
    const m = calculateLoanMetrics(item.loan, refDateIso);
    const ratePart =
      m.khataType === 'no_interest' ? '0% No Interest' : `${m.activeRatePct}%/${m.activeRatePeriod}`;
    return (
      `${idx + 1}. ${item.loan.direction === 'given' ? 'Lent' : 'Borrowed'} on ${item.loan.startDate} (${m.humanDurationEn}) @ ${ratePart}\n` +
      `   Principal: ${formatExactINR(m.currentPrincipal)} + Interest: ${formatExactINR(m.netInterestDue)} = Due: ${formatExactINR(m.totalDue)}`
    );
  });

  return (
    `*${options?.businessName || 'Ucred'} · Combined Interest Statement*\n\n` +
    `Name: ${group.personName}\n` +
    `Active Loans: ${group.activeCount}\n\n` +
    `${lines.join('\n\n')}\n\n` +
    `--------------------------------\n` +
    `Total Principal: ${formatExactINR(group.totalPrincipal)}\n` +
    `Total Live Interest: ${formatExactINR(group.totalLiveInterest)}\n` +
    `Grand Total Due: ${formatExactINR(group.totalDue)}\n` +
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
  dayCountConvention?: 'calendar' | 'mahajani_30';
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
 * when backdated top-ups, rate revisions, rule changes, or event reversals alter past history.
 */
export function reconcileLoanTimeline(target: InterestLoan): InterestLoan {
  const allPayments = target.payments || [];
  const activePayments = allPayments
    .filter((p) => !p.reversedAt)
    .sort((a, b) => {
      if (a.paymentDate !== b.paymentDate) return a.paymentDate.localeCompare(b.paymentDate);
      return (a.createdAt || '').localeCompare(b.createdAt || '');
    });

  const replayedById = new Map<string, InterestLoanPayment>();
  const replayedActive: InterestLoanPayment[] = [];

  for (const pay of activePayments) {
    const preState: InterestLoan = {
      ...target,
      settledAt: undefined,
      payments: [...replayedActive],
      waivers: (target.waivers || []).filter((w) => !w.reversedAt && w.date < pay.paymentDate),
    };
    const m = calculateLoanMetrics(preState, pay.paymentDate);
    let interestDeducted = 0;
    let principalDeducted = 0;
    const payAmt = Math.max(0, Number(pay.amount) || 0);

    if (m.khataType === 'no_interest') {
      principalDeducted = Math.min(payAmt, m.currentPrincipal);
    } else if (pay.allocation === 'interest-first') {
      interestDeducted = Math.min(payAmt, m.netInterestDue);
      const rem = round2(payAmt - interestDeducted);
      principalDeducted = Math.min(rem, m.currentPrincipal);
    } else if (pay.allocation === 'principal-only') {
      principalDeducted = Math.min(payAmt, m.currentPrincipal);
      interestDeducted = 0;
    } else if (pay.allocation === 'interest-only') {
      interestDeducted = Math.min(payAmt, m.netInterestDue);
      principalDeducted = 0;
    }

    const updatedPay: InterestLoanPayment = {
      ...pay,
      interestDeducted: round2(interestDeducted),
      principalDeducted: round2(principalDeducted),
    };
    replayedActive.push(updatedPay);
    replayedById.set(pay.id, updatedPay);
  }

  const mergedPayments = allPayments.map((p) => replayedById.get(p.id) || p);
  const draft: InterestLoan = {
    ...target,
    payments: mergedPayments,
  };
  const checkToday = calculateLoanMetrics(draft);
  const resolvedSettledAt =
    target.settledAt && checkToday.isSettled ? target.settledAt : checkToday.totalDue <= 0 ? (activePayments[activePayments.length - 1]?.paymentDate || target.settledAt) : undefined;

  const finalDraft: InterestLoan = {
    ...draft,
    settledAt: resolvedSettledAt,
  };
  const finalMetrics = calculateLoanMetrics(finalDraft);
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
  const metricsAtDate = calculateLoanMetrics(target, paymentDate);
  const paymentAmount = Math.max(0, Number(payload.amount) || 0);
  let interestDeducted = 0;
  let principalDeducted = 0;

  if (metricsAtDate.khataType === 'no_interest') {
    principalDeducted = Math.min(paymentAmount, metricsAtDate.currentPrincipal);
  } else if (payload.allocation === 'interest-first') {
    interestDeducted = Math.min(paymentAmount, metricsAtDate.netInterestDue);
    const rem = round2(paymentAmount - interestDeducted);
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
      entryGroupId: payload.entryGroupId,
      note: payload.note?.trim(),
      createdAt: payload.createdAt || new Date().toISOString(),
    });
  }

  let nextWaivers = [...(target.waivers || [])];
  let settledAt = target.settledAt;

  const afterPayLoan = reconcileLoanTimeline({
    ...target,
    payments: nextPayments,
  });

  const postMetricsAtPayDate = calculateLoanMetrics(afterPayLoan, paymentDate);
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
          note: payload.note?.trim() || 'Final settlement waiver',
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
    note: payload.note?.trim(),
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
    payload.khataType || (templateLoan ? resolveKhataType(templateLoan) : ratePct === 0 ? 'no_interest' : 'simple');
  const interestType: InterestType =
    khataType === 'compound' ? 'compound' : khataType === 'no_interest' ? 'simple' : payload.interestType || templateLoan?.interestType || 'simple';
  const compoundFrequency =
    interestType === 'compound' ? payload.compoundFrequency || templateLoan?.compoundFrequency || 'half-yearly' : undefined;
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
      return (
        resolveKhataType(loan) === khataType &&
        m.activeRatePct === ratePct &&
        m.activeRatePeriod === ratePeriod &&
        (loan.dayCountConvention || 'calendar') === dayCountConvention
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
    eventsMap.set(targetGroupId, {
      entryGroupId: targetGroupId,
      entrySide: tgt.entrySide,
      date: mergedDate,
      amount: round2(tgt.amount),
      allocation: tgt.allocation || prev?.allocation,
      khataType: tgt.khataType ?? (tgt.ratePct !== undefined ? (tgt.ratePct === 0 ? 'no_interest' : 'simple') : prev?.khataType),
      ratePct: tgt.ratePct !== undefined ? tgt.ratePct : prev?.ratePct,
      ratePeriod: tgt.ratePeriod || prev?.ratePeriod,
      interestType: tgt.interestType || prev?.interestType,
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
    ratePct?: number;
    ratePeriod?: InterestRatePeriod;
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
          ratePct: updates.ratePct,
          ratePeriod: updates.ratePeriod,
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
      const nextKhataType: KhataType =
        effectiveRate === 0
          ? 'no_interest'
          : loan.khataType === 'no_interest'
            ? 'simple'
            : resolveKhataType(loan);
      return reconcileLoanTimeline({
        ...loan,
        principal: cleanAmount,
        startDate: cleanDate,
        note: cleanNote !== undefined ? cleanNote : loan.note,
        khataType: nextKhataType,
        ratePct: effectiveRate,
        ratePeriod: updates.ratePeriod || loan.ratePeriod,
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
    ratePct?: number;
    ratePeriod?: InterestRatePeriod;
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
export function buildPartyCalculationBreakdown(
  loans: InterestLoan[],
  refDateIso = getTodayIso(),
  hi = false
): PartyCalculationBreakdown {
  const activeLoans = loans.filter((l) => !l.reversedAt);
  const group = groupLoansByPerson(activeLoans, refDateIso)[0];
  const personName = group?.personName || activeLoans[0]?.personName || '';
  const leadLoan = activeLoans[0];
  const primaryRatePct = leadLoan?.ratePct ?? 0;
  const primaryRatePeriod: InterestRatePeriod = leadLoan?.ratePeriod || 'month';
  const primaryInterestType: InterestType = leadLoan?.interestType || 'simple';
  const primaryDayCountConvention: DayCountConvention = leadLoan?.dayCountConvention || 'calendar';

  const fmtMonthFrac = (months: number, days: number, totalDays: number, conv: DayCountConvention): { timeMonths: number; timeFormulaLabel: string } => {
    if (totalDays <= 0) {
      return { timeMonths: 0, timeFormulaLabel: hi ? '0 = 0.00 महीने' : '0 = 0.00 months' };
    }
    if (conv === 'mahajani_30') {
      const mVal = Math.floor(totalDays / 30);
      const dVal = totalDays % 30;
      const exactM = round2(totalDays / 30);
      const fracStr = mVal > 0 && dVal > 0
        ? `${mVal} + (${dVal}/30) = ${exactM.toFixed(2)}`
        : mVal > 0
          ? `${mVal} = ${exactM.toFixed(2)}`
          : `(${dVal}/30) = ${exactM.toFixed(2)}`;
      return {
        timeMonths: exactM,
        timeFormulaLabel: `${fracStr} ${hi ? 'महीने' : 'months'}`,
      };
    }
    const exactM = round2(totalDays / 30);
    const fracStr = months > 0 && days > 0
      ? `${months}m + ${days}d (${totalDays}/30) = ${exactM.toFixed(2)}`
      : `(${totalDays}/30) = ${exactM.toFixed(2)}`;
    return {
      timeMonths: exactM,
      timeFormulaLabel: `${fracStr} ${hi ? 'महीने' : 'months'}`,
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
  const daysPerYearFor = (c: DayCountConvention) => (c === 'mahajani_30' ? 360 : 365);

  // Per-loan exact accrued totals from calculateLoanMetrics so rounding reconciles to ₹0.01
  for (const loan of activeLoans) {
    if (loan.startDate > refDateIso) continue;
    const conv: DayCountConvention = loan.dayCountConvention || 'calendar';
    const khata = resolveKhataType(loan);
    const sign = loan.direction === 'given' ? 1 : -1;
    const m = calculateLoanMetrics(loan, refDateIso);

    const calcDirectSliceInterest = (amt: number, fromIso: string, rPct: number, rPeriod: InterestRatePeriod) => {
      if (khata === 'no_interest' || rPct <= 0 || amt <= 0) {
        return { intAmt: 0, months: 0, days: 0, totalDays: 0, durLabel: hi ? '0 दिन' : '0 days', timeMonths: 0, timeFormulaLabel: hi ? '0 = 0.00 महीने' : '0 = 0.00 months' };
      }
      const dur = formatHumanDuration(fromIso, refDateIso, conv, hi);
      const effectiveDays = loan.includeStartDay && fromIso === loan.startDate && dur.totalDays === 0 ? 1 : dur.totalDays;
      const { timeMonths, timeFormulaLabel } = fmtMonthFrac(dur.months, dur.days, effectiveDays, conv);
      const dailyPct = rPeriod === 'month' ? rPct / 100 / 30 : rPct / 100 / daysPerYearFor(conv);
      const intAmt = applyRounding(amt * dailyPct * effectiveDays, loan.roundingMode);
      return {
        intAmt,
        months: dur.months,
        days: dur.days,
        totalDays: effectiveDays,
        durLabel: dur.label,
        timeMonths,
        timeFormulaLabel,
      };
    };

    const startRes = calcDirectSliceInterest(loan.principal, loan.startDate, loan.ratePct, loan.ratePeriod);
    const rateFactor = loan.ratePeriod === 'month' ? (loan.ratePct / 100).toFixed(2) : (loan.ratePct / 100 / 12).toFixed(4);
    const isCompoundOrCustom =
      loan.interestType === 'compound' ||
      (loan.rateRevisions || []).some((r) => !r.reversedAt && r.effectiveDate <= refDateIso) ||
      (loan.pausePeriods || []).length > 0;

    // For simple flat loans without revisions/pauses, direct linear formula matches date-slice exact;
    // for compound/revised/paused loans, scale step interest accurately so sum equals m.accruedInterest!
    const rawDirectTotalInt =
      startRes.intAmt +
      (loan.principalAdditions || [])
        .filter((a) => !a.reversedAt && a.date <= refDateIso)
        .reduce((s, a) => s + calcDirectSliceInterest(a.amount, a.date, loan.ratePct, loan.ratePeriod).intAmt, 0) -
      (loan.payments || [])
        .filter((p) => !p.reversedAt && p.paymentDate <= refDateIso && p.principalDeducted > 0)
        .reduce((s, p) => s + calcDirectSliceInterest(p.principalDeducted, p.paymentDate, loan.ratePct, loan.ratePeriod).intAmt, 0);

    const exactTargetAccrued = m.accruedInterest;
    const correctionOnStart = round2(exactTargetAccrued - rawDirectTotalInt);
    const startIntAdjusted = round2(startRes.intAmt + correctionOnStart);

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
      timeFormulaLabel: startRes.timeFormulaLabel,
      interestOnPrincipal: round2(Math.max(0, startIntAdjusted)),
      formulaLine:
        khata === 'no_interest'
          ? hi ? 'बिना ब्याज खाता = ₹0' : 'Interest-free account = ₹0'
          : `${loan.principal.toFixed(2)} × ${rateFactor} × ${startRes.timeMonths.toFixed(2)} = ${formatExactINR(Math.max(0, startIntAdjusted))}`,
      principalDelta: round2(sign * loan.principal),
      interestDelta: round2(sign * startIntAdjusted),
      note: loan.note,
      youGaveCash: loan.direction === 'given' ? loan.principal : 0,
      youGotCash: loan.direction === 'taken' ? loan.principal : 0,
    });

    for (const a of loan.principalAdditions || []) {
      if (a.reversedAt || a.date > refDateIso) continue;
      const addRes = calcDirectSliceInterest(a.amount, a.date, loan.ratePct, loan.ratePeriod);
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
        timeFormulaLabel: addRes.timeFormulaLabel,
        interestOnPrincipal: addRes.intAmt,
        formulaLine:
          khata === 'no_interest'
            ? hi ? 'बिना ब्याज = ₹0' : 'No interest = ₹0'
            : `${a.amount.toFixed(2)} × ${rateFactor} × ${addRes.timeMonths.toFixed(2)} = ${formatExactINR(addRes.intAmt)}`,
        principalDelta: round2(sign * a.amount),
        interestDelta: intImpact,
        note: a.note,
        youGaveCash: !a.isBahiBadli && loan.direction === 'given' ? a.amount : 0,
        youGotCash: !a.isBahiBadli && loan.direction === 'taken' ? a.amount : 0,
      });
    }

    for (const p of loan.payments || []) {
      if (p.reversedAt || p.paymentDate > refDateIso) continue;
      const payRes = calcDirectSliceInterest(p.principalDeducted, p.paymentDate, loan.ratePct, loan.ratePeriod);
      const totalIntImpact = round2((p.interestDeducted || 0) + payRes.intAmt);
      rawLegs.push({
        groupId: p.entryGroupId || `pay_${p.id}`,
        loanId: loan.id,
        date: p.paymentDate,
        sortOrder: 5,
        timestampRank: p.createdAt || p.paymentDate,
        entrySide: loan.direction === 'given' ? 'got' : 'gave',
        title: loan.direction === 'given' ? (hi ? 'आपको मिला' : 'You Got') : hi ? 'आपने दिया' : 'You Gave',
        amount: p.amount,
        principalAmount: p.principalDeducted,
        interestAmount: p.interestDeducted,
        ratePct: loan.ratePct,
        ratePeriod: loan.ratePeriod,
        interestType: loan.interestType,
        dayCountConvention: conv,
        khataType: khata,
        fromDate: p.paymentDate,
        toDate: refDateIso,
        months: payRes.months,
        days: payRes.days,
        totalDays: payRes.totalDays,
        durationLabel: payRes.durLabel,
        timeMonths: payRes.timeMonths,
        timeFormulaLabel: payRes.timeFormulaLabel,
        interestOnPrincipal: payRes.intAmt,
        formulaLine:
          khata === 'no_interest'
            ? hi ? 'बिना ब्याज = ₹0' : 'No interest = ₹0'
            : `${(p.principalDeducted || 0).toFixed(2)} × ${rateFactor} × ${payRes.timeMonths.toFixed(2)} = ${formatExactINR(payRes.intAmt)}`,
        principalDelta: round2(-sign * (p.principalDeducted || 0)),
        interestDelta: round2(-sign * totalIntImpact),
        note: p.note,
        youGaveCash: loan.direction === 'taken' ? p.amount : 0,
        youGotCash: loan.direction === 'given' ? p.amount : 0,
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
        timeFormulaLabel: hi ? '0 = 0.00 महीने' : '0 = 0.00 months',
        interestOnPrincipal: 0,
        formulaLine: hi ? `माफ़ी राशि = ${formatExactINR(w.totalWaived)}` : `Waiver applied = ${formatExactINR(w.totalWaived)}`,
        principalDelta: round2(-sign * (w.waivedPrincipal || 0)),
        interestDelta: round2(-sign * (w.waivedInterest || 0)),
        note: w.note,
        youGaveCash: 0,
        youGotCash: 0,
      });
    }

    // Reconcile this loan's legs strictly to `sign * m.netInterestDue`
    const loanLegs = rawLegs.slice(startLegIdx);
    const loanIntSum = round2(loanLegs.reduce((s, l) => s + l.interestDelta, 0));
    const expectedLoanInt = round2(sign * m.netInterestDue);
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
      const rateFactor = target.ratePeriod === 'month' ? (target.ratePct / 100).toFixed(2) : (target.ratePct / 100 / 12).toFixed(4);
      target.formulaLine = `${target.principalAmount.toFixed(2)} × ${rateFactor} × ${target.timeMonths.toFixed(2)} = ${formatExactINR(target.interestOnPrincipal)}`;
      continue;
    }
    legGroupIdx.set(leg.groupId, mergedLegs.length);
    mergedLegs.push({ ...leg });
  }

  const netPrincipalPending = group ? round2(group.givenPrincipal - group.takenPrincipal) : 0;
  const netInterestPending = group ? round2(group.givenInterest - group.takenInterest) : 0;
  const netTotalPending = group ? round2(group.givenDue - group.takenDue) : 0;

  // Align any sub-paisa rounding drift on the interest equation so step terms sum strictly to `netInterestPending`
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

  const formulaHeadline =
    primaryInterestType === 'compound'
      ? hi
        ? 'चक्रवृद्धि ब्याज = मूलधन × (1 + दर/100)^अवधि - मूलधन'
        : 'Compound Interest = Principal × ((1 + R/100)^T - 1)'
      : hi
        ? 'ब्याज = मूलधन × (ब्याज दर / 100) × समय'
        : 'Interest Amount = Principal Amount × (Interest Rate / 100) × Time';

  return {
    personName,
    refDateIso,
    primaryRatePct,
    primaryRatePeriod,
    primaryInterestType,
    primaryDayCountConvention,
    formulaHeadline,
    steps,
    principalTerms: steps.map((s) => s.principalDelta),
    interestTerms: steps.map((s) => s.interestDelta),
    netPrincipalPending,
    netInterestPending,
    netTotalPending,
    totalYouGave,
    totalYouGot,
    netInterestCostOrEarned,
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
  principalBefore: number;
  interestEarned: number;
  principalAfter: number;
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  frequency: CompoundFrequency;
}

export function buildCompoundCapitalizationMilestones(
  loan: InterestLoan,
  refDateIso = getTodayIso()
): CompoundMilestoneItem[] {
  if (loan.interestType !== 'compound' || loan.startDate > refDateIso || loan.principal <= 0) {
    return [];
  }
  const freq = loan.compoundFrequency || 'monthly';
  const milestones: CompoundMilestoneItem[] = [];
  let currentPrincipal = loan.principal;
  let cursorDate = loan.startDate;

  const addMonths = (iso: string, months: number): string => {
    const p = iso.split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1 + months, p[2]));
    return d.toISOString().split('T')[0];
  };

  const stepMonths =
    freq === 'yearly' ? 12 : freq === 'half-yearly' ? 6 : freq === 'quarterly' ? 3 : 1;

  let cycle = 1;
  while (cursorDate < refDateIso && cycle <= 120) {
    const nextDate = addMonths(cursorDate, stepMonths);
    const effectiveEndDate = nextDate < refDateIso ? nextDate : refDateIso;
    if (cursorDate >= effectiveEndDate) break;

    const ratePct = loan.ratePct;
    const ratePeriod = loan.ratePeriod;
    const durDays = Math.round(
      (new Date(effectiveEndDate).getTime() - new Date(cursorDate).getTime()) / (1000 * 3600 * 24)
    );
    const dailyPct = ratePeriod === 'month' ? ratePct / 100 / 30 : ratePct / 100 / 365;
    const interestEarned = round2(currentPrincipal * dailyPct * Math.max(0, durDays));
    const principalAfter = round2(currentPrincipal + interestEarned);

    milestones.push({
      cycleIndex: cycle,
      startDate: cursorDate,
      endDate: effectiveEndDate,
      principalBefore: currentPrincipal,
      interestEarned,
      principalAfter,
      ratePct,
      ratePeriod,
      frequency: freq,
    });

    currentPrincipal = principalAfter;
    cursorDate = effectiveEndDate;
    cycle++;
  }

  return milestones;
}


