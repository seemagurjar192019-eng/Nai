import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  addCropExpenseWithWorkerSync,
  addCropSale,
  addDaysIso,
  buildWorkerWhatsAppSlip,
  clearMemoryAgriStateForTests,
  computeCropSummary,
  computeFarmSummary,
  computeWorkerSummary,
  createAgriCrop,
  deleteCropExpenseWithSync,
  loadAgriState,
  recordWorkerAdvance,
  settleWorkerAmount,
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

    // Labour logged inside Soybean crop expense -> 2-way sync
    const labRes = addCropExpenseWithWorkerSync({
      businessId: BIZ,
      cropId: soybean.id,
      category: 'labour',
      amount: 800,
      daysWorked: 2,
      workerName: 'Ramesh',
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
      date: '2026-11-23',
      paymentMode: 'cash',
    });
    assert.equal(newWorkerLab.workerCreated, true);

    const state = loadAgriState();
    const rameshSum = computeWorkerSummary(advRes.worker.id, state.workerEntries);

    // CRITICAL: Advance ₹500 must NOT be silently auto-subtracted from ₹800 unpaid wages
    assert.equal(rameshSum.totalWorkEarned, 800);
    assert.equal(rameshSum.unpaidWages, 800);
    assert.equal(rameshSum.activeAdvance, 500);
    assert.equal(rameshSum.totalDaysWorked, 2);
    assert.equal(rameshSum.cropBreakdown[0]?.cropName, 'Soybean');
    assert.equal(rameshSum.latestAdvanceNote?.amount, 500);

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

    // Deleting synced labour expense also cleans up linked worker entry
    deleteCropExpenseWithSync(labRes.expense.id);
    const afterDel = computeWorkerSummary(advRes.worker.id, loadAgriState().workerEntries);
    assert.equal(afterDel.totalWorkEarned, 0);
  });
});
