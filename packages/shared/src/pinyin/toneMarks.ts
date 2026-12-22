import type { MandarinTone } from './types.js';

const TONE_VOWEL_TABLE: Record<string, readonly [string, string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à', 'a'],
  o: ['ō', 'ó', 'ǒ', 'ò', 'o'],
  e: ['ē', 'é', 'ě', 'è', 'e'],
  i: ['ī', 'í', 'ǐ', 'ì', 'i'],
  u: ['ū', 'ú', 'ǔ', 'ù', 'u'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ', 'ü'],
};

const MARKED_TO_BASE_MAP: Record<string, { vowel: string; tone: MandarinTone }> = {};
for (const [vowel, forms] of Object.entries(TONE_VOWEL_TABLE)) {
  forms.forEach((char, idx) => {
    const tone = (idx + 1) as MandarinTone;
    if (tone !== 5) {
      MARKED_TO_BASE_MAP[char] = { vowel, tone };
      MARKED_TO_BASE_MAP[char.toUpperCase()] = { vowel, tone };
    }
  });
}

const VALID_INITIALS_SORTED = [
  'zh',
  'ch',
  'sh',
  'b',
  'p',
  'm',
  'f',
  'd',
  't',
  'n',
  'l',
  'g',
  'k',
  'h',
  'j',
  'q',
  'x',
  'r',
  'z',
  'c',
  's',
] as const;

/**
 * Converts keyboard-friendly `v` (or `u:`) into `ü`.
 */
export function vToUmlaut(input: string): string {
  return input
    .replace(/u:/gi, (m) => (m[0] === 'U' ? 'Ü' : 'ü'))
    .replace(/v/g, 'ü')
    .replace(/V/g, 'Ü');
}

/**
 * Converts `ü` into keyboard-friendly `v` (standard Chinese IME convention).
 */
export function umlautToV(input: string): string {
  return input.replace(/ü/g, 'v').replace(/Ü/g, 'V');
}

/**
 * Normalizes a Pinyin base syllable (lowercase, `v`/`u:` → `ü`, removes spaces/digits/tone marks).
 */
export function normalizeBaseSyllable(raw: string): string {
  const { base } = stripToneMarks(raw);
  return vToUmlaut(base)
    .toLowerCase()
    .replace(/[1-5\s']/g, '');
}

/**
 * Strips tone diacritics or trailing tone digit (1–5) and returns `{ base, tone }`.
 */
export function stripToneMarks(input: string): { base: string; tone: MandarinTone } {
  const trimmed = input.trim();
  let detectedTone: MandarinTone = 5;
  let base = '';

  for (const ch of trimmed) {
    const entry = MARKED_TO_BASE_MAP[ch];
    if (entry) {
      base += entry.vowel;
      detectedTone = entry.tone;
    } else {
      base += ch;
    }
  }

  const digitMatch = base.match(/^(.+?)([1-5])$/);
  if (digitMatch) {
    base = digitMatch[1];
    detectedTone = Number(digitMatch[2]) as MandarinTone;
  }

  base = vToUmlaut(base.toLowerCase());
  // Restore orthographic j/q/x/y + ü -> u
  if (/^[jqxy]ü/.test(base)) {
    base = base[0] + 'u' + base.slice(2);
  }
  return { base, tone: detectedTone };
}

/**
 * Places a Mandarin tone diacritic onto a Pinyin syllable following official Hanyu Pinyin rules:
 * Priority: `a > o > e > i/u/ü`, with the `iu` / `ui` exception placing the mark on the SECOND vowel.
 * Also converts `v` → `ü` (and drops dots after `j/q/x/y` where `ü` is written `u`).
 */
export function applyToneMark(rawBase: string, tone: MandarinTone): string {
  const cleaned = stripToneMarks(rawBase).base;
  if (!cleaned) return '';

  // Normalize orthographic ü after j/q/x/y -> u
  const normalized = /^[jqxy]ü/.test(cleaned) ? cleaned[0] + 'u' + cleaned.slice(2) : cleaned;
  if (tone === 5) return normalized;

  const toneIndex = tone - 1;

  // Rule 1: `a`, `o`, `e` always take the tone mark in priority order
  for (const priorityVowel of ['a', 'o', 'e'] as const) {
    const idx = normalized.indexOf(priorityVowel);
    if (idx !== -1) {
      return (
        normalized.slice(0, idx) +
        TONE_VOWEL_TABLE[priorityVowel][toneIndex] +
        normalized.slice(idx + 1)
      );
    }
  }

  // Rule 2: `iu` and `ui` exception — mark goes on the second vowel (`iú`, `uì`)
  const iuIdx = normalized.indexOf('iu');
  if (iuIdx !== -1) {
    return (
      normalized.slice(0, iuIdx + 1) +
      TONE_VOWEL_TABLE.u[toneIndex] +
      normalized.slice(iuIdx + 2)
    );
  }
  const uiIdx = normalized.indexOf('ui');
  if (uiIdx !== -1) {
    return (
      normalized.slice(0, uiIdx + 1) +
      TONE_VOWEL_TABLE.i[toneIndex] +
      normalized.slice(uiIdx + 2)
    );
  }

  // Rule 3: Remaining single vowel (`i`, `u`, `ü`)
  for (const vowel of ['i', 'u', 'ü'] as const) {
    const idx = normalized.indexOf(vowel);
    if (idx !== -1) {
      return (
        normalized.slice(0, idx) +
        TONE_VOWEL_TABLE[vowel][toneIndex] +
        normalized.slice(idx + 1)
      );
    }
  }

  return normalized;
}

/**
 * Parses numbered Pinyin like `nv3`, `ni3`, `hao3`, `ma5` into `{ base, tone, marked }`.
 */
export function parseNumberedPinyin(input: string): {
  base: string;
  tone: MandarinTone;
  marked: string;
} {
  const { base, tone } = stripToneMarks(input);
  return {
    base,
    tone,
    marked: applyToneMark(base, tone),
  };
}

/**
 * Formats base syllable + tone into numbered ASCII/IME notation (`nü`, 3 → `nv3` or `nü3`).
 */
export function formatNumberedPinyin(
  base: string,
  tone: MandarinTone,
  useVForUmlaut = true
): string {
  const clean = stripToneMarks(base).base;
  const stem = useVForUmlaut ? umlautToV(clean) : clean;
  return `${stem}${tone}`;
}

/**
 * Splits a Pinyin syllable into orthographic `{ initial, final }` (handling `zh/ch/sh` first).
 * Note: `y` and `w` are treated as zero-initial orthographic forms (`initial: ''`) so the 21 true
 * Mandarin initials remain strictly accurate.
 */
export function splitSyllableParts(raw: string): { initial: string; final: string } {
  const clean = stripToneMarks(raw).base;
  for (const ini of VALID_INITIALS_SORTED) {
    if (clean.startsWith(ini)) {
      return {
        initial: ini,
        final: clean.slice(ini.length),
      };
    }
  }
  return { initial: '', final: clean };
}
