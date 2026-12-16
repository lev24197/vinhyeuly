import { describe, expect, it } from 'vitest';
import {
  COUPLE_QUIZ_CATEGORIES,
  COUPLE_QUIZ_QUESTIONS,
} from '../couplequiz/index.js';
import {
  LOVE_MATCH_PACK_META,
  LOVE_MATCH_PROMPTS,
  LOVE_MATCH_PROMPT_PACKS,
} from '../lovematch/index.js';
import {
  VIET_RIDDLES_BANK,
  VIET_RIDDLES_PACK_META,
  VIET_RIDDLES_PROMPT_PACKS,
} from '../vietriddles/index.js';
import {
  WORDLE_CATEGORIES,
  WORDLE_WORD_BANK,
  normalizeWordleInput,
} from '../wordle/index.js';

function normalizeKey(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function findStrictTofu(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      hits.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return hits;
}

describe('Permanent Content Quality & Zero-Tofu CI Guard (couplequiz, lovematch, vietriddles, wordle)', () => {
  it('verifies couplequiz >= 160 unique Vietnamese questions, 4 distinct options each, and strict tofu=0', () => {
    expect(COUPLE_QUIZ_QUESTIONS.length).toBeGreaterThanOrEqual(160);

    const seenIds = new Set<string>();
    const seenPrompts = new Set<string>();
    const byCategory = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const q of COUPLE_QUIZ_QUESTIONS) {
      const normId = normalizeKey(q.id);
      const normPrompt = normalizeKey(q.prompt);
      expect(seenIds.has(normId), `Duplicate couplequiz id: ${q.id}`).toBe(false);
      expect(seenPrompts.has(normPrompt), `Duplicate couplequiz prompt: ${q.prompt}`).toBe(false);
      seenIds.add(normId);
      seenPrompts.add(normPrompt);

      expect(q.prompt.trim().length).toBeGreaterThanOrEqual(10);
      expect(q.emoji.trim().length).toBeGreaterThan(0);
      expect(q.options).toHaveLength(4);
      const optSet = new Set(q.options.map((opt) => normalizeKey(opt)));
      expect(optSet.size, `Duplicate options in ${q.id}`).toBe(4);
      for (const opt of q.options) {
        expect(opt.trim().length).toBeGreaterThan(1);
      }

      byCategory.set(q.category, (byCategory.get(q.category) ?? 0) + 1);

      const hits = findStrictTofu(`${q.emoji} ${q.category} ${q.prompt} ${q.options.join(' ')}`);
      for (const hit of hits) tofuHits.push(`${q.id}:${hit}`);
    }

    for (const cat of COUPLE_QUIZ_CATEGORIES) {
      expect(byCategory.get(cat) ?? 0).toBeGreaterThanOrEqual(40);
    }
    expect(tofuHits).toEqual([]);
  });

  it('verifies lovematch >= 140 unique Vietnamese prompts across all 3 packs and strict tofu=0', () => {
    expect(LOVE_MATCH_PROMPTS.length).toBeGreaterThanOrEqual(140);

    const seenIds = new Set<string>();
    const seenQuestions = new Set<string>();
    const byPack = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const p of LOVE_MATCH_PROMPTS) {
      const normId = normalizeKey(p.id);
      const normQ = normalizeKey(p.question);
      expect(seenIds.has(normId), `Duplicate lovematch id: ${p.id}`).toBe(false);
      expect(seenQuestions.has(normQ), `Duplicate lovematch question: ${p.question}`).toBe(false);
      seenIds.add(normId);
      seenQuestions.add(normQ);

      expect(p.question.trim().length).toBeGreaterThanOrEqual(12);
      expect(p.options.length).toBeGreaterThanOrEqual(3);
      const optSet = new Set(p.options.map((opt) => normalizeKey(opt)));
      expect(optSet.size, `Duplicate options in ${p.id}`).toBe(p.options.length);
      for (const opt of p.options) {
        expect(opt.trim().length).toBeGreaterThan(1);
      }

      byPack.set(p.pack, (byPack.get(p.pack) ?? 0) + 1);

      const hits = findStrictTofu(`${p.question} ${p.options.join(' ')}`);
      for (const hit of hits) tofuHits.push(`${p.id}:${hit}`);
    }

    for (const pack of LOVE_MATCH_PROMPT_PACKS) {
      expect(byPack.get(pack) ?? 0).toBeGreaterThanOrEqual(46);
    }
    for (const [k, meta] of Object.entries(LOVE_MATCH_PACK_META)) {
      for (const hit of findStrictTofu(`${meta.emoji} ${meta.label} ${meta.description}`)) {
        tofuHits.push(`meta_${k}:${hit}`);
      }
    }
    expect(tofuHits).toEqual([]);
  });

  it('verifies vietriddles >= 120 unique Vietnamese folk riddles, valid answers/explanations, and strict tofu=0', () => {
    expect(VIET_RIDDLES_BANK.length).toBeGreaterThanOrEqual(120);

    const seenIds = new Set<string>();
    const seenQuestions = new Set<string>();
    const byPack = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const r of VIET_RIDDLES_BANK) {
      const normId = normalizeKey(r.id);
      const normQ = normalizeKey(r.question);
      expect(seenIds.has(normId), `Duplicate vietriddles id: ${r.id}`).toBe(false);
      expect(seenQuestions.has(normQ), `Duplicate vietriddles question: ${r.question}`).toBe(false);
      seenIds.add(normId);
      seenQuestions.add(normQ);

      expect(r.question.trim().length).toBeGreaterThanOrEqual(15);
      expect(r.options).toHaveLength(4);
      expect([0, 1, 2, 3]).toContain(r.answerIndex);
      const optSet = new Set(r.options.map((opt) => normalizeKey(opt)));
      expect(optSet.size, `Duplicate options in ${r.id}`).toBe(4);
      expect(r.options[r.answerIndex].trim().length).toBeGreaterThan(0);
      expect(r.explanation.trim().length).toBeGreaterThanOrEqual(10);
      expect(r.emoji.trim().length).toBeGreaterThan(0);

      byPack.set(r.pack, (byPack.get(r.pack) ?? 0) + 1);

      const hits = findStrictTofu(`${r.emoji} ${r.question} ${r.options.join(' ')} ${r.explanation}`);
      for (const hit of hits) tofuHits.push(`${r.id}:${hit}`);
    }

    for (const pack of VIET_RIDDLES_PROMPT_PACKS) {
      expect(byPack.get(pack) ?? 0).toBeGreaterThanOrEqual(30);
    }
    for (const [k, meta] of Object.entries(VIET_RIDDLES_PACK_META)) {
      for (const hit of findStrictTofu(`${meta.emoji} ${meta.label} ${meta.description}`)) {
        tofuHits.push(`meta_${k}:${hit}`);
      }
    }
    expect(tofuHits).toEqual([]);
  });

  it('verifies wordle >= 230 unique 5-letter Vietnamese entries, exact display normalization, and strict tofu=0', () => {
    expect(WORDLE_WORD_BANK.length).toBeGreaterThanOrEqual(230);

    const seenWords = new Set<string>();
    const byCategory = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const entry of WORDLE_WORD_BANK) {
      expect(entry.word).toMatch(/^[A-Z]{5}$/);
      expect(seenWords.has(entry.word), `Duplicate wordle entry: ${entry.word}`).toBe(false);
      seenWords.add(entry.word);

      expect(entry.display.trim().length).toBeGreaterThan(0);
      expect(normalizeWordleInput(entry.display)).toBe(entry.word);
      expect(entry.hint.trim().length).toBeGreaterThanOrEqual(10);

      byCategory.set(entry.category, (byCategory.get(entry.category) ?? 0) + 1);

      const hits = findStrictTofu(`${entry.word} ${entry.display} ${entry.hint} ${entry.category}`);
      for (const hit of hits) tofuHits.push(`${entry.word}:${hit}`);
    }

    for (const cat of WORDLE_CATEGORIES) {
      expect(byCategory.get(cat) ?? 0).toBeGreaterThanOrEqual(55);
    }
    expect(tofuHits).toEqual([]);
  });
});
