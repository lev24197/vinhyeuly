import { describe, expect, it } from 'vitest';
import {
  LOVE_STORY_SCENARIOS,
  applyLoveStoryAction,
  createInitialLoveStoryState,
  getLoveStoryRating,
  getNextLoveStoryBotAction,
  getPendingLoveStoryBotPlayerId,
  type RngProvider,
} from '../lovestory/index.js';

function createSeededRng(seedStart: number): RngProvider {
  let seed = seedStart >>> 0;
  let nowMs = 1_740_000_000_000;
  const nextU32 = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };
  return {
    rollDie: () => (nextU32() % 6) + 1,
    nextFloat: () => nextU32() / 4294967296,
    now: () => {
      nowMs += 200;
      return nowMs;
    },
  };
}

const COUPLE_PLAYERS = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

const BOT_VS_BOT = [
  { id: 'bot_1', name: 'Gấu AI', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot_2', name: 'Thỏ AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

describe('Chuyện Tình Hài Hước (lovestory) engine', () => {
  it('provides 6 rich 5-chapter Vietnamese stories (120 unique twist snippets) with zero tofu emojis', () => {
    expect(LOVE_STORY_SCENARIOS).toHaveLength(6);

    const seenOptionIds = new Set<string>();
    const seenSnippets = new Set<string>();
    let totalOptions = 0;

    for (const story of LOVE_STORY_SCENARIOS) {
      expect(story.chapters).toHaveLength(5);
      for (const ch of story.chapters) {
        expect(ch.options).toHaveLength(4);
        for (const opt of ch.options) {
          totalOptions += 1;
          expect(seenOptionIds.has(opt.id)).toBe(false);
          seenOptionIds.add(opt.id);
          expect(seenSnippets.has(opt.snippet)).toBe(false);
          seenSnippets.add(opt.snippet);
          expect(opt.snippet.trim().length).toBeGreaterThanOrEqual(15);

          const text = `${story.emoji} ${story.title} ${ch.title} ${ch.prompt} ${opt.emoji} ${opt.label} ${opt.snippet}`;
          for (const char of text) {
            const cp = char.codePointAt(0) ?? 0;
            expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
            expect(cp >= 0x1fa70).toBe(false);
          }
        }
      }
    }

    expect(totalOptions).toBe(120);
  });

  it('weaves both matching and contrasting partner twists across 5 chapters into a finished storybook', () => {
    const rng = createSeededRng(2026);
    let state = createInitialLoveStoryState(COUPLE_PLAYERS, { storyId: 'dalat_trip' }, rng);

    expect(state.phase).toBe('choosing');
    expect(state.totalChapters).toBe(5);

    // Chapter 1: Vinh & Ly pick DIFFERENT twists -> woven comedy paragraph!
    const c1OptA = state.currentChapter.options[0].id;
    const c1OptB = state.currentChapter.options[2].id;

    const r1a = applyLoveStoryAction(state, { type: 'SUBMIT_TWIST', playerId: 'vinh', optionId: c1OptA }, rng);
    expect(r1a.ok).toBe(true);
    if (!r1a.ok) return;
    state = r1a.state;
    expect(state.phase).toBe('choosing');

    // Duplicate submission rejected
    const dup = applyLoveStoryAction(state, { type: 'SUBMIT_TWIST', playerId: 'vinh', optionId: c1OptB }, rng);
    expect(dup.ok).toBe(false);

    const r1b = applyLoveStoryAction(state, { type: 'SUBMIT_TWIST', playerId: 'ly', optionId: c1OptB }, rng);
    expect(r1b.ok).toBe(true);
    if (!r1b.ok) return;
    state = r1b.state;
    expect(state.phase).toBe('reveal');
    expect(state.compiledParagraphs).toHaveLength(1);
    expect(state.compiledParagraphs[0].matchedTwists).toBe(false);
    expect(state.compiledParagraphs[0].text).toContain('Vinh');
    expect(state.compiledParagraphs[0].text).toContain('Ly');

    // Advance Chapters 2..5 with matching twists -> game_over full 5-chapter storybook!
    for (let ch = 1; ch < 5; ch++) {
      const nxt = applyLoveStoryAction(state, { type: 'NEXT_CHAPTER', playerId: 'vinh' }, rng);
      expect(nxt.ok).toBe(true);
      if (!nxt.ok) return;
      state = nxt.state;
      expect(state.phase).toBe('choosing');
      expect(state.chapterIndex).toBe(ch);

      const sameOpt = state.currentChapter.options[0].id;
      const a = applyLoveStoryAction(state, { type: 'SUBMIT_TWIST', playerId: 'vinh', optionId: sameOpt }, rng);
      expect(a.ok).toBe(true);
      if (!a.ok) return;
      state = a.state;

      const b = applyLoveStoryAction(state, { type: 'SUBMIT_TWIST', playerId: 'ly', optionId: sameOpt }, rng);
      expect(b.ok).toBe(true);
      if (!b.ok) return;
      state = b.state;
      expect(state.phase).toBe('reveal');
      expect(state.compiledParagraphs[ch].matchedTwists).toBe(true);
    }

    const fin = applyLoveStoryAction(state, { type: 'NEXT_CHAPTER', playerId: 'ly' }, rng);
    expect(fin.ok).toBe(true);
    if (!fin.ok) return;
    state = fin.state;
    expect(state.phase).toBe('game_over');
    expect(state.compiledParagraphs).toHaveLength(5);
    expect(state.romanceScore).toBeGreaterThan(0);

    // Switch story & rematch cleanly
    const sw = applyLoveStoryAction(state, { type: 'CHANGE_STORY', playerId: 'vinh', storyId: 'cooking_chaos' }, rng);
    expect(sw.ok).toBe(true);
    if (!sw.ok) return;
    expect(sw.state.phase).toBe('choosing');
    expect(sw.state.storyId).toBe('cooking_chaos');
    expect(sw.state.compiledParagraphs).toHaveLength(0);

    // Rating helper check
    expect(getLoveStoryRating(160, 80).emoji).toBe('💘');
    expect(getLoveStoryRating(60, 150).emoji).toBe('😂');
    expect(getLoveStoryRating(110, 110).emoji).toBe('✨');
  });

  it('completes full Bot-vs-Bot 5-chapter storybooks across all 6 episodes with exact O(1) pending-bot parity', () => {
    const rng = createSeededRng(777);
    for (const scenario of LOVE_STORY_SCENARIOS) {
      let state = createInitialLoveStoryState(BOT_VS_BOT, { storyId: scenario.id }, rng);

      let steps = 0;
      while (state.phase !== 'game_over' && steps < 40) {
        const pending = getPendingLoveStoryBotPlayerId(state);
        const action = getNextLoveStoryBotAction(state, rng);
        expect(pending).toBe(action?.playerId ?? null);
        expect(action).not.toBeNull();
        const res = applyLoveStoryAction(state, action!, rng);
        expect(res.ok).toBe(true);
        if (res.ok) state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.storyId).toBe(scenario.id);
      expect(state.compiledParagraphs).toHaveLength(5);
      expect(getPendingLoveStoryBotPlayerId(state)).toBeNull();
    }
  });
});
