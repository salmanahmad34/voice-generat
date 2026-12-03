import type { LanguageMode, NormalizationResult, NumberMapping, NumberMode } from './ttsConfig.ts';

const HINDI_0_TO_99: readonly string[] = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ',
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरेसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

const HINDI_DIGITS: readonly string[] = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ',
];

const EN_ONES: readonly string[] = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];

const EN_TENS: readonly string[] = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
];

const EN_ORDINALS: Record<number, string> = {
  1: 'first',
  2: 'second',
  3: 'third',
  4: 'fourth',
  5: 'fifth',
  6: 'sixth',
  7: 'seventh',
  8: 'eighth',
  9: 'ninth',
  10: 'tenth',
  11: 'eleventh',
  12: 'twelfth',
  13: 'thirteenth',
  14: 'fourteenth',
  15: 'fifteenth',
  16: 'sixteenth',
  17: 'seventeenth',
  18: 'eighteenth',
  19: 'nineteenth',
  20: 'twentieth',
  30: 'thirtieth',
  40: 'fortieth',
  50: 'fiftieth',
  60: 'sixtieth',
  70: 'seventieth',
  80: 'eightieth',
  90: 'ninetieth',
};

const HINDI_ORDINALS: Record<number, string> = {
  1: 'पहला',
  2: 'दूसरा',
  3: 'तीसरा',
  4: 'चौथा',
  5: 'पाँचवाँ',
  6: 'छठा',
  7: 'सातवाँ',
  8: 'आठवाँ',
  9: 'नौवाँ',
  10: 'दसवाँ',
};

export function integerToHindiWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return String(num);
  const n = Math.floor(num);
  if (n === 0) return HINDI_0_TO_99[0];
  if (n < 100) return HINDI_0_TO_99[n];

  const parts: string[] = [];

  const arab = Math.floor(n / 1000000000);
  const afterArab = n % 1000000000;
  if (arab > 0) {
    parts.push(`${integerToHindiWords(arab)} अरब`);
  }

  const crore = Math.floor(afterArab / 10000000);
  const afterCrore = afterArab % 10000000;
  if (crore > 0) {
    parts.push(`${integerToHindiWords(crore)} करोड़`);
  }

  const lakh = Math.floor(afterCrore / 100000);
  const afterLakh = afterCrore % 100000;
  if (lakh > 0) {
    parts.push(`${integerToHindiWords(lakh)} लाख`);
  }

  const thousand = Math.floor(afterLakh / 1000);
  const afterThousand = afterLakh % 1000;
  if (thousand > 0) {
    parts.push(`${integerToHindiWords(thousand)} हज़ार`);
  }

  const hundred = Math.floor(afterThousand / 100);
  const remainder = afterThousand % 100;
  if (hundred > 0) {
    parts.push(`${HINDI_0_TO_99[hundred]} सौ`);
  }

  if (remainder > 0) {
    parts.push(HINDI_0_TO_99[remainder]);
  }

  return parts.join(' ');
}

function twoDigitEnglish(n: number): string {
  if (n < 20) return EN_ONES[n];
  const ten = Math.floor(n / 10);
  const rem = n % 10;
  return rem === 0 ? EN_TENS[ten] : `${EN_TENS[ten]}-${EN_ONES[rem]}`;
}

function underThousandEnglish(n: number): string {
  const hundred = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];
  if (hundred > 0) parts.push(`${EN_ONES[hundred]} hundred`);
  if (rem > 0) parts.push(twoDigitEnglish(rem));
  return parts.join(' ');
}

export function integerToEnglishWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return String(num);
  const n = Math.floor(num);
  if (n === 0) return EN_ONES[0];

  const scales = [
    { value: 1_000_000_000, label: 'billion' },
    { value: 1_000_000, label: 'million' },
    { value: 1_000, label: 'thousand' },
  ];

  let remaining = n;
  const parts: string[] = [];

  for (const scale of scales) {
    const count = Math.floor(remaining / scale.value);
    if (count > 0) {
      parts.push(`${underThousandEnglish(count)} ${scale.label}`);
      remaining %= scale.value;
    }
  }

  if (remaining > 0) {
    parts.push(underThousandEnglish(remaining));
  }

  return parts.join(' ');
}

function digitsToWords(digitStr: string, lang: 'hindi' | 'english'): string {
  return digitStr
    .split('')
    .filter((ch) => ch >= '0' && ch <= '9')
    .map((ch) => {
      const idx = Number(ch);
      return lang === 'hindi' ? HINDI_DIGITS[idx] : EN_ONES[idx];
    })
    .join(' ');
}

function decimalToWords(rawNumber: string, lang: 'hindi' | 'english'): string {
  const clean = rawNumber.replace(/,/g, '');
  const [intPart, decPart] = clean.split('.');
  const intNum = Number(intPart || '0');
  const intWords =
    lang === 'hindi' ? integerToHindiWords(intNum) : integerToEnglishWords(intNum);

  if (decPart === undefined || decPart === '') {
    return intWords;
  }

  const decWords = digitsToWords(decPart, lang);
  const pointWord = lang === 'hindi' ? 'दशमलव' : 'point';
  return `${intWords} ${pointWord} ${decWords}`;
}

function toEnglishOrdinal(num: number): string {
  if (EN_ORDINALS[num]) return EN_ORDINALS[num];
  if (num < 100) {
    const ten = Math.floor(num / 10) * 10;
    const one = num % 10;
    if (one > 0 && EN_ORDINALS[one]) {
      return `${EN_TENS[Math.floor(num / 10)]}-${EN_ORDINALS[one]}`;
    }
    return `${EN_TENS[Math.floor(ten / 10)]}th`;
  }
  const base = integerToEnglishWords(num);
  if (base.endsWith('y')) return `${base.slice(0, -1)}ieth`;
  if (base.endsWith('one')) return `${base.slice(0, -3)}first`;
  if (base.endsWith('two')) return `${base.slice(0, -3)}second`;
  if (base.endsWith('three')) return `${base.slice(0, -5)}third`;
  return `${base}th`;
}

// Common English words that signal an English context around a number in Hinglish mode
const ENGLISH_CONTEXT_WORDS = new Set([
  'part', 'chapter', 'episode', 'season', 'step', 'level', 'day', 'year', 'years',
  'month', 'months', 'percent', 'score', 'top', 'version', 'track', 'number', 'room',
  'floor', 'grade', 'class', 'am', 'pm', 'usd', 'dollars', 'dollar', 'hours', 'hour',
  'seconds', 'second', 'minutes', 'watch', 'ropes', 'accuracy', 'million', 'billion',
]);

function chooseLanguageForToken(
  fullText: string,
  matchIndex: number,
  matchLength: number,
  language: LanguageMode,
): 'hindi' | 'english' {
  if (language === 'hindi') return 'hindi';
  if (language === 'english') return 'english';

  // Hinglish mode: inspect surrounding words and script
  const before = fullText.slice(Math.max(0, matchIndex - 28), matchIndex);
  const after = fullText.slice(matchIndex + matchLength, matchIndex + matchLength + 28);
  const windowText = `${before} ${after}`;

  // Devanagari nearby -> Hindi
  if (/[\u0900-\u097F]/.test(windowText)) {
    return 'hindi';
  }

  // Rupee symbol -> Hindi in Hinglish mode
  if (/₹|Rs\.?/i.test(before)) {
    return 'hindi';
  }

  // Dollar/Euro/Pound -> English
  if (/[$€£]/.test(before)) {
    return 'english';
  }

  const beforeWords = before.toLowerCase().match(/[a-z]+/g) ?? [];
  const afterWords = after.toLowerCase().match(/[a-z]+/g) ?? [];
  const prevWord = beforeWords[beforeWords.length - 1] ?? '';
  const nextWord = afterWords[0] ?? '';

  if (ENGLISH_CONTEXT_WORDS.has(prevWord) || ENGLISH_CONTEXT_WORDS.has(nextWord)) {
    // Keep "minute" / "minutes" natural in Hinglish: "45 minute" is spoken as "पैंतालीस minute"
    if (nextWord === 'minute' || nextWord === 'minutes') {
      // Check if broader sentence has Hindi/Hinglish markers
      const sentence = fullText.slice(Math.max(0, matchIndex - 60), matchIndex + 60).toLowerCase();
      if (/\b(ke|ka|ki|hai|hain|ko|se|mein|me|aur|theek|sirf|baad|poora|naapne)\b/.test(sentence)) {
        return 'hindi';
      }
    }
    return 'english';
  }

  // Check broader Hindi/Hinglish markers
  const hasHindiMarkers = /\b(ke|ka|ki|hai|hain|ko|se|mein|me|aur|theek|sirf|baad|poora|bas|ek|rassi|rassiyan|ghanta|ghante|rupaye|saal|mahine|baje|din)\b/i.test(
    windowText,
  );
  if (hasHindiMarkers) return 'hindi';

  // Default in Hinglish mode: Hindi numbers if overall script contains Hindi/Hinglish markers, else English
  const overallHinglish = /\b(hai|hain|mein|ka|ki|ke|aur|nahi|karo|batao|to|se|ko)\b/i.test(fullText);
  return overallHinglish ? 'hindi' : 'english';
}

export function normalizeNumbersForSpeech(
  inputText: string,
  language: LanguageMode,
  numberMode: NumberMode,
): NormalizationResult {
  if (!inputText.trim() || numberMode === 'original') {
    return { normalizedText: inputText, mappings: [] };
  }

  const mappings: NumberMapping[] = [];

  // Match currencies, times, ordinals, percentages, and general numbers (comma-formatted or plain multi-digit)
  const tokenRegex =
    /(?:₹|\$|Rs\.?\s*)?(?:(?:\d{1,3}(?:,\d{2,3})+)|\d+)(?:\.\d+)?%?(?:\s*(?:st|nd|rd|th))?(?::\d{2}(?:\s*(?:AM|PM|am|pm))?)?/g;

  let result = '';
  let lastIndex = 0;

  for (const match of inputText.matchAll(tokenRegex)) {
    const raw = match[0];
    const index = match.index ?? 0;

    // Avoid matching partial words like "v2" or "mp3" unless standalone or preceded by space/punctuation
    const charBefore = index > 0 ? inputText[index - 1] : ' ';
    if (/[a-zA-Z\u0900-\u097F]/.test(charBefore) && !raw.startsWith('₹') && !raw.startsWith('$')) {
      continue;
    }

    result += inputText.slice(lastIndex, index);
    lastIndex = index + raw.length;

    const targetLang = chooseLanguageForToken(inputText, index, raw.length, language);
    let spoken = raw;

    if (numberMode === 'digits') {
      const onlyDigits = raw.replace(/\D/g, '');
      if (onlyDigits.length > 0) {
        spoken = digitsToWords(onlyDigits, targetLang);
      }
    } else {
      // Spoken words mode
      const timeMatch = raw.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM|am|pm))?$/);
      if (timeMatch) {
        const hrs = Number(timeMatch[1]);
        const mins = Number(timeMatch[2]);
        const meridiem = timeMatch[3] ? ` ${timeMatch[3].toUpperCase().split('').join(' ')}` : '';
        if (targetLang === 'hindi') {
          const hrWord = integerToHindiWords(hrs);
          const minWord = mins === 0 ? '' : ` बजकर ${integerToHindiWords(mins)} मिनट`;
          spoken = mins === 0 ? `${hrWord} बजे` : `${hrWord}${minWord}`;
        } else {
          const hrWord = integerToEnglishWords(hrs);
          const minWord =
            mins === 0 ? "o'clock" : mins < 10 ? `oh ${integerToEnglishWords(mins)}` : integerToEnglishWords(mins);
          spoken = `${hrWord} ${minWord}${meridiem}`.trim();
        }
      } else if (/^(?:₹|Rs\.?\s*)/.test(raw)) {
        const numericPart = raw.replace(/^(?:₹|Rs\.?\s*)/, '').trim();
        const words = decimalToWords(numericPart, targetLang);
        spoken = targetLang === 'hindi' ? `${words} रुपये` : `${words} rupees`;
      } else if (raw.startsWith('$')) {
        const numericPart = raw.slice(1).trim();
        const words = decimalToWords(numericPart, targetLang);
        spoken = targetLang === 'hindi' ? `${words} डॉलर` : `${words} dollars`;
      } else if (raw.endsWith('%')) {
        const numericPart = raw.slice(0, -1);
        const words = decimalToWords(numericPart, targetLang);
        spoken = targetLang === 'hindi' ? `${words} प्रतिशत` : `${words} percent`;
      } else if (/^\d+\s*(?:st|nd|rd|th)$/i.test(raw)) {
        const num = Number(raw.replace(/\D/g, ''));
        if (targetLang === 'hindi') {
          spoken = HINDI_ORDINALS[num] ?? `${integerToHindiWords(num)}वाँ`;
        } else {
          spoken = toEnglishOrdinal(num);
        }
      } else {
        const cleanDigits = raw.replace(/,/g, '');
        // Check if it looks like a 10-digit phone number or 4-6 digit OTP/PIN
        if (/^\d{7,}$/.test(cleanDigits) && !raw.includes(',')) {
          spoken = digitsToWords(cleanDigits, targetLang);
        } else if (/^(19|20)\d{2}$/.test(cleanDigits) && targetLang === 'english') {
          // Pronounce English years naturally (e.g., 2026 -> twenty twenty-six)
          const firstTwo = Number(cleanDigits.slice(0, 2));
          const lastTwo = Number(cleanDigits.slice(2));
          if (lastTwo === 0) {
            spoken = integerToEnglishWords(Number(cleanDigits));
          } else if (lastTwo < 10) {
            spoken = `${integerToEnglishWords(firstTwo)} oh ${integerToEnglishWords(lastTwo)}`;
          } else {
            spoken = `${integerToEnglishWords(firstTwo)} ${integerToEnglishWords(lastTwo)}`;
          }
        } else {
          spoken = decimalToWords(raw, targetLang);
        }
      }
    }

    mappings.push({ original: raw, spoken });
    result += spoken;
  }

  result += inputText.slice(lastIndex);
  return { normalizedText: result, mappings };
}
