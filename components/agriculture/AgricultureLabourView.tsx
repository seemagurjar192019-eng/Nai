'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Edit3,
  Phone,
  Plus,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AGRI_CHANGED_EVENT,
  assignMiscLabourToWorker,
  buildWorkerWhatsAppSlip,
  computeMiscLabourSummary,
  computeWorkerSummary,
  deleteAgriWorker,
  deleteWorkerEntry,
  formatAgriShortDate,
  getAgriTodayIso,
  getLocalizedCropName,
  loadAgriState,
  logBulkDailyAttendance,
  recordWorkerAdvance,
  recordWorkerWorkDirect,
  settleWorkerHisaab,
  updateAgriWorker,
  updateWorkerEntry,
  upsertAgriWorker,
  type AgriLabourPaymentStatus,
  type AgriStoreState,
  type AgriWageMode,
  type AgriWorker,
  type AgriWorkerEntry,
} from '@/lib/agriculture-store';
import {
  blockNonNumericKeys,
  buildWhatsAppUrl,
  formatINR,
  formatINRCompact,
  getAppCopy,
  sanitizeAmountInput,
} from '@/lib/i18n';
import { openExternalNativeUrl } from '@/lib/native-permissions';
import type { LanguageCode } from '@/types';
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

export interface AgricultureLabourViewProps {
  businessId: string;
  farmName?: string;
  language?: LanguageCode;
  searchQuery?: string;
  hideBalance?: boolean;
}

export const AgricultureLabourView: React.FC<AgricultureLabourViewProps> = ({
  businessId,
  farmName = 'Agriculture & Farming',
  language = 'en',
  searchQuery = '',
  hideBalance = false,
}) => {
  const copy = getAppCopy(language);
  const hi = copy.isHindi;
  const [agriState, setAgriState] = useState<AgriStoreState>(() => loadAgriState());
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const [showMiscExpanded, setShowMiscExpanded] = useState(false);

  // Add / Edit Worker modal
  const [showWorkerModal, setShowWorkerModal] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [workerNameInput, setWorkerNameInput] = useState('');
  const [workerRateInput, setWorkerRateInput] = useState('400');
  const [workerPhoneInput, setWorkerPhoneInput] = useState('');
  const [workerError, setWorkerError] = useState('');

  // Record Advance modal
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advAmount, setAdvAmount] = useState('');
  const [advDate, setAdvDate] = useState(() => getAgriTodayIso());
  const [advNote, setAdvNote] = useState('');
  const [advError, setAdvError] = useState('');

  // Log Work modal (Daily / Half-Day / Theka Area / Theka Lump)
  const [showWorkModal, setShowWorkModal] = useState(false);
  const [workCropId, setWorkCropId] = useState('');
  const [workWageMode, setWorkWageMode] = useState<AgriWageMode>('daily');
  const [workDays, setWorkDays] = useState('1');
  const [workArea, setWorkArea] = useState('1');
  const [workRate, setWorkRate] = useState('400');
  const [workAmount, setWorkAmount] = useState('');
  const [workPayStatus, setWorkPayStatus] = useState<AgriLabourPaymentStatus>('unpaid');
  const [workDate, setWorkDate] = useState(() => getAgriTodayIso());
  const [workNote, setWorkNote] = useState('');
  const [workError, setWorkError] = useState('');

  // Unified Settle Hisaab modal (Atomic Wages + Optional Advance Net-Off)
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settleWageInput, setSettleWageInput] = useState('');
  const [settleDeductAdv, setSettleDeductAdv] = useState(false);
  const [settleAdvDeductInput, setSettleAdvDeductInput] = useState('');
  const [settlePayMode, setSettlePayMode] = useState<'cash' | 'upi_bank'>('cash');
  const [settleDate, setSettleDate] = useState(() => getAgriTodayIso());
  const [settleNote, setSettleNote] = useState('');
  const [settleError, setSettleError] = useState('');

  // Bulk "Aaj Ki Hazri" Daily Attendance modal
  const [showBulkAttendance, setShowBulkAttendance] = useState(false);
  const [bulkCropId, setBulkCropId] = useState('');
  const [bulkDate, setBulkDate] = useState(() => getAgriTodayIso());
  const [bulkStatus, setBulkStatus] = useState<AgriLabourPaymentStatus>('unpaid');
  const [bulkDaysByWorker, setBulkDaysByWorker] = useState<Record<string, number>>({});

  // Assign Misc Labour entry to named worker
  const [assigningMiscEntry, setAssigningMiscEntry] = useState<AgriWorkerEntry | null>(null);
  const [assignMiscPayStatus, setAssignMiscPayStatus] = useState<AgriLabourPaymentStatus>('unpaid');

  // Edit Misc Labour entry modal
  const [editingMiscEntry, setEditingMiscEntry] = useState<AgriWorkerEntry | null>(null);
  const [editMiscAmount, setEditMiscAmount] = useState('');
  const [editMiscCropId, setEditMiscCropId] = useState('');
  const [editMiscDate, setEditMiscDate] = useState(() => getAgriTodayIso());
  const [editMiscNote, setEditMiscNote] = useState('');
  const [editMiscError, setEditMiscError] = useState('');

  // Worker detail timeline filter & 1-tap directory quick attendance crop selector
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'work' | 'advance' | 'settlement'>('all');
  const [quickAttendCropId, setQuickAttendCropId] = useState('');

  // Confirm delete worker
  const [confirmDeleteWorkerId, setConfirmDeleteWorkerId] = useState<string | null>(null);

  useBackStack(Boolean(selectedWorkerId), () => setSelectedWorkerId(null));
  useBackStack(showWorkerModal, () => setShowWorkerModal(false));
  useBackStack(showAdvanceModal, () => setShowAdvanceModal(false));
  useBackStack(showWorkModal, () => setShowWorkModal(false));
  useBackStack(showSettleModal, () => setShowSettleModal(false));
  useBackStack(showBulkAttendance, () => setShowBulkAttendance(false));
  useBackStack(Boolean(assigningMiscEntry), () => setAssigningMiscEntry(null));
  useBackStack(Boolean(editingMiscEntry), () => setEditingMiscEntry(null));
  useBackStack(Boolean(confirmDeleteWorkerId), () => setConfirmDeleteWorkerId(null));

  const refresh = useCallback(() => {
    setAgriState(loadAgriState());
  }, []);

  useEffect(() => {
    window.addEventListener(AGRI_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(AGRI_CHANGED_EVENT, refresh);
  }, [refresh]);

  const showToast = (msg: string) => {
    dispatchIslandToast({ kind: 'info', title: msg });
  };

  const workers = useMemo(
    () => agriState.workers.filter((w) => w.businessId === businessId),
    [agriState.workers, businessId]
  );

  const workerEntries = useMemo(
    () => agriState.workerEntries.filter((e) => e.businessId === businessId),
    [agriState.workerEntries, businessId]
  );

  const crops = useMemo(
    () =>
      agriState.crops.filter(
        (c) => c.businessId === businessId && (c.status || 'active') === 'active'
      ),
    [agriState.crops, businessId]
  );

  const nonGeneralCrops = useMemo(
    () => crops.filter((c) => !c.isSystemGeneral),
    [crops]
  );

  const generalCrop = useMemo(
    () => crops.find((c) => c.isSystemGeneral) || null,
    [crops]
  );

  const resolvedQuickCrop = useMemo(() => {
    if (quickAttendCropId === '__general__') return generalCrop;
    if (quickAttendCropId) {
      return crops.find((c) => c.id === quickAttendCropId) || nonGeneralCrops[0] || generalCrop || null;
    }
    return nonGeneralCrops[0] || generalCrop || null;
  }, [quickAttendCropId, crops, nonGeneralCrops, generalCrop]);

  const miscLabour = useMemo(
    () => computeMiscLabourSummary(businessId, workerEntries),
    [businessId, workerEntries]
  );

  const filteredMiscEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return miscLabour.entries;
    return miscLabour.entries.filter(
      (e) =>
        (e.cropName || '').toLowerCase().includes(q) ||
        (e.note || '').toLowerCase().includes(q) ||
        e.date.includes(q)
    );
  }, [miscLabour.entries, searchQuery]);

  const directoryTotals = useMemo(() => {
    let unpaidWages = 0;
    let activeAdvances = 0;
    for (const w of workers) {
      const sum = computeWorkerSummary(w.id, workerEntries);
      unpaidWages += sum.unpaidWages;
      activeAdvances += sum.activeAdvance;
    }
    return {
      workerCount: workers.length,
      unpaidWages: Math.round(unpaidWages * 100) / 100,
      activeAdvances: Math.round(activeAdvances * 100) / 100,
    };
  }, [workers, workerEntries]);

  const filteredWorkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return workers;
    return workers.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        (w.phone || '').includes(q) ||
        workerEntries.some(
          (e) => e.workerId === w.id && (e.cropName || '').toLowerCase().includes(q)
        )
    );
  }, [workers, workerEntries, searchQuery]);

  const selectedWorker: AgriWorker | null = useMemo(
    () => workers.find((w) => w.id === selectedWorkerId) || null,
    [workers, selectedWorkerId]
  );

  const selectedSummary = useMemo(
    () => (selectedWorker ? computeWorkerSummary(selectedWorker.id, workerEntries) : null),
    [selectedWorker, workerEntries]
  );

  const selectedTimeline = useMemo(() => {
    if (!selectedWorker) return [];
    return workerEntries
      .filter((e) => e.workerId === selectedWorker.id)
      .sort((a, b) => {
        const dc = b.date.localeCompare(a.date);
        return dc !== 0 ? dc : b.createdAt.localeCompare(a.createdAt);
      });
  }, [selectedWorker, workerEntries]);

  const filteredTimeline = useMemo(() => {
    if (timelineFilter === 'all') return selectedTimeline;
    return selectedTimeline.filter((e) => e.type === timelineFilter);
  }, [selectedTimeline, timelineFilter]);

  const masked = (amt: number) => (hideBalance ? '•••••' : formatINRCompact(amt));
  const maskedFull = (amt: number) => (hideBalance ? '•••••' : formatINR(amt));

  const openAddWorkerModal = () => {
    setEditingWorkerId(null);
    setWorkerNameInput('');
    setWorkerRateInput('400');
    setWorkerPhoneInput('');
    setWorkerError('');
    setShowWorkerModal(true);
  };

  const openEditWorkerModal = (w: AgriWorker) => {
    setEditingWorkerId(w.id);
    setWorkerNameInput(w.name);
    setWorkerRateInput(String(w.dailyRate));
    setWorkerPhoneInput(w.phone || '');
    setWorkerError('');
    setShowWorkerModal(true);
  };

  const handleSaveWorker = () => {
    setWorkerError('');
    if (!workerNameInput.trim()) {
      setWorkerError(hi ? 'मजदूर का नाम लिखें।' : 'Enter worker name.');
      return;
    }
    const rate = parseFloat(workerRateInput) || 0;
    if (rate <= 0) {
      setWorkerError(hi ? 'दैनिक मजदूरी ₹0 से अधिक लिखें।' : 'Enter daily wage rate greater than ₹0.');
      return;
    }
    if (editingWorkerId) {
      updateAgriWorker(editingWorkerId, {
        name: workerNameInput.trim(),
        dailyRate: rate,
        phone: workerPhoneInput.trim(),
      });
      haptics.success();
      setShowWorkerModal(false);
      showToast(hi ? 'मजदूर विवरण अपडेट हुआ' : 'Worker updated');
      return;
    }
    const res = upsertAgriWorker({
      businessId,
      name: workerNameInput.trim(),
      dailyRate: rate,
      phone: workerPhoneInput.trim() || undefined,
    });
    haptics.success();
    setShowWorkerModal(false);
    setSelectedWorkerId(res.worker.id);
    showToast(
      res.created
        ? hi
          ? `मजदूर ${res.worker.name} जुड़ा`
          : `Added worker ${res.worker.name}`
        : hi
          ? `${res.worker.name} अपडेट हुआ`
          : `Updated ${res.worker.name}`
    );
  };

  const openWorkModal = () => {
    if (!selectedWorker) return;
    setWorkCropId(nonGeneralCrops[0]?.id || generalCrop?.id || '');
    setWorkWageMode('daily');
    setWorkDays('1');
    setWorkArea('1');
    const rateStr = String(selectedWorker.dailyRate || 400);
    setWorkRate(rateStr);
    setWorkAmount(rateStr);
    setWorkPayStatus('unpaid');
    setWorkDate(getAgriTodayIso());
    setWorkNote('');
    setWorkError('');
    setShowWorkModal(true);
  };

  const recalcWorkAmt = (
    mode: AgriWageMode,
    daysStr: string,
    areaStr: string,
    rateStr: string
  ) => {
    const rate = parseFloat(rateStr) || 0;
    if (mode === 'daily') {
      const d = parseFloat(daysStr) || 0;
      if (d > 0 && rate > 0) setWorkAmount(String(Math.round(d * rate)));
    } else if (mode === 'theka_area') {
      const a = parseFloat(areaStr) || 0;
      if (a > 0 && rate > 0) setWorkAmount(String(Math.round(a * rate)));
    }
  };

  const handleSaveWork = () => {
    if (!selectedWorker) return;
    setWorkError('');
    const amt = parseFloat(workAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setWorkError(hi ? 'मजदूरी राशि ₹0 से अधिक लिखें।' : 'Enter wage amount greater than ₹0.');
      return;
    }
    const days = Math.max(0.25, parseFloat(workDays) || 1);
    const areaVal = parseFloat(workArea) || 0;
    const rateVal = parseFloat(workRate) || 0;
    const crop = crops.find((c) => c.id === workCropId);
    const cropLabel = crop ? getLocalizedCropName(crop.name, hi) : '';
    const res = recordWorkerWorkDirect({
      businessId,
      workerId: selectedWorker.id,
      cropId: crop?.id,
      cropName: crop?.name,
      wageMode: workWageMode,
      daysWorked: days,
      contractArea: workWageMode === 'theka_area' ? areaVal : undefined,
      wageRate: rateVal,
      paymentStatus: workPayStatus,
      amount: amt,
      date: workDate,
      note: workNote.trim() || undefined,
    });
    haptics.success();
    setShowWorkModal(false);
    showToast(
      res.expense
        ? hi
          ? `काम दर्ज · ${cropLabel} में जुड़ा`
          : `Logged work · Synced to ${cropLabel}`
        : hi
          ? `${days} दिन काम दर्ज (${workPayStatus === 'unpaid' ? 'बाकी' : 'चुकता'})`
          : `Logged ${days}d work (${workPayStatus === 'unpaid' ? 'Unpaid' : 'Paid'})`
    );
  };

  const openAdvanceModal = () => {
    setAdvAmount('');
    setAdvDate(getAgriTodayIso());
    setAdvNote('');
    setAdvError('');
    setShowAdvanceModal(true);
  };

  const handleSaveAdvance = () => {
    if (!selectedWorker) return;
    setAdvError('');
    const amt = parseFloat(advAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setAdvError(hi ? 'अग्रिम राशि ₹0 से अधिक लिखें।' : 'Enter advance amount greater than ₹0.');
      return;
    }
    recordWorkerAdvance({
      businessId,
      workerName: selectedWorker.name,
      amount: amt,
      date: advDate,
      note: advNote.trim() || (hi ? 'नकद अग्रिम' : 'Cash advance'),
      dailyRateIfNew: selectedWorker.dailyRate,
    });
    haptics.success();
    setShowAdvanceModal(false);
    showToast(hi ? `₹${amt} अग्रिम दर्ज हुआ` : `Recorded ₹${amt} advance`);
  };

  const openSettleModal = () => {
    if (!selectedWorker || !selectedSummary) return;
    const unpaid = selectedSummary.unpaidWages;
    const adv = selectedSummary.activeAdvance;
    setSettleWageInput(unpaid > 0 ? String(unpaid) : '0');
    const shouldDefaultDeduct = unpaid > 0 && adv > 0;
    setSettleDeductAdv(shouldDefaultDeduct);
    setSettleAdvDeductInput(
      shouldDefaultDeduct
        ? String(Math.min(unpaid, adv))
        : unpaid === 0 && adv > 0
          ? String(adv)
          : '0'
    );
    setSettlePayMode('cash');
    setSettleDate(getAgriTodayIso());
    setSettleNote('');
    setSettleError('');
    setShowSettleModal(true);
  };

  const settleWageNum = Math.max(0, parseFloat(settleWageInput) || 0);
  const settleAdvNum =
    selectedSummary && selectedSummary.unpaidWages === 0 && selectedSummary.activeAdvance > 0
      ? Math.max(0, parseFloat(settleAdvDeductInput) || 0)
      : settleDeductAdv
        ? Math.max(0, parseFloat(settleAdvDeductInput) || 0)
        : 0;
  const settleNetPayout =
    selectedSummary && selectedSummary.unpaidWages === 0 && selectedSummary.activeAdvance > 0
      ? settleAdvNum
      : Math.max(0, Math.round((settleWageNum - settleAdvNum) * 100) / 100);

  const settleLiveError = useMemo(() => {
    if (!selectedSummary) return '';
    if (settleWageNum > selectedSummary.unpaidWages + 0.01) {
      return hi
        ? `मजदूरी राशि बाकी मजदूरी (${formatINR(selectedSummary.unpaidWages)}) से अधिक नहीं हो सकती।`
        : `Wages to clear cannot exceed unpaid wages (${formatINR(selectedSummary.unpaidWages)}).`;
    }
    if (settleAdvNum > selectedSummary.activeAdvance + 0.01) {
      return hi
        ? `अग्रिम कटौती सक्रिय अग्रिम (${formatINR(selectedSummary.activeAdvance)}) से अधिक नहीं हो सकती।`
        : `Advance deduction cannot exceed active advance (${formatINR(selectedSummary.activeAdvance)}).`;
    }
    if (settleWageNum > 0 && settleAdvNum > settleWageNum) {
      return hi
        ? 'अग्रिम कटौती चुकता मजदूरी से अधिक नहीं हो सकती।'
        : 'Advance deducted cannot exceed wages being settled.';
    }
    return '';
  }, [selectedSummary, settleWageNum, settleAdvNum, hi]);

  const handleSaveSettle = () => {
    if (!selectedWorker || !selectedSummary) return;
    setSettleError('');

    if (settleWageNum <= 0 && settleAdvNum <= 0) {
      setSettleError(hi ? 'चुकता करने की राशि लिखें।' : 'Enter wage or advance amount to settle.');
      return;
    }
    if (settleLiveError) {
      setSettleError(settleLiveError);
      return;
    }

    settleWorkerHisaab({
      businessId,
      workerId: selectedWorker.id,
      wageAmountToClear: settleWageNum,
      deductAdvanceAmount: settleAdvNum,
      paymentMode: settlePayMode,
      date: settleDate,
      note: settleNote.trim() || undefined,
    });
    haptics.success();
    setShowSettleModal(false);
    showToast(
      settleAdvNum > 0 && settleWageNum > 0
        ? hi
          ? `हिसाब चुकता · शुद्ध भुगतान ${formatINR(settleNetPayout)}`
          : `Account settled · Net paid ${formatINR(settleNetPayout)}`
        : hi
          ? 'हिसाब सेव हुआ'
          : 'Settlement saved'
    );
  };

  const openBulkAttendanceModal = () => {
    const initial: Record<string, number> = {};
    for (const w of workers) {
      initial[w.id] = 1;
    }
    setBulkDaysByWorker(initial);
    setBulkCropId(crops[0]?.id || '');
    setBulkDate(getAgriTodayIso());
    setBulkStatus('unpaid');
    setShowBulkAttendance(true);
  };

  const handleSaveBulkAttendance = () => {
    const items = workers
      .map((w) => {
        const d = bulkDaysByWorker[w.id] || 0;
        return {
          workerId: w.id,
          daysWorked: d,
          amount: Math.round(d * w.dailyRate * 100) / 100,
        };
      })
      .filter((i) => i.daysWorked > 0 && i.amount > 0);

    if (items.length === 0) {
      showToast(hi ? 'कम से कम 1 मजदूर चुनें' : 'Select at least 1 worker');
      return;
    }

    const count = logBulkDailyAttendance({
      businessId,
      cropId: bulkCropId || undefined,
      date: bulkDate,
      paymentStatus: bulkStatus,
      items,
    });
    haptics.success();
    setShowBulkAttendance(false);
    showToast(hi ? `${count} मजदूरों की हाज़िरी दर्ज` : `Marked attendance for ${count} workers`);
  };

  // =========================================================================
  // SUB-VIEW: WORKER DETAIL LEDGER
  // =========================================================================
  if (selectedWorker && selectedSummary) {
    const whatsappSlip = buildWorkerWhatsAppSlip(
      selectedWorker,
      selectedSummary,
      workerEntries,
      farmName,
      hi
    );
    const whatsappUrl = buildWhatsAppUrl(selectedWorker.phone || '', whatsappSlip);

    return (
      <div className="space-y-4 pb-32 pt-1">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setTimelineFilter('all');
              setSelectedWorkerId(null);
            }}
            className="min-h-[44px] px-3 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 active:scale-95 transition shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{copy.labour}</span>
          </button>

          <div className="flex items-center justify-end flex-wrap gap-1.5">
            {selectedWorker.phone && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  void openExternalNativeUrl(`tel:${selectedWorker.phone}`);
                }}
                aria-label={copy.call}
                className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
              >
                <Phone className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                void openExternalNativeUrl(whatsappUrl);
              }}
              aria-label={hi ? 'पर्ची भेजें' : 'Share Slip'}
              className="min-h-[40px] px-3 rounded-full bg-[var(--debit-tint)] text-[var(--debit-green)] text-xs font-bold inline-flex items-center gap-1 active:scale-95 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{hi ? 'शेयर' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => openEditWorkerModal(selectedWorker)}
              aria-label={hi ? 'मजदूर संपादित करें' : 'Edit worker'}
              className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] flex items-center justify-center active:scale-95 transition"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteWorkerId(selectedWorker.id)}
              aria-label={hi ? 'मजदूर हटाएं' : 'Delete worker'}
              className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--credit-tint)] text-[var(--credit-red)] flex items-center justify-center active:scale-95 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Worker Ledger Summary Card */}
        <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-xl font-extrabold text-[var(--ink)] truncate">
                {selectedWorker.name}
              </h1>
              <p className="text-xs font-medium text-[var(--ink-muted)] mt-0.5">
                {hi
                  ? `दर: ${formatINR(selectedWorker.dailyRate)}/दिन · ${selectedSummary.totalDaysWorked} दिन काम`
                  : `Rate: ${formatINR(selectedWorker.dailyRate)}/day · ${selectedSummary.totalDaysWorked} Days Worked`}
                {selectedWorker.phone ? ` · ${selectedWorker.phone}` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--glass-border)] font-tabular">
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-[var(--ink-muted)]">
                {hi ? 'कमाई' : 'Earned'}
              </p>
              <p className="text-sm font-extrabold text-[var(--ink)] mt-0.5 truncate">
                {masked(selectedSummary.totalWorkEarned)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-[var(--ink-muted)]">
                {hi ? 'भुगतान' : 'Paid'}
              </p>
              <p className="text-sm font-extrabold text-[var(--debit-green)] mt-0.5 truncate">
                {masked(selectedSummary.totalWagesSettled)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-[var(--ink-muted)]">
                {copy.due}
              </p>
              <p
                className={`text-sm font-extrabold mt-0.5 truncate ${
                  selectedSummary.unpaidWages > 0
                    ? 'text-[var(--credit-red)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                {masked(selectedSummary.unpaidWages)}
              </p>
            </div>
          </div>

          {/* Separate Advance Callout */}
          {selectedSummary.activeAdvance > 0 && (
            <div className="rounded-2xl bg-[var(--alert-tint)] px-3.5 py-2.5 space-y-1 text-xs text-[var(--alert-amber)] font-tabular">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span className="font-bold truncate">
                    {hi ? 'अग्रिम:' : 'Advance:'} {maskedFull(selectedSummary.activeAdvance)}
                  </span>
                </div>
                <span className="text-[10px] font-semibold shrink-0">
                  {hi ? 'हिसाब में कटेगा' : 'Deduct at Settle'}
                </span>
              </div>
              {selectedSummary.latestAdvanceNote && (
                <p className="text-[11px] font-medium opacity-90 pl-6 truncate">
                  {formatAgriShortDate(selectedSummary.latestAdvanceNote.date)} ·{' '}
                  {maskedFull(selectedSummary.latestAdvanceNote.amount)}
                  {selectedSummary.latestAdvanceNote.note
                    ? ` (${selectedSummary.latestAdvanceNote.note})`
                    : ''}
                </p>
              )}
            </div>
          )}

          {/* Crop Breakdown Chips */}
          {selectedSummary.cropBreakdown.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {selectedSummary.cropBreakdown.map((cb) => (
                <span
                  key={cb.cropName}
                  className="px-2.5 py-1 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[11px] font-semibold font-tabular text-[var(--ink)]"
                >
                  {getLocalizedCropName(cb.cropName, hi)}: {cb.days}
                  {hi ? ' दि' : 'd'} · {formatINRCompact(cb.amount)}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SNAPPY_SPRING}
            type="button"
            onClick={openWorkModal}
            className="min-h-[46px] rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-xs flex items-center justify-center gap-1 tactile-key-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{hi ? 'काम' : 'Work'}</span>
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SNAPPY_SPRING}
            type="button"
            onClick={openAdvanceModal}
            className="min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-bold text-xs flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{hi ? 'अग्रिम' : 'Advance'}</span>
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SNAPPY_SPRING}
            type="button"
            onClick={openSettleModal}
            className="min-h-[46px] rounded-2xl bg-[var(--debit-green)] text-white font-bold text-xs flex items-center justify-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{hi ? 'चुकता' : 'Settle'}</span>
          </motion.button>
        </div>

        {/* Worker Entries Timeline */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-xs font-bold text-[var(--ink-muted)]">
              {hi ? 'मजदूरी खाता' : 'Work Ledger'}
            </p>
            {selectedTimeline.length > 0 && (
              <SegmentedGlassStrip
                ariaLabel={hi ? 'मजदूरी खाता फ़िल्टर' : 'Filter work ledger'}
                items={[
                  { id: 'all', label: copy.all },
                  { id: 'work', label: hi ? 'काम' : 'Work' },
                  { id: 'advance', label: hi ? 'अग्रिम' : 'Advances' },
                  { id: 'settlement', label: copy.settled },
                ]}
                activeId={timelineFilter}
                onSelect={(id) => setTimelineFilter(id)}
                layoutId="agriWorkerTimelinePill"
                variant="pills"
                scrollMask
              />
            )}
          </div>
          {filteredTimeline.length === 0 ? (
            <div className="rounded-[24px] ios27-ceramic-tile p-6 text-center space-y-1.5">
              <p className="text-sm font-bold text-[var(--ink)]">
                {selectedTimeline.length === 0
                  ? hi
                    ? 'अभी कोई एंट्री नहीं'
                    : 'No entries yet'
                  : hi
                    ? 'कोई परिणाम नहीं'
                    : 'No matching entries'}
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                {selectedTimeline.length === 0
                  ? hi
                    ? 'ऊपर से दैनिक काम, ठेका, अग्रिम या भुगतान दर्ज करें।'
                    : 'Log daily work, contract work, cash advances, or settle wages above.'
                  : hi
                    ? 'ऊपर अन्य फ़िल्टर चुनें।'
                    : 'Try switching the filter pill above.'}
              </p>
            </div>
          ) : (
            filteredTimeline.map((entry) => {
              const isWork = entry.type === 'work';
              const isAdv = entry.type === 'advance';
              const cropLabel = entry.cropName
                ? getLocalizedCropName(entry.cropName, hi)
                : hi
                  ? 'खेती काम'
                  : 'Farm Work';
              return (
                <div
                  key={entry.id}
                  className="rounded-[20px] ios27-ceramic-tile px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-extrabold text-[var(--ink)] truncate">
                        {isWork
                          ? `${cropLabel} · ${
                              entry.wageMode === 'theka_area'
                                ? hi
                                  ? `ठेका (${entry.contractArea || 1} क्षेत्र)`
                                  : `Contract (${entry.contractArea || 1} area)`
                                : entry.wageMode === 'theka_flat'
                                  ? hi
                                    ? 'निश्चित ठेका'
                                    : 'Fixed Contract'
                                  : hi
                                    ? `${entry.daysWorked || 1} दिन`
                                    : `${entry.daysWorked || 1}d`
                            }`
                          : isAdv
                            ? hi
                              ? 'अग्रिम दिया'
                              : 'Advance Given'
                            : entry.settleTarget === 'combined'
                              ? hi
                                ? 'हिसाब चुकता'
                                : 'Account Settled'
                              : entry.settleTarget === 'advance'
                                ? hi
                                  ? 'अग्रिम चुकता'
                                  : 'Advance Settled'
                                : hi
                                  ? 'मजदूरी चुकता'
                                  : 'Wages Paid'}
                      </p>
                      {isWork && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            entry.paymentStatus === 'paid'
                              ? 'bg-[var(--debit-tint)] text-[var(--debit-green)]'
                              : 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                          }`}
                        >
                          {entry.paymentStatus === 'paid'
                            ? hi
                              ? 'चुकता'
                              : 'Paid'
                            : hi
                              ? 'बाकी'
                              : 'Unpaid'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">
                      {formatAgriShortDate(entry.date)}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 font-tabular">
                    <span
                      className={`text-sm font-extrabold ${
                        isAdv
                          ? 'text-[var(--alert-amber)]'
                          : isWork
                            ? 'text-[var(--ink)]'
                            : 'text-[var(--debit-green)]'
                      }`}
                    >
                      {entry.type === 'settlement' && entry.settleTarget === 'combined'
                        ? maskedFull(entry.netCashPayout ?? entry.amount)
                        : maskedFull(entry.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        deleteWorkerEntry(entry.id);
                        haptics.tap();
                        showToast(hi ? 'एंट्री हटाई गई' : 'Deleted entry');
                      }}
                      aria-label={hi ? 'एंट्री हटाएं' : 'Delete entry'}
                      className="min-w-[32px] min-h-[32px] rounded-full text-[var(--ink-muted)] hover:text-[var(--credit-red)] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* LOG WORK MODAL */}
        <DetentSheetOverlay
          open={showWorkModal}
          onClose={() => setShowWorkModal(false)}
          title={`Log Work · ${selectedWorker.name}`}
          initialDetent="full"
        >
          <div className="space-y-3.5">
            {nonGeneralCrops.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                  Crop (Two-Way Synced to Home)
                </label>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setWorkCropId(generalCrop?.id || '')}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                      workCropId === '' || (generalCrop && workCropId === generalCrop.id)
                        ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                        : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                    }`}
                  >
                    General Farm
                  </button>
                  {nonGeneralCrops.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setWorkCropId(c.id)}
                      className={`min-h-[34px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                        workCropId === c.id
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)]'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Wage Mode: Daily / Half-Day | Theka Area | Theka Lump */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'daily', label: 'Daily / Half' },
                  { id: 'theka_area', label: 'Theka / Area' },
                  { id: 'theka_flat', label: 'Theka Lump' },
                ] as Array<{ id: AgriWageMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setWorkWageMode(m.id);
                    recalcWorkAmt(m.id, workDays, workArea, workRate);
                  }}
                  className={`min-h-[38px] rounded-2xl text-[11px] font-bold transition ${
                    workWageMode === m.id
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                      : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {workWageMode === 'daily' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  {['0.5', '1', '1.5', '2'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setWorkDays(d);
                        recalcWorkAmt('daily', d, workArea, workRate);
                      }}
                      className={`flex-1 min-h-[34px] rounded-xl text-xs font-bold transition ${
                        workDays === d
                          ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {d === '0.5' ? 'Half (0.5d)' : `${d}d`}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                      Days Worked
                    </label>
                    <input
                      type="number"
                      min="0.25"
                      step="0.5"
                      value={workDays}
                      onChange={(e) => {
                        setWorkDays(e.target.value);
                        recalcWorkAmt('daily', e.target.value, workArea, workRate);
                      }}
                      className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                      Rate / Day (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={workRate}
                      onChange={(e) => {
                        setWorkRate(e.target.value);
                        recalcWorkAmt('daily', workDays, workArea, e.target.value);
                      }}
                      className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {workWageMode === 'theka_area' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Area (Bigha / Acre)
                  </label>
                  <input
                    type="number"
                    min="0.25"
                    step="0.25"
                    value={workArea}
                    onChange={(e) => {
                      setWorkArea(e.target.value);
                      recalcWorkAmt('theka_area', workDays, e.target.value, workRate);
                    }}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                    Rate / Unit (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={workRate}
                    onChange={(e) => {
                      setWorkRate(e.target.value);
                      recalcWorkAmt('theka_area', workDays, workArea, e.target.value);
                    }}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  Total Wage (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  value={workAmount}
                  onChange={(e) => setWorkAmount(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-extrabold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Date</label>
                <input
                  type="date"
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWorkPayStatus('unpaid')}
                className={`min-h-[40px] rounded-2xl text-xs font-bold transition ${
                  workPayStatus === 'unpaid'
                    ? 'bg-[var(--credit-red)] text-white'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                Unpaid / Baaki (Khata)
              </button>
              <button
                type="button"
                onClick={() => setWorkPayStatus('paid')}
                className={`min-h-[40px] rounded-2xl text-xs font-bold transition ${
                  workPayStatus === 'paid'
                    ? 'bg-[var(--debit-green)] text-white'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                Paid Now (Diya)
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                Work Note (Optional)
              </label>
              <input
                type="text"
                value={workNote}
                onChange={(e) => setWorkNote(e.target.value)}
                placeholder="e.g. Katai / Spray / Sinchai"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
              />
            </div>

            {workError && <p className="text-xs font-bold text-[var(--credit-red)]">{workError}</p>}

            <button
              type="button"
              onClick={handleSaveWork}
              className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm active:scale-95 transition"
            >
              Save Work Entry
            </button>
          </div>
        </DetentSheetOverlay>

        {/* ADVANCE MODAL */}
        <DetentSheetOverlay
          open={showAdvanceModal}
          onClose={() => setShowAdvanceModal(false)}
          title={`Record Advance · ${selectedWorker.name}`}
          initialDetent="peek"
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  Advance (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  value={advAmount}
                  onChange={(e) => setAdvAmount(e.target.value)}
                  placeholder="500"
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-base font-extrabold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Date</label>
                <input
                  type="date"
                  value={advDate}
                  onChange={(e) => setAdvDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Note</label>
              <input
                type="text"
                value={advNote}
                onChange={(e) => setAdvNote(e.target.value)}
                placeholder="e.g. Festival / Medical cash advance"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
              />
            </div>
            {advError && <p className="text-xs font-bold text-[var(--credit-red)]">{advError}</p>}
            <button
              type="button"
              onClick={handleSaveAdvance}
              className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm active:scale-95 transition"
            >
              Save Advance Note
            </button>
          </div>
        </DetentSheetOverlay>

        {/* UNIFIED SETTLE HISAAB MODAL (WITH 1-TAP ADVANCE NET-OFF) */}
        <DetentSheetOverlay
          open={showSettleModal}
          onClose={() => setShowSettleModal(false)}
          title={`Settle Hisaab · ${selectedWorker.name}`}
          initialDetent="full"
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3.5 font-tabular text-xs">
              <div>
                <span className="text-[var(--ink-muted)] block">Unpaid Wages (Baaki)</span>
                <strong className="text-sm text-[var(--credit-red)]">
                  {formatINR(selectedSummary.unpaidWages)}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Active Advance</span>
                <strong className="text-sm text-[var(--alert-amber)]">
                  {formatINR(selectedSummary.activeAdvance)}
                </strong>
              </div>
            </div>

            {selectedSummary.unpaidWages > 0 && (
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  Wages to Clear (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={settleWageInput}
                  onChange={(e) => setSettleWageInput(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-base font-extrabold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
            )}

            {selectedSummary.activeAdvance > 0 && selectedSummary.unpaidWages > 0 && (
              <div className="rounded-2xl bg-[var(--alert-tint)] p-3.5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !settleDeductAdv;
                    setSettleDeductAdv(next);
                    if (next) {
                      setSettleAdvDeductInput(
                        String(Math.min(settleWageNum, selectedSummary.activeAdvance))
                      );
                    } else {
                      setSettleAdvDeductInput('0');
                    }
                  }}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-extrabold text-[var(--alert-amber)]">
                    Deduct Active Advance from Wages (Net-Off)
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      settleDeductAdv
                        ? 'bg-[var(--debit-green)] text-white'
                        : 'bg-[var(--surface)] border border-[var(--glass-border)]'
                    }`}
                  >
                    {settleDeductAdv && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>

                {settleDeductAdv && (
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                      Advance Amount to Deduct (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={Math.min(settleWageNum, selectedSummary.activeAdvance)}
                      value={settleAdvDeductInput}
                      onChange={(e) => setSettleAdvDeductInput(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl bg-[var(--surface)] border border-[var(--glass-border)] px-3 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {selectedSummary.unpaidWages === 0 && selectedSummary.activeAdvance > 0 && (
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  Advance Returned by Worker (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  max={selectedSummary.activeAdvance}
                  value={settleAdvDeductInput}
                  onChange={(e) => setSettleAdvDeductInput(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-base font-extrabold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
            )}

            <div className="rounded-2xl bg-[var(--debit-tint)] p-4 flex items-center justify-between font-tabular">
              <div>
                <p className="text-xs font-bold text-[var(--debit-green)]">
                  {selectedSummary.unpaidWages === 0 && selectedSummary.activeAdvance > 0
                    ? 'Advance Cleared'
                    : 'Net Cash Payout'}
                </p>
                {settleAdvNum > 0 && settleWageNum > 0 && (
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {formatINR(settleWageNum)} wages - {formatINR(settleAdvNum)} advance
                  </p>
                )}
              </div>
              <p className="font-display text-2xl font-extrabold text-[var(--debit-green)]">
                {formatINR(settleNetPayout)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSettlePayMode('cash')}
                className={`min-h-[40px] rounded-2xl text-xs font-bold transition ${
                  settlePayMode === 'cash'
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                Cash Payout
              </button>
              <button
                type="button"
                onClick={() => setSettlePayMode('upi_bank')}
                className={`min-h-[40px] rounded-2xl text-xs font-bold transition ${
                  settlePayMode === 'upi_bank'
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                Bank / UPI
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Date</label>
                <input
                  type="date"
                  value={settleDate}
                  onChange={(e) => setSettleDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">Note</label>
                <input
                  type="text"
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold text-[var(--ink)] outline-none"
                />
              </div>
            </div>

            {(settleLiveError || settleError) && (
              <p className="text-xs font-bold text-[var(--credit-red)]">
                {settleLiveError || settleError}
              </p>
            )}

            <button
              type="button"
              onClick={handleSaveSettle}
              disabled={Boolean(settleLiveError) || (settleWageNum <= 0 && settleAdvNum <= 0)}
              className="w-full min-h-[48px] rounded-full bg-[var(--debit-green)] text-white font-bold text-sm active:scale-95 transition disabled:opacity-45 disabled:pointer-events-none"
            >
              Confirm &amp; Settle Hisaab
            </button>
          </div>
        </DetentSheetOverlay>

        {/* EDIT / ADD WORKER MODAL */}
        <WorkerFormModal
          open={showWorkerModal}
          hi={hi}
          editing={Boolean(editingWorkerId)}
          onClose={() => setShowWorkerModal(false)}
          workerNameInput={workerNameInput}
          setWorkerNameInput={setWorkerNameInput}
          workerRateInput={workerRateInput}
          setWorkerRateInput={setWorkerRateInput}
          workerPhoneInput={workerPhoneInput}
          setWorkerPhoneInput={setWorkerPhoneInput}
          workerError={workerError}
          onSave={handleSaveWorker}
        />

        {/* DELETE WORKER CONFIRM */}
        <DetentSheetOverlay
          open={Boolean(confirmDeleteWorkerId)}
          onClose={() => setConfirmDeleteWorkerId(null)}
          title="Delete Worker"
          initialDetent="peek"
          allowDetentToggle={false}
        >
          <div className="space-y-4">
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Delete {selectedWorker.name} and their work/advance records?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteWorkerId(null)}
                className="min-h-[44px] rounded-full bg-[var(--surface-subtle)] text-xs font-bold text-[var(--ink)] flex items-center justify-center gap-1"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmDeleteWorkerId) {
                    deleteAgriWorker(confirmDeleteWorkerId);
                    setConfirmDeleteWorkerId(null);
                    setSelectedWorkerId(null);
                    showToast('Worker deleted');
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
  }

  // =========================================================================
  // WORKERS DIRECTORY VIEW
  // =========================================================================
  return (
    <div className="space-y-4 pb-32 pt-1">
      {/* Summary Card */}
      <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[var(--ink-muted)] truncate">
              {copy.labour} · {directoryTotals.workerCount}{' '}
              {hi ? copy.labour : directoryTotals.workerCount === 1 ? 'Worker' : 'Workers'}
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-[var(--ink)] mt-0.5 truncate">
              {hi ? 'मजदूरी व पेशगी' : 'Wages & Advances'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {workers.length > 0 && (
              <motion.button
                whileTap={{ scale: 0.965 }}
                transition={SNAPPY_SPRING}
                type="button"
                onPointerDown={(e) => haptics.pointerTap(e)}
                onClick={(e) => {
                  haptics.clickFallbackTap(e.detail);
                  openBulkAttendanceModal();
                }}
                className="min-h-[38px] px-2.5 sm:px-3 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-semibold text-xs inline-flex items-center gap-1 whitespace-nowrap will-change-transform"
              >
                <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                <span>{hi ? 'हाज़िरी' : 'Attendance'}</span>
              </motion.button>
            )}
            <motion.button
              whileTap={{ scale: 0.965 }}
              transition={SNAPPY_SPRING}
              type="button"
              onPointerDown={(e) => haptics.pointerTap(e)}
              onClick={(e) => {
                haptics.clickFallbackTap(e.detail);
                openAddWorkerModal();
              }}
              className="min-h-[38px] px-3 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1 whitespace-nowrap tactile-key-primary will-change-transform"
            >
              <Plus className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              <span>{copy.add}</span>
            </motion.button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--glass-border)] font-tabular">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              {hi ? 'बाकी मजदूरी' : 'Unpaid Wages'}
            </p>
            <p className="text-sm sm:text-base font-extrabold text-[var(--credit-red)] mt-0.5 truncate">
              <OdometerNumber
                value={directoryTotals.unpaidWages}
                hidden={hideBalance}
                compact={directoryTotals.unpaidWages >= 100000}
              />
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              {hi ? 'अग्रिम' : 'Active Advances'}
            </p>
            <p className="text-sm sm:text-base font-extrabold text-[var(--alert-amber)] mt-0.5 truncate">
              <OdometerNumber
                value={directoryTotals.activeAdvances}
                hidden={hideBalance}
                compact={directoryTotals.activeAdvances >= 100000}
              />
            </p>
          </div>
        </div>
      </div>

      {/* DAILY CASH / MISC LABOUR CARD */}
      {miscLabour.entryCount > 0 && (searchQuery.trim() === '' || filteredMiscEntries.length > 0) && (
        <div className="rounded-[22px] ios27-ceramic-tile p-4 space-y-2.5">
          <button
            type="button"
            onClick={() => setShowMiscExpanded((v) => !v)}
            className="w-full flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[var(--ink)]">
                {hi ? 'नकद / रोज़ाना मजदूरी' : 'Daily Cash Labour'} ({filteredMiscEntries.length})
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                {hi
                  ? 'फसल खर्च या आवाज़ से जुड़ी दैनिक मजदूरी'
                  : 'Daily crew entries synced from crop expenses or voice'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 font-tabular">
              <span className="text-sm font-extrabold text-[var(--ink)]">
                {masked(miscLabour.totalAmount)}
              </span>
              {showMiscExpanded || searchQuery.trim() !== '' ? (
                <ChevronUp className="w-4 h-4 text-[var(--ink-muted)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--ink-muted)]" />
              )}
            </div>
          </button>

          {(showMiscExpanded || searchQuery.trim() !== '') && (
            <div className="space-y-2 pt-2 border-t border-[var(--glass-border)]">
              {filteredMiscEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--ink)] truncate">
                      {entry.cropName
                        ? getLocalizedCropName(entry.cropName, hi)
                        : hi
                          ? 'खेत मजदूरी'
                          : 'Farm Labour'}
                      {entry.workerCount && entry.workerCount > 1
                        ? ` (${entry.workerCount} ${hi ? 'मजदूर' : 'workers'})`
                        : ''}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">
                      {formatAgriShortDate(entry.date, hi)}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 font-tabular">
                    <span className="font-extrabold text-[var(--ink)] mr-0.5">
                      {maskedFull(entry.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMiscEntry(entry);
                        setEditMiscAmount(String(entry.amount));
                        setEditMiscCropId(entry.cropId || generalCrop?.id || '');
                        setEditMiscDate(entry.date);
                        setEditMiscNote(entry.note || '');
                        setEditMiscError('');
                      }}
                      aria-label={hi ? 'मजदूरी बदलें' : 'Edit daily labour'}
                      className="min-w-[28px] min-h-[28px] rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center justify-center"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {workers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAssignMiscPayStatus('unpaid');
                          setAssigningMiscEntry(entry);
                        }}
                        title={hi ? 'मजदूर के खाते में जोड़ें' : 'Assign to worker'}
                        className="px-2 py-1 rounded-full bg-[var(--surface)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)] inline-flex items-center gap-1"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>{hi ? 'जोड़ें' : 'Assign'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        deleteWorkerEntry(entry.id);
                        showToast(hi ? 'मजदूरी एंट्री हटाई गई' : 'Daily labour entry deleted');
                      }}
                      aria-label={hi ? 'मजदूरी हटाएं' : 'Delete daily labour'}
                      className="min-w-[28px] min-h-[28px] rounded-full text-[var(--ink-muted)] hover:text-[var(--credit-red)] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Workers List */}
      {filteredWorkers.length === 0 ? (
        <div className="rounded-[26px] ios27-ceramic-tile p-7 text-center space-y-3">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--ink)]">
            <Briefcase className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
              {hi ? 'अभी कोई मजदूर नहीं' : 'No Farm Workers Yet'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] max-w-xs mx-auto leading-relaxed">
              {hi
                ? 'हाज़िरी, मजदूरी और अग्रिम का हिसाब रखने के लिए मजदूर जोड़ें।'
                : 'Add workers here to track attendance, wages, and advances automatically.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openAddWorkerModal}
            className="min-h-[44px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            <span>{hi ? 'मजदूर जोड़ें' : 'Add Worker'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {crops.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-0.5">
              <span className="text-[10px] font-bold text-[var(--ink-muted)] whitespace-nowrap shrink-0">
                {hi ? 'फसल चुनें:' : 'Quick Crop:'}
              </span>
              {nonGeneralCrops.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setQuickAttendCropId(c.id)}
                  className={`min-h-[28px] px-2.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition ${
                    resolvedQuickCrop?.id === c.id
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                      : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                  }`}
                >
                  {getLocalizedCropName(c.name, hi)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setQuickAttendCropId('__general__')}
                className={`min-h-[28px] px-2.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition ${
                  quickAttendCropId === '__general__' || (!nonGeneralCrops.length && Boolean(generalCrop))
                    ? 'bg-[var(--brand)] text-[var(--brand-fg)]'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                {hi ? 'सामान्य खेत' : 'General Farm'}
              </button>
            </div>
          )}
          <SmoothListContainer className="space-y-2.5">
            {filteredWorkers.map((w) => {
              const sum = computeWorkerSummary(w.id, workerEntries);
              return (
                <SmoothListItem key={w.id}>
                  <div className="rounded-[22px] ios27-ceramic-tile p-4 space-y-2.5">
                    <div
                      role="button"
                      tabIndex={0}
                      onPointerDown={(e) => haptics.pointerTap(e)}
                      onClick={(e) => {
                        haptics.clickFallbackTap(e.detail);
                        setTimelineFilter('all');
                        setSelectedWorkerId(w.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setTimelineFilter('all');
                          setSelectedWorkerId(w.id);
                        }
                      }}
                      className="flex items-start justify-between gap-2 cursor-pointer"
                    >
                  <div className="min-w-0">
                    <p className="font-display text-base font-extrabold text-[var(--ink)] truncate">
                      {w.name}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                      {formatINR(w.dailyRate)}/{hi ? 'दिन' : 'day'} · {sum.totalDaysWorked}{' '}
                      {hi ? 'दिन काम' : 'Days Worked'}
                      {w.phone ? ` · ${w.phone}` : ''}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-1" />
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)]">
                  <div className="flex flex-wrap gap-1.5 font-tabular text-[11px]">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold ${
                        sum.unpaidWages > 0
                          ? 'bg-[var(--credit-tint)] text-[var(--credit-red)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {hi ? 'बाकी' : 'Unpaid'}: {masked(sum.unpaidWages)}
                    </span>
                    {sum.activeAdvance > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--alert-tint)] text-[var(--alert-amber)] font-bold">
                        {hi ? 'अग्रिम' : 'Advance'}: {masked(sum.activeAdvance)}
                      </span>
                    )}
                  </div>

                  {/* 1-Tap Quick Attendance Buttons */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        recordWorkerWorkDirect({
                          businessId,
                          workerId: w.id,
                          cropId: resolvedQuickCrop?.id,
                          cropName: resolvedQuickCrop?.name,
                          daysWorked: 0.5,
                          paymentStatus: 'unpaid',
                          amount: Math.round(w.dailyRate * 0.5),
                          note: hi ? 'आधा दिन हाज़िरी' : 'Half day attendance',
                        });
                        haptics.tap();
                        const cropLabel = resolvedQuickCrop
                          ? getLocalizedCropName(resolvedQuickCrop.name, hi)
                          : '';
                        showToast(
                          `${w.name}: ${hi ? '+½ दिन' : '+0.5d'}${cropLabel ? ` · ${cropLabel}` : ''}`
                        );
                      }}
                      className="min-h-[30px] px-2.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[10px] font-bold text-[var(--ink)]"
                    >
                      {hi ? 'आधा दिन' : '½ Day'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        recordWorkerWorkDirect({
                          businessId,
                          workerId: w.id,
                          cropId: resolvedQuickCrop?.id,
                          cropName: resolvedQuickCrop?.name,
                          daysWorked: 1,
                          paymentStatus: 'unpaid',
                          amount: w.dailyRate,
                          note: hi ? 'पूरा दिन हाज़िरी' : 'Full day attendance',
                        });
                        haptics.success();
                        const cropLabel = resolvedQuickCrop
                          ? getLocalizedCropName(resolvedQuickCrop.name, hi)
                          : '';
                        showToast(
                          `${w.name}: ${hi ? '+1 दिन' : '+1d'}${cropLabel ? ` · ${cropLabel}` : ''}`
                        );
                      }}
                      className="min-h-[30px] px-2.5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] text-[10px] font-bold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{hi ? '1 दिन' : '1d'}</span>
                    </button>
                  </div>
                    </div>
                  </div>
                </SmoothListItem>
              );
            })}
          </SmoothListContainer>
        </div>
      )}

      {/* ADD WORKER MODAL */}
      <WorkerFormModal
        open={showWorkerModal}
        editing={Boolean(editingWorkerId)}
        hi={hi}
        onClose={() => setShowWorkerModal(false)}
        workerNameInput={workerNameInput}
        setWorkerNameInput={setWorkerNameInput}
        workerRateInput={workerRateInput}
        setWorkerRateInput={setWorkerRateInput}
        workerPhoneInput={workerPhoneInput}
        setWorkerPhoneInput={setWorkerPhoneInput}
        workerError={workerError}
        onSave={handleSaveWorker}
      />

      {/* BULK DAILY ATTENDANCE MODAL */}
      <DetentSheetOverlay
        open={showBulkAttendance}
        onClose={() => setShowBulkAttendance(false)}
        title={hi ? 'दैनिक हाज़िरी' : 'Daily Attendance'}
        initialDetent="full"
        footer={
          <button
            type="button"
            onClick={handleSaveBulkAttendance}
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm active:scale-95 transition"
          >
            {hi ? 'हाज़िरी सेव करें' : 'Save Attendance'}
          </button>
        }
      >
        <div className="space-y-3.5">
          {crops.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {hi ? 'फसल चुनें (वैकल्पिक)' : 'Assign to Crop (Optional)'}
              </label>
              <select
                value={bulkCropId}
                onChange={(e) => setBulkCropId(e.target.value)}
                className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-bold text-[var(--ink)] outline-none"
              >
                <option value="">{hi ? 'सामान्य खेत कार्य' : 'General Farm Work'}</option>
                {crops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getLocalizedCropName(c.name, hi)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {hi ? 'तारीख' : 'Date'}
              </label>
              <input
                type="date"
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
                className="w-full min-h-[40px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {hi ? 'भुगतान स्थिति' : 'Status'}
              </label>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setBulkStatus('unpaid')}
                  className={`min-h-[40px] rounded-xl text-[11px] font-bold ${
                    bulkStatus === 'unpaid'
                      ? 'bg-[var(--credit-red)] text-white'
                      : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                  }`}
                >
                  {hi ? 'बाकी' : 'Unpaid'}
                </button>
                <button
                  type="button"
                  onClick={() => setBulkStatus('paid')}
                  className={`min-h-[40px] rounded-xl text-[11px] font-bold ${
                    bulkStatus === 'paid'
                      ? 'bg-[var(--debit-green)] text-white'
                      : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                  }`}
                >
                  {hi ? 'दिया' : 'Paid'}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2 max-h-[42dvh] overflow-y-auto pr-1">
            {workers.map((w) => {
              const d = bulkDaysByWorker[w.id] ?? 0;
              return (
                <div
                  key={w.id}
                  className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[var(--ink)] truncate">{w.name}</p>
                    <p className="text-[10px] text-[var(--ink-muted)]">
                      {formatINR(w.dailyRate)}/{hi ? 'दिन' : 'day'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {[
                      { val: 0, label: hi ? 'नहीं' : 'Absent' },
                      { val: 0.5, label: hi ? 'आधा' : '½d' },
                      { val: 1, label: hi ? '1 दिन' : '1d' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          setBulkDaysByWorker((prev) => ({ ...prev, [w.id]: opt.val }))
                        }
                        className={`min-h-[32px] px-2.5 rounded-full text-[11px] font-bold transition ${
                          d === opt.val
                            ? opt.val === 0
                              ? 'bg-[var(--surface)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                              : 'bg-[var(--brand)] text-[var(--brand-fg)]'
                            : 'bg-[var(--surface)]/50 text-[var(--ink-muted)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DetentSheetOverlay>

      {/* ASSIGN MISC LABOUR TO NAMED WORKER */}
      <DetentSheetOverlay
        open={Boolean(assigningMiscEntry)}
        onClose={() => setAssigningMiscEntry(null)}
        title={hi ? 'मजदूर खाते में जोड़ें' : 'Assign to Worker'}
        initialDetent="peek"
      >
        {assigningMiscEntry && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--ink-muted)]">
              {hi
                ? `${formatINR(assigningMiscEntry.amount)} (${getLocalizedCropName(
                    assigningMiscEntry.cropName || 'खेत काम',
                    true
                  )}) को किस मजदूर के खाते में जोड़ें:`
                : `Move ${formatINR(assigningMiscEntry.amount)} (${
                    assigningMiscEntry.cropName || 'Work'
                  }) to a worker's ledger:`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAssignMiscPayStatus('unpaid')}
                className={`min-h-[36px] rounded-xl text-xs font-bold transition ${
                  assignMiscPayStatus === 'unpaid'
                    ? 'bg-[var(--credit-red)] text-white'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                {hi ? 'बाकी (देना है)' : 'Unpaid'}
              </button>
              <button
                type="button"
                onClick={() => setAssignMiscPayStatus('paid')}
                className={`min-h-[36px] rounded-xl text-xs font-bold transition ${
                  assignMiscPayStatus === 'paid'
                    ? 'bg-[var(--debit-green)] text-white'
                    : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
                }`}
              >
                {hi ? 'अभी दिया' : 'Paid Now'}
              </button>
            </div>
            <div className="space-y-1.5">
              {workers.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    assignMiscLabourToWorker({
                      entryId: assigningMiscEntry.id,
                      workerId: w.id,
                      paymentStatus: assignMiscPayStatus,
                    });
                    haptics.success();
                    setAssigningMiscEntry(null);
                    showToast(
                      hi
                        ? `${w.name} के खाते में जोड़ा गया (${
                            assignMiscPayStatus === 'unpaid' ? 'बाकी' : 'दिया'
                          })`
                        : `Assigned to ${w.name} (${assignMiscPayStatus === 'unpaid' ? 'Unpaid' : 'Paid'})`
                    );
                  }}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-left text-xs font-extrabold text-[var(--ink)] flex items-center justify-between"
                >
                  <span>{w.name}</span>
                  <span className="text-[var(--ink-muted)]">
                    {formatINR(w.dailyRate)}/{hi ? 'दिन' : 'day'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </DetentSheetOverlay>

      {/* EDIT DAILY CASH / MISC LABOUR */}
      <DetentSheetOverlay
        open={Boolean(editingMiscEntry)}
        onClose={() => setEditingMiscEntry(null)}
        title={hi ? 'नकद मजदूरी बदलें' : 'Edit Daily Cash Labour'}
        initialDetent="peek"
        footer={
          editingMiscEntry ? (
            <button
              type="button"
              onClick={() => {
                setEditMiscError('');
                const amt = parseFloat(editMiscAmount);
                if (!Number.isFinite(amt) || amt <= 0) {
                  setEditMiscError(hi ? '₹0 से अधिक राशि डालें।' : 'Enter amount greater than ₹0.');
                  return;
                }
                const targetCrop = crops.find((c) => c.id === editMiscCropId);
                updateWorkerEntry(editingMiscEntry.id, {
                  amount: amt,
                  date: editMiscDate,
                  note: editMiscNote.trim(),
                  cropId: targetCrop?.id || '',
                  cropName: targetCrop?.name || '',
                });
                haptics.success();
                setEditingMiscEntry(null);
                showToast(hi ? 'मजदूरी अपडेट हुई' : 'Updated daily labour');
              }}
              className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm active:scale-95 transition"
            >
              {hi ? 'बदलाव सुरक्षित करें' : 'Save Changes'}
            </button>
          ) : undefined
        }
      >
        {editingMiscEntry && (
          <div className="space-y-3.5">
            {crops.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  {hi ? 'फसल' : 'Crop'}
                </label>
                <select
                  value={editMiscCropId}
                  onChange={(e) => setEditMiscCropId(e.target.value)}
                  className="w-full min-h-[42px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-bold text-[var(--ink)] outline-none"
                >
                  <option value={generalCrop?.id || ''}>
                    {hi ? 'सामान्य खेत' : 'General Farm'}
                  </option>
                  {nonGeneralCrops.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getLocalizedCropName(c.name, hi)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                  {hi ? 'रकम' : 'Amount'} (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  inputMode="decimal"
                  onKeyDown={blockNonNumericKeys}
                  value={editMiscAmount}
                  onChange={(e) => setEditMiscAmount(sanitizeAmountInput(e.target.value, 12, 2))}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-extrabold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {hi ? 'तारीख' : 'Date'}
                </label>
                <input
                  type="date"
                  value={editMiscDate}
                  onChange={(e) => setEditMiscDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
                {hi ? 'नोट (विवरण)' : 'Note'}
              </label>
              <input
                type="text"
                value={editMiscNote}
                onChange={(e) => setEditMiscNote(e.target.value)}
                placeholder={hi ? 'जैसे: 3 मजदूर निराई' : 'e.g. 3 workers weeding'}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
              />
            </div>

            {editMiscError && (
              <p className="text-xs font-bold text-[var(--credit-red)]">{editMiscError}</p>
            )}
          </div>
        )}
      </DetentSheetOverlay>
    </div>
  );
};

interface WorkerFormModalProps {
  open: boolean;
  editing: boolean;
  hi: boolean;
  onClose: () => void;
  workerNameInput: string;
  setWorkerNameInput: (v: string) => void;
  workerRateInput: string;
  setWorkerRateInput: (v: string) => void;
  workerPhoneInput: string;
  setWorkerPhoneInput: (v: string) => void;
  workerError: string;
  onSave: () => void;
}

const WorkerFormModal: React.FC<WorkerFormModalProps> = ({
  open,
  editing,
  hi,
  onClose,
  workerNameInput,
  setWorkerNameInput,
  workerRateInput,
  setWorkerRateInput,
  workerPhoneInput,
  setWorkerPhoneInput,
  workerError,
  onSave,
}) => (
  <DetentSheetOverlay
    open={open}
    onClose={onClose}
    title={editing ? (hi ? 'मजदूर बदलें' : 'Edit Farm Worker') : hi ? 'मजदूर जोड़ें' : 'Add Farm Worker'}
    initialDetent="peek"
    footer={
      <button
        type="button"
        onClick={onSave}
        className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm active:scale-95 transition"
      >
        {editing ? (hi ? 'बदलाव सेव करें' : 'Update Worker') : hi ? 'मजदूर सेव करें' : 'Save Worker'}
      </button>
    }
  >
    <div className="space-y-3.5">
      <div>
        <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
          {hi ? 'मजदूर का नाम' : 'Worker Name'}
        </label>
        <input
          type="text"
          value={workerNameInput}
          onChange={(e) => setWorkerNameInput(e.target.value)}
          placeholder={hi ? 'जैसे: रमेश' : 'e.g. Ramesh'}
          className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
            {hi ? 'दैनिक दिहाड़ी (₹)' : 'Daily Rate (₹)'}
          </label>
          <input
            type="number"
            min="1"
            inputMode="decimal"
            onKeyDown={blockNonNumericKeys}
            value={workerRateInput}
            onChange={(e) => setWorkerRateInput(sanitizeAmountInput(e.target.value, 9, 2))}
            className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1">
            {hi ? 'फोन (वैकल्पिक)' : 'Phone (Optional)'}
          </label>
          <input
            type="tel"
            value={workerPhoneInput}
            onChange={(e) => setWorkerPhoneInput(e.target.value)}
            placeholder="9876543210"
            className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
          />
        </div>
      </div>
      {workerError && <p className="text-xs font-bold text-[var(--credit-red)]">{workerError}</p>}
    </div>
  </DetentSheetOverlay>
);
