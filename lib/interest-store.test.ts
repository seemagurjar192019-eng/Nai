import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCascadingPaymentToLoansList,
  buildPartyPassbookEntries,
  calculateLoanMetrics,
  capitalizeInterestBahiBadli,
  clearInterestLoansForTests,
  computeFilteredInterestHero,
  computeInterestPortfolioSummary,
  computeLiveSecondFractionAccrual,
  computeMahajaniDayEquivalent,
  createInterestLoan,
  filterLoansByFinancialYear,
  formatSaikdaRate,
  groupLoansByPerson,
  loadInterestLoans,
  reviseLoanRate,
  type InterestLoan,
} from './interest-store';

function makeLoan(overrides: Partial<InterestLoan> = {}): InterestLoan {
  return {
    id: 'loan_1',
    businessId: 'biz_1',
    personName: 'Ramesh Patel',
    direction: 'given',
    principal: 10000,
    currentPrincipal: 10000,
    ratePct: 2,
    ratePeriod: 'month',
    interestType: 'simple',
    startDate: '2026-01-01',
    isPaused: false,
    payments: [],
    principalAdditions: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('Byaj Khata Compounding, Saikda & Borrow/Lend Separation', () => {
  it('calculates discrete Half-Yearly (180d palti) compounding accurately with rollover slices', () => {
    const loan = makeLoan({
      startDate: '2026-01-01',
      interestType: 'compound',
      compoundFrequency: 'half-yearly',
    });

    const m = calculateLoanMetrics(loan, '2026-12-27'); // 360 days exact
    assert.equal(m.daysElapsed, 360);
    assert.equal(m.slices.length, 2);
    assert.equal(m.slices[1].isCompoundRollover, true);
    assert.equal(m.slices[1].compoundedBase, 11200);
    assert.equal(m.accruedInterest, 2544);
    assert.equal(m.totalDue, 12544);
  });

  it('calculates Yearly (365d palti) compounding strictly after 1st year', () => {
    const loan = makeLoan({
      principal: 100000,
      currentPrincipal: 100000,
      ratePct: 12,
      ratePeriod: 'year',
      interestType: 'compound',
      compoundFrequency: 'yearly',
      startDate: '2025-01-01',
    });

    const y1 = calculateLoanMetrics(loan, '2026-01-01');
    assert.equal(y1.accruedInterest, 12000);

    const y2 = calculateLoanMetrics(loan, '2027-01-01');
    assert.equal(y2.accruedInterest, 25440);
  });

  it('calculates backdated rateRevisions across simple->compound and compound->simple segments accurately', () => {
    // 100 days simple @ 2%/mo (10000 * 0.02/30 * 100 = 666.67) + 180 days compound @ 3%/mo half-yearly starting on revision date
    const loan = makeLoan({
      principal: 10000,
      currentPrincipal: 10000,
      ratePct: 2,
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: '2026-01-01',
      rateRevisions: [
        {
          id: 'rev_1',
          effectiveDate: '2026-04-11', // 100 days later
          ratePct: 3,
          ratePeriod: 'month',
          interestType: 'compound',
          compoundFrequency: 'half-yearly',
          createdAt: '2026-04-11T00:00:00Z',
        },
      ],
    });

    // Advance 360 days from revision date (2026-04-11 + 360d = 2027-04-06)
    const m = calculateLoanMetrics(loan, '2027-04-06');
    assert.equal(m.activeRatePct, 3);
    assert.equal(m.activeInterestType, 'compound');
    assert.ok(m.slices.some((s) => s.isCompoundRollover && s.fromDate >= '2026-10-08'));
    // Segment 1 simple: 666.67. Segment 2: 180d @ 3%/mo = 1800, rolls to 12466.67, next 180d = 2244 -> total = 666.67 + 1800 + 2244 = 4710.67
    assert.ok(Math.abs(m.accruedInterest - 4710.67) < 0.05);
  });

  it('supports Mahajani 30/360 month day counts, Day-0 includeStartDay, and minimumInterestDays floor', () => {
    const mDays = computeMahajaniDayEquivalent(Date.UTC(2026, 0, 15), Date.UTC(2026, 3, 15));
    assert.equal(mDays, 90);

    const mahajaniLoan = makeLoan({
      startDate: '2026-01-15',
      dayCountConvention: 'mahajani_30',
      ratePct: 2,
      ratePeriod: 'month',
    });
    const mm = calculateLoanMetrics(mahajaniLoan, '2026-04-15');
    assert.equal(mm.daysElapsed, 90);
    assert.equal(mm.accruedInterest, 600);

    const day0Loan = makeLoan({
      startDate: '2026-05-01',
      includeStartDay: true,
      ratePct: 3,
      ratePeriod: 'month',
    });
    const mDay0 = calculateLoanMetrics(day0Loan, '2026-05-01');
    assert.equal(mDay0.activeDays, 1);
    assert.equal(mDay0.accruedInterest, 10);

    const minFloorLoan = makeLoan({
      startDate: '2026-05-01',
      minimumInterestDays: 30,
      ratePct: 2,
      ratePeriod: 'month',
    });
    const mMin = calculateLoanMetrics(minFloorLoan, '2026-05-05'); // only 4 calendar days elapsed
    assert.equal(mMin.activeDays, 30);
    assert.equal(mMin.accruedInterest, 200);
  });

  it('performs Panchayati Bahi Badli (interest capitalization) without inflating totalPaid or totalWaived', () => {
    clearInterestLoansForTests();
    const created = createInterestLoan({
      businessId: 'biz_1',
      personName: 'Hari Singh',
      direction: 'given',
      principal: 10000,
      ratePct: 3,
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: '2026-01-01',
    });
    // Revise effective date check
    reviseLoanRate(created.id, {
      effectiveDate: '2026-01-01',
      ratePct: 3,
      ratePeriod: 'month',
      interestType: 'simple',
    });
    const updated = capitalizeInterestBahiBadli(created.id, '2026-01-31'); // 30 days -> 300 interest
    assert.ok(updated);
    const after = calculateLoanMetrics(updated!, '2026-01-31');
    assert.equal(after.currentPrincipal, 10300);
    assert.equal(after.netInterestDue, 0);
    assert.equal(after.totalPaid, 0);
    assert.equal(after.totalWaived, 0);
    assert.equal(after.totalDue, 10300);
    assert.equal(loadInterestLoans().length, 1);
  });

  it('allocates cascading lump-sum payments across multiple loans highest-rate-first', () => {
    const lowRate = makeLoan({
      id: 'l_low',
      personName: 'Suresh',
      ratePct: 1,
      ratePeriod: 'month',
      principal: 10000,
      currentPrincipal: 10000,
      startDate: '2026-01-01',
    });
    const highRate = makeLoan({
      id: 'l_high',
      personName: 'Suresh',
      ratePct: 3,
      ratePeriod: 'month',
      principal: 10000,
      currentPrincipal: 10000,
      startDate: '2026-01-01',
    });

    const res = applyCascadingPaymentToLoansList([lowRate, highRate], 'Suresh', 'biz_1', {
      amount: 12000,
      paymentDate: '2026-01-31', // highRate due = 10300, lowRate due = 10100
    });
    assert.equal(res.appliedBreakdown.length, 2);
    assert.equal(res.appliedBreakdown[0].loanId, 'l_high');
    assert.equal(res.appliedBreakdown[0].remainingDue, 0);
    assert.equal(res.appliedBreakdown[1].loanId, 'l_low');
    assert.equal(res.appliedBreakdown[1].amountApplied, 1700);
    assert.equal(res.unappliedSurplus, 0);
  });

  it('computes real-time second-fraction accrual linearly across the day', () => {
    const noon = new Date(2026, 4, 10, 12, 0, 0);
    assert.equal(computeLiveSecondFractionAccrual(100, noon), 50);
    assert.equal(computeLiveSecondFractionAccrual(0, noon), 0);
  });

  it('strictly separates Lent (given) vs Borrowed (taken) and sets Borrowed hero tone negative', () => {
    const lent = makeLoan({
      id: 'l_given',
      direction: 'given',
      principal: 50000,
      currentPrincipal: 50000,
      startDate: '2026-11-01',
    });
    const borrowed = makeLoan({
      id: 'l_taken',
      personName: 'Mahajan Ji',
      direction: 'taken',
      principal: 80000,
      currentPrincipal: 80000,
      startDate: '2026-11-01',
    });

    const summary = computeInterestPortfolioSummary([lent, borrowed], '2026-12-01');
    assert.equal(summary.givenPrincipal, 50000);
    assert.equal(summary.takenPrincipal, 80000);
    assert.ok(summary.netDue < 0);

    const takenHero = computeFilteredInterestHero([lent, borrowed], 'taken', false, '2026-12-01');
    assert.equal(takenHero.headlineTone, 'negative');
    assert.equal(takenHero.dailyRateDirection, 'owe');
    assert.equal(takenHero.principalAmount, 80000);

    const givenHero = computeFilteredInterestHero([lent, borrowed], 'given', false, '2026-12-01');
    assert.equal(givenHero.headlineTone, 'positive');
    assert.equal(givenHero.dailyRateDirection, 'earn');
    assert.equal(givenHero.principalAmount, 50000);
  });

  it('formats Indian Saikda rate cleanly in English & Hindi', () => {
    assert.equal(formatSaikdaRate(2, 'month', false), '2%/mo · ₹2 saikda');
    assert.equal(formatSaikdaRate(2, 'month', true), '2%/माह · ₹2 सैकड़ा');
    assert.equal(formatSaikdaRate(24, 'year', false), '24%/yr · ₹2/100 mo');
  });

  it('filters loans by FY non-destructively while keeping open prior-year loans carried forward', () => {
    const oldOpen = makeLoan({ id: 'old_open', startDate: '2025-06-01' });
    const oldSettled = makeLoan({ id: 'old_closed', startDate: '2025-06-01', settledAt: '2025-11-15' });
    const currFy = makeLoan({ id: 'curr_fy', startDate: '2026-06-01' });

    const fy26 = filterLoansByFinancialYear([oldOpen, oldSettled, currFy], '2026-04-01', '2027-03-31');
    assert.deepEqual(
      fy26.map((l) => l.id),
      ['old_open', 'curr_fy']
    );

    const fy25 = filterLoansByFinancialYear([oldOpen, oldSettled, currFy], '2025-04-01', '2026-03-31');
    assert.deepEqual(
      fy25.map((l) => l.id),
      ['old_open', 'old_closed']
    );
  });

  it('keeps Lent vs Borrowed daily interest rates strictly separated in All hero and person groups', () => {
    const lent = makeLoan({
      id: 'l_g',
      personName: 'Ramesh',
      direction: 'given',
      principal: 30000,
      currentPrincipal: 30000,
      ratePct: 3, // 30/day
      ratePeriod: 'month',
      startDate: '2026-05-01',
    });
    const borrowed = makeLoan({
      id: 'l_t',
      personName: 'Ramesh',
      direction: 'taken',
      principal: 15000,
      currentPrincipal: 15000,
      ratePct: 2, // 10/day
      ratePeriod: 'month',
      startDate: '2026-05-01',
    });

    const allHero = computeFilteredInterestHero([lent, borrowed], 'all', false, '2026-05-10');
    assert.equal(allHero.givenDailyRate, 30);
    assert.equal(allHero.takenDailyRate, 10);

    const groups = groupLoansByPerson([lent, borrowed], '2026-05-10');
    assert.equal(groups.length, 1);
    assert.equal(groups[0].givenDailyRate, 30);
    assert.equal(groups[0].takenDailyRate, 10);
    assert.equal(groups[0].givenPrincipal, 30000);
    assert.equal(groups[0].takenPrincipal, 15000);
  });

  it('builds chronological party passbook entries with accurate running balance and As-Of date filtering', () => {
    const loan = makeLoan({
      id: 'l_pb',
      direction: 'given',
      principal: 10000,
      currentPrincipal: 15000,
      startDate: '2026-01-01',
      principalAdditions: [
        {
          id: 'add_1',
          loanId: 'l_pb',
          date: '2026-02-01',
          amount: 5000,
          createdAt: '2026-02-01T00:00:00Z',
        },
      ],
      payments: [
        {
          id: 'pay_1',
          loanId: 'l_pb',
          paymentDate: '2026-03-01',
          amount: 4000,
          allocation: 'principal-only',
          interestDeducted: 0,
          principalDeducted: 4000,
          createdAt: '2026-03-01T00:00:00Z',
        },
      ],
    });

    const asOfFeb = buildPartyPassbookEntries([loan], '2026-02-15');
    assert.equal(asOfFeb.length, 2);
    assert.equal(asOfFeb[0].type, 'topup'); // newest first
    assert.equal(asOfFeb[0].runningNetPrincipal, 15000);
    assert.equal(asOfFeb[1].type, 'loan_start');
    assert.equal(asOfFeb[1].runningNetPrincipal, 10000);

    const asOfMar = buildPartyPassbookEntries([loan], '2026-03-10');
    assert.equal(asOfMar.length, 3);
    assert.equal(asOfMar[0].type, 'payment');
    assert.equal(asOfMar[0].runningNetPrincipal, 11000);
  });
});
