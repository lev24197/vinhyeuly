import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOVE_MATCH_SETTINGS,
  LOVE_MATCH_PROMPTS,
  LOVE_MATCH_PROMPT_PACKS,
  applyLoveMatchAction,
  createInitialLoveMatchState,
  getLoveMatchCompatibilityRank,
  getNextLoveMatchBotAction,
  getPendingLoveMatchBotPlayerId,
  type LoveMatchAction,
  type LoveMatchPlayerInput,
  type LoveMatchRng,
} from '../lovematch/index.js';

function createSeededRng(seedStart: number): LoveMatchRng {
  let seed = seedStart >>> 0;
  let nowMs = 1_700_000_000_000;
  return {
    nextFloat: () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    now: () => {
      nowMs += 100;
      return nowMs;
    },
  };
}

const COUPLE: LoveMatchPlayerInput[] = [
  { id: 'p1', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Ly', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const BOTS: LoveMatchPlayerInput[] = [
  { id: 'b1', name: 'Bot Gấu', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Bot Thỏ', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

describe('Đoán Ý Người Thương (lovematch) engine', () => {
  it('provides 84 unique curated Vietnamese prompts across all 3 packs with zero tofu emojis', () => {
    expect(LOVE_MATCH_PROMPTS.length).toBeGreaterThanOrEqual(84);

    const seenQuestions = new Set<string>();
    const byPack: Record<string, number> = {};
    let whoMoreCount = 0;
    let guessPartnerCount = 0;

    for (const p of LOVE_MATCH_PROMPTS) {
      expect(p.question.trim().length).toBeGreaterThanOrEqual(12);
      expect(p.options.length).toBeGreaterThanOrEqual(3);
      expect(seenQuestions.has(p.question)).toBe(false);
      seenQuestions.add(p.question);
      byPack[p.pack] = (byPack[p.pack] ?? 0) + 1;
      if (p.mode === 'who_more') whoMoreCount++;
      if (p.mode === 'guess_partner') guessPartnerCount++;

      // Ensure zero Unicode 13+ tofu emojis
      for (const str of [p.question, ...p.options]) {
        for (const ch of str) {
          const cp = ch.codePointAt(0) ?? 0;
          expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
          expect(cp >= 0x1fa70).toBe(false);
        }
      }
    }

    for (const pack of LOVE_MATCH_PROMPT_PACKS) {
      expect(byPack[pack]).toBeGreaterThanOrEqual(28);
    }
    expect(whoMoreCount).toBeGreaterThanOrEqual(30);
    expect(guessPartnerCount).toBeGreaterThanOrEqual(30);
  });

  it('handles simultaneous secret submissions, reveal matching, streak bonuses, and compatibility %', () => {
    const rng = createSeededRng(101);
    let state = createInitialLoveMatchState(COUPLE, { totalRounds: 3, pack: 'mix' }, rng);
    expect(state.phase).toBe('answering');
    expect(state.totalRounds).toBe(3);

    // P1 submits choice 0 -> stays in answering, cannot duplicate-submit
    const r1 = applyLoveMatchAction(state, { type: 'SUBMIT_CHOICE', playerId: 'p1', optionIndex: 0 }, rng);
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('answering');
    expect(r1.state.submissions.p1).toBe(0);

    const dup = applyLoveMatchAction(r1.state, { type: 'SUBMIT_CHOICE', playerId: 'p1', optionIndex: 1 }, rng);
    expect(dup.ok).toBe(false);

    // P2 submits same choice 0 -> transitions to reveal with 100% match!
    const r2 = applyLoveMatchAction(r1.state, { type: 'SUBMIT_CHOICE', playerId: 'p2', optionIndex: 0 }, rng);
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('reveal');
    expect(r2.state.lastMatched).toBe(true);
    expect(r2.state.compatibilityPct).toBe(100);
    expect(r2.state.streak).toBe(1);
    expect(r2.state.players[0].score).toBe(100);
    expect(r2.state.players[1].score).toBe(100);

    // Round 2 -> different choices -> 50% compatibility, streak resets to 0
    const next2 = applyLoveMatchAction(r2.state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(next2.ok).toBe(true);
    expect(next2.state.phase).toBe('answering');
    expect(next2.state.currentRound).toBe(2);

    const s2a = applyLoveMatchAction(next2.state, { type: 'SUBMIT_CHOICE', playerId: 'p1', optionIndex: 0 }, rng);
    const s2b = applyLoveMatchAction(s2a.state, { type: 'SUBMIT_CHOICE', playerId: 'p2', optionIndex: 1 }, rng);
    expect(s2b.ok).toBe(true);
    expect(s2b.state.phase).toBe('reveal');
    expect(s2b.state.lastMatched).toBe(false);
    expect(s2b.state.compatibilityPct).toBe(50);
    expect(s2b.state.streak).toBe(0);

    // Round 3 -> matching again -> game_over with rank
    const next3 = applyLoveMatchAction(s2b.state, { type: 'NEXT_ROUND', playerId: 'p2' }, rng);
    const s3a = applyLoveMatchAction(next3.state, { type: 'SUBMIT_CHOICE', playerId: 'p1', optionIndex: 1 }, rng);
    const s3b = applyLoveMatchAction(s3a.state, { type: 'SUBMIT_CHOICE', playerId: 'p2', optionIndex: 1 }, rng);
    expect(s3b.state.compatibilityPct).toBe(67);

    const finish = applyLoveMatchAction(s3b.state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(finish.ok).toBe(true);
    expect(finish.state.phase).toBe('game_over');
    expect(finish.state.compatibilityRank).toEqual(getLoveMatchCompatibilityRank(67));
    expect(finish.state.history).toHaveLength(3);
  });

  it('rejects unknown players, invalid option indices, and unknown actions cleanly', () => {
    const rng = createSeededRng(202);
    const state = createInitialLoveMatchState(COUPLE, DEFAULT_LOVE_MATCH_SETTINGS, rng);
    const snap = JSON.stringify(state);

    expect(
      applyLoveMatchAction(state, { type: 'SUBMIT_CHOICE', playerId: 'ghost', optionIndex: 0 }, rng).ok
    ).toBe(false);
    expect(
      applyLoveMatchAction(state, { type: 'SUBMIT_CHOICE', playerId: 'p1', optionIndex: 99 }, rng).ok
    ).toBe(false);

    const bad = applyLoveMatchAction(
      state,
      { type: 'UNKNOWN_OP', playerId: 'p1' } as unknown as LoveMatchAction,
      rng
    );
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad.state)).toBe(snap);
  });

  it('completes a full 8-round Bot-vs-Bot match cleanly with exact O(1) pending bot tracking', () => {
    const rng = createSeededRng(303);
    let state = createInitialLoveMatchState(BOTS, { totalRounds: 8, pack: 'mix' }, rng);
    let steps = 0;

    while (state.phase !== 'game_over' && steps < 60) {
      const pendingId = getPendingLoveMatchBotPlayerId(state);
      const action = getNextLoveMatchBotAction(state);
      expect(pendingId).not.toBeNull();
      expect(action).not.toBeNull();
      expect(action!.playerId).toBe(pendingId);

      const res = applyLoveMatchAction(state, action!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }

    expect(state.phase).toBe('game_over');
    expect(getPendingLoveMatchBotPlayerId(state)).toBeNull();
    expect(getNextLoveMatchBotAction(state)).toBeNull();
    expect(state.history).toHaveLength(8);
    expect(state.compatibilityRank).not.toBeNull();

    // Verify human vs bot pauses cleanly on 'reveal'
    const mixed = createInitialLoveMatchState(
      [COUPLE[0], BOTS[1]],
      { totalRounds: 4, pack: 'romantic' },
      rng
    );
    const h1 = applyLoveMatchAction(mixed, { type: 'SUBMIT_CHOICE', playerId: 'p1', optionIndex: 0 }, rng);
    const bAct = getNextLoveMatchBotAction(h1.state)!;
    const rev = applyLoveMatchAction(h1.state, bAct, rng);
    expect(rev.state.phase).toBe('reveal');
    expect(getPendingLoveMatchBotPlayerId(rev.state)).toBeNull();
    expect(getNextLoveMatchBotAction(rev.state)).toBeNull();

    // Verify REMATCH resets cleanly
    const rematch = applyLoveMatchAction(state, { type: 'REMATCH', playerId: 'b1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('answering');
    expect(rematch.state.currentRound).toBe(1);
    expect(rematch.state.history).toHaveLength(0);
  });
});
