import type { PersonaCategoryId } from './persona';
import type { LanguageCode } from './types';

export const UCRED_LOGO_PATH = '/brand/ucred-mark.webp';

export interface LanguageOption {
  code: 'en' | 'hi';
  nativeName: string;
  englishName: string;
  tintLight: string;
  tintDark: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', tintLight: '#FDE8EA', tintDark: 'rgba(220, 38, 38, 0.16)' },
  { code: 'hi', nativeName: 'हिंदी', englishName: 'Hindi', tintLight: '#E7F2FD', tintDark: 'rgba(37, 99, 235, 0.16)' },
];

export function normalizeLanguageCode(lang?: string | null): 'en' | 'hi' {
  return lang === 'hi' ? 'hi' : 'en';
}

export interface UIStrings {
  appName: string;
  selectLanguage: string;
  enterMobileTitle: string;
  mobileLabel: string;
  agreePrefix: string;
  sendOtp: string;
  verificationSuccess: string;
  welcomeFamily: string;
  welcomeSub: string;
  startBtn: string;
  setupBusiness: string;
  businessPrompt: string;
  businessSub: string;
  skip: string;
  tabLedger: string;
  tabCollection: string;
  tabBills: string;
  tabMore: string;
  customer: string;
  supplier: string;
  dueToday: string;
  pendingDue: string;
  upcomingDue: string;
  defaulters: string;
  netBalance: string;
  youGet: string;
  youPay: string;
  accounts: string;
  addCustomer: string;
  addSupplier: string;
  oneClickVasooli: string;
  voiceEntry: string;
  received: string;
  given: string;
  due: string;
  advance: string;
  settled: string;
  settings: string;
  sendWhatsapp: string;
  callNow: string;
}

const EN_STRINGS: UIStrings = {
  appName: 'Ucred',
  selectLanguage: 'Language',
  enterMobileTitle: 'Verify Mobile',
  mobileLabel: 'Mobile Number',
  agreePrefix: 'I agree to our',
  sendOtp: 'Send OTP',
  verificationSuccess: 'Verified',
  welcomeFamily: 'Welcome to Ucred',
  welcomeSub: 'Fast ledger, interest book & farm account',
  startBtn: 'Create Profile',
  setupBusiness: 'Setup Profile',
  businessPrompt: 'Enter name',
  businessSub: 'Shown on slips and reminders.',
  skip: 'Skip',
  tabLedger: 'Home',
  tabCollection: 'Overdue',
  tabBills: 'Bills',
  tabMore: 'Settings',
  customer: 'Customer',
  supplier: 'Supplier',
  dueToday: 'Due Today',
  pendingDue: 'Pending',
  upcomingDue: 'Upcoming',
  defaulters: 'Overdue',
  netBalance: 'Net Balance',
  youGet: 'Receivable',
  youPay: 'Payable',
  accounts: 'Parties',
  addCustomer: 'Add Party',
  addSupplier: 'Add Dealer',
  oneClickVasooli: 'Overdue',
  voiceEntry: 'Speak',
  received: 'Received',
  given: 'Credit',
  due: 'Due',
  advance: 'Advance',
  settled: 'Settled',
  settings: 'Settings',
  sendWhatsapp: 'Remind',
  callNow: 'Call',
};

const HI_STRINGS: UIStrings = {
  appName: 'Ucred',
  selectLanguage: 'भाषा',
  enterMobileTitle: 'मोबाइल नंबर',
  mobileLabel: 'मोबाइल नंबर',
  agreePrefix: 'शर्तें मान्य',
  sendOtp: 'OTP भेजें',
  verificationSuccess: 'सत्यापित',
  welcomeFamily: 'Ucred में स्वागत है',
  welcomeSub: 'आसान खाता, ब्याज और खेती हिसाब',
  startBtn: 'शुरू करें',
  setupBusiness: 'प्रोफाइल',
  businessPrompt: 'नाम लिखें',
  businessSub: 'पर्ची और रिमाइंडर पर दिखेगा।',
  skip: 'छोड़ें',
  tabLedger: 'होम',
  tabCollection: 'तकादा',
  tabBills: 'बिल',
  tabMore: 'सेटिंग',
  customer: 'पार्टी',
  supplier: 'डीलर',
  dueToday: 'आज देय',
  pendingDue: 'बाकी',
  upcomingDue: 'आने वाला',
  defaulters: 'बकाया',
  netBalance: 'कुल हिसाब',
  youGet: 'लेने हैं',
  youPay: 'देने हैं',
  accounts: 'पार्टियां',
  addCustomer: 'पार्टी जोड़ें',
  addSupplier: 'डीलर जोड़ें',
  oneClickVasooli: 'तकादा',
  voiceEntry: 'बोलें',
  received: 'जमा',
  given: 'उधार',
  due: 'बाकी',
  advance: 'जमा',
  settled: 'बराबर',
  settings: 'सेटिंग',
  sendWhatsapp: 'रिमाइंडर',
  callNow: 'कॉल',
};

export function getUIStrings(lang: LanguageCode): UIStrings {
  return normalizeLanguageCode(lang) === 'hi' ? HI_STRINGS : EN_STRINGS;
}

export interface AppCopy {
  isHindi: boolean;
  // Navigation & Dock
  home: string;
  interest: string;
  labour: string;
  bills: string;
  dealers: string;
  overdue: string;
  notes: string;
  activity: string;
  settings: string;
  speak: string;
  summary: string;
  contacts: string;
  buyers: string;
  // Core Ledger Terms
  credit: string;
  received: string;
  youGave: string;
  youGot: string;
  receivable: string;
  payable: string;
  netBalance: string;
  due: string;
  advance: string;
  settled: string;
  listen: string;
  call: string;
  remind: string;
  save: string;
  cancel: string;
  deleteLabel: string;
  confirm: string;
  edit: string;
  add: string;
  search: string;
  all: string;
  today: string;
  yesterday: string;
  on: string;
  off: string;
  // Workspaces
  workspaces: string;
  personal: string;
  agriculture: string;
  store: string;
  wholesale: string;
  comingSoon: string;
  defaultTag: string;
  optionalTag: string;
  // Settings & Backup (Zero Jargon)
  languageLabel: string;
  themeLabel: string;
  light: string;
  dark: string;
  soundsHaptics: string;
  security: string;
  appLock: string;
  privacyCurtain: string;
  dataSection: string;
  backupSection: string;
  backupNow: string;
  restoreNow: string;
  continueWithGoogle: string;
  backupActive: string;
  savedOnPhoneHint: string;
  automaticBackupActive: string;
  helpSection: string;
  dangerZone: string;
  upiMobile: string;
  profile: string;
  farmProfile: string;
  shopProfile: string;
  sunlightMode: string;
  exportCsv: string;
  exportJson: string;
  importJson: string;
  signOut: string;
  close: string;
  galla: string;
  given: string;
  backup: string;
}

const EN_COPY: AppCopy = {
  isHindi: false,
  home: 'Home',
  interest: 'Interest',
  labour: 'Labour',
  bills: 'Bills',
  dealers: 'Dealers',
  overdue: 'Overdue',
  notes: 'Notes',
  activity: 'Activity',
  settings: 'Settings',
  speak: 'Speak',
  summary: 'Summary',
  contacts: 'Contacts',
  buyers: 'Buyers',
  credit: 'Credit',
  received: 'Received',
  youGave: 'You Gave ₹',
  youGot: 'You Got ₹',
  receivable: 'Receivable',
  payable: 'Payable',
  netBalance: 'Net Balance',
  due: 'Due',
  advance: 'Advance',
  settled: 'Settled',
  listen: 'Listen',
  call: 'Call',
  remind: 'Remind',
  save: 'Save',
  cancel: 'Cancel',
  deleteLabel: 'Delete',
  confirm: 'Confirm',
  edit: 'Edit',
  add: 'Add',
  search: 'Search',
  all: 'All',
  today: 'Today',
  yesterday: 'Yesterday',
  on: 'On',
  off: 'Off',
  workspaces: 'Workspaces',
  personal: 'Personal',
  agriculture: 'Agriculture',
  store: 'Store',
  wholesale: 'Wholesale',
  comingSoon: 'Coming Soon',
  defaultTag: 'Default',
  optionalTag: 'Optional',
  languageLabel: 'Language',
  themeLabel: 'Theme',
  light: 'Light',
  dark: 'Dark',
  soundsHaptics: 'Sounds & Haptics',
  security: 'Security',
  appLock: 'App Lock',
  privacyCurtain: 'Privacy Curtain',
  dataSection: 'Data',
  backupSection: 'Backup',
  backupNow: 'Back Up Now',
  restoreNow: 'Restore Backup',
  continueWithGoogle: 'Continue with Google',
  backupActive: 'Backup Active',
  savedOnPhoneHint: 'Saved on phone · Tap to turn on Backup',
  automaticBackupActive: 'Automatic backup active',
  helpSection: 'Help',
  dangerZone: 'Danger Zone',
  upiMobile: 'UPI QR & Mobile',
  profile: 'Profile',
  farmProfile: 'Farm Profile',
  shopProfile: 'Shop Profile',
  sunlightMode: 'Sunlight Mode',
  exportCsv: 'Export CSV',
  exportJson: 'Export Backup File',
  importJson: 'Import Backup File',
  signOut: 'Sign Out',
  close: 'Close',
  galla: 'Cash Drawer',
  given: 'Credit',
  backup: 'Backup',
};

const HI_COPY: AppCopy = {
  isHindi: true,
  home: 'होम',
  interest: 'ब्याज',
  labour: 'मजदूर',
  bills: 'बिल',
  dealers: 'डीलर',
  overdue: 'तकादा',
  notes: 'नोट्स',
  activity: 'गतिविधि',
  settings: 'सेटिंग',
  speak: 'बोलें',
  summary: 'रिपोर्ट',
  contacts: 'पार्टियां',
  buyers: 'खरीदार',
  credit: 'उधार',
  received: 'जमा',
  youGave: 'उधार ₹',
  youGot: 'जमा ₹',
  receivable: 'लेने हैं',
  payable: 'देने हैं',
  netBalance: 'कुल हिसाब',
  due: 'बाकी',
  advance: 'अग्रिम',
  settled: 'बराबर',
  listen: 'सुनें',
  call: 'कॉल',
  remind: 'तकादा',
  save: 'सेव करें',
  cancel: 'रद्द करें',
  deleteLabel: 'हटाएं',
  confirm: 'पक्का करें',
  edit: 'बदलें',
  add: 'जोड़ें',
  search: 'खोजें',
  all: 'सभी',
  today: 'आज',
  yesterday: 'कल',
  on: 'चालू',
  off: 'बंद',
  workspaces: 'मोड',
  personal: 'पर्सनल',
  agriculture: 'खेती',
  store: 'दुकान',
  wholesale: 'थोक',
  comingSoon: 'जल्द आ रहा है',
  defaultTag: 'डिफ़ॉल्ट',
  optionalTag: 'वैकल्पिक',
  languageLabel: 'भाषा',
  themeLabel: 'थीम',
  light: 'लाइट',
  dark: 'डार्क',
  soundsHaptics: 'साउंड',
  security: 'सुरक्षा',
  appLock: 'ऐप लॉक',
  privacyCurtain: 'प्राइवेसी',
  dataSection: 'डेटा',
  backupSection: 'बैकअप',
  backupNow: 'अभी बैकअप लें',
  restoreNow: 'बैकअप वापस लाएं',
  continueWithGoogle: 'Gmail से जुड़ें',
  backupActive: 'बैकअप चालू',
  savedOnPhoneHint: 'फोन में सेव · बैकअप चालू करें',
  automaticBackupActive: 'सुरक्षित बैकअप चालू',
  helpSection: 'मदद',
  dangerZone: 'रिसेट',
  upiMobile: 'UPI व मोबाइल',
  profile: 'प्रोफाइल',
  farmProfile: 'खेत प्रोफाइल',
  shopProfile: 'दुकान प्रोफाइल',
  sunlightMode: 'धूप मोड',
  exportCsv: 'CSV रिपोर्ट',
  exportJson: 'बैकअप फ़ाइल सेव',
  importJson: 'बैकअप फ़ाइल खोलें',
  signOut: 'लॉग आउट',
  close: 'बंद करें',
  galla: 'गल्ला',
  given: 'उधार',
  backup: 'बैकअप',
};

export function getAppCopy(lang?: LanguageCode | null): AppCopy {
  return normalizeLanguageCode(lang) === 'hi' ? HI_COPY : EN_COPY;
}

export function localizeWorkspaceLabel(id: PersonaCategoryId, lang?: LanguageCode | null): string {
  const hi = normalizeLanguageCode(lang) === 'hi';
  switch (id) {
    case 'personal':
      return hi ? 'पर्सनल' : 'Personal';
    case 'mandi':
      return hi ? 'खेती' : 'Agriculture';
    case 'kirana':
      return hi ? 'दुकान' : 'Store';
    case 'wholesale':
      return hi ? 'थोक' : 'Wholesale';
  }
}

export function localizeWorkspaceSubtitle(id: PersonaCategoryId, lang?: LanguageCode | null): string {
  const hi = normalizeLanguageCode(lang) === 'hi';
  switch (id) {
    case 'personal':
      return hi ? 'दोस्त, किराया और खर्च' : 'Friends, rent, and daily expenses';
    case 'mandi':
      return hi ? 'फसल, मजदूर और मुनाफा' : 'Crops, labour, inputs & harvest profit';
    case 'kirana':
      return hi ? 'उधार, बिल और गल्ला' : 'Customer credit, bills, and cashbook';
    case 'wholesale':
      return hi ? 'थोक बिल और स्टॉक' : 'Bulk invoices, stock, and collections';
  }
}

const AVATAR_COLORS = [
  '#1E3A8A',
  '#334155',
  '#15803D',
  '#2563EB',
  '#D97706',
  '#DC2626',
  '#0E7490',
];

export function getAvatarColor(name: string): string {
  const s = String(name || 'A');
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    sum += s.charCodeAt(i);
  }
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

export const MAX_SAFE_MONEY_AMOUNT = 9_999_999_999_999;

/**
 * Sanitizes any numeric input string from forms: removes 'e'/'E'/signs,
 * clamps integer digits cleanly, and limits fractional decimals.
 */
export function sanitizeAmountInput(
  raw: string,
  maxIntegerDigits = 12,
  maxDecimals = 2
): string {
  const cleaned = String(raw || '').replace(/[^\d.]/g, '');
  if (!cleaned) return '';
  const firstDot = cleaned.indexOf('.');
  const rawInt = (firstDot >= 0 ? cleaned.slice(0, firstDot) : cleaned).replace(/^0+(?=\d)/, '');
  const intPart = rawInt.slice(0, Math.max(1, maxIntegerDigits));
  if (firstDot < 0 || maxDecimals <= 0) return intPart;
  const decPart = cleaned
    .slice(firstDot + 1)
    .replace(/\./g, '')
    .slice(0, maxDecimals);
  return `${intPart || '0'}.${decPart}`;
}

export function blockNonNumericKeys(e: { key: string; preventDefault: () => void }): void {
  if (e.key === 'e' || e.key === 'E' || e.key === '+' || e.key === '-') {
    e.preventDefault();
  }
}

export function sanitizeMoneyAmount(num: unknown, fallback = 0): number {
  const n = typeof num === 'number' ? num : Number(num);
  if (!Number.isFinite(n)) return fallback;
  return n;
}

function expandPositiveToDecimalParts(absNum: number): { intDigits: string; fracDigits: string } {
  if (!Number.isFinite(absNum) || absNum <= 0) {
    return { intDigits: '0', fracDigits: '' };
  }
  const raw = absNum.toString().toLowerCase();
  if (!raw.includes('e')) {
    const [intPart = '0', fracPart = ''] = raw.split('.');
    return {
      intDigits: intPart.replace(/^0+(?=\d)/, '') || '0',
      fracDigits: fracPart,
    };
  }
  const [mantissa = '0', expRaw = '0'] = raw.split('e');
  const exp = Number.parseInt(expRaw, 10) || 0;
  const [mInt = '0', mFrac = ''] = mantissa.split('.');
  const digits = `${mInt}${mFrac}`.replace(/^0+/, '') || '0';
  if (digits === '0') return { intDigits: '0', fracDigits: '' };
  const decimalPos = mInt.length + exp;
  if (decimalPos <= 0) {
    return {
      intDigits: '0',
      fracDigits: `${'0'.repeat(Math.abs(decimalPos))}${digits}`,
    };
  }
  if (decimalPos >= digits.length) {
    return {
      intDigits: `${digits}${'0'.repeat(decimalPos - digits.length)}`,
      fracDigits: '',
    };
  }
  return {
    intDigits: digits.slice(0, decimalPos) || '0',
    fracDigits: digits.slice(decimalPos),
  };
}

export function groupIndianDigits(intDigits: string): string {
  const clean = intDigits.replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0';
  if (clean.length <= 3) return clean;
  const lastThree = clean.slice(-3);
  const rest = clean.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}`;
}

function formatDividedPowerOfTen(absNum: number, zeros: number, maxDecimals: number): string {
  const { intDigits, fracDigits } = expandPositiveToDecimalParts(absNum);
  const totalIntLen = intDigits.length;
  let shiftedInt = '0';
  let shiftedFrac = '';
  if (totalIntLen > zeros) {
    const splitAt = totalIntLen - zeros;
    shiftedInt = intDigits.slice(0, splitAt);
    shiftedFrac = `${intDigits.slice(splitAt)}${fracDigits}`;
  } else {
    shiftedInt = '0';
    shiftedFrac = `${'0'.repeat(zeros - totalIntLen)}${intDigits}${fracDigits}`;
  }
  if (maxDecimals <= 0) {
    let outInt = shiftedInt;
    if (shiftedFrac.length > 0 && shiftedFrac[0] >= '5') {
      const arr = outInt.split('').map(Number);
      let carry = 1;
      for (let i = arr.length - 1; i >= 0 && carry > 0; i--) {
        const s = arr[i] + carry;
        arr[i] = s % 10;
        carry = Math.floor(s / 10);
      }
      if (carry > 0) arr.unshift(carry);
      outInt = arr.join('');
    }
    return groupIndianDigits(outInt);
  }
  const takenFrac = shiftedFrac.slice(0, maxDecimals).padEnd(maxDecimals, '0');
  const nextDigit = shiftedFrac[maxDecimals] || '0';
  if (nextDigit >= '5') {
    const combined = `${shiftedInt}${takenFrac}`.split('').map(Number);
    let carry = 1;
    for (let i = combined.length - 1; i >= 0 && carry > 0; i--) {
      const s = combined[i] + carry;
      combined[i] = s % 10;
      carry = Math.floor(s / 10);
    }
    if (carry > 0) combined.unshift(carry);
    const fullStr = combined.join('');
    const finalInt = fullStr.slice(0, fullStr.length - maxDecimals) || '0';
    const finalFrac = fullStr.slice(fullStr.length - maxDecimals).replace(/0+$/, '');
    return finalFrac ? `${groupIndianDigits(finalInt)}.${finalFrac}` : groupIndianDigits(finalInt);
  }
  const trimmedFrac = takenFrac.replace(/0+$/, '');
  return trimmedFrac ? `${groupIndianDigits(shiftedInt)}.${trimmedFrac}` : groupIndianDigits(shiftedInt);
}

/**
 * Exact non-abbreviated Indian Rupee formatting without scientific notation (never emits 6e+11 or NaN).
 */
export function formatExactINR(num: number, maxDecimals = 2, withSymbol = true): string {
  const raw = Number(num);
  if (!Number.isFinite(raw)) return withSymbol ? '₹0' : '0';
  if (Math.abs(raw) < 0.005) return withSymbol ? '₹0' : '0';
  const sign = raw < 0 ? '-' : '';
  const abs = Math.abs(raw);
  const body = formatDividedPowerOfTen(abs, 0, Math.max(0, Math.min(2, maxDecimals)));
  if (body === '0') return withSymbol ? '₹0' : '0';
  return `${sign}${withSymbol ? '₹' : ''}${body}`;
}

export function formatINR(num: number): string {
  const raw = Number(num);
  if (!Number.isFinite(raw)) return '₹0';
  const abs = Math.abs(raw);
  if (abs < 0.5) return '₹0';
  const sign = raw < 0 ? '-₹' : '₹';
  if (abs >= 100_000_000_000) {
    return `${sign}${formatDividedPowerOfTen(abs, 7, 0)}Cr`;
  }
  if (abs >= 10_000_000) {
    return `${sign}${formatDividedPowerOfTen(abs, 7, 2)}Cr`;
  }
  const rounded = Math.round(abs);
  return `${sign}${groupIndianDigits(String(rounded))}`;
}

export function formatINRCompact(num: number): string {
  const raw = Number(num);
  if (!Number.isFinite(raw)) return '₹0';
  const abs = Math.abs(raw);
  if (abs < 0.5) return '₹0';
  const sign = raw < 0 ? '-₹' : '₹';
  if (abs >= 100_000_000_000) {
    return `${sign}${formatDividedPowerOfTen(abs, 7, 0)}Cr`;
  }
  if (abs >= 10_000_000) {
    return `${sign}${formatDividedPowerOfTen(abs, 7, 2)}Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}${formatDividedPowerOfTen(abs, 5, 2)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}${formatDividedPowerOfTen(abs, 3, 1)}K`;
  }
  return formatINR(raw);
}

export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return (
      d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
      ' · ' +
      d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    );
  } catch {
    return iso;
  }
}

export function formatTimeOnly(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatDateHeading(iso: string, language: LanguageCode = 'en'): string {
  const isHi = normalizeLanguageCode(language) === 'hi';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return isHi ? 'हालिया' : 'Recent';
    const today = new Date();
    const yest = new Date();
    yest.setDate(today.getDate() - 1);
    const sameDay = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
    if (sameDay(d, today)) return isHi ? 'आज' : 'Today';
    if (sameDay(d, yest)) return isHi ? 'कल' : 'Yesterday';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return isHi ? 'हालिया' : 'Recent';
  }
}

export function buildUpiUri(upiId: string, shopName: string, amount?: number): string {
  const cleanPa = upiId.trim();
  if (!cleanPa) return '';
  const params = new URLSearchParams({
    pa: cleanPa,
    pn: (shopName || 'Ucred').slice(0, 40),
    cu: 'INR',
  });
  if (amount && amount > 0) {
    params.set('am', String(Math.round(amount * 100) / 100));
  }
  return `upi://pay?${params.toString()}`;
}

export type ReminderTone = 'friendly' | 'gentle' | 'firm';

export function buildTieredReminderMessage(params: {
  customerName: string;
  amount: number;
  shopName: string;
  upiId?: string;
  tone?: ReminderTone;
  language: LanguageCode;
  includeReplyAck?: boolean;
}): string {
  const amtText = formatINR(Math.abs(params.amount));
  const tone: ReminderTone = params.tone || 'gentle';
  const isHi = normalizeLanguageCode(params.language) === 'hi';
  const upiLink = params.upiId
    ? `\nUPI (${params.upiId}): ${buildUpiUri(params.upiId, params.shopName, Math.abs(params.amount))}`
    : '';
  const ackPrompt = params.includeReplyAck
    ? isHi
      ? '\n\nकृपया हिसाब सही होने पर इस मैसेज का जवाब "ठीक है" या "स्वीकार है" लिखकर दें।'
      : '\n\nPlease reply "OK" to confirm this balance.'
    : '';

  if (isHi) {
    if (tone === 'friendly') {
      return `नमस्ते ${params.customerName} जी 🙏, ${params.shopName} की तरफ से स्नेहपूर्ण याद: आपका कुल ${amtText} बाकी है। सुविधा अनुसार जमा करें। धन्यवाद!${upiLink}${ackPrompt}`;
    }
    if (tone === 'firm') {
      return `आवश्यक सूचना (${params.shopName}): ${params.customerName} जी, आपका ${amtText} बकाया काफी समय से लंबित है। कृपया जल्द से जल्द भुगतान करें अन्यथा खाता बंद/आगे की कार्यवाही की जाएगी।${upiLink}${ackPrompt}`;
    }
    return `नमस्ते ${params.customerName} जी, ${params.shopName} पर आपका ${amtText} बाकी है। कृपया समय पर भुगतान करें। धन्यवाद!${upiLink}${ackPrompt}`;
  }

  if (tone === 'friendly') {
    return `Hi ${params.customerName}, warm reminder from ${params.shopName}: your balance is ${amtText}. Kindly pay when convenient. Thanks!${upiLink}${ackPrompt}`;
  }
  if (tone === 'firm') {
    return `FINAL REMINDER (${params.shopName}): Dear ${params.customerName}, ${amtText} is overdue on your account. Kindly settle immediately to avoid escalation or hold on credit.${upiLink}${ackPrompt}`;
  }
  return `Hello ${params.customerName}, a payment of ${amtText} is pending at ${params.shopName}. Kindly settle at your convenience. Thank you!${upiLink}${ackPrompt}`;
}

export function buildReminderMessage(params: {
  customerName: string;
  amount: number;
  shopName: string;
  upiId?: string;
  language: LanguageCode;
}): string {
  return buildTieredReminderMessage({ ...params, tone: 'gentle' });
}

export function buildSmsUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  const cleanPhone =
    digits.length === 10
      ? `+91${digits}`
      : digits.length === 12 && digits.startsWith('91')
        ? `+${digits}`
        : digits;
  const sep = '?';
  return cleanPhone
    ? `sms:${cleanPhone}${sep}body=${encodeURIComponent(text)}`
    : `sms:${sep}body=${encodeURIComponent(text)}`;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const rawDigits = phone.replace(/\D/g, '');
  const stripped = rawDigits.replace(/^0+/, '');
  const cleanPhone =
    stripped.length === 10
      ? `91${stripped}`
      : stripped.length === 12 && stripped.startsWith('91')
        ? stripped
        : stripped;
  const encoded = encodeURIComponent(text);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildTransactionSlipMessage(params: {
  customerName: string;
  direction: 'given' | 'received';
  amount: number;
  newBalance: number;
  shopName: string;
  upiId?: string;
  language: LanguageCode;
}): string {
  const txAmt = formatINR(params.amount);
  const absBal = formatINR(Math.abs(params.newBalance));
  const balStatus =
    params.newBalance > 0 ? 'Due' : params.newBalance < 0 ? 'Advance' : 'Settled';
  const upiLine =
    params.upiId && params.newBalance > 0
      ? `\nUPI (${params.upiId}): ${buildUpiUri(params.upiId, params.shopName, params.newBalance)}`
      : '';

  if (normalizeLanguageCode(params.language) === 'hi') {
    const action = params.direction === 'given' ? `${txAmt} उधार` : `${txAmt} जमा`;
    return `${params.shopName} पर्ची:\n${params.customerName} जी · ${action}\nकुल बाकी: ${absBal} (${params.newBalance > 0 ? 'बाकी' : params.newBalance < 0 ? 'अग्रिम' : 'बराबर'})${upiLine}`;
  }
  const action = params.direction === 'given' ? `${txAmt} Credit added` : `${txAmt} Payment received`;
  return `${params.shopName} Receipt:\n${params.customerName}, ${action}.\nUpdated Balance: ${absBal} ${balStatus}${upiLine}`;
}

export function buildDailyMunimScript(params: {
  givenToday: number;
  receivedToday: number;
  overdueCount: number;
  lowStockCount: number;
  shopName: string;
  language: LanguageCode;
  gallaCash?: number;
}): string {
  const net = params.receivedToday - params.givenToday;
  const given = Math.round(params.givenToday);
  const rec = Math.round(params.receivedToday);
  const netAbs = Math.round(Math.abs(net));
  const isHi = normalizeLanguageCode(params.language) === 'hi';

  const gallaNote =
    params.gallaCash !== undefined
      ? isHi
        ? ` गल्ले में ${Math.round(params.gallaCash)} रुपये हैं।`
        : ` Cash drawer balance is ${Math.round(params.gallaCash)} rupees.`
      : '';

  if (isHi) {
    return `${params.shopName} आज का हिसाब। उधार ${given} रुपये, जमा ${rec} रुपये, कुल ${net >= 0 ? 'प्लस' : 'माइनस'} ${netAbs} रुपये।${gallaNote} ${params.overdueCount} पार्टियों पर तकादा बाकी है।`;
  }
  return `${params.shopName} daily summary. Credit given ${given} rupees, received ${rec} rupees, net ${net >= 0 ? 'plus' : 'minus'} ${netAbs} rupees.${gallaNote} ${params.overdueCount} overdue.`;
}

export function speakHinglish(text: string, lang: LanguageCode = 'hi'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = normalizeLanguageCode(lang) === 'en' ? 'en-IN' : 'hi-IN';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors on unsupported browsers
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore stop errors
  }
}

export async function compressImageToDataUrl(
  file: File,
  options?: { maxSide?: number; maxBytes?: number }
): Promise<string> {
  const maxSide = options?.maxSide ?? 720;
  const maxBytes = options?.maxBytes ?? 145000;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const out = canvas.toDataURL('image/jpeg', 0.72);
        resolve(out.length <= maxBytes ? out : canvas.toDataURL('image/jpeg', 0.45));
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/** Local timezone YYYY-MM-DD (prevents UTC midnight off-by-one bug in IST +05:30). */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function sha256Salted(saltPrefix: string, pin: string, uid: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${saltPrefix}:${uid}:${pin}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sha256:${hex}`;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

async function pbkdf2PinHash(pin: string, uid: string, saltHex: string, iterations = 100_000): Promise<string> {
  const subtle = globalThis.crypto.subtle;
  const baseKey = await subtle.importKey(
    'raw',
    new TextEncoder().encode(`ucred:pin:${uid}:${pin}`),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const saltBuf = new Uint8Array(saltBytes.byteLength);
  saltBuf.set(saltBytes);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBuf.buffer, iterations, hash: 'SHA-256' },
    baseKey,
    256
  );
  return `pbkdf2:${iterations}:${saltHex}:${bytesToHex(new Uint8Array(bits))}`;
}

/** Salted PBKDF2-SHA256 hash for App Lock PIN scoped to UID. */
export async function hashPinForUid(pin: string, uid: string): Promise<string> {
  const cleanPin = pin.trim();
  if (!cleanPin) return '';
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    return cleanPin;
  }
  const salt = new Uint8Array(12);
  globalThis.crypto.getRandomValues(salt);
  return pbkdf2PinHash(cleanPin, uid, bytesToHex(salt), 100_000);
}

/** Verify entered PIN against stored PBKDF2 or legacy salted SHA-256 hash. */
export async function verifyStoredPin(
  enteredPin: string,
  storedPin: string,
  uid: string
): Promise<boolean> {
  if (!storedPin) return true;
  const cleanPin = enteredPin.trim();
  if (storedPin.startsWith('pbkdf2:') && typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const parts = storedPin.split(':');
    if (parts.length !== 4) return false;
    const iterations = Math.max(10_000, Math.min(300_000, Number(parts[1]) || 100_000));
    const saltHex = parts[2];
    const derived = await pbkdf2PinHash(cleanPin, uid, saltHex, iterations);
    return derived === storedPin;
  }
  if (storedPin.startsWith('sha256:') && typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const ucredHash = await sha256Salted('ucred', cleanPin, uid);
    if (ucredHash === storedPin) return true;
    const legacyHash = await sha256Salted('bolbahi', cleanPin, uid);
    return legacyHash === storedPin;
  }
  return cleanPin === storedPin;
}

export function isValidUpiId(upi: string): boolean {
  const clean = upi.trim();
  if (!clean) return true;
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(clean);
}

const GSTIN_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function computeGstinCheckDigit(gst14: string): string | null {
  const prefix = gst14.trim().toUpperCase();
  if (prefix.length !== 14) return null;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const codePoint = GSTIN_ALPHABET.indexOf(prefix[i]);
    if (codePoint === -1) return null;
    const factor = i % 2 === 0 ? 1 : 2;
    const product = codePoint * factor;
    const weighted = Math.floor(product / 36) + (product % 36);
    sum += weighted;
  }
  const remainder = sum % 36;
  const checkCodePoint = (36 - remainder) % 36;
  return GSTIN_ALPHABET[checkCodePoint] || null;
}

export function verifyGstinChecksum(gst: string): {
  validFormat: boolean;
  validState: boolean;
  validChecksum: boolean;
  message: string;
} {
  const clean = gst.trim().toUpperCase();
  if (!clean) {
    return { validFormat: true, validState: true, validChecksum: true, message: '' };
  }
  const formatOk = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(clean);
  if (!formatOk) {
    return {
      validFormat: false,
      validState: false,
      validChecksum: false,
      message: 'GSTIN must be 15 characters (e.g. 27AABCU9603R1ZM).',
    };
  }
  const stateNum = Number.parseInt(clean.slice(0, 2), 10);
  const validState = (stateNum >= 1 && stateNum <= 38) || stateNum === 97 || stateNum === 99;
  if (!validState) {
    return {
      validFormat: true,
      validState: false,
      validChecksum: false,
      message: `Invalid state code "${clean.slice(0, 2)}" in GSTIN.`,
    };
  }
  const expected = computeGstinCheckDigit(clean.slice(0, 14));
  const validChecksum = expected !== null && expected === clean[14];
  return {
    validFormat: true,
    validState: true,
    validChecksum,
    message: validChecksum ? 'Valid 15-digit GSTIN' : `Check digit mismatch (expected "${expected || '?'}").`,
  };
}

export function isValidGstNumber(gst: string): boolean {
  const clean = gst.trim().toUpperCase();
  if (!clean) return true;
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(clean)) return false;
  const stateNum = Number.parseInt(clean.slice(0, 2), 10);
  return (stateNum >= 1 && stateNum <= 38) || stateNum === 97 || stateNum === 99;
}

export function splitCgstSgst(totalGst: number): { cgst: number; sgst: number } {
  const total = Math.max(0, Math.round((Number(totalGst) || 0) * 100) / 100);
  const cgst = Math.round((total / 2) * 100) / 100;
  const sgst = Math.round((total - cgst) * 100) / 100;
  return { cgst, sgst };
}

export function isValidIndianMobile(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return true;
  return /^(?:91)?[6-9]\d{9}$/.test(digits);
}

export function buildBillShareMessage(params: {
  docType: 'bill' | 'quote';
  billNumber: string;
  shopName: string;
  customerName: string;
  totalAmount: number;
  billDate: string;
  paymentStatus?: 'paid' | 'unpaid' | 'partial';
  upiId?: string;
  language?: LanguageCode;
  items: Array<{ name: string; qty: number; rate: number }>;
}): string {
  const isHi = normalizeLanguageCode(params.language) === 'hi';
  const heading = isHi
    ? params.docType === 'quote'
      ? 'अनुमानित बिल'
      : 'बिल / रसीद'
    : params.docType === 'quote'
      ? 'Quotation / Estimate'
      : 'Tax Bill / Invoice';
  const lines = params.items
    .slice(0, 8)
    .map((i) => `• ${i.name} (${i.qty} x ${formatINR(i.rate)}) = ${formatINR(i.qty * i.rate)}`)
    .join('\n');
  const statusLine =
    params.docType === 'bill' && params.paymentStatus
      ? isHi
        ? `\nस्थिति: ${params.paymentStatus === 'paid' ? 'चुकता' : 'बाकी'}`
        : `\nStatus: ${params.paymentStatus === 'paid' ? 'Paid' : 'Pending'}`
      : '';
  const upiLine =
    params.upiId && params.paymentStatus !== 'paid' && params.totalAmount > 0
      ? `\nUPI (${params.upiId}): ${buildUpiUri(params.upiId, params.shopName, params.totalAmount)}`
      : '';
  if (isHi) {
    return `${params.shopName} — ${heading} #${params.billNumber}\nतारीख: ${params.billDate}\nग्राहक: ${params.customerName}\n\n${lines}\n\nकुल: ${formatINR(params.totalAmount)}${statusLine}${upiLine}\nधन्यवाद!`;
  }
  return `${params.shopName} — ${heading} #${params.billNumber}\nDate: ${params.billDate}\nCustomer: ${params.customerName}\n\n${lines}\n\nTotal: ${formatINR(params.totalAmount)}${statusLine}${upiLine}\nThank you!`;
}

/** Mask email addresses and phone numbers before displaying in UI or screenshots. */
export function maskContactIdentifier(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) {
    const [local, domain] = clean.split('@');
    if (!domain) return '••••';
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}••••@${domain}`;
  }
  const digits = clean.replace(/\D/g, '');
  if (digits.length >= 6) {
    return `••••••${digits.slice(-4)}`;
  }
  return clean;
}

/** Format last backup ISO timestamp cleanly (e.g. "Today 4:10 PM" / "आज 4:10 PM"). */
export function formatLastBackupLabel(
  iso: string | null | undefined,
  nowMs = Date.now(),
  language: LanguageCode = 'en'
): string {
  const isHi = normalizeLanguageCode(language) === 'hi';
  const emptyText = isHi ? 'बैकअप: अभी नहीं' : 'Backup: Not yet';
  if (!iso) return emptyText;
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return emptyText;
    const now = new Date(nowMs);
    const yest = new Date(nowMs);
    yest.setDate(now.getDate() - 1);
    const sameDay = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
    const timeStr = d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    if (sameDay(d, now)) return isHi ? `बैकअप: आज ${timeStr}` : `Backup: Today ${timeStr}`;
    if (sameDay(d, yest)) return isHi ? `बैकअप: कल ${timeStr}` : `Backup: Yesterday ${timeStr}`;
    const dateStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return isHi ? `बैकअप: ${dateStr}, ${timeStr}` : `Backup: ${dateStr}, ${timeStr}`;
  } catch {
    return emptyText;
  }
}
