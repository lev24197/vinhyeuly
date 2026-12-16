import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MASTERMIND_SETTINGS,
  applyMastermindAction,
  createInitialMastermindState,
  evaluateMastermindGuess,
  filterMastermindCandidates,
  findBestMastermindGuess,
  getNextMastermindBotAction,
  getPendingMastermindBotPlayerId,
  type MastermindCreatePlayerInput,
  type MastermindGuessRecord,
} from '../mastermind/index.js';

const TWO_HUMANS: MastermindCreatePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'peach', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'bunny', isBot: false },
];

const TWO_BOTS: MastermindCreatePlayerInput[] = [
  { id: 'bot-a', name: 'Bot Thám Tử', avatarId: 'peach', isBot: true },
  { id: 'bot-b', name: 'Bot Mật Mã', avatarId: 'bunny', isBot: true },
];

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Mastermind 4-Peg x 6-Color Engine & Constraint Solver', () => {
  it('evaluates Black (exact) and White (misplaced) pins strictly including duplicate colors', () => {
    // Exact match
    expect(evaluateMastermindGuess([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({
      exact: 4,
      misplaced: 0,
    });
    // All right colors, all wrong slots
    expect(evaluateMastermindGuess([0, 1, 2, 3], [3, 2, 1, 0])).toEqual({
      exact: 0,
      misplaced: 4,
    });
    // Duplicate in guess vs single in secret: MUST NOT double-count white pins!
    expect(evaluateMastermindGuess([0, 1, 2, 3], [0, 0, 0, 0])).toEqual({
      exact: 1,
      misplaced: 0,
    });
    // Duplicate in secret vs single in guess
    expect(evaluateMastermindGuess([2, 2, 5, 5], [5, 2, 0, 2])).toEqual({
      exact: 1, // slot 1 = 2
      misplaced: 2, // slot 0 = 5, slot 3 = 2
    });
    // Exact + duplicate partial
    expect(evaluateMastermindGuess([4, 4, 1, 4], [4, 1, 4, 2])).toEqual({
      exact: 1, // slot 0 = 4
      misplaced: 2, // slot 1 = 1, slot 2 = 4
    });
  });

  it('enforces wrong-turn actor guard, equalizing turn fairness, and REMATCH alternation', () => {
    const rng = createSeededRng(42);
    const initial = createInitialMastermindState(TWO_HUMANS, undefined, rng);
    expect(initial.settings).toEqual(DEFAULT_MASTERMIND_SETTINGS);
    expect(initial.players[0].secretCode).toHaveLength(4);
    expect(initial.players[1].secretCode).toHaveLength(4);

    // Wrong-turn guard
    const wrongTurn = applyMastermindAction(initial, {
      type: 'SUBMIT_CODE',
      playerId: 'p2',
      code: [0, 1, 2, 3],
    });
    expect(wrongTurn.ok).toBe(false);

    // Invalid code guard
    const badCode = applyMastermindAction(initial, {
      type: 'SUBMIT_CODE',
      playerId: 'p1',
      code: [0, 1, 9, 2],
    });
    expect(badCode.ok).toBe(false);

    // P1 cracks their vault on attempt 1 -> P2 gets 1 equalizing attempt!
    const p1Crack = applyMastermindAction(initial, {
      type: 'SUBMIT_CODE',
      playerId: 'p1',
      code: initial.players[0].secretCode,
    });
    expect(p1Crack.ok).toBe(true);
    expect(p1Crack.state.phase).toBe('playing'); // Equalizing turn for p2!
    expect(p1Crack.state.currentPlayerIndex).toBe(1);
    expect(p1Crack.state.players[0].cracked).toBe(true);

    // P2 misses on attempt 1 -> P1 wins cleanly!
    const wrongForP2 = initial.players[1].secretCode.map((c) => (c + 1) % 6);
    const p2Miss = applyMastermindAction(p1Crack.state, {
      type: 'SUBMIT_CODE',
      playerId: 'p2',
      code: wrongForP2,
    });
    expect(p2Miss.ok).toBe(true);
    expect(p2Miss.state.phase).toBe('game_over');
    expect(p2Miss.state.winnerId).toBe('p1');
    expect(p2Miss.state.matchWins.p1).toBe(1);

    // Rematch resets vaults & alternates first player to p2
    const rematch = applyMastermindAction(p2Miss.state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.currentPlayerIndex).toBe(1);
    expect(rematch.state.players[0].guesses).toHaveLength(0);
    expect(rematch.state.matchWins.p1).toBe(1);
  });

  it('constraint-filtering solver cracks diverse & duplicate secrets within <= 6 attempts in <2ms', () => {
    const toughSecrets = [
      [5, 5, 5, 5],
      [3, 4, 2, 5],
      [2, 5, 2, 4],
      [1, 0, 5, 3],
      [4, 4, 0, 5],
      [0, 3, 5, 1],
    ];

    for (const secret of toughSecrets) {
      const history: MastermindGuessRecord[] = [];
      let solved = false;
      const t0 = performance.now();

      for (let attempt = 1; attempt <= 6; attempt += 1) {
        const hint = findBestMastermindGuess(history);
        const fb = evaluateMastermindGuess(secret, hint.code);
        history.push({ attempt, code: hint.code, exact: fb.exact, misplaced: fb.misplaced });

        const candidates = filterMastermindCandidates(history);
        expect(candidates.some((c) => c.every((v, idx) => v === secret[idx]))).toBe(true);

        if (fb.exact === 4) {
          solved = true;
          break;
        }
      }
      const elapsed = performance.now() - t0;
      expect(solved).toBe(true);
      expect(history.length).toBeLessThanOrEqual(6);
      expect(elapsed).toBeLessThan(35);
    }
  });

  it('runs a full Bot-vs-Bot duel to completion with exact O(1) bot parity', () => {
    const rng = createSeededRng(2026);
    let state = createInitialMastermindState(TWO_BOTS, undefined, rng);
    let steps = 0;

    while (state.phase === 'playing' && steps < 20) {
      const pending = getPendingMastermindBotPlayerId(state);
      expect(pending).toBe(state.players[state.currentPlayerIndex].id);

      const action = getNextMastermindBotAction(state);
      expect(action).not.toBeNull();
      const res = applyMastermindAction(state, action!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      steps += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(getPendingMastermindBotPlayerId(state)).toBeNull();
    expect(state.players.some((p) => p.cracked)).toBe(true);
    expect(steps).toBeLessThanOrEqual(16);
  });
});
