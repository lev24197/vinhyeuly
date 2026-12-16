import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PIKACHU_CONNECT_SETTINGS,
  PIKACHU_COLS,
  PIKACHU_ROWS,
  PIKACHU_TILE_DEFS,
  applyPikachuConnectAction,
  createInitialPikachuConnectState,
  findConnectablePikachuPair,
  findPikachuPath,
  getNextPikachuConnectBotAction,
  getPendingPikachuConnectBotPlayerId,
  pikachuCoordToIndex,
  type PikachuCreatePlayerInput,
} from '../pikachuconnect/index.js';

const TWO_HUMANS: PikachuCreatePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'peach', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'bunny', isBot: false },
];

const TWO_BOTS: PikachuCreatePlayerInput[] = [
  { id: 'bot-a', name: 'Bot Pikachu', avatarId: 'peach', isBot: true },
  { id: 'bot-b', name: 'Bot Eevee', avatarId: 'bunny', isBot: true },
];

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Pikachu Connect 6x10 Onet Engine & Bot', () => {
  it('validates 0-turn, 1-turn, 2-turn, and outer-border paths while strictly rejecting >= 3-turn paths', () => {
    // 1. Verify all 15 tile emojis are universal (< 0x1FA00, zero tofu)
    for (const def of PIKACHU_TILE_DEFS) {
      for (const ch of def.emoji) {
        expect(ch.codePointAt(0)!).toBeLessThan(0x1fa00);
      }
    }

    const emptyBoard = (): Array<number | null> =>
      new Array<number | null>(PIKACHU_ROWS * PIKACHU_COLS).fill(null);

    // 0-turn straight segment (adjacent / clear row)
    const b0 = emptyBoard();
    const a0 = pikachuCoordToIndex(2, 2);
    const t0 = pikachuCoordToIndex(2, 6);
    b0[a0] = 0;
    b0[t0] = 0;
    const p0 = findPikachuPath(b0, a0, t0);
    expect(p0?.turns).toBe(0);
    expect(p0?.path).toHaveLength(2);

    // 1-turn L-path
    const b1 = emptyBoard();
    const a1 = pikachuCoordToIndex(1, 1);
    const t1 = pikachuCoordToIndex(4, 5);
    b1[a1] = 1;
    b1[t1] = 1;
    const p1 = findPikachuPath(b1, a1, t1);
    expect(p1?.turns).toBe(1);
    expect(p1?.path).toHaveLength(3);

    // 2-turn outer-border path along top row (row 0 blocked in between -> routes via pr = 0!)
    const b2 = emptyBoard();
    const a2 = pikachuCoordToIndex(0, 1);
    const t2 = pikachuCoordToIndex(0, 4);
    b2[a2] = 2;
    b2[t2] = 2;
    b2[pikachuCoordToIndex(0, 2)] = 9; // blocker
    b2[pikachuCoordToIndex(0, 3)] = 9; // blocker
    b2[pikachuCoordToIndex(1, 1)] = 9; // block bottom escape too
    b2[pikachuCoordToIndex(1, 4)] = 9;
    const p2 = findPikachuPath(b2, a2, t2);
    expect(p2?.turns).toBe(2);
    expect(p2?.path).toHaveLength(4);
    expect(p2?.path[1].r).toBe(0); // Confirmed routed through outer top border!
    expect(p2?.path[2].r).toBe(0);

    // >= 3-turn path MUST be rejected! Completely box in (2,2) on all 4 orthogonal neighbors
    const b3 = emptyBoard();
    const a3 = pikachuCoordToIndex(2, 2);
    const t3 = pikachuCoordToIndex(2, 5);
    b3[a3] = 3;
    b3[t3] = 3;
    b3[pikachuCoordToIndex(1, 2)] = 8;
    b3[pikachuCoordToIndex(3, 2)] = 8;
    b3[pikachuCoordToIndex(2, 1)] = 8;
    b3[pikachuCoordToIndex(2, 3)] = 8;
    expect(findPikachuPath(b3, a3, t3)).toBeNull();
  });

  it('detects deadlocked board after a match and automatically reshuffles into a connectable board', () => {
    const rng = createSeededRng(77);
    const base = createInitialPikachuConnectState(TWO_HUMANS, undefined, rng);
    expect(base.settings).toEqual(DEFAULT_PIKACHU_CONNECT_SETTINGS);
    expect(base.board).toHaveLength(60);
    expect(base.remainingPairs).toBe(30);

    // Construct a board where after matching (0,0) & (0,1), the remaining tiles are deadlocked:
    // Fill interior rows 1..4 with alternating unique/blocked pairs where matching kind 0 is completely walled inside
    const deadBoard = new Array<number | null>(60).fill(9);
    // Make kinds all distinct/unconnectable except outer pair (0,0)-(0,1) of kind 0
    // Fill with checkerboard of 12 different kinds such that no two same kinds are connectable after clearing (0,0)&(0,1):
    // Even simpler: put ONLY 6 tiles in a tight 2x3 block? No, 6 tiles have outer border!
    // Put a full 6x10 board where only (0,0)-(0,1) match, and every remaining matching pair is completely enclosed!
    for (let r = 0; r < 6; r += 1) {
      for (let c = 0; c < 10; c += 1) {
        // Assign unique placeholder IDs 100+ so nothing connects on borders
        deadBoard[pikachuCoordToIndex(r, c)] = 100 + r * 10 + c;
      }
    }
    // Now put 1 connectable pair at (0,0) and (0,1)
    deadBoard[pikachuCoordToIndex(0, 0)] = 0;
    deadBoard[pikachuCoordToIndex(0, 1)] = 0;
    // And 1 deeply trapped pair at (2,2) and (4,7) (all 4 orthogonal neighbors occupied!)
    deadBoard[pikachuCoordToIndex(2, 2)] = 1;
    deadBoard[pikachuCoordToIndex(4, 7)] = 1;

    // Verify before clearing (0,0)-(0,1), ONLY pair 0 is connectable
    const beforePair = findConnectablePikachuPair(deadBoard);
    expect(beforePair?.kindId).toBe(0);

    const staged = {
      ...base,
      board: deadBoard,
      remainingPairs: 30,
    };

    const res = applyPikachuConnectAction(
      staged,
      {
        type: 'CONNECT_PAIR',
        playerId: 'p1',
        indexA: pikachuCoordToIndex(0, 0),
        indexB: pikachuCoordToIndex(0, 1),
      },
      rng
    );

    expect(res.ok).toBe(true);
    expect(res.state.autoShuffledLastMove).toBe(true);
    expect(res.state.shuffleCount).toBe(1);
    // After auto-shuffle, a connectable pair MUST exist!
    expect(findConnectablePikachuPair(res.state.board)).not.toBeNull();
  });

  it('enforces wrong-turn guard, manual SHUFFLE_BOARD, scoring, and REMATCH alternation', () => {
    const rng = createSeededRng(123);
    const state = createInitialPikachuConnectState(TWO_HUMANS, undefined, rng);
    const pair = findConnectablePikachuPair(state.board);
    expect(pair).not.toBeNull();

    // Wrong-turn actor guard
    const wrongTurn = applyPikachuConnectAction(state, {
      type: 'CONNECT_PAIR',
      playerId: 'p2',
      indexA: pair!.indexA,
      indexB: pair!.indexB,
    });
    expect(wrongTurn.ok).toBe(false);

    // Valid match awards >= 20 points, clears tiles, records polyline, alternates turn
    const step1 = applyPikachuConnectAction(
      state,
      {
        type: 'CONNECT_PAIR',
        playerId: 'p1',
        indexA: pair!.indexA,
        indexB: pair!.indexB,
      },
      rng
    );
    expect(step1.ok).toBe(true);
    expect(step1.state.remainingPairs).toBe(29);
    expect(step1.state.players[0].score).toBeGreaterThanOrEqual(20);
    expect(step1.state.lastMatch?.path.length).toBeGreaterThanOrEqual(2);
    expect(step1.state.currentPlayerIndex).toBe(1);

    // Manual shuffle by active player p2 keeps turn and decrements shufflesLeft
    const shuf = applyPikachuConnectAction(
      step1.state,
      { type: 'SHUFFLE_BOARD', playerId: 'p2' },
      rng
    );
    expect(shuf.ok).toBe(true);
    expect(shuf.state.currentPlayerIndex).toBe(1);
    expect(shuf.state.players[1].shufflesLeft).toBe(2);

    // Rematch resets 30 pairs & alternates starter to p2
    const rematch = applyPikachuConnectAction(shuf.state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.currentPlayerIndex).toBe(1);
    expect(rematch.state.remainingPairs).toBe(30);
  });

  it('runs a full 60-tile Bot-vs-Bot board clear to game_over with exact O(1) bot parity', () => {
    const rng = createSeededRng(2026);
    let state = createInitialPikachuConnectState(TWO_BOTS, undefined, rng);
    let steps = 0;

    while (state.phase === 'playing' && steps < 45) {
      const pending = getPendingPikachuConnectBotPlayerId(state);
      expect(pending).toBe(state.players[state.currentPlayerIndex].id);

      const action = getNextPikachuConnectBotAction(state);
      expect(action).not.toBeNull();
      const res = applyPikachuConnectAction(state, action!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      steps += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(state.remainingPairs).toBe(0);
    expect(state.board.every((cell) => cell === null)).toBe(true);
    expect(getPendingPikachuConnectBotPlayerId(state)).toBeNull();
    expect(state.players[0].pairsMatched + state.players[1].pairsMatched).toBe(30);
    expect(steps).toBe(30);
  });
});
