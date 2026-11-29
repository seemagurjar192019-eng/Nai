'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Bug,
  Camera,
  Check,
  ChevronRight,
  FlaskConical,
  Plus,
  Sprout,
  Tractor,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AGRI_CATEGORY_META,
  AGRI_CHANGED_EVENT,
  RECOMMENDED_CROPS,
  addCropExpenseWithWorkerSync,
  addCropSale,
  computeCropSummary,
  computeFarmSummary,
  createAgriCrop,
  deleteAgriCrop,
  deleteCropExpenseWithSync,
  deleteCropSale,
  formatAgriShortDate,
  getAgriTodayIso,
  loadAgriState,
  type AgriAreaUnit,
  type AgriCrop,
  type AgriExpense,
  type AgriExpenseCategory,
  type AgriSale,
  type AgriSalePaymentMode,
  type AgriSaleUnit,
  type AgriStoreState,
} from '@/lib/agriculture-store';
import { compressImageToDataUrl, formatINR } from '@/lib/i18n';
import type { AccountKind, LedgerAccount, TxDirection } from '@/types';
import { haptics } from '@/utils/haptics';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import { OdometerNumber } from '../motion/OdometerNumber';
import { SNAPPY_SPRING } from '../motion/SpatialMotionEngine';

export interface AgricultureHomeViewProps {
  businessId: string;
  accounts: LedgerAccount[];
  searchQuery?: string;
  hideBalance?: boolean;
  onSyncLedgerParty: (payload: {
    customerName: string;
    kind: AccountKind;
    direction: TxDirection;
    amount: number;
    note?: string;
  }) => Promise<void>;
}

const CATEGORY_LIST: Array<{
  id: AgriExpenseCategory;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'fertilizer', label: 'Fertilizer / Urea', shortLabel: 'Fertilizer', icon: FlaskConical },
  { id: 'pesticide', label: 'Pesticide', shortLabel: 'Pesticide', icon: Bug },
  { id: 'seeds', label: 'Seeds', shortLabel: 'Seeds', icon: Sprout },
  { id: 'tractor', label: 'Tractor / Diesel', shortLabel: 'Tractor', icon: Tractor },
  { id: 'labour', label: 'Labour', shortLabel: 'Labour', icon: Briefcase },
];

export const AgricultureHomeView: React.FC<AgricultureHomeViewProps> = ({
  businessId,
  accounts,
  searchQuery = '',
  hideBalance = false,
  onSyncLedgerParty,
}) => {
  const [agriState, setAgriState] = useState<AgriStoreState>(() => loadAgriState());
  const [selectedCropId, setSelectedCropId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // Add Crop modal
  const [showAddCrop, setShowAddCrop] = useState(false);
  const [cropNameInput, setCropNameInput] = useState('');
  const [cropAreaInput, setCropAreaInput] = useState('5');
  const [cropAreaUnit, setCropAreaUnit] = useState<AgriAreaUnit>('Bigha');
  const [showSplitOptions, setShowSplitOptions] = useState(false);
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitOwnerPct, setSplitOwnerPct] = useState('50');
  const [splitPartnerName, setSplitPartnerName] = useState('');
  const [cropError, setCropError] = useState('');

  // Add Expense modal (3-second step 1 -> step 2 flow)
  const [showExpenseSheet, setShowExpenseSheet] = useState(false);
  const [expenseStep, setExpenseStep] = useState<'category' | 'details'>('category');
  const [expenseCategory, setExpenseCategory] = useState<AgriExpenseCategory>('fertilizer');
  const [expAmount, setExpAmount] = useState('');
  const [expQtyNote, setExpQtyNote] = useState('');
  const [expDate, setExpDate] = useState(() => getAgriTodayIso());
  const [expDealerName, setExpDealerName] = useState('');
  const [expSprayReminder, setExpSprayReminder] = useState(false);
  const [expPhotoDataUrl, setExpPhotoDataUrl] = useState('');
  const [expWorkerName, setExpWorkerName] = useState('');
  const [expDaysWorked, setExpDaysWorked] = useState('1');
  const [expError, setExpError] = useState('');
  const [expSaving, setExpSaving] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Add Crop Sale modal
  const [showSaleSheet, setShowSaleSheet] = useState(false);
  const [saleQty, setSaleQty] = useState('');
  const [saleUnit, setSaleUnit] = useState<AgriSaleUnit>('Quintal');
  const [saleRate, setSaleRate] = useState('');
  const [saleDeduction, setSaleDeduction] = useState('');
  const [salePaymentMode, setSalePaymentMode] = useState<AgriSalePaymentMode>('cash');
  const [saleBuyerName, setSaleBuyerName] = useState('');
  const [saleDate, setSaleDate] = useState(() => getAgriTodayIso());
  const [saleNote, setSaleNote] = useState('');
  const [saleError, setSaleError] = useState('');
  const [saleSaving, setSaleSaving] = useState(false);

  // Delete Crop confirm
  const [confirmDeleteCropId, setConfirmDeleteCropId] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setAgriState(loadAgriState());
  }, []);

  useEffect(() => {
    window.addEventListener(AGRI_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(AGRI_CHANGED_EVENT, refresh);
  }, [refresh]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3000);
  };

  const businessCrops = useMemo(
    () => agriState.crops.filter((c) => c.businessId === businessId),
    [agriState.crops, businessId]
  );

  const businessExpenses = useMemo(
    () => agriState.expenses.filter((e) => e.businessId === businessId),
    [agriState.expenses, businessId]
  );

  const businessSales = useMemo(
    () => agriState.sales.filter((s) => s.businessId === businessId),
    [agriState.sales, businessId]
  );

  const businessWorkers = useMemo(
    () => agriState.workers.filter((w) => w.businessId === businessId),
    [agriState.workers, businessId]
  );

  const farmSummary = useMemo(
    () => computeFarmSummary(businessCrops, businessExpenses, businessSales),
    [businessCrops, businessExpenses, businessSales]
  );

  const filteredCrops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return businessCrops;
    return businessCrops.filter((crop) => {
      if (crop.name.toLowerCase().includes(q)) return true;
      const hasMatchingExpense = businessExpenses.some(
        (e) =>
          e.cropId === crop.id &&
          ((e.dealerName || '').toLowerCase().includes(q) ||
            (e.workerName || '').toLowerCase().includes(q) ||
            (e.quantityNote || '').toLowerCase().includes(q) ||
            AGRI_CATEGORY_META[e.category].label.toLowerCase().includes(q))
      );
      if (hasMatchingExpense) return true;
      return businessSales.some(
        (s) => s.cropId === crop.id && (s.buyerName || '').toLowerCase().includes(q)
      );
    });
  }, [businessCrops, businessExpenses, businessSales, searchQuery]);

  const selectedCrop: AgriCrop | null = useMemo(
    () => businessCrops.find((c) => c.id === selectedCropId) || null,
    [businessCrops, selectedCropId]
  );

  const selectedCropSummary = useMemo(
    () =>
      selectedCrop
        ? computeCropSummary(selectedCrop, businessExpenses, businessSales)
        : null,
    [selectedCrop, businessExpenses, businessSales]
  );

  const cropTimeline = useMemo(() => {
    if (!selectedCrop) return [];
    const items: Array<
      | { kind: 'expense'; date: string; createdAt: string; item: AgriExpense }
      | { kind: 'sale'; date: string; createdAt: string; item: AgriSale }
    > = [
      ...businessExpenses
        .filter((e) => e.cropId === selectedCrop.id)
        .map((item) => ({ kind: 'expense' as const, date: item.date, createdAt: item.createdAt, item })),
      ...businessSales
        .filter((s) => s.cropId === selectedCrop.id)
        .map((item) => ({ kind: 'sale' as const, date: item.date, createdAt: item.createdAt, item })),
    ];
    return items.sort((a, b) => {
      const dc = b.date.localeCompare(a.date);
      return dc !== 0 ? dc : b.createdAt.localeCompare(a.createdAt);
    });
  }, [selectedCrop, businessExpenses, businessSales]);

  const existingDealers = useMemo(
    () =>
      accounts
        .filter((a) => a.kind === 'supplier')
        .map((a) => a.name)
        .slice(0, 8),
    [accounts]
  );

  const existingBuyers = useMemo(
    () =>
      accounts
        .filter((a) => a.kind === 'customer')
        .map((a) => a.name)
        .slice(0, 8),
    [accounts]
  );

  const masked = (amt: number) => (hideBalance ? '•••••' : formatINR(amt));

  const openAddCropModal = () => {
    setCropNameInput('');
    setCropAreaInput('5');
    setCropAreaUnit('Bigha');
    setShowSplitOptions(false);
    setSplitEnabled(false);
    setSplitOwnerPct('50');
    setSplitPartnerName('');
    setCropError('');
    setShowAddCrop(true);
  };

  const handleCreateCrop = () => {
    setCropError('');
    if (!cropNameInput.trim()) {
      setCropError('Enter or pick a crop name.');
      return;
    }
    const areaVal = parseFloat(cropAreaInput) || 0;
    if (areaVal <= 0) {
      setCropError('Enter land area greater than 0.');
      return;
    }
    const ownerPct = Math.min(100, Math.max(0, parseFloat(splitOwnerPct) || 50));
    const created = createAgriCrop({
      businessId,
      name: cropNameInput.trim(),
      area: areaVal,
      areaUnit: cropAreaUnit,
      partnerSplit: splitEnabled
        ? {
            enabled: true,
            partnerName: splitPartnerName.trim() || 'Partner',
            ownerPct,
            partnerPct: Math.round((100 - ownerPct) * 100) / 100,
          }
        : undefined,
    });
    haptics.success();
    setShowAddCrop(false);
    setSelectedCropId(created.id);
    showToast(`${created.name} added`);
  };

  const openExpenseModal = (presetCategory?: AgriExpenseCategory) => {
    setExpenseCategory(presetCategory || 'fertilizer');
    setExpenseStep(presetCategory ? 'details' : 'category');
    setExpAmount('');
    setExpQtyNote('');
    setExpDate(getAgriTodayIso());
    setExpDealerName('');
    setExpSprayReminder(false);
    setExpPhotoDataUrl('');
    setExpWorkerName('');
    setExpDaysWorked('1');
    setExpError('');
    setShowExpenseSheet(true);
  };

  const handleExpensePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, { maxSide: 720, maxBytes: 120000 });
      setExpPhotoDataUrl(dataUrl);
      haptics.tap();
    } catch {
      setExpError('Could not attach photo. Try a smaller image.');
    }
  };

  const handleSaveExpense = async (mode: 'cash' | 'dealer_credit') => {
    if (!selectedCrop) return;
    setExpError('');
    const amt = parseFloat(expAmount) || 0;
    if (amt <= 0) {
      setExpError('Enter an amount greater than ₹0.');
      return;
    }

    if (expenseCategory === 'labour') {
      if (!expWorkerName.trim()) {
        setExpError('Enter worker name.');
        return;
      }
      const days = Math.max(0.5, parseFloat(expDaysWorked) || 1);
      setExpSaving(true);
      try {
        const res = addCropExpenseWithWorkerSync({
          businessId,
          cropId: selectedCrop.id,
          category: 'labour',
          amount: amt,
          date: expDate,
          workerName: expWorkerName.trim(),
          daysWorked: days,
          note: expQtyNote.trim() || `${selectedCrop.name} (${days}d work)`,
          paymentMode: 'cash',
        });
        haptics.success();
        setShowExpenseSheet(false);
        showToast(
          res.workerCreated
            ? `Saved labour & added ${res.worker?.name} to Labour`
            : `Saved labour for ${res.worker?.name}`
        );
      } catch (err) {
        setExpError(err instanceof Error ? err.message : 'Could not save labour expense.');
      } finally {
        setExpSaving(false);
      }
      return;
    }

    if (mode === 'dealer_credit' && !expDealerName.trim()) {
      setExpError('Enter dealer name for Dealer Credit (Udhar).');
      return;
    }

    setExpSaving(true);
    try {
      addCropExpenseWithWorkerSync({
        businessId,
        cropId: selectedCrop.id,
        category: expenseCategory,
        amount: amt,
        date: expDate,
        quantityNote: expQtyNote.trim() || undefined,
        photoDataUrl: expPhotoDataUrl || undefined,
        paymentMode: mode,
        dealerName: mode === 'dealer_credit' ? expDealerName.trim() : undefined,
        sprayReminder15Days: expenseCategory === 'pesticide' && expSprayReminder,
      });

      if (mode === 'dealer_credit') {
        const catLabel = AGRI_CATEGORY_META[expenseCategory].shortLabel;
        const noteText = `${selectedCrop.name}: ${catLabel}${
          expQtyNote.trim() ? ` (${expQtyNote.trim()})` : ''
        }`;
        await onSyncLedgerParty({
          customerName: expDealerName.trim(),
          kind: 'supplier',
          direction: 'received',
          amount: amt,
          note: noteText,
        });
      }

      haptics.success();
      setShowExpenseSheet(false);
      showToast(
        mode === 'dealer_credit'
          ? `Saved & synced credit to ${expDealerName.trim()}`
          : `${AGRI_CATEGORY_META[expenseCategory].shortLabel} expense saved`
      );
    } catch (err) {
      setExpError(err instanceof Error ? err.message : 'Could not save expense.');
    } finally {
      setExpSaving(false);
    }
  };

  const openSaleModal = () => {
    setSaleQty('');
    setSaleUnit('Quintal');
    setSaleRate('');
    setSaleDeduction('');
    setSalePaymentMode('cash');
    setSaleBuyerName('');
    setSaleDate(getAgriTodayIso());
    setSaleNote('');
    setSaleError('');
    setShowSaleSheet(true);
  };

  const saleGross = useMemo(() => {
    const q = Math.max(0, parseFloat(saleQty) || 0);
    const r = Math.max(0, parseFloat(saleRate) || 0);
    return Math.round(q * r * 100) / 100;
  }, [saleQty, saleRate]);

  const saleNet = useMemo(() => {
    const ded = Math.max(0, parseFloat(saleDeduction) || 0);
    return Math.max(0, Math.round((saleGross - ded) * 100) / 100);
  }, [saleGross, saleDeduction]);

  const handleSaveSale = async () => {
    if (!selectedCrop) return;
    setSaleError('');
    const qty = parseFloat(saleQty) || 0;
    const rate = parseFloat(saleRate) || 0;
    if (qty <= 0 || rate <= 0 || saleNet <= 0) {
      setSaleError('Enter valid quantity and rate.');
      return;
    }
    if (salePaymentMode === 'vyapari_credit' && !saleBuyerName.trim()) {
      setSaleError('Enter buyer name for Vyapari Credit (Pending).');
      return;
    }

    setSaleSaving(true);
    try {
      addCropSale({
        businessId,
        cropId: selectedCrop.id,
        qty,
        unit: saleUnit,
        ratePerUnit: rate,
        deductionAmount: parseFloat(saleDeduction) || 0,
        paymentMode: salePaymentMode,
        buyerName: salePaymentMode === 'vyapari_credit' ? saleBuyerName.trim() : undefined,
        date: saleDate,
        note: saleNote.trim() || undefined,
      });

      if (salePaymentMode === 'vyapari_credit') {
        await onSyncLedgerParty({
          customerName: saleBuyerName.trim(),
          kind: 'customer',
          direction: 'given',
          amount: saleNet,
          note: `Sold ${qty} ${saleUnit} ${selectedCrop.name}`,
        });
      }

      haptics.success();
      setShowSaleSheet(false);
      showToast(
        salePaymentMode === 'vyapari_credit'
          ? `Harvest sale saved & added to ${saleBuyerName.trim()}`
          : 'Harvest sale saved'
      );
    } catch (err) {
      setSaleError(err instanceof Error ? err.message : 'Could not save crop sale.');
    } finally {
      setSaleSaving(false);
    }
  };

  // Matched worker for autocomplete +1 Day helper
  const matchedWorker = useMemo(() => {
    const clean = expWorkerName.trim().toLowerCase();
    if (!clean) return null;
    return businessWorkers.find((w) => w.name.trim().toLowerCase() === clean) || null;
  }, [businessWorkers, expWorkerName]);

  const handleSelectWorkerForExpense = (name: string, dailyRate: number) => {
    setExpWorkerName(name);
    const days = Math.max(1, parseFloat(expDaysWorked) || 1);
    setExpDaysWorked(String(days));
    if (dailyRate > 0) {
      setExpAmount(String(Math.round(dailyRate * days)));
    }
    haptics.tap();
  };

  const handlePlusOneDay = () => {
    const nextDays = Math.max(0, parseFloat(expDaysWorked) || 0) + 1;
    setExpDaysWorked(String(nextDays));
    if (matchedWorker && matchedWorker.dailyRate > 0) {
      setExpAmount(String(Math.round(matchedWorker.dailyRate * nextDays)));
    }
    haptics.tap();
  };

  return (
    <div className="space-y-4 pb-32 pt-1">
      {toastMsg && (
        <div className="rounded-2xl bg-[var(--debit-tint)] border border-[var(--debit-green)]/30 px-4 py-2.5 text-xs font-bold text-[var(--debit-green)] flex items-center justify-between gap-2">
          <span className="truncate">{toastMsg}</span>
          <Check className="w-4 h-4 shrink-0" />
        </div>
      )}

      {!selectedCrop ? (
        <>
          {/* TOP FARM SUMMARY CARD */}
          <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  Net Farm Profit · {farmSummary.activeCropCount}{' '}
                  {farmSummary.activeCropCount === 1 ? 'Crop' : 'Crops'}
                </p>
                <div
                  className={`font-display text-3xl font-extrabold font-tabular tracking-tight mt-1 ${
                    farmSummary.netProfit >= 0
                      ? 'text-[var(--debit-green)]'
                      : 'text-[var(--credit-red)]'
                  }`}
                >
                  {hideBalance ? (
                    '•••••'
                  ) : (
                    <>
                      {farmSummary.netProfit < 0 ? '-' : ''}
                      <OdometerNumber value={Math.abs(farmSummary.netProfit)} />
                    </>
                  )}
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.96 }}
                transition={SNAPPY_SPRING}
                type="button"
                onClick={() => {
                  haptics.tap();
                  openAddCropModal();
                }}
                className="min-h-[44px] px-4 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 tactile-key-primary"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add Crop</span>
              </motion.button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--glass-border)] font-tabular">
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">Total Spent</p>
                <p className="text-base font-extrabold text-[var(--credit-red)] mt-0.5 truncate">
                  {masked(farmSummary.totalSpent)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">Total Sold</p>
                <p className="text-base font-extrabold text-[var(--debit-green)] mt-0.5 truncate">
                  {masked(farmSummary.totalSold)}
                </p>
              </div>
            </div>

            {farmSummary.dueSprayCount > 0 && (
              <div className="rounded-2xl bg-[var(--alert-tint)] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[var(--alert-amber)]">
                <Bell className="w-4 h-4 shrink-0" />
                <span>
                  {farmSummary.dueSprayCount}{' '}
                  {farmSummary.dueSprayCount === 1 ? 'crop has' : 'crops have'} a 15-day pesticide
                  spray reminder due.
                </span>
              </div>
            )}
          </div>

          {/* CROP CARDS LIST */}
          {filteredCrops.length === 0 ? (
            <div className="rounded-[24px] ios27-ceramic-tile p-7 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--ink)]">
                <Sprout className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
                  {businessCrops.length === 0 ? 'No Crops Added Yet' : 'No Matching Crops'}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] max-w-xs mx-auto leading-relaxed">
                  {businessCrops.length === 0
                    ? 'Tap Add Crop to track urea, pesticide, seeds, tractor, labour, and harvest sales in one place.'
                    : `Nothing matched "${searchQuery}". Try another crop, worker, or dealer name.`}
                </p>
              </div>
              {businessCrops.length === 0 && (
                <button
                  type="button"
                  onClick={openAddCropModal}
                  className="min-h-[44px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 active:scale-95 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Your First Crop</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold text-[var(--ink-muted)]">
                  Active Crops ({filteredCrops.length})
                </h2>
              </div>

              {filteredCrops.map((crop) => {
                const sum = computeCropSummary(crop, businessExpenses, businessSales);
                const profitPositive = sum.netProfit >= 0;
                return (
                  <motion.button
                    key={crop.id}
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    transition={SNAPPY_SPRING}
                    onClick={() => {
                      haptics.tap();
                      setSelectedCropId(crop.id);
                    }}
                    className="w-full text-left rounded-[22px] ios27-ceramic-tile p-4 space-y-3 hover:bg-[var(--surface-subtle)]/70 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-base font-extrabold text-[var(--ink)]">
                          <span className="truncate">{crop.name}</span>
                          <span className="text-[var(--ink-muted)] font-normal">·</span>
                          <span className="text-xs font-semibold text-[var(--ink-muted)] whitespace-nowrap">
                            {crop.area} {crop.areaUnit}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5 font-tabular">
                          {sum.profitPerUnit !== 0
                            ? `${sum.profitPerUnit >= 0 ? '+' : '-'}${masked(Math.abs(sum.profitPerUnit))} / ${crop.areaUnit}`
                            : 'Tap to log expenses or sales'}
                          {crop.partnerSplit?.enabled
                            ? ` · Split ${crop.partnerSplit.ownerPct}/${crop.partnerSplit.partnerPct}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 font-tabular">
                        <div className="text-right">
                          <p
                            className={`text-base font-extrabold ${
                              profitPositive
                                ? 'text-[var(--debit-green)]'
                                : 'text-[var(--credit-red)]'
                            }`}
                          >
                            {sum.netProfit < 0 ? '-' : ''}
                            {masked(Math.abs(sum.netProfit))}
                          </p>
                          <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                            Net Profit
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--glass-border)] text-xs font-tabular">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--ink-muted)]">Spent</span>
                        <span className="font-bold text-[var(--credit-red)]">
                          {masked(sum.totalSpent)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--ink-muted)]">Sold</span>
                        <span className="font-bold text-[var(--debit-green)]">
                          {masked(sum.totalSold)}
                        </span>
                      </div>
                    </div>

                    {sum.nextSprayReminder?.isDue && (
                      <div className="pt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--alert-amber)]">
                        <Bell className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Next pesticide spray due ({formatAgriShortDate(sum.nextSprayReminder.nextSprayDate)})
                        </span>
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* CROP DETAIL VIEW */
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setSelectedCropId(null);
              }}
              className="min-h-[44px] px-3.5 rounded-full liquid-glass text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Crops</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteCropId(selectedCrop.id)}
              aria-label={`Delete ${selectedCrop.name}`}
              className="min-w-[44px] min-h-[44px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--credit-red)] flex items-center justify-center active:scale-95 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Crop Header & Metrics */}
          {selectedCropSummary && (
            <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
                    {selectedCrop.name}
                  </h1>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5 font-tabular">
                    {selectedCrop.area} {selectedCrop.areaUnit}
                    {selectedCropSummary.profitPerUnit !== 0
                      ? ` · ${selectedCropSummary.profitPerUnit >= 0 ? '+' : '-'}${masked(
                          Math.abs(selectedCropSummary.profitPerUnit)
                        )} / ${selectedCrop.areaUnit}`
                      : ''}
                  </p>
                </div>
                <div className="text-right font-tabular">
                  <p
                    className={`font-display text-2xl font-extrabold ${
                      selectedCropSummary.netProfit >= 0
                        ? 'text-[var(--debit-green)]'
                        : 'text-[var(--credit-red)]'
                    }`}
                  >
                    {selectedCropSummary.netProfit < 0 ? '-' : ''}
                    {masked(Math.abs(selectedCropSummary.netProfit))}
                  </p>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">Net Profit</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--glass-border)] font-tabular">
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">Spent</p>
                  <p className="text-base font-extrabold text-[var(--credit-red)]">
                    {masked(selectedCropSummary.totalSpent)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">Sold</p>
                  <p className="text-base font-extrabold text-[var(--debit-green)]">
                    {masked(selectedCropSummary.totalSold)}
                  </p>
                </div>
              </div>

              {/* Category Breakdown */}
              {selectedCropSummary.totalSpent > 0 && (
                <div className="pt-2 border-t border-[var(--glass-border)] space-y-2">
                  <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    Expense Breakdown
                  </p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs font-tabular">
                    {CATEGORY_LIST.map((cat) => {
                      const val = selectedCropSummary.categoryTotals[cat.id];
                      if (!val) return null;
                      return (
                        <div key={cat.id} className="flex items-center justify-between">
                          <span className="text-[var(--ink-muted)]">{cat.shortLabel}</span>
                          <span className="font-bold text-[var(--ink)]">{masked(val)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Partner / Batai Split Summary */}
              {selectedCrop.partnerSplit?.enabled &&
                selectedCropSummary.ownerProfitShare !== null &&
                selectedCropSummary.partnerProfitShare !== null && (
                  <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3 flex items-center justify-between gap-2 text-xs font-tabular">
                    <div className="flex items-center gap-2 min-w-0">
                      <Users className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                      <span className="font-semibold text-[var(--ink)] truncate">
                        Split ({selectedCrop.partnerSplit.ownerPct}% /{' '}
                        {selectedCrop.partnerSplit.partnerPct}%{' '}
                        {selectedCrop.partnerSplit.partnerName || 'Partner'})
                      </span>
                    </div>
                    <span className="font-bold text-[var(--ink)] whitespace-nowrap">
                      {masked(selectedCropSummary.ownerProfitShare)} each
                    </span>
                  </div>
                )}

              {/* 15-Day Spray Alert */}
              {selectedCropSummary.nextSprayReminder && (
                <div
                  className={`rounded-2xl p-3 flex items-center gap-2.5 text-xs font-semibold ${
                    selectedCropSummary.nextSprayReminder.isDue
                      ? 'bg-[var(--alert-tint)] text-[var(--alert-amber)]'
                      : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                  }`}
                >
                  <Bell className="w-4 h-4 shrink-0" />
                  <span>
                    {selectedCropSummary.nextSprayReminder.isDue
                      ? `Spray Reminder Due: ${formatAgriShortDate(
                          selectedCropSummary.nextSprayReminder.nextSprayDate
                        )}`
                      : `Next Spray Scheduled: ${formatAgriShortDate(
                          selectedCropSummary.nextSprayReminder.nextSprayDate
                        )}`}
                    {selectedCropSummary.nextSprayReminder.note
                      ? ` · ${selectedCropSummary.nextSprayReminder.note}`
                      : ''}
                  </span>
                </div>
              )}

              {/* 2 Primary Thumb-Zone Buttons */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openExpenseModal()}
                  className="min-h-[48px] rounded-2xl bg-[var(--credit-red)] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 active:scale-95 transition whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Add Expense</span>
                </button>
                <button
                  type="button"
                  onClick={openSaleModal}
                  className="min-h-[48px] rounded-2xl bg-[var(--debit-green)] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 active:scale-95 transition whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Add Crop Sale</span>
                </button>
              </div>
            </div>
          )}

          {/* Chronological Crop Ledger */}
          <div className="space-y-2">
            <h2 className="text-xs font-semibold text-[var(--ink-muted)] px-1">
              Crop Timeline ({cropTimeline.length})
            </h2>

            {cropTimeline.length === 0 ? (
              <div className="rounded-[22px] ios27-ceramic-tile p-6 text-center text-xs text-[var(--ink-muted)]">
                No expenses or harvest sales recorded for {selectedCrop.name} yet.
              </div>
            ) : (
              cropTimeline.map((entry) => {
                if (entry.kind === 'expense') {
                  const exp = entry.item;
                  const meta = AGRI_CATEGORY_META[exp.category];
                  return (
                    <div
                      key={exp.id}
                      className="rounded-[20px] ios27-ceramic-tile px-4 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-bold text-[var(--ink)] truncate">
                          {meta.label}
                          {exp.workerName ? ` · ${exp.workerName}` : ''}
                          {exp.quantityNote ? ` · ${exp.quantityNote}` : ''}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] truncate">
                          {formatAgriShortDate(exp.date)}
                          {' · '}
                          {exp.paymentMode === 'dealer_credit'
                            ? `Dealer Credit (${exp.dealerName || 'Dealer'})`
                            : exp.daysWorked
                              ? `${exp.daysWorked} ${exp.daysWorked === 1 ? 'Day' : 'Days'}`
                              : 'Paid Cash'}
                          {exp.nextSprayDate
                            ? ` · Next spray ${formatAgriShortDate(exp.nextSprayDate)}`
                            : ''}
                        </p>
                        {exp.photoDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewPhotoUrl(exp.photoDataUrl || null)}
                            className="text-[11px] font-semibold text-[var(--brand-accent)] inline-flex items-center gap-1 pt-0.5"
                          >
                            <Camera className="w-3 h-3" />
                            <span>View Photo</span>
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-extrabold font-tabular text-[var(--credit-red)]">
                          -{masked(exp.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            deleteCropExpenseWithSync(exp.id);
                            haptics.tap();
                            showToast('Expense removed');
                          }}
                          aria-label="Delete expense"
                          className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--credit-red)] transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }

                const sale = entry.item;
                return (
                  <div
                    key={sale.id}
                    className="rounded-[20px] ios27-ceramic-tile px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-[var(--ink)] truncate">
                        Harvest Sale · {sale.qty} {sale.unit} @ {formatINR(sale.ratePerUnit)}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] truncate">
                        {formatAgriShortDate(sale.date)}
                        {' · '}
                        {sale.paymentMode === 'vyapari_credit'
                          ? `Buyer Credit (${sale.buyerName || 'Pending'})`
                          : 'Cash Received'}
                        {sale.deductionAmount > 0
                          ? ` · Deduction ${formatINR(sale.deductionAmount)}`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-extrabold font-tabular text-[var(--debit-green)]">
                        +{masked(sale.netAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          deleteCropSale(sale.id);
                          haptics.tap();
                          showToast('Sale removed');
                        }}
                        aria-label="Delete sale"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--credit-red)] transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* HYBRID + ADD CROP MODAL */}
      <DetentSheetOverlay
        open={showAddCrop}
        onClose={() => setShowAddCrop(false)}
        title="Add Crop"
        subtitle="Type any crop or tap a quick suggestion"
        initialDetent="peek"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              Crop Name
            </label>
            <input
              type="text"
              value={cropNameInput}
              onChange={(e) => setCropNameInput(e.target.value)}
              placeholder="Enter crop name..."
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {RECOMMENDED_CROPS.map((crop) => {
              const active = cropNameInput.trim().toLowerCase() === crop.toLowerCase();
              return (
                <button
                  key={crop}
                  type="button"
                  onClick={() => {
                    setCropNameInput(crop);
                    haptics.tap();
                  }}
                  className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                      : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)]'
                  }`}
                >
                  {crop}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Land Area
              </label>
              <input
                type="number"
                min="0.1"
                step="0.5"
                value={cropAreaInput}
                onChange={(e) => setCropAreaInput(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">Unit</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['Bigha', 'Acre'] as AgriAreaUnit[]).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => setCropAreaUnit(unit)}
                    className={`min-h-[46px] rounded-2xl text-xs font-bold transition ${
                      cropAreaUnit === unit
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {unit}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Collapsed Partner / Batai Split Toggle */}
          <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3.5 space-y-3">
            <button
              type="button"
              onClick={() => {
                const next = !showSplitOptions;
                setShowSplitOptions(next);
                if (next) setSplitEnabled(true);
              }}
              className="w-full flex items-center justify-between text-xs font-bold text-[var(--ink)]"
            >
              <span>Partner / Batai Split (Optional)</span>
              <span className="text-[var(--ink-muted)]">
                {showSplitOptions ? 'Hide' : 'Add Split'}
              </span>
            </button>

            {showSplitOptions && (
              <div className="space-y-2.5 pt-2 border-t border-[var(--glass-border)]">
                <label className="flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
                  <span>Enable Crop Profit Split</span>
                  <input
                    type="checkbox"
                    checked={splitEnabled}
                    onChange={(e) => setSplitEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[var(--brand)]"
                  />
                </label>
                {splitEnabled && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                        Your Share (%)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="99"
                        value={splitOwnerPct}
                        onChange={(e) => setSplitOwnerPct(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[var(--app-bg)] border border-[var(--glass-border)] px-3 text-xs font-bold font-tabular text-[var(--ink)] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--ink-muted)] mb-1">
                        Partner Name
                      </label>
                      <input
                        type="text"
                        value={splitPartnerName}
                        onChange={(e) => setSplitPartnerName(e.target.value)}
                        placeholder="Optional"
                        className="w-full min-h-[40px] rounded-xl bg-[var(--app-bg)] border border-[var(--glass-border)] px-3 text-xs font-semibold text-[var(--ink)] outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {cropError && <p className="text-xs font-bold text-[var(--credit-red)]">{cropError}</p>}

          <button
            type="button"
            onClick={handleCreateCrop}
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm tactile-key-primary active:scale-95 transition"
          >
            Save Crop
          </button>
        </div>
      </DetentSheetOverlay>

      {/* 3-SECOND EXPENSE SHEET */}
      <DetentSheetOverlay
        open={showExpenseSheet}
        onClose={() => !expSaving && setShowExpenseSheet(false)}
        title={
          expenseStep === 'category'
            ? 'Add Crop Expense'
            : AGRI_CATEGORY_META[expenseCategory].label
        }
        subtitle={selectedCrop ? `${selectedCrop.name} · ${selectedCrop.area} ${selectedCrop.areaUnit}` : ''}
        initialDetent="full"
      >
        {expenseStep === 'category' ? (
          <div className="space-y-3">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Step 1 of 2 · Tap what you spent on:
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {CATEGORY_LIST.map((cat) => {
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setExpenseCategory(cat.id);
                      setExpenseStep('details');
                      haptics.tap();
                    }}
                    className="min-h-[82px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-4 flex flex-col items-start justify-between gap-2 text-left hover:bg-[var(--brand-tint)] active:scale-95 transition"
                  >
                    <Icon className="w-5 h-5 text-[var(--ink)]" />
                    <span className="text-sm font-bold text-[var(--ink)]">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : expenseCategory === 'labour' ? (
          /* STEP 2 (LABOUR) */
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setExpenseStep('category')}
              className="text-xs font-semibold text-[var(--ink-muted)] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Change Category</span>
            </button>

            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Worker Name
              </label>
              <input
                type="text"
                value={expWorkerName}
                onChange={(e) => setExpWorkerName(e.target.value)}
                placeholder="Enter worker name (e.g. Ramesh)"
                className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
              />
              {businessWorkers.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2">
                  {businessWorkers.slice(0, 8).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => handleSelectWorkerForExpense(w.name, w.dailyRate)}
                      className={`min-h-[34px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                        expWorkerName.trim().toLowerCase() === w.name.toLowerCase()
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)]'
                      }`}
                    >
                      {w.name} ({formatINR(w.dailyRate)}/d)
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Days Worked
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={expDaysWorked}
                    onChange={(e) => setExpDaysWorked(e.target.value)}
                    className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handlePlusOneDay}
                    className="min-h-[46px] px-3 rounded-2xl bg-[var(--brand-tint)] border border-[var(--glass-border)] text-xs font-extrabold text-[var(--ink)] whitespace-nowrap shrink-0 active:scale-95 transition"
                  >
                    +1 Day
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Total Wage (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="400"
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-base font-extrabold font-tabular text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Date
                </label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={expQtyNote}
                  onChange={(e) => setExpQtyNote(e.target.value)}
                  placeholder="Weeding / Harvesting"
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold text-[var(--ink)] outline-none"
                />
              </div>
            </div>

            {expError && <p className="text-xs font-bold text-[var(--credit-red)]">{expError}</p>}

            <button
              type="button"
              disabled={expSaving}
              onClick={() => void handleSaveExpense('cash')}
              className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm tactile-key-primary disabled:opacity-60 active:scale-95 transition"
            >
              {expSaving ? 'Saving...' : 'Save Labour Expense'}
            </button>
          </div>
        ) : (
          /* STEP 2 (INPUTS & TRACTOR) */
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setExpenseStep('category')}
              className="text-xs font-semibold text-[var(--ink-muted)] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Change Category</span>
            </button>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="1100"
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-base font-extrabold font-tabular text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand)]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Date
                </label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Quantity / Note (Optional)
                </label>
                <input
                  type="text"
                  value={expQtyNote}
                  onChange={(e) => setExpQtyNote(e.target.value)}
                  placeholder="e.g. 4 Bags Urea"
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Bill / Bottle Photo (Optional)
                </label>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleExpensePhotoSelect(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-xs font-bold text-[var(--ink)] inline-flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <Camera className="w-4 h-4" />
                  <span>{expPhotoDataUrl ? 'Photo Attached ✓' : 'Snap Bill / Bottle'}</span>
                </button>
              </div>
            </div>

            {expenseCategory === 'pesticide' && (
              <label className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[var(--ink)]">15-Day Next Spray Reminder</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Shows an alert when it is time for the next spray
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={expSprayReminder}
                  onChange={(e) => setExpSprayReminder(e.target.checked)}
                  className="w-4 h-4 accent-[var(--brand)] shrink-0"
                />
              </label>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[var(--ink-muted)]">
                Dealer Name (Required only for Dealer Credit)
              </label>
              <input
                type="text"
                value={expDealerName}
                onChange={(e) => setExpDealerName(e.target.value)}
                placeholder="e.g. Sharma Krishi Kendra"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
              />
              {existingDealers.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {existingDealers.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setExpDealerName(d)}
                      className={`min-h-[32px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                        expDealerName.trim().toLowerCase() === d.toLowerCase()
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {expError && <p className="text-xs font-bold text-[var(--credit-red)]">{expError}</p>}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={expSaving}
                onClick={() => void handleSaveExpense('cash')}
                className="min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-xs disabled:opacity-60 active:scale-95 transition"
              >
                {expSaving ? 'Saving...' : 'Paid Cash'}
              </button>
              <button
                type="button"
                disabled={expSaving}
                onClick={() => void handleSaveExpense('dealer_credit')}
                className="min-h-[48px] rounded-2xl bg-[var(--credit-red)] text-white font-bold text-xs disabled:opacity-60 active:scale-95 transition"
              >
                Dealer Credit (Udhar)
              </button>
            </div>
          </div>
        )}
      </DetentSheetOverlay>

      {/* SMART CROP SALE SHEET */}
      <DetentSheetOverlay
        open={showSaleSheet}
        onClose={() => !saleSaving && setShowSaleSheet(false)}
        title="Add Crop Sale"
        subtitle={selectedCrop ? `${selectedCrop.name} harvest sale` : ''}
        initialDetent="full"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Qty</label>
              <input
                type="number"
                min="0.1"
                step="0.5"
                value={saleQty}
                onChange={(e) => setSaleQty(e.target.value)}
                placeholder="20"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Unit</label>
              <div className="grid grid-cols-2 gap-1">
                {(['Quintal', 'Bags'] as AgriSaleUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setSaleUnit(u)}
                    className={`min-h-[44px] rounded-xl text-[11px] font-bold transition ${
                      saleUnit === u
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {u === 'Quintal' ? 'Qtl' : 'Bags'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Rate (₹)
              </label>
              <input
                type="number"
                min="1"
                value={saleRate}
                onChange={(e) => setSaleRate(e.target.value)}
                placeholder="2400"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Deductions (- ₹)
              </label>
              <input
                type="number"
                min="0"
                value={saleDeduction}
                onChange={(e) => setSaleDeduction(e.target.value)}
                placeholder="0 (weighing / loading)"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Date</label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--debit-tint)] p-4 flex items-center justify-between font-tabular">
            <div>
              <p className="text-xs font-semibold text-[var(--debit-green)]">Net Sale Amount</p>
              {saleGross > 0 && (
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Gross {formatINR(saleGross)}
                  {parseFloat(saleDeduction) > 0
                    ? ` - ${formatINR(parseFloat(saleDeduction))}`
                    : ''}
                </p>
              )}
            </div>
            <p className="font-display text-2xl font-extrabold text-[var(--debit-green)]">
              {formatINR(saleNet)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSalePaymentMode('cash')}
              className={`min-h-[44px] rounded-2xl text-xs font-bold transition ${
                salePaymentMode === 'cash'
                  ? 'bg-[var(--debit-green)] text-white'
                  : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
              }`}
            >
              Cash Received
            </button>
            <button
              type="button"
              onClick={() => setSalePaymentMode('vyapari_credit')}
              className={`min-h-[44px] rounded-2xl text-xs font-bold transition ${
                salePaymentMode === 'vyapari_credit'
                  ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                  : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
              }`}
            >
              Vyapari Credit (Pending)
            </button>
          </div>

          {salePaymentMode === 'vyapari_credit' && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[var(--ink-muted)]">
                Buyer / Trader Name
              </label>
              <input
                type="text"
                value={saleBuyerName}
                onChange={(e) => setSaleBuyerName(e.target.value)}
                placeholder="e.g. Patel Grain Traders"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
              />
              {existingBuyers.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {existingBuyers.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSaleBuyerName(b)}
                      className={`min-h-[32px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                        saleBuyerName.trim().toLowerCase() === b.toLowerCase()
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)]'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
              Note (Optional)
            </label>
            <input
              type="text"
              value={saleNote}
              onChange={(e) => setSaleNote(e.target.value)}
              placeholder="e.g. Mandi lot #3"
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
            />
          </div>

          {saleError && <p className="text-xs font-bold text-[var(--credit-red)]">{saleError}</p>}

          <button
            type="button"
            disabled={saleSaving}
            onClick={() => void handleSaveSale()}
            className="w-full min-h-[48px] rounded-full bg-[var(--debit-green)] text-white font-bold text-sm disabled:opacity-60 active:scale-95 transition"
          >
            {saleSaving ? 'Saving...' : 'Save Crop Sale'}
          </button>
        </div>
      </DetentSheetOverlay>

      {/* PHOTO PREVIEW MODAL */}
      <DetentSheetOverlay
        open={Boolean(previewPhotoUrl)}
        onClose={() => setPreviewPhotoUrl(null)}
        title="Attached Photo"
        initialDetent="peek"
      >
        {previewPhotoUrl && (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewPhotoUrl}
              alt="Farm expense receipt"
              className="w-full max-h-[60dvh] object-contain rounded-2xl bg-black/40"
            />
            <button
              type="button"
              onClick={() => setPreviewPhotoUrl(null)}
              className="w-full min-h-[44px] rounded-full bg-[var(--surface-subtle)] text-xs font-bold text-[var(--ink)]"
            >
              Close Photo
            </button>
          </div>
        )}
      </DetentSheetOverlay>

      {/* DELETE CROP CONFIRM SHEET */}
      <DetentSheetOverlay
        open={Boolean(confirmDeleteCropId)}
        onClose={() => setConfirmDeleteCropId(null)}
        title="Delete Crop"
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            Delete this crop and all expenses and harvest sales recorded inside it? Worker advance
            notes in Labour remain safe.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmDeleteCropId(null)}
              className="min-h-[44px] rounded-full bg-[var(--surface-subtle)] text-xs font-bold text-[var(--ink)] flex items-center justify-center gap-1"
            >
              <X className="w-4 h-4" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDeleteCropId) {
                  deleteAgriCrop(confirmDeleteCropId);
                  setConfirmDeleteCropId(null);
                  setSelectedCropId(null);
                  showToast('Crop deleted');
                }
              }}
              className="min-h-[44px] rounded-full bg-[var(--credit-red)] text-white text-xs font-bold"
            >
              Yes, Delete
            </button>
          </div>
        </div>
      </DetentSheetOverlay>
    </div>
  );
};
