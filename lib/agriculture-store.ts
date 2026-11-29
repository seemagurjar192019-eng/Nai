export type AgriAreaUnit = 'Bigha' | 'Acre';

export type AgriExpenseCategory =
  | 'fertilizer'
  | 'pesticide'
  | 'seeds'
  | 'tractor'
  | 'labour';

export type AgriExpensePaymentMode = 'cash' | 'dealer_credit';

export type AgriSaleUnit = 'Quintal' | 'Bags';

export type AgriSalePaymentMode = 'cash' | 'vyapari_credit';

export interface AgriPartnerSplit {
  enabled: boolean;
  partnerName?: string;
  ownerPct: number; // e.g. 50
  partnerPct: number; // e.g. 50
}

export interface AgriCrop {
  id: string;
  businessId: string;
  name: string;
  area: number;
  areaUnit: AgriAreaUnit;
  partnerSplit?: AgriPartnerSplit;
  createdAt: string;
  updatedAt: string;
}

export interface AgriExpense {
  id: string;
  businessId: string;
  cropId: string;
  category: AgriExpenseCategory;
  amount: number;
  date: string; // 'YYYY-MM-DD'
  quantityNote?: string;
  note?: string;
  photoDataUrl?: string;
  paymentMode: AgriExpensePaymentMode;
  dealerName?: string;
  sprayReminderDays?: number;
  nextSprayDate?: string; // 'YYYY-MM-DD'
  workerId?: string;
  workerName?: string;
  daysWorked?: number;
  createdAt: string;
}

export interface AgriSale {
  id: string;
  businessId: string;
  cropId: string;
  qty: number;
  unit: AgriSaleUnit;
  ratePerUnit: number;
  grossAmount: number;
  deductionAmount: number;
  netAmount: number;
  paymentMode: AgriSalePaymentMode;
  buyerName?: string;
  date: string; // 'YYYY-MM-DD'
  note?: string;
  createdAt: string;
}

export interface AgriWorker {
  id: string;
  businessId: string;
  name: string;
  dailyRate: number;
  phone?: string;
  createdAt: string;
  updatedAt: string;
}

export type AgriWorkerEntryType = 'work' | 'advance' | 'settlement';
export type AgriSettleTarget = 'wages' | 'advance';

export interface AgriWorkerEntry {
  id: string;
  businessId: string;
  workerId: string;
  type: AgriWorkerEntryType;
  cropId?: string;
  cropName?: string;
  daysWorked?: number;
  amount: number;
  date: string; // 'YYYY-MM-DD'
  note?: string;
  linkedExpenseId?: string;
  settleTarget?: AgriSettleTarget;
  createdAt: string;
}

export interface AgriStoreState {
  version: 1;
  crops: AgriCrop[];
  expenses: AgriExpense[];
  sales: AgriSale[];
  workers: AgriWorker[];
  workerEntries: AgriWorkerEntry[];
}

export const RECOMMENDED_CROPS: string[] = [
  'Wheat',
  'Soybean',
  'Chickpea',
  'Mustard',
  'Maize',
  'Rice',
  'Cotton',
  'Garlic',
  'Onion',
  'Sugarcane',
];

export const AGRI_CATEGORY_META: Record<
  AgriExpenseCategory,
  { label: string; shortLabel: string }
> = {
  fertilizer: { label: 'Fertilizer / Urea', shortLabel: 'Fertilizer' },
  pesticide: { label: 'Pesticide', shortLabel: 'Pesticide' },
  seeds: { label: 'Seeds', shortLabel: 'Seeds' },
  tractor: { label: 'Tractor / Diesel', shortLabel: 'Tractor' },
  labour: { label: 'Labour', shortLabel: 'Labour' },
};

export const AGRI_STORAGE_KEY = 'ucred_agri_state_v1';
export const AGRI_CHANGED_EVENT = 'ucred:agri_changed';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function roundMoney(value: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function clampStr(val: string | undefined | null, maxLen: number): string {
  return String(val || '').trim().slice(0, maxLen);
}

export function getAgriTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const clean = String(isoDate || '').trim().slice(0, 10);
  const match = /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : getAgriTodayIso();
  const [y, m, d] = match.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatAgriShortDate(isoDate: string): string {
  const clean = String(isoDate || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean || 'Today';
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function createEmptyState(): AgriStoreState {
  return {
    version: 1,
    crops: [],
    expenses: [],
    sales: [],
    workers: [],
    workerEntries: [],
  };
}

let memoryAgriState: AgriStoreState = createEmptyState();

export function loadAgriState(): AgriStoreState {
  if (typeof window === 'undefined') {
    return memoryAgriState;
  }
  try {
    const raw = window.localStorage.getItem(AGRI_STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<AgriStoreState>;
    const normalized: AgriStoreState = {
      version: 1,
      crops: Array.isArray(parsed.crops) ? parsed.crops : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      workers: Array.isArray(parsed.workers) ? parsed.workers : [],
      workerEntries: Array.isArray(parsed.workerEntries) ? parsed.workerEntries : [],
    };
    memoryAgriState = normalized;
    return normalized;
  } catch {
    return createEmptyState();
  }
}

export function saveAgriState(state: AgriStoreState): AgriStoreState {
  memoryAgriState = state;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AGRI_STORAGE_KEY, JSON.stringify(state));
      window.dispatchEvent(new CustomEvent(AGRI_CHANGED_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  }
  return state;
}

export function clearMemoryAgriStateForTests(): void {
  memoryAgriState = createEmptyState();
}

export interface CropSummary {
  totalSpent: number;
  totalSold: number;
  netProfit: number;
  profitPerUnit: number;
  categoryTotals: Record<AgriExpenseCategory, number>;
  expenseCount: number;
  saleCount: number;
  nextSprayReminder: {
    expenseId: string;
    nextSprayDate: string;
    isDue: boolean;
    note?: string;
  } | null;
  ownerProfitShare: number | null;
  partnerProfitShare: number | null;
}

export function computeCropSummary(
  crop: AgriCrop,
  expenses: AgriExpense[],
  sales: AgriSale[],
  todayIso: string = getAgriTodayIso()
): CropSummary {
  const cropExpenses = expenses.filter((e) => e.cropId === crop.id);
  const cropSales = sales.filter((s) => s.cropId === crop.id);

  const categoryTotals: Record<AgriExpenseCategory, number> = {
    fertilizer: 0,
    pesticide: 0,
    seeds: 0,
    tractor: 0,
    labour: 0,
  };

  let totalSpent = 0;
  for (const exp of cropExpenses) {
    const amt = Math.max(0, roundMoney(exp.amount));
    totalSpent = roundMoney(totalSpent + amt);
    if (categoryTotals[exp.category] !== undefined) {
      categoryTotals[exp.category] = roundMoney(categoryTotals[exp.category] + amt);
    }
  }

  let totalSold = 0;
  for (const sale of cropSales) {
    totalSold = roundMoney(totalSold + Math.max(0, roundMoney(sale.netAmount)));
  }

  const netProfit = roundMoney(totalSold - totalSpent);
  const area = Math.max(0, Number(crop.area) || 0);
  const profitPerUnit = area > 0 ? roundMoney(netProfit / area) : 0;

  const sprayEntries = cropExpenses
    .filter((e) => e.category === 'pesticide' && e.nextSprayDate)
    .sort((a, b) => (a.nextSprayDate || '').localeCompare(b.nextSprayDate || ''));
  const latestSpray = sprayEntries[sprayEntries.length - 1];

  const nextSprayReminder = latestSpray?.nextSprayDate
    ? {
        expenseId: latestSpray.id,
        nextSprayDate: latestSpray.nextSprayDate,
        isDue: latestSpray.nextSprayDate <= todayIso,
        note: latestSpray.quantityNote || latestSpray.note,
      }
    : null;

  let ownerProfitShare: number | null = null;
  let partnerProfitShare: number | null = null;
  if (crop.partnerSplit?.enabled) {
    const ownerPct = Math.min(100, Math.max(0, Number(crop.partnerSplit.ownerPct) || 50));
    const partnerPct = roundMoney(100 - ownerPct);
    ownerProfitShare = roundMoney((netProfit * ownerPct) / 100);
    partnerProfitShare = roundMoney((netProfit * partnerPct) / 100);
  }

  return {
    totalSpent,
    totalSold,
    netProfit,
    profitPerUnit,
    categoryTotals,
    expenseCount: cropExpenses.length,
    saleCount: cropSales.length,
    nextSprayReminder,
    ownerProfitShare,
    partnerProfitShare,
  };
}

export interface FarmSummary {
  totalSpent: number;
  totalSold: number;
  netProfit: number;
  activeCropCount: number;
  dueSprayCount: number;
}

export function computeFarmSummary(
  crops: AgriCrop[],
  expenses: AgriExpense[],
  sales: AgriSale[],
  todayIso: string = getAgriTodayIso()
): FarmSummary {
  let totalSpent = 0;
  let totalSold = 0;
  let dueSprayCount = 0;

  const cropIds = new Set(crops.map((c) => c.id));
  for (const exp of expenses) {
    if (cropIds.has(exp.cropId)) {
      totalSpent = roundMoney(totalSpent + Math.max(0, roundMoney(exp.amount)));
    }
  }
  for (const sale of sales) {
    if (cropIds.has(sale.cropId)) {
      totalSold = roundMoney(totalSold + Math.max(0, roundMoney(sale.netAmount)));
    }
  }

  for (const crop of crops) {
    const sum = computeCropSummary(crop, expenses, sales, todayIso);
    if (sum.nextSprayReminder?.isDue) {
      dueSprayCount += 1;
    }
  }

  return {
    totalSpent,
    totalSold,
    netProfit: roundMoney(totalSold - totalSpent),
    activeCropCount: crops.length,
    dueSprayCount,
  };
}

export interface WorkerCropBreakdown {
  cropName: string;
  days: number;
  amount: number;
}

export interface WorkerSummary {
  totalDaysWorked: number;
  totalWorkEarned: number;
  totalWagesSettled: number;
  unpaidWages: number;
  totalAdvanceTaken: number;
  totalAdvanceSettled: number;
  activeAdvance: number;
  totalPaidOut: number;
  cropBreakdown: WorkerCropBreakdown[];
  latestAdvanceNote: AgriWorkerEntry | null;
}

/**
 * Pure worker balance computation.
 * CRITICAL RULE: Never auto-deducts active advances from unpaid wages.
 * Advances and earned wages remain strictly separate unless manually settled by the farmer.
 */
export function computeWorkerSummary(
  workerId: string,
  entries: AgriWorkerEntry[]
): WorkerSummary {
  const mine = entries.filter((e) => e.workerId === workerId);
  let totalDaysWorked = 0;
  let totalWorkEarned = 0;
  let totalWagesSettled = 0;
  let totalAdvanceTaken = 0;
  let totalAdvanceSettled = 0;

  const cropMap = new Map<string, { days: number; amount: number }>();
  const advanceEntries: AgriWorkerEntry[] = [];

  for (const entry of mine) {
    const amt = Math.max(0, roundMoney(entry.amount));
    if (entry.type === 'work') {
      const days = Math.max(0, Number(entry.daysWorked) || 0);
      totalDaysWorked = roundMoney(totalDaysWorked + days);
      totalWorkEarned = roundMoney(totalWorkEarned + amt);
      const cropLabel = clampStr(entry.cropName, 80) || 'General Farm Work';
      const prev = cropMap.get(cropLabel) || { days: 0, amount: 0 };
      cropMap.set(cropLabel, {
        days: roundMoney(prev.days + days),
        amount: roundMoney(prev.amount + amt),
      });
    } else if (entry.type === 'advance') {
      totalAdvanceTaken = roundMoney(totalAdvanceTaken + amt);
      advanceEntries.push(entry);
    } else if (entry.type === 'settlement') {
      if (entry.settleTarget === 'advance') {
        totalAdvanceSettled = roundMoney(totalAdvanceSettled + amt);
      } else {
        totalWagesSettled = roundMoney(totalWagesSettled + amt);
      }
    }
  }

  const activeAdvance = Math.max(0, roundMoney(totalAdvanceTaken - totalAdvanceSettled));
  const unpaidWages = Math.max(0, roundMoney(totalWorkEarned - totalWagesSettled));
  const totalPaidOut = roundMoney(totalWagesSettled + totalAdvanceSettled);

  const cropBreakdown: WorkerCropBreakdown[] = Array.from(cropMap.entries())
    .map(([cropName, stats]) => ({
      cropName,
      days: stats.days,
      amount: stats.amount,
    }))
    .sort((a, b) => b.amount - a.amount);

  advanceEntries.sort((a, b) => {
    const dc = b.date.localeCompare(a.date);
    return dc !== 0 ? dc : b.createdAt.localeCompare(a.createdAt);
  });

  return {
    totalDaysWorked,
    totalWorkEarned,
    totalWagesSettled,
    unpaidWages,
    totalAdvanceTaken,
    totalAdvanceSettled,
    activeAdvance,
    totalPaidOut,
    cropBreakdown,
    latestAdvanceNote: activeAdvance > 0 ? advanceEntries[0] || null : null,
  };
}

export function createAgriCrop(params: {
  businessId: string;
  name: string;
  area: number;
  areaUnit: AgriAreaUnit;
  partnerSplit?: AgriPartnerSplit;
}): AgriCrop {
  const cleanName = clampStr(params.name, 80);
  if (!cleanName) throw new Error('Crop name is required.');
  const cleanArea = Math.max(0, roundMoney(params.area));
  const now = new Date().toISOString();
  const state = loadAgriState();

  const crop: AgriCrop = {
    id: makeId('crop'),
    businessId: params.businessId,
    name: cleanName,
    area: cleanArea,
    areaUnit: params.areaUnit === 'Acre' ? 'Acre' : 'Bigha',
    ...(params.partnerSplit?.enabled
      ? {
          partnerSplit: {
            enabled: true,
            partnerName: clampStr(params.partnerSplit.partnerName, 80) || 'Partner',
            ownerPct: Math.min(100, Math.max(0, Number(params.partnerSplit.ownerPct) || 50)),
            partnerPct: Math.min(
              100,
              Math.max(
                0,
                roundMoney(100 - (Math.min(100, Math.max(0, Number(params.partnerSplit.ownerPct) || 50))))
              )
            ),
          },
        }
      : {}),
    createdAt: now,
    updatedAt: now,
  };

  saveAgriState({
    ...state,
    crops: [crop, ...state.crops],
  });
  return crop;
}

export function deleteAgriCrop(cropId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    crops: state.crops.filter((c) => c.id !== cropId),
    expenses: state.expenses.filter((e) => e.cropId !== cropId),
    sales: state.sales.filter((s) => s.cropId !== cropId),
    workerEntries: state.workerEntries.filter((we) => we.cropId !== cropId),
  });
}

export function upsertAgriWorker(params: {
  businessId: string;
  name: string;
  dailyRate: number;
  phone?: string;
}): { worker: AgriWorker; created: boolean } {
  const cleanName = clampStr(params.name, 80);
  if (!cleanName) throw new Error('Worker name is required.');
  const rate = Math.max(0, roundMoney(params.dailyRate));
  const phone = clampStr(params.phone, 20);
  const now = new Date().toISOString();
  const state = loadAgriState();

  const existing = state.workers.find(
    (w) => w.businessId === params.businessId && w.name.trim().toLowerCase() === cleanName.toLowerCase()
  );

  if (existing) {
    const updated: AgriWorker = {
      ...existing,
      dailyRate: rate > 0 ? rate : existing.dailyRate,
      phone: phone || existing.phone,
      updatedAt: now,
    };
    saveAgriState({
      ...state,
      workers: state.workers.map((w) => (w.id === existing.id ? updated : w)),
    });
    return { worker: updated, created: false };
  }

  const worker: AgriWorker = {
    id: makeId('wrk'),
    businessId: params.businessId,
    name: cleanName,
    dailyRate: rate,
    ...(phone ? { phone } : {}),
    createdAt: now,
    updatedAt: now,
  };
  saveAgriState({
    ...state,
    workers: [worker, ...state.workers],
  });
  return { worker, created: true };
}

export function updateAgriWorker(
  workerId: string,
  patch: Partial<Pick<AgriWorker, 'name' | 'dailyRate' | 'phone'>>
): void {
  const state = loadAgriState();
  const now = new Date().toISOString();
  saveAgriState({
    ...state,
    workers: state.workers.map((w) =>
      w.id === workerId
        ? {
            ...w,
            ...(patch.name !== undefined ? { name: clampStr(patch.name, 80) || w.name } : {}),
            ...(patch.dailyRate !== undefined
              ? { dailyRate: Math.max(0, roundMoney(patch.dailyRate)) }
              : {}),
            ...(patch.phone !== undefined ? { phone: clampStr(patch.phone, 20) } : {}),
            updatedAt: now,
          }
        : w
    ),
  });
}

export function deleteAgriWorker(workerId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    workers: state.workers.filter((w) => w.id !== workerId),
    workerEntries: state.workerEntries.filter((we) => we.workerId !== workerId),
  });
}

export function addCropExpenseWithWorkerSync(params: {
  businessId: string;
  cropId: string;
  category: AgriExpenseCategory;
  amount: number;
  date?: string;
  quantityNote?: string;
  note?: string;
  photoDataUrl?: string;
  paymentMode: AgriExpensePaymentMode;
  dealerName?: string;
  sprayReminder15Days?: boolean;
  workerName?: string;
  daysWorked?: number;
}): {
  expense: AgriExpense;
  worker?: AgriWorker;
  workerCreated?: boolean;
  workerEntry?: AgriWorkerEntry;
} {
  const amount = roundMoney(params.amount);
  if (amount <= 0) throw new Error('Expense amount must be greater than zero.');

  const date = clampStr(params.date, 10) || getAgriTodayIso();
  const now = new Date().toISOString();
  let state = loadAgriState();

  const crop = state.crops.find((c) => c.id === params.cropId);
  if (!crop) throw new Error('Crop not found.');

  let worker: AgriWorker | undefined;
  let workerCreated = false;
  let workerEntry: AgriWorkerEntry | undefined;

  if (params.category === 'labour') {
    const cleanWorkerName = clampStr(params.workerName, 80);
    if (!cleanWorkerName) throw new Error('Worker name is required for labour expense.');
    const days = Math.max(0, roundMoney(params.daysWorked ?? 1));
    const inferredDailyRate = days > 0 ? roundMoney(amount / days) : amount;

    const existingWorker = state.workers.find(
      (w) =>
        w.businessId === params.businessId &&
        w.name.trim().toLowerCase() === cleanWorkerName.toLowerCase()
    );

    if (existingWorker) {
      worker = existingWorker;
    } else {
      workerCreated = true;
      worker = {
        id: makeId('wrk'),
        businessId: params.businessId,
        name: cleanWorkerName,
        dailyRate: inferredDailyRate,
        createdAt: now,
        updatedAt: now,
      };
      state = {
        ...state,
        workers: [worker, ...state.workers],
      };
    }
  }

  const nextSprayDate =
    params.category === 'pesticide' && params.sprayReminder15Days
      ? addDaysIso(date, 15)
      : undefined;

  const expense: AgriExpense = {
    id: makeId('aexp'),
    businessId: params.businessId,
    cropId: crop.id,
    category: params.category,
    amount,
    date,
    ...(params.quantityNote ? { quantityNote: clampStr(params.quantityNote, 120) } : {}),
    ...(params.note ? { note: clampStr(params.note, 200) } : {}),
    ...(params.photoDataUrl ? { photoDataUrl: clampStr(params.photoDataUrl, 160000) } : {}),
    paymentMode: params.category === 'labour' ? 'cash' : params.paymentMode,
    ...(params.category !== 'labour' && params.paymentMode === 'dealer_credit' && params.dealerName
      ? { dealerName: clampStr(params.dealerName, 100) }
      : {}),
    ...(nextSprayDate ? { sprayReminderDays: 15, nextSprayDate } : {}),
    ...(worker
      ? {
          workerId: worker.id,
          workerName: worker.name,
          daysWorked: Math.max(0, roundMoney(params.daysWorked ?? 1)),
        }
      : {}),
    createdAt: now,
  };

  let nextWorkerEntries = state.workerEntries;
  if (worker) {
    workerEntry = {
      id: makeId('went'),
      businessId: params.businessId,
      workerId: worker.id,
      type: 'work',
      cropId: crop.id,
      cropName: crop.name,
      daysWorked: Math.max(0, roundMoney(params.daysWorked ?? 1)),
      amount,
      date,
      note: clampStr(params.note, 160) || `${crop.name} farm work`,
      linkedExpenseId: expense.id,
      createdAt: now,
    };
    nextWorkerEntries = [workerEntry, ...state.workerEntries];
  }

  saveAgriState({
    ...state,
    crops: state.crops.map((c) => (c.id === crop.id ? { ...c, updatedAt: now } : c)),
    expenses: [expense, ...state.expenses],
    workerEntries: nextWorkerEntries,
  });

  return { expense, worker, workerCreated, workerEntry };
}

export function deleteCropExpenseWithSync(expenseId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    expenses: state.expenses.filter((e) => e.id !== expenseId),
    workerEntries: state.workerEntries.filter((we) => we.linkedExpenseId !== expenseId),
  });
}

export function addCropSale(params: {
  businessId: string;
  cropId: string;
  qty: number;
  unit: AgriSaleUnit;
  ratePerUnit: number;
  deductionAmount?: number;
  paymentMode: AgriSalePaymentMode;
  buyerName?: string;
  date?: string;
  note?: string;
}): AgriSale {
  const qty = Math.max(0, roundMoney(params.qty));
  const rate = Math.max(0, roundMoney(params.ratePerUnit));
  const grossAmount = roundMoney(qty * rate);
  const deductionAmount = Math.max(0, roundMoney(params.deductionAmount || 0));
  const netAmount = Math.max(0, roundMoney(grossAmount - deductionAmount));
  if (netAmount <= 0) throw new Error('Net sale amount must be greater than zero.');

  const state = loadAgriState();
  const crop = state.crops.find((c) => c.id === params.cropId);
  if (!crop) throw new Error('Crop not found.');

  const now = new Date().toISOString();
  const sale: AgriSale = {
    id: makeId('asale'),
    businessId: params.businessId,
    cropId: crop.id,
    qty,
    unit: params.unit === 'Bags' ? 'Bags' : 'Quintal',
    ratePerUnit: rate,
    grossAmount,
    deductionAmount,
    netAmount,
    paymentMode: params.paymentMode,
    ...(params.paymentMode === 'vyapari_credit' && params.buyerName
      ? { buyerName: clampStr(params.buyerName, 100) }
      : {}),
    date: clampStr(params.date, 10) || getAgriTodayIso(),
    ...(params.note ? { note: clampStr(params.note, 200) } : {}),
    createdAt: now,
  };

  saveAgriState({
    ...state,
    crops: state.crops.map((c) => (c.id === crop.id ? { ...c, updatedAt: now } : c)),
    sales: [sale, ...state.sales],
  });
  return sale;
}

export function deleteCropSale(saleId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    sales: state.sales.filter((s) => s.id !== saleId),
  });
}

export function recordWorkerWorkDirect(params: {
  businessId: string;
  workerId: string;
  cropId?: string;
  cropName?: string;
  daysWorked: number;
  amount: number;
  date?: string;
  note?: string;
}): { entry: AgriWorkerEntry; expense?: AgriExpense } {
  const amount = roundMoney(params.amount);
  if (amount <= 0) throw new Error('Wage amount must be greater than zero.');
  const date = clampStr(params.date, 10) || getAgriTodayIso();
  const now = new Date().toISOString();
  const state = loadAgriState();
  const worker = state.workers.find((w) => w.id === params.workerId);
  if (!worker) throw new Error('Worker not found.');

  const crop = params.cropId ? state.crops.find((c) => c.id === params.cropId) : undefined;
  let createdExpense: AgriExpense | undefined;
  let nextExpenses = state.expenses;

  if (crop) {
    createdExpense = {
      id: makeId('aexp'),
      businessId: params.businessId,
      cropId: crop.id,
      category: 'labour',
      amount,
      date,
      note: clampStr(params.note, 160) || `${worker.name} (${params.daysWorked} day)`,
      paymentMode: 'cash',
      workerId: worker.id,
      workerName: worker.name,
      daysWorked: Math.max(0, roundMoney(params.daysWorked)),
      createdAt: now,
    };
    nextExpenses = [createdExpense, ...state.expenses];
  }

  const entry: AgriWorkerEntry = {
    id: makeId('went'),
    businessId: params.businessId,
    workerId: worker.id,
    type: 'work',
    ...(crop ? { cropId: crop.id, cropName: crop.name } : params.cropName ? { cropName: clampStr(params.cropName, 80) } : {}),
    daysWorked: Math.max(0, roundMoney(params.daysWorked)),
    amount,
    date,
    note: clampStr(params.note, 160) || (crop ? `${crop.name} work` : 'Farm work'),
    ...(createdExpense ? { linkedExpenseId: createdExpense.id } : {}),
    createdAt: now,
  };

  saveAgriState({
    ...state,
    expenses: nextExpenses,
    workerEntries: [entry, ...state.workerEntries],
  });

  return { entry, expense: createdExpense };
}

export function recordWorkerAdvance(params: {
  businessId: string;
  workerName: string;
  amount: number;
  date?: string;
  note?: string;
  dailyRateIfNew?: number;
}): { worker: AgriWorker; entry: AgriWorkerEntry; workerCreated: boolean } {
  const amount = roundMoney(params.amount);
  if (amount <= 0) throw new Error('Advance amount must be greater than zero.');
  const cleanName = clampStr(params.workerName, 80);
  if (!cleanName) throw new Error('Worker name is required.');
  const date = clampStr(params.date, 10) || getAgriTodayIso();
  const now = new Date().toISOString();

  let state = loadAgriState();
  let worker = state.workers.find(
    (w) =>
      w.businessId === params.businessId &&
      w.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  let workerCreated = false;

  if (!worker) {
    workerCreated = true;
    worker = {
      id: makeId('wrk'),
      businessId: params.businessId,
      name: cleanName,
      dailyRate: Math.max(0, roundMoney(params.dailyRateIfNew || 400)),
      createdAt: now,
      updatedAt: now,
    };
    state = {
      ...state,
      workers: [worker, ...state.workers],
    };
  }

  const entry: AgriWorkerEntry = {
    id: makeId('went'),
    businessId: params.businessId,
    workerId: worker.id,
    type: 'advance',
    amount,
    date,
    note: clampStr(params.note, 160) || 'Cash advance',
    createdAt: now,
  };

  saveAgriState({
    ...state,
    workerEntries: [entry, ...state.workerEntries],
  });

  return { worker, entry, workerCreated };
}

export function settleWorkerAmount(params: {
  businessId: string;
  workerId: string;
  amount: number;
  settleTarget: AgriSettleTarget;
  date?: string;
  note?: string;
}): AgriWorkerEntry {
  const amount = roundMoney(params.amount);
  if (amount <= 0) throw new Error('Settlement amount must be greater than zero.');
  const date = clampStr(params.date, 10) || getAgriTodayIso();
  const now = new Date().toISOString();
  const state = loadAgriState();
  const worker = state.workers.find((w) => w.id === params.workerId);
  if (!worker) throw new Error('Worker not found.');

  const entry: AgriWorkerEntry = {
    id: makeId('went'),
    businessId: params.businessId,
    workerId: worker.id,
    type: 'settlement',
    settleTarget: params.settleTarget,
    amount,
    date,
    note:
      clampStr(params.note, 160) ||
      (params.settleTarget === 'advance' ? 'Advance settled' : 'Wages paid'),
    createdAt: now,
  };

  saveAgriState({
    ...state,
    workerEntries: [entry, ...state.workerEntries],
  });
  return entry;
}

export function deleteWorkerEntry(entryId: string): void {
  const state = loadAgriState();
  const target = state.workerEntries.find((e) => e.id === entryId);
  saveAgriState({
    ...state,
    workerEntries: state.workerEntries.filter((e) => e.id !== entryId),
    ...(target?.linkedExpenseId
      ? { expenses: state.expenses.filter((ex) => ex.id !== target.linkedExpenseId) }
      : {}),
  });
}

export function findOrCreateAgriCropByName(businessId: string, cropName: string): AgriCrop {
  const cleanName = clampStr(cropName, 80);
  if (!cleanName) throw new Error('Crop name is required.');
  const state = loadAgriState();
  const existing = state.crops.find(
    (c) => c.businessId === businessId && c.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) return existing;
  return createAgriCrop({
    businessId,
    name: cleanName,
    area: 1,
    areaUnit: 'Bigha',
  });
}

export function buildWorkerWhatsAppSlip(
  worker: AgriWorker,
  summary: WorkerSummary,
  entries: AgriWorkerEntry[],
  farmName = 'Farm Work Summary'
): string {
  const lines: string[] = [
    `*${farmName} — Worker Work Slip*`,
    `Worker: *${worker.name}*`,
    `Daily Rate: ₹${worker.dailyRate.toLocaleString('en-IN')}/day`,
    '',
    `Total Work Earned (${summary.totalDaysWorked} Days): ₹${summary.totalWorkEarned.toLocaleString('en-IN')}`,
    `Wages Paid / Settled: ₹${summary.totalWagesSettled.toLocaleString('en-IN')}`,
    `Unpaid Wages Due: ₹${summary.unpaidWages.toLocaleString('en-IN')}`,
  ];

  if (summary.activeAdvance > 0) {
    lines.push(
      `Active Advance / Credit (Separate Note): ₹${summary.activeAdvance.toLocaleString('en-IN')}`
    );
  }

  if (summary.cropBreakdown.length > 0) {
    lines.push('');
    lines.push('*Crop-Wise Summary:*');
    for (const c of summary.cropBreakdown) {
      lines.push(`• ${c.cropName}: ${c.days} Days · ₹${c.amount.toLocaleString('en-IN')}`);
    }
  }

  const recent = [...entries]
    .filter((e) => e.workerId === worker.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  if (recent.length > 0) {
    lines.push('');
    lines.push('*Recent Entries:*');
    for (const e of recent) {
      const label =
        e.type === 'work'
          ? `${e.cropName || 'Work'} (${e.daysWorked || 1}d)`
          : e.type === 'advance'
            ? `Advance (${e.note || 'Cash'})`
            : `Settled (${e.settleTarget === 'advance' ? 'Advance' : 'Wages'})`;
      lines.push(`• ${formatAgriShortDate(e.date)} — ${label}: ₹${e.amount.toLocaleString('en-IN')}`);
    }
  }

  return lines.join('\n');
}
