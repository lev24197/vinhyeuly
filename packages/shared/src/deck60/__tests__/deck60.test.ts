import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ALL_DECKS_80,
  ALL_DECKS_84,
  ALL_DECKS_86,
  ALL_DECKS_90,
  DECK_60_DAYS,
  DECK_60_SUMMARIES,
  MISTAKE_FRIENDLY_LABELS,
  MONTH1_DAYS_1_TO_15,
  MONTH1_DAYS_16_TO_30,
  MONTH2_DAYS_31_TO_45,
  MONTH2_DAYS_46_TO_60,
  MONTH_CAPSTONES,
  MONTH_CAPSTONE_SUMMARIES,
  REAL_LIFE_SITUATIONS,
  SITUATION_COUNT,
  WEEKLY_CHECKPOINTS,
  WEEKLY_CHECKPOINT_SUMMARIES,
  buildMistakeReviewCards,
  buildMistakeReviewDeck,
  completeDayDeck,
  createEmptyDeck60Progress,
  getDayDeck,
  getDeckByDay,
  getMistakeFriendlyLabel,
  getMistakeTagLabel,
  getMonthCapstone,
  getMonthDecks,
  getQuickRecapItems,
  getSituationDeck,
  getTopMistakeTags,
  getWeekPracticeChars,
  getWeeklyCheckpoint,
  normalizeDeck60Progress,
  recordMistakeTag,
  toLocalDateKey,
} from '../index.js';
import { getMonth1DayDeck, MONTH1_DAYS } from '../loadMonth1.js';
import { getMonth2DayDeck, MONTH2_DAYS } from '../loadMonth2.js';
import {
  getExtraDeckByDay,
  getMonthCapstone as getExtraMonthCapstone,
  getSituationDeck as getExtraSituationDeck,
  getWeeklyCheckpoint as getExtraWeeklyCheckpoint,
} from '../loadExtra.js';
import type { LessonCard } from '../types.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const HANZI_CORE_PATH = resolve(THIS_DIR, '../../../../../apps/web/src/data/hanziCore.json');
const TYPES_FILE_PATH = resolve(THIS_DIR, '../types.ts');
const SUMMARIES_FILE_PATH = resolve(THIS_DIR, '../summaries.ts');
const LOAD_M1_PATH = resolve(THIS_DIR, '../loadMonth1.ts');
const LOAD_M2_PATH = resolve(THIS_DIR, '../loadMonth2.ts');
const LOAD_EXTRA_PATH = resolve(THIS_DIR, '../loadExtra.ts');
const SHARED_PKG_JSON_PATH = resolve(THIS_DIR, '../../../package.json');
const HANZI_CORE = JSON.parse(readFileSync(HANZI_CORE_PATH, 'utf8')) as Record<string, unknown>;

const BANNED_JARGON_RE =
  /(\b(studio|atelier|telemetry|radar|adaptive|chao|sandhi|ime|minimal\s*pair|anki|github|gist|json|token|sync\s*code|hzs1|pwa|hsk|dashboard|overview|shadowing|freehand)\b|\b0\.65x\b|\b1\.0x\b|thanh\s*mẫu|vận\s*mẫu|bản\s*đồ\s*nhiệt|hiệu\s*chuẩn|cao\s*độ\s*thuần)/iu;

const DRY_GRAMMAR_JARGON_RE =
  /(tân\s*ngữ|vị\s*ngữ|định\s*ngữ|trạng\s*ngữ|bổ\s*ngữ|chủ\s*vị|kiêm\s*ngữ|hư\s*từ|phó\s*từ|khẳng\s*định|phủ\s*định|từ\s*chỉ\s*loại)/iu;

function hasStrictTofuEmoji(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f09f) ||
      (cp >= 0x1f0a0 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      return true;
    }
  }
  return false;
}

function collectUserFacingStrings(card: LessonCard): string[] {
  switch (card.kind) {
    case 'intro':
      return [card.heading, card.summary, ...card.goals];
    case 'theory':
      return [
        card.badge,
        card.heading,
        card.body,
        ...(card.tip ? [card.tip] : []),
        ...(card.audioSample
          ? [card.audioSample.hanzi, card.audioSample.pinyin, card.audioSample.meaning]
          : []),
        ...(card.miniExamples
          ? card.miniExamples.flatMap((ex) => [ex.hanzi, ex.pinyin, ex.meaning])
          : []),
      ];
    case 'bridge':
      return [card.heading, card.body];
    case 'quiz':
      return [
        card.prompt,
        ...(card.highlight ? [card.highlight] : []),
        ...card.options,
        card.explain,
      ];
    case 'listen':
      return [
        card.prompt,
        ...(card.displayHint ? [card.displayHint] : []),
        ...card.options.flatMap((o) => (o.sub ? [o.label, o.sub] : [o.label])),
        card.explain,
      ];
    case 'sentence':
      return [
        card.prompt,
        ...card.tiles.flatMap((t) => [t.hanzi, t.pinyin, t.gloss]),
        card.explain,
      ];
    case 'write':
      // Intentionally excludes internal enum `card.mode` ('trace' | 'guided' | 'freehand')
      return [card.prompt, card.char, card.pinyin, card.hint];
    case 'speak':
      return [card.prompt, card.hanzi, card.pinyin, card.meaning, card.tip];
  }
}

describe('90-Deck Zero-Scroll Curriculum Integrity (60 Days + 20 Situations + 8 Checkpoints + 2 Month Capstones)', () => {
  it('contains all 60 consecutive days, 20 situations (101..120), 8 checkpoints (201..208), and 2 month capstones (209..210)', () => {
    expect(MONTH1_DAYS_1_TO_15).toHaveLength(15);
    expect(MONTH1_DAYS_16_TO_30).toHaveLength(15);
    expect(MONTH2_DAYS_31_TO_45).toHaveLength(15);
    expect(MONTH2_DAYS_46_TO_60).toHaveLength(15);
    expect(DECK_60_DAYS).toHaveLength(60);
    expect(REAL_LIFE_SITUATIONS).toHaveLength(20);
    expect(WEEKLY_CHECKPOINTS).toHaveLength(8);
    expect(MONTH_CAPSTONES).toHaveLength(2);
    expect(ALL_DECKS_90).toHaveLength(90);
    expect(ALL_DECKS_86).toHaveLength(90);
    expect(ALL_DECKS_84).toHaveLength(90);
    expect(ALL_DECKS_80).toHaveLength(90);
    expect(getMonthDecks(1)).toHaveLength(30);
    expect(getMonthDecks(2)).toHaveLength(30);

    let prevWeek = 1;
    DECK_60_DAYS.forEach((deck, idx) => {
      const expectedDay = idx + 1;
      expect(deck.day).toBe(expectedDay);
      expect(deck.month).toBe(expectedDay <= 30 ? 1 : 2);
      if (deck.month === 1) {
        expect(deck.week).toBeGreaterThanOrEqual(1);
        expect(deck.week).toBeLessThanOrEqual(4);
      } else {
        expect(deck.week).toBeGreaterThanOrEqual(5);
        expect(deck.week).toBeLessThanOrEqual(8);
      }
      expect(deck.week).toBeGreaterThanOrEqual(prevWeek);
      prevWeek = deck.week;
      expect(deck.title.trim().length).toBeGreaterThan(0);
      expect(deck.subtitle.trim().length).toBeGreaterThan(0);
      expect(deck.tag.trim().length).toBeGreaterThan(0);
      expect(deck.minutes).toBeGreaterThanOrEqual(5);
    });

    // 20 Real-Life Situations (101..120)
    REAL_LIFE_SITUATIONS.forEach((deck, idx) => {
      expect(deck.day).toBe(101 + idx);
      expect(deck.title.trim().length).toBeGreaterThan(0);
      expect(deck.subtitle.trim().length).toBeGreaterThan(0);
      expect(deck.tag.trim().length).toBeGreaterThan(0);
      expect(deck.minutes).toBeGreaterThanOrEqual(3);
    });

    // 8 Weekly Mini-Checkpoints (201..208, weeks 1..8)
    WEEKLY_CHECKPOINTS.forEach((deck, idx) => {
      const expectedWeek = idx + 1;
      expect(deck.day).toBe(200 + expectedWeek);
      expect(deck.week).toBe(expectedWeek);
      expect(deck.month).toBe(expectedWeek <= 4 ? 1 : 2);
      expect(deck.title.trim().length).toBeGreaterThan(0);
      expect(deck.subtitle.trim().length).toBeGreaterThan(0);
      expect(deck.tag.trim().length).toBeGreaterThan(0);
      expect(deck.minutes).toBeGreaterThanOrEqual(4);
    });

    // 2 Grand Month-End Capstones (209..210, weeks 9..10)
    MONTH_CAPSTONES.forEach((deck, idx) => {
      const expectedMonth = idx + 1;
      expect(deck.day).toBe(208 + expectedMonth);
      expect(deck.month).toBe(expectedMonth);
      expect(deck.week).toBe(8 + expectedMonth);
      expect(deck.title.trim().length).toBeGreaterThan(0);
      expect(deck.subtitle.trim().length).toBeGreaterThan(0);
      expect(deck.tag.trim().length).toBeGreaterThan(0);
      expect(deck.minutes).toBeGreaterThanOrEqual(6);
      expect(deck.cards.length).toBeGreaterThanOrEqual(10);
      expect(deck.cards.length).toBeLessThanOrEqual(11);
      expect(deck.cards[0].kind === 'intro' && deck.cards[0].illustrationId).toBe('month-graduation-seal');
    });

    // Lookup helpers
    expect(getDayDeck(1).day).toBe(1);
    expect(getDayDeck(60).day).toBe(60);
    expect(getDayDeck(-5).day).toBe(1);
    expect(getDayDeck(999).day).toBe(60);

    expect(getDeckByDay(1)?.day).toBe(1);
    expect(getDeckByDay(120)?.day).toBe(120);
    expect(getDeckByDay(208)?.day).toBe(208);
    expect(getDeckByDay(209)?.day).toBe(209);
    expect(getDeckByDay(210)?.day).toBe(210);
    expect(getDeckByDay(999)).toBeUndefined();

    expect(getSituationDeck(101)?.day).toBe(101);
    expect(getSituationDeck(120)?.day).toBe(120);
    expect(getSituationDeck(1)?.day).toBe(101);
    expect(getSituationDeck(20)?.day).toBe(120);
    expect(getSituationDeck('105')?.day).toBe(105);
    expect(getSituationDeck('s120')?.day).toBe(120);
    expect(getSituationDeck(999)).toBeUndefined();

    expect(getWeeklyCheckpoint(1)?.day).toBe(201);
    expect(getWeeklyCheckpoint(8)?.day).toBe(208);
    expect(getWeeklyCheckpoint(205)?.week).toBe(5);
    expect(getWeeklyCheckpoint(9)?.day).toBe(209);
    expect(getWeeklyCheckpoint(10)?.day).toBe(210);
    expect(getWeeklyCheckpoint(209)?.week).toBe(9);
    expect(getWeeklyCheckpoint(210)?.week).toBe(10);
    expect(getWeeklyCheckpoint(11)).toBeUndefined();

    expect(getMonthCapstone(1)?.day).toBe(209);
    expect(getMonthCapstone(2)?.day).toBe(210);
    expect(getMonthCapstone(9)?.day).toBe(209);
    expect(getMonthCapstone(10)?.day).toBe(210);
    expect(getMonthCapstone(209)?.month).toBe(1);
    expect(getMonthCapstone(210)?.month).toBe(2);
    expect(getMonthCapstone(3)).toBeUndefined();
  });

  it('enforces strict Theory-first BEFORE bridge and Practice strictly AFTER bridge on ALL 90 decks', () => {
    const seenCardIds = new Set<string>();

    for (const deck of ALL_DECKS_90) {
      expect(deck.cards.length, `Deck ${deck.day} must have cards`).toBeGreaterThanOrEqual(7);
      expect(deck.cards[0].kind, `Deck ${deck.day} must start with intro`).toBe('intro');

      const bridgeIndices = deck.cards
        .map((c, i) => (c.kind === 'bridge' ? i : -1))
        .filter((i) => i >= 0);

      expect(bridgeIndices, `Deck ${deck.day} must have exactly 1 bridge card`).toHaveLength(1);
      const bridgeIdx = bridgeIndices[0];
      expect(bridgeIdx, `Deck ${deck.day} must have theory cards before bridge`).toBeGreaterThanOrEqual(2);

      const bridgeCard = deck.cards[bridgeIdx];
      expect(bridgeCard.stage).toBe('practice');

      const beforeBridge = deck.cards.slice(0, bridgeIdx);
      const afterBridge = deck.cards.slice(bridgeIdx + 1);

      expect(afterBridge.length, `Deck ${deck.day} must have >= 3 practice cards after bridge`).toBeGreaterThanOrEqual(3);
      if (bridgeCard.kind === 'bridge') {
        expect(
          bridgeCard.practiceCount,
          `Deck ${deck.day} bridge.practiceCount mismatch`
        ).toBe(afterBridge.length);
      }

      for (const card of beforeBridge) {
        expect(
          card.stage,
          `Deck ${deck.day} card ${card.id} before bridge must be stage "theory"`
        ).toBe('theory');
        expect(['intro', 'theory']).toContain(card.kind);
      }

      for (const card of afterBridge) {
        expect(
          card.stage,
          `Deck ${deck.day} card ${card.id} after bridge must be stage "practice"`
        ).toBe('practice');
        expect(['quiz', 'listen', 'sentence', 'write', 'speak']).toContain(card.kind);
      }

      for (const card of deck.cards) {
        expect(seenCardIds.has(card.id), `Duplicate card id "${card.id}" on Deck ${deck.day}`).toBe(false);
        seenCardIds.add(card.id);
      }
    }
  });

  it('enforces iPhone SE (375x667) Zero-Scroll Card Density Budget across ALL 90 decks', () => {
    for (const deck of ALL_DECKS_90) {
      const isStrictSeDeck = deck.month === 2 || deck.day >= 101;

      for (const card of deck.cards) {
        if (card.kind === 'intro') {
          expect(card.goals.length, `Deck ${deck.day} ${card.id} goals count`).toBeGreaterThanOrEqual(2);
          expect(card.goals.length, `Deck ${deck.day} ${card.id} goals count`).toBeLessThanOrEqual(3);
        }

        if (card.kind === 'theory') {
          expect(
            card.body.length,
            `Deck ${deck.day} ${card.id} theory.body too long (${card.body.length} > 220)`
          ).toBeLessThanOrEqual(220);
          if (card.miniExamples) {
            expect(
              card.miniExamples.length,
              `Deck ${deck.day} ${card.id} miniExamples must be <= 2`
            ).toBeLessThanOrEqual(2);
          }

          // Never combine BOTH audioSample and miniExamples on any theory card across all 86 decks
          expect(
            Boolean(card.audioSample && card.miniExamples && card.miniExamples.length > 0),
            `Deck ${deck.day} ${card.id} must not combine BOTH audioSample and miniExamples`
          ).toBe(false);

          // SE Large-Font margin guard: any audioSample theory card across all 86 decks must keep body <= 112
          if (card.audioSample) {
            expect(
              card.body.length,
              `Deck ${deck.day} ${card.id} audioSample theory.body too long for SE Large-Font (${card.body.length} > 112)`
            ).toBeLessThanOrEqual(112);
          }

          // Strict SE-safe density budget on Month 2, Real-Life Situations & Weekly Checkpoints
          if (isStrictSeDeck) {
            expect(
              card.heading.length,
              `Deck ${deck.day} ${card.id} heading too long for 1-line SE fit (${card.heading.length} > 42)`
            ).toBeLessThanOrEqual(42);
            expect(
              card.body.length,
              `Deck ${deck.day} ${card.id} body too long for SE zero-scroll (${card.body.length} > 135)`
            ).toBeLessThanOrEqual(135);
            if (card.tip) {
              expect(
                card.tip.length,
                `Deck ${deck.day} ${card.id} tip too long (${card.tip.length} > 76)`
              ).toBeLessThanOrEqual(76);
            }
            if (card.audioSample) {
              expect(
                card.audioSample.hanzi.length,
                `Deck ${deck.day} ${card.id} audioSample.hanzi too wide for SE audio bar (${card.audioSample.hanzi.length} > 12)`
              ).toBeLessThanOrEqual(12);
              expect(
                card.audioSample.meaning.length,
                `Deck ${deck.day} ${card.id} audioSample.meaning too long (${card.audioSample.meaning.length} > 42)`
              ).toBeLessThanOrEqual(42);
            }
            if (
              card.miniExamples &&
              card.miniExamples.some((ex) => ex.hanzi.length >= 4 || ex.pinyin.length >= 13)
            ) {
              expect(
                card.tip,
                `Deck ${deck.day} ${card.id} stacked miniExamples card must omit tip to stay zero-scroll on 375x667`
              ).toBeUndefined();
            }
          }
        }

        if (card.kind === 'quiz') {
          expect(card.options.length, `Deck ${deck.day} ${card.id} quiz options`).toBeGreaterThanOrEqual(2);
          expect(card.options.length, `Deck ${deck.day} ${card.id} quiz options`).toBeLessThanOrEqual(4);
          expect(card.correctIndex).toBeGreaterThanOrEqual(0);
          expect(card.correctIndex).toBeLessThan(card.options.length);
        }

        if (card.kind === 'listen') {
          expect(card.options.length, `Deck ${deck.day} ${card.id} listen options`).toBeGreaterThanOrEqual(2);
          expect(card.options.length, `Deck ${deck.day} ${card.id} listen options`).toBeLessThanOrEqual(4);
          expect(card.correctIndex).toBeGreaterThanOrEqual(0);
          expect(card.correctIndex).toBeLessThan(card.options.length);
          expect(card.speakText.trim().length).toBeGreaterThan(0);
          expect(
            card.speakText,
            `Deck ${deck.day} ${card.id} listen.speakText must not contain raw dash/pipe TTS glitches`
          ).not.toMatch(/[—–|]/);
        }

        if (card.kind === 'sentence') {
          expect(card.tiles.length, `Deck ${deck.day} ${card.id} sentence tiles`).toBeGreaterThanOrEqual(3);
          expect(card.tiles.length, `Deck ${deck.day} ${card.id} sentence tiles`).toBeLessThanOrEqual(6);
          const tileIds = card.tiles.map((t) => t.id);
          const tileIdSet = new Set(tileIds);
          expect(tileIdSet.size, `Deck ${deck.day} ${card.id} duplicate tile ids`).toBe(card.tiles.length);
          expect(card.answerIds.length, `Deck ${deck.day} ${card.id} must use every tile`).toBe(card.tiles.length);
          expect(new Set(card.answerIds).size, `Deck ${deck.day} ${card.id} duplicate answerIds`).toBe(card.tiles.length);
          // Tiles must be properly shuffled (never already in exact answer order)
          expect(
            tileIds.join(','),
            `Deck ${deck.day} ${card.id} sentence tiles are unshuffled (already match answerIds)`
          ).not.toBe(card.answerIds.join(','));
          const tileMap = new Map(card.tiles.map((t) => [t.id, t]));
          const assembled = card.answerIds.map((id) => {
            expect(tileIdSet.has(id), `Deck ${deck.day} ${card.id} missing answerId "${id}"`).toBe(true);
            const tile = tileMap.get(id)!;
            expect(tile.hanzi.trim().length, `Deck ${deck.day} ${card.id} tile ${id} empty hanzi`).toBeGreaterThan(0);
            expect(tile.pinyin.trim().length, `Deck ${deck.day} ${card.id} tile ${id} empty pinyin`).toBeGreaterThan(0);
            return tile.hanzi;
          });
          expect(assembled.join('').length, `Deck ${deck.day} ${card.id} assembled sentence`).toBeGreaterThanOrEqual(3);
        }

        if (card.kind === 'speak') {
          expect(
            card.hanzi.length,
            `Deck ${deck.day} ${card.id} speak.hanzi too long for SE Large-Font (${card.hanzi.length} > 10)`
          ).toBeLessThanOrEqual(10);
          expect(
            card.pinyin.length,
            `Deck ${deck.day} ${card.id} speak.pinyin too long for SE Large-Font (${card.pinyin.length} > 34)`
          ).toBeLessThanOrEqual(34);
          expect(
            card.prompt.length,
            `Deck ${deck.day} ${card.id} speak.prompt too long (${card.prompt.length} > 56)`
          ).toBeLessThanOrEqual(56);
          expect(
            card.tip.length,
            `Deck ${deck.day} ${card.id} speak.tip too long (${card.tip.length} > 74)`
          ).toBeLessThanOrEqual(74);
        }
      }
    }
  });

  it('validates all 80 bespoke CardIllustrationId SVGs (80/80 used), zero-import summaries.ts, and zero cross-import per-month loaders', () => {
    const typesSrc = readFileSync(TYPES_FILE_PATH, 'utf8');
    const unionMatch = typesSrc.match(/export type CardIllustrationId =([\s\S]*?);/);
    expect(unionMatch).toBeTruthy();
    const declaredSvgIds = Array.from(unionMatch![1].matchAll(/'([a-z0-9-]+)'/g), (m) => m[1]);
    expect(declaredSvgIds).toHaveLength(80);

    const declaredSet = new Set(declaredSvgIds);
    expect(declaredSet.size).toBe(80);

    const usedSvgIds = new Set<string>();
    for (const deck of ALL_DECKS_90) {
      for (const card of deck.cards) {
        if (card.kind === 'intro' || card.kind === 'theory') {
          expect(
            declaredSet.has(card.illustrationId),
            `Deck ${deck.day} ${card.id} uses undeclared illustrationId "${card.illustrationId}"`
          ).toBe(true);
          usedSvgIds.add(card.illustrationId);
        }
      }
    }

    // ALL 80/80 declared SVGs must be actively wired across the 90 decks
    const unusedSvgs = declaredSvgIds.filter((id) => !usedSvgIds.has(id));
    expect(unusedSvgs, `Unused SVGs found: ${unusedSvgs.join(', ')}`).toEqual([]);

    // Verify package.json exports "./deck60/{summaries,month1,month2,extra}" cleanly
    const sharedPkg = JSON.parse(readFileSync(SHARED_PKG_JSON_PATH, 'utf8')) as {
      exports?: Record<string, { import?: string; types?: string }>;
    };
    expect(sharedPkg.exports?.['./deck60/summaries']?.import).toBe('./dist/deck60/summaries.js');
    expect(sharedPkg.exports?.['./deck60/summaries']?.types).toBe('./dist/deck60/summaries.d.ts');
    expect(sharedPkg.exports?.['./deck60/month1']?.import).toBe('./dist/deck60/loadMonth1.js');
    expect(sharedPkg.exports?.['./deck60/month2']?.import).toBe('./dist/deck60/loadMonth2.js');
    expect(sharedPkg.exports?.['./deck60/extra']?.import).toBe('./dist/deck60/loadExtra.js');

    // Verify per-month granular loaders have ZERO cross-imports between slices
    const m1Src = readFileSync(LOAD_M1_PATH, 'utf8');
    const m2Src = readFileSync(LOAD_M2_PATH, 'utf8');
    const extraSrc = readFileSync(LOAD_EXTRA_PATH, 'utf8');
    expect(m1Src).not.toMatch(/month2|situations|weeklyCheckpoints|\.\/index/);
    expect(m2Src).not.toMatch(/month1|situations|weeklyCheckpoints|\.\/index/);
    expect(extraSrc).not.toMatch(/month1|month2|\.\/index/);

    expect(MONTH1_DAYS).toHaveLength(30);
    expect(getMonth1DayDeck(1).day).toBe(1);
    expect(getMonth1DayDeck(30).day).toBe(30);
    expect(MONTH2_DAYS).toHaveLength(30);
    expect(getMonth2DayDeck(31).day).toBe(31);
    expect(getMonth2DayDeck(60).day).toBe(60);
    expect(getExtraSituationDeck(101)?.day).toBe(101);
    expect(getExtraSituationDeck(120)?.day).toBe(120);
    expect(getExtraWeeklyCheckpoint(1)?.day).toBe(201);
    expect(getExtraMonthCapstone(1)?.day).toBe(209);
    expect(getExtraDeckByDay(120)?.day).toBe(120);
    expect(getExtraDeckByDay(210)?.day).toBe(210);

    // Verify cold-boot summaries.ts has ZERO runtime imports (only `import type`) and exact parity
    const summariesSrc = readFileSync(SUMMARIES_FILE_PATH, 'utf8');
    const runtimeImportLines = summariesSrc
      .split(/\r?\n/)
      .filter((line) => /^\s*import\s+(?!type\b)/.test(line));
    expect(runtimeImportLines).toEqual([]);
    expect(SITUATION_COUNT).toBe(REAL_LIFE_SITUATIONS.length);

    const pickMeta = (d: {
      day: number;
      month: 1 | 2;
      week: number;
      title: string;
      subtitle: string;
      minutes: number;
      tag: string;
    }) => ({
      day: d.day,
      month: d.month,
      week: d.week,
      title: d.title,
      subtitle: d.subtitle,
      minutes: d.minutes,
      tag: d.tag,
    });

    expect(DECK_60_SUMMARIES).toEqual(DECK_60_DAYS.map(pickMeta));
    expect(WEEKLY_CHECKPOINT_SUMMARIES).toEqual(WEEKLY_CHECKPOINTS.map(pickMeta));
    expect(MONTH_CAPSTONE_SUMMARIES).toEqual(MONTH_CAPSTONES.map(pickMeta));
  });

  it('contains ZERO banned AI/tech jargon, ZERO dry academic grammar jargon, and ZERO strict-tofu emojis across all 90 decks & mistake labels', () => {
    for (const deck of ALL_DECKS_90) {
      const deckStrings = [deck.title, deck.subtitle, deck.tag];
      for (const s of deckStrings) {
        expect(s, `Deck ${deck.day} meta jargon: "${s}"`).not.toMatch(BANNED_JARGON_RE);
        expect(s, `Deck ${deck.day} meta dry grammar: "${s}"`).not.toMatch(DRY_GRAMMAR_JARGON_RE);
        expect(hasStrictTofuEmoji(s), `Deck ${deck.day} meta emoji: "${s}"`).toBe(false);
      }

      for (const card of deck.cards) {
        for (const s of collectUserFacingStrings(card)) {
          expect(s, `Deck ${deck.day} ${card.id} jargon: "${s}"`).not.toMatch(BANNED_JARGON_RE);
          expect(s, `Deck ${deck.day} ${card.id} dry grammar: "${s}"`).not.toMatch(DRY_GRAMMAR_JARGON_RE);
          expect(hasStrictTofuEmoji(s), `Deck ${deck.day} ${card.id} emoji: "${s}"`).toBe(false);
        }
      }
    }

    for (const [tag, label] of Object.entries(MISTAKE_FRIENDLY_LABELS)) {
      expect(label.trim().length).toBeGreaterThan(0);
      expect(label, `Mistake label "${tag}" jargon: "${label}"`).not.toMatch(BANNED_JARGON_RE);
      expect(label, `Mistake label "${tag}" dry grammar: "${label}"`).not.toMatch(DRY_GRAMMAR_JARGON_RE);
      expect(hasStrictTofuEmoji(label), `Mistake label "${tag}" emoji`).toBe(false);
    }
  });

  it('enforces print-grade punctuation and clean spacing across ALL 90 decks, summaries.ts, and mistake labels', () => {
    const DOUBLE_PUNCT_RE = /[？。！?!]\s*\./u;
    const DOUBLE_SPACE_RE = / {2,}/;
    const TWO_DOTS_RE = /(?<!\.)\.\.(?!\.)/;

    const assertPrintGrade = (location: string, text: string): void => {
      expect(text, `${location} has leading/trailing whitespace: ${JSON.stringify(text)}`).toBe(text.trim());
      expect(text, `${location} has stray double punctuation: "${text}"`).not.toMatch(DOUBLE_PUNCT_RE);
      expect(text, `${location} has double spaces: "${text}"`).not.toMatch(DOUBLE_SPACE_RE);
      expect(text, `${location} has stray space before period: "${text}"`).not.toMatch(/ \./);
      expect(text, `${location} has stray double-dot typo: "${text}"`).not.toMatch(TWO_DOTS_RE);
    };

    for (const deck of ALL_DECKS_90) {
      assertPrintGrade(`Deck ${deck.day} title`, deck.title);
      assertPrintGrade(`Deck ${deck.day} subtitle`, deck.subtitle);
      assertPrintGrade(`Deck ${deck.day} tag`, deck.tag);
      for (const card of deck.cards) {
        for (const text of collectUserFacingStrings(card)) {
          assertPrintGrade(`Deck ${deck.day} ${card.id}`, text);
        }
      }
    }

    for (const summary of [
      ...DECK_60_SUMMARIES,
      ...WEEKLY_CHECKPOINT_SUMMARIES,
      ...MONTH_CAPSTONE_SUMMARIES,
    ]) {
      assertPrintGrade(`Summary ${summary.day} title`, summary.title);
      assertPrintGrade(`Summary ${summary.day} subtitle`, summary.subtitle);
      assertPrintGrade(`Summary ${summary.day} tag`, summary.tag);
    }

    for (const [tag, label] of Object.entries(MISTAKE_FRIENDLY_LABELS)) {
      assertPrintGrade(`Mistake label "${tag}"`, label);
    }
  });

  it('validates 100% of write card chars exist in hanziCore.json (incl. authentic Month-2 chars) and all mistakeTags have labels', () => {
    let writeCount = 0;
    const month2WriteChars = new Set<string>();
    const unlabelledTags = new Set<string>();

    for (const deck of ALL_DECKS_90) {
      for (const card of deck.cards) {
        if (card.kind === 'write') {
          writeCount += 1;
          expect(
            HANZI_CORE[card.char],
            `Deck ${deck.day} ${card.id} write char "${card.char}" missing from hanziCore.json`
          ).toBeDefined();
          if (deck.day >= 31 && deck.day <= 60) {
            month2WriteChars.add(card.char);
          }
        }
        if ('mistakeTag' in card && card.mistakeTag) {
          if (!MISTAKE_FRIENDLY_LABELS[card.mistakeTag]) {
            unlabelledTags.add(card.mistakeTag);
          }
        }
      }
    }

    expect(writeCount).toBeGreaterThanOrEqual(40);
    for (const expectedChar of ['着', '懂', '完', '错', '把', '放', '被', '越', '次', '离', '往', '如', '除', '慢', '快']) {
      expect(
        month2WriteChars.has(expectedChar),
        `Expected authentic Month-2 grammar char "${expectedChar}" in Month 2 write cards`
      ).toBe(true);
    }
    expect(Array.from(unlabelledTags)).toEqual([]);
  });
});

describe('60-Day Progress Engine, Streak & Mistake Review', () => {
  it('completes days, updates best scores, advances currentDay, and calculates streaks accurately', () => {
    let state = createEmptyDeck60Progress();
    expect(state.currentDay).toBe(1);
    expect(state.streakDays).toBe(0);
    expect(state.completedDays).toEqual([]);

    // Day 1 on 2026-03-01
    state = completeDayDeck(
      state,
      {
        day: 1,
        scorePercent: 80,
        durationSec: 600,
        mistakes: ['tone-1-4', 'puff-bp'],
        writingScores: [{ char: '一', score: 85 }],
        toneScores: [{ key: 'ma1', score: 78 }],
      },
      '2026-03-01'
    );
    expect(state.completedDays).toEqual([1]);
    expect(state.dayBestScores[1]).toBe(80);
    expect(state.currentDay).toBe(2);
    expect(state.streakDays).toBe(1);
    expect(state.lastStudyDate).toBe('2026-03-01');
    expect(state.totalMinutes).toBe(10);
    expect(state.mistakeCounts).toEqual({ 'tone-1-4': 1, 'puff-bp': 1 });
    expect(state.writingBestScores['一']).toBe(85);
    expect(state.toneBestScores['ma1']).toBe(78);

    // Same day Day 2 -> streak stays 1, currentDay advances to 3
    state = completeDayDeck(
      state,
      {
        day: 2,
        scorePercent: 92,
        durationSec: 480,
        mistakes: ['tone-1-4'],
        writingScores: [{ char: '一', score: 72 }], // lower score should NOT overwrite 85
      },
      '2026-03-01'
    );
    expect(state.completedDays).toEqual([1, 2]);
    expect(state.currentDay).toBe(3);
    expect(state.streakDays).toBe(1);
    expect(state.writingBestScores['一']).toBe(85);
    expect(state.mistakeCounts['tone-1-4']).toBe(2);

    // Next consecutive day (2026-03-02) -> streak becomes 2
    state = completeDayDeck(
      state,
      { day: 3, scorePercent: 100, durationSec: 300 },
      '2026-03-02'
    );
    expect(state.streakDays).toBe(2);
    expect(state.lastStudyDate).toBe('2026-03-02');
    expect(state.currentDay).toBe(4);

    // Replaying earlier Day 1 keeps currentDay at 4 and upgrades best score 80 -> 95
    state = completeDayDeck(
      state,
      { day: 1, scorePercent: 95, durationSec: 120 },
      '2026-03-02'
    );
    expect(state.dayBestScores[1]).toBe(95);
    expect(state.currentDay).toBe(4);
    expect(state.streakDays).toBe(2);

    // Skipping a day (2026-03-04) resets streak to 1
    state = completeDayDeck(
      state,
      { day: 4, scorePercent: 88, durationSec: 420 },
      '2026-03-04'
    );
    expect(state.streakDays).toBe(1);
    expect(state.lastStudyDate).toBe('2026-03-04');
    expect(state.currentDay).toBe(5);

    // Mini-review (0), Situation (101), Checkpoint (201), and Capstones (209..210) do NOT pollute completedDays or currentDay
    state = completeDayDeck(
      state,
      { day: 0, scorePercent: 100, durationSec: 120 },
      '2026-03-05'
    );
    state = completeDayDeck(
      state,
      { day: 101, scorePercent: 90, durationSec: 240, mistakes: ['dialogue-context'] },
      '2026-03-05'
    );
    state = completeDayDeck(
      state,
      { day: 201, scorePercent: 95, durationSec: 300 },
      '2026-03-06'
    );
    state = completeDayDeck(
      state,
      { day: 209, scorePercent: 96, durationSec: 420 },
      '2026-03-07'
    );
    state = completeDayDeck(
      state,
      { day: 210, scorePercent: 98, durationSec: 420 },
      '2026-03-07'
    );
    expect(state.completedDays).toEqual([1, 2, 3, 4]);
    expect(state.currentDay).toBe(5);
    expect(state.streakDays).toBe(4);
    expect(state.mistakeCounts['dialogue-context']).toBe(1);
  });

  it('uses local calendar dates via toLocalDateKey (never UTC slice) for early-morning +07:00 study & cross-year streaks', () => {
    // 05:30 AM local time on 2026-12-23 (UTC is still 2026-12-22 in UTC+7!)
    const earlyMorning = new Date(2026, 11, 23, 5, 30, 0);
    expect(toLocalDateKey(earlyMorning)).toBe('2026-12-23');

    // 00:05 AM local time on New Year's Day 2026-01-01 (UTC is still 2025-12-31 in UTC+7!)
    const newYearMorning = new Date(2026, 0, 1, 0, 5, 0);
    expect(toLocalDateKey(newYearMorning)).toBe('2026-01-01');

    // Default completeDayDeck date matches toLocalDateKey(new Date())
    const todayLocal = toLocalDateKey(new Date());
    const afterDefault = completeDayDeck(createEmptyDeck60Progress(), {
      day: 1,
      scorePercent: 90,
      durationSec: 180,
    });
    expect(afterDefault.lastStudyDate).toBe(todayLocal);
    expect(afterDefault.streakDays).toBe(1);

    // Local-calendar yesterday check across year boundary (2026-12-31 -> 2027-01-01)
    let crossYear = completeDayDeck(
      createEmptyDeck60Progress(),
      { day: 1, scorePercent: 100, durationSec: 120 },
      '2026-12-31'
    );
    crossYear = completeDayDeck(
      crossYear,
      { day: 2, scorePercent: 100, durationSec: 120 },
      '2027-01-01'
    );
    expect(crossYear.streakDays).toBe(2);
    expect(crossYear.lastStudyDate).toBe('2027-01-01');

    // Ensure summaries.ts never introduces UTC toISOString() date slicing
    const summariesSrc = readFileSync(SUMMARIES_FILE_PATH, 'utf8');
    expect(summariesSrc).not.toMatch(/toISOString\s*\(/);
  });

  it('records mistake tags, sorts top mistakes with plain Vietnamese labels, and builds 6-card mini-review decks', () => {
    let state = createEmptyDeck60Progress();
    state = recordMistakeTag(state, 'ba-sentence', 3);
    state = recordMistakeTag(state, 'tone-1-4', 2);
    state = recordMistakeTag(state, 'zhe-vs-zai', 1);

    const top = getTopMistakeTags(state.mistakeCounts, 3);
    expect(top.map((t) => t.tag)).toEqual(['ba-sentence', 'tone-1-4', 'zhe-vs-zai']);
    expect(top[0].count).toBe(3);
    expect(top[0].label).toBe(getMistakeFriendlyLabel('ba-sentence'));

    // Build targeted 6-card mini-review
    const reviewCards = buildMistakeReviewCards(state.mistakeCounts);
    expect(reviewCards).toHaveLength(6);
    const reviewIds = new Set(reviewCards.map((c) => c.id));
    expect(reviewIds.size).toBe(6);

    const targetedTags = new Set(
      reviewCards
        .map((c) => ('mistakeTag' in c ? c.mistakeTag : undefined))
        .filter((t): t is string => Boolean(t))
    );
    expect(targetedTags.has('ba-sentence')).toBe(true);
    expect(targetedTags.has('tone-1-4')).toBe(true);
    expect(targetedTags.has('zhe-vs-zai')).toBe(true);

    // Empty mistakes still produces a clean 6-card fallback review deck
    const fallbackCards = buildMistakeReviewCards({});
    expect(fallbackCards).toHaveLength(6);

    const reviewDeck = buildMistakeReviewDeck(state.mistakeCounts);
    expect(reviewDeck.day).toBe(0);
    expect(reviewDeck.minutes).toBe(2);
    expect(reviewDeck.cards[0].kind).toBe('bridge');
    expect(reviewDeck.cards).toHaveLength(7);
  });

  it('normalizes corrupted or partial progress safely', () => {
    const normalized = normalizeDeck60Progress({
      completedDays: [1, 3, 3, 99, -2, 'bad'],
      dayBestScores: { 1: 120, 3: -10, 99: 50 },
      currentDay: 500,
      streakDays: -4,
      lastStudyDate: 'not-a-date',
      totalMinutes: -99,
      mistakeCounts: { 'ba-sentence': 2, empty: 0, neg: -1 },
      writingBestScores: { 把: 105 },
      toneBestScores: { ma1: 88.6 },
    });

    expect(normalized.completedDays).toEqual([1, 3]);
    expect(normalized.dayBestScores).toEqual({ 1: 100, 3: 0 });
    expect(normalized.currentDay).toBe(60);
    expect(normalized.streakDays).toBe(0);
    expect(normalized.lastStudyDate).toBeNull();
    expect(normalized.totalMinutes).toBe(0);
    expect(normalized.mistakeCounts).toEqual({ 'ba-sentence': 2 });
    expect(normalized.writingBestScores).toEqual({ 把: 100 });
    expect(normalized.toneBestScores).toEqual({ ma1: 89 });
  });

  it('provides 4–6 clean multi-character Quick Recap spoken phrases for ALL 90 decks (plus fallback) and 8–12 valid printable Hanzi per week/month', () => {
    const starter = getQuickRecapItems(0);
    expect(starter).toHaveLength(5);
    for (const item of starter) {
      expect((item.hanzi.match(/[\u4e00-\u9fff]/gu) ?? []).length).toBeGreaterThanOrEqual(2);
      expect(item.pinyin.trim().length).toBeGreaterThan(0);
      expect(item.vi.trim().length).toBeGreaterThan(0);
      expect(item.vi).not.toMatch(BANNED_JARGON_RE);
      expect(item.vi).not.toMatch(DRY_GRAMMAR_JARGON_RE);
      expect(hasStrictTofuEmoji(item.vi)).toBe(false);
    }

    const RECAP_DOUBLE_PUNCT_RE = /[？。！?!]\s*\./u;
    for (const deck of ALL_DECKS_90) {
      const items = getQuickRecapItems(deck.day);
      expect(items.length, `Deck ${deck.day} getQuickRecapItems must have >= 4 items`).toBeGreaterThanOrEqual(4);
      expect(items.length, `Deck ${deck.day} getQuickRecapItems must have <= 6 items`).toBeLessThanOrEqual(6);
      const seenNormalizedHanzi = new Set<string>();
      for (const item of items) {
        const normKey = item.hanzi.replace(/[\s，。！？、,.!?/（）()]/g, '').trim();
        expect(
          seenNormalizedHanzi.has(normKey),
          `Deck ${deck.day} duplicate recap hanzi "${item.hanzi}"`
        ).toBe(false);
        seenNormalizedHanzi.add(normKey);

        const cjkCount = (item.hanzi.match(/[\u4e00-\u9fff]/gu) ?? []).length;
        expect(
          cjkCount,
          `Deck ${deck.day} recap item "${item.hanzi}" must be a real spoken phrase (>= 2 CJK chars, not single-char fragment)`
        ).toBeGreaterThanOrEqual(2);
        expect(item.hanzi).toBe(item.hanzi.trim());
        expect(item.pinyin.trim().length, `Deck ${deck.day} empty pinyin`).toBeGreaterThan(0);
        expect(item.pinyin).toBe(item.pinyin.trim());
        expect(item.pinyin, `Deck ${deck.day} recap pinyin must not contain typing/meta hint "${item.pinyin}"`).not.toMatch(/\(gõ:/i);
        expect(item.vi.trim().length, `Deck ${deck.day} empty vi`).toBeGreaterThan(0);
        expect(item.vi).toBe(item.vi.trim());
        expect(item.vi, `Deck ${deck.day} recap vi leaked typing/prompt prefix "${item.vi}"`).not.toMatch(/(?:^|\s)gõ:|^(?:Ghép|Sắp xếp)\b[^:]*:/iu);
        expect(item.vi, `Deck ${deck.day} recap vi double punctuation`).not.toMatch(RECAP_DOUBLE_PUNCT_RE);
        expect(item.vi, `Deck ${deck.day} recap vi double spaces`).not.toMatch(/ {2,}/);
        expect(item.vi, `Deck ${deck.day} recap jargon`).not.toMatch(BANNED_JARGON_RE);
        expect(item.vi, `Deck ${deck.day} recap dry grammar`).not.toMatch(DRY_GRAMMAR_JARGON_RE);
        expect(hasStrictTofuEmoji(item.vi), `Deck ${deck.day} recap emoji`).toBe(false);
        if (item.note) {
          expect(item.note).toBe(item.note.trim());
          expect(item.note, `Deck ${deck.day} recap note double punctuation`).not.toMatch(RECAP_DOUBLE_PUNCT_RE);
          expect(item.note, `Deck ${deck.day} recap note double spaces`).not.toMatch(/ {2,}/);
          expect(item.note, `Deck ${deck.day} recap note jargon`).not.toMatch(BANNED_JARGON_RE);
          expect(item.note, `Deck ${deck.day} recap note dry grammar`).not.toMatch(DRY_GRAMMAR_JARGON_RE);
          expect(hasStrictTofuEmoji(item.note), `Deck ${deck.day} recap note emoji`).toBe(false);
        }
      }
    }

    for (let week = 1; week <= 10; week++) {
      const chars = getWeekPracticeChars(week);
      expect(chars.length, `Week ${week} printable chars >= 6`).toBeGreaterThanOrEqual(6);
      expect(chars.length, `Week ${week} printable chars <= 12`).toBeLessThanOrEqual(12);
      if (week === 9 || week === 10) {
        expect(chars, `Capstone week ${week} must return 12 signature chars`).toHaveLength(12);
      }
      expect(new Set(chars).size, `Week ${week} duplicate printable chars`).toBe(chars.length);
      for (const ch of chars) {
        expect(
          HANZI_CORE[ch],
          `Week ${week} printable char "${ch}" missing from hanziCore.json`
        ).toBeDefined();
      }
    }
    expect(getWeekPracticeChars(209)).toEqual(getWeekPracticeChars(9));
    expect(getWeekPracticeChars(210)).toEqual(getWeekPracticeChars(10));
  });

  it('provides clean plain-Vietnamese getMistakeTagLabel and valid buildMistakeReviewDeck for every mistakeTag across all 90 decks', () => {
    const allTags = new Set<string>();
    for (const deck of ALL_DECKS_90) {
      for (const card of deck.cards) {
        if ('mistakeTag' in card && card.mistakeTag) {
          allTags.add(card.mistakeTag);
        }
      }
    }

    expect(allTags.size).toBeGreaterThanOrEqual(30);
    for (const tag of allTags) {
      const label = getMistakeTagLabel(tag);
      expect(label.trim().length, `Empty label for ${tag}`).toBeGreaterThan(0);
      expect(label, `Raw underscore in label for ${tag}`).not.toContain('_');
      expect(label, `Raw tag leaked into label for ${tag}`).not.toBe(tag);
      expect(label, `Jargon in label for ${tag}`).not.toMatch(BANNED_JARGON_RE);
      expect(hasStrictTofuEmoji(label), `Emoji in label for ${tag}`).toBe(false);

      const deck = buildMistakeReviewDeck({ [tag]: 3 });
      expect(deck.cards.length, `Review deck for ${tag}`).toBe(7);
      expect(deck.cards[0].kind).toBe('bridge');
    }
  });
});
