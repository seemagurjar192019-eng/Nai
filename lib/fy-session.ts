import type { LedgerAccount, LedgerTransaction } from './types';

export type FinancialYearId = 'all' | `FY${number}-${string}`;

export interface FinancialYearRange {
  fyId: FinancialYearId;
  startYear: number;
  startIso: string; // e.g. '2026-04-01'
  endIso: string;   // e.g. '2027-03-31'
}

export interface FyProjectedLedger {
  fyId: FinancialYearId;
  range: FinancialYearRange | null;
  accounts: LedgerAccount[];
  transactions: LedgerTransaction[];
  openingBalanceByAccountId: Record<string, number>;
  inPeriodNetByAccountId: Record<string, number>;
  totalOpeningReceivable: number;
  totalOpeningPayable: number;
  accountsWithOpeningCount: number;
}

export interface FilterAdaptiveHeroSummary {
  headlineAmount: number;
  headlineDirection: 'positive' | 'negative' | 'neutral';
  statusLabel: string;
  subtitle: string;
  receivableTotal: number;
  payableTotal: number;
  matchingCount: number;
  ratio: number;
}

export interface UnifiedAppPulse {
  // Active tab summary for DynamicIslandHeader pill + drawer
  headerNetBalance: number;
  headerReceivable: number;
  headerPayable: number;
  headerContextLabel: string;
  // Cross-module metrics
  khataReceivable: number;
  khataPayable: number;
  khataNet: number;
  interestGivenDue: number;
  interestTakenDue: number;
  interestNet: number;
  interestDailyNet: number;
  interestActiveCount: number;
  agriSpent: number;
  agriSold: number;
  agriNetProfit: number;
  agriActiveCrops: number;
  labourUnpaidWages: number;
  labourActiveAdvances: number;
  labourWorkerCount: number;
  // Unified system health counts (real counts, never synthetic)
  totalRecords: number;
  partiesCount: number;
  transactionsCount: number;
  loansCount: number;
  cropsCount: number;
  workersCount: number;
  billsCount: number;
  stockCount: number;
}

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function getTodayLocalIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes Indian Financial Year (Apr 1 -> Mar 31) ID from any YYYY-MM-DD ISO string.
 * e.g. '2026-04-01' -> 'FY2026-27', '2026-03-15' -> 'FY2025-26'
 */
export function getFinancialYearId(isoDate?: string): FinancialYearId {
  const clean = String(isoDate || getTodayLocalIso()).trim().slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) {
    const fallback = getTodayLocalIso();
    return getFinancialYearId(fallback);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const startYear = month >= 4 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `FY${startYear}-${endShort}`;
}

export function getFinancialYearRange(fyId: FinancialYearId): FinancialYearRange | null {
  if (fyId === 'all') return null;
  const match = /^FY(\d{4})-(\d{2})$/.exec(fyId);
  if (!match) return null;
  const startYear = Number(match[1]);
  return {
    fyId,
    startYear,
    startIso: `${startYear}-04-01`,
    endIso: `${startYear + 1}-03-31`,
  };
}

export function formatFinancialYearLabel(fyId: FinancialYearId, hi = false, currentFy?: FinancialYearId): string {
  if (fyId === 'all') {
    return hi ? 'सभी वर्ष' : 'All Time';
  }
  const range = getFinancialYearRange(fyId);
  if (!range) return fyId;
  const suffix = currentFy && fyId === currentFy ? (hi ? ' · चालू' : ' · Current') : '';
  return `${hi ? 'सत्र' : 'FY'} ${range.startYear}–${String((range.startYear + 1) % 100).padStart(2, '0')}${suffix}`;
}

export function isIsoDateInFinancialYear(isoDate: string | undefined, fyId: FinancialYearId): boolean {
  if (fyId === 'all') return true;
  const range = getFinancialYearRange(fyId);
  if (!range) return true;
  const clean = String(isoDate || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return false;
  return clean >= range.startIso && clean <= range.endIso;
}

/**
 * Builds chronological list of real Financial Years present in user records + current FY + 'all'.
 * Never fabricates empty fake years that have zero entries unless it's the active current FY.
 */
export function listAvailableFinancialYears(
  isoDates: Array<string | undefined | null>,
  todayIso = getTodayLocalIso()
): FinancialYearId[] {
  const currentFy = getFinancialYearId(todayIso);
  const fySet = new Set<FinancialYearId>([currentFy]);

  for (const raw of isoDates) {
    const clean = String(raw || '').trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      fySet.add(getFinancialYearId(clean));
    }
  }

  const yearsOnly = Array.from(fySet)
    .filter((id): id is `FY${number}-${string}` => id !== 'all')
    .sort((a, b) => b.localeCompare(a));

  return [...yearsOnly, 'all'];
}

/**
 * Zero-Deletion Year-by-Year Ledger Projection:
 * - Never mutates or deletes stored accounts/transactions.
 * - Computes each party's exact Opening Balance Brought Forward (B/F) from prior FYs
 *   plus all activity inside the selected Financial Year!
 * - Transactions after range.endIso (future FY) are excluded cleanly when viewing an older FY.
 */
export function projectAccountsForFinancialYear(
  accounts: LedgerAccount[],
  transactions: LedgerTransaction[],
  fyId: FinancialYearId
): FyProjectedLedger {
  const range = getFinancialYearRange(fyId);
  if (!range) {
    const openingBalanceByAccountId: Record<string, number> = {};
    const inPeriodNetByAccountId: Record<string, number> = {};
    for (const acc of accounts) {
      openingBalanceByAccountId[acc.id] = 0;
      inPeriodNetByAccountId[acc.id] = acc.balance;
    }
    return {
      fyId: 'all',
      range: null,
      accounts,
      transactions,
      openingBalanceByAccountId,
      inPeriodNetByAccountId,
      totalOpeningReceivable: 0,
      totalOpeningPayable: 0,
      accountsWithOpeningCount: 0,
    };
  }

  const txByAcc = new Map<string, LedgerTransaction[]>();
  const periodTransactions: LedgerTransaction[] = [];

  for (const tx of transactions) {
    const list = txByAcc.get(tx.accountId) || [];
    list.push(tx);
    txByAcc.set(tx.accountId, list);
    const day = String(tx.billDate || tx.createdAt || '').trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && day >= range.startIso && day <= range.endIso) {
      periodTransactions.push(tx);
    }
  }

  const openingBalanceByAccountId: Record<string, number> = {};
  const inPeriodNetByAccountId: Record<string, number> = {};
  let totalOpeningReceivable = 0;
  let totalOpeningPayable = 0;
  let accountsWithOpeningCount = 0;

  const projectedAccounts: LedgerAccount[] = [];

  for (const acc of accounts) {
    const accTxs = txByAcc.get(acc.id) || [];
    let priorTxNet = 0;
    let periodTxNet = 0;
    let futureTxNet = 0;
    let hasPeriodActivity = false;
    let latestPeriodActivityAt = '';

    for (const tx of accTxs) {
      const signed = tx.direction === 'given' ? Number(tx.amount) || 0 : -(Number(tx.amount) || 0);
      const day = String(tx.billDate || tx.createdAt || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < range.startIso) {
        priorTxNet += signed;
      } else if (day <= range.endIso) {
        periodTxNet += signed;
        hasPeriodActivity = true;
        if (day > latestPeriodActivityAt) latestPeriodActivityAt = day;
      } else {
        futureTxNet += signed;
      }
    }

    // Reconcile baseline account balance with known transaction sums so accounts created
    // before or without explicit backfill txs still balance accurately to total.
    const totalFromTxs = round2(priorTxNet + periodTxNet + futureTxNet);
    const baselineDiff = round2((Number(acc.balance) || 0) - totalFromTxs);
    const accCreatedDay = String(acc.createdAt || '').trim().slice(0, 10);
    const openingFromBaseline =
      !/^\d{4}-\d{2}-\d{2}$/.test(accCreatedDay) || accCreatedDay < range.startIso
        ? baselineDiff
        : 0;
    const periodBaseline =
      openingFromBaseline === 0 &&
      /^\d{4}-\d{2}-\d{2}$/.test(accCreatedDay) &&
      accCreatedDay >= range.startIso &&
      accCreatedDay <= range.endIso
        ? baselineDiff
        : 0;

    const openingBalance = round2(priorTxNet + openingFromBaseline);
    const periodNet = round2(periodTxNet + periodBaseline);
    const closingAtEndOfFy = round2(openingBalance + periodNet);

    openingBalanceByAccountId[acc.id] = openingBalance;
    inPeriodNetByAccountId[acc.id] = periodNet;

    // Show account in this FY if it had activity in the FY OR carried an opening balance into the FY
    // OR was created in/before this FY and has no entries in any future-only bucket.
    const createdInOrBeforeFy =
      !/^\d{4}-\d{2}-\d{2}$/.test(accCreatedDay) || accCreatedDay <= range.endIso;
    if (!hasPeriodActivity && openingBalance === 0 && !createdInOrBeforeFy) {
      continue;
    }
    if (!hasPeriodActivity && openingBalance === 0 && futureTxNet !== 0) {
      // Party only transacted in a later FY
      continue;
    }

    if (openingBalance !== 0) {
      accountsWithOpeningCount++;
      if (openingBalance > 0) totalOpeningReceivable += openingBalance;
      else totalOpeningPayable += Math.abs(openingBalance);
    }

    projectedAccounts.push({
      ...acc,
      balance: closingAtEndOfFy,
      lastActivityAt: latestPeriodActivityAt || acc.lastActivityAt,
    });
  }

  return {
    fyId,
    range,
    accounts: projectedAccounts,
    transactions: periodTransactions,
    openingBalanceByAccountId,
    inPeriodNetByAccountId,
    totalOpeningReceivable: round2(totalOpeningReceivable),
    totalOpeningPayable: round2(totalOpeningPayable),
    accountsWithOpeningCount,
  };
}

/**
 * Filter-Linked Dynamic Hero Summary:
 * Updates Hero headline amount, subtitle, and ratio bar immediately when user clicks filter chips
 * such as "You Will Get" / "You Will Give" / "Settled" / "Overdue Parties" / "Suppliers".
 */
export function computeFilterAdaptiveLedgerHero(params: {
  allAccounts: LedgerAccount[];
  filteredAccounts: LedgerAccount[];
  activeFilterKey: string;
  isPersonal: boolean;
  hi: boolean;
  todayIso?: string;
}): FilterAdaptiveHeroSummary {
  const { allAccounts, filteredAccounts, activeFilterKey, isPersonal, hi, todayIso = getTodayLocalIso() } = params;

  let allRec = 0;
  let allPay = 0;
  for (const a of allAccounts) {
    if (a.balance > 0) allRec += a.balance;
    else if (a.balance < 0) allPay += Math.abs(a.balance);
  }

  let subRec = 0;
  let subPay = 0;
  for (const a of filteredAccounts) {
    if (a.balance > 0) subRec += a.balance;
    else if (a.balance < 0) subPay += Math.abs(a.balance);
  }

  allRec = round2(allRec);
  allPay = round2(allPay);
  subRec = round2(subRec);
  subPay = round2(subPay);

  const count = filteredAccounts.length;
  const vol = subRec + subPay;
  const ratio = vol > 0 ? Math.max(0.04, Math.min(0.96, subRec / vol)) : 0.5;

  if (activeFilterKey === 'get' || activeFilterKey === 'pending-due') {
    return {
      headlineAmount: subRec,
      headlineDirection: subRec > 0 ? 'positive' : 'neutral',
      statusLabel: hi ? 'आपको मिलेंगे' : isPersonal ? 'You Will Get' : 'Total Receivable',
      subtitle: hi ? `${count} खातों से लेना है` : `${count} ${count === 1 ? 'account' : 'accounts'} to receive`,
      receivableTotal: subRec,
      payableTotal: 0,
      matchingCount: count,
      ratio: 1,
    };
  }

  if (activeFilterKey === 'give') {
    return {
      headlineAmount: subPay,
      headlineDirection: subPay > 0 ? 'negative' : 'neutral',
      statusLabel: hi ? 'आपको देने हैं' : isPersonal ? 'You Will Give' : 'Total Payable',
      subtitle: hi ? `${count} खातों को देना है` : `${count} ${count === 1 ? 'account' : 'accounts'} to pay`,
      receivableTotal: 0,
      payableTotal: subPay,
      matchingCount: count,
      ratio: 0,
    };
  }

  if (activeFilterKey === 'settled') {
    return {
      headlineAmount: 0,
      headlineDirection: 'neutral',
      statusLabel: hi ? 'हिसाब चुकता' : 'Settled Accounts',
      subtitle: hi ? `${count} खाते बराबर` : `${count} cleared ${count === 1 ? 'party' : 'parties'}`,
      receivableTotal: 0,
      payableTotal: 0,
      matchingCount: count,
      ratio: 0.5,
    };
  }

  if (activeFilterKey === 'supplier') {
    const supNet = round2(subRec - subPay);
    return {
      headlineAmount: Math.abs(supNet),
      headlineDirection: supNet > 0 ? 'positive' : supNet < 0 ? 'negative' : 'neutral',
      statusLabel: hi ? 'सप्लायर हिसाब' : 'Suppliers Balance',
      subtitle: hi ? `${count} सप्लायर` : `${count} ${count === 1 ? 'supplier' : 'suppliers'}`,
      receivableTotal: subRec,
      payableTotal: subPay,
      matchingCount: count,
      ratio,
    };
  }

  if (
    activeFilterKey === 'due-today' ||
    activeFilterKey === 'upcoming-due' ||
    activeFilterKey === 'defaulters'
  ) {
    const overdueOnly = filteredAccounts.filter(
      (a) => a.balance > 0 && (!a.dueDate || a.dueDate <= todayIso)
    );
    const label =
      activeFilterKey === 'due-today'
        ? hi
          ? 'आज की वसूली'
          : 'Due Today Total'
        : activeFilterKey === 'upcoming-due'
          ? hi
            ? 'आने वाली वसूली'
            : 'Upcoming Due'
          : hi
            ? 'बकाया (Overdue)'
            : 'Overdue Receivable';
    return {
      headlineAmount: subRec,
      headlineDirection: subRec > 0 ? 'negative' : 'neutral',
      statusLabel: label,
      subtitle: hi
        ? `${overdueOnly.length || count} बकाया खाते`
        : `${count} matching ${count === 1 ? 'party' : 'parties'}`,
      receivableTotal: subRec,
      payableTotal: subPay,
      matchingCount: count,
      ratio,
    };
  }

  if (activeFilterKey === 'customer') {
    const net = round2(subRec - subPay);
    return {
      headlineAmount: Math.abs(net),
      headlineDirection: net > 0 ? 'positive' : net < 0 ? 'negative' : 'neutral',
      statusLabel: hi ? 'ग्राहक हिसाब' : 'Customers Balance',
      subtitle: hi ? `${count} ग्राहक` : `${count} ${count === 1 ? 'customer' : 'customers'}`,
      receivableTotal: subRec,
      payableTotal: subPay,
      matchingCount: count,
      ratio,
    };
  }

  // Default 'all'
  const net = round2(allRec - allPay);
  const allVol = allRec + allPay;
  return {
    headlineAmount: Math.abs(net),
    headlineDirection: net > 0 ? 'positive' : net < 0 ? 'negative' : 'neutral',
    statusLabel:
      net > 0
        ? hi
          ? 'कुल लेना बाकी'
          : isPersonal
            ? 'Net You Will Get'
            : 'Net Receivable'
        : net < 0
          ? hi
            ? 'कुल देना बाकी'
            : isPersonal
              ? 'Net You Will Give'
              : 'Net Payable'
          : hi
            ? 'हिसाब बराबर'
            : 'All Settled',
    subtitle: hi ? `${allAccounts.length} खाते` : `${allAccounts.length} parties`,
    receivableTotal: allRec,
    payableTotal: allPay,
    matchingCount: allAccounts.length,
    ratio: allVol > 0 ? Math.max(0.04, Math.min(0.96, allRec / allVol)) : 0.5,
  };
}

/**
 * Single Source of Truth Cross-Module Pulse:
 * Connects Personal/Store Khata, Interest Book (Byaj), Agriculture Farm & Labour, Bills & Stock
 * so the Top Dynamic Island Header and Settings Diagnostics always reflect the active module's truth.
 */
export function computeUnifiedAppPulse(params: {
  activeFocus: 'personal' | 'kirana' | 'mandi' | 'wholesale';
  activeMainTab: string;
  hi: boolean;
  khataReceivable: number;
  khataPayable: number;
  interestGivenDue: number;
  interestTakenDue: number;
  interestDailyNet: number;
  interestActiveCount: number;
  agriSpent: number;
  agriSold: number;
  agriNetProfit: number;
  agriActiveCrops: number;
  labourUnpaidWages: number;
  labourActiveAdvances: number;
  labourWorkerCount: number;
  partiesCount: number;
  transactionsCount: number;
  loansCount: number;
  cropsCount: number;
  workersCount: number;
  billsCount: number;
  stockCount: number;
}): UnifiedAppPulse {
  const khataNet = round2(params.khataReceivable - params.khataPayable);
  const interestNet = round2(params.interestGivenDue - params.interestTakenDue);

  let headerNetBalance = khataNet;
  let headerReceivable = params.khataReceivable;
  let headerPayable = params.khataPayable;
  let headerContextLabel = params.hi ? 'कुल हिसाब' : 'Ledger Net';

  if (params.activeFocus === 'personal' && params.activeMainTab === 'interest') {
    headerNetBalance = interestNet;
    headerReceivable = params.interestGivenDue;
    headerPayable = params.interestTakenDue;
    headerContextLabel = params.hi ? 'ब्याज स्थिति' : 'Byaj Net';
  } else if (params.activeFocus === 'mandi') {
    if (params.activeMainTab === 'labour') {
      headerNetBalance = round2(-params.labourUnpaidWages);
      headerReceivable = params.labourActiveAdvances;
      headerPayable = params.labourUnpaidWages;
      headerContextLabel = params.hi ? 'बाकी मजदूरी' : 'Unpaid Wages';
    } else if (params.activeMainTab === 'collection') {
      headerNetBalance = khataNet;
      headerReceivable = params.khataReceivable;
      headerPayable = params.khataPayable;
      headerContextLabel = params.hi ? 'व्यापारी हिसाब' : 'Dealers Net';
    } else {
      headerNetBalance = params.agriNetProfit;
      headerReceivable = params.agriSold;
      headerPayable = params.agriSpent;
      headerContextLabel = params.hi ? 'खेती मुनाफा' : 'Farm Net';
    }
  }

  const totalRecords =
    params.partiesCount +
    params.transactionsCount +
    params.loansCount +
    params.cropsCount +
    params.workersCount +
    params.billsCount +
    params.stockCount;

  return {
    headerNetBalance: round2(headerNetBalance),
    headerReceivable: round2(headerReceivable),
    headerPayable: round2(headerPayable),
    headerContextLabel,
    khataReceivable: round2(params.khataReceivable),
    khataPayable: round2(params.khataPayable),
    khataNet,
    interestGivenDue: round2(params.interestGivenDue),
    interestTakenDue: round2(params.interestTakenDue),
    interestNet,
    interestDailyNet: round2(params.interestDailyNet),
    interestActiveCount: params.interestActiveCount,
    agriSpent: round2(params.agriSpent),
    agriSold: round2(params.agriSold),
    agriNetProfit: round2(params.agriNetProfit),
    agriActiveCrops: params.agriActiveCrops,
    labourUnpaidWages: round2(params.labourUnpaidWages),
    labourActiveAdvances: round2(params.labourActiveAdvances),
    labourWorkerCount: params.labourWorkerCount,
    totalRecords,
    partiesCount: params.partiesCount,
    transactionsCount: params.transactionsCount,
    loansCount: params.loansCount,
    cropsCount: params.cropsCount,
    workersCount: params.workersCount,
    billsCount: params.billsCount,
    stockCount: params.stockCount,
  };
}
