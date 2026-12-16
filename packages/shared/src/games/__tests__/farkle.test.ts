import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  applyFarkleAction,
  createInitialFarkleState,
  evaluateFarkleSelection,
  findBestFarkleSelection,
  getNextFarkleBotAction,
  getPendingFarkleBotPlayerId,
  type FarkleDie,
} from '../farkle/index.js';

function createSeededRng(seed: number): RngProvider {
  let state = seed >>> 0;
  let tick = 1700000000000;
  return {
    rollDie: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return (state % 6) + 1;
    },
    nextFloat: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    },
    now: () => {
      tick += 1000;
      return tick;
    },
  };
}

function createScriptedRng(faces: number[]): RngProvider {
  let idx = 0;
  let tick = 1700000000000;
  return {
    rollDie: () => faces[idx++ % faces.length],
    nextFloat: () => {
      const f = faces[idx++ % faces.length];
      return (f - 0.5) / 6;
    },
    now: () => {
      tick += 1000;
      return tick;
    },
  };
}

function makeDice(values: number[]): FarkleDie[] {
  return values.map((value, id) => ({ id, value, status: 'active' }));
}

describe('farkle (Đổ Xí Ngầu Tham Lam 3000) engine', () => {
  it('evaluates all authentic Farkle combinations accurately and detects Farkle rolls', () => {
    expect(evaluateFarkleSelection([1]).points).toBe(100);
    expect(evaluateFarkleSelection([5]).points).toBe(50);
    expect(evaluateFarkleSelection([1, 1, 1]).points).toBe(1000);
    expect(evaluateFarkleSelection([4, 4, 4]).points).toBe(400);
    expect(evaluateFarkleSelection([6, 6, 6]).points).toBe(600);
    expect(evaluateFarkleSelection([3, 3, 3, 3]).points).toBe(1000);
    expect(evaluateFarkleSelection([2, 2, 2, 2, 2]).points).toBe(2000);
    expect(evaluateFarkleSelection([5, 5, 5, 5, 5, 5]).points).toBe(3000);
    expect(evaluateFarkleSelection([1, 2, 3, 4, 5, 6]).points).toBe(1500); // Straight
    expect(evaluateFarkleSelection([2, 2, 4, 4, 6, 6]).points).toBe(1500); // Three Pairs
    expect(evaluateFarkleSelection([2, 2, 2, 5, 5, 5]).points).toBe(2500); // Two Triplets

    // Mixing a non-scoring dead die invalidates the selection!
    expect(evaluateFarkleSelection([1, 2]).valid).toBe(false);
    expect(evaluateFarkleSelection([2, 3, 4, 6]).valid).toBe(false);

    // Farkle detection on [2, 3, 4, 6, 2, 3] -> 0 scoring dice!
    const farkleBest = findBestFarkleSelection(makeDice([2, 3, 4, 6, 2, 3]));
    expect(farkleBest.points).toBe(0);
    expect(farkleBest.indices).toEqual([]);

    // Best selection on [1, 2, 4, 5, 6, 3] -> Straight 1500 (all 6!)
    const straightBest = findBestFarkleSelection(makeDice([1, 2, 4, 5, 6, 3]));
    expect(straightBest.points).toBe(1500);
    expect(straightBest.indices.length).toBe(6);
  });

  it('triggers Hot Dice preserving turnScore and handles Farkle turn loss cleanly', () => {
    // Scripted RNG:
    // Roll 1 -> Straight [1,2,3,4,5,6] (1500 pts, all 6 score!)
    // Roll 2 (Hot Dice!) -> [1,1,1,2,3,4] (1000 pts)
    // Roll 3 -> [2,3,4,6,2,3] -> FARKLE!
    const rng = createScriptedRng([
      1, 2, 3, 4, 5, 6,
      1, 1, 1, 2, 3, 4,
      2, 3, 4, 6, 2, 3,
    ]);
    let state = createInitialFarkleState(
      [
        { id: 'p1', name: 'Anh', avatarId: 'fox', isBot: false },
        { id: 'p2', name: 'Em', avatarId: 'bunny', isBot: false },
      ],
      { targetScore: 3000 },
      rng,
    );

    // Roll 1 -> Straight 1-6
    state = applyFarkleAction(state, { type: 'ROLL_DICE', playerId: 'p1' }, rng).state;
    expect(state.turnStage).toBe('selecting');

    // Select best scoring (all 6 dice = 1500!)
    state = applyFarkleAction(state, { type: 'SELECT_BEST_SCORING', playerId: 'p1' }, rng).state;
    expect(state.selectedScore).toBe(1500);
    expect(state.selectedValid).toBe(true);

    // ROLL_AGAIN with all 6 selected -> 🔥 HOT DICE! Resets all 6 dice active keeping turnScore=1500!
    state = applyFarkleAction(state, { type: 'ROLL_AGAIN', playerId: 'p1' }, rng).state;
    expect(state.turnScore).toBe(1500);
    expect(state.hotDiceCount).toBe(1);
    expect(state.lastBanner).toContain('HOT DICE');
    expect(state.dice.every((d) => d.status === 'active')).toBe(true);

    // Bank turn -> auto-scores the triple 1s (+1000) + carry (1500) = +2500 banked!
    state = applyFarkleAction(state, { type: 'BANK_TURN', playerId: 'p1' }, rng).state;
    expect(state.players[0].score).toBe(2500);
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.turnStage).toBe('ready_to_roll');

    // Wrong-turn guard rejects p1 rolling on p2's turn
    const wrongTurn = applyFarkleAction(state, { type: 'ROLL_DICE', playerId: 'p1' }, rng);
    expect(wrongTurn.ok).toBe(false);

    // Player 2 rolls [2,3,4,6,2,3] -> 💥 FARKLE! Loses turn immediately back to p1!
    state = applyFarkleAction(state, { type: 'ROLL_DICE', playerId: 'p2' }, rng).state;
    expect(state.lastBanner).toContain('FARKLE');
    expect(state.players[1].farkles).toBe(1);
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.turnStage).toBe('ready_to_roll');
  });

  it('reaches Target 3000 victory cleanly on BANK_TURN and resets cleanly on REMATCH', () => {
    // Roll [6,6,6,6,6,6] = Six of a kind = 3000 points instant win!
    const rng = createScriptedRng([6, 6, 6, 6, 6, 6]);
    let state = createInitialFarkleState(
      [
        { id: 'p1', name: 'Minh', avatarId: 'fox', isBot: false },
        { id: 'p2', name: 'Linh', avatarId: 'bunny', isBot: false },
      ],
      { targetScore: 3000 },
      rng,
    );

    state = applyFarkleAction(state, { type: 'ROLL_DICE', playerId: 'p1' }, rng).state;
    state = applyFarkleAction(state, { type: 'SELECT_BEST_SCORING', playerId: 'p1' }, rng).state;
    expect(state.selectedScore).toBe(3000);

    state = applyFarkleAction(state, { type: 'BANK_TURN', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.players[0].score).toBe(3000);
    expect(state.players[0].wins).toBe(1);

    // Rematch resets scores while keeping wins tally
    const rem = applyFarkleAction(state, { type: 'REMATCH', playerId: 'p2' }, rng);
    expect(rem.ok).toBe(true);
    expect(rem.state.phase).toBe('playing');
    expect(rem.state.players[0].score).toBe(0);
    expect(rem.state.players[0].wins).toBe(1);
  });

  it('completes 8 full Bot-vs-Bot 3000pt matches with exact O(1) parity and 0 stalls', () => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const rng = createSeededRng(seed * 9001);
      let state = createInitialFarkleState(
        [
          { id: 'bot1', name: 'Bot Vàng', avatarId: 'fox', isBot: true },
          { id: 'bot2', name: 'Bot Bạc', avatarId: 'cat', isBot: true },
        ],
        { targetScore: 3000 },
        rng,
      );

      let steps = 0;
      while (state.phase === 'playing' && steps < 400) {
        const pid = getPendingFarkleBotPlayerId(state);
        expect(pid).toBe(state.players[state.currentPlayerIndex].id);
        const act = getNextFarkleBotAction(state, rng);
        expect(act).not.toBeNull();
        expect(act!.playerId).toBe(pid);
        const res = applyFarkleAction(state, act!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      expect(getPendingFarkleBotPlayerId(state)).toBeNull();
      expect(getNextFarkleBotAction(state, rng)).toBeNull();
    }
  });
});
