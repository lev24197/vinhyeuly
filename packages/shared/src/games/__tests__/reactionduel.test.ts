import { describe, expect, it } from 'vitest';
import {
  applyReactionDuelAction,
  createInitialReactionDuelState,
  getNextReactionDuelBotAction,
  getPendingReactionDuelBotPlayerId,
  getReactionReflexRating,
  rollCalibratedBotReflexMs,
  type RngProvider,
} from '../reactionduel/index.js';

function createSeededRng(seedStart: number): RngProvider {
  let seed = seedStart >>> 0;
  let nowMs = 1_730_000_000_000;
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

const HUMAN_VS_BOT = [
  { id: 'p1', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot_1', name: 'Ly AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

const BOT_VS_BOT = [
  { id: 'bot_a', name: 'Gấu AI', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot_b', name: 'Thỏ AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

describe('Phản Xạ Tia Chớp (reactionduel) engine', () => {
  it('awards wins by lowest ms, tracks bestMs & false starts, and finishes BO5 cleanly', () => {
    const rng = createSeededRng(77);
    let state = createInitialReactionDuelState(HUMAN_VS_BOT, { targetWins: 3 }, rng);

    expect(state.phase).toBe('ready');
    expect(getPendingReactionDuelBotPlayerId(state)).toBeNull();
    expect(getNextReactionDuelBotAction(state, rng)).toBeNull();

    // Round 1: Human 214ms beats Bot 295ms
    const r1 = applyReactionDuelAction(
      state,
      { type: 'SUBMIT_ROUND_RESULT', playerId: 'p1', myMs: 214, rivalMs: 295, falseStartBy: null },
      rng
    );
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    state = r1.state;
    expect(state.phase).toBe('round_over');
    expect(state.roundWinnerId).toBe('p1');
    expect(state.players[0].wins).toBe(1);
    expect(state.players[0].bestMs).toBe(214);
    expect(getPendingReactionDuelBotPlayerId(state)).toBe('bot_1');

    // Advance Round 2
    const next2 = applyReactionDuelAction(state, { type: 'NEXT_ROUND', playerId: 'bot_1' }, rng);
    expect(next2.ok).toBe(true);
    if (!next2.ok) return;
    state = next2.state;
    expect(state.phase).toBe('ready');
    expect(state.roundNumber).toBe(2);

    // Round 2: Human false start -> Bot wins point & human falseStarts increments
    const r2 = applyReactionDuelAction(
      state,
      { type: 'SUBMIT_ROUND_RESULT', playerId: 'p1', myMs: null, rivalMs: null, falseStartBy: 'p1' },
      rng
    );
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    state = r2.state;
    expect(state.roundWinnerId).toBe('bot_1');
    expect(state.players[0].falseStarts).toBe(1);
    expect(state.players[1].wins).toBe(1);

    // Round 3 & 4: Human wins 2 more -> BO5 game_over!
    const next3 = applyReactionDuelAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(next3.ok).toBe(true);
    if (!next3.ok) return;
    state = next3.state;
    const r3 = applyReactionDuelAction(
      state,
      { type: 'SUBMIT_ROUND_RESULT', playerId: 'p1', myMs: 198, rivalMs: 270, falseStartBy: null },
      rng
    );
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    state = r3.state;
    expect(state.players[0].bestMs).toBe(198);

    const next4 = applyReactionDuelAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(next4.ok).toBe(true);
    if (!next4.ok) return;
    state = next4.state;
    const r4 = applyReactionDuelAction(
      state,
      { type: 'SUBMIT_ROUND_RESULT', playerId: 'p1', myMs: 225, rivalMs: 310, falseStartBy: null },
      rng
    );
    expect(r4.ok).toBe(true);
    if (!r4.ok) return;
    state = r4.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.players[0].wins).toBe(3);

    // Rematch resets cleanly
    const rem = applyReactionDuelAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rem.ok).toBe(true);
    if (!rem.ok) return;
    expect(rem.state.phase).toBe('ready');
    expect(rem.state.roundNumber).toBe(1);
    expect(rem.state.players.every((p) => p.wins === 0 && p.bestMs === null)).toBe(true);
  });

  it('calibrates Bot difficulty timings and completes Bot-vs-Bot BO5 cleanly', () => {
    expect(rollCalibratedBotReflexMs('easy', () => 0.5)).toBe(380);
    expect(rollCalibratedBotReflexMs('normal', () => 0.5)).toBe(285);
    expect(rollCalibratedBotReflexMs('hard', () => 0.5)).toBe(215);
    expect(getReactionReflexRating(205).label).toBe('Siêu Nhân!');
    expect(getReactionReflexRating(260).label).toBe('Cực Nhạy!');

    const rng = createSeededRng(999);
    let state = createInitialReactionDuelState(BOT_VS_BOT, { targetWins: 3 }, rng);

    let steps = 0;
    while (state.phase !== 'game_over' && steps < 40) {
      const pending = getPendingReactionDuelBotPlayerId(state);
      const action = getNextReactionDuelBotAction(state, rng);
      expect(pending).toBe(action?.playerId ?? null);
      expect(action).not.toBeNull();
      const res = applyReactionDuelAction(state, action!, rng);
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
      steps += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
    expect(getPendingReactionDuelBotPlayerId(state)).toBeNull();
  });
});
