export type ParsedTxType = 'credit' | 'debit';

export interface ParsedHinglishEntry {
  name: string;
  amount: number;
  grossAmount?: number;
  discountPct?: number;
  discountAmount?: number;
  type: ParsedTxType;
  note?: string;
  raw: string;
}

export interface ParsedInterestLoan {
  personName: string;
  principal: number;
  ratePct: number;
  ratePeriod: 'month' | 'year';
  direction: 'given' | 'taken';
  raw: string;
}

export type AgriVoiceCategory =
  | 'fertilizer'
  | 'pesticide'
  | 'seeds'
  | 'tractor'
  | 'other';

export type ParsedAgriVoiceEntry =
  | {
      kind: 'expense';
      category: AgriVoiceCategory;
      cropName: string;
      amount: number;
      quantityNote?: string;
      paymentMode: 'cash' | 'upi_bank' | 'dealer_credit';
      dealerName?: string;
      raw: string;
    }
  | {
      kind: 'labour';
      workerName: string;
      workerCount?: number;
      daysWorked: number;
      cropName: string;
      amount: number;
      paymentStatus?: 'paid' | 'unpaid';
      raw: string;
    }
  | {
      kind: 'worker_advance';
      workerName: string;
      amount: number;
      note?: string;
      raw: string;
    }
  | {
      kind: 'sale';
      cropName: string;
      qty: number;
      unit: 'Quintal' | 'Bags' | 'Kg';
      ratePerUnit: number;
      netAmount: number;
      paymentMode: 'cash' | 'upi_bank' | 'vyapari_credit';
      buyerName?: string;
      raw: string;
    };

export type VoiceCommandResult =
  | { intent: 'daily_summary'; raw: string }
  | { intent: 'balance_query'; customerName: string; raw: string }
  | { intent: 'interest_loan'; loan: ParsedInterestLoan; raw: string }
  | { intent: 'agriculture_entry'; agri: ParsedAgriVoiceEntry; raw: string }
  | { intent: 'entries'; entries: ParsedHinglishEntry[]; raw: string };

export interface ParserTestCase {
  input: string;
  name: string;
  amount: number;
  type: ParsedTxType;
}

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const DEVANAGARI_WORD_MAP: Record<string, string> = {
  'एक': 'ek', 'दो': 'do', 'तीन': 'teen', 'चार': 'char', 'पाँच': 'paanch', 'पांच': 'paanch',
  'छह': 'chhe', 'छे': 'chhe', 'छ': 'chhe', 'सात': 'saat', 'आठ': 'aath', 'नौ': 'nau',
  'दस': 'das', 'ग्यारह': 'gyarah', 'बारह': 'barah', 'तेरह': 'terah', 'चौदह': 'chaudah',
  'पंद्रह': 'pandrah', 'पन्द्रह': 'pandrah', 'सोलह': 'solah', 'सत्रह': 'satrah',
  'अठारह': 'atharah', 'उन्नीस': 'unnees', 'बीस': 'bees', 'पच्चीस': 'pachchees',
  'तीस': 'tees', 'चालीस': 'chalees', 'पचास': 'pachaas', 'साठ': 'saath',
  'सत्तर': 'sattar', 'अस्सी': 'assi', 'नब्बे': 'nabbe', 'सौ': 'sau',
  'हज़ार': 'hazaar', 'हजार': 'hazaar', 'लाख': 'lakh', 'करोड़': 'crore', 'करोड': 'crore',
  'डेढ़': 'dedh', 'डेढ': 'dedh', 'ढाई': 'dhai', 'सवा': 'sava', 'पौने': 'paune',
  'आधा': 'aadha', 'आधे': 'aadha', 'साढ़े': 'sadhe', 'साढे': 'sadhe',
  'उधार': 'udhaar', 'दिया': 'diya', 'दी': 'di', 'देना': 'dena', 'देने': 'dene',
  'बकाया': 'bakaya', 'बाकी': 'baaki', 'मिला': 'mila', 'मिले': 'mile', 'मिली': 'mili',
  'जमा': 'jama', 'पेमेंट': 'payment', 'वापस': 'wapas', 'वापिस': 'wapis',
  'लिया': 'liya', 'ली': 'li', 'आया': 'aaya', 'आये': 'aaye', 'आए': 'aaye',
  'के': 'ke', 'को': 'ko', 'से': 'se', 'का': 'ka', 'की': 'ki', 'है': 'hai', 'हैं': 'hai',
  'हूँ': 'hu', 'हु': 'hu', 'हाँ': 'haan', 'हां': 'haan', 'रुपये': 'rupaye',
  'रुपए': 'rupaye', 'रुपया': 'rupaye', 'और': 'aur', 'ने': 'ne', 'था': 'tha',
  'थे': 'the', 'जी': 'ji', 'भाई': 'bhai', 'भैया': 'bhaiya', 'साहब': 'sahab',
  'सर': 'sir', 'श्री': 'shri', 'सेठ': 'seth',
  'हिसाब': 'hisaab', 'बताओ': 'batao', 'कितना': 'kitna', 'कितने': 'kitna',
  'दिखाओ': 'dikhao', 'आज': 'aaj', 'कमाई': 'kamai', 'टोटल': 'total',
  'खाता': 'khata', 'चेक': 'check', 'बैलेंस': 'balance', 'मुनीम': 'munim',
  'सुनाओ': 'sunao', 'रोकड़': 'rokad', 'रोकड': 'rokad', 'नकद': 'nagad', 'नगद': 'nagad',
  'वसूली': 'vasooli', 'वसूल': 'vasool', 'उगाही': 'ugrahi', 'खर्च': 'kharch',
  'लिखो': 'likho', 'लिख': 'likh', 'भेजा': 'bheja', 'लेना': 'lena',
  'ब्याज': 'byaj', 'व्याज': 'byaj', 'मासिक': 'monthly', 'महीने': 'monthly', 'महीना': 'month',
  'वार्षिक': 'yearly', 'सालाना': 'yearly', 'साल': 'year', 'प्रतिशत': 'percent', 'फीसदी': 'percent',
  'मजदूर': 'majdoor', 'मज़दूर': 'majdoor', 'मजदूरी': 'majdoori', 'दिन': 'din', 'काम': 'kaam',
  'अग्रिम': 'advance', 'एडवांस': 'advance',
  'गेहूँ': 'gehun', 'गेहूं': 'gehun', 'सोयाबीन': 'soybean', 'चना': 'chana', 'सरसों': 'sarson',
  'मक्का': 'makka', 'धान': 'dhan', 'चावल': 'rice', 'कपास': 'kapas', 'लहसुन': 'lahsun',
  'प्याज': 'pyaj', 'गन्ना': 'ganna', 'आलू': 'aloo', 'टमाटर': 'tamatar', 'मूंगफली': 'moongfali',
  'खाद': 'khad', 'यूरिया': 'urea', 'डीएपी': 'dap', 'बीज': 'beej', 'दवाई': 'dawai',
  'स्प्रे': 'spray', 'ट्रैक्टर': 'tractor', 'डीजल': 'diesel', 'सिंचाई': 'sinchai', 'मरम्मत': 'repair',
  'मंडी': 'mandi', 'क्विंटल': 'quintal', 'बोरी': 'bori', 'किलो': 'kg',
  'बेचा': 'becha', 'बेची': 'bechi', 'बिक्री': 'bikri', 'भाव': 'bhav', 'में': 'mein', 'पर': 'par',
};

const CONS_MAP: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
  'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f',
};

const INDEP_VOWEL: Record<string, string> = {
  'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
};

const MATRA_MAP: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u',
  'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
};

function isDevanagariWord(word: string): boolean {
  return /[\u0900-\u097F]/.test(word);
}

export function transliterateDevanagari(word: string): string {
  let clean = word.normalize('NFC');
  if (DEVANAGARI_WORD_MAP[clean]) {
    return DEVANAGARI_WORD_MAP[clean];
  }
  clean = clean
    .replace(/ज\u093C/g, 'ज़')
    .replace(/फ\u093C/g, 'फ़')
    .replace(/ड\u093C/g, 'ड़')
    .replace(/ढ\u093C/g, 'ढ़')
    .replace(/क\u093C/g, 'क़')
    .replace(/ख\u093C/g, 'ख़')
    .replace(/ग\u093C/g, 'ग़');

  if (DEVANAGARI_WORD_MAP[clean]) {
    return DEVANAGARI_WORD_MAP[clean];
  }

  const chars = Array.from(clean);
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = i + 1 < chars.length ? chars[i + 1] : '';

    if (INDEP_VOWEL[ch]) {
      out += INDEP_VOWEL[ch];
      if (next === 'ं' || next === 'ँ') {
        out += 'n';
        i++;
      }
      continue;
    }

    if (CONS_MAP[ch]) {
      out += CONS_MAP[ch];
      if (next === '्') {
        i++;
        continue;
      }
      if (MATRA_MAP[next]) {
        out += MATRA_MAP[next];
        i++;
        if (i + 1 < chars.length && (chars[i + 1] === 'ं' || chars[i + 1] === 'ँ')) {
          out += 'n';
          i++;
        }
        continue;
      }
      if (next === 'ं' || next === 'ँ') {
        out += 'an';
        i++;
        continue;
      }
      const isFinal = i === chars.length - 1;
      if (!isFinal) {
        out += 'a';
      }
      continue;
    }

    if (ch === 'ं' || ch === 'ँ') {
      out += 'n';
    } else if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
    } else if (/[a-zA-Z0-9]/.test(ch)) {
      out += ch;
    }
  }
  return out;
}

function transliterateSentenceForRegex(raw: string): string {
  const normalized = String(raw || '').normalize('NFC');
  if (!/[\u0900-\u097F\u0966-\u096F]/.test(normalized)) return normalized;
  return normalized
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part)) return part;
      // Preserve trailing % or punctuation while transliterating Devanagari tokens
      const m = part.match(/^([^\u0900-\u097F]*)([\u0900-\u097F]+)([^\u0900-\u097F]*)$/);
      if (m) {
        return `${m[1]}${transliterateDevanagari(m[2])}${m[3]}`;
      }
      if (isDevanagariWord(part)) {
        return transliterateDevanagari(part);
      }
      return part;
    })
    .join('');
}

const UNITS: Record<string, number> = {
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  chhe: 6, che: 6, chhah: 6, saat: 7, sat: 7, aath: 8, ath: 8,
  nau: 9, das: 10, gyarah: 11, gyara: 11, barah: 12, bara: 12,
  terah: 13, tera: 13, chaudah: 14, chauda: 14, pandrah: 15, pandra: 15,
  solah: 16, satrah: 17, atharah: 18, unnees: 19, bees: 20, bis: 20,
  ikkees: 21, bais: 22, teis: 23, chaubis: 24,
  pachchees: 25, pachees: 25, pachis: 25, tees: 30, tis: 30,
  chalees: 40, chalis: 40, pachaas: 50, pachas: 50,
  saath: 60, sath: 60, sattar: 70, assi: 80, nabbe: 90,
};

const SCALES: Record<string, number> = {
  sau: 100, so: 100,
  hazaar: 1000, hazar: 1000, hajjar: 1000, hajar: 1000,
  lakh: 100000, lac: 100000, laakh: 100000,
  crore: 10000000, karod: 10000000,
};

const ABS_FRACTIONS: Record<string, number> = {
  dedh: 1.5,
  dhai: 2.5, dhaai: 2.5,
  adha: 0.5, aadha: 0.5, aadhe: 0.5,
};

const MOD_FRACTIONS: Record<string, 'sava' | 'paune' | 'sadhe'> = {
  sava: 'sava', sawa: 'sava',
  paune: 'paune', pone: 'paune',
  sadhe: 'sadhe', saadhe: 'sadhe',
};

const CREDIT_WORDS: Record<string, boolean> = {
  udhaar: true, udhar: true, udhari: true, udhaari: true,
  diya: true, di: true, dia: true,
  dena: true, dene: true,
  bakaya: true, baaki: true, baki: true,
  bheja: true, lena: true, kharch: true, kharcha: true,
  gave: true, give: true, lent: true, credit: true, sent: true,
};

const DEBIT_WORDS: Record<string, boolean> = {
  mila: true, mile: true, mili: true,
  jama: true, jamaa: true,
  payment: true,
  wapas: true, wapis: true, wapaas: true, vaapas: true, vapis: true,
  liya: true, li: true,
  aaya: true, aaye: true, aayi: true,
  vasool: true, vasooli: true, wasool: true, wasooli: true, ugrahi: true,
  rokad: true, nagad: true, nakad: true,
  got: true, took: true, taken: true, received: true, receive: true, borrowed: true,
};

const STOP_WORDS: Record<string, boolean> = {
  ke: true, ko: true, se: true, ka: true, ki: true,
  hai: true, hain: true, hu: true, hun: true, hoon: true,
  haan: true, rs: true, rupaye: true, rupees: true, rupay: true,
  rupaiya: true, rupee: true, inr: true,
  aur: true, ne: true, tha: true, the: true, thi: true,
  ji: true, bhai: true, bhaiya: true, sahab: true, saheb: true,
  sir: true, shri: true, seth: true, madam: true,
  mein: true, me: true, par: true, pe: true,
  likh: true, likho: true, likhna: true, kardo: true, karo: true,
  de: true, entry: true, hisab: true, hisaab: true,
  to: true, from: true, at: true, for: true, i: true, my: true,
  in: true, on: true, of: true, with: true, the_: true, and: true,
};

function capitalize(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function normalizeDigitsAndPunctuation(raw: string): string {
  const str = String(raw || '').normalize('NFC');
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    out += DEVANAGARI_DIGITS[c] ? DEVANAGARI_DIGITS[c] : c;
  }
  out = out.replace(/₹/g, ' ');
  out = out.replace(/(\d),(?=\d)/g, '$1');
  out = out.replace(/\b(rs|inr)\.?(\d+)/gi, '$1 $2');
  out = out.replace(/[%.,!?;:'"()\/\-]+/g, ' ');
  return out.trim();
}

type TokenClass =
  | { kind: 'empty'; norm: string }
  | { kind: 'num'; norm: string; val: number }
  | { kind: 'scale'; norm: string; val: number }
  | { kind: 'frac_abs'; norm: string; val: number }
  | { kind: 'frac_mod'; norm: string; op: 'sava' | 'paune' | 'sadhe' }
  | { kind: 'type'; norm: string; txType: ParsedTxType }
  | { kind: 'stop'; norm: string }
  | { kind: 'name'; norm: string };

function classifyToken(rawToken: string): TokenClass {
  const lower = isDevanagariWord(rawToken)
    ? transliterateDevanagari(rawToken).toLowerCase()
    : rawToken.toLowerCase();

  if (!lower) return { kind: 'empty', norm: '' };
  if (/^\d+(\.\d+)?$/.test(lower)) {
    return { kind: 'num', norm: lower, val: parseFloat(lower) };
  }
  if (Object.prototype.hasOwnProperty.call(UNITS, lower)) {
    return { kind: 'num', norm: lower, val: UNITS[lower] };
  }
  if (Object.prototype.hasOwnProperty.call(SCALES, lower)) {
    return { kind: 'scale', norm: lower, val: SCALES[lower] };
  }
  if (Object.prototype.hasOwnProperty.call(ABS_FRACTIONS, lower)) {
    return { kind: 'frac_abs', norm: lower, val: ABS_FRACTIONS[lower] };
  }
  if (Object.prototype.hasOwnProperty.call(MOD_FRACTIONS, lower)) {
    return { kind: 'frac_mod', norm: lower, op: MOD_FRACTIONS[lower] };
  }
  if (CREDIT_WORDS[lower]) {
    return { kind: 'type', norm: lower, txType: 'credit' };
  }
  if (DEBIT_WORDS[lower]) {
    return { kind: 'type', norm: lower, txType: 'debit' };
  }
  if (STOP_WORDS[lower]) {
    return { kind: 'stop', norm: lower };
  }
  return { kind: 'name', norm: lower };
}

function computeAmount(numTokens: Array<Extract<TokenClass, { kind: 'num' | 'scale' | 'frac_abs' | 'frac_mod' }>>): number {
  let total = 0;
  let current = 0;
  let pendingMod: 'sava' | 'paune' | 'sadhe' | null = null;

  for (let i = 0; i < numTokens.length; i++) {
    const tok = numTokens[i];

    if (tok.kind === 'frac_mod') {
      pendingMod = tok.op;
    } else if (tok.kind === 'num' || tok.kind === 'frac_abs') {
      let v = tok.val;
      if (pendingMod === 'sava') {
        v = v + 0.25;
        pendingMod = null;
      } else if (pendingMod === 'paune') {
        v = Math.max(0, v - 0.25);
        pendingMod = null;
      } else if (pendingMod === 'sadhe') {
        v = v + 0.5;
        pendingMod = null;
      }
      current += v;
    } else if (tok.kind === 'scale') {
      if (pendingMod) {
        let base = 1;
        if (pendingMod === 'sava') base = 1.25;
        else if (pendingMod === 'paune') base = 0.75;
        else if (pendingMod === 'sadhe') base = 1.5;
        pendingMod = null;
        current = base * tok.val;
      } else {
        if (current === 0) current = 1;
        current = current * tok.val;
      }
      if (tok.val >= 1000) {
        total += current;
        current = 0;
      }
    }
  }

  if (pendingMod) {
    if (pendingMod === 'sava') current += 1.25;
    else if (pendingMod === 'paune') current += 0.75;
    else if (pendingMod === 'sadhe') current += 1.5;
  }

  total += current;
  return Math.round(total * 100) / 100;
}

function extractDiscountClause(rawInput: string): {
  cleanedInput: string;
  discountPct?: number;
  flatDiscount?: number;
  discountLabel?: string;
} {
  const raw = String(rawInput || '');
  // Match percentage discount: "10% chhod kar", "10% discount", "10 percent kam", "10% off"
  const pctMatch = raw.match(
    /(?:\b(?:me\s+se|mein\s+se|me|mein|par|pe)\s+)?(\d+(?:\.\d+)?)\s*(?:%|percent|pratishat)\s*(?:chhod\s*kar|chhodkar|chhod\s*ke|chhodke|chhoot|discount|off|kam|katoti|kati|less|rebate|waive)?/i
  );
  if (pctMatch && /\b(?:chhod|chhoot|discount|off|kam|katoti|kati|less|rebate|waive|percent|pratishat)\b|%/i.test(pctMatch[0])) {
    const pct = Math.min(100, Math.max(0, parseFloat(pctMatch[1]) || 0));
    if (pct > 0 && pct < 100) {
      const stripped = raw
        .replace(pctMatch[0], ' ')
        .replace(/\b(?:me\s+se|mein\s+se)\b/gi, ' ');
      return {
        cleanedInput: stripped,
        discountPct: pct,
        discountLabel: `${pct}% chhoot`,
      };
    }
  }

  // Match flat discount: "me se 200 chhod kar" / "200 kam karke" / "200 discount"
  const flatMatch = raw.match(
    /(?:\b(?:me\s+se|mein\s+se)\s+)(\d+(?:\.\d+)?)\s*(?:rupaye|rs\.?)?\s*(?:chhod\s*kar|chhodkar|chhod\s*ke|chhodke|chhoot|discount|off|kam|katoti|kati|less|rebate|waive)/i
  ) || raw.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs\.?)?\s*(?:chhod\s*kar|chhodkar|chhod\s*ke|chhodke|chhoot|discount|katoti|kati|less|rebate)/i);

  if (flatMatch) {
    const flatAmt = Math.max(0, parseFloat(flatMatch[1]) || 0);
    if (flatAmt > 0) {
      const stripped = raw
        .replace(flatMatch[0], ' ')
        .replace(/\b(?:me\s+se|mein\s+se)\b/gi, ' ');
      return {
        cleanedInput: stripped,
        flatDiscount: flatAmt,
        discountLabel: `-₹${flatAmt} chhoot`,
      };
    }
  }

  return { cleanedInput: raw };
}

export function parseHinglishEntry(input: string): ParsedHinglishEntry {
  const { cleanedInput, discountPct, flatDiscount, discountLabel } = extractDiscountClause(input);
  const cleaned = normalizeDigitsAndPunctuation(cleanedInput);
  if (!cleaned) {
    return { name: '', amount: 0, type: 'credit', raw: String(input || '') };
  }

  const parts = cleaned.split(/\s+/);
  const numTokens: Array<Extract<TokenClass, { kind: 'num' | 'scale' | 'frac_abs' | 'frac_mod' }>> = [];
  let name = '';
  const extraWords: string[] = [];
  let txType: ParsedTxType = 'credit';

  for (let i = 0; i < parts.length; i++) {
    const cls = classifyToken(parts[i]);
    if (cls.kind === 'num' || cls.kind === 'scale' || cls.kind === 'frac_abs' || cls.kind === 'frac_mod') {
      numTokens.push(cls);
    } else if (cls.kind === 'type') {
      if (cls.txType === 'debit') {
        txType = 'debit';
      }
    } else if (cls.kind === 'name') {
      if (!name) {
        name = capitalize(cls.norm);
      } else {
        extraWords.push(capitalize(cls.norm));
      }
    }
  }

  const grossAmount = computeAmount(numTokens);
  let netAmount = grossAmount;
  let computedDiscountAmount = 0;
  if (grossAmount > 0 && discountPct && discountPct > 0) {
    computedDiscountAmount = Math.round(((grossAmount * discountPct) / 100) * 100) / 100;
    netAmount = Math.max(0, Math.round((grossAmount - computedDiscountAmount) * 100) / 100);
  } else if (grossAmount > 0 && flatDiscount && flatDiscount > 0 && flatDiscount < grossAmount) {
    computedDiscountAmount = Math.round(flatDiscount * 100) / 100;
    netAmount = Math.max(0, Math.round((grossAmount - computedDiscountAmount) * 100) / 100);
  }

  const noteParts = [...extraWords];
  if (computedDiscountAmount > 0 && discountLabel) {
    noteParts.push(`${discountLabel} (-₹${computedDiscountAmount})`);
  }
  const note = noteParts.length > 0 ? noteParts.join(' ').slice(0, 80) : undefined;
  return {
    name,
    amount: netAmount,
    ...(computedDiscountAmount > 0
      ? {
          grossAmount,
          ...(discountPct ? { discountPct } : {}),
          discountAmount: computedDiscountAmount,
        }
      : {}),
    type: txType,
    ...(note ? { note } : {}),
    raw: String(input || ''),
  };
}

const QUERY_WORDS = new Set([
  'hisaab',
  'hisab',
  'batao',
  'btao',
  'kitna',
  'kitni',
  'dikhao',
  'balance',
  'status',
  'check',
  'khata',
  'sunao',
  'summary',
]);

const SUMMARY_CONTEXT_WORDS = new Set([
  'aaj',
  'today',
  'kamai',
  'total',
  'closing',
  'munim',
  'summary',
]);

export function parseInterestVoicePhrase(input: string): ParsedInterestLoan | null {
  const rawOriginal = String(input || '').trim();
  if (!rawOriginal) return null;
  const raw = transliterateSentenceForRegex(rawOriginal);

  const hasInterestIntent =
    /\b(interest|vyaaj|byaaj|byaj|percent|pct|monthly|yearly|annual)\b/i.test(raw) ||
    /%/.test(raw);
  if (!hasInterestIntent) return null;

  // Extract rate percentage e.g. "2%", "2 percent", "at 1.5 interest", "2 pct"
  const rateMatch =
    raw.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|pct)\b/i) ||
    raw.match(/(?:at|@)\s*(\d+(?:\.\d+)?)\s*(?:interest|vyaaj|byaaj|byaj|monthly|yearly|per\s*(?:month|year))?/i) ||
    raw.match(/(\d+(?:\.\d+)?)\s*(?:interest|vyaaj|byaaj|byaj)/i);

  const ratePct = rateMatch ? parseFloat(rateMatch[1]) : 0;
  if (!ratePct || ratePct <= 0) return null;

  const ratePeriod: 'month' | 'year' =
    /\b(year|yearly|annual|annum|saal|salana)\b/i.test(raw) ? 'year' : 'month';

  const isTaken =
    /\b(took|taken|borrowed|liya|from)\b/i.test(raw) &&
    !/\b(gave|give|lent|given|diya|to)\b/i.test(raw);
  const direction: 'given' | 'taken' = isTaken ? 'taken' : 'given';

  // Strip the rate phrase and interest keywords so parseHinglishEntry extracts principal & personName cleanly
  const withoutRate = raw
    .replace(rateMatch ? rateMatch[0] : '', ' ')
    .replace(/\b(interest|vyaaj|byaaj|byaj|percent|pct|per\s*month|per\s*year|monthly|yearly|annual|annum|loan)\b/gi, ' ')
    .replace(/%/g, ' ');

  const parsedCore = parseHinglishEntry(withoutRate);
  if (parsedCore.amount <= 0) return null;

  return {
    personName: parsedCore.name,
    principal: parsedCore.amount,
    ratePct,
    ratePeriod,
    direction,
    raw: rawOriginal,
  };
}

function titleCaseWords(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => capitalize(w))
    .join(' ');
}

function cleanNumericToken(str: string): number {
  const n = Number(String(str || '').replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

const AGRI_CROP_CANONICAL: Record<string, string> = {
  wheat: 'Wheat',
  gehu: 'Wheat',
  gehun: 'Wheat',
  soybean: 'Soybean',
  soyabean: 'Soybean',
  soya: 'Soybean',
  chickpea: 'Chickpea',
  chana: 'Chickpea',
  gram: 'Chickpea',
  mustard: 'Mustard',
  sarson: 'Mustard',
  sarso: 'Mustard',
  maize: 'Maize',
  makka: 'Maize',
  corn: 'Maize',
  rice: 'Rice',
  dhan: 'Rice',
  paddy: 'Rice',
  cotton: 'Cotton',
  kapas: 'Cotton',
  narma: 'Cotton',
  garlic: 'Garlic',
  lahsun: 'Garlic',
  onion: 'Onion',
  pyaj: 'Onion',
  pyaz: 'Onion',
  kanda: 'Onion',
  sugarcane: 'Sugarcane',
  ganna: 'Sugarcane',
  barley: 'Barley',
  jau: 'Barley',
  potato: 'Potato',
  aloo: 'Potato',
  tomato: 'Tomato',
  tamatar: 'Tomato',
  groundnut: 'Groundnut',
  peanut: 'Groundnut',
  moongfali: 'Groundnut',
};

function normalizeAgriCropName(rawCrop: string): string {
  const cleaned = rawCrop
    .trim()
    .replace(/\b(?:ki|ke|ka|mein|me|pe|par|crop|fasal|katai|buai|sinchai)\b/gi, ' ')
    .trim();
  const firstWord = cleaned.toLowerCase().split(/\s+/)[0]?.replace(/[^a-z]/g, '') || '';
  if (firstWord && AGRI_CROP_CANONICAL[firstWord]) {
    return AGRI_CROP_CANONICAL[firstWord];
  }
  return titleCaseWords(cleaned);
}

function extractCropNameFromText(text: string): string {
  const lowerWords = text.toLowerCase().split(/\s+/);
  for (const w of lowerWords) {
    const clean = w.replace(/[^a-z]/g, '');
    if (AGRI_CROP_CANONICAL[clean]) {
      return AGRI_CROP_CANONICAL[clean];
    }
  }
  const forOnMatch = text.match(
    /\b(?:for|on|of|mein|me)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+)?)(?=\s+(?:on\s+credit|from|to|at|@|\d|$)|\s*$)/i
  );
  if (forOnMatch && forOnMatch[1]) {
    const candidate = forOnMatch[1].trim();
    if (!/^(credit|udhaar|udhar|cash|upi|today|yesterday|aaj|days?|bags?|quintal|kg|work|labour|mandi)$/i.test(candidate)) {
      return normalizeAgriCropName(candidate);
    }
  }
  return '';
}

export function parseAgricultureVoicePhrase(input: string): ParsedAgriVoiceEntry | null {
  const rawOriginal = String(input || '').trim();
  if (!rawOriginal) return null;
  const raw = transliterateSentenceForRegex(rawOriginal);

  const cleanRaw = raw
    .replace(/₹/g, ' ')
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/\b(?:rupaye|rupees|rs\.?|ka|ki|ke)\b(?=\s+(?:udhaar|udhar|se|mandi))/gi, ' ')
    .trim();

  // 1A. English Harvest Sale: "Sold 20 quintal Wheat at 2400 [to Patel Traders on credit]"
  const saleMatch = cleanRaw.match(
    /\bsold\s+(\d+(?:\.\d+)?)\s*(quintals?|qtls?|bags?|bori|kgs?)\s+(?:of\s+)?([a-zA-Z][a-zA-Z\s]{1,30}?)\s+(?:at|@|for)\s+(?:rs\.?\s*)?(\d+(?:\.\d+)?)(?:\s+to\s+([a-zA-Z][a-zA-Z\s]{1,40}?))?(?:\s+on\s+(credit|udhar|udhaar|pending))?$/i
  );
  if (saleMatch) {
    const qty = cleanNumericToken(saleMatch[1]);
    const unitRaw = saleMatch[2].toLowerCase();
    const unit: 'Quintal' | 'Bags' | 'Kg' =
      unitRaw.startsWith('bag') || unitRaw.startsWith('bori')
        ? 'Bags'
        : unitRaw.startsWith('kg')
          ? 'Kg'
          : 'Quintal';
    const cropName = normalizeAgriCropName(saleMatch[3]);
    const ratePerUnit = cleanNumericToken(saleMatch[4]);
    const buyerName = saleMatch[5]
      ? titleCaseWords(saleMatch[5].replace(/\s+on\s+(?:credit|udhar|udhaar|pending)$/i, ''))
      : undefined;
    const isCredit = /\b(credit|udhar|udhaar|pending)\b/i.test(cleanRaw) || Boolean(buyerName);
    const isUpi = /\b(upi|bank|online|gpay|phonepe)\b/i.test(cleanRaw);
    const netAmount = Math.round(qty * ratePerUnit * 100) / 100;
    if (qty > 0 && ratePerUnit > 0 && cropName) {
      return {
        kind: 'sale',
        cropName,
        qty,
        unit,
        ratePerUnit,
        netAmount,
        paymentMode: isCredit ? 'vyapari_credit' : isUpi ? 'upi_bank' : 'cash',
        ...(buyerName ? { buyerName } : {}),
        raw,
      };
    }
  }

  // 1B. Hinglish Harvest Sale: "20 quintal gehu becha 2400 ke bhav se mandi mein [Patel ko udhaar]"
  if (/\b(?:becha|bechi|bikri|mandi|bhav|rate\s*se)\b/i.test(cleanRaw)) {
    const qtyUnitMatch = cleanRaw.match(
      /(\d+(?:\.\d+)?)\s*(quintals?|qtls?|bags?|bori|kgs?)/i
    );
    const rateMatch =
      cleanRaw.match(/(\d+(?:\.\d+)?)\s*(?:ke\s+bhav|bhav\s*se|rate\s*se|per\s*(?:quintal|bag|kg)|@)/i) ||
      cleanRaw.match(/(?:mandi|bhav|@)\s*(?:rs\.?\s*)?(\d+(?:\.\d+)?)/i) ||
      cleanRaw.match(/\bbecha\s+(?:rs\.?\s*)?(\d+(?:\.\d+)?)/i);

    if (qtyUnitMatch && rateMatch) {
      const qty = cleanNumericToken(qtyUnitMatch[1]);
      const unitRaw = qtyUnitMatch[2].toLowerCase();
      const unit: 'Quintal' | 'Bags' | 'Kg' =
        unitRaw.startsWith('bag') || unitRaw.startsWith('bori')
          ? 'Bags'
          : unitRaw.startsWith('kg')
            ? 'Kg'
            : 'Quintal';
      const ratePerUnit = cleanNumericToken(rateMatch[1]);
      const cropName = extractCropNameFromText(cleanRaw) || 'Wheat';
      const buyerMatch = cleanRaw.match(/\b(?:ko|to)\s+([a-zA-Z][a-zA-Z\s]{1,35}?)(?=\s+(?:udhaar|udhar|credit|se|mein)|\s*$)/i);
      const buyerName = buyerMatch && !/^(mandi|cash|bank)$/i.test(buyerMatch[1].trim())
        ? titleCaseWords(buyerMatch[1])
        : undefined;
      const isCredit = /\b(credit|udhar|udhaar|baaki|pending)\b/i.test(cleanRaw) || Boolean(buyerName);
      const isUpi = /\b(upi|bank|online|gpay|phonepe)\b/i.test(cleanRaw);
      const netAmount = Math.round(qty * ratePerUnit * 100) / 100;
      if (qty > 0 && ratePerUnit > 0) {
        return {
          kind: 'sale',
          cropName,
          qty,
          unit,
          ratePerUnit,
          netAmount,
          paymentMode: isCredit ? 'vyapari_credit' : isUpi ? 'upi_bank' : 'cash',
          ...(buyerName ? { buyerName } : {}),
          raw,
        };
      }
    }
  }

  // Fallback Harvest Sale without explicit "at" e.g. "Sold 20 quintal Wheat 48000"
  const saleTotalMatch = cleanRaw.match(
    /\bsold\s+(\d+(?:\.\d+)?)\s*(quintals?|qtls?|bags?|bori|kgs?)\s+(?:of\s+)?([a-zA-Z]+)\s+(?:for\s+)?(\d+(?:\.\d+)?)/i
  );
  if (saleTotalMatch) {
    const qty = cleanNumericToken(saleTotalMatch[1]);
    const unitRaw = saleTotalMatch[2].toLowerCase();
    const unit: 'Quintal' | 'Bags' | 'Kg' =
      unitRaw.startsWith('bag') || unitRaw.startsWith('bori')
        ? 'Bags'
        : unitRaw.startsWith('kg')
          ? 'Kg'
          : 'Quintal';
    const cropName = normalizeAgriCropName(saleTotalMatch[3]);
    const num = cleanNumericToken(saleTotalMatch[4]);
    const buyerMatch = cleanRaw.match(/\bto\s+([a-zA-Z][a-zA-Z\s]{1,40}?)(?:\s+on\s+(?:credit|udhar|udhaar|pending)|\s*$)/i);
    const buyerName = buyerMatch ? titleCaseWords(buyerMatch[1]) : undefined;
    const isCredit = /\b(credit|udhar|udhaar|pending)\b/i.test(cleanRaw) || Boolean(buyerName);
    if (qty > 0 && num > 0 && cropName) {
      const ratePerUnit = Math.round((num / qty) * 100) / 100;
      return {
        kind: 'sale',
        cropName,
        qty,
        unit,
        ratePerUnit,
        netAmount: num,
        paymentMode: isCredit ? 'vyapari_credit' : 'cash',
        ...(buyerName ? { buyerName } : {}),
        raw,
      };
    }
  }

  // 2. Worker Advance:
  //    "Gave 500 advance to Ramesh" / "Ramesh ko 500 advance diya" / "Ramesh ne 500 advance liya"
  if (/\badvance\b/i.test(cleanRaw)) {
    const gaveAdv = cleanRaw.match(
      /\b(?:gave|give|paid)?\s*(\d+(?:\.\d+)?)\s*(?:rs\.?|rupees?|rupaye)?\s*advance\s+(?:to|for)\s+([a-zA-Z][a-zA-Z\s]{1,40})/i
    );
    const advAmtTo = cleanRaw.match(
      /\badvance\s+(?:of\s+)?(\d+(?:\.\d+)?)\s*(?:rs\.?|rupees?|rupaye)?\s+(?:to|for)\s+([a-zA-Z][a-zA-Z\s]{1,40})/i
    );
    const hinglishAdv = cleanRaw.match(
      /^([a-zA-Z][a-zA-Z\s]{1,30}?)\s+(?:ko|ne|to)\s+(\d+(?:\.\d+)?)\s*(?:rs\.?|rupees?|rupaye)?\s*advance\b/i
    );
    const nameFirstAdv = cleanRaw.match(
      /^([a-zA-Z][a-zA-Z\s]{1,30}?)\s+(?:took\s+|got\s+)?(\d+(?:\.\d+)?)\s*(?:rs\.?|rupees?|rupaye)?\s*advance\b/i
    );
    let workerName = '';
    let amount = 0;
    if (gaveAdv) {
      amount = cleanNumericToken(gaveAdv[1]);
      workerName = titleCaseWords(gaveAdv[2]);
    } else if (advAmtTo) {
      amount = cleanNumericToken(advAmtTo[1]);
      workerName = titleCaseWords(advAmtTo[2]);
    } else if (hinglishAdv) {
      workerName = titleCaseWords(hinglishAdv[1]);
      amount = cleanNumericToken(hinglishAdv[2]);
    } else if (nameFirstAdv) {
      workerName = titleCaseWords(nameFirstAdv[1]);
      amount = cleanNumericToken(nameFirstAdv[2]);
    }
    if (workerName && amount > 0) {
      return {
        kind: 'worker_advance',
        workerName,
        amount,
        note: 'Cash advance',
        raw,
      };
    }
  }

  // 3A. Hinglish Crew / Majdoor Labour:
  //     "Aaj 3 majdoor soyabean katai mein lage 400 ke hisaab se"
  const crewMatch = cleanRaw.match(
    /(\d+)\s*(?:majdoor|mazdoor|workers?|labourers?|log)\b.*?(\d+(?:\.\d+)?)\s*(?:ke\s+hisaab|per\s*day|rate|wali|rupaye)?/i
  );
  if (crewMatch) {
    const workerCount = Math.max(1, Math.round(cleanNumericToken(crewMatch[1])));
    const perHead = cleanNumericToken(crewMatch[2]);
    const isTotalExplicit = /\b(total|kul)\b/i.test(cleanRaw);
    const amount = isTotalExplicit ? perHead : Math.round(workerCount * perHead * 100) / 100;
    const cropName = extractCropNameFromText(cleanRaw) || 'Wheat';
    if (amount > 0) {
      return {
        kind: 'labour',
        workerName: '', // Misc Daily Cash Crew
        workerCount,
        daysWorked: 1,
        cropName,
        amount,
        paymentStatus: /\b(baaki|unpaid|udhaar|udhar)\b/i.test(cleanRaw) ? 'unpaid' : 'paid',
        raw,
      };
    }
  }

  // 3B. Named Labour / Farm Work: "Ramesh 1 day work on Wheat 400" / "Suresh 2 days labour Soybean 800"
  const labourMatch = cleanRaw.match(
    /^([a-zA-Z][a-zA-Z\s]{1,30}?)\s+(\d+(?:\.\d+)?)\s*(?:days?|d|din)\s+(?:work|kaam|labour|labor|majdoori)\s+(?:on|for|mein|me)\s+([a-zA-Z]+)\s+(?:for\s+)?(?:rs\.?\s*)?(\d+(?:\.\d+)?)/i
  );
  if (labourMatch) {
    const workerName = titleCaseWords(labourMatch[1]);
    const daysWorked = cleanNumericToken(labourMatch[2]) || 1;
    const cropName = normalizeAgriCropName(labourMatch[3]);
    const amount = cleanNumericToken(labourMatch[4]);
    if (workerName && cropName && amount > 0) {
      return {
        kind: 'labour',
        workerName,
        daysWorked,
        cropName,
        amount,
        paymentStatus: /\b(paid|de\s+diya|diya)\b/i.test(cleanRaw) && !/\bbaaki\b/i.test(cleanRaw) ? 'paid' : 'unpaid',
        raw,
      };
    }
  }

  if (/\b(?:work|labour|labor|majdoori|mazdoori|majdoor|mazdoor|kaam)\b/i.test(cleanRaw) && /\b\d+(?:\.\d+)?\s*(?:days?|din)\b/i.test(cleanRaw)) {
    const daysM = cleanRaw.match(/(\d+(?:\.\d+)?)\s*(?:days?|din)/i);
    const nums = cleanRaw.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
    const daysWorked = daysM ? cleanNumericToken(daysM[1]) : 1;
    const amount = nums.length >= 2 ? nums[nums.length - 1] : 0;
    const workerM = cleanRaw.match(/^([a-zA-Z]+)/);
    const cropName = extractCropNameFromText(cleanRaw) || 'Wheat';
    const rawW = workerM ? workerM[1] : '';
    const workerName =
      rawW && !/^(aaj|today|paid|unpaid)$/i.test(rawW) ? titleCaseWords(rawW) : '';
    if (amount > 0) {
      return {
        kind: 'labour',
        workerName,
        daysWorked,
        cropName,
        amount,
        paymentStatus: workerName ? 'unpaid' : 'paid',
        raw,
      };
    }
  }

  // 4. Crop Expense (Fertilizer / Pesticide / Seeds / Tractor / General Farm Repair):
  const hasFertilizer = /\b(urea|dap|potash|npk|fertilizer|fertiliser|khad|khaad|manure|zinc|sulphur)\b/i.test(cleanRaw);
  const hasPesticide = /\b(pesticide|spray|dawai|dawa|insecticide|fungicide|herbicide|weedicide|medicine|roundup|coragen)\b/i.test(cleanRaw);
  const hasSeeds = /\b(seeds?|beej|hybrid\s+seed)\b/i.test(cleanRaw);
  const hasTractor = /\b(tractor|diesel|fuel|plough|tillage|rotavator|harvester|thresher|cultivator|irrigation|sinchai|pump|jotai)\b/i.test(cleanRaw);
  const hasOther = /\b(repair|borewell|motor|pipe|fencing|tool|service|servicing)\b/i.test(cleanRaw);

  if (hasFertilizer || hasPesticide || hasSeeds || hasTractor || hasOther) {
    const category: AgriVoiceCategory = hasPesticide
      ? 'pesticide'
      : hasSeeds
        ? 'seeds'
        : hasTractor
          ? 'tractor'
          : hasOther
            ? 'other'
            : 'fertilizer';

    // Extract dealer name: "from Sharma Krishi Kendra" OR "Sharma ji se"
    const fromMatch = cleanRaw.match(
      /\bfrom\s+([a-zA-Z][a-zA-Z\s&]{1,45}?)(?:\s+on\s+(?:credit|udhar|udhaar)|\s*$)/i
    );
    const seMatch = cleanRaw.match(
      /\b(?:udhaar|udhar|credit)\s+([a-zA-Z][a-zA-Z\s&]{1,35}?)\s+se\b/i
    ) || cleanRaw.match(/\b([A-Z][a-zA-Z]+(?:\s+(?:ji|traders|kendra|krishi|store|agro))*)\s+se\b/i);

    const candidateDealer = fromMatch?.[1] || seMatch?.[1];
    const dealerName =
      candidateDealer && !/^(cash|upi|bank|mandi|bhav)$/i.test(candidateDealer.trim())
        ? titleCaseWords(candidateDealer)
        : undefined;
    const isCredit = /\b(?:on\s+)?(?:credit|udhar|udhaar|baaki)\b/i.test(cleanRaw) || Boolean(dealerName);
    const isUpi = /\b(upi|bank|online|gpay|phonepe)\b/i.test(cleanRaw);

    // Extract quantity prefix like "4 bags urea" or "2 bori Urea" or "2 liters spray"
    const qtyNoteMatch = cleanRaw.match(
      /(\d+(?:\.\d+)?\s*(?:bags?|bori|katta|kg|liters?|litres?|ml|bottles?|packets?|hours?|hrs?|acres?|bigha)\s+(?:of\s+)?[a-zA-Z]+)/i
    );

    // Strip dealer clause, crop clause, and quantity prefix to find amount reliably
    let amountSearch = cleanRaw
      .replace(/\bfrom\s+[a-zA-Z][a-zA-Z\s&]{1,45}/gi, ' ')
      .replace(/\b[a-zA-Z][a-zA-Z\s&]{1,35}\s+se\b/gi, ' ')
      .replace(/\b(?:for|on)\s+[a-zA-Z]+/gi, ' ');
    if (qtyNoteMatch) {
      amountSearch = amountSearch.replace(qtyNoteMatch[1], ' ');
    }
    const amtNums = amountSearch.match(/\d+(?:\.\d+)?/g)?.map(Number).filter((n) => n > 0) || [];
    const fallbackNums = cleanRaw.match(/\d+(?:\.\d+)?/g)?.map(Number).filter((n) => n > 0) || [];
    const amount = amtNums[amtNums.length - 1] || fallbackNums[fallbackNums.length - 1] || 0;

    const cropName =
      extractCropNameFromText(cleanRaw) ||
      (hasOther ? 'General Farm & Maintenance' : 'Wheat');

    let quantityNote = qtyNoteMatch ? titleCaseWords(qtyNoteMatch[1]) : undefined;
    if (!quantityNote) {
      const matchedItems: string[] = [];
      if (hasFertilizer) matchedItems.push('Fertilizer/Urea');
      if (hasPesticide) matchedItems.push('Pesticide/Dawa');
      if (hasSeeds) matchedItems.push('Seeds');
      if (hasTractor) matchedItems.push('Tractor/Diesel');
      if (hasOther) matchedItems.push('Farm Repair');
      if (matchedItems.length > 1) {
        quantityNote = matchedItems.join(' + ');
      }
    }

    if (amount > 0) {
      return {
        kind: 'expense',
        category,
        cropName,
        amount,
        ...(quantityNote ? { quantityNote } : {}),
        paymentMode: isCredit ? 'dealer_credit' : isUpi ? 'upi_bank' : 'cash',
        ...(dealerName ? { dealerName } : {}),
        raw,
      };
    }
  }

  return null;
}

export function parseVoiceCommand(
  input: string,
  options?: { mode?: 'default' | 'agriculture' }
): VoiceCommandResult {
  const raw = String(input || '').trim();
  if (!raw) {
    return {
      intent: 'entries',
      entries: [{ name: '', amount: 0, type: 'credit', raw: '' }],
      raw: '',
    };
  }

  if (options?.mode === 'agriculture') {
    const agriParsed = parseAgricultureVoicePhrase(raw);
    if (agriParsed) {
      return { intent: 'agriculture_entry', agri: agriParsed, raw };
    }
  }

  const interestLoan = parseInterestVoicePhrase(raw);
  if (interestLoan) {
    return { intent: 'interest_loan', loan: interestLoan, raw };
  }

  const normalizedTokens = normalizeDigitsAndPunctuation(raw)
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const cls = classifyToken(tok);
      return cls.norm;
    })
    .filter(Boolean);

  const hasSummaryWord = normalizedTokens.some((t) => SUMMARY_CONTEXT_WORDS.has(t));
  const hasQueryWord = normalizedTokens.some((t) => QUERY_WORDS.has(t));

  if (
    hasSummaryWord &&
    (hasQueryWord || normalizedTokens.includes('today') || normalizedTokens.includes('summary'))
  ) {
    return { intent: 'daily_summary', raw };
  }

  const singleParsed = parseHinglishEntry(raw);
  if (hasQueryWord && singleParsed.amount === 0) {
    const candidateName = normalizedTokens.find((tok) => {
      if (QUERY_WORDS.has(tok) || SUMMARY_CONTEXT_WORDS.has(tok)) return false;
      const cls = classifyToken(tok);
      return cls.kind === 'name';
    });
    return {
      intent: 'balance_query',
      customerName: candidateName ? capitalize(candidateName) : singleParsed.name,
      raw,
    };
  }

  const primaryChunks = raw
    .replace(/([0-9])\s*,\s*(?=[0-9]{3}\b)/g, '$1')
    .split(/[;\n|,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const expandedChunks: string[] = [];
  for (const chunk of primaryChunks) {
    const transliteratedForSplit = chunk
      .split(/\s+/)
      .map((w) => (w.normalize('NFC') === 'और' ? 'aur' : w))
      .join(' ');
    const aurParts = transliteratedForSplit.split(/\s+aur\s+/i);
    if (aurParts.length > 1) {
      const parsedParts = aurParts.map((p) => parseHinglishEntry(p));
      const allComplete = parsedParts.every((p) => Boolean(p.name) && p.amount > 0);
      if (allComplete) {
        expandedChunks.push(...aurParts);
        continue;
      }
    }
    expandedChunks.push(chunk);
  }

  const entries = (expandedChunks.length > 0 ? expandedChunks : [raw]).map((segment) =>
    parseHinglishEntry(segment)
  );
  return {
    intent: 'entries',
    entries,
    raw,
  };
}

export function amountToHinglishWords(num: number): string {
  let n = Math.round(Number(num) || 0);
  if (n <= 0) return 'shunya';
  const ones = [
    '', 'ek', 'do', 'teen', 'char', 'paanch', 'chhe', 'saat', 'aath', 'nau',
    'das', 'gyarah', 'barah', 'terah', 'chaudah', 'pandrah', 'solah', 'satrah', 'atharah', 'unnees',
  ];
  const tens = ['', '', 'bees', 'tees', 'chalees', 'pachaas', 'saath', 'sattar', 'assi', 'nabbe'];

  function twoDigits(v: number): string {
    if (v < 20) return ones[v];
    const t = Math.floor(v / 10);
    const o = v % 10;
    if (o === 0) return tens[t];
    return tens[t] + ' ' + ones[o];
  }

  function underThousand(v: number): string {
    const h = Math.floor(v / 100);
    const r = v % 100;
    let s = '';
    if (h > 0) s += ones[h] + ' sau';
    if (r > 0) s += (s ? ' ' : '') + twoDigits(r);
    return s;
  }

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const hazaar = Math.floor(n / 1000);
  n %= 1000;

  if (crore > 0) parts.push(underThousand(crore) + ' crore');
  if (lakh > 0) parts.push(underThousand(lakh) + ' lakh');
  if (hazaar > 0) parts.push(underThousand(hazaar) + ' hazaar');
  if (n > 0) parts.push(underThousand(n));

  return parts.join(' ').trim();
}

export const TEST_CASES: ParserTestCase[] = [
  { input: 'Ramesh do hazaar udhaar', name: 'Ramesh', amount: 2000, type: 'credit' },
  { input: 'Suresh ko paanch sau diya', name: 'Suresh', amount: 500, type: 'credit' },
  { input: 'Mohan se dedh sau mila', name: 'Mohan', amount: 150, type: 'debit' },
  { input: 'Dhai hazaar Ramesh udhaar', name: 'Ramesh', amount: 2500, type: 'credit' },
  { input: 'Paune do hazaar Suresh ko diya', name: 'Suresh', amount: 1750, type: 'credit' },
  { input: 'रमेश दो हज़ार उधार', name: 'Ramesh', amount: 2000, type: 'credit' },
  { input: 'मोहन से ढाई सौ मिला', name: 'Mohan', amount: 250, type: 'debit' },
  { input: 'Ramesh 2000 udhaar', name: 'Ramesh', amount: 2000, type: 'credit' },
  { input: 'Suresh 500 diya', name: 'Suresh', amount: 500, type: 'credit' },
  { input: 'Pachchees hazaar Mohan se jama', name: 'Mohan', amount: 25000, type: 'debit' },
  { input: 'Do lakh pachaas hazaar Ramesh udhaar', name: 'Ramesh', amount: 250000, type: 'credit' },
  { input: 'Sava sau Suresh udhaar', name: 'Suresh', amount: 125, type: 'credit' },
  { input: 'Ek hazaar do sau Ramesh diya', name: 'Ramesh', amount: 1200, type: 'credit' },
  { input: 'Teen sau pachaas Mohan mila', name: 'Mohan', amount: 350, type: 'debit' },
  { input: 'Dedh hazaar Ramesh udhaar', name: 'Ramesh', amount: 1500, type: 'credit' },
  { input: 'Vikram ko char sau rupaye diya', name: 'Vikram', amount: 400, type: 'credit' },
  { input: 'Dinesh ne chaar hazaar wapas liya', name: 'Dinesh', amount: 4000, type: 'debit' },
  { input: 'Mahesh ke chhe sau baaki hai', name: 'Mahesh', amount: 600, type: 'credit' },
  { input: 'Rajesh se saat hazaar payment aaya', name: 'Rajesh', amount: 7000, type: 'debit' },
  { input: 'Mukesh ko aath sau rupay dena hai', name: 'Mukesh', amount: 800, type: 'credit' },
  { input: 'Sanjay se nau sau wapis mila', name: 'Sanjay', amount: 900, type: 'debit' },
  { input: 'Ajay das hazaar udhar', name: 'Ajay', amount: 10000, type: 'credit' },
  { input: 'Vijay gyarah sau rupaye jama', name: 'Vijay', amount: 1100, type: 'debit' },
  { input: 'Pankaj ko barah hazaar dene hai', name: 'Pankaj', amount: 12000, type: 'credit' },
  { input: 'Deepak se terah sau rupay aaye', name: 'Deepak', amount: 1300, type: 'debit' },
  { input: 'Anil chaudah hazaar bakaya', name: 'Anil', amount: 14000, type: 'credit' },
  { input: 'Sunil se pandrah sau liya', name: 'Sunil', amount: 1500, type: 'debit' },
  { input: 'Manoj bees hazaar Rs diya', name: 'Manoj', amount: 20000, type: 'credit' },
  { input: 'Kiran ko paune teen hazaar mila', name: 'Kiran', amount: 2750, type: 'debit' },
  { input: 'Gopal sava do hazaar udhaar', name: 'Gopal', amount: 2250, type: 'credit' },
  { input: 'Babu aadha hazaar diya', name: 'Babu', amount: 500, type: 'credit' },
  { input: 'Raju adha sau rupaye mile', name: 'Raju', amount: 50, type: 'debit' },
  { input: 'Suresh ek lakh rupaye udhaar', name: 'Suresh', amount: 100000, type: 'credit' },
  { input: 'Mohan se ek lac jamaa', name: 'Mohan', amount: 100000, type: 'debit' },
  { input: 'Ramesh ko paanch hajjar dia', name: 'Ramesh', amount: 5000, type: 'credit' },
  { input: 'Anita ke teen hazar aur char sau bakaya', name: 'Anita', amount: 3400, type: 'credit' },
  { input: 'Geeta se 1,500 rupees wapaas aaya', name: 'Geeta', amount: 1500, type: 'debit' },
  { input: 'Patel ko ₹3,200 di', name: 'Patel', amount: 3200, type: 'credit' },
  { input: 'Sharma se Rs. 750 li', name: 'Sharma', amount: 750, type: 'debit' },
  { input: 'Verma ek sau rupaye', name: 'Verma', amount: 100, type: 'credit' },
  { input: 'Gupta paune sau udhaar', name: 'Gupta', amount: 75, type: 'credit' },
  { input: 'Yadav ko sava hazaar diya', name: 'Yadav', amount: 1250, type: 'credit' },
  { input: 'सुरेश को पांच सौ दिया', name: 'Suresh', amount: 500, type: 'credit' },
  { input: 'दिनेश से डेढ़ हज़ार वापस', name: 'Dinesh', amount: 1500, type: 'debit' },
  { input: 'महेश सवा दो सौ उधार', name: 'Mahesh', amount: 225, type: 'credit' },
  { input: 'विजय पौने तीन सौ जमा', name: 'Vijay', amount: 275, type: 'debit' },
  { input: 'अजय दो लाख उधार', name: 'Ajay', amount: 200000, type: 'credit' },
  { input: 'संजय 1500 बाकी', name: 'Sanjay', amount: 1500, type: 'credit' },
  { input: 'पंकज से २५०० मिला', name: 'Pankaj', amount: 2500, type: 'debit' },
  { input: 'Haan Ramesh ko panch sau rupaye udhaar tha', name: 'Ramesh', amount: 500, type: 'credit' },
  { input: 'Rahul ugrahi se 4000 mila', name: 'Rahul', amount: 4000, type: 'debit' },
  { input: 'Karan se pachaas sau jama', name: 'Karan', amount: 5000, type: 'debit' },
  { input: 'Amit ko do hazaar khata likho', name: 'Amit', amount: 2000, type: 'credit' },
  { input: 'Sahil se tin hazaar cash mila', name: 'Sahil', amount: 3000, type: 'debit' },
  { input: 'Pooja ko chhe sau udhaar diya', name: 'Pooja', amount: 600, type: 'credit' },
  { input: 'Neha se saat sau payment aayi', name: 'Neha', amount: 700, type: 'debit' },
  { input: 'Tarun aath hazaar udhar baki', name: 'Tarun', amount: 8000, type: 'credit' },
  { input: 'Varun se nau sau wapas mila', name: 'Varun', amount: 900, type: 'debit' },
  { input: 'Manish das hazar rupay diya', name: 'Manish', amount: 10000, type: 'credit' },
  { input: 'Deepak gyarah hazaar udhaar', name: 'Deepak', amount: 11000, type: 'credit' },
];
