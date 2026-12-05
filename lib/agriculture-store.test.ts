import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  addAgriDocRecord,
  addAgriInputBatch,
  addAgriMachineLog,
  addCropExpenseWithWorkerSync,
  addCropSale,
  addDaysIso,
  archiveAgriCrop,
  assignMiscLabourToWorker,
  buildBataidarHisaabSlip,
  buildHarvestStockDelta,
  buildWorkerWhatsAppSlip,
  clearMemoryAgriStateForTests,
  computeCropSummary,
  computeFarmSummary,
  computeKantaNetWeight,
  computeMandiSaleCharges,
  computeMiscLabourSummary,
  computeWorkerSummary,
  createAgriCrop,
  deleteCropExpenseWithSync,
  deleteWorkerEntry,
  ensureGeneralFarmCrop,
  getExpiringInputBatches,
  loadAgriState,
  logBulkDailyAttendance,
  markReminderDone,
  recordWorkerAdvance,
  recordWorkerWorkDirect,
  restoreAgriCrop,
  settleWorkerAmount,
  settleWorkerHisaab,
  snoozeReminderDays,
  updateCropExpense,
  updateWorkerEntry,
  upsertAgriWorker,
  upsertMandiRate,
} from './agriculture-store';

describe('Agriculture & Farming Store', () => {
  const BIZ = 'biz_agri_test';

  beforeEach(() => {
    clearMemoryAgriStateForTests();
  });

  it('tracks crop expenses, 15-day pesticide spray reminder, harvest sale deductions, and partner split', () => {
    const wheat = createAgriCrop({
      businessId: BIZ,
      name: 'Wheat',
      area: 5,
      areaUnit: 'Bigha',
      partnerSplit: {
        enabled: true,
        partnerName: 'Suresh',
        ownerPct: 50,
        partnerPct: 50,
      },
    });

    addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: wheat.id,
      category: 'fertilizer',
      amount: 1100,
      date: '2026-10-01',
      quantityNote: '4 Bags Urea',
      paymentMode: 'dealer_credit',
      dealerName: 'Sharma Krishi Kendra',
    });

    const pest = addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: wheat.id,
      category: 'pesticide',
      amount: 900,
      date: '2026-10-05',
      quantityNote: '2L Spray',
      paymentMode: 'cash',
      sprayReminder15Days: true,
    });

    assert.equal(pest.expense.nextSprayDate, addDaysIso('2026-10-05', 15));
    assert.equal(pest.expense.nextSprayDate, '2026-10-20');

    const sale = addCropSale({
      businessId: BIZ,
      cropId: wheat.id,
      qty: 20,
      unit: 'Quintal',
      ratePerUnit: 2400,
      deductionAmount: 500,
      paymentMode: 'vyapari_credit',
      buyerName: 'Patel Traders',
      date: '2026-10-25',
    });

    assert.equal(sale.grossAmount, 48000);
    assert.equal(sale.netAmount, 47500);

    const state = loadAgriState();
    const summary = computeCropSummary(wheat, state.expenses, state.sales, '2026-10-21');
    assert.equal(summary.totalSpent, 2000);
    assert.equal(summary.totalSold, 47500);
    assert.equal(summary.netProfit, 45500);
    assert.equal(summary.profitPerUnit, 9100);
    assert.equal(summary.nextSprayReminder?.isDue, true);
    assert.equal(summary.ownerProfitShare, 22750);
    assert.equal(summary.partnerProfitShare, 22750);

    const farm = computeFarmSummary(state.crops, state.expenses, state.sales, '2026-10-21');
    assert.equal(farm.totalSpent, 2000);
    assert.equal(farm.totalSold, 47500);
    assert.equal(farm.netProfit, 45500);
    assert.equal(farm.dueSprayCount, 1);
  });

  it('auto-creates worker on crop labour expense with 2-way sync and keeps advances non-deducting', () => {
    const soybean = createAgriCrop({
      businessId: BIZ,
      name: 'Soybean',
      area: 4,
      areaUnit: 'Acre',
    });

    // Advance recorded BEFORE or DURING work
    const advRes = recordWorkerAdvance({
      businessId: BIZ,
      workerName: 'Ramesh',
      amount: 500,
      date: '2026-11-20',
      note: 'Cash advance',
      dailyRateIfNew: 400,
    });
    assert.equal(advRes.workerCreated, true);

    // Labour logged inside Soybean crop expense -> 2-way single source of truth sync
    const labRes = addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: soybean.id,
      category: 'labour',
      amount: 800,
      daysWorked: 2,
      workerName: 'Ramesh',
      paymentStatus: 'unpaid',
      date: '2026-11-22',
      paymentMode: 'cash',
    });
    assert.equal(labRes.workerCreated, false);
    assert.equal(labRes.worker?.id, advRes.worker.id);
    assert.equal(labRes.workerEntry?.cropName, 'Soybean');

    // New worker "Karan" logged directly from crop expense -> auto-creates worker profile
    const newWorkerLab = addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: soybean.id,
      category: 'labour',
      amount: 450,
      daysWorked: 1,
      workerName: 'Karan',
      paymentStatus: 'paid',
      date: '2026-11-23',
      paymentMode: 'cash',
    });
    assert.equal(newWorkerLab.workerCreated, true);

    const state = loadAgriState();
    // Single source of truth: no double-counting inside crop expenses!
    const cropSum = computeCropSummary(soybean, state.expenses, state.sales, '2026-11-24', state.workerEntries);
    assert.equal(cropSum.categoryTotals.labour, 1250);
    assert.equal(cropSum.totalSpent, 1250);

    const rameshSum = computeWorkerSummary(advRes.worker.id, state.workerEntries);

    // CRITICAL: Advance ₹500 must NOT be silently auto-subtracted from ₹800 unpaid wages
    assert.equal(rameshSum.totalWorkEarned, 800);
    assert.equal(rameshSum.unpaidWages, 800);
    assert.equal(rameshSum.activeAdvance, 500);
    assert.equal(rameshSum.totalDaysWorked, 2);
    assert.equal(rameshSum.cropBreakdown[0]?.cropName, 'Soybean');
    assert.equal(rameshSum.latestAdvanceNote?.amount, 500);

    // Paid-now work for Karan already covers wages
    const karanSum = computeWorkerSummary(newWorkerLab.worker!.id, state.workerEntries);
    assert.equal(karanSum.totalWorkEarned, 450);
    assert.equal(karanSum.unpaidWages, 0);

    // Manual settlement of wages leaves advance intact until farmer settles advance explicitly
    settleWorkerAmount({
      businessId: BIZ,
      workerId: advRes.worker.id,
      amount: 800,
      settleTarget: 'wages',
      date: '2026-11-24',
    });

    const afterWageSettle = computeWorkerSummary(advRes.worker.id, loadAgriState().workerEntries);
    assert.equal(afterWageSettle.unpaidWages, 0);
    assert.equal(afterWageSettle.activeAdvance, 500);

    // Explicit manual settlement of advance
    settleWorkerAmount({
      businessId: BIZ,
      workerId: advRes.worker.id,
      amount: 500,
      settleTarget: 'advance',
      date: '2026-11-25',
    });

    const afterAdvSettle = computeWorkerSummary(advRes.worker.id, loadAgriState().workerEntries);
    assert.equal(afterAdvSettle.activeAdvance, 0);

    const slip = buildWorkerWhatsAppSlip(
      advRes.worker,
      rameshSum,
      state.workerEntries,
      'Green Valley Farm'
    );
    assert.ok(slip.includes('Ramesh'));
    assert.ok(slip.includes('Soybean'));
    assert.ok(slip.includes('Active Advance'));

    // Deleting synced labour expense also cleans up linked worker entry everywhere
    deleteCropExpenseWithSync(labRes.expense.id);
    const afterDel = computeWorkerSummary(advRes.worker.id, loadAgriState().workerEntries);
    assert.equal(afterDel.totalWorkEarned, 0);
  });

  it('supports unnamed Daily Cash / Misc Labour, assigning to worker, and bulk daily attendance without double-counting', () => {
    const chana = createAgriCrop({
      businessId: BIZ,
      name: 'Chickpea',
      area: 3,
      areaUnit: 'Bigha',
    });

    // Unnamed chowk cash crew logged from Tab 1
    const miscRes = addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: chana.id,
      category: 'labour',
      amount: 1200,
      workerCount: 3,
      daysWorked: 1,
      paymentMode: 'cash',
      date: '2026-11-10',
    });
    assert.equal(miscRes.worker, undefined);

    let state = loadAgriState();
    const miscSummary = computeMiscLabourSummary(BIZ, state.workerEntries);
    assert.equal(miscSummary.entryCount, 1);
    assert.equal(miscSummary.totalAmount, 1200);

    // Editing labour expense from Tab 1 updates Tab 2 simultaneously
    updateCropExpense(miscRes.expense.id, { amount: 1350 });
    state = loadAgriState();
    assert.equal(computeMiscLabourSummary(BIZ, state.workerEntries).totalAmount, 1350);
    assert.equal(computeCropSummary(chana, state.expenses, state.sales, '2026-11-11', state.workerEntries).totalSpent, 1350);

    // Assign misc entry to named worker
    const { worker: mohan } = upsertAgriWorker({ businessId: BIZ, name: 'Mohan', dailyRate: 450 });
    assignMiscLabourToWorker({
      entryId: miscRes.expense.id,
      workerId: mohan.id,
      paymentStatus: 'unpaid',
    });
    state = loadAgriState();
    assert.equal(computeMiscLabourSummary(BIZ, state.workerEntries).entryCount, 0);
    assert.equal(computeWorkerSummary(mohan.id, state.workerEntries).unpaidWages, 1350);

    // Bulk attendance log + direct work deletion from Tab 2 cleans crop expense too
    const { worker: vijay } = upsertAgriWorker({ businessId: BIZ, name: 'Vijay', dailyRate: 500 });
    const count = logBulkDailyAttendance({
      businessId: BIZ,
      cropId: chana.id,
      paymentStatus: 'unpaid',
      items: [
        { workerId: mohan.id, daysWorked: 0.5, amount: 225 },
        { workerId: vijay.id, daysWorked: 1, amount: 500 },
      ],
    });
    assert.equal(count, 2);

    const directWork = recordWorkerWorkDirect({
      businessId: BIZ,
      workerId: vijay.id,
      cropId: chana.id,
      wageMode: 'theka_area',
      daysWorked: 1,
      contractArea: 2,
      wageRate: 1500,
      amount: 3000,
      paymentStatus: 'unpaid',
    });

    state = loadAgriState();
    // 1350 + 225 + 500 + 3000 = 5075 (zero double counting)
    assert.equal(computeCropSummary(chana, state.expenses, state.sales, '2026-11-12', state.workerEntries).totalSpent, 5075);

    deleteWorkerEntry(directWork.entry.id);
    state = loadAgriState();
    assert.equal(computeCropSummary(chana, state.expenses, state.sales, '2026-11-12', state.workerEntries).totalSpent, 2075);
  });

  it('executes atomic Settle Hisaab with explicit 1-tap Advance Net-Off', () => {
    const { worker: raju } = upsertAgriWorker({ businessId: BIZ, name: 'Raju', dailyRate: 500 });
    recordWorkerWorkDirect({
      businessId: BIZ,
      workerId: raju.id,
      daysWorked: 4,
      amount: 2000,
      paymentStatus: 'unpaid',
    });
    recordWorkerAdvance({
      businessId: BIZ,
      workerName: 'Raju',
      amount: 800,
    });

    let sum = computeWorkerSummary(raju.id, loadAgriState().workerEntries);
    assert.equal(sum.unpaidWages, 2000);
    assert.equal(sum.activeAdvance, 800);

    const settlement = settleWorkerHisaab({
      businessId: BIZ,
      workerId: raju.id,
      wageAmountToClear: 2000,
      deductAdvanceAmount: 800,
      paymentMode: 'cash',
    });

    assert.equal(settlement.settleTarget, 'combined');
    assert.equal(settlement.netCashPayout, 1200);

    sum = computeWorkerSummary(raju.id, loadAgriState().workerEntries);
    assert.equal(sum.unpaidWages, 0);
    assert.equal(sum.activeAdvance, 0);
  });

  it('distinguishes Bataidari Model A (full share) vs Model B (harvest-only share) and builds Hisaab slip', () => {
    const mustard = createAgriCrop({
      businessId: BIZ,
      name: 'Mustard',
      area: 4,
      areaUnit: 'Bigha',
      seasonTag: 'Rabi 2026-27',
      partnerSplit: {
        enabled: true,
        model: 'harvest_only',
        partnerName: 'Hariram',
        ownerPct: 60,
        partnerPct: 40,
      },
    });

    addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: mustard.id,
      category: 'seeds',
      amount: 5000,
      paymentMode: 'cash',
    });

    addCropSale({
      businessId: BIZ,
      cropId: mustard.id,
      qty: 10,
      unit: 'Quintal',
      ratePerUnit: 5000,
      paymentMode: 'cash',
    });

    const state = loadAgriState();
    const sum = computeCropSummary(mustard, state.expenses, state.sales, '2026-11-20', state.workerEntries);
    // Total sold 50,000, total spent 5,000, total crop net = 45,000.
    // Under Model B (harvest_only): Owner gets 60% of 50,000 (30,000) - 100% of expenses (5,000) = 25,000!
    // Partner gets 40% of 50,000 = 20,000!
    assert.equal(sum.netProfit, 45000);
    assert.equal(sum.ownerProfitShare, 25000);
    assert.equal(sum.partnerProfitShare, 20000);

    const slip = buildBataidarHisaabSlip(mustard, sum, 'Kisan Farm');
    assert.ok(slip.includes('Hariram'));
    assert.ok(slip.includes('Harvest-Only Share'));
    assert.ok(slip.includes('25,000'));
  });

  it('handles General Farm bucket, Crop Archiving, Mandi Kanta Calculator, Self-Retention, and Multi-type Reminders', () => {
    const general = ensureGeneralFarmCrop(BIZ);
    addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: general.id,
      category: 'other',
      amount: 1500,
      quantityNote: 'Motor repair',
      paymentMode: 'cash',
    });

    const garlic = createAgriCrop({
      businessId: BIZ,
      name: 'Garlic',
      area: 2,
      areaUnit: 'Bigha',
      seasonTag: 'Rabi 2026-27',
    });

    const irrigExp = addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: garlic.id,
      category: 'tractor',
      amount: 600,
      date: '2026-11-01',
      paymentMode: 'cash',
      reminderType: 'irrigation',
      reminderDays: 10,
    });

    // Mandi Kanta Calculator: 1000kg gross - (10 bags * 0.6kg) - 14kg moisture = 980kg
    const netKg = computeKantaNetWeight({
      grossWeight: 1000,
      bagCount: 10,
      bardanaPerBagKg: 0.6,
      moistureKatotiKg: 14,
    });
    assert.equal(netKg, 980);

    // Home / Next-Year Seed retention contributes ₹0 cash sale while tracking retained qty
    addCropSale({
      businessId: BIZ,
      cropId: garlic.id,
      saleType: 'self_retention',
      qty: 5,
      unit: 'Quintal',
      ratePerUnit: 0,
      estimatedRetainedValue: 25000,
      paymentMode: 'cash',
    });

    addCropSale({
      businessId: BIZ,
      cropId: garlic.id,
      saleType: 'market',
      qty: 10,
      unit: 'Quintal',
      ratePerUnit: 6000,
      paymentMode: 'upi_bank',
    });

    let state = loadAgriState();
    const gSum = computeCropSummary(garlic, state.expenses, state.sales, '2026-11-12', state.workerEntries);
    assert.equal(gSum.totalSold, 60000);
    assert.equal(gSum.retainedQty, 5);
    assert.equal(gSum.retainedEstimatedValue, 25000);
    assert.equal(gSum.dueReminders.length, 1);
    assert.equal(gSum.dueReminders[0]?.reminderType, 'irrigation');
    assert.equal(gSum.dueReminders[0]?.isDue, true);

    // Snooze 3 days then mark done
    snoozeReminderDays(irrigExp.expense.id, 3, '2026-11-12');
    state = loadAgriState();
    const afterSnooze = computeCropSummary(garlic, state.expenses, state.sales, '2026-11-12', state.workerEntries);
    assert.equal(afterSnooze.dueReminders.length, 0);

    markReminderDone(irrigExp.expense.id);
    state = loadAgriState();
    const afterDone = computeCropSummary(garlic, state.expenses, state.sales, '2026-11-20', state.workerEntries);
    assert.equal(afterDone.dueReminders.length, 0);

    // General farm expense deducts from Farm Summary Net Profit (60000 - 600 - 1500 = 57900)
    const farmActive = computeFarmSummary(state.crops, state.expenses, state.sales, '2026-11-12', state.workerEntries, 'active');
    assert.equal(farmActive.generalFarmSpent, 1500);
    assert.equal(farmActive.netProfit, 57900);
    assert.equal(farmActive.activeCropCount, 1);

    // Archive Garlic -> moves out of active crop count cleanly, can be restored
    archiveAgriCrop(garlic.id, 'Rabi 2026-27');
    state = loadAgriState();
    const farmAfterArchive = computeFarmSummary(state.crops, state.expenses, state.sales, '2026-11-12', state.workerEntries, 'active');
    assert.equal(farmAfterArchive.activeCropCount, 0);
    assert.equal(farmAfterArchive.archivedCropCount, 1);

    restoreAgriCrop(garlic.id);
    state = loadAgriState();
    assert.equal(
      computeFarmSummary(state.crops, state.expenses, state.sales, '2026-11-12', state.workerEntries, 'active').activeCropCount,
      1
    );
  });

  it('guards Settle Hisaab, keeps sensible default dailyRate on Theka work, normalizes mixed units, and edits misc entries', () => {
    const onion = createAgriCrop({
      businessId: BIZ,
      name: 'Onion',
      area: 2,
      areaUnit: 'Acre',
      partnerSplit: {
        enabled: true,
        model: 'full_share',
        partnerName: 'Mahesh',
        ownerPct: 50,
        partnerPct: 50,
      },
    });

    // Theka lump-sum auto-created worker must NOT inherit ₹3000 as dailyRate
    const thekaWorker = addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: onion.id,
      category: 'labour',
      wageMode: 'theka_flat',
      amount: 3000,
      workerName: 'Babloo',
      paymentStatus: 'unpaid',
      paymentMode: 'cash',
    });
    assert.equal(thekaWorker.worker?.dailyRate, 400);

    // Advance + Settle Hisaab guardrails
    recordWorkerAdvance({ businessId: BIZ, workerName: 'Babloo', amount: 500 });
    assert.throws(() => {
      settleWorkerHisaab({
        businessId: BIZ,
        workerId: thekaWorker.worker!.id,
        wageAmountToClear: 1000,
        deductAdvanceAmount: 600, // exceeds advance
      });
    });
    assert.throws(() => {
      settleWorkerHisaab({
        businessId: BIZ,
        workerId: thekaWorker.worker!.id,
        wageAmountToClear: 400,
        deductAdvanceAmount: 450, // exceeds wageAmountToClear
      });
    });

    // Misc entry editable via updateWorkerEntry
    const misc = addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: onion.id,
      category: 'labour',
      amount: 900,
      paymentMode: 'cash',
    });
    updateWorkerEntry(misc.expense.id, { amount: 1100, note: 'Updated crew wage' });
    let state = loadAgriState();
    assert.equal(computeMiscLabourSummary(BIZ, state.workerEntries).totalAmount, 1100);

    // Mixed unit sales (10 Quintal + 250 Kg = 12.5 Qtl normalized)
    addCropSale({
      businessId: BIZ,
      cropId: onion.id,
      qty: 10,
      unit: 'Quintal',
      ratePerUnit: 100,
      paymentMode: 'cash',
    });
    addCropSale({
      businessId: BIZ,
      cropId: onion.id,
      qty: 250,
      unit: 'Kg',
      ratePerUnit: 1,
      paymentMode: 'cash',
    });
    addCropSale({
      businessId: BIZ,
      cropId: onion.id,
      saleType: 'self_retention',
      qty: 2,
      unit: 'Quintal',
      ratePerUnit: 0,
      estimatedRetainedValue: 2000,
      paymentMode: 'cash',
    });

    state = loadAgriState();
    const oSum = computeCropSummary(onion, state.expenses, state.sales, '2026-11-25', state.workerEntries);
    assert.equal(oSum.soldUnitLabel, 'Qtl');
    assert.equal(oSum.totalSoldQty, 12.5);
    assert.equal(oSum.retainedQty, 2);
    assert.equal(oSum.retainedEstimatedValue, 2000);

    // Loss scenario in Bataidar slip clearly labels Nuksaan / Loss and shows Owner vs Partner shares
    assert.ok(oSum.netProfit < 0);
    const slip = buildBataidarHisaabSlip(onion, oSum, 'Kisan Farm');
    assert.ok(slip.includes('Owner Expense'));
    assert.ok(slip.includes('Nuksaan / Loss'));

    const farm = computeFarmSummary(state.crops, state.expenses, state.sales, '2026-11-25', state.workerEntries);
    assert.equal(farm.totalRetainedQty, 2);
    assert.equal(farm.totalRetainedValue, 2000);
  });

  it('computes Mandi fee deductions, supports piece-rate + overtime labour, and tracks Mandi rates, tractor logs, input expiry & docs', () => {
    const charges = computeMandiSaleCharges({
      grossAmount: 50000,
      bagCount: 40,
      palledariPerBag: 12,
      tulaiFlat: 120,
      dalaliPct: 2,
      mandiCessPct: 1.5,
      otherDeduction: 50,
    });
    assert.equal(charges.palledariTotal, 480);
    assert.equal(charges.dalaliAmount, 1000);
    assert.equal(charges.mandiCessAmount, 750);
    assert.equal(charges.totalDeductions, 2400);
    assert.equal(charges.netPayable, 47600);

    const { worker: kamlesh } = upsertAgriWorker({ businessId: BIZ, name: 'Kamlesh', dailyRate: 400 });
    const pieceLog = recordWorkerWorkDirect({
      businessId: BIZ,
      workerId: kamlesh.id,
      wageMode: 'piece_rate',
      daysWorked: 1,
      pieceCount: 25,
      pieceUnit: 'Bori',
      overtimeHours: 2,
      overtimeAmount: 150,
      amount: 900,
      paymentStatus: 'unpaid',
    });
    assert.equal(pieceLog.entry.wageMode, 'piece_rate');
    assert.equal(pieceLog.entry.pieceCount, 25);
    assert.equal(pieceLog.entry.overtimeHours, 2);
    assert.equal(computeWorkerSummary(kamlesh.id, loadAgriState().workerEntries).unpaidWages, 900);

    upsertMandiRate({
      businessId: BIZ,
      cropName: 'Wheat',
      mandiName: 'Neemuch APMC',
      ratePerUnit: 2550,
      unit: 'Quintal',
    });
    addAgriMachineLog({
      businessId: BIZ,
      machineName: 'Mahindra 575 DI',
      hoursUsed: 5.5,
      dieselLitres: 22,
      dieselCost: 2100,
    });
    addAgriDocRecord({
      businessId: BIZ,
      docType: 'khasra',
      title: 'Khasra 114/2',
      surveyPlotNo: '114/2',
    });
    addAgriInputBatch({
      businessId: BIZ,
      itemName: 'Roundup Herbicide',
      category: 'pesticide',
      batchNo: 'B-99',
      quantityText: '5 Ltr',
      expiryDate: '2026-11-28',
    });

    const st = loadAgriState();
    assert.equal(st.mandiRates?.length, 1);
    assert.equal(st.machineLogs?.length, 1);
    assert.equal(st.docRecords?.length, 1);
    const expiring = getExpiringInputBatches(st.inputBatches || [], 15, '2026-11-20');
    assert.equal(expiring.length, 1);
    assert.equal(expiring[0].itemName, 'Roundup Herbicide');

    const delta = buildHarvestStockDelta({
      cropName: 'Wheat',
      qty: 30,
      unit: 'Quintal',
      salePricePerUnit: 2600,
    });
    assert.equal(delta.name, 'Wheat (Harvest)');
    assert.equal(delta.unit, 'Qtl');
    assert.equal(delta.quantityDelta, 30);
  });
});


