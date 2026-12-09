import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBataidariPdfBase64,
  buildCompleteBahiPdfBase64,
  buildInterestStatementPdfBase64,
  buildLegalDemandNoticePdfBase64,
  buildPartyLedgerPdfBase64,
  buildPromissoryNotePdfBase64,
} from './pdf-statement';
import type { InterestLoan } from './interest-store';
import type { Business, LedgerAccount, LedgerTransaction } from './types';

function decodePdfPrefix(base64: string): string {
  return Buffer.from(base64, 'base64').toString('utf8');
}

describe('Standard PDF Statement Generator', () => {
  const biz: Business = {
    id: 'biz_1',
    ownerId: 'owner_1',
    name: 'Patel Krishi Kendra',
    phone: '9876543210',
    gstNumber: '',
    businessType: 'agriculture',
    category: 'mandi',
    address: '',
    email: '',
    about: '',
    upiId: 'patel@upi',
    createdAt: '2026-01-01T00:00:00Z',
  };

  it('produces valid binary %PDF- documents for Party Ledger with Opening B/F', () => {
    const acc: LedgerAccount = {
      id: 'a1',
      ownerId: 'owner_1',
      businessId: 'biz_1',
      kind: 'customer',
      name: 'Mohan Sharma',
      phone: '9826012345',
      balance: 2500,
      dueDate: '',
      creditLimit: 0,
      lastActivityAt: '2026-05-01',
      lastNote: 'Seeds',
      createdAt: '2025-05-01',
    };
    const txs: LedgerTransaction[] = [
      {
        id: 't1',
        ownerId: 'owner_1',
        accountId: 'a1',
        businessId: 'biz_1',
        direction: 'given',
        amount: 1500,
        note: 'Urea bags',
        billDate: '2026-05-01',
        voiceRaw: '',
        billImage: '',
        createdAt: '2026-05-01T10:00:00Z',
      },
    ];
    const b64 = buildPartyLedgerPdfBase64({
      business: biz,
      account: acc,
      transactions: txs,
      fyLabel: 'FY 2026-27',
      openingBalance: 1000,
      generatedDate: '2026-12-05',
    });
    assert.ok(b64.length > 500);
    const decoded = decodePdfPrefix(b64);
    assert.ok(decoded.startsWith('%PDF-'));
    assert.ok(decoded.includes('Mohan Sharma'));
    assert.ok(decoded.includes('patel@upi'));
  });

  it('produces valid binary %PDF- documents for Byaj Khata (Borrow vs Lend + Compound slices)', () => {
    const loan: InterestLoan = {
      id: 'l1',
      businessId: 'biz_1',
      personName: 'Suresh Tiwari',
      direction: 'taken',
      principal: 50000,
      currentPrincipal: 50000,
      ratePct: 2,
      ratePeriod: 'month',
      interestType: 'compound',
      compoundFrequency: 'half-yearly',
      startDate: '2026-01-01',
      isPaused: false,
      payments: [],
      principalAdditions: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const b64 = buildInterestStatementPdfBase64({
      businessName: biz.name,
      upiId: biz.upiId,
      loans: [loan],
      fyLabel: 'FY 2026-27',
      refDateIso: '2026-12-05',
    });
    assert.ok(b64.length > 500);
    const decoded = decodePdfPrefix(b64);
    assert.ok(decoded.startsWith('%PDF-'));
    assert.ok(decoded.includes('Suresh Tiwari'));
    assert.ok(decoded.includes('BORROWED'));
  });

  it('produces valid Complete Unified Bahi PDF without truncation across 220 accounts', () => {
    const manyAccounts: LedgerAccount[] = Array.from({ length: 220 }, (_, i) => ({
      id: `acc_${i + 1}`,
      ownerId: 'owner_1',
      businessId: 'biz_1',
      kind: i % 5 === 0 ? 'supplier' : 'customer',
      name: `Party Number ${i + 1}`,
      phone: '9876543210',
      balance: (i + 1) * 100,
      dueDate: '',
      creditLimit: 0,
      lastActivityAt: '2026-10-01',
      lastNote: '',
      createdAt: '2026-01-01',
    }));

    const b64 = buildCompleteBahiPdfBase64({
      business: biz,
      accounts: manyAccounts,
      loans: [],
      crops: [],
      expenses: [],
      sales: [],
      workers: [],
      workerEntries: [],
      fyLabel: 'FY 2026-27',
      generatedDate: '2026-12-05',
    });
    const decoded = decodePdfPrefix(b64);
    assert.ok(decoded.startsWith('%PDF-'));
    assert.ok(decoded.includes('Party Number 220'));
    assert.ok(decoded.includes('Page 6 of ') || decoded.includes('Page 5 of '));
  });

  it('generates Iqrarnama Promissory Note, Formal Legal Demand Notice, and Bataidari Split PDFs', () => {
    const loan: InterestLoan = {
      id: 'l2',
      businessId: 'biz_1',
      personName: 'Vikram Singh',
      direction: 'given',
      principal: 100000,
      currentPrincipal: 100000,
      ratePct: 2,
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: '2026-06-01',
      girviCollateral: {
        itemType: 'Gold Chain',
        description: '22K Gold 20g',
        weightGrams: 20,
        estimatedValue: 140000,
      },
      isPaused: false,
      payments: [],
      principalAdditions: [],
      createdAt: '2026-06-01T00:00:00Z',
      updatedAt: '2026-06-01T00:00:00Z',
    };

    const notePdf = decodePdfPrefix(
      buildPromissoryNotePdfBase64({
        businessName: biz.name,
        loan,
        generatedDate: '2026-12-05',
      })
    );
    assert.ok(notePdf.startsWith('%PDF-'));
    assert.ok(notePdf.includes('IQRARNAMA'));
    assert.ok(notePdf.includes('Gold Chain'));

    const noticePdf = decodePdfPrefix(
      buildLegalDemandNoticePdfBase64({
        senderBusinessName: biz.name,
        recipientName: 'Vikram Singh',
        principalOrInvoiceDue: 100000,
        interestDue: 12000,
        totalDue: 112000,
        referenceSummary: 'Loan dated 2026-06-01',
        generatedDate: '2026-12-05',
      })
    );
    assert.ok(noticePdf.startsWith('%PDF-'));
    assert.ok(noticePdf.includes('FORMAL PAYMENT DEMAND NOTICE'));
    assert.ok(noticePdf.includes('Section 138'));

    const bataidariPdf = decodePdfPrefix(
      buildBataidariPdfBase64({
        farmName: biz.name,
        crop: {
          id: 'crop_1',
          businessId: 'biz_1',
          name: 'Soybean',
          area: 5,
          areaUnit: 'Bigha',
          status: 'active',
          partnerSplit: {
            enabled: true,
            model: 'full_share',
            partnerName: 'Hariram',
            ownerPct: 50,
            partnerPct: 50,
          },
          createdAt: '2026-06-01T00:00:00Z',
          updatedAt: '2026-06-01T00:00:00Z',
        },
        expenses: [],
        sales: [],
        workerEntries: [],
        generatedDate: '2026-12-05',
      })
    );
    assert.ok(bataidariPdf.startsWith('%PDF-'));
    assert.ok(bataidariPdf.includes('BATAIDARI'));
    assert.ok(bataidariPdf.includes('Hariram'));
  });

  it('filters Byaj Khata PDF by custom fromDate..toDate range and renders Paid Interest and Prin/Int split rows', () => {
    const olderSettledLoan: InterestLoan = {
      id: 'l_old',
      businessId: 'biz_1',
      personName: 'Excluded Early Settled',
      direction: 'given',
      principal: 10000,
      currentPrincipal: 0,
      ratePct: 2,
      ratePeriod: 'month',
      interestType: 'simple',
      startDate: '2025-01-01',
      settledAt: '2025-12-31',
      isPaused: false,
      payments: [],
      principalAdditions: [],
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-12-31T00:00:00Z',
    };

    const rangedLoan: InterestLoan = {
      id: 'l_range',
      businessId: 'biz_1',
      personName: 'Gopal Verma',
      direction: 'given',
      principal: 20000,
      currentPrincipal: 18800,
      ratePct: 2,
      ratePeriod: 'month',
      interestType: 'simple',
      dayCountConvention: 'mahajani_30',
      startDate: '2026-01-01',
      isPaused: false,
      payments: [
        {
          id: 'pay_range_1',
          loanId: 'l_range',
          paymentDate: '2026-04-01', // 3m int = 1200; paid 2400 => Prin 1200 + Int 1200
          amount: 2400,
          allocation: 'interest-first',
          interestDeducted: 1200,
          principalDeducted: 1200,
          createdAt: '2026-04-01T00:00:00Z',
        },
      ],
      principalAdditions: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-04-01T00:00:00Z',
    };

    const decoded = decodePdfPrefix(
      buildInterestStatementPdfBase64({
        businessName: biz.name,
        loans: [olderSettledLoan, rangedLoan],
        fyLabel: 'FY 2026-27',
        refDateIso: '2026-06-30',
        fromDate: '2026-04-01',
        toDate: '2026-06-30',
      })
    );
    assert.ok(decoded.startsWith('%PDF-'));
    assert.ok(decoded.includes('2026-04-01 to 2026-06-30'));
    assert.ok(decoded.includes('Gopal Verma'));
    assert.ok(decoded.includes('Paid Interest'));
    assert.ok(decoded.includes('Prin Rs.'));
    assert.ok(!decoded.includes('Excluded Early Settled'));
  });
});

