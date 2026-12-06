import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAddTransactionAtomic,
  applyConvertQuoteToBill,
  applyCreateAccount,
  applyDeleteBillDocument,
  applyDeleteTransactionAtomic,
  applySaveBillDocument,
  applySaveStockItem,
  createInitialGuestVault,
} from './guest-store';
import { estimateInterestDaysForParty } from './vyaaj-interest';
import type { BillDocument, LedgerTransaction } from './types';

function seedStock(
  vault: ReturnType<typeof createInitialGuestVault>,
  businessId: string,
  name: string,
  quantity: number
) {
  return applySaveStockItem(vault, {
    businessId,
    name,
    unit: 'pcs',
    salePrice: 100,
    purchasePrice: 60,
    quantity,
    lowStockThreshold: 2,
  });
}

describe('P0 data integrity: bill delete restores stock', () => {
  it('adds back the exact quantity a bill deducted', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;

    const stock = seedStock(vault, bizId, 'Sugar 1kg', 20);
    vault = stock.vault;

    const saved = applySaveBillDocument(vault, {
      businessId: bizId,
      docType: 'bill',
      billNumber: 'INV-001',
      customerName: 'Ramesh',
      customerPhone: '',
      items: [
        { name: 'Sugar 1kg', qty: 3, rate: 100, gstRate: 0, stockItemId: stock.itemId },
      ],
      templateId: 'classic',
      notes: '',
      billDate: '2026-12-01',
    });
    vault = saved.vault;

    assert.equal(saved.deductedCount, 1);
    assert.equal(vault.stockItems[0].quantity, 17);

    vault = applyDeleteBillDocument(vault, saved.billId);

    assert.equal(vault.bills.length, 0);
    assert.equal(vault.stockItems[0].quantity, 20, 'stock must be restored on delete');
  });

  it('restores by name when the bill line has no stockItemId', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;
    const stock = seedStock(vault, bizId, 'Tea 250g', 10);
    vault = stock.vault;

    const saved = applySaveBillDocument(vault, {
      businessId: bizId,
      docType: 'bill',
      billNumber: 'INV-002',
      customerName: 'Sita',
      customerPhone: '',
      items: [{ name: 'tea 250G', qty: 4, rate: 50, gstRate: 0 }],
      templateId: 'classic',
      notes: '',
      billDate: '2026-12-01',
    });
    vault = saved.vault;
    assert.equal(vault.stockItems[0].quantity, 6);

    vault = applyDeleteBillDocument(vault, saved.billId);
    assert.equal(vault.stockItems[0].quantity, 10);
  });

  it('does not touch stock when deleting a quote (quotes never deduct)', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;
    const stock = seedStock(vault, bizId, 'Rice 5kg', 8);
    vault = stock.vault;

    const saved = applySaveBillDocument(vault, {
      businessId: bizId,
      docType: 'quote',
      billNumber: 'Q-001',
      customerName: 'Mohan',
      customerPhone: '',
      items: [{ name: 'Rice 5kg', qty: 2, rate: 400, gstRate: 0, stockItemId: stock.itemId }],
      templateId: 'classic',
      notes: '',
      billDate: '2026-12-01',
    });
    vault = saved.vault;
    assert.equal(vault.stockItems[0].quantity, 8);

    vault = applyDeleteBillDocument(vault, saved.billId);
    assert.equal(vault.stockItems[0].quantity, 8);
  });

  it('is a no-op for an unknown bill id', () => {
    const vault = createInitialGuestVault();
    const next = applyDeleteBillDocument(vault, 'bill_does_not_exist');
    assert.equal(next, vault);
  });
});

describe('P0 data integrity: transaction delete cleans linked cashbook', () => {
  it('removes the Galla entry created with the transaction', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;
    const acc = applyCreateAccount(vault, {
      businessId: bizId,
      kind: 'customer',
      name: 'Ramesh',
    });
    vault = acc.vault;

    const tx = applyAddTransactionAtomic(vault, {
      businessId: bizId,
      existingAccount: acc.created,
      customerName: 'Ramesh',
      direction: 'received',
      amount: 500,
      note: 'Vasooli',
      syncToGalla: { mode: 'cash' },
    });
    vault = tx.vault;

    assert.equal(vault.cashbookEntries.length, 1);
    assert.equal(vault.cashbookEntries[0].linkedRefId, tx.txId);

    vault = applyDeleteTransactionAtomic(vault, { tx: tx.tx, account: tx.account });

    assert.equal(vault.transactions.length, 0);
    assert.equal(vault.cashbookEntries.length, 0, 'linked Galla entry must be removed');
  });

  it('leaves unrelated cashbook entries alone', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;
    const acc = applyCreateAccount(vault, { businessId: bizId, kind: 'customer', name: 'Sita' });
    vault = acc.vault;

    const tx = applyAddTransactionAtomic(vault, {
      businessId: bizId,
      existingAccount: acc.created,
      customerName: 'Sita',
      direction: 'given',
      amount: 200,
      syncToGalla: { mode: 'cash' },
    });
    vault = tx.vault;

    // A manual cashbook entry with no link to the transaction.
    vault = {
      ...vault,
      cashbookEntries: [
        {
          id: 'cb_manual',
          ownerId: 'guest',
          businessId: bizId,
          entryType: 'inflow',
          mode: 'cash',
          category: 'Other',
          amount: 50,
          note: 'Manual',
          entryDate: '2026-12-01',
        },
        ...vault.cashbookEntries,
      ],
    };

    vault = applyDeleteTransactionAtomic(vault, { tx: tx.tx, account: tx.account });

    assert.equal(vault.cashbookEntries.length, 1);
    assert.equal(vault.cashbookEntries[0].id, 'cb_manual');
  });
});

describe('P0 data integrity: quote conversion matches by stockItemId', () => {
  it('deducts the item referenced by stockItemId, not a same-named sibling', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;

    const first = seedStock(vault, bizId, 'Atta', 10);
    vault = first.vault;
    const second = seedStock(vault, bizId, 'Atta', 50);
    vault = second.vault;

    const quote: BillDocument = {
      id: 'quote_1',
      ownerId: 'guest',
      businessId: bizId,
      docType: 'quote',
      billNumber: 'Q-9',
      customerName: 'Mohan',
      customerPhone: '',
      items: [{ name: 'Atta', qty: 5, rate: 100, gstRate: 0, stockItemId: second.itemId }],
      subtotal: 500,
      totalGst: 0,
      totalAmount: 500,
      templateId: 'classic',
      notes: '',
      billDate: '2026-12-01',
    };
    vault = { ...vault, bills: [quote, ...vault.bills] };

    const conv = applyConvertQuoteToBill(vault, { quote, newBillNumber: 'INV-9' });
    vault = conv.vault;

    const byId = (id: string) => vault.stockItems.find((s) => s.id === id)!;
    assert.equal(byId(second.itemId).quantity, 45, 'the referenced item is deducted');
    assert.equal(byId(first.itemId).quantity, 10, 'the same-named sibling is untouched');
    assert.equal(conv.deductedCount, 1);
  });
});

describe('P0 data integrity: account summary tolerates missing billDate', () => {
  it('does not throw and keeps the balance correct with an empty billDate', () => {
    let vault = createInitialGuestVault();
    const bizId = vault.businesses[0].id;
    const acc = applyCreateAccount(vault, { businessId: bizId, kind: 'customer', name: 'Gopal' });
    vault = acc.vault;

    const tx = applyAddTransactionAtomic(vault, {
      businessId: bizId,
      existingAccount: acc.created,
      customerName: 'Gopal',
      direction: 'given',
      amount: 300,
    });
    vault = tx.vault;

    const broken: LedgerTransaction = { ...tx.tx, billDate: '' };
    vault = { ...vault, transactions: [broken] };

    // Deleting forces a full recalculation over the malformed row.
    vault = applyDeleteTransactionAtomic(vault, { tx: broken, account: tx.account });
    assert.equal(vault.accounts[0].balance, 0);
  });
});

describe('P0 data integrity: interest days respect received payments', () => {
  const account = {
    id: 'acc_1',
    ownerId: 'guest',
    businessId: 'b1',
    kind: 'customer' as const,
    name: 'Ramesh',
    phone: '',
    dueDate: '',
    balance: 0,
    lastNote: '',
    lastActivityAt: '2026-01-01T00:00:00.000Z',
  };

  const tx = (id: string, direction: 'given' | 'received', amount: number, billDate: string) => ({
    id,
    ownerId: 'guest',
    businessId: 'b1',
    accountId: 'acc_1',
    direction,
    amount,
    note: '',
    billDate,
    voiceRaw: '',
    billImage: '',
  });

  it('counts from the oldest credit when nothing is paid back', () => {
    const days = estimateInterestDaysForParty(
      account,
      [tx('t1', 'given', 1000, '2026-11-01')],
      '2026-12-01'
    );
    assert.equal(days, 30);
  });

  it('skips a fully settled old credit and counts from the next one', () => {
    const days = estimateInterestDaysForParty(
      account,
      [
        tx('t1', 'given', 1000, '2026-01-01'),
        tx('t2', 'received', 1000, '2026-02-01'),
        tx('t3', 'given', 500, '2026-11-21'),
      ],
      '2026-12-01'
    );
    assert.equal(days, 10, 'interest runs from the still-unsettled credit, not the settled one');
  });

  it('returns 0 days when everything has been paid back', () => {
    const days = estimateInterestDaysForParty(
      account,
      [tx('t1', 'given', 1000, '2026-01-01'), tx('t2', 'received', 1000, '2026-02-01')],
      '2026-12-01'
    );
    assert.equal(days, 0);
  });
});
