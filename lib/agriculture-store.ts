import { formatExactINR } from './i18n';

export type AgriAreaUnit = 'Bigha' | 'Acre' | 'Hectare';

export type AgriCropStage =
  | 'sowing'
  | 'growing'
  | 'flowering'
  | 'harvesting'
  | 'sold';

export type AgriCropStatus = 'active' | 'archived';

export type AgriBataidariModel = 'full_share' | 'harvest_only';

export type AgriExpenseCategory =
  | 'fertilizer'
  | 'pesticide'
  | 'seeds'
  | 'tractor'
  | 'labour'
  | 'other';

export type AgriExpensePaymentMode = 'cash' | 'upi_bank' | 'dealer_credit';

export type AgriReminderType = 'spray' | 'irrigation' | 'fertilizer';

export type AgriSaleUnit = 'Quintal' | 'Kg' | 'Bags';

export type AgriSaleType = 'market' | 'self_retention';

export type AgriSalePaymentMode = 'cash' | 'upi_bank' | 'vyapari_credit';

export type AgriWageMode = 'daily' | 'theka_area' | 'theka_flat' | 'piece_rate';

export type AgriLabourPaymentStatus = 'paid' | 'unpaid';

export interface AgriPartnerSplit {
  enabled: boolean;
  model?: AgriBataidariModel;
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
  seasonTag?: string;
  status?: AgriCropStatus;
  stage?: AgriCropStage;
  targetPricePerUnit?: number;
  isSystemGeneral?: boolean;
  archivedAt?: string;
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
  linkedDealerTxId?: string;
  linkedAccountId?: string;
  sprayReminderDays?: number;
  nextSprayDate?: string; // 'YYYY-MM-DD'
  reminderType?: AgriReminderType;
  reminderDays?: number;
  nextReminderDate?: string; // 'YYYY-MM-DD'
  reminderDone?: boolean;
  reminderSnoozedUntil?: string; // 'YYYY-MM-DD'
  workerId?: string;
  workerName?: string;
  daysWorked?: number;
  wageMode?: AgriWageMode;
  paymentStatus?: AgriLabourPaymentStatus;
  createdAt: string;
}

export interface AgriSale {
  id: string;
  businessId: string;
  cropId: string;
  saleType?: AgriSaleType;
  qty: number;
  unit: AgriSaleUnit;
  ratePerUnit: number;
  grossAmount: number;
  deductionAmount: number;
  netAmount: number;
  // Mandi Kanta calculator metadata
  grossWeight?: number;
  bagCount?: number;
  bardanaPerBag?: number;
  moistureKatoti?: number;
  netPayableWeight?: number;
  palledariAmount?: number;
  dalaliAmount?: number;
  mandiCessAmount?: number;
  tulaiAmount?: number;
  syncedToStockId?: string;
  // Home / Seed retention metadata (contributes ₹0 to cash sales)
  estimatedRetainedValue?: number;
  paymentMode: AgriSalePaymentMode;
  buyerName?: string;
  linkedDealerTxId?: string;
  linkedAccountId?: string;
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
export type AgriSettleTarget = 'wages' | 'advance' | 'combined';

export interface AgriWorkerEntry {
  id: string;
  businessId: string;
  workerId?: string; // undefined => Daily Cash / Misc Labour
  workerName?: string;
  workerCount?: number;
  type: AgriWorkerEntryType;
  cropId?: string;
  cropName?: string;
  wageMode?: AgriWageMode;
  daysWorked?: number;
  overtimeHours?: number;
  overtimeAmount?: number;
  pieceCount?: number;
  pieceUnit?: string;
  contractArea?: number;
  wageRate?: number;
  paymentStatus?: AgriLabourPaymentStatus;
  paymentMode?: 'cash' | 'upi_bank';
  amount: number;
  date: string; // 'YYYY-MM-DD'
  note?: string;
  linkedExpenseId?: string;
  settleTarget?: AgriSettleTarget;
  wagePortionCleared?: number;
  advanceDeducted?: number;
  netCashPayout?: number;
  createdAt: string;
}

export interface MandiRateEntry {
  id: string;
  businessId: string;
  cropName: string;
  mandiName: string;
  ratePerUnit: number;
  unit: AgriSaleUnit;
  updatedAt: string;
  note?: string;
}

export interface AgriMachineLog {
  id: string;
  businessId: string;
  machineName: string;
  cropId?: string;
  cropName?: string;
  date: string;
  hoursUsed: number;
  dieselLitres: number;
  dieselCost: number;
  serviceNote?: string;
  createdAt: string;
}

export interface AgriDocRecord {
  id: string;
  businessId: string;
  docType: 'khasra' | 'khatauni' | 'fasal_bima' | 'soil_card' | 'other';
  title: string;
  referenceNo?: string;
  surveyPlotNo?: string;
  expiryDate?: string;
  photoRef?: string;
  note?: string;
  createdAt: string;
}

export interface AgriInputBatch {
  id: string;
  businessId: string;
  itemName: string;
  category: 'fertilizer' | 'pesticide' | 'seeds';
  batchNo?: string;
  quantityText: string;
  expiryDate?: string;
  dealerName?: string;
  createdAt: string;
}

export interface AgriStoreState {
  version: 2;
  crops: AgriCrop[];
  expenses: AgriExpense[];
  sales: AgriSale[];
  workers: AgriWorker[];
  workerEntries: AgriWorkerEntry[];
  mandiRates?: MandiRateEntry[];
  machineLogs?: AgriMachineLog[];
  docRecords?: AgriDocRecord[];
  inputBatches?: AgriInputBatch[];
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

export const AGRI_SEASON_TAGS: string[] = [
  'Rabi 2026-27',
  'Kharif 2026',
  'Zaid 2026',
  'Annual',
];

export const AGRI_CROP_STAGES: Array<{ id: AgriCropStage; label: string }> = [
  { id: 'sowing', label: 'Sowing' },
  { id: 'growing', label: 'Growing' },
  { id: 'flowering', label: 'Flowering' },
  { id: 'harvesting', label: 'Harvesting' },
  { id: 'sold', label: 'Sold' },
];

export const AGRI_CATEGORY_META: Record<
  AgriExpenseCategory,
  { label: string; shortLabel: string }
> = {
  fertilizer: { label: 'Fertilizer / Urea', shortLabel: 'Fertilizer' },
  pesticide: { label: 'Pesticide / Spray', shortLabel: 'Pesticide' },
  seeds: { label: 'Seeds', shortLabel: 'Seeds' },
  tractor: { label: 'Tractor / Diesel', shortLabel: 'Tractor' },
  labour: { label: 'Labour', shortLabel: 'Labour' },
  other: { label: 'Tools & Repairs', shortLabel: 'Other' },
};

export const AGRI_REMINDER_META: Record<
  AgriReminderType,
  { label: string; defaultDays: number }
> = {
  spray: { label: 'Next Spray', defaultDays: 15 },
  irrigation: { label: 'Next Irrigation', defaultDays: 12 },
  fertilizer: { label: 'Next Fertilizer', defaultDays: 20 },
};

const HI_CROP_NAMES: Record<string, string> = {
  wheat: 'गेहूं',
  soybean: 'सोयाबीन',
  cotton: 'कपास',
  gram: 'चना',
  chana: 'चना',
  maize: 'मक्का',
  mustard: 'सरसों',
  onion: 'प्याज',
  sugarcane: 'गन्ना',
  rice: 'धान',
  paddy: 'धान',
  potato: 'आलू',
  garlic: 'लहसुन',
  groundnut: 'मूंगफली',
  'general farm & maintenance': 'सामान्य खेती व रखरखाव',
};

export function getLocalizedCropName(name: string, hi: boolean): string {
  if (!hi) return name;
  const trimmed = String(name || '').trim();
  const mapped = HI_CROP_NAMES[trimmed.toLowerCase()];
  return mapped || trimmed;
}

export function getLocalizedSeasonTag(tag: string | undefined, hi: boolean): string {
  const clean = String(tag || '').trim();
  if (!hi || !clean) return clean;
  return clean
    .replace(/^Rabi/i, 'रबी')
    .replace(/^Kharif/i, 'खरीफ')
    .replace(/^Zaid/i, 'जायद')
    .replace(/^Annual$/i, 'वार्षिक');
}

export function getLocalizedAreaUnit(unit: AgriAreaUnit, hi: boolean): string {
  if (!hi) return unit;
  if (unit === 'Bigha') return 'बीघा';
  if (unit === 'Acre') return 'एकड़';
  return 'हेक्टेयर';
}

export function getLocalizedSaleUnit(unit: AgriSaleUnit, hi: boolean): string {
  if (!hi) return unit;
  if (unit === 'Quintal') return 'क्विंटल';
  if (unit === 'Kg') return 'किलो';
  return 'बोरा';
}

export function getLocalizedCropStages(hi: boolean): Array<{ id: AgriCropStage; label: string }> {
  if (!hi) return AGRI_CROP_STAGES;
  return [
    { id: 'sowing', label: 'बुवाई' },
    { id: 'growing', label: 'बढ़वार' },
    { id: 'flowering', label: 'फूल अवस्था' },
    { id: 'harvesting', label: 'कटाई' },
    { id: 'sold', label: 'बिक्री पूर्ण' },
  ];
}

export function getLocalizedCategoryMeta(
  hi: boolean
): Record<AgriExpenseCategory, { label: string; shortLabel: string }> {
  if (!hi) return AGRI_CATEGORY_META;
  return {
    fertilizer: { label: 'खाद / यूरिया', shortLabel: 'खाद' },
    pesticide: { label: 'दवाई / छिड़काव', shortLabel: 'दवाई' },
    seeds: { label: 'बीज', shortLabel: 'बीज' },
    tractor: { label: 'ट्रैक्टर / डीजल', shortLabel: 'ट्रैक्टर' },
    labour: { label: 'मजदूरी', shortLabel: 'मजदूरी' },
    other: { label: 'औजार व मरम्मत', shortLabel: 'अन्य' },
  };
}

export function getLocalizedReminderMeta(
  hi: boolean
): Record<AgriReminderType, { label: string; defaultDays: number }> {
  if (!hi) return AGRI_REMINDER_META;
  return {
    spray: { label: 'अगला छिड़काव', defaultDays: 15 },
    irrigation: { label: 'अगली सिंचाई', defaultDays: 12 },
    fertilizer: { label: 'अगली खाद', defaultDays: 20 },
  };
}

export const AGRI_STORAGE_KEY_V1 = 'ucred_agri_state_v1';
export const AGRI_STORAGE_KEY = 'ucred_agri_state_v2';
export const AGRI_CHANGED_EVENT = 'ucred:agri_changed';
export const AGRI_SUNLIGHT_STORAGE_KEY = 'ucred_agri_sunlight_v1';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function roundMoney(value: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  if (Math.abs(n) >= 1e13) return Math.round(n);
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

export function formatAgriShortDate(isoDate: string, hi = false): string {
  const clean = String(isoDate || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean || (hi ? 'आज' : 'Today');
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const locale = hi ? 'hi-IN' : 'en-IN';
  return dt.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function getGeneralFarmCropId(businessId: string): string {
  return `gen_farm_${businessId}`;
}

function createEmptyState(): AgriStoreState {
  return {
    version: 2,
    crops: [],
    expenses: [],
    sales: [],
    workers: [],
    workerEntries: [],
    mandiRates: [],
    machineLogs: [],
    docRecords: [],
    inputBatches: [],
  };
}

function migrateV1ToV2(rawParsed: Record<string, unknown>): AgriStoreState {
  const cropsRaw = Array.isArray(rawParsed.crops) ? (rawParsed.crops as AgriCrop[]) : [];
  const expensesRaw = Array.isArray(rawParsed.expenses) ? (rawParsed.expenses as AgriExpense[]) : [];
  const salesRaw = Array.isArray(rawParsed.sales) ? (rawParsed.sales as AgriSale[]) : [];
  const workersRaw = Array.isArray(rawParsed.workers) ? (rawParsed.workers as AgriWorker[]) : [];
  const entriesRaw = Array.isArray(rawParsed.workerEntries)
    ? (rawParsed.workerEntries as AgriWorkerEntry[])
    : [];

  const crops: AgriCrop[] = cropsRaw.map((c) => ({
    ...c,
    seasonTag: c.seasonTag || (c.isSystemGeneral ? 'Annual' : 'Rabi 2026-27'),
    status: c.status || 'active',
    stage: c.stage || 'growing',
    ...(c.partnerSplit
      ? {
          partnerSplit: {
            ...c.partnerSplit,
            model: c.partnerSplit.model || 'full_share',
          },
        }
      : {}),
  }));

  const cropNameById = new Map<string, string>();
  for (const c of crops) {
    cropNameById.set(c.id, c.name);
  }

  // Ensure Single Source of Truth for labour: move any v1 labour expenses without a workerEntry
  // into workerEntries, and strip category==='labour' from expenses to prevent double-counting.
  const linkedExpenseIdsInEntries = new Set<string>(
    entriesRaw.map((e) => e.linkedExpenseId).filter((id): id is string => Boolean(id))
  );

  const workerEntries: AgriWorkerEntry[] = entriesRaw.map((we) => ({
    ...we,
    wageMode: we.wageMode || 'daily',
    paymentStatus: we.paymentStatus || (we.type === 'work' ? 'unpaid' : 'paid'),
  }));

  const expenses: AgriExpense[] = [];
  for (const exp of expensesRaw) {
    if (exp.category === 'labour') {
      if (!linkedExpenseIdsInEntries.has(exp.id)) {
        workerEntries.push({
          id: exp.id,
          businessId: exp.businessId,
          workerId: exp.workerId,
          workerName: exp.workerName,
          type: 'work',
          cropId: exp.cropId,
          cropName: cropNameById.get(exp.cropId) || 'Farm Work',
          wageMode: exp.wageMode || 'daily',
          daysWorked: exp.daysWorked ?? 1,
          paymentStatus: exp.paymentStatus || 'paid',
          paymentMode: 'cash',
          amount: exp.amount,
          date: exp.date,
          note: exp.note || 'Farm labour',
          createdAt: exp.createdAt,
        });
      }
      continue;
    }

    const reminderDate = exp.nextReminderDate || exp.nextSprayDate;
    expenses.push({
      ...exp,
      ...(reminderDate
        ? {
            nextReminderDate: reminderDate,
            nextSprayDate: exp.nextSprayDate || reminderDate,
            reminderType: exp.reminderType || 'spray',
            reminderDays: exp.reminderDays || exp.sprayReminderDays || 15,
          }
        : {}),
    });
  }

  const sales: AgriSale[] = salesRaw.map((s) => ({
    ...s,
    saleType: s.saleType || 'market',
  }));

  return {
    version: 2,
    crops,
    expenses,
    sales,
    workers: workersRaw,
    workerEntries,
  };
}

let memoryAgriState: AgriStoreState = createEmptyState();

export function loadAgriState(): AgriStoreState {
  if (typeof window === 'undefined') {
    return memoryAgriState;
  }
  try {
    const rawV2 = window.localStorage.getItem(AGRI_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<AgriStoreState>;
      const normalized: AgriStoreState =
        parsed.version === 2
          ? {
              version: 2 as const,
              crops: Array.isArray(parsed.crops) ? parsed.crops : [],
              expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
              sales: Array.isArray(parsed.sales) ? parsed.sales : [],
              workers: Array.isArray(parsed.workers) ? parsed.workers : [],
              workerEntries: Array.isArray(parsed.workerEntries) ? parsed.workerEntries : [],
              mandiRates: Array.isArray(parsed.mandiRates) ? parsed.mandiRates : [],
              machineLogs: Array.isArray(parsed.machineLogs) ? parsed.machineLogs : [],
              docRecords: Array.isArray(parsed.docRecords) ? parsed.docRecords : [],
              inputBatches: Array.isArray(parsed.inputBatches) ? parsed.inputBatches : [],
            }
          : migrateV1ToV2(parsed as Record<string, unknown>);
      memoryAgriState = normalized;
      return normalized;
    }
    const rawV1 = window.localStorage.getItem(AGRI_STORAGE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as Record<string, unknown>;
      const migrated = migrateV1ToV2(parsedV1);
      memoryAgriState = migrated;
      window.localStorage.setItem(AGRI_STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return createEmptyState();
  } catch {
    return createEmptyState();
  }
}

export function saveAgriState(state: AgriStoreState): AgriStoreState {
  const normalized: AgriStoreState = { ...state, version: 2 };
  memoryAgriState = normalized;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AGRI_STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent(AGRI_CHANGED_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  }
  return normalized;
}

export function clearMemoryAgriStateForTests(): void {
  memoryAgriState = createEmptyState();
}

export function ensureGeneralFarmCrop(businessId: string): AgriCrop {
  const state = loadAgriState();
  const genId = getGeneralFarmCropId(businessId);
  const existing = state.crops.find(
    (c) => c.id === genId || (c.businessId === businessId && c.isSystemGeneral)
  );
  if (existing) return existing;

  const now = new Date().toISOString();
  const generalCrop: AgriCrop = {
    id: genId,
    businessId,
    name: 'General Farm & Maintenance',
    area: 0,
    areaUnit: 'Bigha',
    seasonTag: 'Annual',
    status: 'active',
    stage: 'growing',
    isSystemGeneral: true,
    createdAt: now,
    updatedAt: now,
  };
  saveAgriState({
    ...state,
    crops: [...state.crops, generalCrop],
  });
  return generalCrop;
}

export interface AgriReminderItem {
  expenseId: string;
  cropId: string;
  cropName: string;
  reminderType: AgriReminderType;
  label: string;
  dueDate: string;
  isDue: boolean;
  note?: string;
}

export interface CropSummary {
  totalSpent: number;
  totalSold: number;
  netProfit: number;
  profitPerUnit: number;
  categoryTotals: Record<AgriExpenseCategory, number>;
  expenseCount: number;
  saleCount: number;
  totalSoldQty: number;
  soldUnitLabel: string;
  retainedQty: number;
  retainedUnitLabel: string;
  retainedEstimatedValue: number;
  costPerUnitSold: number;
  breakEvenQty: number | null;
  projectedRevenueAtTarget: number | null;
  nextSprayReminder: {
    expenseId: string;
    nextSprayDate: string;
    isDue: boolean;
    note?: string;
  } | null;
  dueReminders: AgriReminderItem[];
  ownerSpentShare: number;
  ownerSoldShare: number;
  ownerProfitShare: number | null;
  partnerProfitShare: number | null;
  partnerSettlementDue: number | null;
}

/** Convert an AgriWorkerEntry linked to a crop into an AgriExpense timeline row shape for seamless UI display. */
export function workerEntryToExpenseShape(entry: AgriWorkerEntry): AgriExpense {
  return {
    id: entry.id,
    businessId: entry.businessId,
    cropId: entry.cropId || '',
    category: 'labour',
    amount: entry.amount,
    date: entry.date,
    note: entry.note,
    quantityNote:
      entry.wageMode === 'piece_rate' && entry.pieceCount
        ? `${entry.pieceCount} ${entry.pieceUnit || 'Bori'}`
        : entry.wageMode === 'theka_area' && entry.contractArea
          ? `Theka (${entry.contractArea} area)`
          : entry.wageMode === 'theka_flat'
            ? 'Theka Contract'
            : entry.workerCount && entry.workerCount > 1
              ? `${entry.workerCount} Workers · ${entry.daysWorked || 1}d`
              : `${entry.daysWorked || 1} Day${(entry.daysWorked || 1) === 1 ? '' : 's'}${entry.overtimeHours ? ` + ${entry.overtimeHours}h OT` : ''}`,
    paymentMode: entry.paymentMode === 'upi_bank' ? 'upi_bank' : 'cash',
    workerId: entry.workerId,
    workerName: entry.workerName || 'Daily Cash / Misc Labour',
    daysWorked: entry.daysWorked,
    wageMode: entry.wageMode,
    paymentStatus: entry.paymentStatus,
    createdAt: entry.createdAt,
  };
}

export function getEffectiveCropExpenses(
  cropId: string,
  expenses: AgriExpense[],
  workerEntries: AgriWorkerEntry[]
): AgriExpense[] {
  const nonLabour = expenses.filter(
    (e) => e.cropId === cropId && e.category !== 'labour'
  );
  const labourFromEntries = workerEntries
    .filter((we) => we.type === 'work' && we.cropId === cropId)
    .map(workerEntryToExpenseShape);
  return [...nonLabour, ...labourFromEntries];
}

export function computeCropSummary(
  crop: AgriCrop,
  expenses: AgriExpense[],
  sales: AgriSale[],
  todayIso: string = getAgriTodayIso(),
  workerEntries?: AgriWorkerEntry[]
): CropSummary {
  const resolvedWorkerEntries =
    workerEntries !== undefined ? workerEntries : loadAgriState().workerEntries;

  const cropNonLabourExpenses = expenses.filter(
    (e) => e.cropId === crop.id && e.category !== 'labour'
  );
  const cropLabourEntries = resolvedWorkerEntries.filter(
    (we) => we.type === 'work' && we.cropId === crop.id
  );
  const cropSales = sales.filter((s) => s.cropId === crop.id);

  const categoryTotals: Record<AgriExpenseCategory, number> = {
    fertilizer: 0,
    pesticide: 0,
    seeds: 0,
    tractor: 0,
    labour: 0,
    other: 0,
  };

  let totalSpent = 0;
  for (const exp of cropNonLabourExpenses) {
    const amt = Math.max(0, roundMoney(exp.amount));
    totalSpent = roundMoney(totalSpent + amt);
    if (categoryTotals[exp.category] !== undefined) {
      categoryTotals[exp.category] = roundMoney(categoryTotals[exp.category] + amt);
    } else {
      categoryTotals.other = roundMoney(categoryTotals.other + amt);
    }
  }

  for (const we of cropLabourEntries) {
    const amt = Math.max(0, roundMoney(we.amount));
    totalSpent = roundMoney(totalSpent + amt);
    categoryTotals.labour = roundMoney(categoryTotals.labour + amt);
  }

  let totalSold = 0;
  let totalSoldQty = 0;
  let retainedQty = 0;
  let retainedEstimatedValue = 0;

  const marketSales = cropSales.filter((s) => s.saleType !== 'self_retention');
  const retentionSales = cropSales.filter((s) => s.saleType === 'self_retention');

  const marketUnits = new Set(marketSales.map((s) => s.unit));
  let soldUnitLabel = 'Qtl';
  if (marketUnits.size === 1) {
    const onlyUnit = Array.from(marketUnits)[0];
    soldUnitLabel = onlyUnit === 'Quintal' ? 'Qtl' : onlyUnit;
  }

  for (const sale of marketSales) {
    totalSold = roundMoney(totalSold + Math.max(0, roundMoney(sale.netAmount)));
    const rawQty = Math.max(0, Number(sale.qty) || 0);
    if (marketUnits.size <= 1) {
      totalSoldQty = roundMoney(totalSoldQty + rawQty);
    } else {
      // Mixed units: normalize cleanly to Quintals (Kg / 100, Bags * 0.5)
      const qtlQty =
        sale.unit === 'Kg' ? rawQty / 100 : sale.unit === 'Bags' ? rawQty * 0.5 : rawQty;
      totalSoldQty = roundMoney(totalSoldQty + qtlQty);
    }
  }

  const retainedUnits = new Set(retentionSales.map((s) => s.unit));
  const retainedUnitLabel =
    retainedUnits.size === 1
      ? Array.from(retainedUnits)[0] === 'Quintal'
        ? 'Qtl'
        : Array.from(retainedUnits)[0]
      : 'Qtl';

  for (const sale of retentionSales) {
    const rawQty = Math.max(0, Number(sale.qty) || 0);
    if (retainedUnits.size <= 1) {
      retainedQty = roundMoney(retainedQty + rawQty);
    } else {
      const qtlQty =
        sale.unit === 'Kg' ? rawQty / 100 : sale.unit === 'Bags' ? rawQty * 0.5 : rawQty;
      retainedQty = roundMoney(retainedQty + qtlQty);
    }
    retainedEstimatedValue = roundMoney(
      retainedEstimatedValue + Math.max(0, roundMoney(sale.estimatedRetainedValue || 0))
    );
  }

  const netProfit = roundMoney(totalSold - totalSpent);
  const area = Math.max(0, Number(crop.area) || 0);
  const profitPerUnit = area > 0 ? roundMoney(netProfit / area) : 0;
  const costPerUnitSold = totalSoldQty > 0 ? roundMoney(totalSpent / totalSoldQty) : 0;

  const avgMarketRate =
    totalSoldQty > 0 ? roundMoney(totalSold / totalSoldQty) : Number(crop.targetPricePerUnit || 0);
  const breakEvenQty =
    avgMarketRate > 0 && totalSpent > 0 ? roundMoney(totalSpent / avgMarketRate) : null;
  const projectedRevenueAtTarget =
    crop.targetPricePerUnit && crop.targetPricePerUnit > 0 && totalSoldQty > 0
      ? roundMoney(totalSoldQty * crop.targetPricePerUnit)
      : null;

  // Reminders (Spray, Sinchai, Fertilizer)
  const dueReminders: AgriReminderItem[] = [];
  for (const exp of cropNonLabourExpenses) {
    if (exp.reminderDone) continue;
    const due = exp.nextReminderDate || exp.nextSprayDate;
    if (!due) continue;
    if (exp.reminderSnoozedUntil && exp.reminderSnoozedUntil > todayIso) continue;
    const rType: AgriReminderType =
      exp.reminderType || (exp.category === 'pesticide' ? 'spray' : 'fertilizer');
    dueReminders.push({
      expenseId: exp.id,
      cropId: crop.id,
      cropName: crop.name,
      reminderType: rType,
      label: AGRI_REMINDER_META[rType].label,
      dueDate: due,
      isDue: due <= todayIso,
      note: exp.quantityNote || exp.note,
    });
  }
  dueReminders.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const sprayEntries = cropNonLabourExpenses
    .filter((e) => !e.reminderDone && e.category === 'pesticide' && (e.nextSprayDate || e.nextReminderDate))
    .sort((a, b) =>
      (a.nextSprayDate || a.nextReminderDate || '').localeCompare(
        b.nextSprayDate || b.nextReminderDate || ''
      )
    );
  const latestSpray = sprayEntries[sprayEntries.length - 1];
  const latestSprayDate = latestSpray?.nextSprayDate || latestSpray?.nextReminderDate;

  const nextSprayReminder =
    latestSpray && latestSprayDate && !(latestSpray.reminderSnoozedUntil && latestSpray.reminderSnoozedUntil > todayIso)
      ? {
          expenseId: latestSpray.id,
          nextSprayDate: latestSprayDate,
          isDue: latestSprayDate <= todayIso,
          note: latestSpray.quantityNote || latestSpray.note,
        }
      : null;

  // Bataidari / Split Farming Math
  let ownerSpentShare = totalSpent;
  let ownerSoldShare = totalSold;
  let ownerProfitShare: number | null = null;
  let partnerProfitShare: number | null = null;
  let partnerSettlementDue: number | null = null;

  if (crop.partnerSplit?.enabled) {
    const ownerPct = Math.min(100, Math.max(0, Number(crop.partnerSplit.ownerPct) || 50));
    const partnerPct = roundMoney(100 - ownerPct);
    const model: AgriBataidariModel = crop.partnerSplit.model || 'full_share';

    if (model === 'harvest_only') {
      // Model B: Owner bears 100% of expenses, Harvest revenue splits by ownerPct/partnerPct
      ownerSpentShare = totalSpent;
      ownerSoldShare = roundMoney((totalSold * ownerPct) / 100);
      ownerProfitShare = roundMoney(ownerSoldShare - totalSpent);
      partnerProfitShare = roundMoney((totalSold * partnerPct) / 100);
      partnerSettlementDue = partnerProfitShare;
    } else {
      // Model A: Full Share (Aadhi-Aadhi) — Both expenses and harvest split by percentage
      ownerSpentShare = roundMoney((totalSpent * ownerPct) / 100);
      ownerSoldShare = roundMoney((totalSold * ownerPct) / 100);
      ownerProfitShare = roundMoney((netProfit * ownerPct) / 100);
      partnerProfitShare = roundMoney((netProfit * partnerPct) / 100);
      partnerSettlementDue = partnerProfitShare;
    }
  }

  return {
    totalSpent,
    totalSold,
    netProfit,
    profitPerUnit,
    categoryTotals,
    expenseCount: cropNonLabourExpenses.length + cropLabourEntries.length,
    saleCount: cropSales.length,
    totalSoldQty,
    soldUnitLabel,
    retainedQty,
    retainedUnitLabel,
    retainedEstimatedValue,
    costPerUnitSold,
    breakEvenQty,
    projectedRevenueAtTarget,
    nextSprayReminder,
    dueReminders,
    ownerSpentShare,
    ownerSoldShare,
    ownerProfitShare,
    partnerProfitShare,
    partnerSettlementDue,
  };
}

export interface FarmSummary {
  totalSpent: number;
  totalSold: number;
  netProfit: number;
  ownerNetProfit: number;
  generalFarmSpent: number;
  totalRetainedQty: number;
  totalRetainedValue: number;
  activeCropCount: number;
  archivedCropCount: number;
  dueSprayCount: number;
  dueReminderCount: number;
  totalAreaBighaEquiv: number;
  dueReminders: AgriReminderItem[];
}

export function computeFarmSummary(
  crops: AgriCrop[],
  expenses: AgriExpense[],
  sales: AgriSale[],
  todayIso: string = getAgriTodayIso(),
  workerEntries?: AgriWorkerEntry[],
  scope: 'active' | 'archived' | 'all' = 'active'
): FarmSummary {
  const resolvedWorkerEntries =
    workerEntries !== undefined ? workerEntries : loadAgriState().workerEntries;

  let totalSpent = 0;
  let totalSold = 0;
  let ownerSpentTotal = 0;
  let ownerSoldTotal = 0;
  let generalFarmSpent = 0;
  let totalRetainedQty = 0;
  let totalRetainedValue = 0;
  let dueSprayCount = 0;
  let activeCropCount = 0;
  let archivedCropCount = 0;
  let totalAreaBighaEquiv = 0;
  const dueReminders: AgriReminderItem[] = [];

  for (const c of crops) {
    if (c.isSystemGeneral) continue;
    if ((c.status || 'active') === 'archived') {
      archivedCropCount += 1;
    } else {
      activeCropCount += 1;
      totalAreaBighaEquiv = roundMoney(totalAreaBighaEquiv + Math.max(0, Number(c.area) || 0));
    }
  }

  const scopedCrops = crops.filter((c) => {
    if (c.isSystemGeneral) return scope !== 'archived';
    const status = c.status || 'active';
    if (scope === 'active') return status === 'active';
    if (scope === 'archived') return status === 'archived';
    return true;
  });

  for (const crop of scopedCrops) {
    const sum = computeCropSummary(crop, expenses, sales, todayIso, resolvedWorkerEntries);
    totalSpent = roundMoney(totalSpent + sum.totalSpent);
    totalSold = roundMoney(totalSold + sum.totalSold);
    ownerSpentTotal = roundMoney(ownerSpentTotal + sum.ownerSpentShare);
    ownerSoldTotal = roundMoney(ownerSoldTotal + sum.ownerSoldShare);
    totalRetainedQty = roundMoney(totalRetainedQty + sum.retainedQty);
    totalRetainedValue = roundMoney(totalRetainedValue + sum.retainedEstimatedValue);
    if (crop.isSystemGeneral) {
      generalFarmSpent = roundMoney(generalFarmSpent + sum.totalSpent);
    }
    if (sum.nextSprayReminder?.isDue) {
      dueSprayCount += 1;
    }
    for (const r of sum.dueReminders) {
      if (r.isDue) {
        dueReminders.push(r);
      }
    }
  }

  dueReminders.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return {
    totalSpent,
    totalSold,
    netProfit: roundMoney(totalSold - totalSpent),
    ownerNetProfit: roundMoney(ownerSoldTotal - ownerSpentTotal),
    generalFarmSpent,
    totalRetainedQty,
    totalRetainedValue,
    activeCropCount,
    archivedCropCount,
    dueSprayCount,
    dueReminderCount: dueReminders.length,
    totalAreaBighaEquiv,
    dueReminders,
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
  totalWagesPaidDirect: number;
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
 * Advances and earned wages remain strictly separate unless explicitly net-off settled by the farmer.
 */
export function computeWorkerSummary(
  workerId: string,
  entries: AgriWorkerEntry[]
): WorkerSummary {
  const mine = entries.filter((e) => e.workerId === workerId);
  let totalDaysWorked = 0;
  let totalWorkEarned = 0;
  let totalWagesPaidDirect = 0;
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
      if (entry.paymentStatus === 'paid') {
        totalWagesPaidDirect = roundMoney(totalWagesPaidDirect + amt);
      }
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
      if (entry.settleTarget === 'combined') {
        const wCleared = Math.max(0, roundMoney(entry.wagePortionCleared ?? amt));
        const aDeducted = Math.max(0, roundMoney(entry.advanceDeducted ?? 0));
        totalWagesSettled = roundMoney(totalWagesSettled + wCleared);
        totalAdvanceSettled = roundMoney(totalAdvanceSettled + aDeducted);
      } else if (entry.settleTarget === 'advance') {
        totalAdvanceSettled = roundMoney(totalAdvanceSettled + amt);
      } else {
        totalWagesSettled = roundMoney(totalWagesSettled + amt);
      }
    }
  }

  const totalWagesCovered = roundMoney(totalWagesPaidDirect + totalWagesSettled);
  const activeAdvance = Math.max(0, roundMoney(totalAdvanceTaken - totalAdvanceSettled));
  const unpaidWages = Math.max(0, roundMoney(totalWorkEarned - totalWagesCovered));
  const totalPaidOut = roundMoney(totalWagesCovered + totalAdvanceSettled);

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
    totalWagesPaidDirect,
    totalWagesSettled: totalWagesCovered,
    unpaidWages,
    totalAdvanceTaken,
    totalAdvanceSettled,
    activeAdvance,
    totalPaidOut,
    cropBreakdown,
    latestAdvanceNote: activeAdvance > 0 ? advanceEntries[0] || null : null,
  };
}

export interface MiscLabourSummary {
  entryCount: number;
  totalAmount: number;
  totalDays: number;
  entries: AgriWorkerEntry[];
}

export function computeMiscLabourSummary(
  businessId: string,
  entries: AgriWorkerEntry[]
): MiscLabourSummary {
  const misc = entries
    .filter((e) => e.businessId === businessId && e.type === 'work' && !e.workerId)
    .sort((a, b) => {
      const dc = b.date.localeCompare(a.date);
      return dc !== 0 ? dc : b.createdAt.localeCompare(a.createdAt);
    });
  let totalAmount = 0;
  let totalDays = 0;
  for (const e of misc) {
    totalAmount = roundMoney(totalAmount + Math.max(0, roundMoney(e.amount)));
    totalDays = roundMoney(totalDays + Math.max(0, Number(e.daysWorked) || 0));
  }
  return {
    entryCount: misc.length,
    totalAmount,
    totalDays,
    entries: misc,
  };
}

export function createAgriCrop(params: {
  businessId: string;
  name: string;
  area: number;
  areaUnit: AgriAreaUnit;
  seasonTag?: string;
  stage?: AgriCropStage;
  targetPricePerUnit?: number;
  partnerSplit?: AgriPartnerSplit;
}): AgriCrop {
  const cleanName = clampStr(params.name, 80);
  if (!cleanName) throw new Error('Crop name is required.');
  const cleanArea = Math.max(0, roundMoney(params.area));
  const now = new Date().toISOString();
  const state = loadAgriState();

  const areaUnit: AgriAreaUnit =
    params.areaUnit === 'Acre'
      ? 'Acre'
      : params.areaUnit === 'Hectare'
        ? 'Hectare'
        : 'Bigha';

  const ownerPct = params.partnerSplit?.enabled
    ? Math.min(100, Math.max(0, Number(params.partnerSplit.ownerPct) || 50))
    : 100;

  const crop: AgriCrop = {
    id: makeId('crop'),
    businessId: params.businessId,
    name: cleanName,
    area: cleanArea,
    areaUnit,
    seasonTag: clampStr(params.seasonTag, 40) || 'Rabi 2026-27',
    status: 'active',
    stage: params.stage || 'sowing',
    ...(params.targetPricePerUnit && params.targetPricePerUnit > 0
      ? { targetPricePerUnit: roundMoney(params.targetPricePerUnit) }
      : {}),
    ...(params.partnerSplit?.enabled
      ? {
          partnerSplit: {
            enabled: true,
            model: params.partnerSplit.model || 'full_share',
            partnerName: clampStr(params.partnerSplit.partnerName, 80) || 'Partner',
            ownerPct,
            partnerPct: roundMoney(100 - ownerPct),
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

export function updateAgriCrop(
  cropId: string,
  patch: Partial<{
    name: string;
    area: number;
    areaUnit: AgriAreaUnit;
    seasonTag: string;
    stage: AgriCropStage;
    status: AgriCropStatus;
    targetPricePerUnit: number;
    partnerSplit: AgriPartnerSplit;
  }>
): AgriCrop | null {
  const state = loadAgriState();
  const now = new Date().toISOString();
  let updatedCrop: AgriCrop | null = null;

  const nextCrops = state.crops.map((c) => {
    if (c.id !== cropId) return c;
    const ownerPct = patch.partnerSplit?.enabled
      ? Math.min(100, Math.max(0, Number(patch.partnerSplit.ownerPct) || 50))
      : c.partnerSplit?.ownerPct ?? 50;

    updatedCrop = {
      ...c,
      ...(patch.name !== undefined ? { name: clampStr(patch.name, 80) || c.name } : {}),
      ...(patch.area !== undefined ? { area: Math.max(0, roundMoney(patch.area)) } : {}),
      ...(patch.areaUnit !== undefined ? { areaUnit: patch.areaUnit } : {}),
      ...(patch.seasonTag !== undefined ? { seasonTag: clampStr(patch.seasonTag, 40) } : {}),
      ...(patch.stage !== undefined ? { stage: patch.stage } : {}),
      ...(patch.status !== undefined
        ? {
            status: patch.status,
            archivedAt: patch.status === 'archived' ? now : undefined,
          }
        : {}),
      ...(patch.targetPricePerUnit !== undefined
        ? {
            targetPricePerUnit:
              patch.targetPricePerUnit > 0 ? roundMoney(patch.targetPricePerUnit) : undefined,
          }
        : {}),
      ...(patch.partnerSplit !== undefined
        ? patch.partnerSplit.enabled
          ? {
              partnerSplit: {
                enabled: true,
                model: patch.partnerSplit.model || 'full_share',
                partnerName: clampStr(patch.partnerSplit.partnerName, 80) || 'Partner',
                ownerPct,
                partnerPct: roundMoney(100 - ownerPct),
              },
            }
          : { partnerSplit: undefined }
        : {}),
      updatedAt: now,
    };
    return updatedCrop;
  });

  if (!updatedCrop) return null;

  // Keep linked cropName updated inside workerEntries if renamed
  const nextEntries =
    patch.name && updatedCrop
      ? state.workerEntries.map((we) =>
          we.cropId === cropId ? { ...we, cropName: (updatedCrop as AgriCrop).name } : we
        )
      : state.workerEntries;

  saveAgriState({
    ...state,
    crops: nextCrops,
    workerEntries: nextEntries,
  });
  return updatedCrop;
}

export function archiveAgriCrop(cropId: string, seasonTag?: string): void {
  updateAgriCrop(cropId, {
    status: 'archived',
    stage: 'sold',
    ...(seasonTag ? { seasonTag } : {}),
  });
}

export function restoreAgriCrop(cropId: string): void {
  updateAgriCrop(cropId, { status: 'active' });
}

export function deleteAgriCrop(cropId: string): void {
  const state = loadAgriState();
  const target = state.crops.find((c) => c.id === cropId);
  if (target?.isSystemGeneral) return; // Protect system General Farm bucket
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
    (w) =>
      w.businessId === params.businessId &&
      w.name.trim().toLowerCase() === cleanName.toLowerCase()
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
  linkedDealerTxId?: string;
  linkedAccountId?: string;
  sprayReminder15Days?: boolean;
  reminderType?: AgriReminderType;
  reminderDays?: number;
  workerName?: string;
  workerId?: string;
  workerCount?: number;
  daysWorked?: number;
  wageMode?: AgriWageMode;
  contractArea?: number;
  wageRate?: number;
  paymentStatus?: AgriLabourPaymentStatus;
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

  // SINGLE SOURCE OF TRUTH FOR LABOUR:
  // Write exclusively to `workerEntries` (`labour_logs`) and return a compatible `expense` mirror.
  if (params.category === 'labour') {
    const cleanWorkerName = clampStr(params.workerName, 80);
    const days = Math.max(0, roundMoney(params.daysWorked ?? 1));
    const resolvedWageMode: AgriWageMode = params.wageMode || 'daily';
    const inferredDailyRate =
      resolvedWageMode === 'daily' && days > 0
        ? Math.max(100, roundMoney(amount / (days * Math.max(1, params.workerCount || 1))))
        : 400;
    let worker: AgriWorker | undefined;
    let workerCreated = false;

    if (params.workerId) {
      worker = state.workers.find((w) => w.id === params.workerId);
    }
    if (!worker && cleanWorkerName) {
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

    // If unnamed daily labour, force paymentStatus = 'paid' (cash crew) unless explicitly unpaid
    const paymentStatus: AgriLabourPaymentStatus = worker
      ? params.paymentStatus || 'paid'
      : 'paid';

    const entryId = makeId('went');
    const workerEntry: AgriWorkerEntry = {
      id: entryId,
      businessId: params.businessId,
      ...(worker ? { workerId: worker.id, workerName: worker.name } : { workerName: 'Daily Cash / Misc Labour' }),
      ...(params.workerCount && params.workerCount > 1 ? { workerCount: Math.round(params.workerCount) } : {}),
      type: 'work',
      cropId: crop.id,
      cropName: crop.name,
      wageMode: params.wageMode || 'daily',
      daysWorked: days,
      ...(params.contractArea ? { contractArea: roundMoney(params.contractArea) } : {}),
      ...(params.wageRate ? { wageRate: roundMoney(params.wageRate) } : {}),
      paymentStatus,
      paymentMode: params.paymentMode === 'upi_bank' ? 'upi_bank' : 'cash',
      amount,
      date,
      note: clampStr(params.note, 160) || `${crop.name} farm labour`,
      createdAt: now,
    };

    saveAgriState({
      ...state,
      crops: state.crops.map((c) => (c.id === crop.id ? { ...c, updatedAt: now } : c)),
      workerEntries: [workerEntry, ...state.workerEntries],
    });

    return {
      expense: workerEntryToExpenseShape(workerEntry),
      worker,
      workerCreated,
      workerEntry,
    };
  }

  // Non-labour expense -> stored in `expenses`
  const resolvedReminderDays =
    params.reminderDays && params.reminderDays > 0
      ? Math.round(params.reminderDays)
      : params.category === 'pesticide' && params.sprayReminder15Days
        ? 15
        : undefined;

  const resolvedReminderType: AgriReminderType | undefined = resolvedReminderDays
    ? params.reminderType || (params.category === 'pesticide' ? 'spray' : 'fertilizer')
    : undefined;

  const nextReminderDate = resolvedReminderDays ? addDaysIso(date, resolvedReminderDays) : undefined;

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
    paymentMode: params.paymentMode,
    ...(params.paymentMode === 'dealer_credit' && params.dealerName
      ? { dealerName: clampStr(params.dealerName, 100) }
      : {}),
    ...(params.linkedDealerTxId ? { linkedDealerTxId: params.linkedDealerTxId } : {}),
    ...(params.linkedAccountId ? { linkedAccountId: params.linkedAccountId } : {}),
    ...(nextReminderDate
      ? {
          reminderType: resolvedReminderType,
          reminderDays: resolvedReminderDays,
          nextReminderDate,
          ...(resolvedReminderType === 'spray'
            ? { sprayReminderDays: resolvedReminderDays, nextSprayDate: nextReminderDate }
            : {}),
        }
      : {}),
    createdAt: now,
  };

  saveAgriState({
    ...state,
    crops: state.crops.map((c) => (c.id === crop.id ? { ...c, updatedAt: now } : c)),
    expenses: [expense, ...state.expenses],
  });

  return { expense };
}

export function updateCropExpense(
  expenseId: string,
  patch: Partial<
    Pick<
      AgriExpense,
      | 'category'
      | 'amount'
      | 'date'
      | 'quantityNote'
      | 'note'
      | 'paymentMode'
      | 'dealerName'
      | 'daysWorked'
    >
  >
): void {
  const state = loadAgriState();
  const isWorkerLog = state.workerEntries.some((we) => we.id === expenseId);

  if (isWorkerLog) {
    saveAgriState({
      ...state,
      workerEntries: state.workerEntries.map((we) =>
        we.id === expenseId
          ? {
              ...we,
              ...(patch.amount !== undefined ? { amount: Math.max(0, roundMoney(patch.amount)) } : {}),
              ...(patch.date !== undefined ? { date: clampStr(patch.date, 10) || we.date } : {}),
              ...(patch.note !== undefined ? { note: clampStr(patch.note, 160) } : {}),
              ...(patch.daysWorked !== undefined
                ? { daysWorked: Math.max(0, roundMoney(patch.daysWorked)) }
                : {}),
              ...(patch.paymentMode !== undefined
                ? { paymentMode: patch.paymentMode === 'upi_bank' ? 'upi_bank' : 'cash' }
                : {}),
            }
          : we
      ),
    });
    return;
  }

  saveAgriState({
    ...state,
    expenses: state.expenses.map((e) =>
      e.id === expenseId
        ? {
            ...e,
            ...(patch.category !== undefined && patch.category !== 'labour'
              ? { category: patch.category }
              : {}),
            ...(patch.amount !== undefined ? { amount: Math.max(0, roundMoney(patch.amount)) } : {}),
            ...(patch.date !== undefined ? { date: clampStr(patch.date, 10) || e.date } : {}),
            ...(patch.quantityNote !== undefined
              ? { quantityNote: clampStr(patch.quantityNote, 120) }
              : {}),
            ...(patch.note !== undefined ? { note: clampStr(patch.note, 200) } : {}),
            ...(patch.paymentMode !== undefined ? { paymentMode: patch.paymentMode } : {}),
            ...(patch.dealerName !== undefined ? { dealerName: clampStr(patch.dealerName, 100) } : {}),
          }
        : e
    ),
  });
}

export function deleteCropExpenseWithSync(expenseId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    expenses: state.expenses.filter((e) => e.id !== expenseId),
    workerEntries: state.workerEntries.filter(
      (we) => we.id !== expenseId && we.linkedExpenseId !== expenseId
    ),
  });
}

export function markReminderDone(expenseId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    expenses: state.expenses.map((e) =>
      e.id === expenseId ? { ...e, reminderDone: true } : e
    ),
  });
}

export function snoozeReminderDays(expenseId: string, days: number, todayIso = getAgriTodayIso()): void {
  const state = loadAgriState();
  const nextDate = addDaysIso(todayIso, Math.max(1, Math.round(days)));
  saveAgriState({
    ...state,
    expenses: state.expenses.map((e) =>
      e.id === expenseId
        ? {
            ...e,
            reminderSnoozedUntil: nextDate,
            nextReminderDate: nextDate,
            ...(e.nextSprayDate ? { nextSprayDate: nextDate } : {}),
          }
        : e
    ),
  });
}

export function computeKantaNetWeight(params: {
  grossWeight: number;
  bagCount?: number;
  bardanaPerBagKg?: number;
  moistureKatotiKg?: number;
}): number {
  const gross = Math.max(0, Number(params.grossWeight) || 0);
  const bags = Math.max(0, Number(params.bagCount) || 0);
  const bardana = Math.max(0, Number(params.bardanaPerBagKg) || 0);
  const moisture = Math.max(0, Number(params.moistureKatotiKg) || 0);
  return Math.max(0, roundMoney(gross - bags * bardana - moisture));
}

export function addCropSale(params: {
  businessId: string;
  cropId: string;
  saleType?: AgriSaleType;
  qty: number;
  unit: AgriSaleUnit;
  ratePerUnit: number;
  deductionAmount?: number;
  grossWeight?: number;
  bagCount?: number;
  bardanaPerBag?: number;
  moistureKatoti?: number;
  netPayableWeight?: number;
  estimatedRetainedValue?: number;
  paymentMode: AgriSalePaymentMode;
  buyerName?: string;
  linkedDealerTxId?: string;
  linkedAccountId?: string;
  date?: string;
  note?: string;
}): AgriSale {
  const saleType: AgriSaleType = params.saleType === 'self_retention' ? 'self_retention' : 'market';
  const qty = Math.max(0, roundMoney(params.qty));
  if (qty <= 0) throw new Error('Quantity must be greater than zero.');

  const rate = Math.max(0, roundMoney(params.ratePerUnit));
  const isRetention = saleType === 'self_retention';
  const grossAmount = isRetention ? 0 : roundMoney(qty * rate);
  const deductionAmount = isRetention ? 0 : Math.max(0, roundMoney(params.deductionAmount || 0));
  const netAmount = isRetention ? 0 : Math.max(0, roundMoney(grossAmount - deductionAmount));

  if (!isRetention && netAmount <= 0) {
    throw new Error('Net sale amount must be greater than zero.');
  }

  const state = loadAgriState();
  const crop = state.crops.find((c) => c.id === params.cropId);
  if (!crop) throw new Error('Crop not found.');

  const unit: AgriSaleUnit =
    params.unit === 'Bags' ? 'Bags' : params.unit === 'Kg' ? 'Kg' : 'Quintal';

  const now = new Date().toISOString();
  const sale: AgriSale = {
    id: makeId('asale'),
    businessId: params.businessId,
    cropId: crop.id,
    saleType,
    qty,
    unit,
    ratePerUnit: isRetention ? 0 : rate,
    grossAmount,
    deductionAmount,
    netAmount,
    ...(params.grossWeight ? { grossWeight: roundMoney(params.grossWeight) } : {}),
    ...(params.bagCount ? { bagCount: Math.round(params.bagCount) } : {}),
    ...(params.bardanaPerBag ? { bardanaPerBag: roundMoney(params.bardanaPerBag) } : {}),
    ...(params.moistureKatoti ? { moistureKatoti: roundMoney(params.moistureKatoti) } : {}),
    ...(params.netPayableWeight ? { netPayableWeight: roundMoney(params.netPayableWeight) } : {}),
    ...(isRetention && params.estimatedRetainedValue
      ? { estimatedRetainedValue: roundMoney(params.estimatedRetainedValue) }
      : {}),
    paymentMode: isRetention ? 'cash' : params.paymentMode,
    ...(!isRetention && params.paymentMode === 'vyapari_credit' && params.buyerName
      ? { buyerName: clampStr(params.buyerName, 100) }
      : {}),
    ...(params.linkedDealerTxId ? { linkedDealerTxId: params.linkedDealerTxId } : {}),
    ...(params.linkedAccountId ? { linkedAccountId: params.linkedAccountId } : {}),
    date: clampStr(params.date, 10) || getAgriTodayIso(),
    ...(params.note
      ? { note: clampStr(params.note, 200) }
      : isRetention
        ? { note: 'Kept for Home / Next Year Seed' }
        : {}),
    createdAt: now,
  };

  saveAgriState({
    ...state,
    crops: state.crops.map((c) => (c.id === crop.id ? { ...c, updatedAt: now } : c)),
    sales: [sale, ...state.sales],
  });
  return sale;
}

export function updateCropSale(
  saleId: string,
  patch: Partial<Pick<AgriSale, 'qty' | 'unit' | 'ratePerUnit' | 'deductionAmount' | 'date' | 'note' | 'buyerName'>>
): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    sales: state.sales.map((s) => {
      if (s.id !== saleId) return s;
      const qty = patch.qty !== undefined ? Math.max(0.01, roundMoney(patch.qty)) : s.qty;
      const rate = patch.ratePerUnit !== undefined ? Math.max(0, roundMoney(patch.ratePerUnit)) : s.ratePerUnit;
      const deduction =
        patch.deductionAmount !== undefined
          ? Math.max(0, roundMoney(patch.deductionAmount))
          : s.deductionAmount;
      const isRetention = s.saleType === 'self_retention';
      const grossAmount = isRetention ? 0 : roundMoney(qty * rate);
      const netAmount = isRetention ? 0 : Math.max(0, roundMoney(grossAmount - deduction));
      return {
        ...s,
        qty,
        ...(patch.unit !== undefined ? { unit: patch.unit } : {}),
        ratePerUnit: isRetention ? 0 : rate,
        deductionAmount: deduction,
        grossAmount,
        netAmount,
        ...(patch.date !== undefined ? { date: clampStr(patch.date, 10) || s.date } : {}),
        ...(patch.note !== undefined ? { note: clampStr(patch.note, 200) } : {}),
        ...(patch.buyerName !== undefined ? { buyerName: clampStr(patch.buyerName, 100) } : {}),
      };
    }),
  });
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
  workerId?: string;
  cropId?: string;
  cropName?: string;
  wageMode?: AgriWageMode;
  daysWorked: number;
  overtimeHours?: number;
  overtimeAmount?: number;
  pieceCount?: number;
  pieceUnit?: string;
  contractArea?: number;
  wageRate?: number;
  paymentStatus?: AgriLabourPaymentStatus;
  paymentMode?: 'cash' | 'upi_bank';
  amount: number;
  date?: string;
  note?: string;
}): { entry: AgriWorkerEntry; expense?: AgriExpense } {
  const amount = roundMoney(params.amount);
  if (amount <= 0) throw new Error('Wage amount must be greater than zero.');
  const date = clampStr(params.date, 10) || getAgriTodayIso();
  const now = new Date().toISOString();
  const state = loadAgriState();

  const worker = params.workerId
    ? state.workers.find((w) => w.id === params.workerId)
    : undefined;
  if (params.workerId && !worker) throw new Error('Worker not found.');

  const crop = params.cropId ? state.crops.find((c) => c.id === params.cropId) : undefined;

  // SINGLE SOURCE OF TRUTH: write exclusively to `workerEntries`!
  const entry: AgriWorkerEntry = {
    id: makeId('went'),
    businessId: params.businessId,
    ...(worker
      ? { workerId: worker.id, workerName: worker.name }
      : { workerName: 'Daily Cash / Misc Labour' }),
    type: 'work',
    ...(crop
      ? { cropId: crop.id, cropName: crop.name }
      : params.cropName
        ? { cropName: clampStr(params.cropName, 80) }
        : {}),
    wageMode: params.wageMode || 'daily',
    daysWorked: Math.max(0, roundMoney(params.daysWorked)),
    ...(params.overtimeHours && params.overtimeHours > 0
      ? { overtimeHours: roundMoney(params.overtimeHours) }
      : {}),
    ...(params.overtimeAmount && params.overtimeAmount > 0
      ? { overtimeAmount: roundMoney(params.overtimeAmount) }
      : {}),
    ...(params.pieceCount && params.pieceCount > 0
      ? { pieceCount: roundMoney(params.pieceCount), pieceUnit: clampStr(params.pieceUnit || 'Bori', 24) }
      : {}),
    ...(params.contractArea ? { contractArea: roundMoney(params.contractArea) } : {}),
    ...(params.wageRate ? { wageRate: roundMoney(params.wageRate) } : {}),
    paymentStatus: worker ? params.paymentStatus || 'unpaid' : 'paid',
    paymentMode: params.paymentMode || 'cash',
    amount,
    date,
    note: clampStr(params.note, 160) || (crop ? `${crop.name} work` : 'Farm work'),
    createdAt: now,
  };

  saveAgriState({
    ...state,
    ...(crop
      ? {
          crops: state.crops.map((c) => (c.id === crop.id ? { ...c, updatedAt: now } : c)),
        }
      : {}),
    workerEntries: [entry, ...state.workerEntries],
  });

  return {
    entry,
    expense: crop ? workerEntryToExpenseShape(entry) : undefined,
  };
}

export function assignMiscLabourToWorker(params: {
  entryId: string;
  workerId: string;
  paymentStatus?: AgriLabourPaymentStatus;
}): void {
  const state = loadAgriState();
  const worker = state.workers.find((w) => w.id === params.workerId);
  if (!worker) throw new Error('Worker not found.');
  saveAgriState({
    ...state,
    workerEntries: state.workerEntries.map((we) =>
      we.id === params.entryId
        ? {
            ...we,
            workerId: worker.id,
            workerName: worker.name,
            ...(params.paymentStatus ? { paymentStatus: params.paymentStatus } : {}),
          }
        : we
    ),
  });
}

export function logBulkDailyAttendance(params: {
  businessId: string;
  date?: string;
  cropId?: string;
  paymentStatus?: AgriLabourPaymentStatus;
  items: Array<{ workerId: string; daysWorked: number; amount: number }>;
}): number {
  const date = clampStr(params.date, 10) || getAgriTodayIso();
  const now = new Date().toISOString();
  const state = loadAgriState();
  const crop = params.cropId ? state.crops.find((c) => c.id === params.cropId) : undefined;

  const newEntries: AgriWorkerEntry[] = [];
  for (const item of params.items) {
    if (item.daysWorked <= 0 || item.amount <= 0) continue;
    const worker = state.workers.find((w) => w.id === item.workerId);
    if (!worker) continue;
    newEntries.push({
      id: makeId('went'),
      businessId: params.businessId,
      workerId: worker.id,
      workerName: worker.name,
      type: 'work',
      ...(crop ? { cropId: crop.id, cropName: crop.name } : {}),
      wageMode: 'daily',
      daysWorked: roundMoney(item.daysWorked),
      paymentStatus: params.paymentStatus || 'unpaid',
      paymentMode: 'cash',
      amount: roundMoney(item.amount),
      date,
      note: crop ? `${crop.name} (${item.daysWorked}d)` : `Attendance (${item.daysWorked}d)`,
      createdAt: now,
    });
  }

  if (newEntries.length === 0) return 0;

  saveAgriState({
    ...state,
    ...(crop
      ? { crops: state.crops.map((c) => (c.id === crop.id ? { ...c, updatedAt: now } : c)) }
      : {}),
    workerEntries: [...newEntries, ...state.workerEntries],
  });
  return newEntries.length;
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
    workerName: worker.name,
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
    workerName: worker.name,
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

/**
 * Unified Atomic "Settle Hisaab" flow:
 * Allows clearing unpaid wages with optional 1-tap Active Advance Net-Off in a single atomic record.
 */
export function settleWorkerHisaab(params: {
  businessId: string;
  workerId: string;
  wageAmountToClear: number;
  deductAdvanceAmount: number;
  paymentMode?: 'cash' | 'upi_bank';
  date?: string;
  note?: string;
}): AgriWorkerEntry {
  const wageCleared = Math.max(0, roundMoney(params.wageAmountToClear));
  const advDeducted = Math.max(0, roundMoney(params.deductAdvanceAmount));
  if (wageCleared <= 0 && advDeducted <= 0) {
    throw new Error('Settlement amount must be greater than zero.');
  }
  if (wageCleared > 0 && advDeducted > wageCleared) {
    throw new Error('Advance deduction cannot exceed wages being settled.');
  }

  const date = clampStr(params.date, 10) || getAgriTodayIso();
  const now = new Date().toISOString();
  const state = loadAgriState();
  const worker = state.workers.find((w) => w.id === params.workerId);
  if (!worker) throw new Error('Worker not found.');

  const currentSummary = computeWorkerSummary(worker.id, state.workerEntries);
  if (advDeducted > roundMoney(currentSummary.activeAdvance + 0.01)) {
    throw new Error('Advance deduction cannot exceed active advance balance.');
  }

  const netCashPayout = Math.max(0, roundMoney(wageCleared - advDeducted));

  // If strictly advance only without wages cleared, store cleanly as 'advance'
  const isPureAdvanceReturn = wageCleared === 0 && advDeducted > 0;
  const entry: AgriWorkerEntry = {
    id: makeId('went'),
    businessId: params.businessId,
    workerId: worker.id,
    workerName: worker.name,
    type: 'settlement',
    settleTarget: isPureAdvanceReturn ? 'advance' : advDeducted > 0 ? 'combined' : 'wages',
    amount: isPureAdvanceReturn ? advDeducted : wageCleared,
    wagePortionCleared: wageCleared,
    advanceDeducted: advDeducted,
    netCashPayout: isPureAdvanceReturn ? advDeducted : netCashPayout,
    paymentMode: params.paymentMode || 'cash',
    date,
    note:
      clampStr(params.note, 160) ||
      (advDeducted > 0 && wageCleared > 0
        ? `Hisaab settled (₹${wageCleared} wages - ₹${advDeducted} advance = ₹${netCashPayout} paid)`
        : isPureAdvanceReturn
          ? 'Advance settled'
          : 'Wages paid'),
    createdAt: now,
  };

  saveAgriState({
    ...state,
    workerEntries: [entry, ...state.workerEntries],
  });
  return entry;
}

export function updateWorkerEntry(
  entryId: string,
  patch: Partial<
    Pick<
      AgriWorkerEntry,
      'amount' | 'date' | 'note' | 'cropId' | 'cropName' | 'daysWorked' | 'paymentStatus'
    >
  >
): void {
  const state = loadAgriState();
  const resolvedCrop =
    patch.cropId !== undefined
      ? state.crops.find((c) => c.id === patch.cropId)
      : undefined;

  saveAgriState({
    ...state,
    workerEntries: state.workerEntries.map((we) => {
      if (we.id !== entryId) return we;
      return {
        ...we,
        ...(patch.amount !== undefined
          ? { amount: Math.max(0.01, roundMoney(patch.amount)) }
          : {}),
        ...(patch.date !== undefined ? { date: clampStr(patch.date, 10) || we.date } : {}),
        ...(patch.note !== undefined ? { note: clampStr(patch.note, 160) } : {}),
        ...(patch.daysWorked !== undefined
          ? { daysWorked: Math.max(0, roundMoney(patch.daysWorked)) }
          : {}),
        ...(patch.paymentStatus !== undefined ? { paymentStatus: patch.paymentStatus } : {}),
        ...(patch.cropId !== undefined
          ? {
              cropId: patch.cropId || undefined,
              cropName: resolvedCrop?.name || patch.cropName || undefined,
            }
          : patch.cropName !== undefined
            ? { cropName: clampStr(patch.cropName, 80) }
            : {}),
      };
    }),
  });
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
    (c) =>
      c.businessId === businessId &&
      (c.status || 'active') === 'active' &&
      c.name.trim().toLowerCase() === cleanName.toLowerCase()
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
  farmName = 'Farm Work Summary',
  hi = false
): string {
  const lines: string[] = hi
    ? [
        `*${farmName} — मजदूर हिसाब पर्ची*`,
        `मजदूर: *${worker.name}*`,
        `दैनिक दर: ${formatExactINR(worker.dailyRate)}/दिन`,
        '',
        `कुल काम (${summary.totalDaysWorked} दिन): ${formatExactINR(summary.totalWorkEarned)}`,
        `दिया / चुकता: ${formatExactINR(summary.totalWagesSettled)}`,
        `बाकी मजदूरी: ${formatExactINR(summary.unpaidWages)}`,
      ]
    : [
        `*${farmName} — Worker Ledger Slip*`,
        `Worker: *${worker.name}*`,
        `Daily Rate: ${formatExactINR(worker.dailyRate)}/day`,
        '',
        `Total Work Earned (${summary.totalDaysWorked} Days): ${formatExactINR(summary.totalWorkEarned)}`,
        `Wages Paid / Settled: ${formatExactINR(summary.totalWagesSettled)}`,
        `Unpaid Wages: ${formatExactINR(summary.unpaidWages)}`,
      ];

  if (summary.activeAdvance > 0) {
    lines.push(
      hi
        ? `बाकी अग्रिम: ${formatExactINR(summary.activeAdvance)}`
        : `Active Advance: ${formatExactINR(summary.activeAdvance)}`
    );
  }

  if (summary.cropBreakdown.length > 0) {
    lines.push('');
    lines.push(hi ? '*फसल के अनुसार ब्योरा:*' : '*Crop-Wise Summary:*');
    for (const c of summary.cropBreakdown) {
      lines.push(
        hi
          ? `• ${getLocalizedCropName(c.cropName, true)}: ${c.days} दिन · ${formatExactINR(c.amount)}`
          : `• ${c.cropName}: ${c.days} Days · ${formatExactINR(c.amount)}`
      );
    }
  }

  const recent = [...entries]
    .filter((e) => e.workerId === worker.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  if (recent.length > 0) {
    lines.push('');
    lines.push(hi ? '*हाल की एंट्री:*' : '*Recent Entries:*');
    for (const e of recent) {
      const label = hi
        ? e.type === 'work'
          ? `${getLocalizedCropName(e.cropName || 'काम', true)} (${e.daysWorked || 1} दिन)`
          : e.type === 'advance'
            ? `अग्रिम (${e.note || 'नकद'})`
            : e.settleTarget === 'combined'
              ? `हिसाब चुकता (नकद ${formatExactINR(e.netCashPayout ?? e.amount)})`
              : `चुकता (${e.settleTarget === 'advance' ? 'अग्रिम' : 'मजदूरी'})`
        : e.type === 'work'
          ? `${e.cropName || 'Work'} (${e.daysWorked || 1}d)`
          : e.type === 'advance'
            ? `Advance (${e.note || 'Cash'})`
            : e.settleTarget === 'combined'
              ? `Account Settled (Cash ${formatExactINR(e.netCashPayout ?? e.amount)})`
              : `Settled (${e.settleTarget === 'advance' ? 'Advance' : 'Wages'})`;
      lines.push(`• ${formatAgriShortDate(e.date)} — ${label}: ${formatExactINR(e.amount)}`);
    }
  }

  return lines.join('\n');
}

export function buildBataidarHisaabSlip(
  crop: AgriCrop,
  summary: CropSummary,
  farmName = 'Farm Ledger',
  hi = false
): string {
  const partnerName = crop.partnerSplit?.partnerName || (hi ? 'साझेदार' : 'Share Partner');
  const model = crop.partnerSplit?.model || 'full_share';
  const ownerPct = crop.partnerSplit?.ownerPct ?? 50;
  const partnerPct = crop.partnerSplit?.partnerPct ?? 50;
  const ownerNet = summary.ownerProfitShare ?? summary.netProfit;
  const partnerNet = summary.partnerProfitShare ?? 0;
  const partnerSpentShare =
    model === 'harvest_only'
      ? 0
      : roundMoney(summary.totalSpent - summary.ownerSpentShare);
  const partnerSoldShare = roundMoney(summary.totalSold - summary.ownerSoldShare);

  const fmtSigned = (v: number) =>
    `${v < 0 ? '-' : ''}${formatExactINR(Math.abs(v))}${v < 0 ? (hi ? ' (नुकसान)' : ' (Loss)') : ''}`;

  const cropTitle = getLocalizedCropName(crop.name, hi);
  const lines = hi
    ? [
        `*${farmName} — बंटाई हिसाब पर्ची*`,
        `फसल: *${cropTitle}* (${crop.area} ${getLocalizedAreaUnit(crop.areaUnit, true)}${crop.seasonTag ? ` · ${getLocalizedSeasonTag(crop.seasonTag, true)}` : ''})`,
        `साझेदार: *${partnerName}* (${ownerPct}% मालिक / ${partnerPct}% साझेदार)`,
        `तरीका: ${model === 'harvest_only' ? 'केवल उपज में हिस्सा (पूरा खर्च मालिक का)' : 'बराबर साझेदारी (खर्च और उपज दोनों में हिस्सा)'}`,
        '',
        `कुल लागत खर्च: ${formatExactINR(summary.totalSpent)}`,
        `• मालिक का खर्च: ${formatExactINR(summary.ownerSpentShare)}`,
        `• ${partnerName} का खर्च: ${formatExactINR(partnerSpentShare)}`,
        `कुल उपज बिक्री: ${formatExactINR(summary.totalSold)}`,
        `• मालिक का हिस्सा: ${formatExactINR(summary.ownerSoldShare)}`,
        `• ${partnerName} का हिस्सा: ${formatExactINR(partnerSoldShare)}`,
        `कुल फसल नतीजा: ${summary.netProfit >= 0 ? '+' : '-'}${formatExactINR(Math.abs(summary.netProfit))}`,
        '',
        `मेरा हिस्सा (${ownerPct}%): ${fmtSigned(ownerNet)}`,
        `${partnerName} का हिस्सा (${partnerPct}%): ${fmtSigned(partnerNet)}`,
      ]
    : [
        `*${farmName} — Crop Share Settlement Slip*`,
        `Crop: *${crop.name}* (${crop.area} ${crop.areaUnit}${crop.seasonTag ? ` · ${crop.seasonTag}` : ''})`,
        `Partner: *${partnerName}* (${ownerPct}% Owner / ${partnerPct}% Partner)`,
        `Model: ${model === 'harvest_only' ? 'Harvest-Only Share (Owner bears 100% expense)' : 'Full Share (Expenses & Harvest split)'}`,
        '',
        `Total Input Cost: ${formatExactINR(summary.totalSpent)}`,
        `• Owner Expense: ${formatExactINR(summary.ownerSpentShare)}`,
        `• ${partnerName} Expense: ${formatExactINR(partnerSpentShare)}`,
        `Total Harvest Sold: ${formatExactINR(summary.totalSold)}`,
        `• Owner Harvest: ${formatExactINR(summary.ownerSoldShare)}`,
        `• ${partnerName} Harvest: ${formatExactINR(partnerSoldShare)}`,
        `Crop Net: ${summary.netProfit >= 0 ? '+' : '-'}${formatExactINR(Math.abs(summary.netProfit))}`,
        '',
        `My Net Share (${ownerPct}%): ${fmtSigned(ownerNet)}`,
        `${partnerName} Share (${partnerPct}%): ${fmtSigned(partnerNet)}`,
      ];

  if (summary.retainedQty > 0) {
    lines.push(
      hi
        ? `घर व बीज के लिए रखा: ${summary.retainedQty} ${summary.retainedUnitLabel} (नकद बिक्री में शामिल नहीं)`
        : `Kept for Home/Seed: ${summary.retainedQty} ${summary.retainedUnitLabel} (Not in cash sales)`
    );
  }

  return lines.join('\n');
}

export function buildCropProfitWhatsAppSlip(
  crop: AgriCrop,
  summary: CropSummary,
  farmName = 'Farm Ledger',
  hi = false
): string {
  const lines = hi
    ? [
        `*${farmName} — फसल पर्ची*`,
        `फसल: *${getLocalizedCropName(crop.name, true)}* (${crop.area > 0 ? `${crop.area} ${getLocalizedAreaUnit(crop.areaUnit, true)}` : 'सामान्य'})`,
        ...(crop.seasonTag ? [`मौसम: ${getLocalizedSeasonTag(crop.seasonTag, true)}`] : []),
        '',
        `कुल खर्च: ${formatExactINR(summary.totalSpent)}`,
        `• खाद: ${formatExactINR(summary.categoryTotals.fertilizer)}`,
        `• बीज: ${formatExactINR(summary.categoryTotals.seeds)}`,
        `• दवाई: ${formatExactINR(summary.categoryTotals.pesticide)}`,
        `• ट्रैक्टर/डीजल: ${formatExactINR(summary.categoryTotals.tractor)}`,
        `• मजदूरी: ${formatExactINR(summary.categoryTotals.labour)}`,
        ...(summary.categoryTotals.other > 0
          ? [`• मरम्मत/अन्य: ${formatExactINR(summary.categoryTotals.other)}`]
          : []),
        '',
        `कुल बिक्री: ${formatExactINR(summary.totalSold)}`,
        `शुद्ध लाभ: ${summary.netProfit >= 0 ? '+' : '-'}${formatExactINR(Math.abs(summary.netProfit))}`,
      ]
    : [
        `*${farmName} — Crop Slip*`,
        `Crop: *${crop.name}* (${crop.area > 0 ? `${crop.area} ${crop.areaUnit}` : 'General'})`,
        ...(crop.seasonTag ? [`Season: ${crop.seasonTag}`] : []),
        '',
        `Total Spent: ${formatExactINR(summary.totalSpent)}`,
        `• Fertilizer: ${formatExactINR(summary.categoryTotals.fertilizer)}`,
        `• Seeds: ${formatExactINR(summary.categoryTotals.seeds)}`,
        `• Pesticide: ${formatExactINR(summary.categoryTotals.pesticide)}`,
        `• Tractor/Diesel: ${formatExactINR(summary.categoryTotals.tractor)}`,
        `• Labour: ${formatExactINR(summary.categoryTotals.labour)}`,
        ...(summary.categoryTotals.other > 0
          ? [`• Repairs/Other: ${formatExactINR(summary.categoryTotals.other)}`]
          : []),
        '',
        `Total Harvest Sold: ${formatExactINR(summary.totalSold)}`,
        `Net Profit: ${summary.netProfit >= 0 ? '+' : '-'}${formatExactINR(Math.abs(summary.netProfit))}`,
      ];
  if (crop.partnerSplit?.enabled && summary.ownerProfitShare !== null) {
    lines.push(
      hi
        ? `मेरा बंटाई हिस्सा (${crop.partnerSplit.ownerPct}%): ${formatExactINR(summary.ownerProfitShare)}`
        : `My Crop Share (${crop.partnerSplit.ownerPct}%): ${formatExactINR(summary.ownerProfitShare)}`
    );
  }
  return lines.join('\n');
}

/**
 * Mandi Fee & Katoti Calculator (Palledari per bori, Tulai, Dalali %, Mandi Cess %, Other deductions).
 */
export function computeMandiSaleCharges(params: {
  grossAmount: number;
  bagCount?: number;
  palledariPerBag?: number;
  tulaiFlat?: number;
  dalaliPct?: number;
  mandiCessPct?: number;
  otherDeduction?: number;
}): {
  palledariTotal: number;
  tulaiTotal: number;
  dalaliAmount: number;
  mandiCessAmount: number;
  totalDeductions: number;
  netPayable: number;
} {
  const gross = Math.max(0, Number(params.grossAmount) || 0);
  const bags = Math.max(0, Number(params.bagCount) || 0);
  const palledariTotal = roundMoney(bags * Math.max(0, Number(params.palledariPerBag) || 0));
  const tulaiTotal = roundMoney(Math.max(0, Number(params.tulaiFlat) || 0));
  const dalaliAmount = roundMoney((gross * Math.max(0, Number(params.dalaliPct) || 0)) / 100);
  const mandiCessAmount = roundMoney((gross * Math.max(0, Number(params.mandiCessPct) || 0)) / 100);
  const other = roundMoney(Math.max(0, Number(params.otherDeduction) || 0));
  const totalDeductions = roundMoney(
    palledariTotal + tulaiTotal + dalaliAmount + mandiCessAmount + other
  );
  const netPayable = Math.max(0, roundMoney(gross - totalDeductions));
  return {
    palledariTotal,
    tulaiTotal,
    dalaliAmount,
    mandiCessAmount,
    totalDeductions,
    netPayable,
  };
}

export function upsertMandiRate(params: {
  businessId: string;
  cropName: string;
  mandiName: string;
  ratePerUnit: number;
  unit?: AgriSaleUnit;
  note?: string;
}): MandiRateEntry {
  const state = loadAgriState();
  const list = state.mandiRates || [];
  const cleanCrop = clampStr(params.cropName, 60);
  const cleanMandi = clampStr(params.mandiName, 60);
  const now = new Date().toISOString();
  const existing = list.find(
    (r) =>
      r.businessId === params.businessId &&
      r.cropName.toLowerCase() === cleanCrop.toLowerCase() &&
      r.mandiName.toLowerCase() === cleanMandi.toLowerCase()
  );
  const entry: MandiRateEntry = {
    id: existing?.id || makeId('mrate'),
    businessId: params.businessId,
    cropName: cleanCrop,
    mandiName: cleanMandi,
    ratePerUnit: Math.max(0, roundMoney(params.ratePerUnit)),
    unit: params.unit || 'Quintal',
    updatedAt: now,
    ...(params.note ? { note: clampStr(params.note, 100) } : {}),
  };
  saveAgriState({
    ...state,
    mandiRates: existing ? list.map((r) => (r.id === existing.id ? entry : r)) : [entry, ...list],
  });
  return entry;
}

export function deleteMandiRate(rateId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    mandiRates: (state.mandiRates || []).filter((r) => r.id !== rateId),
  });
}

export function addAgriMachineLog(params: {
  businessId: string;
  machineName: string;
  cropId?: string;
  cropName?: string;
  date?: string;
  hoursUsed: number;
  dieselLitres: number;
  dieselCost: number;
  serviceNote?: string;
}): AgriMachineLog {
  const state = loadAgriState();
  const log: AgriMachineLog = {
    id: makeId('mach'),
    businessId: params.businessId,
    machineName: clampStr(params.machineName, 60) || 'Tractor',
    ...(params.cropId ? { cropId: params.cropId } : {}),
    ...(params.cropName ? { cropName: clampStr(params.cropName, 60) } : {}),
    date: clampStr(params.date, 10) || getAgriTodayIso(),
    hoursUsed: Math.max(0, roundMoney(params.hoursUsed)),
    dieselLitres: Math.max(0, roundMoney(params.dieselLitres)),
    dieselCost: Math.max(0, roundMoney(params.dieselCost)),
    ...(params.serviceNote ? { serviceNote: clampStr(params.serviceNote, 160) } : {}),
    createdAt: new Date().toISOString(),
  };
  saveAgriState({
    ...state,
    machineLogs: [log, ...(state.machineLogs || [])],
  });
  return log;
}

export function deleteAgriMachineLog(logId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    machineLogs: (state.machineLogs || []).filter((m) => m.id !== logId),
  });
}

export function addAgriDocRecord(params: {
  businessId: string;
  docType: AgriDocRecord['docType'];
  title: string;
  referenceNo?: string;
  surveyPlotNo?: string;
  expiryDate?: string;
  photoRef?: string;
  note?: string;
}): AgriDocRecord {
  const state = loadAgriState();
  const docRec: AgriDocRecord = {
    id: makeId('adoc'),
    businessId: params.businessId,
    docType: params.docType,
    title: clampStr(params.title, 80) || 'Farm Document',
    ...(params.referenceNo ? { referenceNo: clampStr(params.referenceNo, 60) } : {}),
    ...(params.surveyPlotNo ? { surveyPlotNo: clampStr(params.surveyPlotNo, 60) } : {}),
    ...(params.expiryDate ? { expiryDate: clampStr(params.expiryDate, 10) } : {}),
    ...(params.photoRef ? { photoRef: params.photoRef } : {}),
    ...(params.note ? { note: clampStr(params.note, 200) } : {}),
    createdAt: new Date().toISOString(),
  };
  saveAgriState({
    ...state,
    docRecords: [docRec, ...(state.docRecords || [])],
  });
  return docRec;
}

export function deleteAgriDocRecord(docId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    docRecords: (state.docRecords || []).filter((d) => d.id !== docId),
  });
}

export function addAgriInputBatch(params: {
  businessId: string;
  itemName: string;
  category: AgriInputBatch['category'];
  batchNo?: string;
  quantityText: string;
  expiryDate?: string;
  dealerName?: string;
}): AgriInputBatch {
  const state = loadAgriState();
  const batch: AgriInputBatch = {
    id: makeId('ibatch'),
    businessId: params.businessId,
    itemName: clampStr(params.itemName, 80) || 'Input Batch',
    category: params.category,
    ...(params.batchNo ? { batchNo: clampStr(params.batchNo, 40) } : {}),
    quantityText: clampStr(params.quantityText, 40) || '1 Unit',
    ...(params.expiryDate ? { expiryDate: clampStr(params.expiryDate, 10) } : {}),
    ...(params.dealerName ? { dealerName: clampStr(params.dealerName, 80) } : {}),
    createdAt: new Date().toISOString(),
  };
  saveAgriState({
    ...state,
    inputBatches: [batch, ...(state.inputBatches || [])],
  });
  return batch;
}

export function deleteAgriInputBatch(batchId: string): void {
  const state = loadAgriState();
  saveAgriState({
    ...state,
    inputBatches: (state.inputBatches || []).filter((b) => b.id !== batchId),
  });
}

export function getExpiringInputBatches(
  batches: AgriInputBatch[],
  withinDays = 30,
  todayIso = getAgriTodayIso()
): AgriInputBatch[] {
  const horizonIso = addDaysIso(todayIso, withinDays);
  return batches
    .filter((b) => b.expiryDate && b.expiryDate <= horizonIso)
    .sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));
}

export function buildHarvestStockDelta(params: {
  cropName: string;
  qty: number;
  unit: AgriSaleUnit;
  salePricePerUnit: number;
}): {
  name: string;
  unit: string;
  quantityDelta: number;
  salePrice: number;
} {
  return {
    name: `${clampStr(params.cropName, 80)} (Harvest)`,
    unit: params.unit === 'Quintal' ? 'Qtl' : params.unit,
    quantityDelta: Math.max(0, roundMoney(params.qty)),
    salePrice: Math.max(0, roundMoney(params.salePricePerUnit)),
  };
}
