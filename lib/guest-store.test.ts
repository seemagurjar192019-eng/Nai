import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAddCashbookEntry,
  applyAddTransactionAtomic,
  applyConvertQuoteToBill,
  applyCreateAccount,
  applyCreateBusiness,
  applyDeleteTransactionAtomic,
  applyRestoreBusinessBackup,
  applyRestoreTransactionAtomic,
  applySaveBillDocument,
  applySaveStockItem,
  applyUpdateTransactionAtomic,
  createInitialGuestVault,
  hasGuestRecordsToSync,
} from './guest-store';
import {
  buildUnifiedDeviceBackup,
  mergeUnifiedDeviceSnapshots,
  parseUnifiedDeviceBackup,
} from './drive-backup';
import { buildWhatsAppUrl } from './i18n';
import { validateSafeBackupJson } from './security';

describe('Guest Mode Vault & Atomic Ledger Logic', () => {
  it('bootstraps 1 clean starter profile with zero dummy accounts or transactions', () => {
    const vault = createInitialGuestVault({ language: 'hi', appearance: 'light' });
    assert.equal(vault.businesses.length, 1);
    assert.equal(vault.businesses[0].name, 'Personal');
    assert.equal(vault.accounts.length, 0);
    assert.equal(vault.transactions.length, 0);
    assert.equal(hasGuestRecordsToSync(vault), false);
  });

  it('adds atomic Udhaar and Jama entries, updates balance, and syncs Galla', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;

    const accStep = applyCreateAccount(vault, {
      businessId: bizId,
      kind: 'customer',
      name: 'Ramesh Kirana',
      phone: '9876543210',
    });
    vault = accStep.vault;

    const tx1 = applyAddTransactionAtomic(vault, {
      businessId: bizId,
      existingAccount: accStep.created,
      customerName: 'Ramesh Kirana',
      direction: 'given',
      amount: 500,
      note: 'Atta bag',
    });
    vault = tx1.vault;
    assert.equal(tx1.newBalance, 500);
    assert.equal(hasGuestRecordsToSync(vault), true);

    const tx2 = applyAddTransactionAtomic(vault, {
      businessId: bizId,
      existingAccount: tx1.account,
      customerName: 'Ramesh Kirana',
      direction: 'received',
      amount: 200,
      note: 'Cash mila',
      syncToGalla: { mode: 'cash' },
    });
    vault = tx2.vault;
    assert.equal(tx2.newBalance, 300);
    assert.equal(vault.cashbookEntries.length, 1);
    assert.equal(vault.cashbookEntries[0].entryType, 'inflow');
    assert.equal(vault.cashbookEntries[0].amount, 200);
  });

  it('recalculates balance accurately on edit, delete, and undo restore', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;
    const t1 = applyAddTransactionAtomic(vault, {
      businessId: bizId,
      customerName: 'Suresh',
      direction: 'given',
      amount: 1000,
      billDate: '2026-04-01T10:00:00.000Z',
    });
    vault = t1.vault;

    vault = applyUpdateTransactionAtomic(vault, {
      tx: t1.tx,
      account: t1.account,
      patch: {
        direction: 'given',
        amount: 750,
        note: 'Corrected bill',
        billDate: '2026-04-01T10:00:00.000Z',
      },
    });
    assert.equal(vault.accounts[0].balance, 750);

    const editedTx = vault.transactions[0];
    vault = applyDeleteTransactionAtomic(vault, {
      tx: editedTx,
      account: vault.accounts[0],
    });
    assert.equal(vault.accounts[0].balance, 0);
    assert.equal(vault.transactions.length, 0);

    vault = applyRestoreTransactionAtomic(vault, {
      tx: editedTx,
      account: vault.accounts[0],
    });
    assert.equal(vault.accounts[0].balance, 750);
    assert.equal(vault.transactions.length, 1);
  });

  it('auto-deducts stock and records Galla inflow on paid bill & quote conversion', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;

    const stk = applySaveStockItem(vault, {
      businessId: bizId,
      name: 'Sugar',
      unit: 'kg',
      salePrice: 45,
      purchasePrice: 40,
      quantity: 20,
      lowStockThreshold: 5,
    });
    vault = stk.vault;

    const billRes = applySaveBillDocument(vault, {
      businessId: bizId,
      docType: 'bill',
      billNumber: 'INV-001',
      customerName: 'Verma',
      customerPhone: '',
      items: [{ name: 'Sugar', qty: 3, rate: 45, gstRate: 0, stockItemId: stk.itemId }],
      paymentStatus: 'paid',
      syncToGalla: { mode: 'upi' },
      templateId: 'classic',
      notes: '',
      billDate: '2026-04-02',
    });
    vault = billRes.vault;
    assert.equal(billRes.deductedCount, 1);
    assert.equal(vault.stockItems[0].quantity, 17);
    assert.equal(vault.cashbookEntries[0].mode, 'upi');
    assert.equal(vault.cashbookEntries[0].amount, 135);

    const quoteRes = applySaveBillDocument(vault, {
      businessId: bizId,
      docType: 'quote',
      billNumber: 'QT-001',
      customerName: 'Kiran',
      customerPhone: '',
      items: [{ name: 'Sugar', qty: 2, rate: 45, gstRate: 0 }],
      templateId: 'classic',
      notes: '',
      billDate: '2026-04-02',
    });
    vault = quoteRes.vault;
    assert.equal(vault.stockItems[0].quantity, 17); // Quotes don't deduct until converted

    const conv = applyConvertQuoteToBill(vault, {
      quote: vault.bills[0],
      newBillNumber: 'INV-002',
    });
    vault = conv.vault;
    assert.equal(conv.deductedCount, 1);
    assert.equal(vault.stockItems[0].quantity, 15);
    assert.equal(vault.bills[0].docType, 'bill');
  });

  it('tracks multi-business switching & cashbook entries cleanly', () => {
    let vault = createInitialGuestVault();
    const extra = applyCreateBusiness(vault, { name: 'Sharma Wholesale' });
    vault = extra.vault;
    assert.equal(vault.businesses.length, 2);
    assert.equal(vault.profile.activeBusinessId, extra.created.id);
    assert.equal(hasGuestRecordsToSync(vault), true);

    const cb = applyAddCashbookEntry(vault, {
      businessId: extra.created.id,
      entryType: 'outflow',
      mode: 'cash',
      category: 'Tea & Snacks',
      amount: 80,
    });
    vault = cb.vault;
    assert.equal(vault.cashbookEntries.length, 1);
  });

  it('tags created accounts and transactions with personaContext without losing unified shop storage', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;

    const mandiAcc = applyCreateAccount(vault, {
      businessId: bizId,
      kind: 'customer',
      personaContext: 'mandi',
      name: 'Kisan Ramu',
    });
    vault = mandiAcc.vault;
    assert.equal(mandiAcc.created.personaContext, 'mandi');

    const txRes = applyAddTransactionAtomic(vault, {
      businessId: bizId,
      customerName: 'Rahul Roommate',
      personaContext: 'personal',
      direction: 'given',
      amount: 450,
      note: 'Dinner split',
    });
    vault = txRes.vault;
    assert.equal(txRes.account.personaContext, 'personal');
    assert.equal(txRes.tx.personaContext, 'personal');
    assert.equal(vault.accounts.length, 2);
  });

  it('supports merge and replace modes in applyRestoreBusinessBackup without leaking other businesses', () => {
    let vault = createInitialGuestVault();
    const biz1 = vault.businesses[0].id;
    const biz2Res = applyCreateBusiness(vault, { name: 'Second Branch' });
    vault = biz2Res.vault;
    const biz2 = biz2Res.created.id;

    vault = applyAddTransactionAtomic(vault, {
      businessId: biz1,
      customerName: 'Existing Biz1 Customer',
      direction: 'given',
      amount: 300,
    }).vault;
    vault = applyAddTransactionAtomic(vault, {
      businessId: biz2,
      customerName: 'Protected Biz2 Customer',
      direction: 'given',
      amount: 900,
    }).vault;

    const backupPayload = {
      accounts: [{ id: 'old_1', name: 'Restored Party', kind: 'customer', balance: 500 }],
      transactions: [
        { accountId: 'old_1', direction: 'given', amount: 500, note: 'Invoice' },
      ],
    };

    const merged = applyRestoreBusinessBackup(vault, biz1, backupPayload, { mode: 'merge' });
    assert.equal(merged.vault.accounts.filter((a) => a.businessId === biz1).length, 2);
    assert.equal(merged.vault.accounts.filter((a) => a.businessId === biz2).length, 1);

    const replaced = applyRestoreBusinessBackup(vault, biz1, backupPayload, { mode: 'replace' });
    assert.equal(replaced.vault.accounts.filter((a) => a.businessId === biz1).length, 1);
    assert.equal(
      replaced.vault.accounts.find((a) => a.businessId === biz1)?.name,
      'Restored Party'
    );
    assert.equal(replaced.vault.accounts.filter((a) => a.businessId === biz2).length, 1);
  });

  it('normalizes leading-zero and 10-digit Indian phone numbers in buildWhatsAppUrl', () => {
    assert.equal(
      buildWhatsAppUrl('09876543210', 'Hi'),
      'https://wa.me/919876543210?text=Hi'
    );
    assert.equal(
      buildWhatsAppUrl('+91 98765-43210', 'Pay'),
      'https://wa.me/919876543210?text=Pay'
    );
    assert.equal(buildWhatsAppUrl('', 'Hi'), 'https://wa.me/?text=Hi');
  });

  it('validates backups containing Interest Book or Agriculture records and merges unified snapshots', () => {
    assert.throws(() => validateSafeBackupJson({ accounts: [], transactions: [] }));

    const agriOnly = validateSafeBackupJson({
      agriState: {
        version: 2,
        crops: [{ id: 'c1', businessId: 'guest_biz_1', name: 'Wheat' }],
        expenses: [],
        sales: [],
        workers: [],
        workerEntries: [],
      },
    });
    assert.equal(agriOnly.agriState?.crops?.length, 1);

    const interestOnly = validateSafeBackupJson({
      interestLoans: [{ id: 'loan_1', personName: 'Vikram', principal: 5000 }],
    });
    assert.equal(interestOnly.interestLoans?.length, 1);

    const vLocal = createInitialGuestVault();
    const vRemote = createInitialGuestVault();
    const snapLocal = buildUnifiedDeviceBackup({
      uid: 'u1',
      guestVault: vLocal,
      interestLoans: [
        {
          id: 'loan_local',
          businessId: vLocal.businesses[0].id,
          personName: 'Asha',
          direction: 'given',
          principal: 2000,
          currentPrincipal: 2000,
          ratePct: 2,
          ratePeriod: 'month',
          interestType: 'simple',
          startDate: '2026-01-01',
          isPaused: false,
          payments: [],
          principalAdditions: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      agriState: { version: 2, crops: [], expenses: [], sales: [], workers: [], workerEntries: [] },
      personaPrefs: { onboarded: true, categories: ['personal'], activeFocus: 'personal' },
    });
    const snapRemote = buildUnifiedDeviceBackup({
      uid: 'u1',
      guestVault: vRemote,
      interestLoans: [],
      agriState: {
        version: 2,
        crops: [
          {
            id: 'crop_remote',
            businessId: vRemote.businesses[0].id,
            name: 'Mustard',
            area: 3,
            areaUnit: 'Bigha',
            createdAt: '2026-01-02T00:00:00.000Z',
            updatedAt: '2026-01-02T00:00:00.000Z',
          },
        ],
        expenses: [],
        sales: [],
        workers: [],
        workerEntries: [],
      },
      personaPrefs: { onboarded: true, categories: ['personal', 'mandi'], activeFocus: 'personal' },
    });

    const parsedRemote = parseUnifiedDeviceBackup(JSON.parse(JSON.stringify(snapRemote)));
    const merged = mergeUnifiedDeviceSnapshots(snapLocal, parsedRemote);
    assert.equal(merged.interestLoans.length, 1);
    assert.equal(merged.agriState.crops.length, 1);
    assert.ok(merged.personaPrefs.categories.includes('mandi'));
  });
});
