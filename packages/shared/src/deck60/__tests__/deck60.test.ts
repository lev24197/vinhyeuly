import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DECK_60_DAYS,
  MISTAKE_FRIENDLY_LABELS,
  MONTH1_DAYS_1_TO_15,
  MONTH1_DAYS_16_TO_30,
  MONTH2_DAYS_31_TO_45,
  MONTH2_DAYS_46_TO_60,
  buildMistakeReviewCards,
  buildMistakeReviewDeck,
  completeDayDeck,
  createEmptyDeck60Progress,
  getDayDeck,
  getMistakeFriendlyLabel,
  getMonthDecks,
  getTopMistakeTags,
  normalizeDeck60Progress,
  recordMistakeTag,
} from '../index.js';
import type { LessonCard } from '../types.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const HANZI_CORE_PATH = resolve(THIS_DIR, '../../../../../apps/web/src/data/hanziCore.json');
const HANZI_CORE = JSON.parse(readFileSync(HANZI_CORE_PATH, 'utf8')) as Record<string, unknown>;

const BANNED_JARGON_RE =
  /\b(studio|atelier|telemetry|radar|adaptive|chao|sandhi|ime|minimal\s*pair|anki|github|gist|json|token|sync\s*code|hzs1|pwa|hsk|dashboard|overview|shadowing|freehand)\b/i;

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

describe('60-Day Tap-Card Curriculum Integrity', () => {
  it('contains all 60 consecutive days (1..60), split cleanly into 30 Month 1 and 30 Month 2 days', () => {
    expect(MONTH1_DAYS_1_TO_15).toHaveLength(15);
    expect(MONTH1_DAYS_16_TO_30).toHaveLength(15);
    expect(MONTH2_DAYS_31_TO_45).toHaveLength(15);
    expect(MONTH2_DAYS_46_TO_60).toHaveLength(15);
    expect(DECK_60_DAYS).toHaveLength(60);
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

    // getDayDeck clamping
    expect(getDayDeck(1).day).toBe(1);
    expect(getDayDeck(60).day).toBe(60);
    expect(getDayDeck(-5).day).toBe(1);
    expect(getDayDeck(999).day).toBe(60);
  });

  it('enforces strict Theory-first BEFORE bridge and Practice strictly AFTER bridge on ALL 60 days', () => {
    const seenCardIds = new Set<string>();

    for (const deck of DECK_60_DAYS) {
      expect(deck.cards.length, `Day ${deck.day} must have cards`).toBeGreaterThanOrEqual(7);
      expect(deck.cards[0].kind, `Day ${deck.day} must start with intro`).toBe('intro');

      const bridgeIndices = deck.cards
        .map((c, i) => (c.kind === 'bridge' ? i : -1))
        .filter((i) => i >= 0);

      expect(bridgeIndices, `Day ${deck.day} must have exactly 1 bridge card`).toHaveLength(1);
      const bridgeIdx = bridgeIndices[0];
      expect(bridgeIdx, `Day ${deck.day} must have theory cards before bridge`).toBeGreaterThanOrEqual(2);

      const bridgeCard = deck.cards[bridgeIdx];
      expect(bridgeCard.stage).toBe('practice');

      const beforeBridge = deck.cards.slice(0, bridgeIdx);
      const afterBridge = deck.cards.slice(bridgeIdx + 1);

      expect(afterBridge.length, `Day ${deck.day} must have >= 3 practice cards after bridge`).toBeGreaterThanOrEqual(3);
      if (bridgeCard.kind === 'bridge') {
        expect(
          bridgeCard.practiceCount,
          `Day ${deck.day} bridge.practiceCount mismatch`
        ).toBe(afterBridge.length);
      }

      for (const card of beforeBridge) {
        expect(
          card.stage,
          `Day ${deck.day} card ${card.id} before bridge must be stage "theory"`
        ).toBe('theory');
        expect(['intro', 'theory']).toContain(card.kind);
      }

      for (const card of afterBridge) {
        expect(
          card.stage,
          `Day ${deck.day} card ${card.id} after bridge must be stage "practice"`
        ).toBe('practice');
        expect(['quiz', 'listen', 'sentence', 'write', 'speak']).toContain(card.kind);
      }

      for (const card of deck.cards) {
        expect(seenCardIds.has(card.id), `Duplicate card id "${card.id}" on Day ${deck.day}`).toBe(false);
        seenCardIds.add(card.id);
      }
    }
  });

  it('enforces Zero-Scroll Card Budget across ALL 60 days', () => {
    for (const deck of DECK_60_DAYS) {
      for (const card of deck.cards) {
        if (card.kind === 'intro') {
          expect(card.goals.length, `Day ${deck.day} ${card.id} goals count`).toBeGreaterThanOrEqual(2);
          expect(card.goals.length, `Day ${deck.day} ${card.id} goals count`).toBeLessThanOrEqual(3);
        }

        if (card.kind === 'theory') {
          expect(
            card.body.length,
            `Day ${deck.day} ${card.id} theory.body too long (${card.body.length} > 220)`
          ).toBeLessThanOrEqual(220);
          if (card.miniExamples) {
            expect(
              card.miniExamples.length,
              `Day ${deck.day} ${card.id} miniExamples must be <= 2`
            ).toBeLessThanOrEqual(2);
          }

          // iPhone SE (375x667) Zero-Scroll Density Invariant across all 60 days:
          // Never pack long body + tip + audioSample + miniExamples onto a single card
          const hasAllExtras = Boolean(
            card.tip && card.audioSample && card.miniExamples && card.miniExamples.length > 0
          );
          if (hasAllExtras) {
            expect(
              card.body.length,
              `Day ${deck.day} ${card.id} dense theory card body must be <= 145`
            ).toBeLessThanOrEqual(145);
          }

          // Never duplicate audioSample.hanzi inside miniExamples
          if (card.audioSample && card.miniExamples) {
            const audioHanzi = card.audioSample.hanzi.trim();
            for (const ex of card.miniExamples) {
              expect(
                ex.hanzi.trim(),
                `Day ${deck.day} ${card.id} miniExamples duplicates audioSample "${audioHanzi}"`
              ).not.toBe(audioHanzi);
            }
          }

          // Strict Month 2 SE-safe density budget (guarantees 0 vertical overflow on 375x667)
          if (deck.month === 2) {
            expect(
              Boolean(card.audioSample && card.miniExamples && card.miniExamples.length > 0),
              `Day ${deck.day} ${card.id} Month 2 theory card must not combine BOTH audioSample and miniExamples`
            ).toBe(false);
            expect(
              card.heading.length,
              `Day ${deck.day} ${card.id} heading too long for 1-line SE fit (${card.heading.length} > 42)`
            ).toBeLessThanOrEqual(42);
            expect(
              card.body.length,
              `Day ${deck.day} ${card.id} Month 2 body too long for SE zero-scroll (${card.body.length} > 135)`
            ).toBeLessThanOrEqual(135);
            if (card.tip) {
              expect(
                card.tip.length,
                `Day ${deck.day} ${card.id} Month 2 tip too long (${card.tip.length} > 76)`
              ).toBeLessThanOrEqual(76);
            }
            if (card.audioSample) {
              expect(
                card.audioSample.hanzi.length,
                `Day ${deck.day} ${card.id} audioSample.hanzi too wide for SE audio bar (${card.audioSample.hanzi.length} > 12)`
              ).toBeLessThanOrEqual(12);
              expect(
                card.audioSample.meaning.length,
                `Day ${deck.day} ${card.id} audioSample.meaning too long (${card.audioSample.meaning.length} > 42)`
              ).toBeLessThanOrEqual(42);
            }
            if (
              card.miniExamples &&
              card.miniExamples.some((ex) => ex.hanzi.length >= 4 || ex.pinyin.length >= 13)
            ) {
              expect(
                card.tip,
                `Day ${deck.day} ${card.id} stacked miniExamples card must omit tip to stay zero-scroll on 375x667`
              ).toBeUndefined();
            }
          }
        }

        if (card.kind === 'quiz') {
          expect(card.options.length, `Day ${deck.day} ${card.id} quiz options`).toBeGreaterThanOrEqual(2);
          expect(card.options.length, `Day ${deck.day} ${card.id} quiz options`).toBeLessThanOrEqual(4);
          expect(card.correctIndex).toBeGreaterThanOrEqual(0);
          expect(card.correctIndex).toBeLessThan(card.options.length);
        }

        if (card.kind === 'listen') {
          expect(card.options.length, `Day ${deck.day} ${card.id} listen options`).toBeGreaterThanOrEqual(2);
          expect(card.options.length, `Day ${deck.day} ${card.id} listen options`).toBeLessThanOrEqual(4);
          expect(card.correctIndex).toBeGreaterThanOrEqual(0);
          expect(card.correctIndex).toBeLessThan(card.options.length);
          expect(card.speakText.trim().length).toBeGreaterThan(0);
        }

        if (card.kind === 'sentence') {
          expect(card.tiles.length, `Day ${deck.day} ${card.id} sentence tiles`).toBeGreaterThanOrEqual(3);
          expect(card.tiles.length, `Day ${deck.day} ${card.id} sentence tiles`).toBeLessThanOrEqual(6);
          const tileIds = new Set(card.tiles.map((t) => t.id));
          expect(tileIds.size, `Day ${deck.day} ${card.id} duplicate tile ids`).toBe(card.tiles.length);
          expect(card.answerIds.length).toBeGreaterThanOrEqual(3);
          for (const id of card.answerIds) {
            expect(tileIds.has(id), `Day ${deck.day} ${card.id} missing answerId "${id}"`).toBe(true);
          }
        }
      }
    }
  });

  it('contains ZERO banned AI/tech jargon and ZERO strict-tofu emojis across all 60 days & mistake labels', () => {
    for (const deck of DECK_60_DAYS) {
      const deckStrings = [deck.title, deck.subtitle, deck.tag];
      for (const s of deckStrings) {
        expect(s, `Day ${deck.day} meta jargon: "${s}"`).not.toMatch(BANNED_JARGON_RE);
        expect(hasStrictTofuEmoji(s), `Day ${deck.day} meta emoji: "${s}"`).toBe(false);
      }

      for (const card of deck.cards) {
        for (const s of collectUserFacingStrings(card)) {
          expect(s, `Day ${deck.day} ${card.id} jargon: "${s}"`).not.toMatch(BANNED_JARGON_RE);
          expect(hasStrictTofuEmoji(s), `Day ${deck.day} ${card.id} emoji: "${s}"`).toBe(false);
        }
      }
    }

    for (const [tag, label] of Object.entries(MISTAKE_FRIENDLY_LABELS)) {
      expect(label.trim().length).toBeGreaterThan(0);
      expect(label, `Mistake label "${tag}" jargon: "${label}"`).not.toMatch(BANNED_JARGON_RE);
      expect(hasStrictTofuEmoji(label), `Mistake label "${tag}" emoji`).toBe(false);
    }
  });

  it('validates 100% of write card chars exist in hanziCore.json and all mistakeTags have friendly Vietnamese labels', () => {
    let writeCount = 0;
    const unlabelledTags = new Set<string>();

    for (const deck of DECK_60_DAYS) {
      for (const card of deck.cards) {
        if (card.kind === 'write') {
          writeCount += 1;
          expect(
            HANZI_CORE[card.char],
            `Day ${deck.day} ${card.id} write char "${card.char}" missing from hanziCore.json`
          ).toBeDefined();
        }
        if ('mistakeTag' in card && card.mistakeTag) {
          if (!MISTAKE_FRIENDLY_LABELS[card.mistakeTag]) {
            unlabelledTags.add(card.mistakeTag);
          }
        }
      }
    }

    expect(writeCount).toBeGreaterThanOrEqual(25);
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

    // Mini-review completion (day: 0) does NOT pollute completedDays or currentDay
    state = completeDayDeck(
      state,
      { day: 0, scorePercent: 100, durationSec: 120 },
      '2026-03-05'
    );
    expect(state.completedDays).toEqual([1, 2, 3, 4]);
    expect(state.currentDay).toBe(5);
    expect(state.streakDays).toBe(2);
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
});
