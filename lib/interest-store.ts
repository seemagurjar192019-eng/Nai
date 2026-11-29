'use client';

export type InterestRatePeriod = 'month' | 'year';
export type InterestType = 'simple' | 'compound';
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
  createdAt: string;
}

export interface InterestRateRevision {
  id: string;
  effectiveDate: string; // 'YYYY-MM-DD' — applies from this date onward
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  interestType: InterestType;
  note?: string;
  createdAt: string;
}

export interface InterestPausePeriod {
  id: string;
  pausedFrom: string; // 'YYYY-MM-DD'
  resumedOn?: string; // 'YYYY-MM-DD'
  note?: string;
}

export interface InterestWaiver {
  id: string;
  date: string; // 'YYYY-MM-DD'
  waivedInterest: number;
  waivedPrincipal: number;
  totalWaived: number;
  note?: string;
  createdAt: string;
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
  startDate: string; // 'YYYY-MM-DD'
  dueDate?: string; // 'YYYY-MM-DD'
  isPaused: boolean;
  pausedAt?: string; // 'YYYY-MM-DD'
  accruedInterestPaused?: number;
  pausePeriods?: InterestPausePeriod[];
  rateRevisions?: InterestRateRevision[];
  waivers?: InterestWaiver[];
  settledAt?: string; // 'YYYY-MM-DD' when settled/closed cleanly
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
  ratePct: number;
  ratePeriod: InterestRatePeriod;
  interestType: InterestType;
  isPaused: boolean;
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
  slices: DateSliceBreakdown[];
}

export interface InterestPortfolioSummary {
  totalPrincipal: number;
  totalLiveInterest: number;
  totalDailyRate: number;
  totalDue: number;
  givenPrincipal: number;
  givenDue: number;
  takenPrincipal: number;
  takenDue: number;
  activeCount: number;
  overdueCount: number;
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
  givenDue: number;
  takenDue: number;
  activeCount: number;
  overdueCount: number;
  isAllPaused: boolean;
  isAllSettled: boolean;
  highestRateLoanId: string;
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
 * Returns normalized monthly-equivalent rate % so 2%/month > 18%/year (1.5%/month)
 * when picking Highest Interest Rate First.
 */
export function getMonthlyEquivalentRate(
  ratePct: number,
  ratePeriod: InterestRatePeriod
): number {
  return ratePeriod === 'month' ? ratePct : ratePct / 12;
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
  } => {
    let ratePct = Math.max(0, Number(loan.ratePct) || 0);
    let ratePeriod: InterestRatePeriod = loan.ratePeriod;
    let interestType: InterestType = loan.interestType;

    for (const rev of revisions) {
      const revMs = parseIsoDayMs(rev.effectiveDate);
      if (revMs !== null && revMs <= atMs) {
        ratePct = Math.max(0, Number(rev.ratePct) || 0);
        ratePeriod = rev.ratePeriod;
        interestType = rev.interestType;
      }
    }
    return { ratePct, ratePeriod, interestType };
  };

  let rawGrossInterest = 0;
  let runningUnpaidInterestForCompound = 0;
  let activeDays = 0;
  const slices: DateSliceBreakdown[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const sliceStart = boundaries[i];
    const sliceEnd = boundaries[i + 1];
    const sliceDays = Math.max(0, Math.round((sliceEnd - sliceStart) / 86_400_000));
    if (sliceDays <= 0) continue;

    // Apply any interest payments/waivers on sliceStart to running compound unpaid interest
    for (const pay of payments) {
      const ms = parseIsoDayMs(pay.paymentDate);
      if (ms !== null && (i === 0 ? ms <= sliceStart : ms === sliceStart)) {
        runningUnpaidInterestForCompound = Math.max(
          0,
          runningUnpaidInterestForCompound - (pay.interestDeducted || 0)
        );
      }
    }
    for (const w of waivers) {
      const ms = parseIsoDayMs(w.date);
      if (ms !== null && (i === 0 ? ms <= sliceStart : ms === sliceStart)) {
        runningUnpaidInterestForCompound = Math.max(
          0,
          runningUnpaidInterestForCompound - (w.waivedInterest || 0)
        );
      }
    }

    const slicePrincipal = getPrincipalAt(sliceStart);
    const { ratePct, ratePeriod, interestType } = getRateAt(sliceStart);
    const pausedSlice = isMsPaused(sliceStart, pausePeriods, settledMs);

    let sliceInterest = 0;
    if (!pausedSlice && slicePrincipal > 0 && ratePct > 0) {
      activeDays += sliceDays;
      if (interestType === 'compound') {
        const monthlyRate = ratePeriod === 'month' ? ratePct : ratePct / 12;
        const months = sliceDays / 30;
        const base = slicePrincipal + runningUnpaidInterestForCompound;
        sliceInterest = base * (Math.pow(1 + monthlyRate / 100, months) - 1);
      } else {
        const dailyPct =
          ratePeriod === 'month' ? ratePct / 100 / 30 : ratePct / 100 / 365;
        sliceInterest = slicePrincipal * dailyPct * sliceDays;
      }
    }

    const roundedSliceInterest = Math.max(0, round2(sliceInterest));
    rawGrossInterest += sliceInterest;
    runningUnpaidInterestForCompound += sliceInterest;

    slices.push({
      fromDate: msToIsoDay(sliceStart),
      toDate: msToIsoDay(sliceEnd),
      days: sliceDays,
      principal: slicePrincipal,
      ratePct,
      ratePeriod,
      interestType,
      isPaused: pausedSlice,
      interestAccrued: roundedSliceInterest,
    });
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

  const currentPrincipal = getPrincipalAt(endMs);
  const totalPaid = round2(totalInterestPaid + totalPrincipalPaid);
  const netInterestDue = Math.max(
    0,
    round2(grossInterest - totalInterestPaid - totalInterestWaived)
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
      : activeRate.ratePct / 100 / 365;
  const dailyRate =
    isPausedNow || currentPrincipal <= 0 ? 0 : round2(currentPrincipal * dailyPctNow);

  const dueMs = loan.dueDate ? parseIsoDayMs(loan.dueDate) : null;
  const isOverdue = dueMs !== null && endMs > dueMs && totalDue > 0;
  const isSettled = totalDue <= 0;

  return {
    daysElapsed: totalDaysElapsed,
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
    let givenDue = 0;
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
      if (item.loan.direction === 'given') givenDue += item.metrics.totalDue;
      else takenDue += item.metrics.totalDue;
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
      givenDue: round2(givenDue),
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
 * Computes portfolio-wide aggregates for the top dashboard cards.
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
  let givenDue = 0;
  let takenPrincipal = 0;
  let takenDue = 0;
  let activeCount = 0;
  let overdueCount = 0;

  for (const loan of loans) {
    const m = calculateLoanMetrics(loan, refDateIso);
    if (m.totalDue > 0) activeCount++;
    if (m.isOverdue) overdueCount++;

    totalPrincipal += m.currentPrincipal;
    totalLiveInterest += m.netInterestDue;
    totalDailyRate += m.dailyRate;
    totalDue += m.totalDue;

    if (loan.direction === 'given') {
      givenPrincipal += m.currentPrincipal;
      givenDue += m.totalDue;
    } else {
      takenPrincipal += m.currentPrincipal;
      takenDue += m.totalDue;
    }
  }

  return {
    totalPrincipal: round2(totalPrincipal),
    totalLiveInterest: round2(totalLiveInterest),
    totalDailyRate: round2(totalDailyRate),
    totalDue: round2(totalDue),
    givenPrincipal: round2(givenPrincipal),
    givenDue: round2(givenDue),
    takenPrincipal: round2(takenPrincipal),
    takenDue: round2(takenDue),
    activeCount,
    overdueCount,
  };
}

/**
 * Builds a clear, professional WhatsApp statement string in plain English.
 */
export function generateInterestWhatsAppText(
  loan: InterestLoan,
  refDateIso = getTodayIso()
): string {
  const m = calculateLoanMetrics(loan, refDateIso);
  const directionStr = loan.direction === 'given' ? 'Lent (Receivable)' : 'Borrowed (Payable)';
  const rateStr = `${m.activeRatePct}% per ${m.activeRatePeriod} (${m.activeInterestType} interest)`;

  return (
    `*Ucred Interest Statement*\n\n` +
    `Name: ${loan.personName}\n` +
    `Type: ${directionStr}\n` +
    `Principal Balance: ₹${m.currentPrincipal.toLocaleString('en-IN')}\n` +
    `Interest Rate: ${rateStr}\n` +
    `Start Date: ${loan.startDate}\n` +
    `Duration: ${m.daysElapsed} days\n` +
    `Live Interest Accrued: ₹${m.netInterestDue.toLocaleString('en-IN')}\n` +
    (m.totalPaid > 0 ? `Total Paid Back: ₹${m.totalPaid.toLocaleString('en-IN')}\n` : '') +
    (m.totalWaived > 0 ? `Waived Off: ₹${m.totalWaived.toLocaleString('en-IN')}\n` : '') +
    `--------------------------------\n` +
    `Total Amount Due: ₹${m.totalDue.toLocaleString('en-IN')}\n` +
    `--------------------------------\n` +
    `Generated via Ucred Personal Ledger`
  );
}

export function generatePersonCombinedWhatsAppText(
  group: PersonLoanGroup,
  refDateIso = getTodayIso()
): string {
  const lines = group.loans.map((item, idx) => {
    const m = calculateLoanMetrics(item.loan, refDateIso);
    return (
      `${idx + 1}. ${item.loan.direction === 'given' ? 'Lent' : 'Borrowed'} on ${item.loan.startDate} @ ${m.activeRatePct}%/${m.activeRatePeriod}\n` +
      `   Principal: ₹${m.currentPrincipal.toLocaleString('en-IN')} + Interest: ₹${m.netInterestDue.toLocaleString('en-IN')} = Due: ₹${m.totalDue.toLocaleString('en-IN')}`
    );
  });

  return (
    `*Ucred Combined Interest Statement*\n\n` +
    `Name: ${group.personName}\n` +
    `Active Loans: ${group.activeCount}\n\n` +
    `${lines.join('\n\n')}\n\n` +
    `--------------------------------\n` +
    `Total Principal: ₹${group.totalPrincipal.toLocaleString('en-IN')}\n` +
    `Total Live Interest: ₹${group.totalLiveInterest.toLocaleString('en-IN')}\n` +
    `Grand Total Due: ₹${group.totalDue.toLocaleString('en-IN')}\n` +
    `--------------------------------\n` +
    `Generated via Ucred Personal Ledger`
  );
}

// Starter loans to give instant feedback if user starts with empty personal mode
export function getStarterLoans(): InterestLoan[] {
  const now = new Date();
  const d1 = new Date(now.getTime() - 45 * 86_400_000).toISOString().slice(0, 10);
  const d2 = new Date(now.getTime() - 22 * 86_400_000).toISOString().slice(0, 10);
  const d3 = new Date(now.getTime() - 60 * 86_400_000).toISOString().slice(0, 10);

  return [
    {
      id: 'loan-starter-1',
      businessId: 'starter-personal',
      personName: 'Rohit Sharma',
      personPhone: '9876543210',
      direction: 'given',
      principal: 50000,
      currentPrincipal: 50000,
      ratePct: 2,
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: d1,
      isPaused: false,
      note: 'Emergency personal loan',
      payments: [],
      principalAdditions: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'loan-starter-2',
      businessId: 'starter-personal',
      personName: 'Amit Verma',
      personPhone: '9123456780',
      direction: 'given',
      principal: 25000,
      currentPrincipal: 25000,
      ratePct: 1.5,
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: d2,
      isPaused: false,
      note: 'Advance for renovation',
      payments: [],
      principalAdditions: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'loan-starter-3',
      businessId: 'starter-personal',
      personName: 'Uncle Suresh',
      personPhone: '9811223344',
      direction: 'taken',
      principal: 30000,
      currentPrincipal: 30000,
      ratePct: 1,
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: d3,
      isPaused: false,
      note: 'Friendly loan taken for travel',
      payments: [],
      principalAdditions: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];
}

export function loadInterestLoans(): InterestLoan[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(INTEREST_LOANS_STORAGE_KEY);
    if (!raw) {
      const starters = getStarterLoans();
      saveInterestLoans(starters);
      return starters;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

export function saveInterestLoans(loans: InterestLoan[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(INTEREST_LOANS_STORAGE_KEY, JSON.stringify(loans));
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
    note?: string;
  }
): InterestLoan | null {
  return recordLoanPayment(loanId, {
    amount: payload.paidAmount,
    allocation: payload.allocation,
    paymentDate: payload.paymentDate,
    note: payload.note || 'Settled & waived remaining balance',
    waiveRemaining: true,
  });
}

export function deleteInterestLoan(loanId: string): void {
  const current = loadInterestLoans();
  const filtered = current.filter((l) => l.id !== loanId);
  saveInterestLoans(filtered);
}
