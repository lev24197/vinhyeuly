import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THIS_OR_THAT_SETTINGS,
  THIS_OR_THAT_PACK_META,
  THIS_OR_THAT_PROMPTS,
  THIS_OR_THAT_PROMPT_PACKS,
  applyThisOrThatAction,
  createInitialThisOrThatState,
  getNextThisOrThatBotAction,
  getPendingThisOrThatBotPlayerId,
  getThisOrThatSyncRank,
  type RngProvider,
  type ThisOrThatPlayerInput,
} from '../thisorthat/index.js';

function createSeededRng(seed = 42): RngProvider {
  let s = seed >>> 0;
  let nowTick = 1_700_000_000_000;
  const nextFloat = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    nextFloat,
    now: () => {
      nowTick += 1000;
      return nowTick;
    },
  };
}

const HUMAN_COUPLE: ThisOrThatPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Linh', avatarId: 'bunny', color: '#0284C7', isBot: false },
];

const HUMAN_VS_BOT: ThisOrThatPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot1', name: 'Cupid Bot', avatarId: 'cat', color: '#0284C7', isBot: true },
];

const BOT_VS_BOT: ThisOrThatPlayerInput[] = [
  { id: 'bot1', name: 'Bot A', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Bot B', avatarId: 'bunny', color: '#0284C7', isBot: true },
];

function findHighUnicodeTofuCodepoints(text: string): string[] {
  const bad: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f000 && cp <= 0x1f09f) || (cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa00) {
      bad.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return bad;
}

describe('thisorthat engine (Game #68 — Chọn Một Trong Hai)', () => {
  it('ships 140 unique Vietnamese prompts (35 per pack × 4) with strict zero tofu emojis', () => {
    expect(THIS_OR_THAT_PROMPTS.length).toBe(140);

    const idSet = new Set<string>();
    const titleSet = new Set<string>();
    const packCounts: Record<string, number> = {
      love: 0,
      food: 0,
      travel: 0,
      funny: 0,
    };
    const badHits: string[] = [];

    for (const p of THIS_OR_THAT_PROMPTS) {
      expect(idSet.has(p.id)).toBe(false);
      idSet.add(p.id);

      const normTitle = p.title.trim().toLowerCase();
      expect(titleSet.has(normTitle)).toBe(false);
      titleSet.add(normTitle);

      expect(p.optionA.label.trim().length).toBeGreaterThan(2);
      expect(p.optionB.label.trim().length).toBeGreaterThan(2);
      expect(p.optionA.emoji.trim().length).toBeGreaterThan(0);
      expect(p.optionB.emoji.trim().length).toBeGreaterThan(0);

      packCounts[p.pack] = (packCounts[p.pack] ?? 0) + 1;

      const combined = `${p.title} ${p.optionA.emoji} ${p.optionA.label} ${p.optionB.emoji} ${p.optionB.label}`;
      for (const hit of findHighUnicodeTofuCodepoints(combined)) {
        badHits.push(`${p.id}:${hit}`);
      }
    }

    for (const pack of THIS_OR_THAT_PROMPT_PACKS) {
      expect(packCounts[pack]).toBe(35);
    }

    for (const meta of Object.values(THIS_OR_THAT_PACK_META)) {
      const combined = `${meta.emoji} ${meta.label} ${meta.description}`;
      for (const hit of findHighUnicodeTofuCodepoints(combined)) {
        badHits.push(`meta_${meta.id}:${hit}`);
      }
    }

    expect(badHits).toEqual([]);
  });

  it('handles simultaneous secret A/B voting, duplicate rejection, same-choice scoring, streak bonus, and mismatch reveal', () => {
    const rng = createSeededRng(101);
    let state = createInitialThisOrThatState(HUMAN_COUPLE, { totalRounds: 4, pack: 'mix' }, rng);

    expect(state.phase).toBe('choosing');
    expect(state.currentRound).toBe(1);
    expect(state.totalRounds).toBe(4);
    expect(state.pack).toBe('mix');
    expect(state.syncPct).toBe(0);

    // P1 submits A -> still choosing (secret lock)
    let res = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p1', side: 'A' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('choosing');
    expect(state.submissions.p1).toBe('A');
    expect(state.submissions.p2).toBeUndefined();

    // P1 duplicate submit rejected
    const dup = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p1', side: 'B' }, rng);
    expect(dup.ok).toBe(false);

    // NEXT_ROUND while still choosing rejected
    const earlyNext = applyThisOrThatAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(earlyNext.ok).toBe(false);

    // P2 submits A -> REVEAL with CÙNG GU 100%! (+100đ)
    res = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p2', side: 'A' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('reveal');
    expect(state.lastMatched).toBe(true);
    expect(state.lastPointsAwarded).toBe(100);
    expect(state.sameChoicesCount).toBe(1);
    expect(state.syncPct).toBe(100);
    expect(state.streak).toBe(1);
    expect(state.scores.p1).toBe(100);
    expect(state.scores.p2).toBe(100);
    expect(state.lastEvent).toContain('CÙNG GU');

    // Round 2: both pick B -> streak 2 -> +120đ
    state = applyThisOrThatAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('choosing');
    expect(state.currentRound).toBe(2);

    state = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p1', side: 'B' }, rng).state;
    state = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p2', side: 'B' }, rng).state;
    expect(state.phase).toBe('reveal');
    expect(state.lastMatched).toBe(true);
    expect(state.streak).toBe(2);
    expect(state.lastPointsAwarded).toBe(120);
    expect(state.syncPct).toBe(100);
    expect(state.scores.p1).toBe(220);

    // Round 3: mismatch (A vs B) -> +20đ, streak resets, syncPct = 2/3 -> 67%
    state = applyThisOrThatAction(state, { type: 'NEXT_ROUND', playerId: 'p2' }, rng).state;
    state = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p1', side: 'A' }, rng).state;
    state = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p2', side: 'B' }, rng).state;
    expect(state.phase).toBe('reveal');
    expect(state.lastMatched).toBe(false);
    expect(state.lastPointsAwarded).toBe(20);
    expect(state.streak).toBe(0);
    expect(state.bestStreak).toBe(2);
    expect(state.sameChoicesCount).toBe(2);
    expect(state.syncPct).toBe(67);
    expect(state.lastEvent).toContain('TRÁI NGƯỢC');

    // Round 4: mismatch again -> syncPct = 2/4 -> 50% -> NEXT_ROUND enters game_over
    state = applyThisOrThatAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng).state;
    state = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p1', side: 'B' }, rng).state;
    state = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p2', side: 'A' }, rng).state;
    expect(state.syncPct).toBe(50);

    res = applyThisOrThatAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('game_over');
    expect(state.syncRank).toEqual(getThisOrThatSyncRank(50));
    expect(state.winnerId).toBeTruthy();
    expect(state.history.length).toBe(4);
    expect(new Set(state.history.map((h) => h.promptId)).size).toBe(4);
  });

  it('supports CHANGE_PACK and REMATCH cleanly with zero repeated prompts inside a match', () => {
    const rng = createSeededRng(777);
    let state = createInitialThisOrThatState(
      HUMAN_COUPLE,
      DEFAULT_THIS_OR_THAT_SETTINGS,
      rng
    );

    // Switch to 'food' pack
    const changed = applyThisOrThatAction(
      state,
      { type: 'CHANGE_PACK', playerId: 'p1', pack: 'food' },
      rng
    );
    expect(changed.ok).toBe(true);
    state = changed.state;
    expect(state.pack).toBe('food');
    expect(state.currentPrompt.pack).toBe('food');
    expect(state.currentRound).toBe(1);

    // Play all 8 rounds and verify all prompts come from 'food' and are unique
    const seenPromptIds = new Set<string>();
    for (let r = 1; r <= 8; r += 1) {
      expect(state.currentPrompt.pack).toBe('food');
      seenPromptIds.add(state.currentPrompt.id);
      state = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p1', side: 'A' }, rng).state;
      state = applyThisOrThatAction(state, { type: 'SUBMIT_SIDE', playerId: 'p2', side: 'A' }, rng).state;
      state = applyThisOrThatAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng).state;
    }

    expect(state.phase).toBe('game_over');
    expect(state.syncPct).toBe(100);
    expect(seenPromptIds.size).toBe(8);

    // REMATCH preserves roundWins and resets match
    const rematched = applyThisOrThatAction(
      state,
      { type: 'REMATCH', playerId: 'p1', pack: 'travel' },
      rng
    );
    expect(rematched.ok).toBe(true);
    expect(rematched.state.phase).toBe('choosing');
    expect(rematched.state.pack).toBe('travel');
    expect(rematched.state.currentPrompt.pack).toBe('travel');
    expect(rematched.state.currentRound).toBe(1);
    expect(rematched.state.history.length).toBe(0);
    expect(rematched.state.roundWins.p1).toBe(1);
    expect(rematched.state.roundWins.p2).toBe(1);
  });

  it('maintains strict O(1) getPendingThisOrThatBotPlayerId parity across Human-vs-Bot and full Bot-vs-Bot games', () => {
    const rng = createSeededRng(2026);

    // 1. Human-vs-Bot: bot votes in choosing, pauses in reveal so human can read!
    let hvb = createInitialThisOrThatState(HUMAN_VS_BOT, { totalRounds: 3, pack: 'love' }, rng);
    expect(getPendingThisOrThatBotPlayerId(hvb)).toBe('bot1');
    const botAct1 = getNextThisOrThatBotAction(hvb, rng);
    expect(botAct1?.playerId).toBe('bot1');
    expect(botAct1?.type).toBe('SUBMIT_SIDE');

    hvb = applyThisOrThatAction(hvb, botAct1!, rng).state;
    expect(hvb.phase).toBe('choosing');
    // Bot already voted, waiting for human -> pending bot must be null!
    expect(getPendingThisOrThatBotPlayerId(hvb)).toBeNull();
    expect(getNextThisOrThatBotAction(hvb, rng)).toBeNull();

    // Human votes -> reveal phase -> pending bot MUST stay null (human controls Next Round!)
    hvb = applyThisOrThatAction(hvb, { type: 'SUBMIT_SIDE', playerId: 'p1', side: 'A' }, rng).state;
    expect(hvb.phase).toBe('reveal');
    expect(getPendingThisOrThatBotPlayerId(hvb)).toBeNull();
    expect(getNextThisOrThatBotAction(hvb, rng)).toBeNull();

    // 2. Full Bot-vs-Bot playthrough to game_over with exact O(1) parity every single tick
    let bvb = createInitialThisOrThatState(BOT_VS_BOT, { totalRounds: 8, pack: 'mix' }, rng);
    let safety = 0;
    while (bvb.phase !== 'game_over' && safety < 100) {
      const pendingId = getPendingThisOrThatBotPlayerId(bvb);
      const nextAction = getNextThisOrThatBotAction(bvb, rng);
      expect(pendingId).toBeTruthy();
      expect(nextAction).not.toBeNull();
      expect(nextAction!.playerId).toBe(pendingId);

      const applied = applyThisOrThatAction(bvb, nextAction!, rng);
      expect(applied.ok).toBe(true);
      bvb = applied.state;
      safety += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.history.length).toBe(8);
    expect(getPendingThisOrThatBotPlayerId(bvb)).toBeNull();
    expect(getNextThisOrThatBotAction(bvb, rng)).toBeNull();
  });
});
