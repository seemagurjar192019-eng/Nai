'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Check,
  ChevronRight,
  Plus,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  AGRI_CHANGED_EVENT,
  buildWorkerWhatsAppSlip,
  computeWorkerSummary,
  deleteWorkerEntry,
  formatAgriShortDate,
  getAgriTodayIso,
  loadAgriState,
  recordWorkerAdvance,
  recordWorkerWorkDirect,
  settleWorkerAmount,
  upsertAgriWorker,
  deleteAgriWorker,
  type AgriSettleTarget,
  type AgriStoreState,
  type AgriWorker,
} from '@/lib/agriculture-store';
import { buildWhatsAppUrl, formatINR } from '@/lib/i18n';
import { haptics } from '@/utils/haptics';
import { DetentSheetOverlay } from '../motion/DetentSheetOverlay';
import { SNAPPY_SPRING } from '../motion/SpatialMotionEngine';

export interface AgricultureLabourViewProps {
  businessId: string;
  farmName?: string;
  searchQuery?: string;
  hideBalance?: boolean;
}

export const AgricultureLabourView: React.FC<AgricultureLabourViewProps> = ({
  businessId,
  farmName = 'Agriculture & Farming',
  searchQuery = '',
  hideBalance = false,
}) => {
  const [agriState, setAgriState] = useState<AgriStoreState>(() => loadAgriState());
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Add Worker modal
  const [showAddWorker, setShowAddWorker] = useState(false);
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

  // Log Work modal
  const [showWorkModal, setShowWorkModal] = useState(false);
  const [workCropId, setWorkCropId] = useState('');
  const [workDays, setWorkDays] = useState('1');
  const [workAmount, setWorkAmount] = useState('');
  const [workDate, setWorkDate] = useState(() => getAgriTodayIso());
  const [workNote, setWorkNote] = useState('');
  const [workError, setWorkError] = useState('');

  // Manual Settlement modal
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settleTarget, setSettleTarget] = useState<AgriSettleTarget>('wages');
  const [settleAmount, setSettleAmount] = useState('');
  const [settleDate, setSettleDate] = useState(() => getAgriTodayIso());
  const [settleNote, setSettleNote] = useState('');
  const [settleError, setSettleError] = useState('');

  // Confirm delete worker
  const [confirmDeleteWorkerId, setConfirmDeleteWorkerId] = useState<string | null>(null);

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

  const workers = useMemo(
    () => agriState.workers.filter((w) => w.businessId === businessId),
    [agriState.workers, businessId]
  );

  const workerEntries = useMemo(
    () => agriState.workerEntries.filter((e) => e.businessId === businessId),
    [agriState.workerEntries, businessId]
  );

  const crops = useMemo(
    () => agriState.crops.filter((c) => c.businessId === businessId),
    [agriState.crops, businessId]
  );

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

  const masked = (amt: number) => (hideBalance ? '•••••' : formatINR(amt));

  const openAddWorkerModal = () => {
    setWorkerNameInput('');
    setWorkerRateInput('400');
    setWorkerPhoneInput('');
    setWorkerError('');
    setShowAddWorker(true);
  };

  const handleSaveWorker = () => {
    setWorkerError('');
    if (!workerNameInput.trim()) {
      setWorkerError('Enter worker name.');
      return;
    }
    const rate = parseFloat(workerRateInput) || 0;
    if (rate <= 0) {
      setWorkerError('Enter daily wage rate greater than ₹0.');
      return;
    }
    const res = upsertAgriWorker({
      businessId,
      name: workerNameInput.trim(),
      dailyRate: rate,
      phone: workerPhoneInput.trim() || undefined,
    });
    haptics.success();
    setShowAddWorker(false);
    setSelectedWorkerId(res.worker.id);
    showToast(res.created ? `Added worker ${res.worker.name}` : `Updated ${res.worker.name}`);
  };

  const openWorkModal = () => {
    if (!selectedWorker) return;
    setWorkCropId(crops[0]?.id || '');
    setWorkDays('1');
    setWorkAmount(selectedWorker.dailyRate > 0 ? String(selectedWorker.dailyRate) : '');
    setWorkDate(getAgriTodayIso());
    setWorkNote('');
    setWorkError('');
    setShowWorkModal(true);
  };

  const handleSaveWork = () => {
    if (!selectedWorker) return;
    setWorkError('');
    const days = parseFloat(workDays) || 1;
    const amt = parseFloat(workAmount) || 0;
    if (amt <= 0) {
      setWorkError('Enter wage amount greater than ₹0.');
      return;
    }
    const chosenCrop = crops.find((c) => c.id === workCropId);
    recordWorkerWorkDirect({
      businessId,
      workerId: selectedWorker.id,
      cropId: chosenCrop?.id,
      cropName: chosenCrop?.name || 'Farm Work',
      daysWorked: days,
      amount: amt,
      date: workDate,
      note: workNote.trim() || undefined,
    });
    haptics.success();
    setShowWorkModal(false);
    showToast(`Logged ${days}d work for ${selectedWorker.name}`);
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
    const amt = parseFloat(advAmount) || 0;
    if (amt <= 0) {
      setAdvError('Enter advance amount greater than ₹0.');
      return;
    }
    recordWorkerAdvance({
      businessId,
      workerName: selectedWorker.name,
      amount: amt,
      date: advDate,
      note: advNote.trim() || 'Cash advance',
      dailyRateIfNew: selectedWorker.dailyRate,
    });
    haptics.success();
    setShowAdvanceModal(false);
    showToast(`Recorded advance note of ${formatINR(amt)}`);
  };

  const openSettleModal = (defaultTarget?: AgriSettleTarget) => {
    if (!selectedSummary) return;
    const target: AgriSettleTarget =
      defaultTarget || (selectedSummary.unpaidWages > 0 ? 'wages' : 'advance');
    setSettleTarget(target);
    const defaultAmt =
      target === 'wages' ? selectedSummary.unpaidWages : selectedSummary.activeAdvance;
    setSettleAmount(defaultAmt > 0 ? String(defaultAmt) : '');
    setSettleDate(getAgriTodayIso());
    setSettleNote('');
    setSettleError('');
    setShowSettleModal(true);
  };

  const handleSaveSettlement = () => {
    if (!selectedWorker) return;
    setSettleError('');
    const amt = parseFloat(settleAmount) || 0;
    if (amt <= 0) {
      setSettleError('Enter payment amount greater than ₹0.');
      return;
    }
    settleWorkerAmount({
      businessId,
      workerId: selectedWorker.id,
      amount: amt,
      settleTarget,
      date: settleDate,
      note: settleNote.trim() || undefined,
    });
    haptics.success();
    setShowSettleModal(false);
    showToast(
      settleTarget === 'advance'
        ? `Settled ${formatINR(amt)} advance`
        : `Paid ${formatINR(amt)} wages`
    );
  };

  return (
    <div className="space-y-4 pb-32 pt-1">
      {toastMsg && (
        <div className="rounded-2xl bg-[var(--debit-tint)] border border-[var(--debit-green)]/30 px-4 py-2.5 text-xs font-bold text-[var(--debit-green)] flex items-center justify-between gap-2">
          <span className="truncate">{toastMsg}</span>
          <Check className="w-4 h-4 shrink-0" />
        </div>
      )}

      {!selectedWorker ? (
        <>
          {/* TOP WORKERS SUMMARY CARD */}
          <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  Farm Labour Directory · {directoryTotals.workerCount}{' '}
                  {directoryTotals.workerCount === 1 ? 'Worker' : 'Workers'}
                </p>
                <p className="font-display text-2xl font-extrabold font-tabular text-[var(--ink)] mt-1">
                  {masked(directoryTotals.unpaidWages)}
                </p>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  Unpaid Wages Due
                </p>
              </div>
              <motion.button
                whileTap={{ scale: 0.96 }}
                transition={SNAPPY_SPRING}
                type="button"
                onClick={openAddWorkerModal}
                className="min-h-[44px] px-4 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 tactile-key-primary"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add Worker</span>
              </motion.button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--glass-border)] font-tabular">
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">Unpaid Wages</p>
                <p className="text-base font-extrabold text-[var(--credit-red)] mt-0.5">
                  {masked(directoryTotals.unpaidWages)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  Active Advances
                </p>
                <p className="text-base font-extrabold text-[var(--alert-amber)] mt-0.5">
                  {masked(directoryTotals.activeAdvances)}
                </p>
              </div>
            </div>
          </div>

          {filteredWorkers.length === 0 ? (
            <div className="rounded-[24px] ios27-ceramic-tile p-7 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-center text-[var(--ink)]">
                <Briefcase className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
                  {workers.length === 0 ? 'No Workers Added Yet' : 'No Matching Workers'}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] max-w-xs mx-auto leading-relaxed">
                  Add workers manually or log Labour inside any crop — workers are created
                  automatically with crop-wise days and separate advance tracking.
                </p>
              </div>
              {workers.length === 0 && (
                <button
                  type="button"
                  onClick={openAddWorkerModal}
                  className="min-h-[44px] px-5 rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-semibold text-xs inline-flex items-center gap-1.5 active:scale-95 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Worker</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredWorkers.map((worker) => {
                const sum = computeWorkerSummary(worker.id, workerEntries);
                return (
                  <motion.button
                    key={worker.id}
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    transition={SNAPPY_SPRING}
                    onClick={() => {
                      haptics.tap();
                      setSelectedWorkerId(worker.id);
                    }}
                    className="w-full text-left rounded-[22px] ios27-ceramic-tile p-4 space-y-2.5 hover:bg-[var(--surface-subtle)]/70 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-extrabold text-[var(--ink)] truncate">
                          {worker.name}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] font-tabular mt-0.5">
                          {masked(worker.dailyRate)}/day · {sum.totalDaysWorked}{' '}
                          {sum.totalDaysWorked === 1 ? 'Day' : 'Days'} worked
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 font-tabular">
                        <div className="text-right">
                          <p
                            className={`text-base font-extrabold ${
                              sum.unpaidWages > 0
                                ? 'text-[var(--credit-red)]'
                                : 'text-[var(--debit-green)]'
                            }`}
                          >
                            {masked(sum.unpaidWages)}
                          </p>
                          <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                            {sum.unpaidWages > 0 ? 'Unpaid Wages' : 'Wages Settled'}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
                      </div>
                    </div>

                    {sum.activeAdvance > 0 && (
                      <div className="pt-2 border-t border-[var(--glass-border)] flex items-center justify-between text-xs font-semibold text-[var(--alert-amber)] font-tabular">
                        <span>Advance / Credit Taken (Separate)</span>
                        <span>{masked(sum.activeAdvance)}</span>
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* WORKER DETAIL SCREEN */
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setSelectedWorkerId(null);
              }}
              className="min-h-[44px] px-3.5 rounded-full liquid-glass text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Workers</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteWorkerId(selectedWorker.id)}
              aria-label={`Delete ${selectedWorker.name}`}
              className="min-w-[44px] min-h-[44px] rounded-full bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--credit-red)] flex items-center justify-center active:scale-95 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {selectedSummary && (
            <div className="rounded-[26px] ios27-ceramic-tile p-5 space-y-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
                  {selectedWorker.name}
                </h1>
                <p className="text-xs text-[var(--ink-muted)] font-tabular mt-0.5">
                  Daily Rate: {masked(selectedWorker.dailyRate)}/day
                  {selectedWorker.phone ? ` · +91 ${selectedWorker.phone}` : ''}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-[var(--glass-border)] font-tabular">
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Total Earned ({selectedSummary.totalDaysWorked}d)
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[var(--ink)] mt-0.5 truncate">
                    {masked(selectedSummary.totalWorkEarned)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Total Settled
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[var(--debit-green)] mt-0.5 truncate">
                    {masked(selectedSummary.totalPaidOut)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Active Advance
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[var(--alert-amber)] mt-0.5 truncate">
                    {masked(selectedSummary.activeAdvance)}
                  </p>
                </div>
              </div>

              {selectedSummary.unpaidWages > 0 && (
                <div className="flex items-center justify-between text-xs font-bold pt-2 border-t border-[var(--glass-border)] font-tabular">
                  <span className="text-[var(--ink-muted)]">Unpaid Wages Due</span>
                  <span className="text-[var(--credit-red)]">
                    {masked(selectedSummary.unpaidWages)}
                  </span>
                </div>
              )}

              {/* EXPLICIT ADVANCE NOTE BANNER (ZERO AUTO-DEDUCTION) */}
              {selectedSummary.activeAdvance > 0 && (
                <div className="rounded-2xl bg-[var(--alert-tint)] border border-[var(--alert-amber)]/35 p-3.5 flex items-start gap-2.5 text-xs text-[var(--alert-amber)]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-extrabold font-tabular">
                      Advance / Credit Taken: {masked(selectedSummary.activeAdvance)}
                    </p>
                    <p className="text-[11px] font-semibold opacity-95">
                      {selectedSummary.latestAdvanceNote
                        ? `Recorded on ${formatAgriShortDate(selectedSummary.latestAdvanceNote.date)} (${selectedSummary.latestAdvanceNote.note || 'Cash advance'}). `
                        : ''}
                      Shown separately — never auto-deducted from earned wages.
                    </p>
                  </div>
                </div>
              )}

              {/* CROP-WISE WORK SUMMARY STRIP */}
              {selectedSummary.cropBreakdown.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    Crop-Wise Work Summary
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-tabular text-[var(--ink)]">
                    {selectedSummary.cropBreakdown.map((item) => (
                      <span key={item.cropName} className="font-semibold">
                        {item.cropName}: {item.days} {item.days === 1 ? 'Day' : 'Days'} ·{' '}
                        {masked(item.amount)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* ACTION BUTTONS */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={openAdvanceModal}
                  className="min-h-[44px] px-3 rounded-2xl bg-[var(--alert-tint)] text-[var(--alert-amber)] font-bold text-xs inline-flex items-center justify-center gap-1 active:scale-95 transition whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Record Advance</span>
                </button>
                <button
                  type="button"
                  onClick={() => openSettleModal()}
                  className="min-h-[44px] px-3 rounded-2xl bg-[var(--debit-green)] text-white font-bold text-xs inline-flex items-center justify-center gap-1 active:scale-95 transition whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Settle / Mark Paid</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={openWorkModal}
                  className="min-h-[44px] px-3 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink)] font-bold text-xs inline-flex items-center justify-center gap-1 active:scale-95 transition whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Log Work Day</span>
                </button>
                <a
                  href={buildWhatsAppUrl(
                    selectedWorker.phone || '',
                    buildWorkerWhatsAppSlip(
                      selectedWorker,
                      selectedSummary,
                      workerEntries,
                      farmName
                    )
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3 rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-xs inline-flex items-center justify-center gap-1.5 active:scale-95 transition whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>WhatsApp Slip</span>
                </a>
              </div>
            </div>
          )}

          {/* CHRONOLOGICAL TIMELINE */}
          <div className="space-y-2">
            <h2 className="text-xs font-semibold text-[var(--ink-muted)] px-1">
              Work &amp; Payment History ({selectedTimeline.length})
            </h2>
            {selectedTimeline.length === 0 ? (
              <div className="rounded-[20px] ios27-ceramic-tile p-6 text-center text-xs text-[var(--ink-muted)]">
                No work days or advances recorded for {selectedWorker.name} yet.
              </div>
            ) : (
              selectedTimeline.map((entry) => {
                const isWork = entry.type === 'work';
                const isAdv = entry.type === 'advance';
                return (
                  <div
                    key={entry.id}
                    className="rounded-[20px] ios27-ceramic-tile px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-[var(--ink)] truncate">
                        {isWork
                          ? `${entry.cropName || 'Farm Work'} · ${entry.daysWorked || 1} ${
                              (entry.daysWorked || 1) === 1 ? 'Day' : 'Days'
                            }`
                          : isAdv
                            ? 'Advance / Credit Taken'
                            : entry.settleTarget === 'advance'
                              ? 'Advance Settled'
                              : 'Wages Paid'}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] truncate">
                        {formatAgriShortDate(entry.date)}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-extrabold font-tabular ${
                          isWork
                            ? 'text-[var(--ink)]'
                            : isAdv
                              ? 'text-[var(--alert-amber)]'
                              : 'text-[var(--debit-green)]'
                        }`}
                      >
                        {masked(entry.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          deleteWorkerEntry(entry.id);
                          haptics.tap();
                          showToast('Entry removed');
                        }}
                        aria-label="Delete worker entry"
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

      {/* + ADD WORKER MODAL */}
      <DetentSheetOverlay
        open={showAddWorker}
        onClose={() => setShowAddWorker(false)}
        title="Add Worker"
        subtitle="Track daily rate, crop-wise work & advances"
        initialDetent="peek"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              Worker Name
            </label>
            <input
              type="text"
              value={workerNameInput}
              onChange={(e) => setWorkerNameInput(e.target.value)}
              placeholder="e.g. Ramesh"
              className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Daily Wage Rate (₹)
              </label>
              <input
                type="number"
                min="1"
                value={workerRateInput}
                onChange={(e) => setWorkerRateInput(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Phone (Optional)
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

          <button
            type="button"
            onClick={handleSaveWorker}
            className="w-full min-h-[48px] rounded-full bg-[var(--brand)] text-[var(--brand-fg)] font-bold text-sm tactile-key-primary active:scale-95 transition"
          >
            Save Worker
          </button>
        </div>
      </DetentSheetOverlay>

      {/* LOG WORK MODAL */}
      <DetentSheetOverlay
        open={showWorkModal}
        onClose={() => setShowWorkModal(false)}
        title="Log Work Day"
        subtitle={selectedWorker ? `${selectedWorker.name} · ${formatINR(selectedWorker.dailyRate)}/day` : ''}
        initialDetent="peek"
      >
        <div className="space-y-4">
          {crops.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Link to Crop (Syncs to Crop Expense)
              </label>
              <select
                value={workCropId}
                onChange={(e) => setWorkCropId(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
              >
                <option value="">General Farm Work (Unlinked)</option>
                {crops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.area} {c.areaUnit}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">Days</label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={workDays}
                onChange={(e) => {
                  const val = e.target.value;
                  setWorkDays(val);
                  if (selectedWorker && selectedWorker.dailyRate > 0) {
                    const num = parseFloat(val) || 0;
                    setWorkAmount(String(Math.round(selectedWorker.dailyRate * num)));
                  }
                }}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Wage (₹)
              </label>
              <input
                type="number"
                min="1"
                value={workAmount}
                onChange={(e) => setWorkAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-bold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">Date</label>
              <input
                type="date"
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Note (Optional)
              </label>
              <input
                type="text"
                value={workNote}
                onChange={(e) => setWorkNote(e.target.value)}
                placeholder="Spraying / Harvest"
                className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold text-[var(--ink)] outline-none"
              />
            </div>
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

      {/* RECORD ADVANCE / CREDIT MODAL */}
      <DetentSheetOverlay
        open={showAdvanceModal}
        onClose={() => setShowAdvanceModal(false)}
        title="Record Advance / Credit"
        subtitle={
          selectedWorker
            ? `${selectedWorker.name} · Shown as separate note (never auto-deducted)`
            : ''
        }
        initialDetent="peek"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Advance Amount (₹)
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
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">Date</label>
              <input
                type="date"
                value={advDate}
                onChange={(e) => setAdvDate(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              Reason / Note (Optional)
            </label>
            <input
              type="text"
              value={advNote}
              onChange={(e) => setAdvNote(e.target.value)}
              placeholder="e.g. Cash advance for home expenses"
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
            />
          </div>

          {advError && <p className="text-xs font-bold text-[var(--credit-red)]">{advError}</p>}

          <button
            type="button"
            onClick={handleSaveAdvance}
            className="w-full min-h-[48px] rounded-full bg-[var(--alert-amber)] text-black font-bold text-sm active:scale-95 transition"
          >
            Save Advance Note
          </button>
        </div>
      </DetentSheetOverlay>

      {/* MANUAL SETTLE / MARK PAID MODAL */}
      <DetentSheetOverlay
        open={showSettleModal}
        onClose={() => setShowSettleModal(false)}
        title="Settle / Mark Paid"
        subtitle="Choose manually whether paying unpaid wages or settling advance"
        initialDetent="peek"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSettleTarget('wages');
                if (selectedSummary && selectedSummary.unpaidWages > 0) {
                  setSettleAmount(String(selectedSummary.unpaidWages));
                }
              }}
              className={`min-h-[46px] px-3 rounded-2xl text-xs font-bold transition ${
                settleTarget === 'wages'
                  ? 'bg-[var(--debit-green)] text-white'
                  : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
              }`}
            >
              Settle Wages ({formatINR(selectedSummary?.unpaidWages || 0)})
            </button>
            <button
              type="button"
              onClick={() => {
                setSettleTarget('advance');
                if (selectedSummary && selectedSummary.activeAdvance > 0) {
                  setSettleAmount(String(selectedSummary.activeAdvance));
                }
              }}
              className={`min-h-[46px] px-3 rounded-2xl text-xs font-bold transition ${
                settleTarget === 'advance'
                  ? 'bg-[var(--alert-amber)] text-black'
                  : 'bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-[var(--ink-muted)]'
              }`}
            >
              Settle Advance ({formatINR(selectedSummary?.activeAdvance || 0)})
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
                Amount (₹)
              </label>
              <input
                type="number"
                min="1"
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-base font-extrabold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">Date</label>
              <input
                type="date"
                value={settleDate}
                onChange={(e) => setSettleDate(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3 text-xs font-semibold font-tabular text-[var(--ink)] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--ink-muted)] mb-1.5">
              Note (Optional)
            </label>
            <input
              type="text"
              value={settleNote}
              onChange={(e) => setSettleNote(e.target.value)}
              placeholder={
                settleTarget === 'advance' ? 'Returned in cash' : 'Paid weekly wages'
              }
              className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none"
            />
          </div>

          {settleError && <p className="text-xs font-bold text-[var(--credit-red)]">{settleError}</p>}

          <button
            type="button"
            onClick={handleSaveSettlement}
            className="w-full min-h-[48px] rounded-full bg-[var(--debit-green)] text-white font-bold text-sm active:scale-95 transition"
          >
            Confirm Settlement
          </button>
        </div>
      </DetentSheetOverlay>

      {/* DELETE WORKER CONFIRM */}
      <DetentSheetOverlay
        open={Boolean(confirmDeleteWorkerId)}
        onClose={() => setConfirmDeleteWorkerId(null)}
        title="Remove Worker"
        initialDetent="peek"
        allowDetentToggle={false}
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            Remove this worker and their work and advance history from Labour?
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
                  showToast('Worker removed');
                }
              }}
              className="min-h-[44px] rounded-full bg-[var(--credit-red)] text-white text-xs font-bold"
            >
              Yes, Remove
            </button>
          </div>
        </div>
      </DetentSheetOverlay>
    </div>
  );
};
