import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFilterAdaptiveLedgerHero,
  computeUnifiedAppPulse,
  formatFinancialYearLabel,
  getFinancialYearId,
  getFinancialYearRange,
  listAvailableFinancialYears,
  projectAccountsForFinancialYear,
} from './fy-session';
import type { LedgerAccount, LedgerTransaction } from './types';

function makeAccount(id: string, name: string, balance: number, createdAt = '2025-05-01'): LedgerAccount {
  return {
    id,
    ownerId: 'owner_1',
    businessId: 'biz_1',
    kind: 'customer',
    name,
    phone: '',
    balance,
    dueDate: '',
    creditLimit: 0,
    lastActivityAt: createdAt,
    lastNote: '',
    createdAt,
  };
}

function makeTx(
  id: string,
  accountId: string,
  direction: 'given' | 'received',
  amount: number,
  billDate: string
): LedgerTransaction {
  return {
    id,
    ownerId: 'owner_1',
    accountId,
    businessId: 'biz_1',
    direction,
    amount,
    note: '',
    billDate,
    voiceRaw: '',
    billImage: '',
    createdAt: `${billDate}T10:00:00Z`,
  };
}

describe('Financial Year Engine (Zero Data Deletion)', () => {
  it('computes accurate Indian Financial Year IDs across Apr-Mar boundary', () => {
    assert.equal(getFinancialYearId('2026-04-01'), 'FY2026-27');
    assert.equal(getFinancialYearId('2026-12-05'), 'FY2026-27');
    assert.equal(getFinancialYearId('2027-03-31'), 'FY2026-27');
    assert.equal(getFinancialYearId('2026-03-31'), 'FY2025-26');
    assert.equal(getFinancialYearId('2025-04-01'), 'FY2025-26');
    const range = getFinancialYearRange('FY2026-27');
    assert.deepEqual(range, {
      fyId: 'FY2026-27',
      startYear: 2026,
      startIso: '2026-04-01',
      endIso: '2027-03-31',
    });
    assert.equal(formatFinancialYearLabel('FY2026-27', false, 'FY2026-27'), 'FY 2026–27 · Current');
  });

  it('carries prior year closing balance as Opening B/F without deleting old records', () => {
    const accounts: LedgerAccount[] = [
      makeAccount('a1', 'Ramesh', 1200, '2025-06-10'), // 1500 in FY25-26, -300 received in FY26-27 = 1200
      makeAccount('a2', 'Suresh', -500, '2025-07-10'), // -500 only in FY25-26
      makeAccount('a3', 'Mahesh', 800, '2026-05-01'), // only in FY26-27
    ];
    const txs: LedgerTransaction[] = [
      makeTx('t1', 'a1', 'given', 1500, '2025-06-10'),
      makeTx('t2', 'a1', 'received', 300, '2026-06-05'),
      makeTx('t3', 'a2', 'received', 500, '2025-07-10'),
      makeTx('t4', 'a3', 'given', 800, '2026-05-01'),
    ];

    const fy26 = projectAccountsForFinancialYear(accounts, txs, 'FY2026-27');
    assert.equal(fy26.openingBalanceByAccountId['a1'], 1500);
    assert.equal(fy26.inPeriodNetByAccountId['a1'], -300);
    assert.equal(fy26.accounts.find((a) => a.id === 'a1')?.balance, 1200);
    assert.equal(fy26.openingBalanceByAccountId['a2'], -500);
    assert.equal(fy26.openingBalanceByAccountId['a3'], 0);
    assert.equal(fy26.transactions.length, 2); // Only FY26-27 txs shown in period
    assert.equal(fy26.totalOpeningReceivable, 1500);
    assert.equal(fy26.totalOpeningPayable, 500);

    // Inspecting prior FY2025-26 preserves historical ledger intact!
    const fy25 = projectAccountsForFinancialYear(accounts, txs, 'FY2025-26');
    assert.equal(fy25.accounts.find((a) => a.id === 'a1')?.balance, 1500);
    assert.equal(fy25.accounts.find((a) => a.id === 'a2')?.balance, -500);
    assert.equal(fy25.accounts.find((a) => a.id === 'a3'), undefined);
    assert.equal(fy25.transactions.length, 2);
  });

  it('lists only real FYs present in records plus current FY and all', () => {
    const fys = listAvailableFinancialYears(['2024-08-15', '2026-05-10'], '2026-12-05');
    assert.deepEqual(fys, ['FY2026-27', 'FY2024-25', 'all']);
  });
});

describe('Filter-Adaptive Hero & Single Source of Truth Pulse', () => {
  it('switches hero headline amount & semantic sign strictly according to selected filter chip', () => {
    const accounts = [
      makeAccount('a1', 'Ramesh', 5000),
      makeAccount('a2', 'Suresh', -2000),
      makeAccount('a3', 'Dinesh', 0),
    ];

    const allHero = computeFilterAdaptiveLedgerHero({
      allAccounts: accounts,
      filteredAccounts: accounts,
      activeFilterKey: 'all',
      isPersonal: true,
      hi: false,
    });
    assert.equal(allHero.headlineAmount, 3000);
    assert.equal(allHero.headlineDirection, 'positive');

    const getHero = computeFilterAdaptiveLedgerHero({
      allAccounts: accounts,
      filteredAccounts: [accounts[0]],
      activeFilterKey: 'get',
      isPersonal: true,
      hi: false,
    });
    assert.equal(getHero.headlineAmount, 5000);
    assert.equal(getHero.headlineDirection, 'positive');
    assert.equal(getHero.statusLabel, 'You Will Get');

    const giveHero = computeFilterAdaptiveLedgerHero({
      allAccounts: accounts,
      filteredAccounts: [accounts[1]],
      activeFilterKey: 'give',
      isPersonal: true,
      hi: false,
    });
    assert.equal(giveHero.headlineAmount, 2000);
    assert.equal(giveHero.headlineDirection, 'negative');
    assert.equal(giveHero.statusLabel, 'You Will Give');
  });

  it('routes active module truth cleanly to the dynamic header pulse', () => {
    const pulse = computeUnifiedAppPulse({
      activeFocus: 'personal',
      activeMainTab: 'interest',
      hi: false,
      khataReceivable: 1000,
      khataPayable: 500,
      interestGivenDue: 100000,
      interestTakenDue: 25000,
      interestDailyNet: 50,
      interestActiveCount: 3,
      agriSpent: 0,
      agriSold: 0,
      agriNetProfit: 0,
      agriActiveCrops: 0,
      labourUnpaidWages: 0,
      labourActiveAdvances: 0,
      labourWorkerCount: 0,
      partiesCount: 2,
      transactionsCount: 4,
      loansCount: 3,
      cropsCount: 0,
      workersCount: 0,
      billsCount: 0,
      stockCount: 0,
    });

    assert.equal(pulse.headerNetBalance, 75000);
    assert.equal(pulse.headerReceivable, 100000);
    assert.equal(pulse.headerPayable, 25000);
    assert.equal(pulse.headerContextLabel, 'Interest Net');
    assert.equal(pulse.totalRecords, 9);
  });
});
