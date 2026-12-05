'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Archive,
  ArrowLeft,
  Bell,
  Briefcase,
  Bug,
  Calculator,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Edit3,
  FileText,
  FlaskConical,
  Home,
  Plus,
  RotateCcw,
  Share2,
  Sprout,
  Sun,
  Tractor,
  Trash2,
  Users,
  Wheat,
  Wrench,
  X,
} from 'lucide-react';
import {
  AGRI_CATEGORY_META,
  AGRI_CHANGED_EVENT,
  AGRI_CROP_STAGES,
  AGRI_REMINDER_META,
  AGRI_SEASON_TAGS,
  RECOMMENDED_CROPS,
  addCropExpenseWithWorkerSync,
  addCropSale,
  archiveAgriCrop,
  buildBataidarHisaabSlip,
  buildCropProfitWhatsAppSlip,
  computeCropSummary,
  computeFarmSummary,
  computeKantaNetWeight,
  createAgriCrop,
  deleteAgriCrop,
  deleteCropExpenseWithSync,
  deleteCropSale,
  ensureGeneralFarmCrop,
  formatAgriShortDate,
  getAgriTodayIso,
  getEffectiveCropExpenses,
  loadAgriState,
  markReminderDone,
  restoreAgriCrop,
  snoozeReminderDays,
  updateAgriCrop,
  updateCropExpense,
  updateCropSale,
  type AgriAreaUnit,
  type AgriBataidariModel,
  type AgriCrop,
  type AgriCropStage,
  type AgriExpense,
  type AgriExpenseCategory,
  type AgriExpensePaymentMode,
  type AgriLabourPaymentStatus,
  type AgriReminderType,
  type AgriSale,
  type AgriSalePaymentMode,
  type AgriSaleType,
  type AgriSaleUnit,
  type AgriStoreState,
  type AgriWageMode,
} from '@/lib/agriculture-store';
import {
  buildWhatsAppUrl,
  compressImageToDataUrl,
  formatINR,
  formatINRCompact,
  getAppCopy,
  getLocalDateKey,
} from '@/lib/i18n';
import { openExternalNativeUrl, saveAndShareDocument } from '@/lib/native-permissions';
import { buildCompleteBahiPdfBase64 } from '@/lib/pdf-statement';
import type { AccountKind, LanguageCode, LedgerAccount, TxDirection } from '@/types';
import { haptics } from '@/utils/haptics';
import { useBackStack } from '@/hooks/useBackStack';
import {
  SegmentedGlassStrip,
  dispatchIslandToast,
} from '@/src/components/LiquidGlassSystem';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import { OdometerNumber } from '../motion/OdometerNumber';
import { SmoothListContainer, SmoothListItem } from '../motion/SmoothListContainer';
import { SNAPPY_SPRING } from '../motion/SpatialMotionEngine';

export interface AgricultureHomeViewProps {
  businessId: string;
  farmName?: string;
  language?: LanguageCode;
  accounts: LedgerAccount[];
  searchQuery?: string;
  hideBalance?: boolean;
  sunlightMode?: boolean;
  onToggleSunlightMode?: () => void;
  onSyncLedgerParty: (payload: {
    customerName: string;
    kind: AccountKind;
    direction: TxDirection;
    amount: number;
    note?: string;
  }) => Promise<{ txId: string; accountId: string } | void>;
  onUnsyncLedgerTx?: (txId: string, accountId: string) => Promise<void>;
  onUpdateSyncedLedgerTx?: (
    txId: string,
    accountId: string,
    newAmount: number,
    note?: string
  ) => Promise<void>;
}

const CATEGORY_LIST: Array<{
  id: AgriExpenseCategory;
  label: string;
  shortLabel: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'fertilizer', label: 'Fertilizer / Urea', shortLabel: 'Fertilizer', color: '#10B981', icon: FlaskConical },
  { id: 'pesticide', label: 'Pesticide / Spray', shortLabel: 'Pesticide', color: '#F59E0B', icon: Bug },
  { id: 'seeds', label: 'Seeds', shortLabel: 'Seeds', color: '#3B82F6', icon: Sprout },
  { id: 'tractor', label: 'Tractor / Diesel', shortLabel: 'Tractor', color: '#8B5CF6', icon: Tractor },
  { id: 'labour', label: 'Labour', shortLabel: 'Labour', color: '#EC4899', icon: Briefcase },
  { id: 'other', label: 'Tools & Repairs', shortLabel: 'Repairs', color: '#64748B', icon: Wrench },
];

type HomeFilterPill = 'active' | 'due' | 'profitable' | 'archived';

export const AgricultureHomeView: React.FC<AgricultureHomeViewProps> = ({
  businessId,
  farmName = 'Agriculture & Farming',
  language = 'en',
  accounts,
  searchQuery = '',
  hideBalance = false,
  sunlightMode = false,
  onToggleSunlightMode,
  onSyncLedgerParty,
  onUnsyncLedgerTx,
  onUpdateSyncedLedgerTx,
}) => {
  const copy = getAppCopy(language);
  const hi = copy.isHindi;
  const [agriState, setAgriState] = useState<AgriStoreState>(() => loadAgriState());
  const [selectedCropId, setSelectedCropId] = useState<string | null>(null);
  const [homeFilter, setHomeFilter] = useState<HomeFilterPill>('active');
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // Add / Edit Crop modal
  const [showCropSheet, setShowCropSheet] = useState(false);
  const [editingCropId, setEditingCropId] = useState<string | null>(null);
  const [cropNameInput, setCropNameInput] = useState('');
  const [cropAreaInput, setCropAreaInput] = useState('5');
  const [cropAreaUnit, setCropAreaUnit] = useState<AgriAreaUnit>('Bigha');
  const [cropSeasonInput, setCropSeasonInput] = useState('Rabi 2026-27');
  const [cropTargetPriceInput, setCropTargetPriceInput] = useState('');
  const [showSplitOptions, setShowSplitOptions] = useState(false);
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitModel, setSplitModel] = useState<AgriBataidariModel>('full_share');
  const [splitOwnerPct, setSplitOwnerPct] = useState('50');
  const [splitPartnerName, setSplitPartnerName] = useState('');
  const [cropError, setCropError] = useState('');

  // Add Expense modal (2-tap Step 1 -> Step 2)
  const [showExpenseSheet, setShowExpenseSheet] = useState(false);
  const [expenseStep, setExpenseStep] = useState<'category' | 'details'>('category');
  const [expenseCategory, setExpenseCategory] = useState<AgriExpenseCategory>('fertilizer');
  const [expAmount, setExpAmount] = useState('');
  const [expQtyNote, setExpQtyNote] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expDate, setExpDate] = useState(() => getAgriTodayIso());
  const [expPaymentMode, setExpPaymentMode] = useState<AgriExpensePaymentMode>('cash');
  const [expDealerName, setExpDealerName] = useState('');
  const [expEnableReminder, setExpEnableReminder] = useState(false);
  const [expReminderType, setExpReminderType] = useState<AgriReminderType>('spray');
  const [expReminderDays, setExpReminderDays] = useState('15');
  const [expPhotoDataUrl, setExpPhotoDataUrl] = useState('');
  // Labour sub-fields inside Expense modal
  const [expWorkerName, setExpWorkerName] = useState('');
  const [expWageMode, setExpWageMode] = useState<AgriWageMode>('daily');
  const [expDaysWorked, setExpDaysWorked] = useState('1');
  const [expContractArea, setExpContractArea] = useState('1');
  const [expWageRate, setExpWageRate] = useState('400');
  const [expLabourPayStatus, setExpLabourPayStatus] = useState<AgriLabourPaymentStatus>('paid');
  const [expError, setExpError] = useState('');
  const [expSaving, setExpSaving] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Add Harvest Sale / Retention modal
  const [showSaleSheet, setShowSaleSheet] = useState(false);
  const [saleType, setSaleType] = useState<AgriSaleType>('market');
  const [saleQty, setSaleQty] = useState('');
  const [saleUnit, setSaleUnit] = useState<AgriSaleUnit>('Quintal');
  const [saleRate, setSaleRate] = useState('');
  const [saleDeduction, setSaleDeduction] = useState('');
  const [saleRetainedValue, setSaleRetainedValue] = useState('');
  const [salePaymentMode, setSalePaymentMode] = useState<AgriSalePaymentMode>('cash');
  const [saleBuyerName, setSaleBuyerName] = useState('');
  const [saleDate, setSaleDate] = useState(() => getAgriTodayIso());
  const [saleNote, setSaleNote] = useState('');
  // Mandi Kanta Calculator helper
  const [showKantaHelper, setShowKantaHelper] = useState(false);
  const [kantaGrossKg, setKantaGrossKg] = useState('');
  const [kantaBags, setKantaBags] = useState('');
  const [kantaBardanaKg, setKantaBardanaKg] = useState('0.7');
  const [kantaMoistureKg, setKantaMoistureKg] = useState('0');
  const [saleError, setSaleError] = useState('');
  const [saleSaving, setSaleSaving] = useState(false);

  // Inline Edit Expense / Sale modal
  const [editingExpense, setEditingExpense] = useState<AgriExpense | null>(null);
  const [editExpAmount, setEditExpAmount] = useState('');
  const [editExpQtyNote, setEditExpQtyNote] = useState('');
  const [editExpDate, setEditExpDate] = useState('');
  const [editExpNote, setEditExpNote] = useState('');

  const [editingSale, setEditingSale] = useState<AgriSale | null>(null);
  const [editSaleQty, setEditSaleQty] = useState('');
  const [editSaleRate, setEditSaleRate] = useState('');
  const [editSaleDed, setEditSaleDed] = useState('');
  const [editSaleDate, setEditSaleDate] = useState('');
  const [editSaleNote, setEditSaleNote] = useState('');

  // Confirm delete crop
  const [confirmDeleteCropId, setConfirmDeleteCropId] = useState<string | null>(null);

  useBackStack(Boolean(selectedCropId), () => setSelectedCropId(null));
  useBackStack(Boolean(previewPhotoUrl), () => setPreviewPhotoUrl(null));
  useBackStack(showCropSheet, () => setShowCropSheet(false));
  useBackStack(showExpenseSheet && !expSaving, () => setShowExpenseSheet(false));
  useBackStack(showSaleSheet && !saleSaving, () => setShowSaleSheet(false));
  useBackStack(Boolean(editingExpense), () => setEditingExpense(null));
  useBackStack(Boolean(editingSale), () => setEditingSale(null));
  useBackStack(Boolean(confirmDeleteCropId), () => setConfirmDeleteCropId(null));

  const refresh = useCallback(() => {
    setAgriState(loadAgriState());
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      ensureGeneralFarmCrop(businessId);
      refresh();
    });
    return () => {
      active = false;
    };
  }, [businessId, refresh]);

  useEffect(() => {
    window.addEventListener(AGRI_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(AGRI_CHANGED_EVENT, refresh);
  }, [refresh]);

  const showToast = (msg: string) => {
    dispatchIslandToast({ kind: 'info', title: msg });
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

  const businessWorkerEntries = useMemo(
    () => agriState.workerEntries.filter((we) => we.businessId === businessId),
    [agriState.workerEntries, businessId]
  );

  const todayIso = getAgriTodayIso();

  const farmSummary = useMemo(
    () =>
      computeFarmSummary(
        businessCrops,
        businessExpenses,
        businessSales,
        todayIso,
        businessWorkerEntries,
        homeFilter === 'archived' ? 'archived' : 'active'
      ),
    [businessCrops, businessExpenses, businessSales, todayIso, businessWorkerEntries, homeFilter]
  );

  const filteredCrops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return businessCrops
      .filter((crop) => {
        const status = crop.status || 'active';
        if (homeFilter === 'archived') {
          if (status !== 'archived') return false;
        } else {
          if (status === 'archived') return false;
        }

        const sum = computeCropSummary(
          crop,
          businessExpenses,
          businessSales,
          todayIso,
          businessWorkerEntries
        );
        if (homeFilter === 'due' && sum.dueReminders.filter((r) => r.isDue).length === 0) {
          return false;
        }
        if (homeFilter === 'profitable' && sum.netProfit <= 0) {
          return false;
        }

        if (!q) return true;
        if (crop.name.toLowerCase().includes(q)) return true;
        if ((crop.seasonTag || '').toLowerCase().includes(q)) return true;
        const effectiveExps = getEffectiveCropExpenses(
          crop.id,
          businessExpenses,
          businessWorkerEntries
        );
        const hasMatchingExp = effectiveExps.some(
          (e) =>
            (e.dealerName || '').toLowerCase().includes(q) ||
            (e.workerName || '').toLowerCase().includes(q) ||
            (e.quantityNote || '').toLowerCase().includes(q) ||
            AGRI_CATEGORY_META[e.category].label.toLowerCase().includes(q)
        );
        if (hasMatchingExp) return true;
        return businessSales.some(
          (s) => s.cropId === crop.id && (s.buyerName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Pin General Farm & Maintenance after real crops or keep clean ordering
        if (a.isSystemGeneral && !b.isSystemGeneral) return 1;
        if (!a.isSystemGeneral && b.isSystemGeneral) return -1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [
    businessCrops,
    businessExpenses,
    businessSales,
    businessWorkerEntries,
    homeFilter,
    searchQuery,
    todayIso,
  ]);

  const selectedCrop: AgriCrop | null = useMemo(
    () => businessCrops.find((c) => c.id === selectedCropId) || null,
    [businessCrops, selectedCropId]
  );

  const selectedCropSummary = useMemo(
    () =>
      selectedCrop
        ? computeCropSummary(
            selectedCrop,
            businessExpenses,
            businessSales,
            todayIso,
            businessWorkerEntries
          )
        : null,
    [selectedCrop, businessExpenses, businessSales, todayIso, businessWorkerEntries]
  );

  const selectedCropEffectiveExpenses = useMemo(
    () =>
      selectedCrop
        ? getEffectiveCropExpenses(selectedCrop.id, businessExpenses, businessWorkerEntries)
        : [],
    [selectedCrop, businessExpenses, businessWorkerEntries]
  );

  const cropTimeline = useMemo(() => {
    if (!selectedCrop) return [];
    const items: Array<
      | { kind: 'expense'; date: string; createdAt: string; item: AgriExpense }
      | { kind: 'sale'; date: string; createdAt: string; item: AgriSale }
    > = [
      ...selectedCropEffectiveExpenses.map((item) => ({
        kind: 'expense' as const,
        date: item.date,
        createdAt: item.createdAt,
        item,
      })),
      ...businessSales
        .filter((s) => s.cropId === selectedCrop.id)
        .map((item) => ({ kind: 'sale' as const, date: item.date, createdAt: item.createdAt, item })),
    ];
    return items.sort((a, b) => {
      const dc = b.date.localeCompare(a.date);
      return dc !== 0 ? dc : b.createdAt.localeCompare(a.createdAt);
    });
  }, [selectedCrop, selectedCropEffectiveExpenses, businessSales]);

  const lastNonLabourExpense = useMemo(() => {
    if (!selectedCrop) return null;
    const nonLab = businessExpenses
      .filter((e) => e.cropId === selectedCrop.id && e.category !== 'labour')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return nonLab[0] || null;
  }, [selectedCrop, businessExpenses]);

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

  const masked = (amt: number) => (hideBalance ? '•••••' : formatINRCompact(amt));
  const maskedFull = (amt: number) => (hideBalance ? '•••••' : formatINR(amt));

  const openAddCropModal = () => {
    setEditingCropId(null);
    setCropNameInput('');
    setCropAreaInput('5');
    setCropAreaUnit('Bigha');
    setCropSeasonInput('Rabi 2026-27');
    setCropTargetPriceInput('');
    setShowSplitOptions(false);
    setSplitEnabled(false);
    setSplitModel('full_share');
    setSplitOwnerPct('50');
    setSplitPartnerName('');
    setCropError('');
    setShowCropSheet(true);
  };

  const openEditCropModal = (crop: AgriCrop) => {
    setEditingCropId(crop.id);
    setCropNameInput(crop.name);
    setCropAreaInput(String(crop.area || ''));
    setCropAreaUnit(crop.areaUnit);
    setCropSeasonInput(crop.seasonTag || 'Rabi 2026-27');
    setCropTargetPriceInput(crop.targetPricePerUnit ? String(crop.targetPricePerUnit) : '');
    const hasSplit = Boolean(crop.partnerSplit?.enabled);
    setShowSplitOptions(hasSplit);
    setSplitEnabled(hasSplit);
    setSplitModel(crop.partnerSplit?.model || 'full_share');
    setSplitOwnerPct(String(crop.partnerSplit?.ownerPct ?? 50));
    setSplitPartnerName(crop.partnerSplit?.partnerName || '');
    setCropError('');
    setShowCropSheet(true);
  };

  const handleSaveCrop = () => {
    setCropError('');
    if (!cropNameInput.trim()) {
      setCropError('Enter crop name (e.g. Wheat or Soybean).');
      return;
    }
    const areaNum = parseFloat(cropAreaInput);
    const isGeneral =
      editingCropId && businessCrops.find((c) => c.id === editingCropId)?.isSystemGeneral;
    if (!isGeneral && (!Number.isFinite(areaNum) || areaNum <= 0)) {
      setCropError('Enter land area greater than 0.');
      return;
    }

    const ownerPctNum = Math.min(100, Math.max(0, parseFloat(splitOwnerPct) || 50));
    const targetPriceNum = parseFloat(cropTargetPriceInput) || 0;
    const splitPayload = splitEnabled
      ? {
          enabled: true,
          model: splitModel,
          partnerName: splitPartnerName.trim() || 'Partner',
          ownerPct: ownerPctNum,
          partnerPct: Math.round((100 - ownerPctNum) * 100) / 100,
        }
      : { enabled: false, ownerPct: 100, partnerPct: 0 };

    if (editingCropId) {
      updateAgriCrop(editingCropId, {
        ...(isGeneral ? {} : { name: cropNameInput.trim(), area: areaNum, areaUnit: cropAreaUnit }),
        seasonTag: cropSeasonInput,
        targetPricePerUnit: targetPriceNum,
        partnerSplit: splitPayload,
      });
      haptics.success();
      setShowCropSheet(false);
      showToast('Crop updated');
      return;
    }

    const created = createAgriCrop({
      businessId,
      name: cropNameInput.trim(),
      area: areaNum,
      areaUnit: cropAreaUnit,
      seasonTag: cropSeasonInput,
      targetPricePerUnit: targetPriceNum > 0 ? targetPriceNum : undefined,
      ...(splitEnabled ? { partnerSplit: splitPayload } : {}),
    });
    haptics.success();
    setShowCropSheet(false);
    setHomeFilter('active');
    setSelectedCropId(created.id);
    showToast(`${created.name} added`);
  };

  const openExpenseModal = (preset?: AgriExpense) => {
    setExpenseStep(preset ? 'details' : 'category');
    setExpenseCategory(preset?.category || 'fertilizer');
    setExpAmount(preset ? String(preset.amount) : '');
    setExpQtyNote(preset?.quantityNote || '');
    setExpNote(preset?.note || '');
    setExpDate(getAgriTodayIso());
    setExpPaymentMode(preset?.paymentMode || 'cash');
    setExpDealerName(preset?.dealerName || '');
    setExpEnableReminder(false);
    setExpReminderType('spray');
    setExpReminderDays('15');
    setExpPhotoDataUrl('');
    setExpWorkerName('');
    setExpWageMode('daily');
    setExpDaysWorked('1');
    setExpContractArea(selectedCrop?.area ? String(selectedCrop.area) : '1');
    setExpWageRate('400');
    setExpLabourPayStatus('paid');
    setExpError('');
    setShowExpenseSheet(true);
  };

  const handleSelectExpenseCategory = (cat: AgriExpenseCategory) => {
    setExpenseCategory(cat);
    if (cat === 'pesticide') {
      setExpReminderType('spray');
      setExpReminderDays('15');
    } else if (cat === 'tractor') {
      setExpReminderType('irrigation');
      setExpReminderDays('12');
    } else if (cat === 'fertilizer') {
      setExpReminderType('fertilizer');
      setExpReminderDays('20');
    }
    setExpEnableReminder(false);
    setExpenseStep('details');
    haptics.tap();
  };

  const handlePhotoUpload = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, { maxSide: 720, maxBytes: 120000 });
      setExpPhotoDataUrl(dataUrl);
      haptics.tap();
    } catch {
      setExpError('Could not read photo. Please try a smaller image.');
    } finally {
      ev.target.value = '';
    }
  };

  const recalcLabourAmount = (
    mode: AgriWageMode,
    daysStr: string,
    areaStr: string,
    rateStr: string
  ) => {
    const rate = parseFloat(rateStr) || 0;
    if (mode === 'daily') {
      const d = parseFloat(daysStr) || 0;
      if (d > 0 && rate > 0) setExpAmount(String(Math.round(d * rate)));
    } else if (mode === 'theka_area') {
      const a = parseFloat(areaStr) || 0;
      if (a > 0 && rate > 0) setExpAmount(String(Math.round(a * rate)));
    }
  };

  const handleSaveExpense = async () => {
    if (!selectedCrop) return;
    setExpError('');
    const amt = parseFloat(expAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setExpError('Enter an amount greater than ₹0.');
      return;
    }
    if (
      expenseCategory !== 'labour' &&
      expPaymentMode === 'dealer_credit' &&
      !expDealerName.trim()
    ) {
      setExpError('Enter Dealer / Krishi Kendra name for Udhaar.');
      return;
    }

    setExpSaving(true);
    try {
      let linkedDealerTxId: string | undefined;
      let linkedAccountId: string | undefined;

      if (expenseCategory !== 'labour' && expPaymentMode === 'dealer_credit') {
        const syncRes = await onSyncLedgerParty({
          customerName: expDealerName.trim(),
          kind: 'supplier',
          direction: 'received',
          amount: amt,
          note: `${selectedCrop.name}: ${AGRI_CATEGORY_META[expenseCategory].shortLabel}${
            expQtyNote.trim() ? ` (${expQtyNote.trim()})` : ''
          }`,
        });
        if (syncRes && typeof syncRes === 'object') {
          linkedDealerTxId = syncRes.txId;
          linkedAccountId = syncRes.accountId;
        }
      }

      const days = Math.max(0.25, parseFloat(expDaysWorked) || 1);
      const areaVal = parseFloat(expContractArea) || 0;
      const rateVal = parseFloat(expWageRate) || 0;
      const reminderDaysNum = expEnableReminder ? Math.max(1, parseInt(expReminderDays, 10) || 15) : undefined;

      const res = addCropExpenseWithWorkerSync({
        businessId,
        cropId: selectedCrop.id,
        category: expenseCategory,
        amount: amt,
        date: expDate,
        quantityNote: expQtyNote.trim() || undefined,
        note: expNote.trim() || undefined,
        photoDataUrl: expPhotoDataUrl || undefined,
        paymentMode: expenseCategory === 'labour' ? 'cash' : expPaymentMode,
        dealerName: expDealerName.trim() || undefined,
        linkedDealerTxId,
        linkedAccountId,
        reminderType: expEnableReminder ? expReminderType : undefined,
        reminderDays: reminderDaysNum,
        workerName: expenseCategory === 'labour' ? expWorkerName.trim() || undefined : undefined,
        daysWorked: expenseCategory === 'labour' ? days : undefined,
        wageMode: expenseCategory === 'labour' ? expWageMode : undefined,
        contractArea: expenseCategory === 'labour' && expWageMode === 'theka_area' ? areaVal : undefined,
        wageRate: expenseCategory === 'labour' ? rateVal : undefined,
        paymentStatus:
          expenseCategory === 'labour'
            ? expWorkerName.trim()
              ? expLabourPayStatus
              : 'paid'
            : undefined,
      });

      haptics.success();
      setShowExpenseSheet(false);

      if (expenseCategory === 'labour') {
        if (!expWorkerName.trim()) {
          showToast(`Logged ₹${amt} to Daily Cash Labour`);
        } else {
          showToast(
            `${res.workerCreated ? 'Created worker & synced' : 'Synced'} ${res.worker?.name} (${
              expLabourPayStatus === 'unpaid' ? 'Unpaid Baaki' : 'Paid'
            })`
          );
        }
      } else if (expPaymentMode === 'dealer_credit') {
        showToast(`Saved Udhaar · Synced to ${expDealerName.trim()}`);
      } else if (reminderDaysNum) {
        showToast(`Saved + ${AGRI_REMINDER_META[expReminderType].label} in ${reminderDaysNum}d`);
      } else {
        showToast(`${AGRI_CATEGORY_META[expenseCategory].shortLabel} saved`);
      }
    } catch (err) {
      setExpError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setExpSaving(false);
    }
  };

  const openSaleModal = () => {
    setSaleType('market');
    setSaleQty('');
    setSaleUnit('Quintal');
    setSaleRate(selectedCrop?.targetPricePerUnit ? String(selectedCrop.targetPricePerUnit) : '');
    setSaleDeduction('');
    setSaleRetainedValue('');
    setSalePaymentMode('cash');
    setSaleBuyerName('');
    setSaleDate(getAgriTodayIso());
    setSaleNote('');
    setShowKantaHelper(false);
    setKantaGrossKg('');
    setKantaBags('');
    setKantaBardanaKg('0.7');
    setKantaMoistureKg('0');
    setSaleError('');
    setShowSaleSheet(true);
  };

  const kantaNetKg = useMemo(
    () =>
      computeKantaNetWeight({
        grossWeight: parseFloat(kantaGrossKg) || 0,
        bagCount: parseFloat(kantaBags) || 0,
        bardanaPerBagKg: parseFloat(kantaBardanaKg) || 0,
        moistureKatotiKg: parseFloat(kantaMoistureKg) || 0,
      }),
    [kantaGrossKg, kantaBags, kantaBardanaKg, kantaMoistureKg]
  );

  const saleGross = useMemo(() => {
    if (saleType === 'self_retention') return 0;
    const q = parseFloat(saleQty) || 0;
    const r = parseFloat(saleRate) || 0;
    return Math.max(0, Math.round(q * r * 100) / 100);
  }, [saleType, saleQty, saleRate]);

  const saleNet = useMemo(() => {
    if (saleType === 'self_retention') return 0;
    const ded = Math.max(0, parseFloat(saleDeduction) || 0);
    return Math.max(0, Math.round((saleGross - ded) * 100) / 100);
  }, [saleType, saleGross, saleDeduction]);

  const handleSaveSale = async () => {
    if (!selectedCrop) return;
    setSaleError('');
    const qty = parseFloat(saleQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setSaleError('Enter quantity greater than 0.');
      return;
    }

    if (saleType === 'market') {
      const rate = parseFloat(saleRate);
      if (!Number.isFinite(rate) || rate <= 0) {
        setSaleError('Enter selling rate per unit.');
        return;
      }
      if (saleNet <= 0) {
        setSaleError('Net amount after deductions must be greater than ₹0.');
        return;
      }
      if (salePaymentMode === 'vyapari_credit' && !saleBuyerName.trim()) {
        setSaleError('Enter Crop Buyer / Arthiya name for Udhaar.');
        return;
      }
    }

    setSaleSaving(true);
    try {
      let linkedDealerTxId: string | undefined;
      let linkedAccountId: string | undefined;

      if (saleType === 'market' && salePaymentMode === 'vyapari_credit') {
        const syncRes = await onSyncLedgerParty({
          customerName: saleBuyerName.trim(),
          kind: 'customer',
          direction: 'given',
          amount: saleNet,
          note: `Sold ${qty} ${saleUnit} ${selectedCrop.name}`,
        });
        if (syncRes && typeof syncRes === 'object') {
          linkedDealerTxId = syncRes.txId;
          linkedAccountId = syncRes.accountId;
        }
      }

      addCropSale({
        businessId,
        cropId: selectedCrop.id,
        saleType,
        qty,
        unit: saleUnit,
        ratePerUnit: saleType === 'self_retention' ? 0 : parseFloat(saleRate) || 0,
        deductionAmount: saleType === 'self_retention' ? 0 : parseFloat(saleDeduction) || 0,
        ...(showKantaHelper && kantaGrossKg
          ? {
              grossWeight: parseFloat(kantaGrossKg) || 0,
              bagCount: parseFloat(kantaBags) || 0,
              bardanaPerBag: parseFloat(kantaBardanaKg) || 0,
              moistureKatoti: parseFloat(kantaMoistureKg) || 0,
              netPayableWeight: kantaNetKg,
            }
          : {}),
        estimatedRetainedValue:
          saleType === 'self_retention' ? parseFloat(saleRetainedValue) || 0 : undefined,
        paymentMode: saleType === 'self_retention' ? 'cash' : salePaymentMode,
        buyerName:
          saleType === 'market' && salePaymentMode === 'vyapari_credit'
            ? saleBuyerName.trim()
            : undefined,
        linkedDealerTxId,
        linkedAccountId,
        date: saleDate,
        note: saleNote.trim() || undefined,
      });

      haptics.success();
      setShowSaleSheet(false);
      if (saleType === 'self_retention') {
        showToast(`Saved ${qty} ${saleUnit} retained for Home/Seed (₹0 cash sale)`);
      } else {
        showToast(
          salePaymentMode === 'vyapari_credit'
            ? `Sale saved & synced to ${saleBuyerName.trim()}`
            : `Sale saved (+${formatINRCompact(saleNet)})`
        );
      }
    } catch (err) {
      setSaleError(err instanceof Error ? err.message : 'Failed to save harvest entry.');
    } finally {
      setSaleSaving(false);
    }
  };

  // =========================================================================
  // SUB-VIEW: CROP DETAIL LEDGER
  // =========================================================================
  if (selectedCrop && selectedCropSummary) {
    const isProfit = selectedCropSummary.netProfit >= 0;
    const stageIdx = AGRI_CROP_STAGES.findIndex((s) => s.id === (selectedCrop.stage || 'growing'));
    const maxCatSpend = Math.max(1, selectedCropSummary.totalSpent);

    return (
      <div className="space-y-4 pb-32 pt-1">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setSelectedCropId(null);
            }}
            className="min-h-[44px] px-3 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 active:scale-95 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{hi ? 'फसल' : 'All Crops'}</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openEditCropModal(selectedCrop)}
              aria-label="Edit crop"
              className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                void openExternalNativeUrl(
                  buildWhatsAppUrl(
                    '',
                    buildCropProfitWhatsAppSlip(selectedCrop, selectedCropSummary, farmName)
                  )
                );
              }}
              aria-label="Share Crop Slip"
              className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--debit-tint)] text-[var(--debit-green)] flex items-center justify-center active:scale-95 transition"
            >
              <Share2 className="w-4 h-4" />
            </button>
            {!selectedCrop.isSystemGeneral && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if ((selectedCrop.status || 'active') === 'archived') {
                      restoreAgriCrop(selectedCrop.id);
                      showToast('Crop restored to Active');
                    } else {
                      archiveAgriCrop(selectedCrop.id);
                      showToast('Harvest Closed · Moved to Past Seasons');
                    }
                    haptics.tap();
                  }}
                  aria-label="Archive or restore crop"
                  className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
                >
                  {(selectedCrop.status || 'active') === 'archived' ? (
                    <RotateCcw className="w-4 h-4" />
                  ) : (
                    <Archive className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteCropId(selectedCrop.id)}
                  aria-label="Delete crop"
                  className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--credit-tint)] text-[var(--credit-red)] flex items-center justify-center active:scale-95 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Crop Profit & Analytics Card */}
        <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="font-display text-xl font-extrabold text-[var(--ink)] truncate">
                  {selectedCrop.name}
                </h1>
                {selectedCrop.seasonTag && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink-muted)]">
                    {selectedCrop.seasonTag}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-[var(--ink-muted)] mt-0.5">
                {selectedCrop.isSystemGeneral
                  ? 'Tractor repair, borewell motor, fencing & farm upkeep'
                  : `${selectedCrop.area} ${selectedCrop.areaUnit} · ${selectedCropSummary.expenseCount} expenses · ${selectedCropSummary.saleCount} harvest logs`}
              </p>
            </div>
            {!selectedCrop.isSystemGeneral && selectedCrop.area > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-semibold font-tabular text-[var(--ink)] shrink-0">
                {hideBalance
                  ? '••••'
                  : `${formatINRCompact(selectedCropSummary.profitPerUnit)}/${selectedCrop.areaUnit}`}
              </span>
            )}
          </div>

          {/* 1-Tap Growth Stage Progress (only for real crops) */}
          {!selectedCrop.isSystemGeneral && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {AGRI_CROP_STAGES.map((st, idx) => {
                const active = st.id === (selectedCrop.stage || 'growing');
                const passed = stageIdx >= idx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      updateAgriCrop(selectedCrop.id, { stage: st.id });
                      haptics.tap();
                      showToast(`Stage: ${st.label}`);
                    }}
                    className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition ${
                      active
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : passed
                          ? 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Spent / Sold / Net Hero */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--glass-border)] font-tabular">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                {hi ? 'खर्च' : 'Spent'}
              </p>
              <p className="text-base font-extrabold text-[var(--credit-red)] mt-0.5 truncate">
                {masked(selectedCropSummary.totalSpent)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                {hi ? 'बिक्री' : 'Sold'}
              </p>
              <p className="text-base font-extrabold text-[var(--debit-green)] mt-0.5 truncate">
                {masked(selectedCropSummary.totalSold)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                {hi ? 'मुनाफा' : 'Net Profit'}
              </p>
              <p
                className={`text-base font-extrabold mt-0.5 truncate ${
                  isProfit ? 'text-[var(--debit-green)]' : 'text-[var(--credit-red)]'
                }`}
              >
                {hideBalance
                  ? '•••••'
                  : `${isProfit ? '+' : '-'}${formatINRCompact(Math.abs(selectedCropSummary.netProfit))}`}
              </p>
            </div>
          </div>

          {/* Break-Even & Yield Metrics */}
          {!selectedCrop.isSystemGeneral &&
            (selectedCropSummary.breakEvenQty ||
              selectedCropSummary.totalSoldQty > 0 ||
              selectedCropSummary.retainedQty > 0) && (
              <div className="rounded-2xl bg-[var(--surface-subtle)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-tabular">
                {selectedCropSummary.costPerUnitSold > 0 && (
                  <span className="font-semibold text-[var(--ink)]">
                    Cost/Unit: <strong>{formatINRCompact(selectedCropSummary.costPerUnitSold)}</strong>
                  </span>
                )}
                {selectedCropSummary.breakEvenQty !== null && (
                  <span className="font-semibold text-[var(--ink-muted)]">
                    Break-Even:{' '}
                    <strong className="text-[var(--ink)]">
                      {selectedCropSummary.breakEvenQty} {selectedCropSummary.soldUnitLabel}
                    </strong>
                  </span>
                )}
                {selectedCropSummary.retainedQty > 0 && (
                  <span className="font-semibold text-[var(--alert-amber)]">
                    Home/Seed Kept: {selectedCropSummary.retainedQty} {selectedCropSummary.retainedUnitLabel}
                  </span>
                )}
              </div>
            )}

          {/* Bataidari (Split Farming) Card */}
          {selectedCrop.partnerSplit?.enabled && selectedCropSummary.ownerProfitShare !== null && (
            <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 py-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Users className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                  <span className="font-bold text-[var(--ink)] truncate">
                    Bataidari ({selectedCrop.partnerSplit.partnerName || 'Partner'})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    void openExternalNativeUrl(
                      buildWhatsAppUrl(
                        '',
                        buildBataidarHisaabSlip(selectedCrop, selectedCropSummary, farmName)
                      )
                    );
                  }}
                  className="px-2.5 py-1 rounded-full bg-[var(--debit-tint)] text-[var(--debit-green)] text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0"
                >
                  <Share2 className="w-3 h-3" />
                  <span>{hi ? 'शेयर' : 'Share Hisaab'}</span>
                </button>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {selectedCrop.partnerSplit.model === 'harvest_only'
                  ? 'Model B: Owner bears 100% expense · Harvest split'
                  : 'Model A (Aadhi-Aadhi): Expense & Harvest both split'}{' '}
                ({selectedCrop.partnerSplit.ownerPct}% / {selectedCrop.partnerSplit.partnerPct}%)
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 font-tabular border-t border-[var(--glass-border)]">
                <div>
                  <span className="text-[10px] text-[var(--ink-muted)] block">
                    Owner Expense ({selectedCrop.partnerSplit.model === 'harvest_only' ? '100%' : `${selectedCrop.partnerSplit.ownerPct}%`})
                  </span>
                  <strong className="text-[var(--credit-red)] text-xs">
                    {maskedFull(selectedCropSummary.ownerSpentShare)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--ink-muted)] block">
                    Owner Harvest ({selectedCrop.partnerSplit.ownerPct}%)
                  </span>
                  <strong className="text-[var(--debit-green)] text-xs">
                    {maskedFull(selectedCropSummary.ownerSoldShare)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--ink-muted)] block">
                    {selectedCropSummary.ownerProfitShare < 0 ? 'My Loss Share (Nuksaan)' : 'My Net Share'}
                  </span>
                  <strong
                    className={
                      selectedCropSummary.ownerProfitShare >= 0
                        ? 'text-[var(--debit-green)] text-sm'
                        : 'text-[var(--credit-red)] text-sm'
                    }
                  >
                    {maskedFull(selectedCropSummary.ownerProfitShare)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--ink-muted)] block">
                    {(selectedCropSummary.partnerProfitShare ?? 0) < 0
                      ? `${selectedCrop.partnerSplit.partnerName || 'Partner'} Loss Share`
                      : `${selectedCrop.partnerSplit.partnerName || 'Partner'} Share`}
                  </span>
                  <strong
                    className={
                      (selectedCropSummary.partnerProfitShare ?? 0) < 0
                        ? 'text-[var(--credit-red)] text-sm'
                        : 'text-[var(--ink)] text-sm'
                    }
                  >
                    {maskedFull(selectedCropSummary.partnerProfitShare ?? 0)}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* Visual Expense Breakdown Bar */}
          {selectedCropSummary.totalSpent > 0 && (
            <div className="space-y-2 pt-1">
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--surface-subtle)]">
                {CATEGORY_LIST.map((cat) => {
                  const val = selectedCropSummary.categoryTotals[cat.id];
                  if (val <= 0) return null;
                  const pct = Math.max(4, Math.round((val / maxCatSpend) * 100));
                  return (
                    <div
                      key={cat.id}
                      style={{ width: `${pct}%`, backgroundColor: cat.color }}
                      title={`${cat.shortLabel}: ${formatINR(val)}`}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_LIST.map((cat) => {
                  const val = selectedCropSummary.categoryTotals[cat.id];
                  if (val <= 0) return null;
                  return (
                    <span
                      key={cat.id}
                      className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[10px] font-semibold font-tabular text-[var(--ink)] inline-flex items-center gap-1"
                    >
                      <span
                        className="w-2 h-2 rounded-full inline-block"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.shortLabel}: {formatINRCompact(val)}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Due Reminders inside Crop */}
          {selectedCropSummary.dueReminders.map((rem) => (
            <div
              key={rem.expenseId}
              className={`rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
                rem.isDue
                  ? 'bg-[var(--alert-tint)] text-[var(--alert-amber)]'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 shrink-0" />
                <span className="font-bold truncate">
                  {rem.label} {rem.isDue ? 'Due' : `on ${formatAgriShortDate(rem.dueDate)}`}
                  {rem.note ? ` · ${rem.note}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    snoozeReminderDays(rem.expenseId, 3);
                    showToast('Snoozed 3 days');
                  }}
                  className="px-2 py-1 rounded-full bg-[var(--surface)] text-[10px] font-bold text-[var(--ink)]"
                >
                  +3d
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markReminderDone(rem.expenseId);
                    showToast('Reminder marked done');
                  }}
                  className="px-2 py-1 rounded-full bg-[var(--debit-green)] text-white text-[10px] font-bold"
                >
                  Done
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Action Buttons (+ Expense, + Harvest Sale, Quick Repeat) */}
        <div className="space-y-2">
          <div className={`grid gap-2.5 ${selectedCrop.isSystemGeneral ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <motion.button
              whileTap={{ scale: 0.97 }}
              transition={SNAPPY_SPRING}
              type="button"
              onClick={() => openExpenseModal()}
              className="min-h-[48px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-xs flex items-center justify-center gap-1.5 tactile-key-primary"
            >
              <Plus className="w-4 h-4" />
              <span>{hi ? 'खर्च' : 'Add Expense'}</span>
            </motion.button>
            {!selectedCrop.isSystemGeneral && (
              <motion.button
                whileTap={{ scale: 0.97 }}
                transition={SNAPPY_SPRING}
                type="button"
                onClick={openSaleModal}
                className="min-h-[48px] rounded-2xl bg-[var(--debit-green)] text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Wheat className="w-4 h-4" />
                <span>{hi ? 'बिक्री' : 'Harvest Sale'}</span>
              </motion.button>
            )}
          </div>

          {lastNonLabourExpense && (
            <button
              type="button"
              onClick={() => openExpenseModal(lastNonLabourExpense)}
              className="w-full min-h-[38px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-[11px] font-semibold text-[var(--ink-muted)] flex items-center justify-between"
            >
              <span className="truncate">
                Repeat Last: {AGRI_CATEGORY_META[lastNonLabourExpense.category].shortLabel} (
                {formatINR(lastNonLabourExpense.amount)}
                {lastNonLabourExpense.quantityNote ? ` · ${lastNonLabourExpense.quantityNote}` : ''})
              </span>
              <span className="text-[var(--ink)] font-bold shrink-0 ml-2">Repeat →</span>
            </button>
          )}
        </div>

        {/* Timeline */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-[var(--ink-muted)] px-1">Crop History (Parchi)</p>
          {cropTimeline.length === 0 ? (
            <div className="rounded-[24px] ios27-ceramic-tile p-6 text-center space-y-1.5">
              <p className="text-sm font-bold text-[var(--ink)]">No entries yet</p>
              <p className="text-xs text-[var(--ink-muted)]">
                Log fertilizer, spray, tractor, labour, or harvest sales in 2 taps.
              </p>
            </div>
          ) : (
            cropTimeline.map((entry) => {
              if (entry.kind === 'expense') {
                const exp = entry.item;
                const catMeta = CATEGORY_LIST.find((c) => c.id === exp.category) || CATEGORY_LIST[0];
                const Icon = catMeta.icon;
                return (
                  <div
                    key={exp.id}
                    className="rounded-[20px] ios27-ceramic-tile px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[var(--ink)]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                            {catMeta.shortLabel}
                            {exp.quantityNote ? ` · ${exp.quantityNote}` : ''}
                          </p>
                          {exp.paymentMode === 'dealer_credit' && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--credit-tint)] text-[var(--credit-red)] text-[10px] font-bold">
                              Udhaar
                            </span>
                          )}
                          {exp.paymentMode === 'upi_bank' && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] text-[10px] font-bold">
                              UPI
                            </span>
                          )}
                          {exp.category === 'labour' && exp.paymentStatus === 'unpaid' && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--alert-tint)] text-[var(--alert-amber)] text-[10px] font-bold">
                              Baaki
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] truncate">
                          {formatAgriShortDate(exp.date)}
                          {exp.dealerName ? ` · ${exp.dealerName}` : ''}
                          {exp.workerName ? ` · ${exp.workerName}` : ''}
                          {exp.note ? ` · ${exp.note}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 font-tabular">
                      {exp.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewPhotoUrl(exp.photoDataUrl || null)}
                          aria-label="View parchi photo"
                          className="w-8 h-8 rounded-lg overflow-hidden border border-[var(--glass-border)]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={exp.photoDataUrl}
                            alt="Parchi"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )}
                      <span className="text-sm font-extrabold text-[var(--credit-red)]">
                        -{masked(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpense(exp);
                          setEditExpAmount(String(exp.amount));
                          setEditExpQtyNote(exp.quantityNote || '');
                          setEditExpDate(exp.date);
                          setEditExpNote(exp.note || '');
                        }}
                        aria-label="Edit expense"
                        className="min-w-[30px] min-h-[30px] rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (exp.linkedDealerTxId && exp.linkedAccountId && onUnsyncLedgerTx) {
                            await onUnsyncLedgerTx(exp.linkedDealerTxId, exp.linkedAccountId);
                          }
                          deleteCropExpenseWithSync(exp.id);
                          haptics.tap();
                          showToast(
                            exp.linkedDealerTxId
                              ? 'Deleted expense & reversed Dealer Udhaar'
                              : 'Deleted entry'
                          );
                        }}
                        aria-label="Delete expense"
                        className="min-w-[30px] min-h-[30px] rounded-full text-[var(--ink-muted)] hover:text-[var(--credit-red)] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              }

              const sale = entry.item;
              const isRetention = sale.saleType === 'self_retention';
              return (
                <div
                  key={sale.id}
                  className="rounded-[20px] ios27-ceramic-tile px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isRetention
                          ? 'bg-[var(--alert-tint)] text-[var(--alert-amber)]'
                          : 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                      }`}
                    >
                      {isRetention ? <Home className="w-4 h-4" /> : <Wheat className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                          {isRetention
                            ? `Kept for Home/Seed: ${sale.qty} ${sale.unit}`
                            : `${sale.qty} ${sale.unit} @ ${formatINR(sale.ratePerUnit)}`}
                        </p>
                        {!isRetention && sale.paymentMode === 'vyapari_credit' && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)]">
                            Udhaar
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--ink-muted)] truncate">
                        {formatAgriShortDate(sale.date)}
                        {sale.buyerName ? ` · ${sale.buyerName}` : ''}
                        {sale.deductionAmount > 0
                          ? ` · Mandi Cut -${formatINR(sale.deductionAmount)}`
                          : ''}
                        {sale.note ? ` · ${sale.note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 font-tabular">
                    <span
                      className={`text-sm font-extrabold ${
                        isRetention ? 'text-[var(--alert-amber)]' : 'text-[var(--debit-green)]'
                      }`}
                    >
                      {isRetention
                        ? sale.estimatedRetainedValue
                          ? `~${formatINRCompact(sale.estimatedRetainedValue)}`
                          : 'Kept'
                        : `+${masked(sale.netAmount)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSale(sale);
                        setEditSaleQty(String(sale.qty));
                        setEditSaleRate(String(sale.ratePerUnit));
                        setEditSaleDed(String(sale.deductionAmount || 0));
                        setEditSaleDate(sale.date);
                        setEditSaleNote(sale.note || '');
                      }}
                      aria-label="Edit sale"
                      className="min-w-[30px] min-h-[30px] rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (sale.linkedDealerTxId && sale.linkedAccountId && onUnsyncLedgerTx) {
                          await onUnsyncLedgerTx(sale.linkedDealerTxId, sale.linkedAccountId);
                        }
                        deleteCropSale(sale.id);
                        haptics.tap();
                        showToast(
                          sale.linkedDealerTxId
                            ? 'Deleted harvest & reversed Buyer Udhaar'
                            : 'Harvest log deleted'
                        );
                      }}
                      aria-label="Delete sale"
                      className="min-w-[30px] min-h-[30px] rounded-full text-[var(--ink-muted)] hover:text-[var(--credit-red)] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* EXPENSE MODAL (2-TAP STEP 1 -> STEP 2) */}
        <DetentSheetOverlay
          open={showExpenseSheet}
          onClose={() => !expSaving && setShowExpenseSheet(false)}
          title={
            expenseStep === 'category'
              ? `Add Expense · ${selectedCrop.name}`
              : `${AGRI_CATEGORY_META[expenseCategory].label} · ${selectedCrop.name}`
          }
          initialDetent="full"
        >
          {expenseStep === 'category' ? (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {CATEGORY_LIST.map((cat) => {
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectExpenseCategory(cat.id)}
                    className="rounded-2xl ios27-ceramic-tile p-4 text-left space-y-2 hover:bg-[var(--surface-subtle)] active:scale-95 transition"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[var(--ink)]" />
                    </div>
                    <p className="text-sm font-extrabold text-[var(--ink)]">{cat.label}</p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3.5">
              <button
                type="button"
                onClick={() => setExpenseStep('category')}
                className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                ← Change Category
              </button>

              {expenseCategory === 'labour' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                      Worker Name (Optional — leave blank for Daily Cash Crew)
                    </label>
                    <input
                      type="text"
                      value={expWorkerName}
                      onChange={(e) => setExpWorkerName(e.target.value)}
                      placeholder="Blank = Daily Cash / Misc Labour"
                      className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
                    />
                    {businessWorkers.length > 0 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mt-2">
                        <button
                          type="button"
                          onClick={() => setExpWorkerName('')}
                          className={`min-h-[32px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                            !expWorkerName.trim()
                              ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                              : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                          }`}
                        >
                          Daily Cash Crew
                        </button>
                        {businessWorkers.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              setExpWorkerName(w.name);
                              const rateStr = String(w.dailyRate || 400);
                              setExpWageRate(rateStr);
                              recalcLabourAmount(expWageMode, expDaysWorked, expContractArea, rateStr);
                            }}
                            className={`min-h-[32px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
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

                  {/* Wage Mode: Daily / Theka Area / Theka Contract */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'daily', label: 'Daily / Half' },
                        { id: 'theka_area', label: `Theka/${selectedCrop.areaUnit}` },
                        { id: 'theka_flat', label: 'Theka Lump' },
                      ] as Array<{ id: AgriWageMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setExpWageMode(m.id);
                          recalcLabourAmount(m.id, expDaysWorked, expContractArea, expWageRate);
                        }}
                        className={`min-h-[36px] rounded-xl text-[11px] font-bold transition ${
                          expWageMode === m.id
                            ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                            : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {expWageMode === 'daily' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        {['0.5', '1', '1.5', '2'].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setExpDaysWorked(d);
                              recalcLabourAmount('daily', d, expContractArea, expWageRate);
                            }}
                            className={`flex-1 min-h-[34px] rounded-xl text-xs font-bold transition ${
                              expDaysWorked === d
                                ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                                : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {d === '0.5' ? 'Half (0.5d)' : `${d}d`}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                            Days
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0.25"
                            value={expDaysWorked}
                            onChange={(e) => {
                              setExpDaysWorked(e.target.value);
                              recalcLabourAmount('daily', e.target.value, expContractArea, expWageRate);
                            }}
                            className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                            Rate / Day (₹)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={expWageRate}
                            onChange={(e) => {
                              setExpWageRate(e.target.value);
                              recalcLabourAmount('daily', expDaysWorked, expContractArea, e.target.value);
                            }}
                            className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {expWageMode === 'theka_area' && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                          Area ({selectedCrop.areaUnit})
                        </label>
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          value={expContractArea}
                          onChange={(e) => {
                            setExpContractArea(e.target.value);
                            recalcLabourAmount('theka_area', expDaysWorked, e.target.value, expWageRate);
                          }}
                          className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                          Rate / {selectedCrop.areaUnit} (₹)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={expWageRate}
                          onChange={(e) => {
                            setExpWageRate(e.target.value);
                            recalcLabourAmount('theka_area', expDaysWorked, expContractArea, e.target.value);
                          }}
                          className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {expWorkerName.trim() && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setExpLabourPayStatus('paid')}
                        className={`min-h-[40px] rounded-2xl text-xs font-bold transition ${
                          expLabourPayStatus === 'paid'
                            ? 'bg-[var(--debit-green)] text-white'
                            : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                        }`}
                      >
                        Paid Now (Diya)
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpLabourPayStatus('unpaid')}
                        className={`min-h-[40px] rounded-2xl text-xs font-bold transition ${
                          expLabourPayStatus === 'unpaid'
                            ? 'bg-[var(--credit-red)] text-white'
                            : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                        }`}
                      >
                        Unpaid / Baaki (Khata)
                      </button>
                    </div>
                  )}
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="1100"
                    className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-base font-extrabold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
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

              {expenseCategory !== 'labour' && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                        Quantity / Brand
                      </label>
                      <input
                        type="text"
                        value={expQtyNote}
                        onChange={(e) => setExpQtyNote(e.target.value)}
                        placeholder={
                          expenseCategory === 'fertilizer'
                            ? 'e.g. 4 Bags Urea'
                            : expenseCategory === 'pesticide'
                              ? 'e.g. 2L Coragen'
                              : expenseCategory === 'tractor'
                                ? 'e.g. 4 Hrs Rotavator'
                                : 'e.g. 10 Kg Beej'
                        }
                        className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-semibold text-[var(--ink)] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                        Note
                      </label>
                      <input
                        type="text"
                        value={expNote}
                        onChange={(e) => setExpNote(e.target.value)}
                        placeholder="Optional note"
                        className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-semibold text-[var(--ink)] outline-none"
                      />
                    </div>
                  </div>

                  {/* Payment Mode: Cash | Bank/UPI | Udhaar */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'cash', label: 'Paid Cash' },
                        { id: 'upi_bank', label: 'Bank / UPI' },
                        { id: 'dealer_credit', label: 'Udhaar (Dealer)' },
                      ] as Array<{ id: AgriExpensePaymentMode; label: string }>
                    ).map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setExpPaymentMode(pm.id)}
                        className={`min-h-[42px] rounded-2xl text-[11px] font-bold transition ${
                          expPaymentMode === pm.id
                            ? pm.id === 'dealer_credit'
                              ? 'bg-[var(--credit-red)] text-white'
                              : 'bg-[var(--brand)] text-[var(--brand-fg)]'
                            : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>

                  {expPaymentMode === 'dealer_credit' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-[var(--ink-muted)]">
                        Dealer / Krishi Kendra Name (Syncs to Dealers · Dena Hai)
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
                  )}

                  {/* Smart Reminder + Camera */}
                  {(expenseCategory === 'pesticide' ||
                    expenseCategory === 'fertilizer' ||
                    expenseCategory === 'tractor') && (
                    <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 py-2.5 space-y-2">
                      <button
                        type="button"
                        onClick={() => setExpEnableReminder((v) => !v)}
                        className="w-full flex items-center justify-between gap-3 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[var(--alert-amber)]" />
                          <span className="text-xs font-bold text-[var(--ink)]">
                            Set Next {AGRI_REMINDER_META[expReminderType].label} Reminder
                          </span>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center ${
                            expEnableReminder
                              ? 'bg-[var(--debit-green)] text-white'
                              : 'bg-[var(--surface)] border border-[var(--glass-border)]'
                          }`}
                        >
                          {expEnableReminder && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>

                      {expEnableReminder && (
                        <div className="flex items-center gap-2 pt-1">
                          <select
                            value={expReminderType}
                            onChange={(e) => {
                              const t = e.target.value as AgriReminderType;
                              setExpReminderType(t);
                              setExpReminderDays(String(AGRI_REMINDER_META[t].defaultDays));
                            }}
                            className="flex-1 min-h-[36px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2 text-xs font-bold text-[var(--ink)] outline-none"
                          >
                            <option value="spray">Next Spray</option>
                            <option value="irrigation">Next Sinchai (Irrigation)</option>
                            <option value="fertilizer">Next Top-Dress Khad</option>
                          </select>
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-[var(--ink-muted)]">In</span>
                            <input
                              type="number"
                              min="1"
                              max="120"
                              value={expReminderDays}
                              onChange={(e) => setExpReminderDays(e.target.value)}
                              className="w-14 min-h-[36px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2 text-xs font-bold font-tabular text-center text-[var(--ink)] outline-none"
                            />
                            <span className="text-[11px] text-[var(--ink-muted)]">Days</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="min-h-[42px] px-3.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{expPhotoDataUrl ? 'Change Parchi Photo' : 'Attach Parchi Photo'}</span>
                    </button>
                    {expPhotoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setExpPhotoDataUrl('')}
                        className="text-xs font-semibold text-[var(--credit-red)]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </>
              )}

              {expError && <p className="text-xs font-bold text-[var(--credit-red)]">{expError}</p>}

              <button
                type="button"
                disabled={expSaving}
                onClick={() => void handleSaveExpense()}
                className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm disabled:opacity-60 active:scale-95 transition"
              >
                {expSaving ? 'Saving...' : 'Save Expense'}
              </button>
            </div>
          )}
        </DetentSheetOverlay>

        {/* HARVEST SALE / SELF-RETENTION MODAL */}
        <DetentSheetOverlay
          open={showSaleSheet}
          onClose={() => !saleSaving && setShowSaleSheet(false)}
          title={`Harvest Log · ${selectedCrop.name}`}
          initialDetent="full"
        >
          <div className="space-y-3.5">
            {/* Mode Toggle: Market Sale vs Home/Seed Retention */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSaleType('market')}
                className={`min-h-[42px] rounded-2xl text-xs font-bold transition ${
                  saleType === 'market'
                    ? 'bg-[var(--debit-green)] text-white'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                Mandi / Crop Sale
              </button>
              <button
                type="button"
                onClick={() => setSaleType('self_retention')}
                className={`min-h-[42px] rounded-2xl text-xs font-bold transition ${
                  saleType === 'self_retention'
                    ? 'bg-[var(--alert-amber)] text-white'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                Kept for Home / Seed
              </button>
            </div>

            {saleType === 'market' && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowKantaHelper((v) => !v)}
                  className="text-xs font-bold text-[var(--ink)] inline-flex items-center gap-1.5"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>
                    {showKantaHelper
                      ? 'Hide Mandi Kanta Calculator'
                      : 'Open Mandi Kanta Weight Calculator (Bardana / Katoti)'}
                  </span>
                </button>
                {showKantaHelper && (
                  <div className="mt-2 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3 space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--ink-muted)] mb-1">
                          Gross Weight (Kg)
                        </label>
                        <input
                          type="number"
                          value={kantaGrossKg}
                          onChange={(e) => setKantaGrossKg(e.target.value)}
                          placeholder="2050"
                          className="w-full min-h-[38px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2.5 font-bold font-tabular text-[var(--ink)] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--ink-muted)] mb-1">
                          Total Bags (Bori)
                        </label>
                        <input
                          type="number"
                          value={kantaBags}
                          onChange={(e) => setKantaBags(e.target.value)}
                          placeholder="40"
                          className="w-full min-h-[38px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2.5 font-bold font-tabular text-[var(--ink)] outline-none"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--ink-muted)] mb-1">
                          Bardana / Bag (Kg)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={kantaBardanaKg}
                          onChange={(e) => setKantaBardanaKg(e.target.value)}
                          className="w-full min-h-[38px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2.5 font-bold font-tabular text-[var(--ink)] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--ink-muted)] mb-1">
                          Moisture / Katoti (Kg)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={kantaMoistureKg}
                          onChange={(e) => setKantaMoistureKg(e.target.value)}
                          className="w-full min-h-[38px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-2.5 font-bold font-tabular text-[var(--ink)] outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-bold text-[var(--ink)] font-tabular">
                        Net Payable: {kantaNetKg} Kg ({Math.round((kantaNetKg / 100) * 100) / 100} Qtl)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (kantaNetKg <= 0) return;
                          if (saleUnit === 'Quintal') {
                            setSaleQty(String(Math.round((kantaNetKg / 100) * 100) / 100));
                          } else if (saleUnit === 'Kg') {
                            setSaleQty(String(kantaNetKg));
                          } else {
                            setSaleQty(kantaBags || String(kantaNetKg));
                          }
                          haptics.tap();
                        }}
                        className="px-3 py-1.5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-[11px]"
                      >
                        Apply Qty
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Qty</label>
                <input
                  type="number"
                  min="0.1"
                  step="0.25"
                  value={saleQty}
                  onChange={(e) => setSaleQty(e.target.value)}
                  placeholder="20"
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Unit</label>
                <select
                  value={saleUnit}
                  onChange={(e) => setSaleUnit(e.target.value as AgriSaleUnit)}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-2 text-xs font-bold text-[var(--ink)] outline-none"
                >
                  <option value="Quintal">Quintal</option>
                  <option value="Kg">Kg</option>
                  <option value="Bags">Bags</option>
                </select>
              </div>
              {saleType === 'market' ? (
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
              ) : (
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Est. Value (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={saleRetainedValue}
                    onChange={(e) => setSaleRetainedValue(e.target.value)}
                    placeholder="Optional"
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-2.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
              )}
            </div>

            {saleType === 'market' ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                      Mandi Cut (Arthiya/Hammali - ₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={saleDeduction}
                      onChange={(e) => setSaleDeduction(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                      Date
                    </label>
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
                    <p className="text-xs font-semibold text-[var(--debit-green)]">
                      Net Sale Amount (Liya)
                    </p>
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

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'cash', label: 'Cash (Liya)' },
                      { id: 'upi_bank', label: 'Bank / UPI' },
                      { id: 'vyapari_credit', label: 'Udhaar (Buyer)' },
                    ] as Array<{ id: AgriSalePaymentMode; label: string }>
                  ).map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSalePaymentMode(pm.id)}
                      className={`min-h-[42px] rounded-2xl text-[11px] font-bold transition ${
                        salePaymentMode === pm.id
                          ? pm.id === 'vyapari_credit'
                            ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                            : 'bg-[var(--debit-green)] text-white'
                          : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>

                {salePaymentMode === 'vyapari_credit' && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[var(--ink-muted)]">
                      Buyer / Arthiya Name (Syncs to Dealers · Lena Hai)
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
              </>
            ) : (
              <div className="rounded-2xl bg-[var(--alert-tint)] p-3.5 text-xs text-[var(--ink)] leading-relaxed">
                Grain kept for family consumption or next season seed contributes{' '}
                <strong>₹0</strong> to cash sales, while accurately recording your total farm yield.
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
                placeholder={
                  saleType === 'self_retention' ? 'e.g. Stored for home & next sowing' : 'e.g. Mandi Parchi #14'
                }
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
              {saleSaving
                ? 'Saving...'
                : saleType === 'self_retention'
                  ? 'Save Home / Seed Retention'
                  : 'Save Harvest Sale'}
            </button>
          </div>
        </DetentSheetOverlay>

        {/* EDIT EXPENSE SHEET */}
        <DetentSheetOverlay
          open={Boolean(editingExpense)}
          onClose={() => setEditingExpense(null)}
          title="Edit Expense"
          initialDetent="peek"
        >
          {editingExpense && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editExpAmount}
                    onChange={(e) => setEditExpAmount(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={editExpDate}
                    onChange={(e) => setEditExpDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
              </div>
              {editingExpense.category !== 'labour' && (
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Quantity / Brand
                  </label>
                  <input
                    type="text"
                    value={editExpQtyNote}
                    onChange={(e) => setEditExpQtyNote(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-semibold text-[var(--ink)] outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Note</label>
                <input
                  type="text"
                  value={editExpNote}
                  onChange={(e) => setEditExpNote(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-semibold text-[var(--ink)] outline-none"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const amt = parseFloat(editExpAmount) || 0;
                  if (amt <= 0) return;
                  if (
                    editingExpense.linkedDealerTxId &&
                    editingExpense.linkedAccountId &&
                    onUpdateSyncedLedgerTx
                  ) {
                    await onUpdateSyncedLedgerTx(
                      editingExpense.linkedDealerTxId,
                      editingExpense.linkedAccountId,
                      amt
                    );
                  }
                  updateCropExpense(editingExpense.id, {
                    amount: amt,
                    date: editExpDate,
                    quantityNote: editExpQtyNote.trim(),
                    note: editExpNote.trim(),
                  });
                  haptics.success();
                  setEditingExpense(null);
                  showToast('Expense updated everywhere');
                }}
                className="w-full min-h-[46px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm"
              >
                Update Expense
              </button>
            </div>
          )}
        </DetentSheetOverlay>

        {/* EDIT SALE SHEET */}
        <DetentSheetOverlay
          open={Boolean(editingSale)}
          onClose={() => setEditingSale(null)}
          title="Edit Harvest Entry"
          initialDetent="peek"
        >
          {editingSale && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Qty ({editingSale.unit})
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    value={editSaleQty}
                    onChange={(e) => setEditSaleQty(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-2.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
                {editingSale.saleType !== 'self_retention' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                        Rate (₹)
                      </label>
                      <input
                        type="number"
                        value={editSaleRate}
                        onChange={(e) => setEditSaleRate(e.target.value)}
                        className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-2.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                        Cut (₹)
                      </label>
                      <input
                        type="number"
                        value={editSaleDed}
                        onChange={(e) => setEditSaleDed(e.target.value)}
                        className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-2.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                      />
                    </div>
                  </>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={editSaleDate}
                    onChange={(e) => setEditSaleDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Note
                  </label>
                  <input
                    type="text"
                    value={editSaleNote}
                    onChange={(e) => setEditSaleNote(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-sm font-semibold text-[var(--ink)] outline-none"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const nextQty = parseFloat(editSaleQty) || editingSale.qty;
                  const nextRate = parseFloat(editSaleRate) || 0;
                  const nextDed = parseFloat(editSaleDed) || 0;
                  const nextNet =
                    editingSale.saleType === 'self_retention'
                      ? 0
                      : Math.max(0, Math.round((nextQty * nextRate - nextDed) * 100) / 100);
                  if (
                    editingSale.linkedDealerTxId &&
                    editingSale.linkedAccountId &&
                    nextNet > 0 &&
                    onUpdateSyncedLedgerTx
                  ) {
                    await onUpdateSyncedLedgerTx(
                      editingSale.linkedDealerTxId,
                      editingSale.linkedAccountId,
                      nextNet
                    );
                  }
                  updateCropSale(editingSale.id, {
                    qty: nextQty,
                    ratePerUnit: nextRate,
                    deductionAmount: nextDed,
                    date: editSaleDate,
                    note: editSaleNote.trim(),
                  });
                  haptics.success();
                  setEditingSale(null);
                  showToast('Harvest entry updated everywhere');
                }}
                className="w-full min-h-[46px] rounded-full bg-[var(--debit-green)] text-white font-bold text-sm"
              >
                Update Harvest Entry
              </button>
            </div>
          )}
        </DetentSheetOverlay>

        {/* PHOTO PREVIEW MODAL */}
        <DetentSheetOverlay
          open={Boolean(previewPhotoUrl)}
          onClose={() => setPreviewPhotoUrl(null)}
          title="Parchi Receipt Photo"
          initialDetent="peek"
        >
          {previewPhotoUrl && (
            <div className="space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewPhotoUrl}
                alt="Parchi receipt"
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
              Delete this crop and all expenses, labour links, and harvest sales inside it? Worker
              advance notes in Labour remain safe.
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
                onClick={async () => {
                  if (confirmDeleteCropId) {
                    if (onUnsyncLedgerTx) {
                      const linkedExps = businessExpenses.filter(
                        (e) => e.cropId === confirmDeleteCropId && e.linkedDealerTxId && e.linkedAccountId
                      );
                      const linkedSales = businessSales.filter(
                        (s) => s.cropId === confirmDeleteCropId && s.linkedDealerTxId && s.linkedAccountId
                      );
                      for (const le of linkedExps) {
                        if (le.linkedDealerTxId && le.linkedAccountId) {
                          await onUnsyncLedgerTx(le.linkedDealerTxId, le.linkedAccountId);
                        }
                      }
                      for (const ls of linkedSales) {
                        if (ls.linkedDealerTxId && ls.linkedAccountId) {
                          await onUnsyncLedgerTx(ls.linkedDealerTxId, ls.linkedAccountId);
                        }
                      }
                    }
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

        {/* ADD / EDIT CROP SHEET */}
        <CropFormSheet
          open={showCropSheet}
          editingCropId={editingCropId}
          isSystemGeneral={Boolean(selectedCrop.isSystemGeneral)}
          onClose={() => setShowCropSheet(false)}
          cropNameInput={cropNameInput}
          setCropNameInput={setCropNameInput}
          cropAreaInput={cropAreaInput}
          setCropAreaInput={setCropAreaInput}
          cropAreaUnit={cropAreaUnit}
          setCropAreaUnit={setCropAreaUnit}
          cropSeasonInput={cropSeasonInput}
          setCropSeasonInput={setCropSeasonInput}
          cropTargetPriceInput={cropTargetPriceInput}
          setCropTargetPriceInput={setCropTargetPriceInput}
          showSplitOptions={showSplitOptions}
          setShowSplitOptions={setShowSplitOptions}
          splitEnabled={splitEnabled}
          setSplitEnabled={setSplitEnabled}
          splitModel={splitModel}
          setSplitModel={setSplitModel}
          splitOwnerPct={splitOwnerPct}
          setSplitOwnerPct={setSplitOwnerPct}
          splitPartnerName={splitPartnerName}
          setSplitPartnerName={setSplitPartnerName}
          cropError={cropError}
          onSave={handleSaveCrop}
        />
      </div>
    );
  }

  // =========================================================================
  // MAIN HOME VIEW (SUMMARY CARD + REMINDERS + FILTER PILLS + CROP LIST)
  // =========================================================================
  const displayedHeroSummary = (() => {
    if (homeFilter === 'active' && !searchQuery.trim()) {
      return {
        label: hi ? 'फसल' : farmSummary.activeCropCount === 1 ? 'Active Crop' : 'Active Crops',
        count: farmSummary.activeCropCount,
        totalSpent: farmSummary.totalSpent,
        totalSold: farmSummary.totalSold,
        ownerNetProfit: farmSummary.ownerNetProfit,
      };
    }
    let spent = 0;
    let sold = 0;
    let net = 0;
    for (const c of filteredCrops) {
      const s = computeCropSummary(
        c,
        businessExpenses,
        businessSales,
        todayIso,
        businessWorkerEntries
      );
      spent += s.totalSpent;
      sold += s.totalSold;
      net += s.ownerProfitShare ?? s.netProfit;
    }
    const labelMap: Record<HomeFilterPill, string> = {
      active: hi ? 'फसल' : 'Active Crops',
      due: hi ? 'अलर्ट वाली फसल' : 'Alert Crops',
      profitable: hi ? 'मुनाफे वाली फसल' : 'Profitable Crops',
      archived: hi ? 'पिछले सीजन' : 'Past Seasons',
    };
    return {
      label: labelMap[homeFilter],
      count: filteredCrops.length,
      totalSpent: Math.round(spent * 100) / 100,
      totalSold: Math.round(sold * 100) / 100,
      ownerNetProfit: Math.round(net * 100) / 100,
    };
  })();

  const handleExportFarmPdf = async () => {
    haptics.tap();
    const base64 = buildCompleteBahiPdfBase64({
      business: {
        id: businessId,
        ownerId: businessId,
        name: farmName,
        phone: '',
        gstNumber: '',
        businessType: 'agriculture',
        category: 'mandi',
        address: '',
        email: '',
        about: '',
        upiId: '',
        createdAt: '',
      },
      accounts,
      loans: [],
      crops: businessCrops,
      expenses: businessExpenses,
      sales: businessSales,
      workers: businessWorkers,
      workerEntries: businessWorkerEntries,
      fyLabel: homeFilter === 'archived' ? 'Past Seasons' : 'Active Farm Seasons',
      generatedDate: getLocalDateKey(),
    });
    if (!base64) {
      showToast('Could not generate PDF');
      return;
    }
    const res = await saveAndShareDocument({
      fileName: 'ucred-farm-report.pdf',
      content: base64,
      isBase64: true,
      mimeType: 'application/pdf',
      title: `${farmName} · Agriculture Statement`,
      text: 'Farm crop expenses, harvest sales, and labour report',
    });
    showToast(res.success ? 'Farm PDF saved' : res.error || 'Could not save Farm PDF');
  };

  const heroProfitPositive = displayedHeroSummary.ownerNetProfit >= 0;

  return (
    <div className="space-y-4 pb-32 pt-1">
      {/* TOP FARM SUMMARY CARD */}
      <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[var(--ink-muted)] leading-snug">
              {displayedHeroSummary.count} {displayedHeroSummary.label}
              {homeFilter === 'active' && farmSummary.totalAreaBighaEquiv > 0
                ? ` · ${farmSummary.totalAreaBighaEquiv}`
                : ''}
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-1 min-w-0">
              <span
                className={`font-display text-xl sm:text-3xl font-extrabold font-tabular min-w-0 truncate ${
                  heroProfitPositive ? 'text-[var(--debit-green)]' : 'text-[var(--credit-red)]'
                }`}
              >
                {hideBalance ? (
                  '•••••'
                ) : (
                  <>
                    {heroProfitPositive ? '+' : '-'}
                    <OdometerNumber
                      value={Math.abs(displayedHeroSummary.ownerNetProfit)}
                      compact={Math.abs(displayedHeroSummary.ownerNetProfit) >= 100000}
                    />
                  </>
                )}
              </span>
              <span className="text-xs font-semibold text-[var(--ink-muted)] shrink-0">
                {hi ? 'मुनाफा' : 'Net Profit'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 min-[390px]:gap-1.5 shrink-0">
            <motion.button
              whileTap={{ scale: 0.965 }}
              transition={SNAPPY_SPRING}
              type="button"
              onClick={() => void handleExportFarmPdf()}
              aria-label="Export Farm PDF Report"
              title="Export Farm PDF Report"
              className="w-9 h-9 min-[390px]:w-10 min-[390px]:h-10 rounded-full flex items-center justify-center border bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink)] transition will-change-transform"
            >
              <FileText className="w-4 h-4" strokeWidth={1.6} />
            </motion.button>
            {onToggleSunlightMode && (
              <motion.button
                whileTap={{ scale: 0.965 }}
                transition={SNAPPY_SPRING}
                type="button"
                onPointerDown={(e) => haptics.pointerTap(e)}
                onClick={(e) => {
                  haptics.clickFallbackTap(e.detail);
                  onToggleSunlightMode();
                }}
                aria-label={copy.sunlightMode}
                title={copy.sunlightMode}
                className={`w-9 h-9 min-[390px]:w-10 min-[390px]:h-10 rounded-full flex items-center justify-center border transition will-change-transform ${
                  sunlightMode
                    ? 'bg-amber-400 text-black border-amber-500'
                    : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink)]'
                }`}
              >
                <Sun className="w-4 h-4" strokeWidth={1.6} />
              </motion.button>
            )}
            <motion.button
              whileTap={{ scale: 0.965 }}
              transition={SNAPPY_SPRING}
              type="button"
              onPointerDown={(e) => haptics.pointerTap(e)}
              onClick={(e) => {
                haptics.clickFallbackTap(e.detail);
                openAddCropModal();
              }}
              className="min-h-[38px] min-[390px]:min-h-[40px] px-2.5 min-[390px]:px-3 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1 whitespace-nowrap shrink-0 tactile-key-primary will-change-transform"
            >
              <Plus className="w-3.5 h-3.5 min-[390px]:w-4 min-[390px]:h-4 shrink-0" strokeWidth={1.6} />
              <span>{hi ? 'फसल जोड़ें' : 'Add Crop'}</span>
            </motion.button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--glass-border)] font-tabular">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              {hi ? 'कुल खर्च' : 'Total Spent'}
            </p>
            <p className="text-base font-extrabold text-[var(--credit-red)] mt-0.5 truncate">
              <OdometerNumber
                value={displayedHeroSummary.totalSpent}
                hidden={hideBalance}
                compact={displayedHeroSummary.totalSpent >= 100000}
              />
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              {hi ? 'कुल बिक्री' : 'Total Sold'}
            </p>
            <p className="text-base font-extrabold text-[var(--debit-green)] mt-0.5 truncate">
              <OdometerNumber
                value={displayedHeroSummary.totalSold}
                hidden={hideBalance}
                compact={displayedHeroSummary.totalSold >= 100000}
              />
            </p>
          </div>
        </div>

        {(farmSummary.generalFarmSpent > 0 || farmSummary.totalRetainedQty > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[var(--ink-muted)]">
            {farmSummary.generalFarmSpent > 0 && (
              <span>
                {hi ? 'अन्य खर्च:' : 'General upkeep:'} {masked(farmSummary.generalFarmSpent)}
              </span>
            )}
            {farmSummary.totalRetainedQty > 0 && (
              <span className="font-semibold text-[var(--alert-amber)]">
                {hi ? 'घर / बीज:' : 'Home/Seed:'} {farmSummary.totalRetainedQty}
                {farmSummary.totalRetainedValue > 0
                  ? ` (~${masked(farmSummary.totalRetainedValue)})`
                  : ''}
              </span>
            )}
          </div>
        )}
      </div>

      {/* DUE REMINDERS STRIP (Spray / Sinchai / Fertilizer) */}
      {farmSummary.dueReminders.length > 0 && (
        <div className="space-y-2">
          {farmSummary.dueReminders.slice(0, 2).map((rem) => (
            <div
              key={rem.expenseId}
              className="rounded-2xl bg-[var(--alert-tint)] px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-[var(--alert-amber)]"
            >
              <button
                type="button"
                onClick={() => setSelectedCropId(rem.cropId)}
                className="flex items-center gap-2 min-w-0 text-left"
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span className="font-bold truncate">
                  {rem.cropName}: {rem.label} Due
                  {rem.note ? ` (${rem.note})` : ''}
                </span>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    snoozeReminderDays(rem.expenseId, 3);
                    showToast('Snoozed 3 days');
                  }}
                  className="px-2.5 py-1 rounded-full bg-[var(--surface)] text-[10px] font-bold text-[var(--ink)]"
                >
                  +3d
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markReminderDone(rem.expenseId);
                    showToast('Marked Done');
                  }}
                  className="px-2.5 py-1 rounded-full bg-[var(--debit-green)] text-white text-[10px] font-bold"
                >
                  Done
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* QUICK FILTER PILLS */}
      <SegmentedGlassStrip
        ariaLabel="Filter crops"
        items={[
          { id: 'active', label: hi ? 'सभी' : 'Active' },
          {
            id: 'due',
            label:
              farmSummary.dueReminderCount > 0
                ? hi
                  ? `बाकी (${farmSummary.dueReminderCount})`
                  : `Alerts (${farmSummary.dueReminderCount})`
                : hi
                  ? 'अलर्ट'
                  : 'Alerts',
          },
          { id: 'profitable', label: hi ? 'मुनाफा' : 'Profitable' },
          {
            id: 'archived',
            label:
              farmSummary.archivedCropCount > 0
                ? hi
                  ? `पुराना (${farmSummary.archivedCropCount})`
                  : `Past (${farmSummary.archivedCropCount})`
                : hi
                  ? 'पुराना'
                  : 'Past',
          },
        ]}
        activeId={homeFilter}
        onSelect={(id) => setHomeFilter(id as HomeFilterPill)}
        layoutId="agriHomeFilterPill"
        variant="pills"
        scrollMask
      />

      {/* CROP CARDS LIST */}
      {filteredCrops.length === 0 ? (
        <div className="rounded-[26px] ios27-ceramic-tile p-7 text-center space-y-3">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--ink)]">
            <Sprout className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
              {homeFilter === 'archived'
                ? hi
                  ? 'पुरानी फसल नहीं'
                  : 'No Past Seasons Yet'
                : homeFilter === 'due'
                  ? hi
                    ? 'कोई अलर्ट नहीं'
                    : 'No Farm Alerts'
                  : hi
                    ? 'फसल जोड़ें'
                    : 'Track Your First Crop'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] max-w-xs mx-auto leading-relaxed">
              {homeFilter === 'archived'
                ? hi
                  ? 'कटाई पूरी होने पर पुरानी फसलें यहाँ सेव रहती हैं।'
                  : 'Completed harvests stay neatly saved here.'
                : hi
                  ? 'खाद, ट्रैक्टर, मजदूरी और बिक्री का हिसाब रखने के लिए फसल जोड़ें।'
                  : 'Add crops to track fertilizer, tractor, labour and harvest profit.'}
            </p>
          </div>
          {homeFilter === 'active' && (
            <button
              type="button"
              onClick={openAddCropModal}
              className="min-h-[44px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span>{hi ? 'फसल जोड़ें' : 'Add Crop'}</span>
            </button>
          )}
        </div>
      ) : (
        <SmoothListContainer className="space-y-2.5">
          {filteredCrops.map((crop) => {
            const sum = computeCropSummary(
              crop,
              businessExpenses,
              businessSales,
              todayIso,
              businessWorkerEntries
            );
            const profitPos = sum.netProfit >= 0;
            const stageObj = AGRI_CROP_STAGES.find((s) => s.id === (crop.stage || 'growing'));
            const dueCount = sum.dueReminders.filter((r) => r.isDue).length;

            return (
              <SmoothListItem key={crop.id}>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  transition={SNAPPY_SPRING}
                  onPointerDown={(e) => haptics.pointerTap(e)}
                  onClick={(e) => {
                    haptics.clickFallbackTap(e.detail);
                    setSelectedCropId(crop.id);
                  }}
                  className="w-full text-left rounded-[22px] ios27-ceramic-tile p-4 space-y-3 hover:bg-[var(--surface-subtle)]/70 transition-colors"
                >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-display text-base font-extrabold text-[var(--ink)] truncate">
                        {crop.name}
                      </p>
                      {!crop.isSystemGeneral && stageObj && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink-muted)]">
                          {stageObj.label}
                        </span>
                      )}
                      {crop.partnerSplit?.enabled && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink-muted)]">
                          Bataidari {crop.partnerSplit.ownerPct}%
                        </span>
                      )}
                      {dueCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--alert-tint)] text-[var(--alert-amber)] text-[10px] font-bold inline-flex items-center gap-1">
                          <Bell className="w-2.5 h-2.5" />
                          Due
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                      {crop.isSystemGeneral
                        ? 'Tractor repair, borewell, fencing & tools'
                        : `${crop.area} ${crop.areaUnit}${crop.seasonTag ? ` · ${crop.seasonTag}` : ''}`}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-1" />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--glass-border)] font-tabular">
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-[var(--ink-muted)]">
                      {hi ? 'खर्च' : 'Spent'}
                    </p>
                    <p className="text-xs font-extrabold text-[var(--credit-red)] mt-0.5 truncate">
                      {masked(sum.totalSpent)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-[var(--ink-muted)]">
                      {crop.isSystemGeneral
                        ? hi
                          ? 'एंट्री'
                          : 'Entries'
                        : hi
                          ? 'बिक्री'
                          : 'Sold'}
                    </p>
                    <p className="text-xs font-extrabold text-[var(--debit-green)] mt-0.5 truncate">
                      {crop.isSystemGeneral ? `${sum.expenseCount}` : masked(sum.totalSold)}
                    </p>
                  </div>
                  <div className="min-w-0 text-right">
                    <p className="text-[10px] font-medium text-[var(--ink-muted)]">
                      {crop.partnerSplit?.enabled
                        ? hi
                          ? 'हिस्सा'
                          : 'My Share'
                        : hi
                          ? 'मुनाफा'
                          : 'Net Profit'}
                    </p>
                    <p
                      className={`text-xs font-extrabold mt-0.5 truncate ${
                        (sum.ownerProfitShare ?? sum.netProfit) >= 0
                          ? 'text-[var(--debit-green)]'
                          : 'text-[var(--credit-red)]'
                      }`}
                    >
                      {hideBalance
                        ? '••••'
                        : `${(sum.ownerProfitShare ?? sum.netProfit) >= 0 ? '+' : '-'}${formatINRCompact(
                            Math.abs(sum.ownerProfitShare ?? sum.netProfit)
                          )}`}
                    </p>
                    {crop.partnerSplit?.enabled && (
                      <p className="text-[9px] text-[var(--ink-muted)] truncate">
                        Total {profitPos ? '+' : '-'}
                        {formatINRCompact(Math.abs(sum.netProfit))}
                      </p>
                    )}
                  </div>
                </div>
                </motion.button>
              </SmoothListItem>
            );
          })}
        </SmoothListContainer>
      )}

      {/* ADD / EDIT CROP SHEET */}
      <CropFormSheet
        open={showCropSheet}
        editingCropId={editingCropId}
        isSystemGeneral={false}
        onClose={() => setShowCropSheet(false)}
        cropNameInput={cropNameInput}
        setCropNameInput={setCropNameInput}
        cropAreaInput={cropAreaInput}
        setCropAreaInput={setCropAreaInput}
        cropAreaUnit={cropAreaUnit}
        setCropAreaUnit={setCropAreaUnit}
        cropSeasonInput={cropSeasonInput}
        setCropSeasonInput={setCropSeasonInput}
        cropTargetPriceInput={cropTargetPriceInput}
        setCropTargetPriceInput={setCropTargetPriceInput}
        showSplitOptions={showSplitOptions}
        setShowSplitOptions={setShowSplitOptions}
        splitEnabled={splitEnabled}
        setSplitEnabled={setSplitEnabled}
        splitModel={splitModel}
        setSplitModel={setSplitModel}
        splitOwnerPct={splitOwnerPct}
        setSplitOwnerPct={setSplitOwnerPct}
        splitPartnerName={splitPartnerName}
        setSplitPartnerName={setSplitPartnerName}
        cropError={cropError}
        onSave={handleSaveCrop}
      />
    </div>
  );
};

interface CropFormSheetProps {
  open: boolean;
  editingCropId: string | null;
  isSystemGeneral: boolean;
  onClose: () => void;
  cropNameInput: string;
  setCropNameInput: (v: string) => void;
  cropAreaInput: string;
  setCropAreaInput: (v: string) => void;
  cropAreaUnit: AgriAreaUnit;
  setCropAreaUnit: (v: AgriAreaUnit) => void;
  cropSeasonInput: string;
  setCropSeasonInput: (v: string) => void;
  cropTargetPriceInput: string;
  setCropTargetPriceInput: (v: string) => void;
  showSplitOptions: boolean;
  setShowSplitOptions: React.Dispatch<React.SetStateAction<boolean>>;
  splitEnabled: boolean;
  setSplitEnabled: (v: boolean) => void;
  splitModel: AgriBataidariModel;
  setSplitModel: (v: AgriBataidariModel) => void;
  splitOwnerPct: string;
  setSplitOwnerPct: (v: string) => void;
  splitPartnerName: string;
  setSplitPartnerName: (v: string) => void;
  cropError: string;
  onSave: () => void;
}

const CropFormSheet: React.FC<CropFormSheetProps> = ({
  open,
  editingCropId,
  isSystemGeneral,
  onClose,
  cropNameInput,
  setCropNameInput,
  cropAreaInput,
  setCropAreaInput,
  cropAreaUnit,
  setCropAreaUnit,
  cropSeasonInput,
  setCropSeasonInput,
  cropTargetPriceInput,
  setCropTargetPriceInput,
  showSplitOptions,
  setShowSplitOptions,
  splitEnabled,
  setSplitEnabled,
  splitModel,
  setSplitModel,
  splitOwnerPct,
  setSplitOwnerPct,
  splitPartnerName,
  setSplitPartnerName,
  cropError,
  onSave,
}) => (
  <DetentSheetOverlay
    open={open}
    onClose={onClose}
    title={editingCropId ? 'Edit Crop' : 'Add Crop'}
    initialDetent="full"
  >
    <div className="space-y-4">
      {!isSystemGeneral && (
        <>
          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              Crop Name
            </label>
            <input
              type="text"
              value={cropNameInput}
              onChange={(e) => setCropNameInput(e.target.value)}
              placeholder="e.g. Wheat, Soybean, Chickpea"
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
            />
            {!editingCropId && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2">
                {RECOMMENDED_CROPS.map((rec) => (
                  <button
                    key={rec}
                    type="button"
                    onClick={() => {
                      setCropNameInput(rec);
                      haptics.tap();
                    }}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                      cropNameInput.trim().toLowerCase() === rec.toLowerCase()
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)]'
                    }`}
                  >
                    {rec}
                  </button>
                ))}
              </div>
            )}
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
                className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">Unit</label>
              <div className="grid grid-cols-3 gap-1">
                {(['Bigha', 'Acre', 'Hectare'] as AgriAreaUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setCropAreaUnit(u)}
                    className={`min-h-[46px] rounded-2xl text-[11px] font-bold transition ${
                      cropAreaUnit === u
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {u === 'Hectare' ? 'Hect' : u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Season Tag
              </label>
              <select
                value={cropSeasonInput}
                onChange={(e) => setCropSeasonInput(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-bold text-[var(--ink)] outline-none"
              >
                {AGRI_SEASON_TAGS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Target MSP / Price (₹/Qtl)
              </label>
              <input
                type="number"
                min="0"
                value={cropTargetPriceInput}
                onChange={(e) => setCropTargetPriceInput(e.target.value)}
                placeholder="Optional e.g. 2425"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
          </div>

          {/* Bataidari / Split Farming */}
          <div>
            <button
              type="button"
              onClick={() => {
                setShowSplitOptions((v) => !v);
                if (!showSplitOptions) setSplitEnabled(true);
              }}
              className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] inline-flex items-center gap-1"
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {showSplitOptions ? 'Hide Split Farming' : 'Split Farming (Bataidari / Share)'}
              </span>
            </button>

            {showSplitOptions && (
              <div className="mt-2.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3.5 space-y-3">
                <label className="flex items-center justify-between text-xs font-bold text-[var(--ink)]">
                  <span>Enable Partner Share (Bataidari)</span>
                  <input
                    type="checkbox"
                    checked={splitEnabled}
                    onChange={(e) => setSplitEnabled(e.target.checked)}
                    className="w-4 h-4"
                  />
                </label>
                {splitEnabled && (
                  <>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSplitModel('full_share')}
                        className={`min-h-[38px] px-2 rounded-xl text-[11px] font-bold transition ${
                          splitModel === 'full_share'
                            ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                            : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                        }`}
                      >
                        Aadhi-Aadhi (Cost + Sale)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSplitModel('harvest_only')}
                        className={`min-h-[38px] px-2 rounded-xl text-[11px] font-bold transition ${
                          splitModel === 'harvest_only'
                            ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                            : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                        }`}
                      >
                        Harvest-Only Share
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                          Partner Name
                        </label>
                        <input
                          type="text"
                          value={splitPartnerName}
                          onChange={(e) => setSplitPartnerName(e.target.value)}
                          placeholder="e.g. Suresh"
                          className="w-full min-h-[40px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-xs font-semibold text-[var(--ink)] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                          My Share (%)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="99"
                          value={splitOwnerPct}
                          onChange={(e) => setSplitOwnerPct(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-xs font-bold font-tabular text-[var(--ink)] outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {cropError && <p className="text-xs font-bold text-[var(--credit-red)]">{cropError}</p>}

      <button
        type="button"
        onClick={onSave}
        className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm active:scale-95 transition"
      >
        {editingCropId ? 'Save Changes' : 'Save Crop'}
      </button>
    </div>
  </DetentSheetOverlay>
);
