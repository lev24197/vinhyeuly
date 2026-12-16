import { describe, expect, it } from 'vitest';
import {
  COUPLE_QUIZ_CATEGORIES,
  COUPLE_QUIZ_QUESTIONS,
} from '../couplequiz/index.js';
import {
  DRAW_CATEGORIES,
  DRAW_WORD_BANK,
  normalizeVietnameseGuess,
} from '../drawguess/index.js';
import {
  HANGMAN_CATEGORIES,
  HANGMAN_DICTIONARY,
} from '../hangman/index.js';
import {
  LANTERN_COLORS,
  LANTERN_THEME_META,
  LANTERN_WISHES,
  LANTERN_WISH_THEMES,
} from '../lanternsky/index.js';
import {
  LOVE_MATCH_PACK_META,
  LOVE_MATCH_PROMPTS,
  LOVE_MATCH_PROMPT_PACKS,
} from '../lovematch/index.js';
import { LOVE_STORY_SCENARIOS } from '../lovestory/index.js';
import {
  THIS_OR_THAT_PACK_META,
  THIS_OR_THAT_PROMPTS,
  THIS_OR_THAT_PROMPT_PACKS,
} from '../thisorthat/index.js';
import {
  TRUTH_OR_DARE_MOODS,
  TRUTH_OR_DARE_PROMPTS,
} from '../truthordare/index.js';
import {
  TYPING_LOVE_PACK_META,
  TYPING_LOVE_PROMPT_PACKS,
  TYPING_LOVE_QUOTES,
} from '../typinglove/index.js';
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

describe('Permanent 11-Game Content Quality & Zero-Tofu CI Guard', () => {
  it('1. couplequiz >= 160 unique Vietnamese questions, 4 distinct options each, strict tofu=0', () => {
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

      for (const hit of findStrictTofu(`${q.emoji} ${q.category} ${q.prompt} ${q.options.join(' ')}`)) {
        tofuHits.push(`${q.id}:${hit}`);
      }
    }

    for (const cat of COUPLE_QUIZ_CATEGORIES) {
      expect(byCategory.get(cat) ?? 0).toBeGreaterThanOrEqual(40);
    }
    expect(tofuHits).toEqual([]);
  });

  it('2. lovematch >= 140 unique Vietnamese prompts across all 3 packs, strict tofu=0', () => {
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

      for (const hit of findStrictTofu(`${p.question} ${p.options.join(' ')}`)) {
        tofuHits.push(`${p.id}:${hit}`);
      }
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

  it('3. vietriddles >= 120 unique Vietnamese folk riddles, valid answers & explanations, strict tofu=0', () => {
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

      for (const hit of findStrictTofu(`${r.emoji} ${r.question} ${r.options.join(' ')} ${r.explanation}`)) {
        tofuHits.push(`${r.id}:${hit}`);
      }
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

  it('4. wordle >= 230 unique 5-letter Vietnamese entries, exact display parity, strict tofu=0', () => {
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

      for (const hit of findStrictTofu(`${entry.word} ${entry.display} ${entry.hint} ${entry.category}`)) {
        tofuHits.push(`${entry.word}:${hit}`);
      }
    }

    for (const cat of WORDLE_CATEGORIES) {
      expect(byCategory.get(cat) ?? 0).toBeGreaterThanOrEqual(55);
    }
    expect(tofuHits).toEqual([]);
  });

  it('5. truthordare >= 210 unique Vietnamese truth/dare prompts across all moods, strict tofu=0', () => {
    expect(TRUTH_OR_DARE_PROMPTS.length).toBeGreaterThanOrEqual(210);

    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();
    const byMood = new Map<string, number>();
    const byKind = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const mood of TRUTH_OR_DARE_MOODS) {
      for (const hit of findStrictTofu(mood)) tofuHits.push(`mood:${hit}`);
    }

    for (const p of TRUTH_OR_DARE_PROMPTS) {
      const normId = normalizeKey(p.id);
      const normText = normalizeKey(p.text);
      expect(seenIds.has(normId), `Duplicate truthordare id: ${p.id}`).toBe(false);
      expect(seenTexts.has(normText), `Duplicate truthordare text: ${p.text}`).toBe(false);
      seenIds.add(normId);
      seenTexts.add(normText);

      expect(p.text.trim().length).toBeGreaterThanOrEqual(10);
      expect(['truth', 'dare']).toContain(p.kind);
      byMood.set(p.mood, (byMood.get(p.mood) ?? 0) + 1);
      byKind.set(p.kind, (byKind.get(p.kind) ?? 0) + 1);

      for (const hit of findStrictTofu(`${p.mood} ${p.text}`)) {
        tofuHits.push(`${p.id}:${hit}`);
      }
    }

    for (const mood of TRUTH_OR_DARE_MOODS) {
      expect(byMood.get(mood) ?? 0).toBeGreaterThanOrEqual(60);
    }
    expect(byKind.get('truth') ?? 0).toBeGreaterThanOrEqual(100);
    expect(byKind.get('dare') ?? 0).toBeGreaterThanOrEqual(100);
    expect(tofuHits).toEqual([]);
  });

  it('6. thisorthat >= 160 unique Vietnamese couple dilemmas (40/pack × 4), strict tofu=0', () => {
    expect(THIS_OR_THAT_PROMPTS.length).toBeGreaterThanOrEqual(160);

    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const byPack = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const p of THIS_OR_THAT_PROMPTS) {
      const normId = normalizeKey(p.id);
      const normTitle = normalizeKey(p.title);
      expect(seenIds.has(normId), `Duplicate thisorthat id: ${p.id}`).toBe(false);
      expect(seenTitles.has(normTitle), `Duplicate thisorthat title: ${p.title}`).toBe(false);
      seenIds.add(normId);
      seenTitles.add(normTitle);

      expect(p.title.trim().length).toBeGreaterThanOrEqual(8);
      expect(p.optionA.label.trim().length).toBeGreaterThan(2);
      expect(p.optionB.label.trim().length).toBeGreaterThan(2);
      expect(normalizeKey(p.optionA.label)).not.toBe(normalizeKey(p.optionB.label));
      expect(p.optionA.emoji.trim().length).toBeGreaterThan(0);
      expect(p.optionB.emoji.trim().length).toBeGreaterThan(0);

      byPack.set(p.pack, (byPack.get(p.pack) ?? 0) + 1);

      for (const hit of findStrictTofu(
        `${p.title} ${p.optionA.emoji} ${p.optionA.label} ${p.optionB.emoji} ${p.optionB.label}`,
      )) {
        tofuHits.push(`${p.id}:${hit}`);
      }
    }

    for (const pack of THIS_OR_THAT_PROMPT_PACKS) {
      expect(byPack.get(pack) ?? 0).toBeGreaterThanOrEqual(40);
    }
    for (const [k, meta] of Object.entries(THIS_OR_THAT_PACK_META)) {
      for (const hit of findStrictTofu(`${meta.emoji} ${meta.label} ${meta.description}`)) {
        tofuHits.push(`meta_${k}:${hit}`);
      }
    }
    expect(tofuHits).toEqual([]);
  });

  it('7. hangman >= 360 unique Vietnamese words with hints across all 5 categories, strict tofu=0', () => {
    expect(HANGMAN_DICTIONARY.length).toBeGreaterThanOrEqual(360);

    const seenWords = new Set<string>();
    const byCategory = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const cat of HANGMAN_CATEGORIES) {
      for (const hit of findStrictTofu(cat)) tofuHits.push(`cat:${hit}`);
    }

    for (const entry of HANGMAN_DICTIONARY) {
      const normWord = normalizeKey(entry.word);
      expect(seenWords.has(normWord), `Duplicate hangman word: ${entry.word}`).toBe(false);
      seenWords.add(normWord);

      expect(entry.word.trim().length).toBeGreaterThanOrEqual(3);
      expect(entry.hint.trim().length).toBeGreaterThanOrEqual(8);
      byCategory.set(entry.category, (byCategory.get(entry.category) ?? 0) + 1);

      for (const hit of findStrictTofu(`${entry.word} ${entry.category} ${entry.hint}`)) {
        tofuHits.push(`${entry.word}:${hit}`);
      }
    }

    for (const cat of HANGMAN_CATEGORIES) {
      expect(byCategory.get(cat) ?? 0).toBeGreaterThanOrEqual(60);
    }
    expect(tofuHits).toEqual([]);
  });

  it('8. typinglove >= 140 unique Vietnamese phrases (35/pack × 4, 5–10 words), strict tofu=0', () => {
    expect(TYPING_LOVE_QUOTES.length).toBeGreaterThanOrEqual(140);

    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();
    const byPack = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const q of TYPING_LOVE_QUOTES) {
      const normId = normalizeKey(q.id);
      const normText = normalizeKey(q.text);
      expect(seenIds.has(normId), `Duplicate typinglove id: ${q.id}`).toBe(false);
      expect(seenTexts.has(normText), `Duplicate typinglove text: ${q.text}`).toBe(false);
      seenIds.add(normId);
      seenTexts.add(normText);

      expect(q.words.length).toBeGreaterThanOrEqual(5);
      expect(q.words.length).toBeLessThanOrEqual(10);
      expect(q.emoji.trim().length).toBeGreaterThan(0);

      byPack.set(q.pack, (byPack.get(q.pack) ?? 0) + 1);

      for (const hit of findStrictTofu(`${q.emoji} ${q.text}`)) {
        tofuHits.push(`${q.id}:${hit}`);
      }
    }

    for (const pack of TYPING_LOVE_PROMPT_PACKS) {
      expect(byPack.get(pack) ?? 0).toBeGreaterThanOrEqual(35);
    }
    for (const [k, meta] of Object.entries(TYPING_LOVE_PACK_META)) {
      for (const hit of findStrictTofu(`${meta.emoji} ${meta.label} ${meta.description}`)) {
        tofuHits.push(`meta_${k}:${hit}`);
      }
    }
    expect(tofuHits).toEqual([]);
  });

  it('9. lanternsky >= 80 unique Vietnamese sky-lantern wishes across all 4 themes, strict tofu=0', () => {
    expect(LANTERN_WISHES.length).toBeGreaterThanOrEqual(80);

    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();
    const byTheme = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const w of LANTERN_WISHES) {
      const normId = normalizeKey(w.id);
      const normText = normalizeKey(w.text);
      expect(seenIds.has(normId), `Duplicate lanternsky id: ${w.id}`).toBe(false);
      expect(seenTexts.has(normText), `Duplicate lanternsky wish: ${w.text}`).toBe(false);
      seenIds.add(normId);
      seenTexts.add(normText);

      expect(w.text.trim().length).toBeGreaterThanOrEqual(8);
      expect(w.emoji.trim().length).toBeGreaterThan(0);
      byTheme.set(w.theme, (byTheme.get(w.theme) ?? 0) + 1);

      for (const hit of findStrictTofu(`${w.emoji} ${w.text}`)) {
        tofuHits.push(`${w.id}:${hit}`);
      }
    }

    for (const theme of LANTERN_WISH_THEMES) {
      expect(byTheme.get(theme) ?? 0).toBeGreaterThanOrEqual(20);
    }
    for (const [k, meta] of Object.entries(LANTERN_THEME_META)) {
      for (const hit of findStrictTofu(`${meta.emoji} ${meta.label} ${meta.description}`)) {
        tofuHits.push(`theme_${k}:${hit}`);
      }
    }
    for (const [k, c] of Object.entries(LANTERN_COLORS)) {
      for (const hit of findStrictTofu(`${c.emoji} ${c.label} ${c.shortLabel}`)) {
        tofuHits.push(`color_${k}:${hit}`);
      }
    }
    expect(tofuHits).toEqual([]);
  });

  it('10. drawguess >= 280 unique drawable Vietnamese words across all 5 categories, strict tofu=0', () => {
    expect(DRAW_WORD_BANK.length).toBeGreaterThanOrEqual(280);

    const seenWords = new Set<string>();
    const byCategory = new Map<string, number>();
    const tofuHits: string[] = [];

    for (const entry of DRAW_WORD_BANK) {
      const normWord = normalizeVietnameseGuess(entry.word);
      expect(seenWords.has(normWord), `Duplicate drawguess word: ${entry.word}`).toBe(false);
      seenWords.add(normWord);

      expect(entry.word.trim().length).toBeGreaterThanOrEqual(2);
      expect([1, 2, 3]).toContain(entry.difficulty);
      byCategory.set(entry.category, (byCategory.get(entry.category) ?? 0) + 1);

      for (const hit of findStrictTofu(`${entry.word} ${entry.category}`)) {
        tofuHits.push(`${entry.word}:${hit}`);
      }
    }

    for (const cat of DRAW_CATEGORIES) {
      expect(byCategory.get(cat) ?? 0).toBeGreaterThanOrEqual(50);
    }
    expect(tofuHits).toEqual([]);
  });

  it('11. lovestory has 6 complete episodes (30 chapters, 120 unique twists), strict tofu=0', () => {
    expect(LOVE_STORY_SCENARIOS.length).toBeGreaterThanOrEqual(6);

    const seenScenarioIds = new Set<string>();
    const seenScenarioTitles = new Set<string>();
    const seenPrompts = new Set<string>();
    const seenSnippets = new Set<string>();
    const tofuHits: string[] = [];
    let totalTwists = 0;

    for (const scenario of LOVE_STORY_SCENARIOS) {
      expect(seenScenarioIds.has(scenario.id), `Duplicate scenario id: ${scenario.id}`).toBe(false);
      expect(seenScenarioTitles.has(normalizeKey(scenario.title)), `Duplicate scenario title: ${scenario.title}`).toBe(false);
      seenScenarioIds.add(scenario.id);
      seenScenarioTitles.add(normalizeKey(scenario.title));

      expect(scenario.chapters.length).toBeGreaterThanOrEqual(5);
      for (const hit of findStrictTofu(`${scenario.emoji} ${scenario.title} ${scenario.subtitle}`)) {
        tofuHits.push(`${scenario.id}:${hit}`);
      }

      for (const chapter of scenario.chapters) {
        const normPrompt = normalizeKey(chapter.prompt);
        expect(seenPrompts.has(normPrompt), `Duplicate chapter prompt in ${scenario.id}`).toBe(false);
        seenPrompts.add(normPrompt);
        expect(chapter.options).toHaveLength(4);

        for (const hit of findStrictTofu(`${chapter.title} ${chapter.prompt}`)) {
          tofuHits.push(`${scenario.id}_ch${chapter.chapterIndex}:${hit}`);
        }

        const optIds = new Set<string>();
        for (const opt of chapter.options) {
          expect(optIds.has(opt.id), `Duplicate option id ${opt.id} in ${scenario.id}`).toBe(false);
          optIds.add(opt.id);

          const normSnippet = normalizeKey(opt.snippet);
          expect(seenSnippets.has(normSnippet), `Duplicate snippet in ${scenario.id}: ${opt.snippet}`).toBe(false);
          seenSnippets.add(normSnippet);

          expect(opt.label.trim().length).toBeGreaterThan(2);
          expect(opt.snippet.trim().length).toBeGreaterThan(8);
          expect(opt.emoji.trim().length).toBeGreaterThan(0);
          totalTwists++;

          for (const hit of findStrictTofu(`${opt.emoji} ${opt.label} ${opt.snippet}`)) {
            tofuHits.push(`${scenario.id}_ch${chapter.chapterIndex}_${opt.id}:${hit}`);
          }
        }
      }
    }

    expect(totalTwists).toBeGreaterThanOrEqual(120);
    expect(tofuHits).toEqual([]);
  });
});
