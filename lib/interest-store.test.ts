import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPaymentToLoanObject,
  calculateLoanMetrics,
  computeInterestPortfolioSummary,
  generateInterestWhatsAppText,
  groupLoansByPerson,
  type InterestLoan,
} from './interest-store';

describe('Interest Loan Calculations & Multi-Loan Date-Slice Engine', () => {
  const mockSimpleLoan: InterestLoan = {
    id: 'test-1',
    businessId: 'test-biz',
    personName: 'Rahul Kumar',
    direction: 'given',
    principal: 10000,
    currentPrincipal: 10000,
    ratePct: 2, // 2% per month
    ratePeriod: 'month',
    interestType: 'simple',
    startDate: '2026-01-01',
    isPaused: false,
    payments: [],
    principalAdditions: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  test('calculates 30-day simple monthly interest accurately', () => {
    const metrics = calculateLoanMetrics(mockSimpleLoan, '2026-01-31');
    assert.equal(metrics.daysElapsed, 30);
    assert.equal(metrics.dailyRate, 6.67);
    assert.equal(metrics.accruedInterest, 200);
    assert.equal(metrics.netInterestDue, 200);
    assert.equal(metrics.totalDue, 10200);
  });

  test('calculates 60-day simple monthly interest accurately', () => {
    const metrics = calculateLoanMetrics(mockSimpleLoan, '2026-03-02');
    assert.equal(metrics.daysElapsed, 60);
    assert.equal(metrics.accruedInterest, 400);
    assert.equal(metrics.totalDue, 10400);
  });

  test('date-slice partial payment: ₹1,00,000 Days 1-45 and ₹60,000 Days 46-75', () => {
    // Jan 1 + 45 days = Feb 15; Feb 15 + 30 days = Mar 17
    const loan: InterestLoan = {
      id: 'slice-pay-1',
      businessId: 'test-biz',
      personName: 'Naitik',
      direction: 'given',
      principal: 100000,
      currentPrincipal: 60000,
      ratePct: 3, // 3% per month = 0.1% per day = ₹100/day on 1L, ₹60/day on 60k
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: '2026-01-01',
      isPaused: false,
      payments: [
        {
          id: 'p1',
          loanId: 'slice-pay-1',
          paymentDate: '2026-02-15',
          amount: 40000,
          allocation: 'principal-only',
          interestDeducted: 0,
          principalDeducted: 40000,
          createdAt: '2026-02-15T00:00:00.000Z',
        },
      ],
      principalAdditions: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-02-15T00:00:00.000Z',
    };

    const metrics = calculateLoanMetrics(loan, '2026-03-17');
    assert.equal(metrics.slices.length, 2);
    // Slice 1: 45 days on 1,00,000 @ 3%/mo = 45 * 100 = 4,500
    assert.equal(metrics.slices[0].days, 45);
    assert.equal(metrics.slices[0].principal, 100000);
    assert.equal(metrics.slices[0].interestAccrued, 4500);
    // Slice 2: 30 days on 60,000 @ 3%/mo = 30 * 60 = 1,800
    assert.equal(metrics.slices[1].days, 30);
    assert.equal(metrics.slices[1].principal, 60000);
    assert.equal(metrics.slices[1].interestAccrued, 1800);
    assert.equal(metrics.netInterestDue, 6300);
    assert.equal(metrics.totalDue, 66300);
  });

  test('date-slice mid-term principal top-up recalculates from top-up date only', () => {
    // Jan 1: 10,000 @ 3%/mo (₹10/day). Jan 16 (+15d): +20,000 -> 30,000 (₹30/day) for next 15d
    const loan: InterestLoan = {
      ...mockSimpleLoan,
      id: 'slice-topup',
      ratePct: 3,
      principalAdditions: [
        {
          id: 'add-1',
          loanId: 'slice-topup',
          date: '2026-01-16',
          amount: 20000,
          createdAt: '2026-01-16T00:00:00.000Z',
        },
      ],
    };

    const metrics = calculateLoanMetrics(loan, '2026-01-31');
    assert.equal(metrics.slices.length, 2);
    assert.equal(metrics.slices[0].interestAccrued, 150);
    assert.equal(metrics.slices[1].interestAccrued, 450);
    assert.equal(metrics.currentPrincipal, 30000);
    assert.equal(metrics.netInterestDue, 600);
  });

  test('mid-term rate revision keeps prior interest intact and applies new rate forward', () => {
    // Jan 1 - Jan 31 (30d) on 10,000 @ 5%/mo = 500
    // Jan 31 - Mar 2 (30d) on 10,000 @ 2%/mo = 200
    const loan: InterestLoan = {
      ...mockSimpleLoan,
      id: 'rate-rev',
      ratePct: 5,
      rateRevisions: [
        {
          id: 'rev-1',
          effectiveDate: '2026-01-31',
          ratePct: 2,
          ratePeriod: 'month',
          interestType: 'simple',
          createdAt: '2026-01-31T00:00:00.000Z',
        },
      ],
    };

    const metrics = calculateLoanMetrics(loan, '2026-03-02');
    assert.equal(metrics.slices.length, 2);
    assert.equal(metrics.slices[0].interestAccrued, 500);
    assert.equal(metrics.slices[1].interestAccrued, 200);
    assert.equal(metrics.netInterestDue, 700);
    assert.equal(metrics.activeRatePct, 2);
  });

  test('pause and resume periods freeze daily accrual cleanly without losing prior interest', () => {
    // Jan 1 - Jan 31 (30d active @ 3%/mo on 10,000 = 300)
    // Jan 31 - Feb 15 (15d paused = 0)
    // Feb 15 - Mar 17 (30d active = 300)
    const loan: InterestLoan = {
      ...mockSimpleLoan,
      id: 'pause-resume',
      ratePct: 3,
      pausePeriods: [
        {
          id: 'pp-1',
          pausedFrom: '2026-01-31',
          resumedOn: '2026-02-15',
        },
      ],
    };

    const metrics = calculateLoanMetrics(loan, '2026-03-17');
    assert.equal(metrics.slices.length, 3);
    assert.equal(metrics.slices[0].interestAccrued, 300);
    assert.equal(metrics.slices[1].isPaused, true);
    assert.equal(metrics.slices[1].interestAccrued, 0);
    assert.equal(metrics.slices[2].interestAccrued, 300);
    assert.equal(metrics.netInterestDue, 600);
  });

  test('settle and waive off clears remaining dust balance to Settled (₹0)', () => {
    // 1,00,000 @ 2%/mo for 65 days -> interest = 100000 * (0.02/30) * 65 = 4,333.33 -> Total 1,04,333.33
    const loan: InterestLoan = {
      ...mockSimpleLoan,
      id: 'waive-1',
      principal: 100000,
      currentPrincipal: 100000,
      ratePct: 2,
      startDate: '2026-01-01',
    };
    const payDate = '2026-03-07'; // 65 days
    const settled = applyPaymentToLoanObject(loan, {
      amount: 104000,
      allocation: 'interest-first',
      paymentDate: payDate,
      waiveRemaining: true,
    });

    const metrics = calculateLoanMetrics(settled, '2026-04-01');
    assert.equal(metrics.totalDue, 0);
    assert.equal(metrics.isSettled, true);
    assert.equal(metrics.totalWaived, 333.33);
  });

  test('groups multiple independent loans per person and picks highest interest rate first', () => {
    const loan1: InterestLoan = {
      ...mockSimpleLoan,
      id: 'naitik-1',
      personName: 'Naitik',
      principal: 100000,
      currentPrincipal: 100000,
      ratePct: 5,
      startDate: '2026-01-01',
    };
    const loan2: InterestLoan = {
      ...mockSimpleLoan,
      id: 'naitik-2',
      personName: 'Naitik',
      principal: 500000,
      currentPrincipal: 500000,
      ratePct: 2,
      startDate: '2026-03-15',
    };

    const groups = groupLoansByPerson([loan2, loan1], '2026-03-31');
    assert.equal(groups.length, 1);
    assert.equal(groups[0].loans.length, 2);
    assert.equal(groups[0].totalPrincipal, 600000);
    // Highest rate loan (5%/mo) must be picked first
    assert.equal(groups[0].highestRateLoanId, 'naitik-1');
  });

  test('handles payments with interest-first allocation', () => {
    const loanWithPayment: InterestLoan = {
      ...mockSimpleLoan,
      payments: [
        {
          id: 'pay-1',
          loanId: 'test-1',
          paymentDate: '2026-01-31',
          amount: 200,
          allocation: 'interest-first',
          interestDeducted: 200,
          principalDeducted: 0,
          createdAt: '2026-01-31T00:00:00.000Z',
        },
      ],
    };

    const metrics = calculateLoanMetrics(loanWithPayment, '2026-01-31');
    assert.equal(metrics.totalInterestPaid, 200);
    assert.equal(metrics.netInterestDue, 0);
    assert.equal(metrics.totalDue, 10000);
  });

  test('computes portfolio summary correctly', () => {
    const loans: InterestLoan[] = [
      mockSimpleLoan,
      {
        id: 'test-2',
        businessId: 'test-biz',
        personName: 'Uncle Suresh',
        direction: 'taken',
        principal: 20000,
        currentPrincipal: 20000,
        ratePct: 1,
        ratePeriod: 'month',
        interestType: 'simple',
        startDate: '2026-01-01',
        isPaused: false,
        payments: [],
        principalAdditions: [],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const summary = computeInterestPortfolioSummary(loans, '2026-01-31');
    assert.equal(summary.totalPrincipal, 30000);
    assert.equal(summary.givenPrincipal, 10000);
    assert.equal(summary.takenPrincipal, 20000);
    assert.equal(summary.activeCount, 2);
  });

  test('generates WhatsApp statement containing all key figures in English', () => {
    const text = generateInterestWhatsAppText(mockSimpleLoan, '2026-01-31');
    assert.ok(text.includes('Ucred Interest Statement'));
    assert.ok(text.includes('Rahul Kumar'));
    assert.ok(text.includes('₹10,000'));
    assert.ok(text.includes('2% per month'));
    assert.ok(text.includes('30 days'));
    assert.ok(text.includes('₹10,200'));
  });
});
