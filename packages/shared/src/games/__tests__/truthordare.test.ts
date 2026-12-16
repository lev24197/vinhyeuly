import { describe, expect, it } from 'vitest';
import {
  TRUTH_OR_DARE_MOODS,
  TRUTH_OR_DARE_PROMPTS,
  applyTruthOrDareAction,
  createInitialTruthOrDareState,
  getNextTruthOrDareBotAction,
  type TruthOrDareAction,
  type TruthOrDarePlayerInput,
  type TruthOrDareRng,
} from '../truthordare/index.js';

function createSeededRng(seedStart: number): TruthOrDareRng {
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

function makePlayers(count: number, isBot = false): TruthOrDarePlayerInput[] {
  const list: TruthOrDarePlayerInput[] = [
    { id: 'p1', name: 'An', avatarId: 'bear', color: '#E11D48', isBot },
    { id: 'p2', name: 'Bình', avatarId: 'bunny', color: '#2563EB', isBot },
    { id: 'p3', name: 'Chi', avatarId: 'cat', color: '#16A34A', isBot },
    { id: 'p4', name: 'Dũng', avatarId: 'fox', color: '#D97706', isBot },
  ];
  return list.slice(0, count);
}

describe('Truth or Dare 3D (truthordare) engine', () => {
  it('provides 210 unique Vietnamese prompts across 3 moods (105 truth + 105 dare, 70 per mood) with strict zero tofu emojis', () => {
    expect(TRUTH_OR_DARE_PROMPTS.length).toBe(210);
    expect(TRUTH_OR_DARE_MOODS).toHaveLength(3);

    const seen = new Set<string>();
    const idSet = new Set<string>();
    let truthCount = 0;
    let dareCount = 0;
    const perMood: Record<string, number> = {};

    for (const p of TRUTH_OR_DARE_PROMPTS) {
      expect(p.text.trim().length).toBeGreaterThanOrEqual(12);
      for (const ch of `${p.mood} ${p.text}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
      expect(idSet.has(p.id)).toBe(false);
      idSet.add(p.id);
      expect(seen.has(p.text)).toBe(false);
      seen.add(p.text);
      if (p.kind === 'truth') truthCount++;
      if (p.kind === 'dare') dareCount++;
      perMood[p.mood] = (perMood[p.mood] ?? 0) + 1;
    }

    expect(truthCount).toBe(105);
    expect(dareCount).toBe(105);
    for (const mood of TRUTH_OR_DARE_MOODS) {
      expect(perMood[mood]).toBe(70);
    }
  });

  it('executes spin_bottle -> choose_mode -> rate_turn (+10 / -2) and custom prompts cleanly', () => {
    const rng = createSeededRng(42);
    let state = createInitialTruthOrDareState(makePlayers(2), { totalRounds: 2 }, rng);
    expect(state.phase).toBe('spinning');

    // Add a couple custom prompt first
    const addRes = applyTruthOrDareAction(
      state,
      {
        type: 'add_custom_prompt',
        playerId: 'p2',
        kind: 'dare',
        mood: 'Lãng Mạn 💘',
        text: 'Ôm đối phương 10 giây và nói một lời yêu thương thật ngọt!',
      },
      rng
    );
    expect(addRes.ok).toBe(true);
    expect(addRes.state.customPrompts).toHaveLength(1);
    state = addRes.state;

    // Wrong spinner rejected
    const badSpin = applyTruthOrDareAction(state, { type: 'spin_bottle', playerId: 'p2' }, rng);
    expect(badSpin.ok).toBe(false);

    // Spinner spins bottle -> deterministic angle & target
    const spinRes = applyTruthOrDareAction(state, { type: 'spin_bottle', playerId: 'p1' }, rng);
    expect(spinRes.ok).toBe(true);
    expect(spinRes.state.phase).toBe('choosing');
    expect(spinRes.state.bottleAngleRad).toBeGreaterThan(Math.PI * 4);
    expect(spinRes.state.targetPlayerId).not.toBeNull();
    expect(spinRes.state.raterPlayerId).not.toBeNull();
    expect(spinRes.state.raterPlayerId).not.toBe(spinRes.state.targetPlayerId);
    state = spinRes.state;

    // Wrong actor cannot choose mode
    const badChoose = applyTruthOrDareAction(
      state,
      { type: 'choose_mode', playerId: state.raterPlayerId!, choice: 'dare' },
      rng
    );
    expect(badChoose.ok).toBe(false);

    // Target chooses dare -> receives our custom prompt first!
    const chooseRes = applyTruthOrDareAction(
      state,
      { type: 'choose_mode', playerId: state.targetPlayerId!, choice: 'dare' },
      rng
    );
    expect(chooseRes.ok).toBe(true);
    expect(chooseRes.state.phase).toBe('performing');
    expect(chooseRes.state.currentPrompt?.isCustom).toBe(true);
    state = chooseRes.state;

    // Wrong actor cannot rate
    const badRate = applyTruthOrDareAction(
      state,
      { type: 'rate_turn', playerId: state.targetPlayerId!, outcome: 'completed' },
      rng
    );
    expect(badRate.ok).toBe(false);

    // Partner rates completed -> +10 pts, round_over
    const targetIdR1 = state.targetPlayerId!;
    const rateRes = applyTruthOrDareAction(
      state,
      { type: 'rate_turn', playerId: state.raterPlayerId!, outcome: 'completed' },
      rng
    );
    expect(rateRes.ok).toBe(true);
    expect(rateRes.state.phase).toBe('round_over');
    expect(rateRes.state.players.find((p) => p.id === targetIdR1)?.score).toBe(10);

    // Advance to round 2 and test skip penalty (-2)
    const nextRes = applyTruthOrDareAction(rateRes.state, { type: 'next_round', playerId: 'p1' }, rng);
    expect(nextRes.ok).toBe(true);
    expect(nextRes.state.phase).toBe('spinning');
    expect(nextRes.state.roundNumber).toBe(2);

    const spin2 = applyTruthOrDareAction(
      nextRes.state,
      { type: 'spin_bottle', playerId: nextRes.state.players[nextRes.state.currentPlayerIndex].id },
      rng
    );
    expect(spin2.ok).toBe(true);
    const choose2 = applyTruthOrDareAction(
      spin2.state,
      { type: 'choose_mode', playerId: spin2.state.targetPlayerId!, choice: 'truth' },
      rng
    );
    expect(choose2.ok).toBe(true);
    const targetIdR2 = choose2.state.targetPlayerId!;
    const scoreBeforeSkip = choose2.state.players.find((p) => p.id === targetIdR2)!.score;

    const rate2 = applyTruthOrDareAction(
      choose2.state,
      { type: 'rate_turn', playerId: choose2.state.raterPlayerId!, outcome: 'skip' },
      rng
    );
    expect(rate2.ok).toBe(true);
    expect(rate2.state.phase).toBe('game_over');
    expect(rate2.state.players.find((p) => p.id === targetIdR2)?.score).toBe(scoreBeforeSkip - 2);
  });

  it('rejects unknown actions and invalid players safely', () => {
    const rng = createSeededRng(77);
    const state = createInitialTruthOrDareState(makePlayers(2), undefined, rng);
    const snap = JSON.stringify(state);

    const unknownAction = applyTruthOrDareAction(
      state,
      { type: 'EXPLODE', playerId: 'p1' } as unknown as TruthOrDareAction,
      rng
    );
    expect(unknownAction.ok).toBe(false);
    expect(JSON.stringify(unknownAction.state)).toBe(snap);

    const ghost = applyTruthOrDareAction(state, { type: 'spin_bottle', playerId: 'ghost' }, rng);
    expect(ghost.ok).toBe(false);
  });

  it('completes full 2-player and 4-player Bot-vs-Bot matches cleanly with reset_game', () => {
    for (const count of [2, 4]) {
      const rng = createSeededRng(2000 + count);
      let state = createInitialTruthOrDareState(makePlayers(count, true), { totalRounds: 6 }, rng);
      let steps = 0;

      while (state.phase !== 'game_over' && steps < 100) {
        const action = getNextTruthOrDareBotAction(state);
        expect(action).not.toBeNull();
        const res = applyTruthOrDareAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.history).toHaveLength(6);

      const reset = applyTruthOrDareAction(state, { type: 'reset_game', playerId: 'p1' }, rng);
      expect(reset.ok).toBe(true);
      expect(reset.state.roundNumber).toBe(1);
      expect(reset.state.history).toHaveLength(0);
    }
  });
});
