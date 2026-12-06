import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TEST_CASES,
  amountToHinglishWords,
  parseAgricultureVoicePhrase,
  parseHinglishEntry,
  parseVoiceCommand,
} from './bolbahi-parser';
import {
  formatExactINR,
  formatINR,
  formatINRCompact,
  getLocalDateKey,
  isValidGstNumber,
  isValidIndianMobile,
  isValidUpiId,
  sanitizeAmountInput,
} from './i18n';
import {
  computeCustomerTrustScore,
  computeDailyGallaPulse,
  computeNetCashflowSummary,
} from './ucred-intelligence';
import type { BillDocument, CashbookEntry, LedgerAccount, LedgerTransaction, StockItem } from './types';

test('contains at least 60 test phrases', () => {
  assert.equal(TEST_CASES.length, 60);
});

test('all 60 Hinglish, Devanagari, and digit phrases parse accurately', () => {
  let passCount = 0;
  const failures: string[] = [];

  for (let i = 0; i < TEST_CASES.length; i++) {
    const tc = TEST_CASES[i];
    const actual = parseHinglishEntry(tc.input);
    const ok = actual.name === tc.name && actual.amount === tc.amount && actual.type === tc.type;
    if (ok) {
      passCount++;
    } else {
      failures.push(
        `#${i + 1} "${tc.input}": expected (${tc.name}, ${tc.amount}, ${tc.type}) got (${actual.name}, ${actual.amount}, ${actual.type})`
      );
    }
  }

  assert.equal(failures.length, 0, `Parser failures:\n${failures.join('\n')}`);
  assert.equal(passCount, 60);
});

test('amountToHinglishWords formats read-back cleanly', () => {
  assert.equal(amountToHinglishWords(2000), 'do hazaar');
  assert.equal(amountToHinglishWords(150), 'ek sau pachaas');
  assert.equal(amountToHinglishWords(250000), 'do lakh pachaas hazaar');
});

test('parseVoiceCommand handles balance queries, daily summary, and multi-entry batches', () => {
  const bal1 = parseVoiceCommand('Ramesh ka hisaab batao');
  assert.equal(bal1.intent, 'balance_query');
  if (bal1.intent === 'balance_query') assert.equal(bal1.customerName, 'Ramesh');

  const bal2 = parseVoiceCommand('सुरेश का कितना बाकी है');
  assert.equal(bal2.intent, 'balance_query');
  if (bal2.intent === 'balance_query') assert.equal(bal2.customerName, 'Suresh');

  const sum1 = parseVoiceCommand('Aaj ka hisaab batao');
  assert.equal(sum1.intent, 'daily_summary');

  const batch = parseVoiceCommand('Ramesh 500 udhaar aur Suresh se 300 mila');
  assert.equal(batch.intent, 'entries');
  if (batch.intent === 'entries') {
    assert.equal(batch.entries.length, 2);
    assert.equal(batch.entries[0].name, 'Ramesh');
    assert.equal(batch.entries[0].amount, 500);
    assert.equal(batch.entries[0].type, 'credit');
    assert.equal(batch.entries[1].name, 'Suresh');
    assert.equal(batch.entries[1].amount, 300);
    assert.equal(batch.entries[1].type, 'debit');
  }

  const compoundSingle = parseVoiceCommand('Anita ke teen hazar aur char sau bakaya');
  assert.equal(compoundSingle.intent, 'entries');
  if (compoundSingle.intent === 'entries') {
    assert.equal(compoundSingle.entries.length, 1);
    assert.equal(compoundSingle.entries[0].amount, 3400);
  }

  const engGave = parseVoiceCommand('Gave 500 to Naitik');
  assert.equal(engGave.intent, 'entries');
  if (engGave.intent === 'entries') {
    assert.equal(engGave.entries[0].name, 'Naitik');
    assert.equal(engGave.entries[0].amount, 500);
    assert.equal(engGave.entries[0].type, 'credit');
  }

  const engGot = parseVoiceCommand('Got 1200 from Rahul');
  assert.equal(engGot.intent, 'entries');
  if (engGot.intent === 'entries') {
    assert.equal(engGot.entries[0].name, 'Rahul');
    assert.equal(engGot.entries[0].amount, 1200);
    assert.equal(engGot.entries[0].type, 'debit');
  }

  const engInterest = parseVoiceCommand('Gave 10000 to Naitik at 2 percent interest');
  assert.equal(engInterest.intent, 'interest_loan');
  if (engInterest.intent === 'interest_loan') {
    assert.equal(engInterest.loan.personName, 'Naitik');
    assert.equal(engInterest.loan.principal, 10000);
    assert.equal(engInterest.loan.ratePct, 2);
    assert.equal(engInterest.loan.direction, 'given');
  }
});

test('parser handles honorifics, currency punctuation, lakh fractions, and item notes', () => {
  const honorific = parseHinglishEntry('Ramesh bhai ko 500/- udhaar');
  assert.equal(honorific.name, 'Ramesh');
  assert.equal(honorific.amount, 500);
  assert.equal(honorific.type, 'credit');

  const savaLakh = parseHinglishEntry('Suresh sava lakh udhaar');
  assert.equal(savaLakh.name, 'Suresh');
  assert.equal(savaLakh.amount, 125000);

  const dedhLakh = parseHinglishEntry('Mohan se dedh lakh jama');
  assert.equal(dedhLakh.name, 'Mohan');
  assert.equal(dedhLakh.amount, 150000);
  assert.equal(dedhLakh.type, 'debit');

  const withNote = parseHinglishEntry('Ramesh 500 udhaar atta chawal ke');
  assert.equal(withNote.name, 'Ramesh');
  assert.equal(withNote.amount, 500);
  assert.equal(withNote.note, 'Atta Chawal');
});

test('local date key and validators behave accurately', () => {
  assert.match(getLocalDateKey(new Date(2025, 0, 5, 0, 15, 0)), /^2025-01-05$/);
  assert.equal(isValidUpiId('shop@okaxis'), true);
  assert.equal(isValidUpiId('invalid-upi'), false);
  assert.equal(isValidGstNumber('27AABCU9603R1ZM'), true);
  assert.equal(isValidGstNumber('INVALID123'), false);
  assert.equal(isValidIndianMobile('9876543210'), true);
  assert.equal(isValidIndianMobile('12345'), false);
});

test('computeCustomerTrustScore scores reliable vs overdue defaulters accurately', () => {
  const today = '2025-05-15';
  const reliableAcc: LedgerAccount = {
    id: 'acc_1',
    ownerId: 'u1',
    businessId: 'b1',
    kind: 'customer',
    name: 'Ramesh',
    phone: '9876543210',
    dueDate: '2025-05-20',
    balance: 200,
    lastNote: 'Paid part',
    lastActivityAt: '2025-05-14T10:00:00Z',
  };
  const reliableTxs: LedgerTransaction[] = [
    {
      id: 't1',
      ownerId: 'u1',
      businessId: 'b1',
      accountId: 'acc_1',
      direction: 'given',
      amount: 1000,
      note: 'Ration',
      billDate: '2025-05-10T10:00:00Z',
      voiceRaw: '',
      billImage: '',
    },
    {
      id: 't2',
      ownerId: 'u1',
      businessId: 'b1',
      accountId: 'acc_1',
      direction: 'received',
      amount: 800,
      note: 'UPI',
      billDate: '2025-05-14T10:00:00Z',
      voiceRaw: '',
      billImage: '',
    },
  ];
  const reliableTrust = computeCustomerTrustScore(reliableAcc, reliableTxs, today);
  assert.equal(reliableTrust.band, 'reliable');
  assert.ok(reliableTrust.score >= 80);
  assert.equal(reliableTrust.overdueDays, 0);

  const riskyAcc: LedgerAccount = {
    id: 'acc_2',
    ownerId: 'u1',
    businessId: 'b1',
    kind: 'customer',
    name: 'Vikram',
    phone: '9876500000',
    dueDate: '2025-04-25',
    promiseDate: '2025-05-10',
    creditLimit: 5000,
    balance: 6200,
    lastNote: 'Credit',
    lastActivityAt: '2025-04-20T10:00:00Z',
  };
  const riskyTxs: LedgerTransaction[] = [
    {
      id: 't3',
      ownerId: 'u1',
      businessId: 'b1',
      accountId: 'acc_2',
      direction: 'given',
      amount: 6200,
      note: 'Stock',
      billDate: '2025-04-20T10:00:00Z',
      voiceRaw: '',
      billImage: '',
    },
  ];
  const riskyTrust = computeCustomerTrustScore(riskyAcc, riskyTxs, today);
  assert.equal(riskyTrust.band, 'high-risk');
  assert.ok(riskyTrust.score < 50);
  assert.equal(riskyTrust.overdueDays, 20);
  assert.equal(riskyTrust.suggestedTone, 'urgent');
  assert.ok(riskyTrust.priorityScore > reliableTrust.priorityScore);
});

test('computeDailyGallaPulse aggregates cash drawer, UPI, and stock profit margins', () => {
  const today = '2025-05-15';
  const cashbook: CashbookEntry[] = [
    {
      id: 'cb1',
      ownerId: 'u1',
      businessId: 'b1',
      entryType: 'inflow',
      mode: 'cash',
      category: 'Opening',
      amount: 2000,
      note: 'Opening drawer',
      entryDate: '2025-05-15T08:00:00Z',
    },
    {
      id: 'cb2',
      ownerId: 'u1',
      businessId: 'b1',
      entryType: 'inflow',
      mode: 'upi',
      category: 'Vasooli',
      amount: 1500,
      note: 'Ramesh UPI',
      entryDate: '2025-05-15T11:00:00Z',
    },
    {
      id: 'cb3',
      ownerId: 'u1',
      businessId: 'b1',
      entryType: 'outflow',
      mode: 'cash',
      category: 'Expense',
      amount: 350,
      note: 'Chai & Transport',
      entryDate: '2025-05-15T13:00:00Z',
    },
  ];
  const stockItems: StockItem[] = [
    {
      id: 'stk1',
      ownerId: 'u1',
      businessId: 'b1',
      name: 'Toor Dal',
      unit: 'kg',
      salePrice: 165,
      purchasePrice: 140,
      quantity: 20,
      lowStockThreshold: 5,
    },
  ];
  const bills: BillDocument[] = [
    {
      id: 'bill1',
      ownerId: 'u1',
      businessId: 'b1',
      docType: 'bill',
      billNumber: 'INV-001',
      customerName: 'Suresh',
      customerPhone: '',
      items: [{ name: 'Toor Dal', qty: 20, rate: 165, gstRate: 0, stockItemId: 'stk1' }],
      subtotal: 3300,
      totalGst: 0,
      totalAmount: 3300,
      paymentStatus: 'paid',
      templateId: 'gst-color',
      notes: '',
      billDate: '2025-05-15T14:00:00Z',
    },
  ];

  const pulse = computeDailyGallaPulse({
    todayStr: today,
    cashbookEntries: cashbook,
    transactions: [],
    bills,
    stockItems,
  });

  assert.equal(pulse.cashDrawerBalance, 1650);
  assert.equal(pulse.upiBankBalance, 1500);
  assert.equal(pulse.totalLiquidBalance, 3150);
  assert.equal(pulse.todayExpenses, 350);
  // 20 * (165 - 140) = 500 margin - 350 expense = 150 profit
  assert.equal(pulse.estimatedDailyProfit, 150);
});

test('Ucred Royal Indigo palette satisfies WCAG AA contrast and Zod phone/OTP validation', async () => {
  const { verifyPaletteContrast, indianMobileSchema, otpCodeSchema } = await import('./design-system');
  const contrast = verifyPaletteContrast();
  assert.ok(contrast.lightBodyRatio >= 12, `Light body contrast too low: ${contrast.lightBodyRatio}`);
  assert.ok(contrast.lightBrandRatio >= 7, `Light brand contrast too low: ${contrast.lightBrandRatio}`);
  assert.ok(contrast.lightAccentRatio >= 7, `Light accent contrast too low: ${contrast.lightAccentRatio}`);
  assert.ok(contrast.darkBodyRatio >= 12, `Dark body contrast too low: ${contrast.darkBodyRatio}`);
  assert.ok(contrast.darkBrandRatio >= 4.5, `Dark brand contrast too low: ${contrast.darkBrandRatio}`);
  assert.ok(contrast.darkAccentRatio >= 4.5, `Dark accent contrast too low: ${contrast.darkAccentRatio}`);

  assert.equal(indianMobileSchema.safeParse('9876543210').success, true);
  assert.equal(indianMobileSchema.safeParse('1234567890').success, false);
  assert.equal(otpCodeSchema.safeParse('482910').success, true);
  assert.equal(otpCodeSchema.safeParse('4829').success, false);
});

test('computeNetCashflowSummary calculates receivable, payable, net cashflow, and ratio shares', () => {
  const sample: LedgerAccount[] = [
    {
      id: 'a1',
      ownerId: 'u1',
      businessId: 'b1',
      kind: 'customer',
      name: 'Ramesh',
      phone: '9876543210',
      dueDate: '',
      balance: 3000,
      lastNote: '',
      lastActivityAt: '',
    },
    {
      id: 'a2',
      ownerId: 'u1',
      businessId: 'b1',
      kind: 'supplier',
      name: 'Gupta Traders',
      phone: '',
      dueDate: '',
      balance: -1000,
      lastNote: '',
      lastActivityAt: '',
    },
  ];
  const summary = computeNetCashflowSummary(sample);
  assert.equal(summary.totalReceivable, 3000);
  assert.equal(summary.totalPayable, 1000);
  assert.equal(summary.netCashflow, 2000);
  assert.equal(summary.receivableSharePct, 75);
  assert.equal(summary.payableSharePct, 25);

  const emptySummary = computeNetCashflowSummary([]);
  assert.equal(emptySummary.netCashflow, 0);
  assert.equal(emptySummary.receivableSharePct, 50);
  assert.equal(emptySummary.payableSharePct, 50);
});

test('formatINRCompact formats amounts in lakhs, crores, and thousands per Master Plan 2.0', () => {
  assert.equal(formatINRCompact(450), '₹450');
  assert.equal(formatINRCompact(12500), '₹12.5K');
  assert.equal(formatINRCompact(125000), '₹1.25L');
  assert.equal(formatINRCompact(10000000), '₹1Cr');
});

test('large numbers never emit scientific notation (6e+11 / 6e+21 / NaN / Infinity)', () => {
  assert.equal(formatINR(600_000_000_000), '₹60,000Cr');
  assert.equal(formatINRCompact(600_000_000_000), '₹60,000Cr');
  assert.equal(formatExactINR(600_000_000_000, 0), '₹6,00,00,00,00,000');

  for (const val of [6e11, 6e15, 6e21, 6e28, -6e21, 1.5e18]) {
    for (const out of [formatINR(val), formatINRCompact(val), formatExactINR(val)]) {
      assert.equal(out.includes('e+'), false, `Unexpected scientific notation in ${out}`);
      assert.equal(out.includes('e-'), false, `Unexpected scientific notation in ${out}`);
      assert.equal(out.includes('NaN'), false);
      assert.equal(out.includes('Infinity'), false);
    }
  }

  assert.equal(formatINR(Number.NaN), '₹0');
  assert.equal(formatINR(Number.POSITIVE_INFINITY), '₹0');
  assert.equal(formatINRCompact(Number.NaN), '₹0');
  assert.equal(formatExactINR(Number.POSITIVE_INFINITY), '₹0');

  assert.equal(sanitizeAmountInput('6e11'), '611');
  assert.equal(sanitizeAmountInput('123456789012345.678'), '123456789012.67');
  assert.equal(sanitizeAmountInput('-500.5'), '500.5');
});

test('parseAgricultureVoicePhrase parses fertilizer credit, labour work, advance, and harvest sale', () => {
  const urea = parseAgricultureVoicePhrase(
    '4 bags urea 1100 for Wheat on credit from Sharma Krishi Kendra'
  );
  assert.ok(urea && urea.kind === 'expense');
  if (urea && urea.kind === 'expense') {
    assert.equal(urea.category, 'fertilizer');
    assert.equal(urea.amount, 1100);
    assert.equal(urea.cropName, 'Wheat');
    assert.equal(urea.quantityNote, '4 Bags Urea');
    assert.equal(urea.paymentMode, 'dealer_credit');
    assert.equal(urea.dealerName, 'Sharma Krishi Kendra');
  }

  const labour = parseAgricultureVoicePhrase('Ramesh 1 day work on Wheat 400');
  assert.ok(labour && labour.kind === 'labour');
  if (labour && labour.kind === 'labour') {
    assert.equal(labour.workerName, 'Ramesh');
    assert.equal(labour.daysWorked, 1);
    assert.equal(labour.cropName, 'Wheat');
    assert.equal(labour.amount, 400);
  }

  const adv = parseAgricultureVoicePhrase('Gave 500 advance to Ramesh');
  assert.ok(adv && adv.kind === 'worker_advance');
  if (adv && adv.kind === 'worker_advance') {
    assert.equal(adv.workerName, 'Ramesh');
    assert.equal(adv.amount, 500);
  }

  const sale = parseAgricultureVoicePhrase('Sold 20 quintal Wheat at 2400');
  assert.ok(sale && sale.kind === 'sale');
  if (sale && sale.kind === 'sale') {
    assert.equal(sale.qty, 20);
    assert.equal(sale.unit, 'Quintal');
    assert.equal(sale.cropName, 'Wheat');
    assert.equal(sale.ratePerUnit, 2400);
    assert.equal(sale.netAmount, 48000);
    assert.equal(sale.paymentMode, 'cash');
  }

  const saleCredit = parseVoiceCommand('Sold 15 bags Soybean at 2200 to Patel Traders on credit', {
    mode: 'agriculture',
  });
  assert.equal(saleCredit.intent, 'agriculture_entry');
  if (saleCredit.intent === 'agriculture_entry' && saleCredit.agri.kind === 'sale') {
    assert.equal(saleCredit.agri.unit, 'Bags');
    assert.equal(saleCredit.agri.cropName, 'Soybean');
    assert.equal(saleCredit.agri.netAmount, 33000);
    assert.equal(saleCredit.agri.paymentMode, 'vyapari_credit');
    assert.equal(saleCredit.agri.buyerName, 'Patel Traders');
  }

  // Hinglish Agriculture voice commands
  const hinglishUrea = parseAgricultureVoicePhrase(
    'Gehu mein 2 bori Urea dala 600 rupaye ka udhaar Sharma ji se'
  );
  assert.ok(hinglishUrea && hinglishUrea.kind === 'expense');
  if (hinglishUrea && hinglishUrea.kind === 'expense') {
    assert.equal(hinglishUrea.cropName, 'Wheat');
    assert.equal(hinglishUrea.category, 'fertilizer');
    assert.equal(hinglishUrea.amount, 600);
    assert.equal(hinglishUrea.paymentMode, 'dealer_credit');
    assert.equal(hinglishUrea.dealerName, 'Sharma Ji');
  }

  const hinglishAdv = parseAgricultureVoicePhrase('Ramesh ko 500 advance diya');
  assert.ok(hinglishAdv && hinglishAdv.kind === 'worker_advance');
  if (hinglishAdv && hinglishAdv.kind === 'worker_advance') {
    assert.equal(hinglishAdv.workerName, 'Ramesh');
    assert.equal(hinglishAdv.amount, 500);
  }

  const hinglishCrew = parseAgricultureVoicePhrase(
    'Aaj 3 majdoor soyabean katai mein lage 400 ke hisaab se'
  );
  assert.ok(hinglishCrew && hinglishCrew.kind === 'labour');
  if (hinglishCrew && hinglishCrew.kind === 'labour') {
    assert.equal(hinglishCrew.workerName, '');
    assert.equal(hinglishCrew.workerCount, 3);
    assert.equal(hinglishCrew.cropName, 'Soybean');
    assert.equal(hinglishCrew.amount, 1200);
  }

  const hinglishSale = parseAgricultureVoicePhrase(
    '20 quintal gehu becha 2400 ke bhav se mandi mein'
  );
  assert.ok(hinglishSale && hinglishSale.kind === 'sale');
  if (hinglishSale && hinglishSale.kind === 'sale') {
    assert.equal(hinglishSale.cropName, 'Wheat');
    assert.equal(hinglishSale.qty, 20);
    assert.equal(hinglishSale.unit, 'Quintal');
    assert.equal(hinglishSale.ratePerUnit, 2400);
    assert.equal(hinglishSale.netAmount, 48000);
    assert.equal(hinglishSale.paymentMode, 'cash');
  }

  const compoundInputs = parseAgricultureVoicePhrase('Gehu mein Urea aur Dawa dala 800');
  assert.ok(compoundInputs && compoundInputs.kind === 'expense');
  if (compoundInputs && compoundInputs.kind === 'expense') {
    assert.equal(compoundInputs.cropName, 'Wheat');
    assert.equal(compoundInputs.amount, 800);
    assert.equal(compoundInputs.quantityNote, 'Fertilizer/Urea + Pesticide/Dawa');
  }
});

test('parser handles percentage and flat discount clauses without polluting party name', () => {
  const pctDisc = parseHinglishEntry('Ramesh 2000 me se 10% chhod kar udhaar');
  assert.equal(pctDisc.name, 'Ramesh');
  assert.equal(pctDisc.grossAmount, 2000);
  assert.equal(pctDisc.discountPct, 10);
  assert.equal(pctDisc.discountAmount, 200);
  assert.equal(pctDisc.amount, 1800);
  assert.equal(pctDisc.type, 'credit');

  const flatDisc = parseHinglishEntry('Ramesh se 5000 me 200 chhod kar mila');
  assert.equal(flatDisc.name, 'Ramesh');
  assert.equal(flatDisc.grossAmount, 5000);
  assert.equal(flatDisc.discountAmount, 200);
  assert.equal(flatDisc.amount, 4800);
  assert.equal(flatDisc.type, 'debit');

  const devFraction = parseHinglishEntry('अमित को साढ़े तीन हज़ार उधार');
  assert.equal(devFraction.name, 'Amit');
  assert.equal(devFraction.amount, 3500);
  assert.equal(devFraction.type, 'credit');
});




