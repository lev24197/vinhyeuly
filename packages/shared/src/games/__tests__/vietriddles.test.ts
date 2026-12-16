import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VIET_RIDDLES_SETTINGS,
  VIET_RIDDLES_BANK,
  VIET_RIDDLES_BASE_REWARD,
  VIET_RIDDLES_FIFTY_FIFTY_COST,
  VIET_RIDDLES_PACK_META,
  VIET_RIDDLES_PROMPT_PACKS,
  VIET_RIDDLES_STREAK_STEP,
  applyVietRiddlesAction,
  createInitialVietRiddlesState,
  getNextVietRiddlesBotAction,
  getPendingVietRiddlesBotPlayerId,
  type RngProvider,
  type VietRiddlesPlayerInput,
} from '../vietriddles/index.js';

function createSeededRng(seed = 9696): RngProvider {
  let s = seed >>> 0;
  let nowTick = 1_770_000_000_000;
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

const HUMAN_COUPLE: VietRiddlesPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Linh', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const HUMAN_VS_BOT: VietRiddlesPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot1', name: 'Trạng Quỳnh Bot', avatarId: 'cat', color: '#2563EB', isBot: true },
];

const BOT_VS_BOT: VietRiddlesPlayerInput[] = [
  { id: 'bot1', name: 'Bot A', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Bot B', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

function findHighUnicodeTofu(text: string): string[] {
  const bad: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f000 && cp <= 0x1f09f) || (cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa00) {
      bad.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return bad;
}

describe('vietriddles engine (Game #96 — Đố Vui Dân Gian Việt Nam)', () => {
  it('ships 100 unique curated Vietnamese riddles (25 per pack × 4) with 4 distinct options and strict zero tofu', () => {
    expect(VIET_RIDDLES_BANK.length).toBe(100);

    const idSet = new Set<string>();
    const qSet = new Set<string>();
    const packCounts: Record<string, number> = {
      folk: 0,
      food: 0,
      animals: 0,
      trick: 0,
    };
    const tofuHits: string[] = [];

    for (const r of VIET_RIDDLES_BANK) {
      expect(idSet.has(r.id)).toBe(false);
      idSet.add(r.id);

      const normQ = r.question.trim().toLowerCase();
      expect(qSet.has(normQ)).toBe(false);
      qSet.add(normQ);

      expect(r.options.length).toBe(4);
      expect(new Set(r.options.map((o) => o.trim().toLowerCase())).size).toBe(4);
      expect([0, 1, 2, 3]).toContain(r.answerIndex);
      expect(r.explanation.trim().length).toBeGreaterThan(8);
      expect(r.emoji.trim().length).toBeGreaterThan(0);

      packCounts[r.pack] = (packCounts[r.pack] ?? 0) + 1;

      const combined = `${r.question} ${r.options.join(' ')} ${r.explanation} ${r.emoji}`;
      for (const hit of findHighUnicodeTofu(combined)) {
        tofuHits.push(`${r.id}:${hit}`);
      }
    }

    for (const pack of VIET_RIDDLES_PROMPT_PACKS) {
      expect(packCounts[pack]).toBe(25);
    }

    for (const meta of Object.values(VIET_RIDDLES_PACK_META)) {
      const combined = `${meta.emoji} ${meta.label} ${meta.description}`;
      for (const hit of findHighUnicodeTofu(combined)) {
        tofuHits.push(`meta_${meta.id}:${hit}`);
      }
    }

    expect(tofuHits).toEqual([]);
  });

  it('enforces USE_FIFTY_FIFTY removing exactly 2 wrong options & never the answer, rejects eliminated picks & wrong-turn actors', () => {
    const rng = createSeededRng(101);
    let state = createInitialVietRiddlesState(HUMAN_COUPLE, { totalRounds: 6, pack: 'food' }, rng);

    expect(state.phase).toBe('playing');
    expect(state.currentRiddle.pack).toBe('food');
    expect(state.currentTurnIndex).toBe(0);

    // Wrong-turn player rejected
    expect(
      applyVietRiddlesAction(state, { type: 'SUBMIT_ANSWER', playerId: 'p2', optionIndex: 0 }, rng)
        .ok
    ).toBe(false);

    // P1 uses 50/50 -> eliminates exactly 2 wrong options, NEVER answerIndex!
    const ff = applyVietRiddlesAction(state, { type: 'USE_FIFTY_FIFTY', playerId: 'p1' }, rng);
    expect(ff.ok).toBe(true);
    state = ff.state;
    expect(state.fiftyFiftyUsedThisRound).toBe(true);
    expect(state.eliminatedIndices.length).toBe(2);
    expect(state.eliminatedIndices).not.toContain(state.currentRiddle.answerIndex);
    expect(state.pendingLifelineDebt).toBe(VIET_RIDDLES_FIFTY_FIFTY_COST);

    // Double 50/50 rejected
    expect(applyVietRiddlesAction(state, { type: 'USE_FIFTY_FIFTY', playerId: 'p1' }, rng).ok).toBe(
      false
    );

    // Submitting an eliminated option rejected
    const elimChoice = state.eliminatedIndices[0] as 0 | 1 | 2 | 3;
    expect(
      applyVietRiddlesAction(
        state,
        { type: 'SUBMIT_ANSWER', playerId: 'p1', optionIndex: elimChoice },
        rng
      ).ok
    ).toBe(false);

    // Submitting correct answer -> awards 100 - 20 = 80đ, records explanation, advances to Round 2 (P2)
    const correctIdx = state.currentRiddle.answerIndex;
    const res1 = applyVietRiddlesAction(
      state,
      { type: 'SUBMIT_ANSWER', playerId: 'p1', optionIndex: correctIdx },
      rng
    );
    expect(res1.ok).toBe(true);
    state = res1.state;
    expect(state.scores.p1).toBe(VIET_RIDDLES_BASE_REWARD - VIET_RIDDLES_FIFTY_FIFTY_COST);
    expect(state.lastOutcome?.correct).toBe(true);
    expect(state.lastOutcome?.explanation.length).toBeGreaterThan(8);
    expect(state.currentRound).toBe(2);
    expect(state.currentTurnIndex).toBe(1);

    // Round 2 (P2): wrong answer -> 0đ, streak 0
    const wrongIdx = ((state.currentRiddle.answerIndex + 1) % 4) as 0 | 1 | 2 | 3;
    state = applyVietRiddlesAction(
      state,
      { type: 'SUBMIT_ANSWER', playerId: 'p2', optionIndex: wrongIdx },
      rng
    ).state;
    expect(state.scores.p2).toBe(0);
    expect(state.lastOutcome?.correct).toBe(false);

    // Round 3 (P1): 2nd consecutive correct answer -> +125đ (100 + 25 streak bonus!) -> 205đ!
    state = applyVietRiddlesAction(
      state,
      { type: 'SUBMIT_ANSWER', playerId: 'p1', optionIndex: state.currentRiddle.answerIndex },
      rng
    ).state;
    expect(state.scores.p1).toBe(80 + VIET_RIDDLES_BASE_REWARD + VIET_RIDDLES_STREAK_STEP);
    expect(state.players[0].streak).toBe(2);

    // CHANGE_PACK switches cleanly to 'trick'
    const changed = applyVietRiddlesAction(
      state,
      { type: 'CHANGE_PACK', playerId: 'p2', pack: 'trick' },
      rng
    );
    expect(changed.ok).toBe(true);
    expect(changed.state.pack).toBe('trick');
    expect(changed.state.currentRiddle.pack).toBe('trick');
    expect(changed.state.currentRound).toBe(1);
    expect(changed.state.scores.p1).toBe(0);
  });

  it('maintains strict O(1) getPendingVietRiddlesBotPlayerId parity across Human-vs-Bot and full 8-round Bot-vs-Bot matches + REMATCH', () => {
    const rng = createSeededRng(2026);

    // Human-vs-Bot: Round 1 is Human -> pending bot MUST be null
    let hvb = createInitialVietRiddlesState(HUMAN_VS_BOT, DEFAULT_VIET_RIDDLES_SETTINGS, rng);
    expect(getPendingVietRiddlesBotPlayerId(hvb)).toBeNull();
    expect(getNextVietRiddlesBotAction(hvb, rng)).toBeNull();

    // Human submits -> Round 2 is Bot -> pending bot is 'bot1'
    hvb = applyVietRiddlesAction(
      hvb,
      { type: 'SUBMIT_ANSWER', playerId: 'p1', optionIndex: hvb.currentRiddle.answerIndex },
      rng
    ).state;
    expect(getPendingVietRiddlesBotPlayerId(hvb)).toBe('bot1');
    const botAct = getNextVietRiddlesBotAction(hvb, rng);
    expect(botAct?.playerId).toBe('bot1');

    // Full 8-round Bot-vs-Bot match with exact O(1) parity every tick
    let bvb = createInitialVietRiddlesState(BOT_VS_BOT, DEFAULT_VIET_RIDDLES_SETTINGS, rng);
    let ticks = 0;
    while (bvb.phase !== 'game_over' && ticks < 40) {
      const pendingId = getPendingVietRiddlesBotPlayerId(bvb);
      const action = getNextVietRiddlesBotAction(bvb, rng);
      expect(pendingId).toBeTruthy();
      expect(action).not.toBeNull();
      expect(action!.playerId).toBe(pendingId);

      const res = applyVietRiddlesAction(bvb, action!, rng);
      expect(res.ok).toBe(true);
      bvb = res.state;
      ticks += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.history.length).toBe(8);
    expect(new Set(bvb.history.map((h) => h.riddleId)).size).toBe(8);
    expect(getPendingVietRiddlesBotPlayerId(bvb)).toBeNull();
    expect(getNextVietRiddlesBotAction(bvb, rng)).toBeNull();

    // REMATCH preserves roundWins and resets match
    const prevWins = (bvb.roundWins.bot1 ?? 0) + (bvb.roundWins.bot2 ?? 0);
    expect(prevWins).toBeGreaterThanOrEqual(1);

    const rematched = applyVietRiddlesAction(
      bvb,
      { type: 'REMATCH', playerId: 'bot1', pack: 'animals' },
      rng
    );
    expect(rematched.ok).toBe(true);
    expect(rematched.state.phase).toBe('playing');
    expect(rematched.state.pack).toBe('animals');
    expect(rematched.state.currentRiddle.pack).toBe('animals');
    expect(rematched.state.currentRound).toBe(1);
    expect((rematched.state.roundWins.bot1 ?? 0) + (rematched.state.roundWins.bot2 ?? 0)).toBe(
      prevWins
    );
  });

  it('shuffles option indices evenly across A/B/C/D when picking riddles', () => {
    const rng = createSeededRng(7777);
    const seenAnswerIndices = new Set<number>();
    for (let i = 0; i < 20; i += 1) {
      const s = createInitialVietRiddlesState(HUMAN_COUPLE, { totalRounds: 4, pack: 'mix' }, rng);
      seenAnswerIndices.add(s.currentRiddle.answerIndex);
    }
    expect(seenAnswerIndices.size).toBe(4);
  });
});
