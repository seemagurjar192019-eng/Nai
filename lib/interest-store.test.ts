import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCascadingPaymentToLoansList,
  applyPartyGaveOrGotToLoansList,
  applyPaymentToLoanObject,
  buildPartyCalculationBreakdown,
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
  formatHumanDuration,
  formatSaikdaRate,
  generateInterestWhatsAppText,
  generateNoDuesCertificateText,
  getPortfolioDueReminders,
  groupLoansByPerson,
  loadInterestLoans,
  modifyPartyPassbookEntry,
  previewModifyPartyPassbookEntry,
  reconcileLoanTimeline,
  recordLoanPayment,
  recordPartyGaveOrGotEntry,
  reopenSettledLoan,
  reverseLoanEvent,
  reversePartyPassbookEntry,
  reviseLoanRate,
  settleLoanWithWaiver,
  updateInterestLoanDetails,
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

  it('supports Mahajani 30/360 month day counts, Day-0 includeStartDay, includeEndDay, and minimumInterestDays floor', () => {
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

    const endDayLoan = makeLoan({
      startDate: '2026-05-01',
      includeEndDay: true,
      ratePct: 3,
      ratePeriod: 'month',
    });
    const mEndDay = calculateLoanMetrics(endDayLoan, '2026-05-11'); // 10 + 1 = 11 days
    assert.equal(mEndDay.activeDays, 11);
    assert.equal(mEndDay.accruedInterest, 110);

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

  it('formats Indian Saikda rate and human-readable duration cleanly in English & Hindi', () => {
    assert.equal(formatSaikdaRate(2, 'month', false), '2%/mo · ₹2 saikda');
    assert.equal(formatSaikdaRate(2, 'month', true), '2%/माह · ₹2 सैकड़ा');
    assert.equal(formatSaikdaRate(24, 'year', false), '24%/yr · ₹2/100 mo');

    const calDurEn = formatHumanDuration('2026-01-15', '2026-04-29', 'calendar', false);
    assert.equal(calDurEn.months, 3);
    assert.equal(calDurEn.days, 14);
    assert.equal(calDurEn.label, '3 months 14 days');
    assert.equal(calDurEn.shortLabel, '3m 14d');

    const mahHi = formatHumanDuration('2026-01-15', '2026-04-29', 'mahajani_30', true);
    assert.equal(mahHi.months, 3);
    assert.equal(mahHi.days, 14);
    assert.equal(mahHi.label, '3 महीने 14 दिन');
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

  it('enforces zero interest on No-Interest (Saada Khata) accounts regardless of duration', () => {
    const saada = makeLoan({
      khataType: 'no_interest',
      principal: 25000,
      currentPrincipal: 25000,
      ratePct: 0,
      startDate: '2025-01-01',
    });
    const m = calculateLoanMetrics(saada, '2026-12-01');
    assert.equal(m.khataType, 'no_interest');
    assert.equal(m.accruedInterest, 0);
    assert.equal(m.netInterestDue, 0);
    assert.equal(m.dailyRate, 0);
    assert.equal(m.totalDue, 25000);
  });

  it('evaluates Installment (EMI) schedules for paid, partial, overdue, and upcoming installments', () => {
    const emiLoan = makeLoan({
      khataType: 'installment',
      principal: 10000,
      currentPrincipal: 10000,
      ratePct: 0,
      startDate: '2026-01-01',
      installmentConfig: {
        frequency: 'monthly',
        count: 4,
        installmentAmount: 2500,
        startDate: '2026-02-01', // 02-01, 03-01, 04-01, 05-01
      },
      payments: [
        {
          id: 'p1',
          loanId: 'loan_1',
          paymentDate: '2026-02-05',
          amount: 3500, // pays #1 (2500) + #2 partial (1000)
          allocation: 'principal-only',
          interestDeducted: 0,
          principalDeducted: 3500,
          createdAt: '2026-02-05T00:00:00Z',
        },
      ],
    });

    const m = calculateLoanMetrics(emiLoan, '2026-03-15');
    assert.equal(m.khataType, 'installment');
    assert.ok(m.installmentSummary);
    assert.equal(m.installmentSummary!.paidCount, 1);
    assert.equal(m.installmentSummary!.overdueCount, 1); // #2 due 2026-03-01 only partially paid
    assert.equal(m.installmentSummary!.items[0].status, 'paid');
    assert.equal(m.installmentSummary!.items[1].status, 'overdue');
    assert.equal(m.installmentSummary!.items[1].remainingAmount, 1500);
    assert.equal(m.installmentSummary!.items[2].status, 'upcoming');
    assert.equal(m.isOverdue, true);

    const reminders = getPortfolioDueReminders([emiLoan], '2026-03-15');
    assert.equal(reminders.length, 1);
    assert.equal(reminders[0].reasonType, 'installment_overdue');
    assert.equal(reminders[0].dueAmount, 1500);

    const emiHero = computeFilteredInterestHero([emiLoan], 'installment', false, '2026-03-15');
    assert.equal(emiHero.count, 1);
    assert.equal(emiHero.principalAmount, 6500);
    assert.equal(emiHero.headlineTone, 'positive');
  });

  it('reverses posted transactions audit-safely, replays balances, and reopens settled loans cleanly', () => {
    clearInterestLoansForTests();
    const loan = createInterestLoan({
      businessId: 'biz_1',
      personName: 'Mohan Verma',
      direction: 'given',
      khataType: 'simple',
      principal: 10000,
      ratePct: 3,
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: '2026-01-01',
    });

    const paid = recordLoanPayment(loan.id, {
      amount: 3000,
      allocation: 'principal-only',
      paymentDate: '2026-01-31', // 300 interest accrued, principal becomes 7000
    });
    assert.ok(paid);
    const payId = paid!.payments[0].id;
    assert.equal(calculateLoanMetrics(paid!, '2026-01-31').currentPrincipal, 7000);

    // Reverse payment -> principal replays back to 10000 while keeping audit trail
    const reversed = reverseLoanEvent(loan.id, 'payment', payId, 'Wrong entry');
    assert.ok(reversed);
    assert.equal(calculateLoanMetrics(reversed!, '2026-01-31').currentPrincipal, 10000);
    assert.equal(reversed!.reversedEvents?.length, 1);
    assert.equal(buildPartyPassbookEntries([reversed!], '2026-01-31').length, 1); // hidden by default
    assert.equal(buildPartyPassbookEntries([reversed!], '2026-01-31', { includeReversed: true }).length, 2);

    // Settle and verify No-Dues receipt + clean Reopen
    const settled = settleLoanWithWaiver(loan.id, {
      paidAmount: 9500,
      allocation: 'interest-first',
      paymentDate: '2026-01-31',
      waiverCategory: 'discount',
    });
    assert.ok(settled);
    assert.equal(calculateLoanMetrics(settled!, '2026-01-31').isSettled, true);

    const noDuesEn = generateNoDuesCertificateText(settled!, 'Patel Traders', false);
    assert.ok(noDuesEn.includes('NO-DUES'));
    assert.ok(noDuesEn.includes('Remaining Balance: ₹0'));

    const reopened = reopenSettledLoan(loan.id, 'Adjustment needed');
    assert.ok(reopened);
    const remAfterReopen = calculateLoanMetrics(reopened!, '2026-01-31');
    assert.equal(remAfterReopen.isSettled, false);
    assert.equal(remAfterReopen.totalDue, 800); // 10300 - 9500 = 800 principal/interest remaining
  });

  it('includes UPI link and human duration in WhatsApp Taqaza messages', () => {
    const loan = makeLoan({
      startDate: '2026-01-01',
      ratePct: 2,
      ratePeriod: 'month',
      direction: 'given',
    });
    const msg = generateInterestWhatsAppText(loan, '2026-04-15', false, {
      upiId: 'merchant@upi',
      businessName: 'Ucred Store',
      tone: 'polite',
    });
    assert.ok(msg.includes('3 months 14 days'));
    assert.ok(msg.includes('upi://pay?pa=merchant%40upi'));
  });

  it('reproduces ByajKhata 6-entry flip & conservation law with Passbook merge and Proofsheet parity', () => {
    const biz = 'biz_byaj_exact';
    const refDate = '2026-12-07';

    // Run under 'interest-first' allocation (and verify totalDue & conservation under 'principal-only' too)
    for (const allocation of ['interest-first', 'principal-only'] as const) {
      let loans: InterestLoan[] = [];

      // 1. 12 Aug 2026: You Gave ₹656 @ 2%/month, Mahajani 30-day
      const r1 = applyPartyGaveOrGotToLoansList(loans, {
        businessId: biz,
        personName: 'Test Party',
        entrySide: 'gave',
        amount: 656,
        date: '2026-08-12',
        ratePct: 2,
        ratePeriod: 'month',
        dayCountConvention: 'mahajani_30',
        allocation,
      });
      loans = r1.nextLoans;
      assert.equal(loans.length, 1);

      // 2. 25 Nov 2026: You Got ₹33,556 (clears ₹656 + accrued ₹45.05 interest = ₹701.05, flips ₹32,854.95 to Taken!)
      const r2 = applyPartyGaveOrGotToLoansList(loans, {
        businessId: biz,
        personName: 'Test Party',
        entrySide: 'got',
        amount: 33556,
        date: '2026-11-25',
        ratePct: 2,
        ratePeriod: 'month',
        dayCountConvention: 'mahajani_30',
        allocation,
      });
      loans = r2.nextLoans;
      if (allocation === 'interest-first') {
        assert.equal(r2.settledAmount, 701.05);
        assert.equal(r2.surplusFlippedAmount, 32854.95);
      } else {
        // Principal-only settles ₹656 principal, leaving ₹32,900 flipped as taken principal while ₹45.05 interest remains on loan 1
        assert.equal(r2.settledAmount, 656);
        assert.equal(r2.surplusFlippedAmount, 32900);
      }

      // 3..6 on 7 Dec 2026: +5000 (Gave), -6666 (Got), +969 (Gave), -6666 (Got)
      loans = applyPartyGaveOrGotToLoansList(loans, {
        businessId: biz,
        personName: 'Test Party',
        entrySide: 'gave',
        amount: 5000,
        date: refDate,
        allocation,
      }).nextLoans;
      loans = applyPartyGaveOrGotToLoansList(loans, {
        businessId: biz,
        personName: 'Test Party',
        entrySide: 'got',
        amount: 6666,
        date: refDate,
        allocation,
      }).nextLoans;
      loans = applyPartyGaveOrGotToLoansList(loans, {
        businessId: biz,
        personName: 'Test Party',
        entrySide: 'gave',
        amount: 969,
        date: refDate,
        allocation,
      }).nextLoans;
      loans = applyPartyGaveOrGotToLoansList(loans, {
        businessId: biz,
        personName: 'Test Party',
        entrySide: 'got',
        amount: 6666,
        date: refDate,
        allocation,
      }).nextLoans;

      // Passbook must collapse multi-leg entry 2 into a single row -> total 6 clean rows
      const passbook = buildPartyPassbookEntries(loans, refDate);
      assert.equal(passbook.length, 6);
      const novEntry = passbook.find((e) => e.date === '2026-11-25')!;
      assert.equal(novEntry.entrySide, 'got');
      assert.equal(novEntry.amount, 33556);

      // Portfolio group vs Proofsheet must agree strictly to ₹0.01
      const group = groupLoansByPerson(loans, refDate)[0];
      const proof = buildPartyCalculationBreakdown(loans, refDate, false);

      assert.equal(proof.steps.length, 6);
      assert.equal(proof.totalYouGave, 6625);
      assert.equal(proof.totalYouGot, 46888);
      assert.equal(proof.netTotalPending, round2Test(group.givenDue - group.takenDue));

      // Net Total Pending: interest-first settles ₹45.05 on loan 1 -> -40,480.79; principal-only carries ₹45.05 more taken principal -> -40,481.15
      const expectedNet = allocation === 'interest-first' ? -40480.79 : -40481.15;
      const expectedInt = allocation === 'interest-first' ? 217.79 : 218.15;
      assert.ok(Math.abs(proof.netTotalPending - expectedNet) <= 0.05, `Expected ${expectedNet}, got ${proof.netTotalPending}`);
      assert.ok(Math.abs(proof.netInterestCostOrEarned - expectedInt) <= 0.05, `Expected ${expectedInt} interest, got ${proof.netInterestCostOrEarned}`);

      // Conservation of step terms: sum(principalTerms) === netPrincipalPending, sum(interestTerms) === netInterestPending
      const sumPrinTerms = round2Test(proof.principalTerms.reduce((s, v) => s + v, 0));
      const sumIntTerms = round2Test(proof.interestTerms.reduce((s, v) => s + v, 0));
      assert.equal(sumPrinTerms, proof.netPrincipalPending);
      assert.equal(sumIntTerms, proof.netInterestPending);
      assert.equal(round2Test(proof.netPrincipalPending + proof.netInterestPending), proof.netTotalPending);
    }
  });

  it('reconciles backdated top-ups, rule switches, and reversals chronologically', () => {
    const baseLoan = makeLoan({
      id: 'loan_recon',
      principal: 10000,
      currentPrincipal: 10000,
      startDate: '2026-01-01',
      ratePct: 2,
      ratePeriod: 'month',
      dayCountConvention: 'mahajani_30',
    });

    // Payment on Jan 31 (30 days interest = ₹200, ₹1000 total -> ₹200 Int + ₹800 Prin)
    const afterPay = applyPaymentToLoanObject(baseLoan, {
      amount: 1000,
      allocation: 'interest-first',
      paymentDate: '2026-01-31',
    });
    assert.equal(afterPay.payments[0].interestDeducted, 200);
    assert.equal(afterPay.payments[0].principalDeducted, 800);

    // Now add a backdated top-up of ₹5,000 on Jan 16 (15 days before Jan 31 -> extra ₹50 interest)
    const backdatedLoan = reconcileLoanTimeline({
      ...afterPay,
      principalAdditions: [
        {
          id: 'add_backdated',
          loanId: baseLoan.id,
          date: '2026-01-16',
          amount: 5000,
          createdAt: '2026-02-01T00:00:00Z',
        },
      ],
    });
    assert.equal(backdatedLoan.payments[0].interestDeducted, 250);
    assert.equal(backdatedLoan.payments[0].principalDeducted, 750);
    assert.equal(calculateLoanMetrics(backdatedLoan, '2026-01-31').currentPrincipal, 14250);
  });

  it('atomically reverses multi-leg surplus flips and supports same-day 0d & compound+pause proof parity', () => {
    // 1. Atomic multi-leg reversal via reversePartyPassbookEntry using cleared store
    clearInterestLoansForTests();
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    (globalThis as unknown as { window?: { localStorage: unknown; dispatchEvent: () => void }; CustomEvent?: unknown }).window = {
      localStorage: mockStorage,
      dispatchEvent: () => {},
    };
    (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent = class {
      constructor(public type: string) {}
    };

    try {
      clearInterestLoansForTests();
      const biz = 'biz_atomic_test';
      recordPartyGaveOrGotEntry({
        businessId: biz,
        personName: 'Atomic Party',
        entrySide: 'gave',
        amount: 1000,
        date: '2026-01-01',
        ratePct: 2,
        ratePeriod: 'month',
        dayCountConvention: 'mahajani_30',
      });
      // Flip: Receive ₹3,000 after 30 days (₹1020 clears lent loan + ₹1980 flips to borrowed)
      const flipRes = recordPartyGaveOrGotEntry({
        businessId: biz,
        personName: 'Atomic Party',
        entrySide: 'got',
        amount: 3000,
        date: '2026-01-31',
      });
      assert.equal(flipRes.settledAmount, 1020);
      assert.equal(flipRes.surplusFlippedAmount, 1980);

      const midEntries = buildPartyPassbookEntries(loadInterestLoans(), '2026-01-31');
      assert.equal(midEntries.length, 2);
      const flipEntry = midEntries.find((e) => e.date === '2026-01-31')!;
      assert.ok(flipEntry.entryGroupId);

      // Undo the single Passbook row -> must reopen original ₹1,000 lent loan AND reverse ₹1,980 borrowed loan
      const reversedOk = reversePartyPassbookEntry(flipEntry, 'Posted by mistake');
      assert.equal(reversedOk, true);
      const postLoans = loadInterestLoans();
      const postGroup = groupLoansByPerson(postLoans, '2026-01-31')[0];
      assert.equal(postGroup.netDirection, 'given');
      assert.equal(postGroup.givenPrincipal, 1000);
      assert.equal(postGroup.givenInterest, 20);
      assert.equal(postGroup.takenDue, 0);
    } finally {
      clearInterestLoansForTests();
      delete (globalThis as unknown as { window?: unknown }).window;
      delete (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent;
    }

    // 2. Same-day 0d vs includeStartDay 1d
    const sameDay0 = makeLoan({ startDate: '2026-12-07', ratePct: 3, ratePeriod: 'month', includeStartDay: false });
    const sameDay1 = makeLoan({ startDate: '2026-12-07', ratePct: 3, ratePeriod: 'month', includeStartDay: true });
    assert.equal(calculateLoanMetrics(sameDay0, '2026-12-07').accruedInterest, 0);
    assert.ok(calculateLoanMetrics(sameDay1, '2026-12-07').accruedInterest > 0);

    // 3. Compound rollover + pause period proofsheet reconciliation
    const compPaused = makeLoan({
      principal: 50000,
      currentPrincipal: 50000,
      startDate: '2026-01-01',
      ratePct: 2,
      ratePeriod: 'month',
      interestType: 'compound',
      compoundFrequency: 'monthly',
      dayCountConvention: 'mahajani_30',
      pausePeriods: [{ id: 'p1', pausedFrom: '2026-03-01', resumedOn: '2026-04-01' }],
    });
    const compMetrics = calculateLoanMetrics(compPaused, '2026-06-01');
    const compProof = buildPartyCalculationBreakdown([compPaused], '2026-06-01', false);
    assert.equal(compProof.netInterestPending, compMetrics.netInterestDue);
    assert.equal(round2Test(compProof.interestTerms.reduce((s, v) => s + v, 0)), compProof.netInterestPending);
  });

  it('executes Interest Deduction Waterfall on partial payment, edit of earlier entry, and backdated entry replay', () => {
    clearInterestLoansForTests();
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    (globalThis as unknown as { window?: { localStorage: unknown; dispatchEvent: () => void }; CustomEvent?: unknown }).window = {
      localStorage: mockStorage,
      dispatchEvent: () => {},
    };
    (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent = class {
      constructor(public type: string) {}
    };

    try {
      clearInterestLoansForTests();
      const biz = 'biz_waterfall';

      // 1. Jan 1: You Gave ₹10,000 @ 2%/mo Mahajani 30-day
      recordPartyGaveOrGotEntry({
        businessId: biz,
        personName: 'Waterfall Party',
        entrySide: 'gave',
        amount: 10000,
        date: '2026-01-01',
        ratePct: 2,
        ratePeriod: 'month',
        dayCountConvention: 'mahajani_30',
      });

      // 2. Feb 1 (1 Mahajani month = ₹200 interest): Partial You Got ₹150 (< accrued ₹200)
      // Must deduct ₹150 from Interest, ₹0 from Principal -> Principal stays ₹10,000, ₹50 interest remains
      const paySmall = recordPartyGaveOrGotEntry({
        businessId: biz,
        personName: 'Waterfall Party',
        entrySide: 'got',
        amount: 150,
        date: '2026-02-01',
      });
      assert.equal(paySmall.accruedInterestAtDate, 200);
      assert.equal(paySmall.totalInterestDeducted, 150);
      assert.equal(paySmall.totalPrincipalDeducted, 0);

      // By Mar 1 (1 more month on ₹10,000 = +₹200): unpaid interest is ₹50 + ₹200 = ₹250, principal still ₹10,000
      let groupMar = groupLoansByPerson(loadInterestLoans(), '2026-03-01')[0];
      assert.equal(groupMar.givenPrincipal, 10000);
      assert.equal(groupMar.givenInterest, 250);

      // 3. Mar 1: You Got ₹1,250 -> Waterfall deducts ₹250 Interest first, then ₹1,000 Principal -> ₹9,000 left!
      const payMar = recordPartyGaveOrGotEntry({
        businessId: biz,
        personName: 'Waterfall Party',
        entrySide: 'got',
        amount: 1250,
        date: '2026-03-01',
      });
      assert.equal(payMar.totalInterestDeducted, 250);
      assert.equal(payMar.totalPrincipalDeducted, 1000);

      groupMar = groupLoansByPerson(loadInterestLoans(), '2026-03-01')[0];
      assert.equal(groupMar.givenPrincipal, 9000);
      assert.equal(groupMar.givenInterest, 0);

      // 4. Modify the FIRST entry (Jan 1 You Gave ₹10,000 -> ₹1,000)!
      // Replay must recalculate:
      // - Jan 1: ₹1,000 lent @ 2%/mo
      // - Feb 1: ₹20 interest accrued. Got ₹150 -> deducts ₹20 Int + ₹130 Prin -> ₹870 principal left!
      // - Mar 1: 1 month on ₹870 = ₹17.40 interest accrued. Total due = ₹887.40.
      //   Got ₹1,250 -> settles ₹887.40 (₹17.40 Int + ₹870 Prin) and FLIPS ₹362.60 to Taken (You'll Give)!
      const entriesBeforeEdit = buildPartyPassbookEntries(loadInterestLoans(), '2026-03-01');
      const janEntry = entriesBeforeEdit.find((e) => e.date === '2026-01-01')!;
      assert.ok(janEntry);

      const editPreview = previewModifyPartyPassbookEntry(loadInterestLoans(), janEntry, {
        amount: 1000,
        date: '2026-01-01',
        ratePct: 2,
        ratePeriod: 'month',
        dayCountConvention: 'mahajani_30',
      });
      assert.equal(editPreview.success, true);

      const editCommit = modifyPartyPassbookEntry(janEntry, {
        amount: 1000,
        date: '2026-01-01',
        ratePct: 2,
        ratePeriod: 'month',
        dayCountConvention: 'mahajani_30',
      });
      assert.equal(editCommit.success, true);

      const groupAfterEdit = groupLoansByPerson(loadInterestLoans(), '2026-03-01')[0];
      assert.equal(groupAfterEdit.netDirection, 'taken');
      assert.equal(groupAfterEdit.takenPrincipal, 362.6);
      assert.equal(groupAfterEdit.givenDue, 0);

      // 5. Modify Mar 1 entry back to ₹500 -> should flip back to Given (You'll Get):
      // On Mar 1 before ₹500: ₹870 principal + ₹17.40 interest = ₹887.40 due.
      // Got ₹500 -> ₹17.40 Int + ₹482.60 Prin -> ₹387.40 Given left!
      const marEntry = buildPartyPassbookEntries(loadInterestLoans(), '2026-03-01').find(
        (e) => e.date === '2026-03-01'
      )!;
      const marEdit = modifyPartyPassbookEntry(marEntry, {
        amount: 500,
        date: '2026-03-01',
      });
      assert.equal(marEdit.success, true);
      assert.equal(marEdit.totalInterestDeducted, 17.4);
      assert.equal(marEdit.totalPrincipalDeducted, 482.6);

      const groupAfterMarEdit = groupLoansByPerson(loadInterestLoans(), '2026-03-01')[0];
      assert.equal(groupAfterMarEdit.netDirection, 'given');
      assert.equal(groupAfterMarEdit.givenPrincipal, 387.4);
      assert.equal(groupAfterMarEdit.takenDue, 0);

      // 6. Insert a backdated You Got ₹200 on Jan 16 (before Feb 1 & Mar 1!)
      // Replay:
      // - Jan 1 -> Jan 16 (15d on ₹1,000 = ₹10 int): Got ₹200 -> ₹10 Int + ₹190 Prin -> ₹810 left!
      // - Jan 16 -> Feb 1 (15d on ₹810 = ₹8.10 int): Got ₹150 -> ₹8.10 Int + ₹141.90 Prin -> ₹668.10 left!
      // - Feb 1 -> Mar 1 (30d on ₹668.10 = ₹13.36 int): Got ₹500 -> ₹13.36 Int + ₹486.64 Prin -> ₹181.46 left!
      const backdated = recordPartyGaveOrGotEntry({
        businessId: biz,
        personName: 'Waterfall Party',
        entrySide: 'got',
        amount: 200,
        date: '2026-01-16',
      });
      assert.equal(backdated.totalInterestDeducted, 10);
      assert.equal(backdated.totalPrincipalDeducted, 190);

      const groupAfterBackdate = groupLoansByPerson(loadInterestLoans(), '2026-03-01')[0];
      const proofAfterBackdate = buildPartyCalculationBreakdown(loadInterestLoans(), '2026-03-01', false);
      assert.equal(groupAfterBackdate.netDirection, 'given');
      assert.ok(Math.abs(groupAfterBackdate.givenPrincipal - 181.46) <= 0.02);
      assert.equal(proofAfterBackdate.netTotalPending, round2Test(groupAfterBackdate.givenDue - groupAfterBackdate.takenDue));
    } finally {
      clearInterestLoansForTests();
      delete (globalThis as unknown as { window?: unknown }).window;
      delete (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent;
    }
  });
});

function round2Test(n: number): number {
  return Math.round(n * 100) / 100;
}


