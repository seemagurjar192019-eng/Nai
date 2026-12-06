import type { LanguageCode } from './types';
import { trackFunnelEvent } from './funnel';

export type PersonaCategoryId = 'personal' | 'kirana' | 'mandi' | 'wholesale';
export type PersonaStatus = 'active' | 'coming_soon';

export interface PersonaOptionMeta {
  id: PersonaCategoryId;
  status: PersonaStatus;
  title: string;
  subtitle: string;
  badge: string;
  accentHex: string;
  tintBg: string;
}

export interface PersonaPrefs {
  onboarded: boolean;
  categories: PersonaCategoryId[];
  activeFocus: PersonaCategoryId;
}

export interface PersonaAdaptation {
  activeFocus: PersonaCategoryId;
  focusBadge: string;
  heroCaption: string;
  quickNotePlaceholder: string;
  quickNotePresets: string[];
  voicePlaceholder: string;
  voiceSamples: string[];
  emptyStateHint: string;
  addPartyPlaceholder: string;
  featuredToolsLabel: string;
}

export const PERSONA_STORAGE_KEY = 'ucred_persona_prefs_v1';
export const DEFAULT_STARTER_PROFILE_NAME = 'Personal';

/**
 * Single source of truth for all workspaces (active workspaces first, upcoming workspaces after).
 * Flipping `status` to 'active' or adding a new entry here propagates cleanly across onboarding,
 * header pills, settings, and feature gating.
 */
export const PERSONA_OPTIONS: PersonaOptionMeta[] = [
  {
    id: 'personal',
    status: 'active',
    title: 'Personal',
    subtitle: 'Friends, rent, household staff & daily personal expenses',
    badge: 'Personal',
    accentHex: '#0EA5E9',
    tintBg: '#E0F2FE',
  },
  {
    id: 'mandi',
    status: 'active',
    title: 'Agriculture & Farming',
    subtitle: 'Crops, labour, inputs & harvest profit',
    badge: 'Agriculture',
    accentHex: '#15803D',
    tintBg: '#DCFCE7',
  },
  {
    id: 'kirana',
    status: 'coming_soon',
    title: 'Retail & Kirana Store',
    subtitle: 'Daily customer credit, receipt scanner & live cashbook',
    badge: 'Retail Store',
    accentHex: '#4F46E5',
    tintBg: '#EEF2FF',
  },
  {
    id: 'wholesale',
    status: 'coming_soon',
    title: 'Wholesale & Distribution',
    subtitle: 'Bulk GST billing, credit limits, stock & route collections',
    badge: 'Wholesale',
    accentHex: '#059669',
    tintBg: '#DCFCE7',
  },
];

const VALID_IDS = new Set<PersonaCategoryId>(PERSONA_OPTIONS.map((o) => o.id));
export const COMING_SOON_PERSONAS = new Set<PersonaCategoryId>(
  PERSONA_OPTIONS.filter((o) => o.status === 'coming_soon').map((o) => o.id)
);
export const ACTIVE_PERSONA_IDS: PersonaCategoryId[] = PERSONA_OPTIONS.filter(
  (o) => o.status === 'active'
).map((o) => o.id);

export function getOrderedPersonaOptions(): PersonaOptionMeta[] {
  const active = PERSONA_OPTIONS.filter((o) => o.status === 'active');
  const upcoming = PERSONA_OPTIONS.filter((o) => o.status === 'coming_soon');
  return [...active, ...upcoming];
}

export function isPersonaComingSoon(id: PersonaCategoryId): boolean {
  return COMING_SOON_PERSONAS.has(id);
}

const GENERIC_PROFILE_NAMES = new Set([
  '',
  'my store',
  'my shop',
  'personal',
  'personal profile',
  'personal ledger',
  'farm profile',
  'my farm',
  'agriculture & farming',
  'your account',
  'your shop',
  'पर्सनल',
  'पर्सनल खाता',
  'मेरा खेत',
  'मेरी दुकान',
  'मेरा खाता',
]);

export function isGenericProfileName(name?: string | null): boolean {
  return GENERIC_PROFILE_NAMES.has(String(name || '').trim().toLowerCase());
}

export function resolveWorkspaceDisplayName(
  rawName: string | undefined | null,
  focus: PersonaCategoryId,
  language: LanguageCode = 'en'
): string {
  const trimmed = String(rawName || '').trim();
  if (trimmed && !isGenericProfileName(trimmed)) {
    return trimmed;
  }
  const isHi = language === 'hi';
  switch (focus) {
    case 'personal':
      return isHi ? 'पर्सनल' : 'Personal';
    case 'mandi':
      return isHi ? 'मेरा खेत' : 'My Farm';
    case 'wholesale':
      return isHi ? 'थोक खाता' : 'Wholesale Ledger';
    case 'kirana':
    default:
      return isHi ? 'मेरी दुकान' : 'My Store';
  }
}

export function normalizePersonaPrefs(raw: Partial<PersonaPrefs> | null | undefined): PersonaPrefs {
  const cleaned = Array.isArray(raw?.categories)
    ? raw.categories.filter(
        (c): c is PersonaCategoryId => VALID_IDS.has(c) && !COMING_SOON_PERSONAS.has(c)
      )
    : [];
  const unique = Array.from(new Set(cleaned));
  const categories: PersonaCategoryId[] = unique.length > 0 ? unique : ['personal'];
  const activeFocus: PersonaCategoryId =
    raw?.activeFocus && categories.includes(raw.activeFocus) ? raw.activeFocus : categories[0];

  return {
    onboarded: Boolean(raw?.onboarded),
    categories,
    activeFocus,
  };
}

export function loadPersonaPrefs(): PersonaPrefs {
  if (typeof window === 'undefined') {
    return { onboarded: false, categories: ['personal'], activeFocus: 'personal' };
  }
  try {
    const raw = window.localStorage.getItem(PERSONA_STORAGE_KEY);
    if (!raw) {
      return { onboarded: false, categories: ['personal'], activeFocus: 'personal' };
    }
    const parsed = JSON.parse(raw) as Partial<PersonaPrefs>;
    return normalizePersonaPrefs(parsed);
  } catch {
    return { onboarded: false, categories: ['personal'], activeFocus: 'personal' };
  }
}

export function savePersonaPrefs(prefs: PersonaPrefs): PersonaPrefs {
  const normalized = normalizePersonaPrefs(prefs);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PERSONA_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
  }
  // Funnel step 1: the user finished persona onboarding. Idempotent, so the
  // many savePersonaPrefs call sites can all fire it safely.
  if (normalized.onboarded) {
    trackFunnelEvent('onboarding_done');
  }
  return normalized;
}

export function getTimeGreeting(hour?: number): string {
  const h = typeof hour === 'number' ? hour : new Date().getHours();
  if (h >= 4 && h < 12) return 'Good Morning';
  if (h >= 12 && h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function getPersonaAdaptation(
  categories: PersonaCategoryId[],
  activeFocus?: PersonaCategoryId,
  language: LanguageCode = 'en'
): PersonaAdaptation {
  const safeCats = categories.length > 0 ? categories : (['personal'] as PersonaCategoryId[]);
  const focus = activeFocus && safeCats.includes(activeFocus) ? activeFocus : safeCats[0];
  const isHi = language === 'hi';

  switch (focus) {
    case 'personal':
      return {
        activeFocus: 'personal',
        focusBadge: isHi ? 'पर्सनल' : 'Personal',
        heroCaption: isHi ? 'पर्सनल · सुरक्षित खाता' : 'Personal · On-Device Privacy',
        quickNotePlaceholder: isHi ? 'नोट (किराया, खाना, सफर)' : 'Note (e.g. Cab split, Rent, Coffee)',
        quickNotePresets: isHi ? ['किराया', 'खाना', 'UPI', 'सफर'] : ['Lunch Split', 'Rent', 'UPI Return', 'Travel'],
        voicePlaceholder: isHi
          ? 'बोलें "राहुल को 500 दिए" या "नैतिक से 1000 लिए"'
          : 'Say "Gave 500 to Naitik" or "Gave 10000 at 2% interest"',
        voiceSamples: isHi
          ? ['राहुल को 500 उधार', 'अमित से 1200 जमा', 'राहुल का हिसाब', 'आज का हिसाब']
          : [
              'Gave 500 to Naitik',
              'Got 1200 from Rahul',
              'Gave 10000 to Naitik at 2 percent interest',
              'Rahul balance',
            ],
        emptyStateHint: isHi
          ? 'पार्टी जोड़ें या नीचे माइक दबाकर बोलें।'
          : 'Add a person or tap the Mic button below to log an entry.',
        addPartyPlaceholder: isHi ? 'राहुल शर्मा' : 'Rahul Sharma',
        featuredToolsLabel: isHi ? 'ब्याज और रिपोर्ट' : 'Interest Book & Summary',
      };
    case 'mandi':
      return {
        activeFocus: 'mandi',
        focusBadge: isHi ? 'खेती' : 'Agriculture',
        heroCaption: isHi ? 'खेती · फसल और मजदूर' : 'Crops · Labour · Harvest Profit',
        quickNotePlaceholder: isHi ? 'नोट (यूरिया, डीजल, मजदूरी)' : 'Note (e.g. 4 bags Urea, Tractor diesel)',
        quickNotePresets: isHi ? ['खाद', 'दवाई', 'डीजल', 'फसल'] : ['Fertilizer', 'Pesticide', 'Tractor Diesel', 'Harvest Sale'],
        voicePlaceholder: isHi
          ? 'बोलें "गेहूं में 1100 का यूरिया" या "रमेश 1 दिन मजदूरी 400"'
          : 'Say "4 bags urea 1100 for Wheat" or "Ramesh 1 day work 400"',
        voiceSamples: isHi
          ? ['गेहूं में 1100 यूरिया', 'रमेश 1 दिन का काम 400', 'रमेश को 500 पेशगी', '20 क्विंटल गेहूं 2400 में बेचा']
          : [
              '4 bags urea 1100 for Wheat on credit from Sharma Krishi Kendra',
              'Ramesh 1 day work on Wheat 400',
              'Gave 500 advance to Ramesh',
              'Sold 20 quintal Wheat at 2400',
            ],
        emptyStateHint: isHi
          ? 'फसल जोड़ें या नीचे माइक दबाकर खर्च लिखें।'
          : 'Add your first crop or tap the Mic button below to record farm expenses, labour, or sales.',
        addPartyPlaceholder: isHi ? 'शर्मा कृषि केंद्र' : 'Sharma Krishi Kendra',
        featuredToolsLabel: isHi ? 'फसल, मजदूर और डीलर' : 'Crops, Labour & Dealers',
      };
    case 'wholesale':
      return {
        activeFocus: 'wholesale',
        focusBadge: isHi ? 'थोक' : 'Wholesale',
        heroCaption: isHi ? 'थोक · जल्द आ रहा है' : 'Distributors · GST & Credit Control',
        quickNotePlaceholder: isHi ? 'नोट (बिल, पेटी, NEFT)' : 'Note (e.g. 5 Cartons Oil, Invoice #42)',
        quickNotePresets: isHi ? ['बिल', 'NEFT', 'पेटी', 'तकादा'] : ['GST Bill', 'NEFT Received', 'Carton Lot', 'Route Due'],
        voicePlaceholder: isHi ? 'बोलें "गुप्ता ट्रेडर्स 15000 उधार"' : 'Say "Gupta Traders 15000 credit" or "8000 received"',
        voiceSamples: ['Gupta Traders 15000 credit', '8000 received', 'Today summary'],
        emptyStateHint: isHi ? 'थोक खाता जल्द आ रहा है।' : 'Track distributor credit limits and collections.',
        addPartyPlaceholder: isHi ? 'गुप्ता ट्रेडर्स' : 'Gupta Distributors',
        featuredToolsLabel: isHi ? 'बिल और स्टॉक' : 'GST Bills & Stock Dispatch',
      };
    case 'kirana':
    default:
      return {
        activeFocus: 'kirana',
        focusBadge: isHi ? 'दुकान' : 'Store',
        heroCaption: isHi ? 'दुकान · जल्द आ रहा है' : 'Daily Store Ledger & Live Cashbook',
        quickNotePlaceholder: isHi ? 'नोट (सामान, UPI, उधार)' : 'Optional note (e.g. Sugar, Flour, Oil, UPI)',
        quickNotePresets: isHi ? ['राशन', 'UPI', 'उधार', 'गल्ला'] : ['Groceries', 'UPI Received', 'Credit Slip', 'Milk & Bread'],
        voicePlaceholder: isHi ? 'बोलें "रमेश 500 उधार"' : 'Say "Ramesh 500 credit" or "Suresh 300 mila"',
        voiceSamples: ['Ramesh 500 credit', 'Suresh 300 received', 'Today summary'],
        emptyStateHint: isHi ? 'दुकान खाता जल्द आ रहा है।' : 'Add your first customer or tap Speak below.',
        addPartyPlaceholder: isHi ? 'रमेश स्टोर' : 'Ramesh Store',
        featuredToolsLabel: isHi ? 'गल्ला और बिल' : 'Cashbook, Stock & Scanner',
      };
  }
}

export interface PersonaCapabilities {
  focus: PersonaCategoryId;
  showGalla: boolean;
  showSuppliers: boolean;
  showGstBills: boolean;
  showStock: boolean;
  showMandiCalculator: boolean;
  feedTitle: string;
  primarySegmentLabel: string;
  secondarySegmentLabel: string | null;
  gallaSegmentLabel: string | null;
  leftDockLabel: string;
  rightDockLabel: string;
  lenaLabel: string;
  denaLabel: string;
}

export function getPersonaCapabilities(
  focus: PersonaCategoryId,
  language: LanguageCode = 'en'
): PersonaCapabilities {
  const isHi = language === 'hi';
  switch (focus) {
    case 'personal':
      return {
        focus: 'personal',
        showGalla: false,
        showSuppliers: false,
        showGstBills: false,
        showStock: false,
        showMandiCalculator: false,
        feedTitle: isHi ? 'पार्टियां' : 'Contacts',
        primarySegmentLabel: isHi ? 'पार्टियां' : 'Contacts',
        secondarySegmentLabel: null,
        gallaSegmentLabel: null,
        leftDockLabel: isHi ? 'नोट्स' : 'Notes',
        rightDockLabel: isHi ? 'एक्टिविटी' : 'Activity',
        lenaLabel: isHi ? 'लेने हैं' : 'Receivable',
        denaLabel: isHi ? 'देने हैं' : 'Payable',
      };
    case 'mandi':
      return {
        focus: 'mandi',
        showGalla: false,
        showSuppliers: true,
        showGstBills: false,
        showStock: false,
        showMandiCalculator: false,
        feedTitle: isHi ? 'खेती' : 'Agriculture',
        primarySegmentLabel: isHi ? 'खरीदार' : 'Buyers',
        secondarySegmentLabel: isHi ? 'डीलर' : 'Dealers',
        gallaSegmentLabel: null,
        leftDockLabel: isHi ? 'मजदूर' : 'Labour',
        rightDockLabel: isHi ? 'डीलर' : 'Dealers',
        lenaLabel: isHi ? 'लेने हैं' : 'You Will Get',
        denaLabel: isHi ? 'देने हैं' : 'You Will Give',
      };
    case 'wholesale':
      return {
        focus: 'wholesale',
        showGalla: true,
        showSuppliers: true,
        showGstBills: true,
        showStock: true,
        showMandiCalculator: false,
        feedTitle: isHi ? 'थोक' : 'Trade Ledger',
        primarySegmentLabel: isHi ? 'पार्टियां' : 'Parties',
        secondarySegmentLabel: isHi ? 'डीलर' : 'Suppliers',
        gallaSegmentLabel: isHi ? 'गल्ला' : 'Cashbook',
        leftDockLabel: isHi ? 'तकादा' : 'Overdue',
        rightDockLabel: isHi ? 'बिल' : 'Bills',
        lenaLabel: isHi ? 'लेने हैं' : 'Receivable',
        denaLabel: isHi ? 'देने हैं' : 'Payable',
      };
    case 'kirana':
    default:
      return {
        focus: 'kirana',
        showGalla: true,
        showSuppliers: true,
        showGstBills: true,
        showStock: true,
        showMandiCalculator: false,
        feedTitle: isHi ? 'दुकान' : 'Credit & Cashbook',
        primarySegmentLabel: isHi ? 'ग्राहक' : 'Customers',
        secondarySegmentLabel: isHi ? 'डीलर' : 'Suppliers',
        gallaSegmentLabel: isHi ? 'गल्ला' : 'Cashbook',
        leftDockLabel: isHi ? 'तकादा' : 'Overdue',
        rightDockLabel: isHi ? 'बिल' : 'Bills',
        lenaLabel: isHi ? 'लेने हैं' : 'Receivable',
        denaLabel: isHi ? 'देने हैं' : 'Payable',
      };
  }
}

/**
 * Filters a shop's unified account list by active persona mode.
 * Legacy/untagged accounts (`!personaContext`) remain visible across modes so zero data disappears;
 * toggled `showAll = true` exposes every record regardless of mode tag.
 */
export function filterAccountsByPersona<T extends { personaContext?: PersonaCategoryId }>(
  accounts: T[],
  activeFocus: PersonaCategoryId,
  showAll: boolean
): T[] {
  if (showAll) return accounts;
  return accounts.filter((acc) => !acc.personaContext || acc.personaContext === activeFocus);
}

export interface MandiAadatInput {
  boriCount: number;
  weightKg: number;
  ratePerQuintal: number;
  aadatPct: number;
}

export interface MandiAadatCalculation {
  grossAmount: number;
  aadatFee: number;
  netTotal: number;
  formattedNote: string;
}

/**
 * Pure deterministic Mandi / Vyapari Bori, Wazan & Aadat commission math.
 */
export function calculateMandiAadatTotals(input: MandiAadatInput): MandiAadatCalculation {
  const bori = Math.max(0, Math.round((Number(input.boriCount) || 0) * 100) / 100);
  const kg = Math.max(0, Math.round((Number(input.weightKg) || 0) * 100) / 100);
  const rate = Math.max(0, Math.round((Number(input.ratePerQuintal) || 0) * 100) / 100);
  const pct = Math.max(0, Math.min(25, Math.round((Number(input.aadatPct) || 0) * 100) / 100));

  const grossAmount = Math.round(((kg / 100) * rate) * 100) / 100;
  const aadatFee = Math.round((grossAmount * (pct / 100)) * 100) / 100;
  const netTotal = Math.round((grossAmount + aadatFee) * 100) / 100;

  const parts: string[] = [];
  if (bori > 0) parts.push(`${bori} Bori`);
  if (kg > 0) parts.push(`${kg}kg`);
  if (rate > 0) parts.push(`@ ₹${rate.toLocaleString('en-IN')}/qtl`);
  if (pct > 0) parts.push(`+${pct}% Aadat`);

  return {
    grossAmount,
    aadatFee,
    netTotal,
    formattedNote: parts.join(' · ') || 'Mandi Lot',
  };
}
