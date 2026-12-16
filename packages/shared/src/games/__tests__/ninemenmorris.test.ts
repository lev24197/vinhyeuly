import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  MORRIS_ADJACENCY,
  MORRIS_MILLS,
  MORRIS_NODE_COORDS,
  MORRIS_NODE_COUNT,
  MORRIS_PIECES_PER_PLAYER,
  applyNineMenMorrisAction,
  countMorrisSideOnBoard,
  createInitialNineMenMorrisState,
  findBestMorrisMove,
  getLegalMorrisCaptureNodes,
  getNextNineMenMorrisBotAction,
  getPendingNineMenMorrisBotPlayerId,
  isSideFlying,
  type NineMenMorrisPlayerInput,
  type NineMenMorrisSide,
  type NineMenMorrisState,
} from '../ninemenmorris/index.js';

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  let tick = 1700000000000 + seed * 1000;
  return {
    rollDie: () => Math.floor(next() * 6) + 1,
    nextFloat: () => next(),
    now: () => {
      tick += 100;
      return tick;
    },
  };
}

const HUMAN_VS_BOT: readonly NineMenMorrisPlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
  { id: 'bot-1', name: 'Bot Mèo', avatarId: 'cat', isBot: true },
];

const BOT_VS_BOT: readonly NineMenMorrisPlayerInput[] = [
  { id: 'bot-a', name: 'Bot Hồng', avatarId: 'bear', isBot: true },
  { id: 'bot-b', name: 'Bot Xanh', avatarId: 'cat', isBot: true },
];

describe('Nine Men\'s Morris (Cờ Chín Quân) Engine & Bot', () => {
  it('verifies exact 24-node 3-ring adjacency graph and 16-mill collinear geometry', () => {
    expect(MORRIS_NODE_COORDS).toHaveLength(MORRIS_NODE_COUNT);
    expect(MORRIS_ADJACENCY).toHaveLength(MORRIS_NODE_COUNT);
    expect(MORRIS_MILLS).toHaveLength(16);

    let degreeSum = 0;
    let deg2 = 0;
    let deg3 = 0;
    let deg4 = 0;

    for (let u = 0; u < MORRIS_NODE_COUNT; u += 1) {
      const neighbors = MORRIS_ADJACENCY[u];
      degreeSum += neighbors.length;
      if (neighbors.length === 2) deg2 += 1;
      else if (neighbors.length === 3) deg3 += 1;
      else if (neighbors.length === 4) deg4 += 1;

      // Symmetry & no self-loops
      expect(neighbors.includes(u)).toBe(false);
      expect(new Set(neighbors).size).toBe(neighbors.length);
      for (const v of neighbors) {
        expect(MORRIS_ADJACENCY[v]).toContain(u);
      }

      // Every single node belongs to exactly 2 mills
      const millCount = MORRIS_MILLS.filter((m) => m.includes(u)).length;
      expect(millCount).toBe(2);
    }

    expect(degreeSum).toBe(64); // 32 undirected edges
    expect(deg2).toBe(12); // 12 corners
    expect(deg3).toBe(8); // 4 outer mids + 4 inner mids
    expect(deg4).toBe(4); // 4 middle ring cross-intersections

    // Every mill must have 3 distinct collinear nodes along a shared row or column
    for (const [a, b, c] of MORRIS_MILLS) {
      const ca = MORRIS_NODE_COORDS[a];
      const cb = MORRIS_NODE_COORDS[b];
      const cc = MORRIS_NODE_COORDS[c];
      const sameRow = ca.gridY === cb.gridY && cb.gridY === cc.gridY;
      const sameCol = ca.gridX === cb.gridX && cb.gridX === cc.gridX;
      expect(sameRow || sameCol).toBe(true);
    }
  });

  it('enforces Mill formation triggering mandatory Capture and non-mill protection rule', () => {
    const rng = createSeededRng(101);
    let state = createInitialNineMenMorrisState(HUMAN_VS_BOT, {}, rng);

    // Sequence: P1 builds [0, 1] while Bot builds mill [4, 5, 6] + loose piece at 12
    const seq: Array<{ playerId: string; node: number }> = [
      { playerId: 'p1', node: 0 },
      { playerId: 'bot-1', node: 4 },
      { playerId: 'p1', node: 1 },
      { playerId: 'bot-1', node: 5 },
      { playerId: 'p1', node: 8 },
      { playerId: 'bot-1', node: 12 }, // loose piece outside mill
      { playerId: 'p1', node: 14 },
      { playerId: 'bot-1', node: 6 }, // Bot forms mill [4, 5, 6] -> triggers capture!
    ];

    for (const step of seq) {
      const res = applyNineMenMorrisAction(
        state,
        { type: 'PLACE_PIECE', playerId: step.playerId, node: step.node },
        rng,
      );
      expect(res.error).toBeUndefined();
      state = res.state;
    }

    // Bot just formed mill [4, 5, 6] -> must capture one of P1's pieces (say node 14)
    expect(state.turnStage).toBe('capturing');
    expect(state.activeMillLines).toContainEqual([4, 5, 6]);
    expect(getPendingNineMenMorrisBotPlayerId(state)).toBe('bot-1');

    const botCap = applyNineMenMorrisAction(
      state,
      { type: 'CAPTURE_PIECE', playerId: 'bot-1', node: 14 },
      rng,
    );
    expect(botCap.error).toBeUndefined();
    state = botCap.state;
    expect(state.turnStage).toBe('placing');
    expect(state.players[0].piecesOnBoard).toBe(3); // 0, 1, 8
    expect(state.players[1].capturesScored).toBe(1);

    // Now P1 places at node 2 to complete mill [0, 1, 2]!
    const p1Mill = applyNineMenMorrisAction(
      state,
      { type: 'PLACE_PIECE', playerId: 'p1', node: 2 },
      rng,
    );
    expect(p1Mill.error).toBeUndefined();
    state = p1Mill.state;
    expect(state.turnStage).toBe('capturing');
    expect(state.lastBanner).toBe('⚡ CỐI XAY! BẮT 1 QUÂN!');
    expect(state.activeMillLines).toContainEqual([0, 1, 2]);

    // Bot has mill [4, 5, 6] AND loose piece 12 -> legal captures MUST be ONLY [12]!
    expect(getLegalMorrisCaptureNodes(state.board, 1)).toEqual([12]);

    // Attempting to capture Bot's mill piece (4) while loose piece 12 exists MUST fail
    const illegalCap = applyNineMenMorrisAction(
      state,
      { type: 'CAPTURE_PIECE', playerId: 'p1', node: 4 },
      rng,
    );
    expect(illegalCap.error).toBeDefined();

    // Capturing loose piece 12 succeeds!
    const validCap = applyNineMenMorrisAction(
      state,
      { type: 'CAPTURE_PIECE', playerId: 'p1', node: 12 },
      rng,
    );
    expect(validCap.error).toBeUndefined();
    state = validCap.state;
    expect(state.board[12]).toBeNull();
    expect(state.players[0].capturesScored).toBe(1);

    // Exception verification: now ALL of Bot's remaining pieces [4, 5, 6] are in a mill,
    // so getLegalMorrisCaptureNodes MUST unlock all 3 of them!
    expect(getLegalMorrisCaptureNodes(state.board, 1)).toEqual([4, 5, 6]);
  });

  it('supports 3-piece Flying, enforces wrong-turn & adjacency guards, and triggers <= 2 victory', () => {
    const rng = createSeededRng(202);
    const base = createInitialNineMenMorrisState(HUMAN_VS_BOT, {}, rng);

    // Construct a late-game moving board:
    // P1 (side 0) has 3 pieces (FLYING unlocked!): nodes 0, 1, 20
    // Bot (side 1) has 3 pieces: nodes 4, 5, 11
    const board: (NineMenMorrisSide | null)[] = Array(MORRIS_NODE_COUNT).fill(null);
    board[0] = 0;
    board[1] = 0;
    board[20] = 0;
    board[4] = 1;
    board[5] = 1;
    board[11] = 1;

    const flyingState: NineMenMorrisState = {
      ...base,
      turnStage: 'moving',
      currentPlayerIndex: 0,
      board,
      players: [
        { ...base.players[0], piecesToPlace: 0, piecesOnBoard: 3, capturesScored: 6 },
        { ...base.players[1], piecesToPlace: 0, piecesOnBoard: 3, capturesScored: 6 },
      ],
    };

    expect(isSideFlying(flyingState.players[0], true)).toBe(true);
    expect(getPendingNineMenMorrisBotPlayerId(flyingState)).toBeNull();

    // Wrong-turn guard: Bot cannot move on P1's turn
    const wrongTurn = applyNineMenMorrisAction(
      flyingState,
      { type: 'MOVE_PIECE', playerId: 'bot-1', from: 11, to: 10 },
      rng,
    );
    expect(wrongTurn.error).toBeDefined();

    // Tactical solver must immediately spot flying 20 -> 2 to complete mill [0, 1, 2] for the win!
    const hint = findBestMorrisMove(flyingState);
    expect(hint?.action).toEqual({
      type: 'MOVE_PIECE',
      playerId: 'p1',
      from: 20,
      to: 2,
    });

    // When P1 has 4 pieces (non-flying), jumping 20 -> 2 MUST be rejected!
    const fourPieceBoard = [...board];
    fourPieceBoard[14] = 0;
    const nonFlyingState: NineMenMorrisState = {
      ...flyingState,
      board: fourPieceBoard,
      players: [
        { ...flyingState.players[0], piecesOnBoard: 4 },
        flyingState.players[1],
      ],
    };
    const illegalJump = applyNineMenMorrisAction(
      nonFlyingState,
      { type: 'MOVE_PIECE', playerId: 'p1', from: 20, to: 2 },
      rng,
    );
    expect(illegalJump.error).toBeDefined();

    // Flying jump 20 -> 2 with 3 pieces SUCCEEDS and forms mill [0, 1, 2]!
    const flyRes = applyNineMenMorrisAction(
      flyingState,
      { type: 'MOVE_PIECE', playerId: 'p1', from: 20, to: 2 },
      rng,
    );
    expect(flyRes.error).toBeUndefined();
    expect(flyRes.state.lastMove?.kind).toBe('fly');
    expect(flyRes.state.turnStage).toBe('capturing');

    // Capturing Bot's piece at 11 reduces Bot to 2 pieces -> instant VICTORY!
    const winRes = applyNineMenMorrisAction(
      flyRes.state,
      { type: 'CAPTURE_PIECE', playerId: 'p1', node: 11 },
      rng,
    );
    expect(winRes.error).toBeUndefined();
    expect(winRes.state.phase).toBe('game_over');
    expect(winRes.state.winnerId).toBe('p1');
    expect(winRes.state.winReason).toBe('reduced_to_two');
    expect(getPendingNineMenMorrisBotPlayerId(winRes.state)).toBeNull();
  });

  it('completes 4 full Bot-vs-Bot matches cleanly with exact O(1) parity, conservation, and REMATCH', () => {
    for (let seed = 1; seed <= 4; seed += 1) {
      const rng = createSeededRng(700 + seed * 37);
      let state = createInitialNineMenMorrisState(BOT_VS_BOT, {}, rng);

      let steps = 0;
      const MAX_STEPS = 260;

      while (state.phase === 'playing' && steps < MAX_STEPS) {
        const pendingId = getPendingNineMenMorrisBotPlayerId(state);
        const action = getNextNineMenMorrisBotAction(state, rng);

        // Exact O(1) pending-bot parity
        expect(pendingId).not.toBeNull();
        expect(action).not.toBeNull();
        expect(action?.playerId).toBe(pendingId);

        const res = applyNineMenMorrisAction(state, action!, rng);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps += 1;

        // Exact 9-piece conservation invariant per side
        const p0 = state.players[0];
        const p1 = state.players[1];
        expect(countMorrisSideOnBoard(state.board, 0)).toBe(p0.piecesOnBoard);
        expect(countMorrisSideOnBoard(state.board, 1)).toBe(p1.piecesOnBoard);
        expect(p0.piecesToPlace + p0.piecesOnBoard + p1.capturesScored).toBe(
          MORRIS_PIECES_PER_PLAYER,
        );
        expect(p1.piecesToPlace + p1.piecesOnBoard + p0.capturesScored).toBe(
          MORRIS_PIECES_PER_PLAYER,
        );
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).toBeTruthy();
      expect(getPendingNineMenMorrisBotPlayerId(state)).toBeNull();
      expect(getNextNineMenMorrisBotAction(state, rng)).toBeNull();

      // Verify REMATCH resets cleanly
      const rematched = applyNineMenMorrisAction(
        state,
        { type: 'REMATCH', playerId: 'bot-a' },
        rng,
      );
      expect(rematched.error).toBeUndefined();
      expect(rematched.state.phase).toBe('playing');
      expect(rematched.state.turnStage).toBe('placing');
      expect(rematched.state.players[0].piecesToPlace).toBe(9);
      expect(rematched.state.players[1].piecesToPlace).toBe(9);
      expect(rematched.state.board.every((cell) => cell === null)).toBe(true);
    }
  });
});
