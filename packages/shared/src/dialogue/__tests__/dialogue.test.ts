import { describe, expect, it } from 'vitest';
import { GRAMMAR_LESSONS } from '../../grammar/index.js';
import {
  DIALOGUE_SCRIPTS,
  evaluateImeQuery,
  evaluateImeSelection,
  evaluateToneNumberTyping,
  evaluateUmlautTyping,
  extractDialogueGrammarIds,
  getDialogueById,
  IME_SIMULATE_ITEMS,
  PINYIN_TYPING_RULES,
  TONE_NUMBER_DRILLS,
  UMLAUT_CHALLENGE_ITEMS,
} from '../index.js';

function findStrictTofuChars(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f09f) ||
      (cp >= 0x1f0a0 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      hits.push(`U+${cp.toString(16).toUpperCase()}`);
    }
  }
  return hits;
}

describe('Dialogue Scripts & Pinyin IME Typing Curriculum', () => {
  it('provides 12 ordered survival dialogues with 4–6 turns each and valid grammar lesson links', () => {
    expect(DIALOGUE_SCRIPTS).toHaveLength(12);
    const validGrammarIds = new Set(GRAMMAR_LESSONS.map((l) => l.id));

    DIALOGUE_SCRIPTS.forEach((script, idx) => {
      expect(script.order).toBe(idx + 1);
      expect(script.id).toBe(`d${String(idx + 1).padStart(2, '0')}`);
      expect(getDialogueById(script.id)?.id).toBe(script.id);
      expect(script.turns.length).toBeGreaterThanOrEqual(4);
      expect(script.turns.length).toBeLessThanOrEqual(6);

      for (const turn of script.turns) {
        expect(turn.hanzi.trim().length).toBeGreaterThan(0);
        expect(turn.pinyin.trim().length).toBeGreaterThan(0);
        expect(turn.vietnamese.trim().length).toBeGreaterThan(0);
        expect(turn.grammarLessonIds.length).toBeGreaterThanOrEqual(1);
        for (const gid of turn.grammarLessonIds) {
          expect(validGrammarIds.has(gid), `${script.id}/${turn.id} invalid grammar link ${gid}`).toBe(true);
        }
      }

      const uniqueLinks = extractDialogueGrammarIds(script);
      expect(uniqueLinks.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('validates Pinyin typing rules, tone-number drills, simulated IME candidates, and ü/v challenge', () => {
    expect(PINYIN_TYPING_RULES).toHaveLength(5);
    expect(TONE_NUMBER_DRILLS.length).toBeGreaterThanOrEqual(20);
    expect(IME_SIMULATE_ITEMS.length).toBeGreaterThanOrEqual(16);
    expect(UMLAUT_CHALLENGE_ITEMS).toHaveLength(16);

    for (const item of TONE_NUMBER_DRILLS) {
      expect(evaluateToneNumberTyping(item, item.acceptedInputs[0]).correct).toBe(true);
      expect(evaluateToneNumberTyping(item, 'zzzz9').correct).toBe(false);
    }

    for (const item of IME_SIMULATE_ITEMS) {
      expect(item.candidates.length).toBeGreaterThanOrEqual(3);
      expect(evaluateImeQuery(item, item.expectedQuery)).toBe(true);
      expect(evaluateImeSelection(item, item.expectedQuery, item.correctCandidateIndex).correct).toBe(true);
      expect(evaluateImeSelection(item, item.expectedQuery, 99).correct).toBe(false);
      expect(evaluateImeSelection(item, 'wrongpinyin', item.correctCandidateIndex).correct).toBe(false);
    }

    // Specific Xi'an apostrophe check & v -> ü check
    const xian = IME_SIMULATE_ITEMS.find((i) => i.targetHanzi === '西安')!;
    expect(evaluateImeQuery(xian, "xi'an")).toBe(true);
    expect(evaluateImeQuery(xian, 'xian')).toBe(false);

    const nv = UMLAUT_CHALLENGE_ITEMS.find((i) => i.hanziAnchor === '女')!;
    expect(evaluateUmlautTyping(nv, 'nv').correct).toBe(true);
    expect(evaluateUmlautTyping(nv, 'nu').correct).toBe(false);

    const qu = UMLAUT_CHALLENGE_ITEMS.find((i) => i.hanziAnchor === '去')!;
    expect(evaluateUmlautTyping(qu, 'qu').correct).toBe(true);
    expect(evaluateUmlautTyping(qu, 'qv').correct).toBe(false);
  });

  it('contains ZERO strict-tofu emojis across dialogue & typing curricula', () => {
    const raw = JSON.stringify({
      DIALOGUE_SCRIPTS,
      PINYIN_TYPING_RULES,
      TONE_NUMBER_DRILLS,
      IME_SIMULATE_ITEMS,
      UMLAUT_CHALLENGE_ITEMS,
    });
    expect(findStrictTofuChars(raw)).toEqual([]);
  });
});
