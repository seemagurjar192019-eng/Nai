/**
 * Single Source of Truth Financial Calculation Engine (BolBahi / Ucred)
 * - Strictly pure TypeScript (zero DOM / localStorage / UI imports)
 * - Integer BigInt paise & exact rational BigInt math (zero IEEE-754 money drift)
 * - Date-only YYYY-MM-DD integer epoch arithmetic (zero timezone / IST midnight drift)
 * - Recomputes every loan strictly from raw entries in deterministic date + type order
 * - Includes an independent day-by-day brute-force shadow verifier
 */

export type EngineRatePeriod = 'month' | 'year';
export type EngineInterestType = 'simple' | 'compound';
export type EngineKhataType = 'no_interest' | 'simple' | 'compound' | 'installment';
export type EngineRoundingMode = 'exact_paise' | 'nearest_rupee';
export type EngineCompoundFrequency = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly';
export type EnginePaymentAllocation = 'interest-first' | 'principal-only' | 'interest-only';
export type EngineInstallmentFrequency = 'daily' | 'weekly' | 'monthly';
export type EngineInstallmentStatus = 'upcoming' | 'partial' | 'paid' | 'overdue' | 'settled';
export type EngineDayCountConvention = 'calendar' | 'actual_30' | 'mahajani_30' | 'actual_365';
export type NormalizedDayCountMode = 'actual_30' | 'mahajani_30' | 'actual_365';

export interface EnginePaymentInput {
  id: string;
  loanId: string;
  paymentDate: string;
  amount: number;
  allocation: EnginePaymentAllocation;
  interestDeducted?: number;
  principalDeducted?: number;
  note?: string;
  entryGroupId?: string;
  reversedAt?: string;
  createdAt?: string;
}

export interface EnginePrincipalAdditionInput {
  id: string;
  loanId: string;
  date: string;
  amount: number;
  note?: string;
  entryGroupId?: string;
  isBahiBadli?: boolean;
  interestCapitalized?: number;
  reversedAt?: string;
  createdAt?: string;
}

export interface EngineRateRevisionInput {
  id: string;
  effectiveDate: string;
  ratePct: number;
  ratePeriod: EngineRatePeriod;
  interestType: EngineInterestType;
  compoundFrequency?: EngineCompoundFrequency;
  note?: string;
  reversedAt?: string;
  createdAt?: string;
}

export interface EnginePausePeriodInput {
  id: string;
  pausedFrom: string;
  resumedOn?: string;
  note?: string;
}

export interface EngineWaiverInput {
  id: string;
  date: string;
  waivedInterest: number;
  waivedPrincipal: number;
  totalWaived: number;
  waiverCategory?: string;
  note?: string;
  reversedAt?: string;
  createdAt?: string;
}

export interface EngineInstallmentConfigInput {
  frequency: EngineInstallmentFrequency;
  count: number;
  installmentAmount: number;
  startDate?: string;
  autoComputed?: boolean;
}

export interface EngineLoanInput {
  id: string;
  personName: string;
  direction: 'given' | 'taken';
  khataType?: EngineKhataType;
  principal: number;
  currentPrincipal?: number;
  ratePct: number;
  ratePeriod: EngineRatePeriod;
  interestType: EngineInterestType;
  compoundFrequency?: EngineCompoundFrequency;
  dayCountConvention?: EngineDayCountConvention;
  includeStartDay?: boolean;
  includeEndDay?: boolean;
  roundingMode?: EngineRoundingMode;
  minimumInterestDays?: number;
  installmentConfig?: EngineInstallmentConfigInput;
  startDate: string;
  dueDate?: string;
  isPaused?: boolean;
  pausedAt?: string;
  accruedInterestPaused?: number;
  pausePeriods?: EnginePausePeriodInput[];
  rateRevisions?: EngineRateRevisionInput[];
  waivers?: EngineWaiverInput[];
  settledAt?: string;
  reversedAt?: string;
  payments?: EnginePaymentInput[];
  principalAdditions?: EnginePrincipalAdditionInput[];
}

export interface EngineInstallmentItem {
  sequence: number;
  dueDate: string;
  expectedAmount: number;
  principalComponent: number;
  interestComponent: number;
  remainingBalanceAfter: number;
  paidAmount: number;
  remainingAmount: number;
  status: EngineInstallmentStatus;
}

export interface EngineInstallmentSummary {
  config: EngineInstallmentConfigInput;
  items: EngineInstallmentItem[];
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

export interface EngineSliceBreakdown {
  fromDate: string;
  toDate: string;
  days: number; // actual days (or Mahajani 30d-units for mahajani_30)
  actualDays: number;
  mahajaniMonths: number;
  mahajaniRemDays: number;
  timeNum: number;
  timeDen: number;
  timeDecimalStr: string; // at least 4 decimals
  timeFractionLabel: string;
  principal: number; // cash principal on this slice
  compoundedBase: number; // cash principal + settled unpaid compound interest
  ratePct: number;
  ratePeriod: EngineRatePeriod;
  interestType: EngineInterestType;
  compoundFrequency?: EngineCompoundFrequency;
  dayCountMode: NormalizedDayCountMode;
  isPaused: boolean;
  isCompoundRollover: boolean;
  isFloorSlice?: boolean;
  formulaText: string;
  interestAccrued: number; // rounded half-up to paise
  interestAccruedPaise: number;
}

export type EngineCompoundSettlementOutcome =
  | 'compounded_full'
  | 'compounded_partial'
  | 'paid_on_time'
  | 'principal_reduced'
  | 'accruing';

export interface EngineCompoundCycle {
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
  ratePeriod: EngineRatePeriod;
  frequency: EngineCompoundFrequency;
}

export interface EngineComputedPayment {
  id: string;
  paymentDate: string;
  amount: number;
  allocation: EnginePaymentAllocation;
  interestDeducted: number;
  principalDeducted: number;
  overpaymentAmount: number;
}

export interface EngineLoanResult {
  khataType: EngineKhataType;
  dayCountMode: NormalizedDayCountMode;
  daysElapsed: number; // exact calendar days from start to refDate
  activeDays: number; // effective time units accrued across active slices
  mahajaniMonths: number;
  mahajaniLeftoverDays: number;
  humanDurationEn: string;
  humanDurationHi: string;
  shortDurationEn: string;
  shortDurationHi: string;
  dailyRate: number;
  accruedInterest: number; // sum of rounded slices (in rupees)
  totalPrincipalAdded: number; // initial + cash topups
  totalPaid: number; // actual cash paid applied
  totalInterestPaid: number;
  totalPrincipalPaid: number;
  totalWaived: number;
  totalInterestWaived: number;
  totalPrincipalWaived: number;
  totalOverpayment: number; // excess payments beyond total due
  netInterestDue: number;
  currentPrincipal: number;
  rawTotalDue: number; // before nearest_rupee rounding
  roundingAdjustment: number; // finalTotalDue - rawTotalDue (0 unless nearest_rupee)
  totalDue: number; // final balance after optional nearest_rupee rounding
  isOverdue: boolean;
  isPausedNow: boolean;
  isSettled: boolean;
  activeRatePct: number;
  activeRatePeriod: EngineRatePeriod;
  activeInterestType: EngineInterestType;
  activeCompoundFrequency: EngineCompoundFrequency;
  nextCompoundDate?: string;
  proofEquation: string;
  installmentSummary?: EngineInstallmentSummary;
  slices: EngineSliceBreakdown[];
  compoundCycles: EngineCompoundCycle[];
  computedPayments: EngineComputedPayment[];
}

export interface EngineShadowCheckResult {
  matched: boolean;
  diffRupees: number;
  diffDetails: string;
  primaryTotalDue: number;
  shadowTotalDue: number;
  primaryInterest: number;
  shadowInterest: number;
}

// ============================================================================
// BigInt Constants & Exact Rational Math (Target ES2017 compatible)
// ============================================================================

const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);
const TEN = BigInt(10);
const BIG_12 = BigInt(12);
const BIG_30 = BigInt(30);
const BIG_100 = BigInt(100);
const BIG_365 = BigInt(365);

/** Convert a rupee number or numeric string cleanly to exact integer paise (half-up). */
export function toPaiseBig(val: number | string | undefined | null): bigint {
  if (val === undefined || val === null) return ZERO;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return ZERO;
    if (Math.abs(val) < 1e12) {
      return BigInt(Math.round(val >= 0 ? (val + 1e-12) * 100 : (val - 1e-12) * 100));
    }
    return toPaiseBig(val.toFixed(2));
  }
  const clean = String(val).trim();
  if (!clean) return ZERO;
  const neg = clean.startsWith('-');
  const unsigned = neg ? clean.slice(1) : clean;
  if (!/^\d+(\.\d+)?$/.test(unsigned)) {
    const parsed = Number(clean);
    return Number.isFinite(parsed) ? toPaiseBig(parsed) : ZERO;
  }
  const [intPart, fracRaw = ''] = unsigned.split('.');
  const fracPadded = (fracRaw + '000').slice(0, 3);
  const paiseStr = intPart + fracPadded.slice(0, 2);
  let paise = BigInt(paiseStr || '0');
  if (Number(fracPadded[2]) >= 5) {
    paise += ONE;
  }
  return neg ? -paise : paise;
}

export function paiseToNumber(paise: bigint): number {
  const num = Number(paise);
  return Math.round(num) / 100;
}

/** Exact half-up BigInt division: roundHalfUp(num / den). `den` must be > 0n. */
export function divRoundHalfUp(num: bigint, den: bigint): bigint {
  if (den <= ZERO) return ZERO;
  if (num === ZERO) return ZERO;
  if (num > ZERO) {
    return (num * TWO + den) / (den * TWO);
  }
  const absNum = -num;
  return -((absNum * TWO + den) / (den * TWO));
}

/** Nearest Rupee (100 paise) half-up rounding on final paise amount. */
export function roundPaiseToNearestRupee(paise: bigint): bigint {
  const rupees = divRoundHalfUp(paise, BIG_100);
  return rupees * BIG_100;
}

/** Parse rate percentage (e.g. 2.5 -> 25/1000, 0.01 -> 1/10000) without binary float distortion. */
export function parseRatePctFraction(ratePct: number): { num: bigint; den: bigint } {
  if (!Number.isFinite(ratePct) || ratePct <= 0) return { num: ZERO, den: ONE };
  const cleanStr = Number(ratePct.toFixed(8)).toString();
  if (!cleanStr.includes('.')) {
    return { num: BigInt(cleanStr), den: BIG_100 };
  }
  const [intStr, fracStr = ''] = cleanStr.split('.');
  const scale = TEN ** BigInt(fracStr.length);
  const combined = BigInt((intStr || '0') + fracStr);
  return { num: combined, den: BIG_100 * scale };
}

export function formatPaiseToExactInr(paise: bigint, withSymbol = true): string {
  const neg = paise < ZERO;
  const abs = neg ? -paise : paise;
  const rupees = abs / BIG_100;
  const remPaise = Number(abs % BIG_100);
  const intStr = rupees.toString();
  const grouped = groupIndianIntString(intStr);
  const fracStr = remPaise === 0 ? '' : `.${String(remPaise).padStart(2, '0')}`;
  return `${neg ? '-' : ''}${withSymbol ? '₹' : ''}${grouped}${fracStr}`;
}

export function formatRateCleanNum(ratePct: number): string {
  if (!Number.isFinite(ratePct)) return '0';
  const rounded = Math.round(ratePct * 10000) / 10000;
  return String(rounded);
}

function groupIndianIntString(digits: string): string {
  if (digits.length <= 3) return digits;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`;
}

// ============================================================================
// Pure Date-Only Calendar Math (YYYY-MM-DD, Howard Hinnant Civil Epoch)
// ============================================================================

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
  return 31;
}

export function parseIsoParts(iso: string | undefined | null): { y: number; m: number; d: number } | null {
  const clean = String(iso || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d: Math.min(d, daysInMonth(y, m)) };
}

export function formatIsoParts(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Converts civil (y, m, d) -> integer epoch day (1970-01-01 = 0). Pure integer math, timezone-free. */
export function civilToEpochDay(y: number, m: number, d: number): number {
  const yr = m <= 2 ? y - 1 : y;
  const era = Math.floor(yr / 400);
  const yoe = yr - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function epochDayToCivil(z: number): { y: number; m: number; d: number } {
  const zz = z + 719468;
  const era = Math.floor((zz >= 0 ? zz : zz - 146096) / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y0 = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  const y = y0 + (m <= 2 ? 1 : 0);
  return { y, m, d };
}

export function isoToEpochDay(iso: string | undefined | null): number | null {
  const p = parseIsoParts(iso);
  if (!p) return null;
  return civilToEpochDay(p.y, p.m, p.d);
}

export function epochDayToIso(epochDay: number): string {
  const { y, m, d } = epochDayToCivil(epochDay);
  return formatIsoParts(y, m, d);
}

export function actualDaysBetweenIso(fromIso: string, toIso: string): number {
  const a = isoToEpochDay(fromIso);
  const b = isoToEpochDay(toIso);
  if (a === null || b === null || b <= a) return 0;
  return b - a;
}

export function addDaysIso(iso: string, days: number): string {
  const ep = isoToEpochDay(iso);
  if (ep === null) return iso;
  return epochDayToIso(ep + Math.trunc(days));
}

export function addMonthsClampedIso(iso: string, months: number): string {
  const p = parseIsoParts(iso);
  if (!p) return iso;
  const totalMonths = p.y * 12 + (p.m - 1) + Math.trunc(months);
  const targetY = Math.floor(totalMonths / 12);
  const targetM = ((totalMonths % 12) + 12) % 12 + 1;
  const clampedD = Math.min(p.d, daysInMonth(targetY, targetM));
  return formatIsoParts(targetY, targetM, clampedD);
}

export function getLocalTodayIso(now: Date = new Date()): string {
  return formatIsoParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Whole calendar months + leftover actual calendar days between `fromIso` and `toIso`.
 * Anchors calendar months to `fromIso` clamped to month end (so 31 Jan -> 28 Feb = 1m 0d).
 */
export function getWholeCalendarMonthsAndDays(
  fromIso: string,
  toIso: string
): { months: number; remDays: number; actualDays: number } {
  const fromEp = isoToEpochDay(fromIso);
  const toEp = isoToEpochDay(toIso);
  if (fromEp === null || toEp === null || toEp <= fromEp) {
    return { months: 0, remDays: 0, actualDays: 0 };
  }
  const actualDays = toEp - fromEp;
  const fromP = epochDayToCivil(fromEp);
  const toP = epochDayToCivil(toEp);

  let mDiff = (toP.y - fromP.y) * 12 + (toP.m - fromP.m);
  if (mDiff < 0) mDiff = 0;

  let anchorIso = addMonthsClampedIso(fromIso, mDiff);
  let anchorEp = isoToEpochDay(anchorIso) ?? fromEp;
  while (anchorEp > toEp && mDiff > 0) {
    mDiff -= 1;
    anchorIso = addMonthsClampedIso(fromIso, mDiff);
    anchorEp = isoToEpochDay(anchorIso) ?? fromEp;
  }
  const remDays = Math.max(0, toEp - anchorEp);
  return { months: mDiff, remDays, actualDays };
}

export function normalizeDayCountMode(conv?: EngineDayCountConvention): NormalizedDayCountMode {
  if (conv === 'mahajani_30') return 'mahajani_30';
  if (conv === 'actual_365') return 'actual_365';
  return 'actual_30';
}

export function getCompoundStepMonths(freq?: EngineCompoundFrequency): number {
  switch (freq) {
    case 'quarterly':
      return 3;
    case 'half-yearly':
      return 6;
    case 'yearly':
      return 12;
    case 'monthly':
    default:
      return 1;
  }
}

export function formatSliceDurationHonest(
  mode: NormalizedDayCountMode,
  fromIso: string,
  toIso: string,
  extraDays = 0,
  hi = false
): {
  months: number;
  remDays: number;
  actualDays: number;
  timeNum: number;
  timeDen: number;
  timeDecimalStr: string;
  timeFractionLabel: string;
  durationEn: string;
  durationHi: string;
  shortEn: string;
  shortHi: string;
} {
  const actual = actualDaysBetweenIso(fromIso, toIso);
  const cal = getWholeCalendarMonthsAndDays(fromIso, toIso);

  if (mode === 'mahajani_30') {
    const baseUnits = cal.months * 30 + cal.remDays;
    const totalUnits = baseUnits + extraDays;
    const adjMonths = Math.floor(totalUnits / 30);
    const adjRem = totalUnits % 30;
    const dec = (totalUnits / 30).toFixed(4);
    const durationEn =
      adjMonths > 0 && adjRem > 0
        ? `${adjMonths} ${adjMonths === 1 ? 'month' : 'months'} ${adjRem} ${adjRem === 1 ? 'day' : 'days'}`
        : adjMonths > 0
          ? `${adjMonths} ${adjMonths === 1 ? 'month' : 'months'}`
          : `${adjRem} ${adjRem === 1 ? 'day' : 'days'}`;
    const durationHi =
      adjMonths > 0 && adjRem > 0
        ? `${adjMonths} महीने ${adjRem} दिन`
        : adjMonths > 0
          ? `${adjMonths} महीने`
          : `${adjRem} दिन`;
    const shortEn =
      adjMonths > 0 && adjRem > 0 ? `${adjMonths}m ${adjRem}d` : adjMonths > 0 ? `${adjMonths}m` : `${adjRem}d`;
    const shortHi =
      adjMonths > 0 && adjRem > 0 ? `${adjMonths}माह ${adjRem}दि` : adjMonths > 0 ? `${adjMonths}माह` : `${adjRem}दि`;
    const fracExpr =
      adjMonths > 0 && adjRem > 0
        ? `${adjMonths} + ${adjRem}/30 = ${totalUnits}/30 (= ${dec} ${hi ? 'माह' : 'mo'})`
        : `${totalUnits}/30 (= ${dec} ${hi ? 'माह' : 'mo'})`;

    return {
      months: adjMonths,
      remDays: adjRem,
      actualDays: actual,
      timeNum: totalUnits,
      timeDen: 30,
      timeDecimalStr: dec,
      timeFractionLabel: fracExpr,
      durationEn,
      durationHi,
      shortEn,
      shortHi,
    };
  }

  const totalActual = actual + extraDays;
  const denom = mode === 'actual_365' ? 365 : 30;
  const dec = (totalActual / denom).toFixed(4);
  // NEVER write "7m + 15d" when actual/30 or actual/365 is used!
  const durationEn = `${totalActual} ${totalActual === 1 ? 'day' : 'days'}`;
  const durationHi = `${totalActual} दिन`;
  const shortEn = `${totalActual}d`;
  const shortHi = `${totalActual}दि`;
  const timeFractionLabel =
    mode === 'actual_365'
      ? `${totalActual}/365 (= ${dec} ${hi ? 'साल' : 'yr'})`
      : `${totalActual}/30 (= ${dec} ${hi ? 'माह' : 'mo'})`;

  return {
    months: 0,
    remDays: totalActual,
    actualDays: totalActual,
    timeNum: totalActual,
    timeDen: denom,
    timeDecimalStr: dec,
    timeFractionLabel,
    durationEn,
    durationHi,
    shortEn,
    shortHi,
  };
}

// ============================================================================
// Exact Slice Interest Math Helper (BigInt Rationals -> Half-Up Paise)
// ============================================================================

function computeSliceInterestPaise(
  basePaise: bigint,
  ratePct: number,
  ratePeriod: EngineRatePeriod,
  mode: NormalizedDayCountMode,
  timeNum: number
): bigint {
  if (basePaise <= ZERO || ratePct <= 0 || timeNum <= 0) return ZERO;
  const { num: rNum, den: rDen } = parseRatePctFraction(ratePct);
  if (rNum <= ZERO) return ZERO;

  const tNum = BigInt(timeNum);

  if (mode === 'actual_365') {
    // Annual rate applied against days/365
    const annualNum = ratePeriod === 'month' ? rNum * BIG_12 : rNum;
    return divRoundHalfUp(basePaise * annualNum * tNum, rDen * BIG_365);
  }

  // Mode A ('actual_30') and Mode B ('mahajani_30'):
  // Yearly rate = rate / 12 per month, applied against timeNum / 30
  if (ratePeriod === 'year') {
    return divRoundHalfUp(basePaise * rNum * tNum, rDen * BIG_12 * BIG_30);
  }
  return divRoundHalfUp(basePaise * rNum * tNum, rDen * BIG_30);
}

function computeDailyRatePaise(
  basePaise: bigint,
  ratePct: number,
  ratePeriod: EngineRatePeriod,
  mode: NormalizedDayCountMode
): bigint {
  return computeSliceInterestPaise(basePaise, ratePct, ratePeriod, mode, 1);
}

function formatFormulaLine(
  basePaise: bigint,
  ratePct: number,
  ratePeriod: EngineRatePeriod,
  mode: NormalizedDayCountMode,
  timeNum: number,
  timeDen: number,
  resultPaise: bigint
): string {
  const baseStr = formatPaiseToExactInr(basePaise);
  const rateClean = formatRateCleanNum(ratePct);
  const timeDec = (timeNum / timeDen).toFixed(4);
  const resStr = formatPaiseToExactInr(resultPaise);

  if (mode === 'actual_365') {
    const rateExpr =
      ratePeriod === 'month' ? `(${rateClean}% × 12)/yr` : `${rateClean}%`;
    return `${baseStr} × ${rateExpr} × (${timeNum}/365 [= ${timeDec}]) = ${resStr}`;
  }

  const rateExpr =
    ratePeriod === 'year' ? `(${rateClean}% ÷ 12)/mo` : `${rateClean}%`;
  return `${baseStr} × ${rateExpr} × (${timeNum}/30 [= ${timeDec}]) = ${resStr}`;
}

// ============================================================================
// Standard EMI Schedule Calculator
// ============================================================================

export function computeStandardEmiPaise(
  principalRupees: number,
  ratePct: number,
  ratePeriod: EngineRatePeriod,
  frequency: EngineInstallmentFrequency,
  count: number
): number {
  const pPaise = toPaiseBig(Math.max(0, principalRupees));
  const n = Math.max(1, Math.round(count));
  if (pPaise <= ZERO) return 0;

  let r = 0;
  const cleanRate = Math.max(0, Number(ratePct) || 0);
  if (cleanRate > 0) {
    const annualPct = ratePeriod === 'month' ? cleanRate * 12 : cleanRate;
    if (frequency === 'monthly') {
      r = annualPct / 12 / 100;
    } else if (frequency === 'weekly') {
      r = annualPct / 52 / 100;
    } else {
      r = annualPct / 365 / 100;
    }
  }

  if (r <= 0) {
    return paiseToNumber(divRoundHalfUp(pPaise, BigInt(n)));
  }

  const factor = Math.pow(1 + r, n);
  const emiFloatPaise = (Number(pPaise) * r * factor) / (factor - 1);
  return Math.round(emiFloatPaise) / 100;
}

export function evaluateEmiSchedule(
  loan: EngineLoanInput,
  refDateIso: string,
  isSettledOverride = false
): EngineInstallmentSummary | undefined {
  const cfg = loan.installmentConfig;
  if (!cfg || cfg.count <= 0) return undefined;

  const n = Math.max(1, Math.round(cfg.count));
  const pPaise = toPaiseBig(Math.max(0, Number(loan.principal) || 0));
  const cleanRate = loan.khataType === 'no_interest' ? 0 : Math.max(0, Number(loan.ratePct) || 0);
  const annualPct = (loan.ratePeriod || 'month') === 'month' ? cleanRate * 12 : cleanRate;

  let periodRate = 0;
  if (cleanRate > 0) {
    if (cfg.frequency === 'monthly') periodRate = annualPct / 12 / 100;
    else if (cfg.frequency === 'weekly') periodRate = annualPct / 52 / 100;
    else periodRate = annualPct / 365 / 100;
  }

  let baseEmiPaise: bigint;
  if (cfg.installmentAmount > 0 && cfg.autoComputed === false && periodRate === 0) {
    baseEmiPaise = toPaiseBig(cfg.installmentAmount);
  } else if (periodRate === 0) {
    baseEmiPaise = cfg.installmentAmount > 0
      ? toPaiseBig(cfg.installmentAmount)
      : divRoundHalfUp(pPaise, BigInt(n));
  } else if (cfg.installmentAmount > 0 && cfg.autoComputed === false) {
    baseEmiPaise = toPaiseBig(cfg.installmentAmount);
  } else {
    const factor = Math.pow(1 + periodRate, n);
    const emiFloatPaise = (Number(pPaise) * periodRate * factor) / (factor - 1);
    baseEmiPaise = BigInt(Math.round(emiFloatPaise));
  }

  if (baseEmiPaise <= ZERO && pPaise <= ZERO) return undefined;

  const activePayments = (loan.payments || []).filter(
    (p) => !p.reversedAt && p.paymentDate <= refDateIso
  );
  let remainingPaidPoolPaise = activePayments.reduce(
    (s, p) => s + toPaiseBig(Math.max(0, Number(p.amount) || 0)),
    ZERO
  );
  const totalPaidPaise = remainingPaidPoolPaise;

  const firstDueDate =
    cfg.startDate ||
    (cfg.frequency === 'daily'
      ? addDaysIso(loan.startDate, 1)
      : cfg.frequency === 'weekly'
        ? addDaysIso(loan.startDate, 7)
        : addMonthsClampedIso(loan.startDate, 1));

  const items: EngineInstallmentItem[] = [];
  let remainingPrinPaise = pPaise;
  let totalExpectedPaise = ZERO;
  let totalInterestExpectedPaise = ZERO;
  let paidCount = 0;
  let partialCount = 0;
  let overdueCount = 0;
  let upcomingCount = 0;
  let nextDueDate: string | undefined;
  let nextDueAmount = 0;

  for (let i = 0; i < n; i++) {
    const dueDate =
      cfg.frequency === 'daily'
        ? addDaysIso(firstDueDate, i)
        : cfg.frequency === 'weekly'
          ? addDaysIso(firstDueDate, i * 7)
          : addMonthsClampedIso(firstDueDate, i);

    const interestCompPaise =
      periodRate > 0 && remainingPrinPaise > ZERO
        ? BigInt(Math.round(Number(remainingPrinPaise) * periodRate))
        : ZERO;

    let principalCompPaise: bigint;
    let expectedPaise: bigint;

    if (i === n - 1) {
      // Adjust final EMI so amortization ends at exact ₹0 balance
      principalCompPaise = remainingPrinPaise;
      expectedPaise = principalCompPaise + interestCompPaise;
      if (periodRate === 0 && cfg.installmentAmount > 0 && cfg.autoComputed === false) {
        expectedPaise = toPaiseBig(cfg.installmentAmount);
        principalCompPaise = expectedPaise > remainingPrinPaise ? remainingPrinPaise : expectedPaise;
      }
    } else {
      expectedPaise = baseEmiPaise;
      const rawPrin = expectedPaise - interestCompPaise;
      principalCompPaise = rawPrin > ZERO ? (rawPrin > remainingPrinPaise ? remainingPrinPaise : rawPrin) : ZERO;
    }

    remainingPrinPaise =
      remainingPrinPaise > principalCompPaise ? remainingPrinPaise - principalCompPaise : ZERO;

    totalExpectedPaise += expectedPaise;
    totalInterestExpectedPaise += interestCompPaise;

    const allocatedPaise =
      remainingPaidPoolPaise >= expectedPaise
        ? expectedPaise
        : remainingPaidPoolPaise > ZERO
          ? remainingPaidPoolPaise
          : ZERO;
    remainingPaidPoolPaise -= allocatedPaise;
    const remPaise = expectedPaise > allocatedPaise ? expectedPaise - allocatedPaise : ZERO;

    let status: EngineInstallmentStatus;
    if (isSettledOverride || remPaise <= ZERO) {
      status = isSettledOverride && allocatedPaise < expectedPaise ? 'settled' : 'paid';
      paidCount++;
    } else if (dueDate < refDateIso) {
      status = 'overdue';
      overdueCount++;
      if (allocatedPaise > ZERO) partialCount++;
      if (!nextDueDate) {
        nextDueDate = dueDate;
        nextDueAmount = paiseToNumber(remPaise);
      }
    } else if (allocatedPaise > ZERO) {
      status = 'partial';
      partialCount++;
      if (!nextDueDate) {
        nextDueDate = dueDate;
        nextDueAmount = paiseToNumber(remPaise);
      }
    } else {
      status = 'upcoming';
      upcomingCount++;
      if (!nextDueDate) {
        nextDueDate = dueDate;
        nextDueAmount = paiseToNumber(remPaise);
      }
    }

    items.push({
      sequence: i + 1,
      dueDate,
      expectedAmount: paiseToNumber(expectedPaise),
      principalComponent: paiseToNumber(principalCompPaise),
      interestComponent: paiseToNumber(interestCompPaise),
      remainingBalanceAfter: paiseToNumber(remainingPrinPaise),
      paidAmount: paiseToNumber(allocatedPaise),
      remainingAmount: paiseToNumber(remPaise),
      status,
    });
  }

  return {
    config: {
      ...cfg,
      installmentAmount: paiseToNumber(baseEmiPaise),
    },
    items,
    totalExpected: paiseToNumber(totalExpectedPaise),
    totalInterestExpected: paiseToNumber(totalInterestExpectedPaise),
    totalPaid: paiseToNumber(totalPaidPaise),
    paidCount,
    partialCount,
    overdueCount,
    upcomingCount,
    nextDueDate,
    nextDueAmount,
  };
}

// ============================================================================
// Unified Chronological Timeline Prep (Insertion-Order Independent)
// ============================================================================

interface ActiveRateState {
  ratePct: number;
  ratePeriod: EngineRatePeriod;
  interestType: EngineInterestType;
  compoundFrequency: EngineCompoundFrequency;
}

interface NormalizedPauseSpan {
  fromEpoch: number;
  toEpoch: number | null; // inclusive from, exclusive resume
}

function buildNormalizedPauseSpans(
  loan: EngineLoanInput,
  settledEpoch: number | null
): NormalizedPauseSpan[] {
  const spans: NormalizedPauseSpan[] = [];
  if (loan.pausePeriods && loan.pausePeriods.length > 0) {
    for (const p of loan.pausePeriods) {
      const f = isoToEpochDay(p.pausedFrom);
      if (f === null) continue;
      const t = p.resumedOn ? isoToEpochDay(p.resumedOn) : null;
      spans.push({ fromEpoch: f, toEpoch: t });
    }
  } else if (loan.isPaused && loan.pausedAt) {
    const f = isoToEpochDay(loan.pausedAt);
    if (f !== null) spans.push({ fromEpoch: f, toEpoch: null });
  }
  void settledEpoch;
  return spans;
}

function isEpochPaused(epochDay: number, spans: NormalizedPauseSpan[], settledEpoch: number | null): boolean {
  if (settledEpoch !== null && epochDay >= settledEpoch) return true;
  for (const s of spans) {
    if (epochDay >= s.fromEpoch && (s.toEpoch === null || epochDay < s.toEpoch)) {
      return true;
    }
  }
  return false;
}

function getCompoundSettlementDatesFromStart(
  loan: EngineLoanInput,
  endIso: string,
  revisions: EngineRateRevisionInput[]
): Map<number, string> {
  // Settlement dates ALWAYS counted from the ORIGINAL loan.startDate (month-end clamped)
  // Collect all candidate dates generated by the applicable compound frequency.
  const map = new Map<number, string>();
  const endEp = isoToEpochDay(endIso);
  const startEp = isoToEpochDay(loan.startDate);
  if (endEp === null || startEp === null) return map;

  const hasAnyCompound =
    loan.interestType === 'compound' ||
    revisions.some((r) => !r.reversedAt && r.interestType === 'compound');
  if (!hasAnyCompound) return map;

  // Gather distinct compound frequencies used on the loan so anchored schedule handles revisions cleanly
  const freqs = new Set<EngineCompoundFrequency>();
  if (loan.interestType === 'compound') {
    freqs.add(loan.compoundFrequency || 'monthly');
  }
  for (const rev of revisions) {
    if (!rev.reversedAt && rev.interestType === 'compound') {
      freqs.add(rev.compoundFrequency || 'monthly');
    }
  }

  for (const freq of freqs) {
    const stepMonths = getCompoundStepMonths(freq);
    let cycle = 1;
    while (cycle <= 1200) {
      const sIso = addMonthsClampedIso(loan.startDate, cycle * stepMonths);
      const sEp = isoToEpochDay(sIso);
      if (sEp === null || sEp > endEp) break;
      // Only include as settlement date if at `sEp` the active interestType leading up to `sEp` is compound with this frequency
      map.set(sEp, sIso);
      cycle++;
    }
  }
  return map;
}

function resolveRateAtEpoch(
  loan: EngineLoanInput,
  revisions: EngineRateRevisionInput[],
  epochDay: number,
  isNoInterest: boolean
): ActiveRateState {
  if (isNoInterest) {
    return {
      ratePct: 0,
      ratePeriod: loan.ratePeriod || 'month',
      interestType: 'simple',
      compoundFrequency: 'monthly',
    };
  }
  let state: ActiveRateState = {
    ratePct: Math.max(0, Number(loan.ratePct) || 0),
    ratePeriod: loan.ratePeriod || 'month',
    interestType: loan.interestType || 'simple',
    compoundFrequency: loan.compoundFrequency || 'monthly',
  };
  for (const rev of revisions) {
    const revEp = isoToEpochDay(rev.effectiveDate);
    if (revEp !== null && revEp <= epochDay) {
      state = {
        ratePct: Math.max(0, Number(rev.ratePct) || 0),
        ratePeriod: rev.ratePeriod,
        interestType: rev.interestType,
        compoundFrequency: rev.compoundFrequency || state.compoundFrequency,
      };
    }
  }
  return state;
}

/** Deterministic sort so insertion order NEVER changes output. */
function sortAdditionsDeterministic(additions: EnginePrincipalAdditionInput[]) {
  return [...additions]
    .filter((a) => !a.reversedAt)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      const ba = a.isBahiBadli ? 1 : 0;
      const bb = b.isBahiBadli ? 1 : 0;
      if (ba !== bb) return ba - bb;
      if (a.amount !== b.amount) return a.amount - b.amount;
      return (a.note || '').localeCompare(b.note || '');
    });
}

function sortPaymentsDeterministic(payments: EnginePaymentInput[]) {
  const rankAlloc = (al: EnginePaymentAllocation) =>
    al === 'interest-first' ? 0 : al === 'interest-only' ? 1 : 2;
  return [...payments]
    .filter((p) => !p.reversedAt)
    .sort((a, b) => {
      if (a.paymentDate !== b.paymentDate) return a.paymentDate.localeCompare(b.paymentDate);
      const ra = rankAlloc(a.allocation || 'interest-first');
      const rb = rankAlloc(b.allocation || 'interest-first');
      if (ra !== rb) return ra - rb;
      if (a.amount !== b.amount) return a.amount - b.amount;
      return (a.note || '').localeCompare(b.note || '');
    });
}

function sortWaiversDeterministic(waivers: EngineWaiverInput[]) {
  return [...waivers]
    .filter((w) => !w.reversedAt)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.totalWaived !== b.totalWaived) return a.totalWaived - b.totalWaived;
      return (a.note || '').localeCompare(b.note || '');
    });
}

function sortRevisionsDeterministic(revisions: EngineRateRevisionInput[]) {
  return [...revisions]
    .filter((r) => !r.reversedAt)
    .sort((a, b) => {
      if (a.effectiveDate !== b.effectiveDate) {
        return a.effectiveDate.localeCompare(b.effectiveDate);
      }
      if (a.ratePct !== b.ratePct) return a.ratePct - b.ratePct;
      return a.interestType.localeCompare(b.interestType);
    });
}

// ============================================================================
// Primary Calculation Engine
// ============================================================================

export function calculateLoanWithEngine(
  loan: EngineLoanInput,
  refDateIso: string = getLocalTodayIso()
): EngineLoanResult {
  const hi = false;
  const resolvedKhata: EngineKhataType =
    loan.khataType || (loan.interestType === 'compound' ? 'compound' : 'simple');
  const isNoInterest = resolvedKhata === 'no_interest';
  const dayCountMode = normalizeDayCountMode(loan.dayCountConvention);

  const startEpRaw = isoToEpochDay(loan.startDate);
  const refEpRaw = isoToEpochDay(refDateIso);
  const startEp = startEpRaw ?? civilToEpochDay(2026, 1, 1);
  const startIso = epochDayToIso(startEp);
  const refEp = refEpRaw ?? startEp;

  const settledEp = loan.settledAt ? isoToEpochDay(loan.settledAt) : null;
  const effectiveEndEp =
    settledEp !== null && settledEp < refEp ? settledEp : refEp;
  const effectiveEndIso = epochDayToIso(Math.max(startEp, effectiveEndEp));

  const additions = sortAdditionsDeterministic(loan.principalAdditions || []).filter(
    (a) => (isoToEpochDay(a.date) ?? startEp) <= effectiveEndEp
  );
  const payments = sortPaymentsDeterministic(loan.payments || []).filter(
    (p) => (isoToEpochDay(p.paymentDate) ?? startEp) <= effectiveEndEp
  );
  const waivers = sortWaiversDeterministic(loan.waivers || []).filter(
    (w) => (isoToEpochDay(w.date) ?? startEp) <= effectiveEndEp
  );
  const revisions = sortRevisionsDeterministic(loan.rateRevisions || []).filter(
    (r) => (isoToEpochDay(r.effectiveDate) ?? startEp) <= effectiveEndEp
  );
  const pauseSpans = buildNormalizedPauseSpans(loan, settledEp);

  const origPrincipalPaise = toPaiseBig(Math.max(0, Number(loan.principal) || 0));

  // If evaluated strictly before startDate
  if (effectiveEndEp < startEp) {
    const emptyRate = resolveRateAtEpoch(loan, revisions, startEp, isNoInterest);
    let nextCompPre: string | undefined = undefined;
    if (!isNoInterest && emptyRate.interestType === 'compound') {
      const stepMonths = getCompoundStepMonths(emptyRate.compoundFrequency);
      nextCompPre = addMonthsClampedIso(startIso, stepMonths);
    }
    return {
      khataType: resolvedKhata,
      dayCountMode,
      daysElapsed: 0,
      activeDays: 0,
      mahajaniMonths: 0,
      mahajaniLeftoverDays: 0,
      humanDurationEn: '0 days',
      humanDurationHi: '0 दिन',
      shortDurationEn: '0d',
      shortDurationHi: '0दि',
      dailyRate: 0,
      accruedInterest: 0,
      totalPrincipalAdded: paiseToNumber(origPrincipalPaise),
      totalPaid: 0,
      totalInterestPaid: 0,
      totalPrincipalPaid: 0,
      totalWaived: 0,
      totalInterestWaived: 0,
      totalPrincipalWaived: 0,
      totalOverpayment: 0,
      netInterestDue: 0,
      currentPrincipal: paiseToNumber(origPrincipalPaise),
      rawTotalDue: paiseToNumber(origPrincipalPaise),
      roundingAdjustment: 0,
      totalDue: paiseToNumber(origPrincipalPaise),
      isOverdue: false,
      isPausedNow: false,
      isSettled: false,
      activeRatePct: emptyRate.ratePct,
      activeRatePeriod: emptyRate.ratePeriod,
      activeInterestType: emptyRate.interestType,
      activeCompoundFrequency: emptyRate.compoundFrequency,
      nextCompoundDate: nextCompPre,
      proofEquation: `Principal ${formatPaiseToExactInr(origPrincipalPaise)} + Interest ₹0 - Payments ₹0 = Balance ${formatPaiseToExactInr(origPrincipalPaise)}`,
      slices: [],
      compoundCycles: [],
      computedPayments: [],
    };
  }

  // Gather all boundary epochs in [startEp, effectiveEndEp]
  const boundarySet = new Set<number>();
  boundarySet.add(startEp);
  boundarySet.add(effectiveEndEp);

  for (const a of additions) {
    const ep = isoToEpochDay(a.date);
    if (ep !== null && ep >= startEp && ep <= effectiveEndEp) boundarySet.add(ep);
  }
  for (const p of payments) {
    const ep = isoToEpochDay(p.paymentDate);
    if (ep !== null && ep >= startEp && ep <= effectiveEndEp) boundarySet.add(ep);
  }
  for (const w of waivers) {
    const ep = isoToEpochDay(w.date);
    if (ep !== null && ep >= startEp && ep <= effectiveEndEp) boundarySet.add(ep);
  }
  for (const r of revisions) {
    const ep = isoToEpochDay(r.effectiveDate);
    if (ep !== null && ep >= startEp && ep <= effectiveEndEp) boundarySet.add(ep);
  }
  for (const sp of pauseSpans) {
    if (sp.fromEpoch >= startEp && sp.fromEpoch <= effectiveEndEp) boundarySet.add(sp.fromEpoch);
    if (sp.toEpoch !== null && sp.toEpoch >= startEp && sp.toEpoch <= effectiveEndEp) {
      boundarySet.add(sp.toEpoch);
    }
  }

  const candidateSettlements = isNoInterest
    ? new Map<number, string>()
    : getCompoundSettlementDatesFromStart(loan, effectiveEndIso, revisions);

  for (const sEp of candidateSettlements.keys()) {
    if (sEp > startEp && sEp <= effectiveEndEp) {
      boundarySet.add(sEp);
    }
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  // State tracked deterministically across boundaries
  let currentPrincipalPaise = origPrincipalPaise;
  let totalCashPrincipalPaise = origPrincipalPaise;
  let unsettledCycleInterestPaise = ZERO;
  let settledCompoundUnpaidInterestPaise = ZERO;

  let grossInterestPaise = ZERO;
  let totalInterestPaidPaise = ZERO;
  let totalPrincipalPaidPaise = ZERO;
  let totalOverpaymentPaise = ZERO;
  let totalInterestWaivedPaise = ZERO;
  let totalPrincipalWaivedPaise = ZERO;
  let totalBahiCapPaise = ZERO;

  let startDayApplied = false;
  let endDayApplied = false;
  let activeDays = 0;

  const slices: EngineSliceBreakdown[] = [];
  const compoundCycles: EngineCompoundCycle[] = [];
  const computedPayments: EngineComputedPayment[] = [];

  // Track active compounding cycle reporting
  let currentCycleIndex = 1;
  let currentCycleStartIso = startIso;
  let currentCycleStartBasePaise = origPrincipalPaise;
  let currentCycleInterestEarnedPaise = ZERO;
  let currentCyclePaidOrWaivedPaise = ZERO;
  let currentCyclePrincipalPaidOrWaivedPaise = ZERO;
  let currentCyclePrincipalAddedPaise = ZERO;

  const applyEventsAtEpoch = (evEp: number, isAfterIntervalEnd: boolean) => {
    const evIso = epochDayToIso(evEp);

    // 1. Principal additions / Manual Bahi Badli
    for (const a of additions) {
      const aEp = isoToEpochDay(a.date);
      if (aEp !== evEp) continue;
      if (a.isBahiBadli) {
        // Dynamically capitalize whatever unpaid interest exists right now!
        const unpaidNow = unsettledCycleInterestPaise + settledCompoundUnpaidInterestPaise;
        if (unpaidNow > ZERO) {
          currentPrincipalPaise += unpaidNow;
          totalBahiCapPaise += unpaidNow;
          unsettledCycleInterestPaise = ZERO;
          settledCompoundUnpaidInterestPaise = ZERO;
        }
      } else {
        const addPaise = toPaiseBig(Math.max(0, Number(a.amount) || 0));
        currentPrincipalPaise += addPaise;
        totalCashPrincipalPaise += addPaise;
        if (evEp === startEp && !isAfterIntervalEnd) {
          currentCycleStartBasePaise += addPaise;
        } else {
          currentCyclePrincipalAddedPaise += addPaise;
        }
      }
    }

    // 2. Payments (accrued interest already updated for [prev, evEp)!)
    for (const p of payments) {
      const pEp = isoToEpochDay(p.paymentDate);
      if (pEp !== evEp) continue;
      const payAmtPaise = toPaiseBig(Math.max(0, Number(p.amount) || 0));
      const unpaidIntPaise = unsettledCycleInterestPaise + settledCompoundUnpaidInterestPaise;

      let intCut = ZERO;
      let prinCut = ZERO;
      const alloc = isNoInterest ? 'principal-only' : (p.allocation || 'interest-first');

      if (alloc === 'interest-first') {
        intCut = payAmtPaise <= unpaidIntPaise ? payAmtPaise : unpaidIntPaise;
        const rem = payAmtPaise - intCut;
        prinCut = rem <= currentPrincipalPaise ? rem : currentPrincipalPaise;
      } else if (alloc === 'principal-only') {
        prinCut = payAmtPaise <= currentPrincipalPaise ? payAmtPaise : currentPrincipalPaise;
      } else if (alloc === 'interest-only') {
        intCut = payAmtPaise <= unpaidIntPaise ? payAmtPaise : unpaidIntPaise;
      }

      const applied = intCut + prinCut;
      const overpay = payAmtPaise > applied ? payAmtPaise - applied : ZERO;

      // Deduct interest from unsettledCycle first, then settledCompound
      let remIntCut = intCut;
      const fromCycle =
        remIntCut <= unsettledCycleInterestPaise ? remIntCut : unsettledCycleInterestPaise;
      unsettledCycleInterestPaise -= fromCycle;
      remIntCut -= fromCycle;
      if (remIntCut > ZERO) {
        settledCompoundUnpaidInterestPaise =
          settledCompoundUnpaidInterestPaise > remIntCut
            ? settledCompoundUnpaidInterestPaise - remIntCut
            : ZERO;
      }

      currentPrincipalPaise =
        currentPrincipalPaise > prinCut ? currentPrincipalPaise - prinCut : ZERO;

      totalInterestPaidPaise += intCut;
      totalPrincipalPaidPaise += prinCut;
      totalOverpaymentPaise += overpay;
      currentCyclePaidOrWaivedPaise += intCut;
      currentCyclePrincipalPaidOrWaivedPaise += prinCut;

      computedPayments.push({
        id: p.id,
        paymentDate: p.paymentDate,
        amount: paiseToNumber(payAmtPaise),
        allocation: p.allocation || 'interest-first',
        interestDeducted: paiseToNumber(intCut),
        principalDeducted: paiseToNumber(prinCut),
        overpaymentAmount: paiseToNumber(overpay),
      });
    }

    // 3. Waivers
    for (const w of waivers) {
      const wEp = isoToEpochDay(w.date);
      if (wEp !== evEp) continue;
      const wTotal = toPaiseBig(Math.max(0, Number(w.totalWaived) || 0));
      const unpaidIntPaise = unsettledCycleInterestPaise + settledCompoundUnpaidInterestPaise;

      const desiredInt = w.waivedInterest > 0 ? toPaiseBig(w.waivedInterest) : wTotal;
      const wInt = desiredInt <= unpaidIntPaise ? desiredInt : unpaidIntPaise;
      const remW = wTotal > wInt ? wTotal - wInt : ZERO;
      const desiredPrin = w.waivedPrincipal > 0 ? toPaiseBig(w.waivedPrincipal) : remW;
      const wPrin = desiredPrin <= currentPrincipalPaise ? desiredPrin : currentPrincipalPaise;

      let remWInt = wInt;
      const fromCycle =
        remWInt <= unsettledCycleInterestPaise ? remWInt : unsettledCycleInterestPaise;
      unsettledCycleInterestPaise -= fromCycle;
      remWInt -= fromCycle;
      if (remWInt > ZERO) {
        settledCompoundUnpaidInterestPaise =
          settledCompoundUnpaidInterestPaise > remWInt
            ? settledCompoundUnpaidInterestPaise - remWInt
            : ZERO;
      }
      currentPrincipalPaise =
        currentPrincipalPaise > wPrin ? currentPrincipalPaise - wPrin : ZERO;

      totalInterestWaivedPaise += wInt;
      totalPrincipalWaivedPaise += wPrin;
      currentCyclePaidOrWaivedPaise += wInt;
      currentCyclePrincipalPaidOrWaivedPaise += wPrin;
    }

    // 4. Compound settlement rollover AFTER cash additions, payments, and waivers on evEp
    //    so on-time payments on the exact due date clear interest BEFORE compounding!
    if (evEp > startEp && candidateSettlements.has(evEp) && !isNoInterest) {
      const prevRate = resolveRateAtEpoch(loan, revisions, evEp - 1, isNoInterest);
      if (prevRate.interestType === 'compound') {
        const expectedStep = getCompoundStepMonths(prevRate.compoundFrequency);
        // Verify this boundary matches a multiple of stepMonths from ORIGINAL loan.startDate
        const calFromOrigin = getWholeCalendarMonthsAndDays(startIso, evIso);
        const matchesCycle =
          calFromOrigin.remDays === 0 &&
          calFromOrigin.months > 0 &&
          calFromOrigin.months % expectedStep === 0;
        if (matchesCycle) {
          const capitalizedNowPaise = unsettledCycleInterestPaise;
          settledCompoundUnpaidInterestPaise += capitalizedNowPaise;
          unsettledCycleInterestPaise = ZERO;
          const afterBase = currentPrincipalPaise + settledCompoundUnpaidInterestPaise;

          let outcome: EngineCompoundSettlementOutcome;
          if (capitalizedNowPaise > ZERO) {
            outcome =
              currentCyclePaidOrWaivedPaise > ZERO
                ? 'compounded_partial'
                : 'compounded_full';
          } else {
            outcome =
              currentCyclePrincipalPaidOrWaivedPaise > ZERO
                ? 'principal_reduced'
                : 'paid_on_time';
          }

          compoundCycles.push({
            cycleIndex: currentCycleIndex,
            startDate: currentCycleStartIso,
            endDate: evIso,
            isCompleted: true,
            days: actualDaysBetweenIso(currentCycleStartIso, evIso),
            principalBefore: paiseToNumber(currentCycleStartBasePaise),
            interestEarned: paiseToNumber(currentCycleInterestEarnedPaise),
            interestPaidOrWaivedInCycle: paiseToNumber(currentCyclePaidOrWaivedPaise),
            interestCapitalized: paiseToNumber(capitalizedNowPaise),
            principalPaidInCycle: paiseToNumber(currentCyclePrincipalPaidOrWaivedPaise),
            principalAddedInCycle: paiseToNumber(currentCyclePrincipalAddedPaise),
            principalAfter: paiseToNumber(afterBase),
            settlementOutcome: outcome,
            ratePct: prevRate.ratePct,
            ratePeriod: prevRate.ratePeriod,
            frequency: prevRate.compoundFrequency,
          });
          currentCycleIndex++;
          currentCycleStartIso = evIso;
          currentCycleStartBasePaise = afterBase;
          currentCycleInterestEarnedPaise = ZERO;
          currentCyclePaidOrWaivedPaise = ZERO;
          currentCyclePrincipalPaidOrWaivedPaise = ZERO;
          currentCyclePrincipalAddedPaise = ZERO;
        }
      }
    }

    void isAfterIntervalEnd;
  };

  // Start-date events (e.g. payment on start date / addition on start date)
  applyEventsAtEpoch(startEp, false);

  for (let i = 0; i < boundaries.length - 1; i++) {
    const sEp = boundaries[i];
    const eEp = boundaries[i + 1];
    if (eEp <= sEp) continue;

    const sIso = epochDayToIso(sEp);
    const eIso = epochDayToIso(eEp);

    const rateState = resolveRateAtEpoch(loan, revisions, sEp, isNoInterest);
    const paused = isEpochPaused(sEp, pauseSpans, settledEp);
    const compoundingBasePaise =
      rateState.interestType === 'compound'
        ? currentPrincipalPaise + settledCompoundUnpaidInterestPaise
        : currentPrincipalPaise;

    let extraDays = 0;
    const canEarn = !isNoInterest && !paused && compoundingBasePaise > ZERO && rateState.ratePct > 0;
    if (loan.includeStartDay && !startDayApplied && canEarn) {
      extraDays += 1;
      startDayApplied = true;
    }
    const isLastInterval = i === boundaries.length - 2;
    if (loan.includeEndDay && isLastInterval && !endDayApplied && canEarn) {
      extraDays += 1;
      endDayApplied = true;
    }

    const dur = formatSliceDurationHonest(dayCountMode, sIso, eIso, extraDays, hi);
    let sliceIntPaise = ZERO;
    if (canEarn && dur.timeNum > 0) {
      sliceIntPaise = computeSliceInterestPaise(
        compoundingBasePaise,
        rateState.ratePct,
        rateState.ratePeriod,
        dayCountMode,
        dur.timeNum
      );
      activeDays += dur.timeNum;
    }

    grossInterestPaise += sliceIntPaise;
    unsettledCycleInterestPaise += sliceIntPaise;
    currentCycleInterestEarnedPaise += sliceIntPaise;

    const isRolloverSlice = i > 0 && candidateSettlements.has(sEp);

    slices.push({
      fromDate: sIso,
      toDate: eIso,
      days: dur.timeNum,
      actualDays: dur.actualDays,
      mahajaniMonths: dur.months,
      mahajaniRemDays: dur.remDays,
      timeNum: dur.timeNum,
      timeDen: dur.timeDen,
      timeDecimalStr: dur.timeDecimalStr,
      timeFractionLabel: dur.timeFractionLabel,
      principal: paiseToNumber(currentPrincipalPaise),
      compoundedBase: paiseToNumber(compoundingBasePaise),
      ratePct: rateState.ratePct,
      ratePeriod: rateState.ratePeriod,
      interestType: rateState.interestType,
      compoundFrequency: rateState.compoundFrequency,
      dayCountMode,
      isPaused: paused,
      isCompoundRollover: isRolloverSlice,
      formulaText: formatFormulaLine(
        compoundingBasePaise,
        rateState.ratePct,
        rateState.ratePeriod,
        dayCountMode,
        dur.timeNum,
        dur.timeDen,
        sliceIntPaise
      ),
      interestAccrued: paiseToNumber(sliceIntPaise),
      interestAccruedPaise: Number(sliceIntPaise),
    });

    // Apply boundary events at eEp
    applyEventsAtEpoch(eEp, true);
  }

  // Same-day Day-0 rule when startDate === effectiveEndDate and Include Start/End Day enabled
  const isPausedAtEnd = isEpochPaused(effectiveEndEp, pauseSpans, settledEp);
  if (
    !isNoInterest &&
    (loan.includeStartDay || loan.includeEndDay) &&
    !startDayApplied &&
    !endDayApplied &&
    effectiveEndEp === startEp &&
    !isPausedAtEnd
  ) {
    const rate0 = resolveRateAtEpoch(loan, revisions, effectiveEndEp, isNoInterest);
    const base0 = currentPrincipalPaise + settledCompoundUnpaidInterestPaise;
    if (base0 > ZERO && rate0.ratePct > 0) {
      const units = 1;
      const day0Int = computeSliceInterestPaise(
        base0,
        rate0.ratePct,
        rate0.ratePeriod,
        dayCountMode,
        units
      );
      grossInterestPaise += day0Int;
      unsettledCycleInterestPaise += day0Int;
      currentCycleInterestEarnedPaise += day0Int;
      activeDays += units;
      startDayApplied = true;
      slices.push({
        fromDate: startIso,
        toDate: effectiveEndIso,
        days: units,
        actualDays: units,
        mahajaniMonths: 0,
        mahajaniRemDays: units,
        timeNum: units,
        timeDen: dayCountMode === 'actual_365' ? 365 : 30,
        timeDecimalStr: (units / (dayCountMode === 'actual_365' ? 365 : 30)).toFixed(4),
        timeFractionLabel: `${units}/${dayCountMode === 'actual_365' ? 365 : 30} (= ${(units / (dayCountMode === 'actual_365' ? 365 : 30)).toFixed(4)})`,
        principal: paiseToNumber(currentPrincipalPaise),
        compoundedBase: paiseToNumber(base0),
        ratePct: rate0.ratePct,
        ratePeriod: rate0.ratePeriod,
        interestType: rate0.interestType,
        compoundFrequency: rate0.compoundFrequency,
        dayCountMode,
        isPaused: false,
        isCompoundRollover: false,
        formulaText: formatFormulaLine(
          base0,
          rate0.ratePct,
          rate0.ratePeriod,
          dayCountMode,
          units,
          dayCountMode === 'actual_365' ? 365 : 30,
          day0Int
        ),
        interestAccrued: paiseToNumber(day0Int),
        interestAccruedPaise: Number(day0Int),
      });
    }
  }

  // Minimum Interest Days floor (adds explicit rounded slice so total === sum(slices))
  const minDays = Math.max(0, Math.round(Number(loan.minimumInterestDays) || 0));
  if (
    !isNoInterest &&
    minDays > 0 &&
    activeDays < minDays &&
    !isPausedAtEnd &&
    (settledEp === null || settledEp > effectiveEndEp)
  ) {
    const extraMin = minDays - activeDays;
    const rateMin = resolveRateAtEpoch(loan, revisions, startEp, isNoInterest);
    if (origPrincipalPaise > ZERO && rateMin.ratePct > 0) {
      const minInt = computeSliceInterestPaise(
        origPrincipalPaise,
        rateMin.ratePct,
        rateMin.ratePeriod,
        dayCountMode,
        extraMin
      );
      grossInterestPaise += minInt;
      unsettledCycleInterestPaise += minInt;
      currentCycleInterestEarnedPaise += minInt;
      activeDays = minDays;
      const denom = dayCountMode === 'actual_365' ? 365 : 30;
      slices.push({
        fromDate: startIso,
        toDate: effectiveEndIso,
        days: extraMin,
        actualDays: extraMin,
        mahajaniMonths: Math.floor(extraMin / 30),
        mahajaniRemDays: extraMin % 30,
        timeNum: extraMin,
        timeDen: denom,
        timeDecimalStr: (extraMin / denom).toFixed(4),
        timeFractionLabel: `${extraMin}/${denom} (Min ${minDays}d floor)`,
        principal: paiseToNumber(origPrincipalPaise),
        compoundedBase: paiseToNumber(origPrincipalPaise),
        ratePct: rateMin.ratePct,
        ratePeriod: rateMin.ratePeriod,
        interestType: rateMin.interestType,
        compoundFrequency: rateMin.compoundFrequency,
        dayCountMode,
        isPaused: false,
        isCompoundRollover: false,
        isFloorSlice: true,
        formulaText: formatFormulaLine(
          origPrincipalPaise,
          rateMin.ratePct,
          rateMin.ratePeriod,
          dayCountMode,
          extraMin,
          denom,
          minInt
        ),
        interestAccrued: paiseToNumber(minInt),
        interestAccruedPaise: Number(minInt),
      });
    }
  }

  // Check overdue or settled
  const netInterestDuePaise = isNoInterest
    ? ZERO
    : unsettledCycleInterestPaise + settledCompoundUnpaidInterestPaise;

  const isExplicitlySettled = settledEp !== null && refEp >= settledEp;
  const rawTotalDuePaise = isExplicitlySettled
    ? ZERO
    : currentPrincipalPaise + netInterestDuePaise;

  const finalTotalDuePaise =
    isExplicitlySettled
      ? ZERO
      : loan.roundingMode === 'nearest_rupee'
        ? roundPaiseToNearestRupee(rawTotalDuePaise)
        : rawTotalDuePaise;
  const roundingAdjustmentPaise = finalTotalDuePaise - rawTotalDuePaise;

  // Record ongoing incomplete compound cycle if active
  const endRateState = resolveRateAtEpoch(loan, revisions, effectiveEndEp, isNoInterest);
  if (
    !isNoInterest &&
    endRateState.interestType === 'compound' &&
    currentCycleStartIso < effectiveEndIso &&
    (currentCycleInterestEarnedPaise > ZERO || currentCycleStartBasePaise > ZERO)
  ) {
    const curUnpaid = unsettledCycleInterestPaise + settledCompoundUnpaidInterestPaise;
    compoundCycles.push({
      cycleIndex: currentCycleIndex,
      startDate: currentCycleStartIso,
      endDate: effectiveEndIso,
      isCompleted: false,
      days: actualDaysBetweenIso(currentCycleStartIso, effectiveEndIso),
      principalBefore: paiseToNumber(currentCycleStartBasePaise),
      interestEarned: paiseToNumber(currentCycleInterestEarnedPaise),
      interestPaidOrWaivedInCycle: paiseToNumber(currentCyclePaidOrWaivedPaise),
      interestCapitalized: 0,
      principalPaidInCycle: paiseToNumber(currentCyclePrincipalPaidOrWaivedPaise),
      principalAddedInCycle: paiseToNumber(currentCyclePrincipalAddedPaise),
      principalAfter: paiseToNumber(currentPrincipalPaise + curUnpaid),
      settlementOutcome:
        finalTotalDuePaise <= ZERO
          ? currentCyclePrincipalPaidOrWaivedPaise > ZERO
            ? 'principal_reduced'
            : 'paid_on_time'
          : 'accruing',
      ratePct: endRateState.ratePct,
      ratePeriod: endRateState.ratePeriod,
      frequency: endRateState.compoundFrequency,
    });
  }

  let nextCompoundDate: string | undefined = undefined;
  if (
    !isNoInterest &&
    !isExplicitlySettled &&
    finalTotalDuePaise > ZERO &&
    endRateState.interestType === 'compound'
  ) {
    const stepMonths = getCompoundStepMonths(endRateState.compoundFrequency);
    let cycle = 1;
    while (cycle <= 1200) {
      const candidateIso = addMonthsClampedIso(startIso, cycle * stepMonths);
      const candidateEp = isoToEpochDay(candidateIso);
      if (candidateEp !== null && candidateEp > effectiveEndEp) {
        nextCompoundDate = candidateIso;
        break;
      }
      cycle++;
    }
  }

  const totalPaidAppliedPaise = totalInterestPaidPaise + totalPrincipalPaidPaise;
  const totalWaivedAllPaise = totalInterestWaivedPaise + totalPrincipalWaivedPaise;

  // Daily Rate right now
  const curBaseForDaily =
    endRateState.interestType === 'compound'
      ? currentPrincipalPaise + settledCompoundUnpaidInterestPaise
      : currentPrincipalPaise;
  const dailyRatePaise =
    isNoInterest || isPausedAtEnd || curBaseForDaily <= ZERO || isExplicitlySettled
      ? ZERO
      : computeDailyRatePaise(
          curBaseForDaily,
          endRateState.ratePct,
          endRateState.ratePeriod,
          dayCountMode
        );

  const isSettled = finalTotalDuePaise <= ZERO;
  const emiSummary = evaluateEmiSchedule(loan, effectiveEndIso, isSettled);
  const dueEp = loan.dueDate ? isoToEpochDay(loan.dueDate) : null;
  const isOverdue =
    !isSettled &&
    ((dueEp !== null && effectiveEndEp > dueEp && finalTotalDuePaise > ZERO) ||
      (emiSummary ? emiSummary.overdueCount > 0 : false));

  const overallDur = formatSliceDurationHonest(
    dayCountMode,
    startIso,
    effectiveEndIso,
    loan.includeStartDay && effectiveEndEp === startEp && activeDays > 0 ? 1 : 0,
    hi
  );

  // Proof equation: Principal + Interest - Payments (- Waivers) (± Rounding) = Balance
  const proofParts: string[] = [
    `Principal ${formatPaiseToExactInr(totalCashPrincipalPaise)}`,
    `+ Interest ${formatPaiseToExactInr(grossInterestPaise)}`,
    `- Payments ${formatPaiseToExactInr(totalPaidAppliedPaise)}`,
  ];
  if (totalWaivedAllPaise > ZERO) {
    proofParts.push(`- Waivers ${formatPaiseToExactInr(totalWaivedAllPaise)}`);
  }
  if (roundingAdjustmentPaise !== ZERO) {
    const sign = roundingAdjustmentPaise > ZERO ? '+' : '-';
    const absAdj = roundingAdjustmentPaise > ZERO ? roundingAdjustmentPaise : -roundingAdjustmentPaise;
    proofParts.push(`${sign} Rounding ${formatPaiseToExactInr(absAdj)}`);
  }
  const proofEquation = `${proofParts.join(' ')} = Balance ${formatPaiseToExactInr(finalTotalDuePaise)}`;

  return {
    khataType: resolvedKhata,
    dayCountMode,
    daysElapsed: Math.max(actualDaysBetweenIso(startIso, effectiveEndIso), startDayApplied && effectiveEndEp === startEp ? 1 : 0),
    activeDays,
    mahajaniMonths: overallDur.months,
    mahajaniLeftoverDays: overallDur.remDays,
    humanDurationEn: overallDur.durationEn,
    humanDurationHi: overallDur.durationHi,
    shortDurationEn: overallDur.shortEn,
    shortDurationHi: overallDur.shortHi,
    dailyRate: paiseToNumber(dailyRatePaise),
    accruedInterest: paiseToNumber(grossInterestPaise),
    totalPrincipalAdded: paiseToNumber(totalCashPrincipalPaise),
    totalPaid: paiseToNumber(totalPaidAppliedPaise),
    totalInterestPaid: paiseToNumber(totalInterestPaidPaise),
    totalPrincipalPaid: paiseToNumber(totalPrincipalPaidPaise),
    totalWaived: paiseToNumber(totalWaivedAllPaise),
    totalInterestWaived: paiseToNumber(totalInterestWaivedPaise),
    totalPrincipalWaived: paiseToNumber(totalPrincipalWaivedPaise),
    totalOverpayment: paiseToNumber(totalOverpaymentPaise),
    netInterestDue: paiseToNumber(netInterestDuePaise),
    currentPrincipal: paiseToNumber(currentPrincipalPaise),
    rawTotalDue: paiseToNumber(rawTotalDuePaise),
    roundingAdjustment: paiseToNumber(roundingAdjustmentPaise),
    totalDue: paiseToNumber(finalTotalDuePaise),
    isOverdue,
    isPausedNow: isPausedAtEnd,
    isSettled,
    activeRatePct: endRateState.ratePct,
    activeRatePeriod: endRateState.ratePeriod,
    activeInterestType: endRateState.interestType,
    activeCompoundFrequency: endRateState.compoundFrequency,
    nextCompoundDate,
    proofEquation,
    installmentSummary: emiSummary,
    slices,
    compoundCycles,
    computedPayments,
  };
}

// ============================================================================
// Independent Day-By-Day Brute-Force Shadow Verification
// ============================================================================

/**
 * Completely independent method: walks day by day (`day = startEp .. endEp`)
 * accumulating exact time fractions per day without slice-jumping shortcuts.
 * Any discrepancy > ₹0.01 vs `calculateLoanWithEngine` flags a critical red banner.
 */
export function shadowCalculateLoan(
  loan: EngineLoanInput,
  refDateIso: string = getLocalTodayIso()
): {
  currentPrincipal: number;
  accruedInterest: number;
  netInterestDue: number;
  totalDue: number;
} {
  const resolvedKhata: EngineKhataType =
    loan.khataType || (loan.interestType === 'compound' ? 'compound' : 'simple');
  const isNoInterest = resolvedKhata === 'no_interest';
  const dayCountMode = normalizeDayCountMode(loan.dayCountConvention);

  const startEp = isoToEpochDay(loan.startDate) ?? civilToEpochDay(2026, 1, 1);
  const startIso = epochDayToIso(startEp);
  const refEp = isoToEpochDay(refDateIso) ?? startEp;
  const settledEp = loan.settledAt ? isoToEpochDay(loan.settledAt) : null;
  const endEp = settledEp !== null && settledEp < refEp ? settledEp : refEp;
  const endIso = epochDayToIso(Math.max(startEp, endEp));

  const origP = toPaiseBig(Math.max(0, Number(loan.principal) || 0));
  if (endEp < startEp) {
    const pNum = paiseToNumber(origP);
    return { currentPrincipal: pNum, accruedInterest: 0, netInterestDue: 0, totalDue: pNum };
  }

  const additions = sortAdditionsDeterministic(loan.principalAdditions || []);
  const payments = sortPaymentsDeterministic(loan.payments || []);
  const waivers = sortWaiversDeterministic(loan.waivers || []);
  const revisions = sortRevisionsDeterministic(loan.rateRevisions || []);
  const pauseSpans = buildNormalizedPauseSpans(loan, settledEp);
  const candidateSettlements = isNoInterest
    ? new Map<number, string>()
    : getCompoundSettlementDatesFromStart(loan, endIso, revisions);

  // Map events by epoch day for fast O(1) day-by-day lookup
  const addByDay = new Map<number, EnginePrincipalAdditionInput[]>();
  for (const a of additions) {
    const ep = isoToEpochDay(a.date);
    if (ep !== null && ep >= startEp && ep <= endEp) {
      const list = addByDay.get(ep) || [];
      list.push(a);
      addByDay.set(ep, list);
    }
  }
  const payByDay = new Map<number, EnginePaymentInput[]>();
  for (const p of payments) {
    const ep = isoToEpochDay(p.paymentDate);
    if (ep !== null && ep >= startEp && ep <= endEp) {
      const list = payByDay.get(ep) || [];
      list.push(p);
      payByDay.set(ep, list);
    }
  }
  const waiveByDay = new Map<number, EngineWaiverInput[]>();
  for (const w of waivers) {
    const ep = isoToEpochDay(w.date);
    if (ep !== null && ep >= startEp && ep <= endEp) {
      const list = waiveByDay.get(ep) || [];
      list.push(w);
      waiveByDay.set(ep, list);
    }
  }
  const revSet = new Set<number>();
  for (const r of revisions) {
    const ep = isoToEpochDay(r.effectiveDate);
    if (ep !== null && ep > startEp && ep <= endEp) revSet.add(ep);
  }
  const pauseBoundarySet = new Set<number>();
  for (const sp of pauseSpans) {
    if (sp.fromEpoch > startEp && sp.fromEpoch <= endEp) pauseBoundarySet.add(sp.fromEpoch);
    if (sp.toEpoch !== null && sp.toEpoch > startEp && sp.toEpoch <= endEp) {
      pauseBoundarySet.add(sp.toEpoch);
    }
  }

  let curPrin = origP;
  let uncompCycleInt = ZERO;
  let compSettledInt = ZERO;
  let grossInt = ZERO;
  let activeDaysCount = 0;

  let curSliceStartEp = startEp;
  let curSliceStartIso = startIso;
  let curSliceAccruedUnits = 0;
  let prevDayMahajaniUnits = 0;
  let startDayUsed = false;
  let endDayUsed = false;

  const flushSlice = (closingEp: number) => {
    if (closingEp <= curSliceStartEp) return;
    const rate = resolveRateAtEpoch(loan, revisions, curSliceStartEp, isNoInterest);
    const paused = isEpochPaused(curSliceStartEp, pauseSpans, settledEp);
    const base = rate.interestType === 'compound' ? curPrin + compSettledInt : curPrin;
    const canEarn = !isNoInterest && !paused && base > ZERO && rate.ratePct > 0;

    let extra = 0;
    if (loan.includeStartDay && !startDayUsed && canEarn) {
      extra += 1;
      startDayUsed = true;
    }
    if (loan.includeEndDay && closingEp === endEp && !endDayUsed && canEarn) {
      extra += 1;
      endDayUsed = true;
    }

    const totalUnits = curSliceAccruedUnits + extra;
    const intPaise = canEarn
      ? computeSliceInterestPaise(base, rate.ratePct, rate.ratePeriod, dayCountMode, totalUnits)
      : ZERO;
    if (canEarn && totalUnits > 0) activeDaysCount += totalUnits;

    grossInt += intPaise;
    uncompCycleInt += intPaise;
    curSliceStartEp = closingEp;
    curSliceStartIso = epochDayToIso(closingEp);
    curSliceAccruedUnits = 0;
    prevDayMahajaniUnits = 0;
  };

  const applyDayEvents = (ep: number) => {
    for (const a of addByDay.get(ep) || []) {
      if (a.isBahiBadli) {
        const u = uncompCycleInt + compSettledInt;
        if (u > ZERO) {
          curPrin += u;
          uncompCycleInt = ZERO;
          compSettledInt = ZERO;
        }
      } else {
        curPrin += toPaiseBig(Math.max(0, Number(a.amount) || 0));
      }
    }

    for (const p of payByDay.get(ep) || []) {
      const amt = toPaiseBig(Math.max(0, Number(p.amount) || 0));
      const unpaid = uncompCycleInt + compSettledInt;
      const alloc = isNoInterest ? 'principal-only' : (p.allocation || 'interest-first');
      let ic = ZERO;
      let pc = ZERO;
      if (alloc === 'interest-first') {
        ic = amt <= unpaid ? amt : unpaid;
        const r = amt - ic;
        pc = r <= curPrin ? r : curPrin;
      } else if (alloc === 'principal-only') {
        pc = amt <= curPrin ? amt : curPrin;
      } else {
        ic = amt <= unpaid ? amt : unpaid;
      }
      const c1 = ic <= uncompCycleInt ? ic : uncompCycleInt;
      uncompCycleInt -= c1;
      const r1 = ic - c1;
      if (r1 > ZERO) compSettledInt = compSettledInt > r1 ? compSettledInt - r1 : ZERO;
      curPrin = curPrin > pc ? curPrin - pc : ZERO;
    }

    for (const w of waiveByDay.get(ep) || []) {
      const wTot = toPaiseBig(Math.max(0, Number(w.totalWaived) || 0));
      const unpaid = uncompCycleInt + compSettledInt;
      const wi = (w.waivedInterest > 0 ? toPaiseBig(w.waivedInterest) : wTot) <= unpaid
        ? (w.waivedInterest > 0 ? toPaiseBig(w.waivedInterest) : wTot)
        : unpaid;
      const remW = wTot > wi ? wTot - wi : ZERO;
      const wp = (w.waivedPrincipal > 0 ? toPaiseBig(w.waivedPrincipal) : remW) <= curPrin
        ? (w.waivedPrincipal > 0 ? toPaiseBig(w.waivedPrincipal) : remW)
        : curPrin;
      const c1 = wi <= uncompCycleInt ? wi : uncompCycleInt;
      uncompCycleInt -= c1;
      const r1 = wi - c1;
      if (r1 > ZERO) compSettledInt = compSettledInt > r1 ? compSettledInt - r1 : ZERO;
      curPrin = curPrin > wp ? curPrin - wp : ZERO;
    }

    if (ep > startEp && candidateSettlements.has(ep) && !isNoInterest) {
      const prevRate = resolveRateAtEpoch(loan, revisions, ep - 1, isNoInterest);
      if (prevRate.interestType === 'compound') {
        const expectedStep = getCompoundStepMonths(prevRate.compoundFrequency);
        const cal = getWholeCalendarMonthsAndDays(startIso, epochDayToIso(ep));
        if (cal.remDays === 0 && cal.months > 0 && cal.months % expectedStep === 0) {
          compSettledInt += uncompCycleInt;
          uncompCycleInt = ZERO;
        }
      }
    }
  };

  // Initial day events
  applyDayEvents(startEp);

  // Brute-force calendar day loop: one day at a time
  for (let day = startEp; day < endEp; day++) {
    const nextDay = day + 1;
    if (dayCountMode === 'mahajani_30') {
      const nextIso = epochDayToIso(nextDay);
      const cal = getWholeCalendarMonthsAndDays(curSliceStartIso, nextIso);
      const currUnits = cal.months * 30 + cal.remDays;
      const dailyDelta = Math.max(0, currUnits - prevDayMahajaniUnits);
      curSliceAccruedUnits += dailyDelta;
      prevDayMahajaniUnits = currUnits;
    } else {
      curSliceAccruedUnits += 1;
    }

    const hasBoundaryTomorrow =
      nextDay === endEp ||
      addByDay.has(nextDay) ||
      payByDay.has(nextDay) ||
      waiveByDay.has(nextDay) ||
      revSet.has(nextDay) ||
      pauseBoundarySet.has(nextDay) ||
      candidateSettlements.has(nextDay);

    if (hasBoundaryTomorrow) {
      flushSlice(nextDay);
      applyDayEvents(nextDay);
    }
  }

  // Day-0 check
  const isPausedEnd = isEpochPaused(endEp, pauseSpans, settledEp);
  if (
    !isNoInterest &&
    (loan.includeStartDay || loan.includeEndDay) &&
    !startDayUsed &&
    !endDayUsed &&
    endEp === startEp &&
    !isPausedEnd
  ) {
    const r0 = resolveRateAtEpoch(loan, revisions, endEp, isNoInterest);
    const b0 = curPrin + compSettledInt;
    if (b0 > ZERO && r0.ratePct > 0) {
      const d0 = computeSliceInterestPaise(b0, r0.ratePct, r0.ratePeriod, dayCountMode, 1);
      grossInt += d0;
      uncompCycleInt += d0;
      activeDaysCount += 1;
    }
  }

  // Min floor days check
  const minD = Math.max(0, Math.round(Number(loan.minimumInterestDays) || 0));
  if (
    !isNoInterest &&
    minD > 0 &&
    activeDaysCount < minD &&
    !isPausedEnd &&
    (settledEp === null || settledEp > endEp)
  ) {
    const rMin = resolveRateAtEpoch(loan, revisions, startEp, isNoInterest);
    if (origP > ZERO && rMin.ratePct > 0) {
      const extraM = computeSliceInterestPaise(
        origP,
        rMin.ratePct,
        rMin.ratePeriod,
        dayCountMode,
        minD - activeDaysCount
      );
      grossInt += extraM;
      uncompCycleInt += extraM;
    }
  }

  const netInt = isNoInterest ? ZERO : uncompCycleInt + compSettledInt;
  const isExpSettled = settledEp !== null && refEp >= settledEp;
  const rawTot = isExpSettled ? ZERO : curPrin + netInt;
  const finalTot = isExpSettled
    ? ZERO
    : loan.roundingMode === 'nearest_rupee'
      ? roundPaiseToNearestRupee(rawTot)
      : rawTot;

  return {
    currentPrincipal: paiseToNumber(curPrin),
    accruedInterest: paiseToNumber(grossInt),
    netInterestDue: paiseToNumber(netInt),
    totalDue: paiseToNumber(finalTot),
  };
}

export function verifyLoanWithShadowCheck(
  loan: EngineLoanInput,
  refDateIso: string = getLocalTodayIso(),
  primaryResult?: EngineLoanResult
): EngineShadowCheckResult {
  const primary = primaryResult || calculateLoanWithEngine(loan, refDateIso);
  const shadow = shadowCalculateLoan(loan, refDateIso);
  const dTotal = Math.abs(primary.totalDue - shadow.totalDue);
  const dPrin = Math.abs(primary.currentPrincipal - shadow.currentPrincipal);
  const dInt = Math.abs(primary.accruedInterest - shadow.accruedInterest);
  const maxDiff = Math.max(dTotal, dPrin, dInt);
  const matched = maxDiff <= 0.01;
  return {
    matched,
    diffRupees: Math.round(maxDiff * 100) / 100,
    diffDetails: matched
      ? ''
      : `${loan.personName} (${loan.id}): Engine Total=${primary.totalDue.toFixed(2)} vs Shadow=${shadow.totalDue.toFixed(2)} | Engine Int=${primary.accruedInterest.toFixed(2)} vs Shadow Int=${shadow.accruedInterest.toFixed(2)}`,
    primaryTotalDue: primary.totalDue,
    shadowTotalDue: shadow.totalDue,
    primaryInterest: primary.accruedInterest,
    shadowInterest: shadow.accruedInterest,
  };
}

// ============================================================================
// Pure Preview Helpers for UI Modals (Zero Duplicated Math in TSX!)
// ============================================================================

export function previewRateAccrual(params: {
  principal: number;
  ratePct: number;
  ratePeriod: EngineRatePeriod;
  dayCountConvention?: EngineDayCountConvention;
}): {
  monthlyAmount: number;
  dailyAmount: number;
} {
  const mode = normalizeDayCountMode(params.dayCountConvention);
  const pPaise = toPaiseBig(Math.max(0, params.principal));
  const dailyPaise = computeDailyRatePaise(pPaise, params.ratePct, params.ratePeriod, mode);
  const monthlyPaise = computeSliceInterestPaise(
    pPaise,
    params.ratePct,
    params.ratePeriod,
    mode,
    mode === 'actual_365' ? 30 : 30
  );
  return {
    monthlyAmount: paiseToNumber(monthlyPaise),
    dailyAmount: paiseToNumber(dailyPaise),
  };
}

export function previewPaymentAllocation(params: {
  loan: EngineLoanInput;
  paymentAmount: number;
  allocation: EnginePaymentAllocation;
  paymentDate: string;
}): {
  interestCut: number;
  principalCut: number;
  overpayment: number;
  remDue: number;
} {
  const pre = calculateLoanWithEngine(params.loan, params.paymentDate);
  const amtPaise = toPaiseBig(Math.max(0, params.paymentAmount));
  const netIntPaise = toPaiseBig(pre.netInterestDue);
  const prinPaise = toPaiseBig(pre.currentPrincipal);
  const alloc = pre.khataType === 'no_interest' ? 'principal-only' : params.allocation;

  let intCut = ZERO;
  let prinCut = ZERO;
  if (alloc === 'interest-first') {
    intCut = amtPaise <= netIntPaise ? amtPaise : netIntPaise;
    const rem = amtPaise - intCut;
    prinCut = rem <= prinPaise ? rem : prinPaise;
  } else if (alloc === 'principal-only') {
    prinCut = amtPaise <= prinPaise ? amtPaise : prinPaise;
  } else if (alloc === 'interest-only') {
    intCut = amtPaise <= netIntPaise ? amtPaise : netIntPaise;
  }

  const applied = intCut + prinCut;
  const overpay = amtPaise > applied ? amtPaise - applied : ZERO;
  const rawRem = prinPaise + netIntPaise - applied;
  const remFinal =
    params.loan.roundingMode === 'nearest_rupee' && rawRem > ZERO
      ? roundPaiseToNearestRupee(rawRem)
      : rawRem;

  return {
    interestCut: paiseToNumber(intCut),
    principalCut: paiseToNumber(prinCut),
    overpayment: paiseToNumber(overpay),
    remDue: paiseToNumber(remFinal > ZERO ? remFinal : ZERO),
  };
}
