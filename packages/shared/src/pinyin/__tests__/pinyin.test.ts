import { describe, expect, it } from 'vitest';
import {
  ALL_INITIALS,
  ALL_VALID_SYLLABLES,
  applyToneMark,
  applyToneSandhi,
  EAR_DICTATION_ITEMS,
  formatNumberedPinyin,
  getSyllableMeta,
  INITIAL_GROUPS,
  isValidPinyinSyllable,
  MANDARIN_FINALS,
  MINIMAL_PAIR_PACKS,
  parseNumberedPinyin,
  PINYIN_MODULE_VERSION,
  PINYIN_SPELLING_RULES,
  SANDHI_PRACTICE_ITEMS,
  SHADOWING_PHRASES,
  splitSyllableParts,
  stripToneMarks,
  TONE_PAIR_DRILLS_BY_KEY,
  umlautToV,
  vToUmlaut,
} from '../index.js';

describe('@mandarin-studio/shared/pinyin', () => {
  it('exports module version and exact 21 initials in 6 articulatory groups', () => {
    expect(PINYIN_MODULE_VERSION).toBe(1);
    expect(INITIAL_GROUPS).toHaveLength(6);
    expect(ALL_INITIALS).toHaveLength(21);

    const symbols = ALL_INITIALS.map((i) => i.symbol);
    expect(symbols).toEqual([
      'b', 'p', 'm', 'f',
      'd', 't', 'n', 'l',
      'g', 'k', 'h',
      'j', 'q', 'x',
      'z', 'c', 's',
      'zh', 'ch', 'sh', 'r',
    ]);
  });

  it('defines all 36 standard Mandarin finals (6 simple, 13 compound, 16 nasal, 1 er)', () => {
    expect(MANDARIN_FINALS).toHaveLength(36);
    expect(MANDARIN_FINALS.filter((f) => f.category === 'simple')).toHaveLength(6);
    expect(MANDARIN_FINALS.filter((f) => f.category === 'compound')).toHaveLength(13);
    expect(MANDARIN_FINALS.filter((f) => f.category === 'nasal-n')).toHaveLength(8);
    expect(MANDARIN_FINALS.filter((f) => f.category === 'nasal-ng')).toHaveLength(8);
    expect(MANDARIN_FINALS.filter((f) => f.category === 'special')).toHaveLength(1);
  });

  it('contains a complete valid standard Pinyin syllable matrix (~405 syllables) with zero duplicates', () => {
    expect(ALL_VALID_SYLLABLES.length).toBeGreaterThanOrEqual(395);
    expect(ALL_VALID_SYLLABLES.length).toBeLessThanOrEqual(418);

    const unique = new Set(ALL_VALID_SYLLABLES.map((s) => s.syllable));
    expect(unique.size).toBe(ALL_VALID_SYLLABLES.length);

    // Canonical valid syllables
    for (const valid of [
      'ma', 'ba', 'zhi', 'chi', 'shi', 'ri', 'zi', 'ci', 'si',
      'ju', 'qu', 'xu', 'nü', 'lü', 'er', 'yi', 'wu', 'yu',
      'yue', 'yuan', 'yun', 'yong', 'liu', 'gui', 'lun', 'xiong', 'zhuang',
    ]) {
      expect(isValidPinyinSyllable(valid), `Expected valid: ${valid}`).toBe(true);
    }

    // Also supports v -> ü lookup
    expect(isValidPinyinSyllable('nv')).toBe(true);
    expect(getSyllableMeta('lv')?.syllable).toBe('lü');

    // Invalid combinations must be excluded
    for (const invalid of ['ja', 'qa', 'xa', 'bü', 'zhü', 'fi', 'tiu', 'ki']) {
      expect(isValidPinyinSyllable(invalid), `Expected invalid: ${invalid}`).toBe(false);
    }
  });

  it('places tone marks accurately (a > o > e > i/u/ü, iu/ui second-vowel exception, v <-> ü)', () => {
    expect(applyToneMark('ma', 1)).toBe('mā');
    expect(applyToneMark('hao', 3)).toBe('hǎo');
    expect(applyToneMark('shuo', 1)).toBe('shuō');
    expect(applyToneMark('xie', 4)).toBe('xiè');
    expect(applyToneMark('ge', 1)).toBe('gē');
    expect(applyToneMark('ma', 5)).toBe('ma');

    // iu / ui exception: mark goes on the SECOND vowel!
    expect(applyToneMark('liu', 2)).toBe('liú');
    expect(applyToneMark('jiu', 3)).toBe('jiǔ');
    expect(applyToneMark('gui', 4)).toBe('guì');
    expect(applyToneMark('shui', 3)).toBe('shuǐ');

    // v <-> ü conversion & j/q/x/y orthography
    expect(vToUmlaut('nv')).toBe('nü');
    expect(umlautToV('lǜ')).toBe('lǜ');
    expect(umlautToV('nü')).toBe('nv');
    expect(applyToneMark('nv', 3)).toBe('nǚ');
    expect(applyToneMark('lv', 4)).toBe('lǜ');
    expect(applyToneMark('ju', 4)).toBe('jù');
    expect(applyToneMark('jü', 1)).toBe('jū');
    expect(applyToneMark('yü', 3)).toBe('yǔ');

    // Round-trip strip & numbered parsing
    expect(stripToneMarks('nǚ')).toEqual({ base: 'nü', tone: 3 });
    expect(parseNumberedPinyin('nv3')).toEqual({ base: 'nü', tone: 3, marked: 'nǚ' });
    expect(formatNumberedPinyin('nü', 3)).toBe('nv3');
    expect(splitSyllableParts('zhōng')).toEqual({ initial: 'zh', final: 'ong' });
    expect(splitSyllableParts('yǔ')).toEqual({ initial: '', final: 'yu' });
  });

  it('includes all 5 official Pinyin spelling rules', () => {
    expect(PINYIN_SPELLING_RULES).toHaveLength(5);
    for (const rule of PINYIN_SPELLING_RULES) {
      expect(rule.titleVi.length).toBeGreaterThan(5);
      expect(rule.examples.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('computes Tone Sandhi accurately (3+3 → 2+3, 不 → bú, 一 → yí/yì, half-3rd 21)', () => {
    // 3 + 3 → 2 + 3
    const niHao = applyToneSandhi([
      { syllable: 'ni', tone: 3, hanzi: '你' },
      { syllable: 'hao', tone: 3, hanzi: '好' },
    ]);
    expect(niHao[0].surfaceTone).toBe(2);
    expect(niHao[0].markedSurface).toBe('ní');
    expect(niHao[0].ruleApplied).toBe('t3-t3');
    expect(niHao[1].surfaceTone).toBe(3);

    // 3 + 3 + 3 → 2 + 2 + 3
    const woHenHao = applyToneSandhi([
      { syllable: 'wo', tone: 3, hanzi: '我' },
      { syllable: 'hen', tone: 3, hanzi: '很' },
      { syllable: 'hao', tone: 3, hanzi: '好' },
    ]);
    expect(woHenHao.map((s) => s.surfaceTone)).toEqual([2, 2, 3]);

    // 不 before T4 → bú; 不 before T3 stays bù
    const buDui = applyToneSandhi([
      { syllable: 'bu', tone: 4, hanzi: '不' },
      { syllable: 'dui', tone: 4, hanzi: '对' },
    ]);
    expect(buDui[0].surfaceTone).toBe(2);
    expect(buDui[0].markedSurface).toBe('bú');
    expect(buDui[0].ruleApplied).toBe('bu');

    const buHao = applyToneSandhi([
      { syllable: 'bu', tone: 4, hanzi: '不' },
      { syllable: 'hao', tone: 3, hanzi: '好' },
    ]);
    expect(buHao[0].surfaceTone).toBe(4);

    // 一 before T4 → yí; 一 before T1/T2/T3 → yì
    const yiGe = applyToneSandhi([
      { syllable: 'yi', tone: 1, hanzi: '一' },
      { syllable: 'ge', tone: 4, hanzi: '个' },
    ]);
    expect(yiGe[0].surfaceTone).toBe(2);
    expect(yiGe[0].markedSurface).toBe('yí');

    const yiTian = applyToneSandhi([
      { syllable: 'yi', tone: 1, hanzi: '一' },
      { syllable: 'tian', tone: 1, hanzi: '天' },
    ]);
    expect(yiTian[0].surfaceTone).toBe(4);
    expect(yiTian[0].markedSurface).toBe('yì');

    // Half-third 21 before T1/T2/T4
    const laoShi = applyToneSandhi([
      { syllable: 'lao', tone: 3, hanzi: '老' },
      { syllable: 'shi', tone: 1, hanzi: '师' },
    ]);
    expect(laoShi[0].surfaceTone).toBe(3);
    expect(laoShi[0].halfThird).toBe(true);
    expect(laoShi[0].ruleApplied).toBe('half-t3');

    // 15 Sandhi practice items
    expect(SANDHI_PRACTICE_ITEMS).toHaveLength(15);
  });

  it('provides 10 Vietnamese minimal-pair packs, 16 tone-pair cells, ear dictation, and 20 shadowing phrases', () => {
    expect(MINIMAL_PAIR_PACKS).toHaveLength(10);
    for (const pack of MINIMAL_PAIR_PACKS) {
      expect(pack.items.length).toBeGreaterThanOrEqual(4);
    }

    // All 16 tone pairs 1-1 through 4-4 exist with 3 drills each
    for (let t1 = 1; t1 <= 4; t1++) {
      for (let t2 = 1; t2 <= 4; t2++) {
        const key = `${t1}-${t2}` as `${1 | 2 | 3 | 4}-${1 | 2 | 3 | 4}`;
        expect(TONE_PAIR_DRILLS_BY_KEY[key]?.length).toBe(3);
      }
    }

    // Ear dictation items: 3–6 syllables each
    expect(EAR_DICTATION_ITEMS.length).toBeGreaterThanOrEqual(15);
    for (const item of EAR_DICTATION_ITEMS) {
      expect(item.syllables.length).toBeGreaterThanOrEqual(3);
      expect(item.syllables.length).toBeLessThanOrEqual(6);
    }

    // 20 Shadowing phrases
    expect(SHADOWING_PHRASES).toHaveLength(20);
  });
});
