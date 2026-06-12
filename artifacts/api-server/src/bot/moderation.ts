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

/**
 * Checks if the text has meaningful content (not spam / keyboard mashing / gibberish).
 * Returns ok: false with a reason key if the content is low quality.
 */
export function checkContentQuality(text: string): { ok: boolean; reason?: string } {
  const trimmed = text.trim();

  // Must have at least 2 space-separated tokens
  const words = trimmed.split(/\s+/).filter(w => w.length > 0);
  if (words.length < 2) return { ok: false, reason: "few_words" };

  // Letters (latin + cyrillic) must be at least 40% of total characters
  const letterCount = (trimmed.match(/[a-zA-Zа-яА-ЯёЁ]/g) ?? []).length;
  if (letterCount / trimmed.length < 0.4) return { ok: false, reason: "low_letters" };

  // No run of the same character longer than 5
  if (/(.)\1{5,}/.test(trimmed)) return { ok: false, reason: "repeated_chars" };

  // If mostly consonants and no vowels → keyboard mashing
  const vowelCount = (trimmed.match(/[aeiouаеёиоуыэюяAEIOUАЕЁИОУЫЭЮЯ]/g) ?? []).length;
  const consonantCount = (trimmed.match(/[bcdfghjklmnpqrstvwxyzбвгджзйклмнпрстфхцчшщBCDFGHJKLMNPQRSTVWXYZБВГДЖЗЙКЛМНПРСТФХЦЧШЩ]/g) ?? []).length;
  if (consonantCount > 5 && vowelCount === 0) return { ok: false, reason: "no_vowels" };

  // Detect high ratio of digits/special chars (e.g. "123 456 789 000")
  const digitAndSpecial = (trimmed.match(/[\d!@#$%^&*()_+=[\]{};:'",.<>?/\\|`~]/g) ?? []).length;
  if (digitAndSpecial / trimmed.length > 0.7) return { ok: false, reason: "mostly_numbers" };

  return { ok: true };
}
