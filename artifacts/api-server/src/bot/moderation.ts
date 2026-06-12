const BANNED_PATTERNS: RegExp[] = [
  // Sexual content — direct and masked
  /\bs[e3]x(u[a@]l)?\b/i,
  /\bp[o0]rn(o)?\b/i,
  /\b[e3]r[o0]t[i1]c\b/i,
  /\bpr[o0]stit/i,
  /\besc[o0]rt\b/i,
  /\bintim(ate|ny|naya)?\b/i,
  /\bсекс\b/i,
  /\bпорно\b/i,
  /\bпроститу/i,
  /\bинтим/i,
  /\bэскорт\b/i,
  /\bпутана\b/i,
  /\bсексуал/i,
  /\bxxx\b/i,
  /\bnude[s]?\b/i,
  /\bнагой\b/i,
  /\bголый\b/i,
  /\bголая\b/i,
  /\bonlyfan/i,
  /\bcamgirl\b/i,
  /\bfetish\b/i,
  /\bbdsm\b/i,

  // Drugs
  /\bdr[u]g[s]?\b/i,
  /\bнарко/i,
  /\bкокаин\b/i,
  /\bгероин\b/i,
  /\bамфет/i,
  /\bмарихуан\b/i,
  /\bкетамин\b/i,
  /\bheroin\b/i,
  /\bcocaine\b/i,
  /\bweed\b/i,
  /\bmarijuana\b/i,
  /\bamphetamin/i,
  /\bmeth\b/i,
  /\bmdma\b/i,

  // Weapons
  /\bweapon[s]?\b/i,
  /\bexplosive[s]?\b/i,
  /\bbomb\b/i,
  /\bgun\b/i,
  /\бомба\b/i,
  /\bоружие\b/i,
  /\bвзрывчат/i,
  /\bпистолет\b/i,
  /\bавтомат\b/i,

  // Racism / extremism
  /\bterror/i,
  /\bextremis/i,
  /\bjihad\b/i,
  /\bnazi\b/i,
  /\bracist\b/i,
  /\bтеррор/i,
  /\bэкстремис/i,
  /\bнацист/i,
  /\bрасист/i,

  // Threats
  /\bубить\b/i,
  /\bубью\b/i,
  /\bугрожа/i,
  /\bthreat\b/i,
  /\bkill\b/i,
  /\bmurder\b/i,

  // Russian insults (мат)
  /\bбля(дь|ди|дей)?\b/i,
  /\bеба(ть|л|на|нный)?\b/i,
  /\bхуй\b/i,
  /\bхуе/i,
  /\bпиздец?\b/i,
  /\bпизд[аеуы]/i,
  /\bеб[аёуи]/i,
  /\bсука\b/i,
  /\bидиот\b/i,
  /\bмудак\b/i,
  /\bмудил/i,
  /\bдебил\b/i,
  /\bпездец\b/i,
  /\bуёбок\b/i,
  /\bблядь\b/i,

  // Fraud hints
  /\bотмыв/i,
  /\bнал\b.*\bобнал/i,
  /\bcash.*launder/i,
];

const CONTEXT_PATTERNS: RegExp[] = [
  /\b(sex|intimate|adult|18\+).*(service|meet|date|offer|provide|want)\b/i,
  /\b(looking|search|want|need).*(sex|escort|intimate|adult)\b/i,
  /\b(продам|куплю|ищу|предлагаю).*(нарко|оружие|интим|пистолет)\b/i,
];

export function moderateContent(text: string): { allowed: boolean; reason?: string } {
  const normalised = text
    .replace(/[@#$%&*_\-]/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();

  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(normalised)) {
      return { allowed: false, reason: "Prohibited content detected" };
    }
  }

  for (const pattern of CONTEXT_PATTERNS) {
    if (pattern.test(normalised)) {
      return { allowed: false, reason: "Context-based content violation" };
    }
  }

  return { allowed: true };
}

// Russian vowels and consonants
const RU_VOWELS = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/;
const RU_CONSONANTS = /[бвгджзйклмнпрстфхцчшщБВГДЖЗЙКЛМНПРСТФХЦЧШЩ]/;
const RU_SOFTSIGN = /[ьъЬЪ]/;
const EN_VOWELS = /[aeiouAEIOU]/;
const EN_CONSONANTS = /[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/;

function longestConsonantCluster(word: string): number {
  let max = 0;
  let cur = 0;
  for (const ch of word) {
    if (RU_CONSONANTS.test(ch) || EN_CONSONANTS.test(ch) || RU_SOFTSIGN.test(ch)) {
      cur++;
      max = Math.max(max, cur);
    } else {
      cur = 0;
    }
  }
  return max;
}

function hasRepetitivePattern(text: string): boolean {
  // Detect patterns like "прпрпр", "абабаб", "ыврврарв"
  const cleaned = text.toLowerCase().replace(/\s+/g, "");
  if (cleaned.length < 6) return false;
  // Check if 2–4 char substring repeats 3+ times
  for (let patLen = 2; patLen <= 4; patLen++) {
    for (let i = 0; i <= cleaned.length - patLen * 3; i++) {
      const pat = cleaned.slice(i, i + patLen);
      let count = 0;
      let pos = i;
      while (pos + patLen <= cleaned.length && cleaned.slice(pos, pos + patLen) === pat) {
        count++;
        pos += patLen;
      }
      if (count >= 3) return true;
    }
  }
  return false;
}

/**
 * Checks if the text has meaningful content (not spam / keyboard mashing / gibberish).
 */
export function checkContentQuality(text: string): { ok: boolean; reason?: string } {
  const trimmed = text.trim();
  const words = trimmed.split(/\s+/).filter(w => w.length > 0);

  // Must have at least 2 tokens
  if (words.length < 2) return { ok: false, reason: "few_words" };

  // Letters must be at least 40% of total characters
  const letterCount = (trimmed.match(/[a-zA-Zа-яА-ЯёЁ]/g) ?? []).length;
  if (letterCount / trimmed.length < 0.4) return { ok: false, reason: "low_letters" };

  // No run of the same character longer than 5
  if (/(.)\1{5,}/.test(trimmed)) return { ok: false, reason: "repeated_chars" };

  // Detect repetitive 2–4 char patterns (прпрпр, ыврврарв, abababab)
  if (hasRepetitivePattern(trimmed)) return { ok: false, reason: "repetitive_pattern" };

  // Detect keyboard mashing: consonant cluster >3 in any single word
  for (const word of words) {
    if (longestConsonantCluster(word) > 3) return { ok: false, reason: "consonant_cluster" };
  }

  // At least one vowel per 4 letters (no-vowel sequences in a word)
  const vowelCount = (trimmed.match(/[aeiouаеёиоуыэюяAEIOUАЕЁИОУЫЭЮЯ]/g) ?? []).length;
  const consonantCount = (trimmed.match(/[bcdfghjklmnpqrstvwxyzбвгджзйклмнпрстфхцчшщBCDFGHJKLMNPQRSTVWXYZБВГДЖЗЙКЛМНПРСТФХЦЧШЩ]/g) ?? []).length;
  if (consonantCount > 5 && vowelCount === 0) return { ok: false, reason: "no_vowels" };
  if (consonantCount > 0 && vowelCount / consonantCount < 0.15) return { ok: false, reason: "too_few_vowels" };

  // Detect high ratio of digits/special chars
  const digitAndSpecial = (trimmed.match(/[\d!@#$%^&*()_+=[\]{};:'",.<>?/\\|`~]/g) ?? []).length;
  if (digitAndSpecial / trimmed.length > 0.7) return { ok: false, reason: "mostly_numbers" };

  return { ok: true };
}
