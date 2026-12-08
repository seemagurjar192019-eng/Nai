import {
  addDaysIso,
  calculateLoanWithEngine,
  computeStandardEmiPaise,
  evaluateEmiSchedule,
  getLocalTodayIso,
  paiseToNumber,
  toPaiseBig,
  verifyLoanWithShadowCheck,
  type EngineCompoundFrequency,
  type EngineDayCountConvention,
  type EngineInterestType,
  type EngineLoanInput,
  type EngineRatePeriod,
} from './calcEngine';

export interface SelfTestItem {
  id: string;
  category: 'golden' | 'edge' | 'invariant' | 'random';
  name: string;
  expected: string;
  actual: string;
  passed: boolean;
  details?: string;
}

export interface SelfTestSuiteResult {
  ranAt: string;
  totalTests: number;
  passedCount: number;
  failedCount: number;
  durationMs: number;
  randomScenarioCount: number;
  randomPassedCount: number;
  randomFailedCount: number;
  items: SelfTestItem[];
  textReport: string;
}

function approxEq(a: number, b: number, eps = 0.005): boolean {
  return Math.abs(a - b) <= eps;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeLoan(overrides: Partial<EngineLoanInput>): EngineLoanInput {
  return {
    id: overrides.id || 'test_loan',
    personName: overrides.personName || 'Test Account',
    direction: overrides.direction || 'given',
    khataType: overrides.khataType,
    principal: overrides.principal ?? 100000,
    ratePct: overrides.ratePct ?? 2,
    ratePeriod: overrides.ratePeriod || 'month',
    interestType: overrides.interestType || 'simple',
    compoundFrequency: overrides.compoundFrequency,
    dayCountConvention: overrides.dayCountConvention || 'actual_30',
    includeStartDay: overrides.includeStartDay ?? false,
    includeEndDay: overrides.includeEndDay ?? false,
    roundingMode: overrides.roundingMode || 'exact_paise',
    minimumInterestDays: overrides.minimumInterestDays ?? 0,
    installmentConfig: overrides.installmentConfig,
    startDate: overrides.startDate || '2026-01-01',
    dueDate: overrides.dueDate,
    isPaused: overrides.isPaused,
    pausedAt: overrides.pausedAt,
    pausePeriods: overrides.pausePeriods,
    rateRevisions: overrides.rateRevisions,
    waivers: overrides.waivers,
    settledAt: overrides.settledAt,
    reversedAt: overrides.reversedAt,
    payments: overrides.payments || [],
    principalAdditions: overrides.principalAdditions || [],
  };
}

function getSliceSumRupees(res: ReturnType<typeof calculateLoanWithEngine>): number {
  const sumPaise = res.slices.reduce(
    (acc, s) => acc + BigInt(s.interestAccruedPaise),
    BigInt(0)
  );
  return paiseToNumber(sumPaise);
}

export function runCalcSelfTestSuite(): SelfTestSuiteResult {
  const startedMs = Date.now();
  const items: SelfTestItem[] = [];

  const pushTest = (
    id: string,
    category: SelfTestItem['category'],
    name: string,
    expected: string,
    actual: string,
    passed: boolean,
    details?: string
  ) => {
    items.push({ id, category, name, expected, actual, passed, details });
  };

  // =========================================================================
  // GOLDEN TESTS (G1 - G10)
  // =========================================================================

  // G1: Rs 2,50,000 at 5%/mo, 23 Apr 2026 to 8 Dec 2026. A: 95,416.67 (229d), B: 93,750.00 (7m15d)
  {
    const base = { principal: 250000, ratePct: 5, ratePeriod: 'month' as const, startDate: '2026-04-23' };
    const rA = calculateLoanWithEngine(makeLoan({ ...base, dayCountConvention: 'actual_30' }), '2026-12-08');
    const rB = calculateLoanWithEngine(makeLoan({ ...base, dayCountConvention: 'mahajani_30' }), '2026-12-08');
    const ok =
      approxEq(rA.accruedInterest, 95416.67) &&
      rA.daysElapsed === 229 &&
      approxEq(rB.accruedInterest, 93750.0) &&
      rB.mahajaniMonths === 7 &&
      rB.mahajaniLeftoverDays === 15;
    pushTest(
      'G1',
      'golden',
      'G1: ₹2,50,000 @ 5%/mo (23 Apr→8 Dec 2026)',
      'A=95416.67 (229d) | B=93750.00 (7m15d)',
      `A=${rA.accruedInterest.toFixed(2)} (${rA.daysElapsed}d) | B=${rB.accruedInterest.toFixed(2)} (${rB.mahajaniMonths}m${rB.mahajaniLeftoverDays}d)`,
      ok
    );
  }

  // G2: Rs 2,10,700 at 2.5%/mo, 1 May 2026 to 8 Dec 2026. A: 38,803.92 (221d), B: 38,101.58 (7m7d)
  {
    const base = { principal: 210700, ratePct: 2.5, ratePeriod: 'month' as const, startDate: '2026-05-01' };
    const rA = calculateLoanWithEngine(makeLoan({ ...base, dayCountConvention: 'actual_30' }), '2026-12-08');
    const rB = calculateLoanWithEngine(makeLoan({ ...base, dayCountConvention: 'mahajani_30' }), '2026-12-08');
    const ok =
      approxEq(rA.accruedInterest, 38803.92) &&
      rA.daysElapsed === 221 &&
      approxEq(rB.accruedInterest, 38101.58) &&
      rB.mahajaniMonths === 7 &&
      rB.mahajaniLeftoverDays === 7;
    pushTest(
      'G2',
      'golden',
      'G2: ₹2,10,700 @ 2.5%/mo (1 May→8 Dec 2026)',
      'A=38803.92 (221d) | B=38101.58 (7m7d)',
      `A=${rA.accruedInterest.toFixed(2)} (${rA.daysElapsed}d) | B=${rB.accruedInterest.toFixed(2)} (${rB.mahajaniMonths}m${rB.mahajaniLeftoverDays}d)`,
      ok
    );
  }

  // G3: Rs 1,00,000 at 2%/mo, 1 Jan 2026 to 1 Jul 2026. B: 12,000.00, A: 12,066.67 (181d)
  {
    const base = { principal: 100000, ratePct: 2, ratePeriod: 'month' as const, startDate: '2026-01-01' };
    const rB = calculateLoanWithEngine(makeLoan({ ...base, dayCountConvention: 'mahajani_30' }), '2026-07-01');
    const rA = calculateLoanWithEngine(makeLoan({ ...base, dayCountConvention: 'actual_30' }), '2026-07-01');
    const ok =
      approxEq(rB.accruedInterest, 12000.0) &&
      approxEq(rA.accruedInterest, 12066.67) &&
      rA.daysElapsed === 181;
    pushTest(
      'G3',
      'golden',
      'G3: ₹1,00,000 @ 2%/mo (1 Jan→1 Jul 2026)',
      'B=12000.00 | A=12066.67 (181d)',
      `B=${rB.accruedInterest.toFixed(2)} | A=${rA.accruedInterest.toFixed(2)} (${rA.daysElapsed}d)`,
      ok
    );
  }

  // G4: Rs 1,00,000 at 12%/yr, 6 months, rule B: 6,000.00
  {
    const rB = calculateLoanWithEngine(
      makeLoan({
        principal: 100000,
        ratePct: 12,
        ratePeriod: 'year',
        dayCountConvention: 'mahajani_30',
        startDate: '2026-01-01',
      }),
      '2026-07-01'
    );
    pushTest(
      'G4',
      'golden',
      'G4: ₹1,00,000 @ 12%/yr, 6m (Mahajani B)',
      '6000.00',
      rB.accruedInterest.toFixed(2),
      approxEq(rB.accruedInterest, 6000.0)
    );
  }

  // G5: Rs 1,00,000 @ 2%/mo, rule B, start 1 Jan 2026, pay 5,000 on 1 Mar 2026 -> Prin 99,000, 1 Jul due = 1,06,920
  {
    const loan = makeLoan({
      principal: 100000,
      ratePct: 2,
      ratePeriod: 'month',
      dayCountConvention: 'mahajani_30',
      startDate: '2026-01-01',
      payments: [
        {
          id: 'p1',
          loanId: 'test_loan',
          paymentDate: '2026-03-01',
          amount: 5000,
          allocation: 'interest-first',
        },
      ],
    });
    const res = calculateLoanWithEngine(loan, '2026-07-01');
    const ok = approxEq(res.currentPrincipal, 99000.0) && approxEq(res.totalDue, 106920.0);
    pushTest(
      'G5',
      'golden',
      'G5: ₹1,00,000 @ 2%/mo B + ₹5,000 on 1 Mar → 1 Jul',
      'Principal=99000.00, TotalDue=106920.00',
      `Principal=${res.currentPrincipal.toFixed(2)}, TotalDue=${res.totalDue.toFixed(2)}`,
      ok
    );
  }

  // G6: Leap year rule A: 28 Feb 2028->1 Mar 2028 = 66.67 (2d); 28 Feb 2027->1 Mar 2027 = 33.33 (1d)
  {
    const r2028 = calculateLoanWithEngine(
      makeLoan({ principal: 100000, ratePct: 1, ratePeriod: 'month', dayCountConvention: 'actual_30', startDate: '2028-02-28' }),
      '2028-03-01'
    );
    const r2027 = calculateLoanWithEngine(
      makeLoan({ principal: 100000, ratePct: 1, ratePeriod: 'month', dayCountConvention: 'actual_30', startDate: '2027-02-28' }),
      '2027-03-01'
    );
    const ok =
      approxEq(r2028.accruedInterest, 66.67) &&
      r2028.daysElapsed === 2 &&
      approxEq(r2027.accruedInterest, 33.33) &&
      r2027.daysElapsed === 1;
    pushTest(
      'G6',
      'golden',
      'G6: Leap year 28 Feb→1 Mar @ 1%/mo (Rule A)',
      '2028=66.67 (2d) | 2027=33.33 (1d)',
      `2028=${r2028.accruedInterest.toFixed(2)} (${r2028.daysElapsed}d) | 2027=${r2027.accruedInterest.toFixed(2)} (${r2027.daysElapsed}d)`,
      ok
    );
  }

  // G7: EMI Rs 1,00,000, 12%/yr, 12 months = Rs 8,884.88 per month
  {
    const emi = computeStandardEmiPaise(100000, 12, 'year', 'monthly', 12);
    const sched = evaluateEmiSchedule(
      makeLoan({
        khataType: 'installment',
        principal: 100000,
        ratePct: 12,
        ratePeriod: 'year',
        installmentConfig: {
          frequency: 'monthly',
          count: 12,
          installmentAmount: emi,
          autoComputed: true,
        },
      }),
      '2026-01-01'
    );
    const finalRem = sched?.items[11]?.remainingBalanceAfter ?? -1;
    const ok = approxEq(emi, 8884.88) && sched?.items.length === 12 && approxEq(finalRem, 0);
    pushTest(
      'G7',
      'golden',
      'G7: EMI ₹1,00,000 @ 12%/yr for 12 months',
      'EMI=8884.88, EndBal=0.00',
      `EMI=${emi.toFixed(2)}, EndBal=${finalRem.toFixed(2)}`,
      ok
    );
  }

  // G8: Compound Rs 1,00,000, 2%/mo, every 6 months, start 1 Jan 2026 -> 1 Jul = 1,12,000, 1 Jan 2027 = 1,25,440
  {
    const loan = makeLoan({
      principal: 100000,
      ratePct: 2,
      ratePeriod: 'month',
      interestType: 'compound',
      compoundFrequency: 'half-yearly',
      dayCountConvention: 'mahajani_30',
      startDate: '2026-01-01',
    });
    const r6 = calculateLoanWithEngine(loan, '2026-07-01');
    const r12 = calculateLoanWithEngine(loan, '2027-01-01');
    const ok = approxEq(r6.totalDue, 112000.0) && approxEq(r12.totalDue, 125440.0);
    pushTest(
      'G8',
      'golden',
      'G8: Compound ₹1,00,000 @ 2%/mo (6m cycles, B)',
      '1 Jul 26=112000.00 | 1 Jan 27=125440.00',
      `1 Jul 26=${r6.totalDue.toFixed(2)} | 1 Jan 27=${r12.totalDue.toFixed(2)}`,
      ok
    );
  }

  // G9: No-interest account = 0 interest on any date
  {
    const loan = makeLoan({
      khataType: 'no_interest',
      principal: 150000,
      ratePct: 5,
      ratePeriod: 'month',
      startDate: '2026-01-01',
    });
    const r1 = calculateLoanWithEngine(loan, '2026-01-01');
    const r2 = calculateLoanWithEngine(loan, '2030-01-01');
    const ok = r1.accruedInterest === 0 && r2.accruedInterest === 0 && r2.totalDue === 150000;
    pushTest(
      'G9',
      'golden',
      'G9: No-interest account always ₹0 interest',
      'Interest=0.00 on all dates',
      `2026=${r1.accruedInterest.toFixed(2)}, 2030=${r2.accruedInterest.toFixed(2)}`,
      ok
    );
  }

  // G10: Existing Raj account (from localStorage if present) or synthetic Raj template preserves exact numbers & passes shadow check
  {
    let rajLoan: EngineLoanInput | null = null;
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('ucred_interest_loans_v1');
        if (raw) {
          const parsed = JSON.parse(raw) as EngineLoanInput[];
          rajLoan =
            parsed.find((l) => !l.reversedAt && String(l.personName || '').toLowerCase().includes('raj')) ||
            null;
        }
      }
    } catch {
      rajLoan = null;
    }

    if (rajLoan) {
      const today = getLocalTodayIso();
      const prim = calculateLoanWithEngine(rajLoan, today);
      const chk = verifyLoanWithShadowCheck(rajLoan, today, prim);
      pushTest(
        'G10',
        'golden',
        `G10: Stored Raj account (${rajLoan.personName}) shadow check`,
        'Diff <= 0.01',
        `Total=${prim.totalDue.toFixed(2)} (${prim.dayCountMode}), ShadowDiff=${chk.diffRupees.toFixed(2)}`,
        chk.matched,
        chk.diffDetails || undefined
      );
    } else {
      const syntheticRaj = makeLoan({
        id: 'raj_baseline',
        personName: 'Raj',
        principal: 100000,
        ratePct: 2,
        ratePeriod: 'month',
        interestType: 'simple',
        dayCountConvention: 'calendar',
        startDate: '2026-01-01',
      });
      const rRaj = calculateLoanWithEngine(syntheticRaj, '2026-04-15'); // 104 days
      const chk = verifyLoanWithShadowCheck(syntheticRaj, '2026-04-15', rRaj);
      const ok = chk.matched && approxEq(rRaj.accruedInterest, 6933.33) && rRaj.daysElapsed === 104;
      pushTest(
        'G10',
        'golden',
        'G10: Raj rule baseline (no stored Raj; verified template 104d)',
        '6933.33 (104d) & ShadowDiff<=0.01',
        `${rRaj.accruedInterest.toFixed(2)} (${rRaj.daysElapsed}d), Diff=${chk.diffRupees.toFixed(2)}`,
        ok
      );
    }
  }

  // =========================================================================
  // EDGE TESTS (E1 - E10)
  // =========================================================================

  // E1: Payment on start date
  {
    const loan = makeLoan({
      principal: 50000,
      ratePct: 2,
      ratePeriod: 'month',
      dayCountConvention: 'actual_30',
      startDate: '2026-01-01',
      payments: [
        { id: 'pe1', loanId: 'e1', paymentDate: '2026-01-01', amount: 10000, allocation: 'interest-first' },
      ],
    });
    const res = calculateLoanWithEngine(loan, '2026-01-31'); // 30 days on 40,000 = 800
    const chk = verifyLoanWithShadowCheck(loan, '2026-01-31', res);
    const ok = chk.matched && approxEq(res.currentPrincipal, 40000) && approxEq(res.accruedInterest, 800);
    pushTest(
      'E1',
      'edge',
      'E1: Payment on start date (₹50k - ₹10k on day 0)',
      'Principal=40000.00, Int=800.00',
      `Principal=${res.currentPrincipal.toFixed(2)}, Int=${res.accruedInterest.toFixed(2)}`,
      ok
    );
  }

  // E2: Payment bigger than due (overpayment detected cleanly, due clamps to 0)
  {
    const loan = makeLoan({
      principal: 10000,
      ratePct: 2,
      ratePeriod: 'month',
      dayCountConvention: 'actual_30',
      startDate: '2026-01-01',
      payments: [
        { id: 'pe2', loanId: 'e2', paymentDate: '2026-01-31', amount: 15000, allocation: 'interest-first' },
      ],
    });
    const res = calculateLoanWithEngine(loan, '2026-01-31'); // due was 10,200 -> overpay 4,800
    const ok =
      approxEq(res.totalDue, 0) &&
      approxEq(res.totalOverpayment, 4800) &&
      approxEq(res.totalPaid, 10200);
    pushTest(
      'E2',
      'edge',
      'E2: Overpayment (₹15,000 paid against ₹10,200 due)',
      'TotalDue=0.00, Overpay=4800.00',
      `TotalDue=${res.totalDue.toFixed(2)}, Overpay=${res.totalOverpayment.toFixed(2)}`,
      ok
    );
  }

  // E3: Same-day entries (Top-Up + Payment + Waiver on same day deterministic)
  {
    const basePayments = [
      { id: 'p3', loanId: 'e3', paymentDate: '2026-02-01', amount: 6000, allocation: 'interest-first' as const, createdAt: '2026-02-01T10:00:00Z' },
    ];
    const baseAdds = [
      { id: 'a3', loanId: 'e3', date: '2026-02-01', amount: 20000, createdAt: '2026-02-01T09:00:00Z' },
    ];
    const l1 = makeLoan({
      principal: 50000,
      ratePct: 2,
      ratePeriod: 'month',
      dayCountConvention: 'actual_30',
      startDate: '2026-01-01',
      principalAdditions: baseAdds,
      payments: basePayments,
    });
    const r1 = calculateLoanWithEngine(l1, '2026-03-03');
    const chk = verifyLoanWithShadowCheck(l1, '2026-03-03', r1);
    pushTest(
      'E3',
      'edge',
      'E3: Same-day top-up + payment deterministic parity',
      'ShadowDiff <= 0.01',
      `Due=${r1.totalDue.toFixed(2)}, Diff=${chk.diffRupees.toFixed(2)}`,
      chk.matched
    );
  }

  // E4: Backdated entry added after newer payment adjusts interest chronologically
  {
    const payNew = {
      id: 'p_new',
      loanId: 'e4',
      paymentDate: '2026-03-01',
      amount: 10000,
      allocation: 'principal-only' as const,
      createdAt: '2026-03-01T12:00:00Z',
    };
    const payOld = {
      id: 'p_old',
      loanId: 'e4',
      paymentDate: '2026-01-31',
      amount: 50000,
      allocation: 'principal-only' as const,
      createdAt: '2026-04-01T12:00:00Z', // inserted later chronologically!
    };
    const withoutBackdated = calculateLoanWithEngine(
      makeLoan({ principal: 100000, ratePct: 2, dayCountConvention: 'actual_30', startDate: '2026-01-01', payments: [payNew] }),
      '2026-04-01'
    );
    const withBackdatedA = calculateLoanWithEngine(
      makeLoan({ principal: 100000, ratePct: 2, dayCountConvention: 'actual_30', startDate: '2026-01-01', payments: [payNew, payOld] }),
      '2026-04-01'
    );
    const withBackdatedB = calculateLoanWithEngine(
      makeLoan({ principal: 100000, ratePct: 2, dayCountConvention: 'actual_30', startDate: '2026-01-01', payments: [payOld, payNew] }),
      '2026-04-01'
    );
    const ok =
      withBackdatedA.accruedInterest < withoutBackdated.accruedInterest &&
      approxEq(withBackdatedA.totalDue, withBackdatedB.totalDue, 0);
    pushTest(
      'E4',
      'edge',
      'E4: Backdated entry reduces accrued interest regardless of push order',
      'A == B < withoutBackdated',
      `A=${withBackdatedA.totalDue.toFixed(2)}, B=${withBackdatedB.totalDue.toFixed(2)}, NoBack=${withoutBackdated.totalDue.toFixed(2)}`,
      ok
    );
  }

  // E5: Month-end dates (31 Jan -> 28 Feb = 1m 0d Mahajani; 30 Apr -> 31 May = 1m 1d Mahajani / 31d actual)
  {
    const rJan = calculateLoanWithEngine(
      makeLoan({ principal: 100000, ratePct: 2, dayCountConvention: 'mahajani_30', startDate: '2026-01-31' }),
      '2026-02-28'
    );
    const rApr = calculateLoanWithEngine(
      makeLoan({ principal: 100000, ratePct: 2, dayCountConvention: 'mahajani_30', startDate: '2026-04-30' }),
      '2026-05-31'
    );
    const ok =
      rJan.mahajaniMonths === 1 &&
      rJan.mahajaniLeftoverDays === 0 &&
      approxEq(rJan.accruedInterest, 2000.0) &&
      rApr.mahajaniMonths === 1 &&
      rApr.mahajaniLeftoverDays === 1 &&
      approxEq(rApr.accruedInterest, 2066.67);
    pushTest(
      'E5',
      'edge',
      'E5: Month-end clamping (31 Jan→28 Feb & 30 Apr→31 May)',
      'Jan=2000.00 (1m0d) | Apr=2066.67 (1m1d)',
      `Jan=${rJan.accruedInterest.toFixed(2)} (${rJan.mahajaniMonths}m${rJan.mahajaniLeftoverDays}d) | Apr=${rApr.accruedInterest.toFixed(2)} (${rApr.mahajaniMonths}m${rApr.mahajaniLeftoverDays}d)`,
      ok
    );
  }

  // E6: Year boundary (31 Dec 2025 -> 1 Jan 2026)
  {
    const rYr = calculateLoanWithEngine(
      makeLoan({ principal: 300000, ratePct: 1, dayCountConvention: 'actual_30', startDate: '2025-12-31' }),
      '2026-01-01'
    );
    const ok = rYr.daysElapsed === 1 && approxEq(rYr.accruedInterest, 100.0);
    pushTest(
      'E6',
      'edge',
      'E6: Year boundary (31 Dec 2025→1 Jan 2026)',
      '1d, Interest=100.00',
      `${rYr.daysElapsed}d, Interest=${rYr.accruedInterest.toFixed(2)}`,
      ok
    );
  }

  // E7: Very large amount (Rs 5 Cr for 20 years = 240 Mahajani months @ 2%/mo simple)
  {
    // 5,00,00,000 * 2% * 240 = 24,00,00,000.00
    const rBig = calculateLoanWithEngine(
      makeLoan({
        principal: 50000000,
        ratePct: 2,
        ratePeriod: 'month',
        dayCountConvention: 'mahajani_30',
        startDate: '2026-01-01',
      }),
      '2046-01-01'
    );
    const ok = approxEq(rBig.accruedInterest, 240000000.0) && approxEq(rBig.totalDue, 290000000.0);
    pushTest(
      'E7',
      'edge',
      'E7: Large amount ₹5 Cr for 20 years @ 2%/mo (Rule B)',
      'Int=240000000.00, Total=290000000.00',
      `Int=${rBig.accruedInterest.toFixed(2)}, Total=${rBig.totalDue.toFixed(2)}`,
      ok
    );
  }

  // E8: Rs 1 amount
  {
    // Rs 1 @ 2%/mo for 15 days = 1 * 0.02 * 0.5 = Rs 0.01 (1 paisa)
    const rRe1 = calculateLoanWithEngine(
      makeLoan({ principal: 1, ratePct: 2, ratePeriod: 'month', dayCountConvention: 'actual_30', startDate: '2026-01-01' }),
      '2026-01-16'
    );
    const ok = approxEq(rRe1.accruedInterest, 0.01) && approxEq(rRe1.totalDue, 1.01);
    pushTest(
      'E8',
      'edge',
      'E8: ₹1 principal @ 2%/mo for 15 days',
      'Int=0.01, Total=1.01',
      `Int=${rRe1.accruedInterest.toFixed(2)}, Total=${rRe1.totalDue.toFixed(2)}`,
      ok
    );
  }

  // E9: Rate 0
  {
    const rZ = calculateLoanWithEngine(
      makeLoan({ principal: 75000, ratePct: 0, ratePeriod: 'month', dayCountConvention: 'actual_30', startDate: '2026-01-01' }),
      '2026-12-31'
    );
    const ok = rZ.accruedInterest === 0 && rZ.totalDue === 75000;
    pushTest(
      'E9',
      'edge',
      'E9: Rate 0% yields ₹0 interest',
      'Int=0.00, Total=75000.00',
      `Int=${rZ.accruedInterest.toFixed(2)}, Total=${rZ.totalDue.toFixed(2)}`,
      ok
    );
  }

  // E10: Rate 0.01%
  {
    // Rs 1,00,000 @ 0.01%/mo for 30 days = Rs 10.00
    const rMinRate = calculateLoanWithEngine(
      makeLoan({ principal: 100000, ratePct: 0.01, ratePeriod: 'month', dayCountConvention: 'actual_30', startDate: '2026-01-01' }),
      '2026-01-31'
    );
    const ok = approxEq(rMinRate.accruedInterest, 10.0);
    pushTest(
      'E10',
      'edge',
      'E10: Rate 0.01%/mo on ₹1,00,000 for 30 days',
      'Int=10.00',
      `Int=${rMinRate.accruedInterest.toFixed(2)}`,
      ok
    );
  }

  // =========================================================================
  // INVARIANTS (I1 - I7)
  // =========================================================================

  const invSampleLoan = makeLoan({
    id: 'inv_sample',
    principal: 120000,
    ratePct: 2.25,
    ratePeriod: 'month',
    interestType: 'compound',
    compoundFrequency: 'quarterly',
    dayCountConvention: 'actual_30',
    startDate: '2026-01-05',
    principalAdditions: [
      { id: 'ia1', loanId: 'inv_sample', date: '2026-02-14', amount: 30000 },
    ],
    payments: [
      { id: 'ip1', loanId: 'inv_sample', paymentDate: '2026-04-20', amount: 15000, allocation: 'interest-first' },
    ],
  });
  const invRes = calculateLoanWithEngine(invSampleLoan, '2026-09-10');

  // I1: total = sum of entries (accruedInterest === sum of rounded slices)
  {
    const sliceSum = getSliceSumRupees(invRes);
    const ok = approxEq(invRes.accruedInterest, sliceSum, 0);
    pushTest(
      'I1',
      'invariant',
      'I1: Accrued interest equals exact sum of slice lines',
      sliceSum.toFixed(2),
      invRes.accruedInterest.toFixed(2),
      ok
    );
  }

  // I2: balance = principal + interest - payments (+ rounding - waivers)
  {
    const lhs = paiseToNumber(
      toPaiseBig(invRes.totalPrincipalAdded) +
        toPaiseBig(invRes.accruedInterest) -
        toPaiseBig(invRes.totalPaid) -
        toPaiseBig(invRes.totalWaived) +
        toPaiseBig(invRes.roundingAdjustment)
    );
    const ok = approxEq(lhs, invRes.totalDue, 0);
    pushTest(
      'I2',
      'invariant',
      'I2: Balance = Principal + Interest - Payments',
      invRes.totalDue.toFixed(2),
      lhs.toFixed(2),
      ok
    );
  }

  // I3: Delete then re-add an entry = identical result
  {
    const withoutAdd = makeLoan({ ...invSampleLoan, principalAdditions: [] });
    calculateLoanWithEngine(withoutAdd, '2026-09-10');
    const reAdded = makeLoan({
      ...withoutAdd,
      principalAdditions: [...(invSampleLoan.principalAdditions || [])],
    });
    const rRe = calculateLoanWithEngine(reAdded, '2026-09-10');
    const ok = approxEq(rRe.totalDue, invRes.totalDue, 0) && approxEq(rRe.accruedInterest, invRes.accruedInterest, 0);
    pushTest(
      'I3',
      'invariant',
      'I3: Delete then re-add entry yields identical result',
      invRes.totalDue.toFixed(2),
      rRe.totalDue.toFixed(2),
      ok
    );
  }

  // I4: Order of creation/array does not matter, only dates & types
  {
    const multi = makeLoan({
      id: 'inv_order',
      principal: 80000,
      ratePct: 1.5,
      dayCountConvention: 'mahajani_30',
      startDate: '2026-01-01',
      principalAdditions: [
        { id: 'a1', loanId: 'inv_order', date: '2026-02-10', amount: 10000 },
        { id: 'a2', loanId: 'inv_order', date: '2026-04-05', amount: 25000 },
      ],
      payments: [
        { id: 'p1', loanId: 'inv_order', paymentDate: '2026-03-01', amount: 4000, allocation: 'interest-first' },
        { id: 'p2', loanId: 'inv_order', paymentDate: '2026-05-15', amount: 8000, allocation: 'interest-first' },
      ],
    });
    const revMulti = makeLoan({
      ...multi,
      principalAdditions: [...(multi.principalAdditions || [])].reverse(),
      payments: [...(multi.payments || [])].reverse(),
    });
    const rF = calculateLoanWithEngine(multi, '2026-08-01');
    const rR = calculateLoanWithEngine(revMulti, '2026-08-01');
    const ok = approxEq(rF.totalDue, rR.totalDue, 0) && approxEq(rF.accruedInterest, rR.accruedInterest, 0);
    pushTest(
      'I4',
      'invariant',
      'I4: Entry insertion order does not affect balance',
      rF.totalDue.toFixed(2),
      rR.totalDue.toFixed(2),
      ok
    );
  }

  // I5: Moving as-of date forward never reduces interest (no payments)
  {
    const noPay = makeLoan({
      principal: 100000,
      ratePct: 2,
      interestType: 'compound',
      compoundFrequency: 'monthly',
      dayCountConvention: 'actual_30',
      startDate: '2026-01-01',
    });
    let monotonic = true;
    let prevInt = -1;
    for (let d = 0; d <= 180; d += 15) {
      const r = calculateLoanWithEngine(noPay, addDaysIso('2026-01-01', d));
      if (r.accruedInterest < prevInt) monotonic = false;
      prevInt = r.accruedInterest;
    }
    pushTest(
      'I5',
      'invariant',
      'I5: Forward as-of date never reduces accrued interest',
      'Monotonic non-decreasing',
      monotonic ? 'Monotonic OK' : 'Decreased!',
      monotonic
    );
  }

  // I6: Zero rate = zero interest across modes
  {
    const modes: EngineDayCountConvention[] = ['actual_30', 'mahajani_30', 'actual_365'];
    const ints = modes.map((m) =>
      calculateLoanWithEngine(
        makeLoan({ principal: 500000, ratePct: 0, dayCountConvention: m, interestType: 'compound', compoundFrequency: 'monthly', startDate: '2026-01-01' }),
        '2027-01-01'
      ).accruedInterest
    );
    const ok = ints.every((v) => v === 0);
    pushTest(
      'I6',
      'invariant',
      'I6: Zero rate = zero interest across all rules',
      '0, 0, 0',
      ints.join(', '),
      ok
    );
  }

  // I7: Edit amount and restore it = identical result
  {
    const edited = calculateLoanWithEngine(makeLoan({ ...invSampleLoan, principal: 240000 }), '2026-09-10');
    const restored = calculateLoanWithEngine(makeLoan({ ...invSampleLoan, principal: 120000 }), '2026-09-10');
    const ok = edited.totalDue !== restored.totalDue && approxEq(restored.totalDue, invRes.totalDue, 0);
    pushTest(
      'I7',
      'invariant',
      'I7: Edit amount & restore reproduces original total',
      invRes.totalDue.toFixed(2),
      restored.totalDue.toFixed(2),
      ok
    );
  }

  // =========================================================================
  // 1000 RANDOM SCENARIOS VS BRUTE-FORCE SHADOW CHECK
  // =========================================================================

  const RANDOM_COUNT = 1000;
  const rng = makeRng(20261208);
  const randModes: EngineDayCountConvention[] = ['actual_30', 'mahajani_30', 'actual_365'];
  const randPeriods: EngineRatePeriod[] = ['month', 'year'];
  const randFreqs: EngineCompoundFrequency[] = ['monthly', 'quarterly', 'half-yearly', 'yearly'];
  const randAllocs = ['interest-first', 'principal-only', 'interest-only'] as const;

  let randomPassedCount = 0;
  const randomFailureSamples: string[] = [];

  for (let i = 0; i < RANDOM_COUNT; i++) {
    const startOffsetDays = Math.floor(rng() * 1400);
    const spanDays = Math.floor(rng() * 540);
    const startIso = addDaysIso('2024-01-01', startOffsetDays);
    const refIso = addDaysIso(startIso, spanDays);
    const principal = Math.round((500 + rng() * 5000000) * 100) / 100;
    const ratePeriod = randPeriods[Math.floor(rng() * randPeriods.length)];
    const ratePct =
      ratePeriod === 'month'
        ? Math.round(rng() * 500) / 100
        : Math.round(rng() * 3600) / 100;
    const interestType: EngineInterestType = rng() < 0.35 ? 'compound' : 'simple';
    const dayCountConvention = randModes[Math.floor(rng() * randModes.length)];
    const compoundFrequency = randFreqs[Math.floor(rng() * randFreqs.length)];

    const adds = [];
    const addCount = Math.floor(rng() * 3);
    for (let a = 0; a < addCount; a++) {
      const ad = addDaysIso(startIso, Math.floor(rng() * Math.max(1, spanDays)));
      adds.push({
        id: `ra_${i}_${a}`,
        loanId: `rand_${i}`,
        date: ad,
        amount: Math.round((100 + rng() * 100000) * 100) / 100,
      });
    }

    const pays = [];
    const payCount = Math.floor(rng() * 4);
    for (let p = 0; p < payCount; p++) {
      const pd = addDaysIso(startIso, Math.floor(rng() * Math.max(1, spanDays)));
      pays.push({
        id: `rp_${i}_${p}`,
        loanId: `rand_${i}`,
        paymentDate: pd,
        amount: Math.round((100 + rng() * 250000) * 100) / 100,
        allocation: randAllocs[Math.floor(rng() * randAllocs.length)],
      });
    }

    const randLoan = makeLoan({
      id: `rand_${i}`,
      personName: `Rand_${i + 1}`,
      principal,
      ratePct,
      ratePeriod,
      interestType,
      compoundFrequency,
      dayCountConvention,
      includeStartDay: rng() < 0.2,
      includeEndDay: rng() < 0.2,
      roundingMode: rng() < 0.25 ? 'nearest_rupee' : 'exact_paise',
      minimumInterestDays: rng() < 0.15 ? Math.floor(rng() * 45) : 0,
      startDate: startIso,
      principalAdditions: adds,
      payments: pays,
    });

    const primary = calculateLoanWithEngine(randLoan, refIso);
    const chk = verifyLoanWithShadowCheck(randLoan, refIso, primary);
    const sliceSumOk = approxEq(primary.accruedInterest, getSliceSumRupees(primary), 0);
    const equationExpected = paiseToNumber(
      toPaiseBig(primary.totalPrincipalAdded) +
        toPaiseBig(primary.accruedInterest) -
        toPaiseBig(primary.totalPaid) -
        toPaiseBig(primary.totalWaived) +
        toPaiseBig(primary.roundingAdjustment)
    );
    const equationOk = approxEq(primary.totalDue, equationExpected, 0);

    if (chk.matched && sliceSumOk && equationOk) {
      randomPassedCount++;
    } else if (randomFailureSamples.length < 5) {
      randomFailureSamples.push(
        `R${i + 1}: shadow=${chk.matched}(diff=${chk.diffRupees}), sliceSum=${sliceSumOk}, eq=${equationOk}`
      );
    }
  }

  const randomFailedCount = RANDOM_COUNT - randomPassedCount;
  pushTest(
    'R1000',
    'random',
    '1,000 Random Scenarios vs Brute-Force Shadow + Invariants',
    '1000/1000 PASS',
    `${randomPassedCount}/${RANDOM_COUNT} PASS`,
    randomFailedCount === 0,
    randomFailureSamples.length > 0 ? randomFailureSamples.join(' ; ') : undefined
  );

  const passedCount = items.filter((t) => t.passed).length;
  const failedCount = items.length - passedCount;
  const durationMs = Math.max(1, Date.now() - startedMs);
  const ranAt = new Date().toISOString();

  const lines = [
    `Ucred Financial Engine Self-Test Report`,
    `Run At: ${ranAt}`,
    `Summary: ${passedCount}/${items.length} checks passed (${failedCount} failed) | 1000 Random Scenarios: ${randomPassedCount}/1000 passed | ${durationMs}ms`,
    ``,
    ...items.map(
      (it) =>
        `[${it.passed ? 'PASS' : 'FAIL'}] ${it.name} | Expected: ${it.expected} | Actual: ${it.actual}${
          it.details ? ` | ${it.details}` : ''
        }`
    ),
  ];

  return {
    ranAt,
    totalTests: items.length,
    passedCount,
    failedCount,
    durationMs,
    randomScenarioCount: RANDOM_COUNT,
    randomPassedCount,
    randomFailedCount,
    items,
    textReport: lines.join('\n'),
  };
}
