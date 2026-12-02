'use client';

import { useCallback } from 'react';
import type { User } from 'firebase/auth';
import {
  loadAgriState,
  saveAgriState,
  type AgriStoreState,
} from '@/lib/agriculture-store';
import {
  buildUnifiedDeviceBackup,
  mergeUnifiedDeviceSnapshots,
  parseUnifiedDeviceBackup,
  type UcredUnifiedBackupSnapshot,
} from '@/lib/drive-backup';
import { restoreBusinessBackup } from '@/lib/firestore-service';
import {
  applyRestoreBusinessBackup,
  type GuestVaultState,
} from '@/lib/guest-store';
import {
  loadInterestLoans,
  saveInterestLoans,
  type InterestLoan,
} from '@/lib/interest-store';
import { saveAndShareDocument } from '@/lib/native-permissions';
import type { PersonaPrefs } from '@/lib/persona';
import {
  recordLastBackupAt,
  sanitizeCsvCell,
  stripDangerousKeys,
  validateSafeBackupJson,
} from '@/lib/security';
import type {
  ActivityLog,
  BillDocument,
  Business,
  CashbookEntry,
  LedgerAccount,
  LedgerTransaction,
  StaffMember,
  StockItem,
} from '@/lib/types';

interface UseLedgerBackupOptions {
  currentBusiness: Business | undefined;
  guestVault: GuestVaultState;
  personaPrefs: PersonaPrefs;
  activeAccounts: LedgerAccount[];
  activeTransactions: LedgerTransaction[];
  activeBills: BillDocument[];
  activeStockItems: StockItem[];
  activeCashbookEntries: CashbookEntry[];
  activeStaffMembers: StaffMember[];
  isGuestMode: boolean;
  user: User | null;
  cloudDek: CryptoKey | null;
  updateGuestVault: (updater: (prev: GuestVaultState) => GuestVaultState) => GuestVaultState;
  onApplyUnifiedSnapshot?: (snap: UcredUnifiedBackupSnapshot) => void;
  onNotifyBackupMutation?: () => void;
  logActivity: (
    actionType: ActivityLog['actionType'],
    summary: string,
    targetName?: string,
    amount?: number
  ) => void;
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of incoming) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of current) {
    if (item && item.id) map.set(item.id, item);
  }
  return Array.from(map.values());
}

export function useLedgerBackup({
  currentBusiness,
  guestVault,
  personaPrefs,
  activeAccounts,
  activeTransactions,
  activeBills,
  activeStockItems,
  activeCashbookEntries,
  activeStaffMembers,
  isGuestMode,
  user,
  cloudDek,
  updateGuestVault,
  onApplyUnifiedSnapshot,
  onNotifyBackupMutation,
  logActivity,
}: UseLedgerBackupOptions) {
  const handleExportCsv = useCallback(async () => {
    if (!currentBusiness) return;
    const rows: string[] = [
      ['Module', 'Category / Party', 'Phone', 'Direction / Type', 'Amount (INR)', 'Date', 'Note']
        .map((h) => sanitizeCsvCell(h))
        .join(','),
    ];
    const accMap = new Map(activeAccounts.map((a) => [a.id, a]));
    for (const tx of activeTransactions) {
      const acc = accMap.get(tx.accountId);
      rows.push(
        [
          sanitizeCsvCell(acc?.kind === 'supplier' ? 'Dealer Ledger' : 'Ledger'),
          sanitizeCsvCell(acc?.name || 'Party'),
          sanitizeCsvCell(acc?.phone || ''),
          sanitizeCsvCell(tx.direction),
          sanitizeCsvCell(String(tx.amount)),
          sanitizeCsvCell(tx.billDate),
          sanitizeCsvCell(tx.note || tx.voiceRaw || ''),
        ].join(',')
      );
    }

    // Include Interest Book loans
    const loans = loadInterestLoans();
    for (const loan of loans) {
      rows.push(
        [
          sanitizeCsvCell('Interest Book'),
          sanitizeCsvCell(loan.personName),
          sanitizeCsvCell(loan.personPhone || ''),
          sanitizeCsvCell(`${loan.direction} @ ${loan.ratePct}%/${loan.ratePeriod}`),
          sanitizeCsvCell(String(loan.currentPrincipal || loan.principal)),
          sanitizeCsvCell(loan.startDate),
          sanitizeCsvCell(loan.note || ''),
        ].join(',')
      );
    }

    // Include Agriculture crops, expenses, sales & labour
    const agri = loadAgriState();
    const cropMap = new Map(agri.crops.map((c) => [c.id, c.name]));
    for (const exp of agri.expenses) {
      rows.push(
        [
          sanitizeCsvCell('Agriculture Expense'),
          sanitizeCsvCell(cropMap.get(exp.cropId) || 'Farm'),
          sanitizeCsvCell(exp.dealerName || ''),
          sanitizeCsvCell(exp.category),
          sanitizeCsvCell(String(exp.amount)),
          sanitizeCsvCell(exp.date),
          sanitizeCsvCell(exp.note || exp.quantityNote || ''),
        ].join(',')
      );
    }
    for (const sale of agri.sales) {
      rows.push(
        [
          sanitizeCsvCell('Agriculture Sale'),
          sanitizeCsvCell(cropMap.get(sale.cropId) || 'Crop'),
          sanitizeCsvCell(sale.buyerName || ''),
          sanitizeCsvCell(`${sale.qty} ${sale.unit}`),
          sanitizeCsvCell(String(sale.netAmount)),
          sanitizeCsvCell(sale.date),
          sanitizeCsvCell(sale.note || ''),
        ].join(',')
      );
    }
    for (const we of agri.workerEntries) {
      rows.push(
        [
          sanitizeCsvCell('Farm Labour'),
          sanitizeCsvCell(we.workerName || 'Labour'),
          sanitizeCsvCell(we.cropName || ''),
          sanitizeCsvCell(we.type),
          sanitizeCsvCell(String(we.amount)),
          sanitizeCsvCell(we.date),
          sanitizeCsvCell(we.note || ''),
        ].join(',')
      );
    }

    const csvContent = `\uFEFF${rows.join('\n')}`;
    const safeName = (currentBusiness.name || 'Ucred').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const fileName = `${safeName}_ucred_ledger.csv`;
    const res = await saveAndShareDocument({
      fileName,
      content: csvContent,
      mimeType: 'text/csv;charset=utf-8;',
      title: `${currentBusiness.name} CSV`,
      text: 'Ucred Ledger Statement',
    });
    if (!res.success) {
      throw new Error(res.error || 'Could not export CSV file.');
    }
    recordLastBackupAt();
    onNotifyBackupMutation?.();
  }, [currentBusiness, activeAccounts, activeTransactions, onNotifyBackupMutation]);

  const handleExportJson = useCallback(async () => {
    if (!currentBusiness) return;
    const interestLoans = loadInterestLoans();
    const agriState = loadAgriState();
    const unified = buildUnifiedDeviceBackup({
      uid: user?.uid || '',
      guestVault,
      interestLoans,
      agriState,
      personaPrefs,
    });
    const payload = {
      ...unified,
      app: 'Ucred',
      business: currentBusiness,
      accounts: activeAccounts,
      transactions: activeTransactions,
      bills: activeBills,
      stockItems: activeStockItems,
      cashbookEntries: activeCashbookEntries,
      staffMembers: activeStaffMembers,
    };
    const jsonText = JSON.stringify(payload, null, 2);
    const safeName = (currentBusiness.name || 'Ucred').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const fileName = `${safeName}_ucred_backup.json`;
    const res = await saveAndShareDocument({
      fileName,
      content: jsonText,
      mimeType: 'application/json',
      title: `${currentBusiness.name} Backup`,
      text: 'Ucred Backup File',
    });
    if (!res.success) {
      throw new Error(res.error || 'Could not save backup file.');
    }
    recordLastBackupAt();
    onNotifyBackupMutation?.();
  }, [
    currentBusiness,
    user?.uid,
    guestVault,
    personaPrefs,
    activeAccounts,
    activeTransactions,
    activeBills,
    activeStockItems,
    activeCashbookEntries,
    activeStaffMembers,
    onNotifyBackupMutation,
  ]);

  const handleRestoreJson = useCallback(
    async (file: File, options?: { mode?: 'merge' | 'replace' }) => {
      if (!currentBusiness) return;
      if (file.size > 5_000_000) {
        throw new Error('Backup file exceeds 5 MB limit.');
      }
      const text = await file.text();
      let rawParsed: unknown;
      try {
        rawParsed = JSON.parse(text);
      } catch {
        throw new Error('Selected file is not valid JSON.');
      }
      if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
        throw new Error('Invalid JSON backup structure.');
      }

      const sanitized = stripDangerousKeys(rawParsed as Record<string, unknown>);
      const restoreMode = options?.mode === 'replace' ? 'replace' : 'merge';

      // Unified format (full device backup covering ledger, interest book, agriculture & workspaces)
      if (
        sanitized.formatVersion === 1 &&
        sanitized.guestVault &&
        typeof sanitized.guestVault === 'object'
      ) {
        const incomingSnap = parseUnifiedDeviceBackup(sanitized);
        const finalSnap =
          restoreMode === 'merge'
            ? mergeUnifiedDeviceSnapshots(
                buildUnifiedDeviceBackup({
                  uid: user?.uid || '',
                  guestVault,
                  interestLoans: loadInterestLoans(),
                  agriState: loadAgriState(),
                  personaPrefs,
                }),
                incomingSnap
              )
            : incomingSnap;

        if (onApplyUnifiedSnapshot) {
          onApplyUnifiedSnapshot(finalSnap);
        } else {
          updateGuestVault(() => finalSnap.guestVault);
          saveInterestLoans(finalSnap.interestLoans);
          saveAgriState(finalSnap.agriState);
          recordLastBackupAt();
          onNotifyBackupMutation?.();
        }
        logActivity('account', `Restored full backup (${restoreMode})`);
        return;
      }

      // Legacy single-business JSON backup format (plus optional interest/agriculture sections)
      const safePayload = validateSafeBackupJson(sanitized);
      if (isGuestMode) {
        const hasLedgerItems =
          safePayload.accounts.length > 0 ||
          safePayload.transactions.length > 0 ||
          safePayload.bills.length > 0 ||
          safePayload.stockItems.length > 0 ||
          safePayload.cashbookEntries.length > 0;

        if (hasLedgerItems) {
          updateGuestVault(
            (prev) =>
              applyRestoreBusinessBackup(prev, currentBusiness.id, safePayload, {
                mode: restoreMode,
              }).vault
          );
        }

        if (Array.isArray(safePayload.interestLoans) && safePayload.interestLoans.length > 0) {
          const incomingLoans = safePayload.interestLoans as unknown as InterestLoan[];
          saveInterestLoans(
            restoreMode === 'replace'
              ? incomingLoans
              : mergeById(loadInterestLoans(), incomingLoans)
          );
        }

        if (safePayload.agriState) {
          const inc = safePayload.agriState as unknown as Partial<AgriStoreState>;
          const cur = loadAgriState();
          const nextAgri: AgriStoreState =
            restoreMode === 'replace'
              ? {
                  version: 2,
                  crops: Array.isArray(inc.crops) ? inc.crops : [],
                  expenses: Array.isArray(inc.expenses) ? inc.expenses : [],
                  sales: Array.isArray(inc.sales) ? inc.sales : [],
                  workers: Array.isArray(inc.workers) ? inc.workers : [],
                  workerEntries: Array.isArray(inc.workerEntries) ? inc.workerEntries : [],
                }
              : {
                  version: 2,
                  crops: mergeById(cur.crops, Array.isArray(inc.crops) ? inc.crops : []),
                  expenses: mergeById(cur.expenses, Array.isArray(inc.expenses) ? inc.expenses : []),
                  sales: mergeById(cur.sales, Array.isArray(inc.sales) ? inc.sales : []),
                  workers: mergeById(cur.workers, Array.isArray(inc.workers) ? inc.workers : []),
                  workerEntries: mergeById(
                    cur.workerEntries,
                    Array.isArray(inc.workerEntries) ? inc.workerEntries : []
                  ),
                };
          saveAgriState(nextAgri);
        }

        recordLastBackupAt();
        onNotifyBackupMutation?.();
        logActivity('account', `Restored JSON local backup (${restoreMode})`);
        return;
      }

      if (!user) return;
      await restoreBusinessBackup(user.uid, currentBusiness.id, safePayload, cloudDek, {
        mode: restoreMode,
      });
      recordLastBackupAt();
      onNotifyBackupMutation?.();
      logActivity('account', `Restored JSON cloud backup (${restoreMode})`);
    },
    [
      currentBusiness,
      isGuestMode,
      user,
      cloudDek,
      guestVault,
      personaPrefs,
      updateGuestVault,
      onApplyUnifiedSnapshot,
      onNotifyBackupMutation,
      logActivity,
    ]
  );

  return {
    handleExportCsv,
    handleExportJson,
    handleRestoreJson,
  };
}
