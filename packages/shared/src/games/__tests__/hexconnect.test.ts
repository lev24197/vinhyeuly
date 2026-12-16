import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  HEX_BOARD_SIZE,
  applyHexConnectAction,
  computeHexShortestDistance,
  createInitialHexConnectState,
  findBestHexMove,
  findHexWinningPath,
  getHexNeighbors,
  getNextHexConnectBotAction,
  getPendingHexConnectBotPlayerId,
  hexCoordToIndex,
  type HexCellOwner,
} from '../hexconnect/index.js';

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

describe('hexconnect (Cờ Nối Đảo Hex 7×7) engine', () => {
  it('enforces exact 6-neighbor hex adjacency and rejects non-adjacent diagonals', () => {
    const center = hexCoordToIndex(3, 3, HEX_BOARD_SIZE);
    const centerNeighbors = getHexNeighbors(center, HEX_BOARD_SIZE).sort((a, b) => a - b);
    const expectedCenter = [
      hexCoordToIndex(2, 3),
      hexCoordToIndex(2, 4),
      hexCoordToIndex(3, 2),
      hexCoordToIndex(3, 4),
      hexCoordToIndex(4, 2),
      hexCoordToIndex(4, 3),
    ].sort((a, b) => a - b);

    expect(centerNeighbors).toEqual(expectedCenter);
    // (-1,-1) and (+1,+1) MUST NOT be neighbors!
    expect(centerNeighbors).not.toContain(hexCoordToIndex(2, 2));
    expect(centerNeighbors).not.toContain(hexCoordToIndex(4, 4));

    // Acute corners (0,0) and (6,6) have 2 neighbors; obtuse corners (0,6) and (6,0) have 3!
    expect(getHexNeighbors(hexCoordToIndex(0, 0)).length).toBe(2);
    expect(getHexNeighbors(hexCoordToIndex(6, 6)).length).toBe(2);
    expect(getHexNeighbors(hexCoordToIndex(0, 6)).length).toBe(3);
    expect(getHexNeighbors(hexCoordToIndex(6, 0)).length).toBe(3);

    // Main diagonal (0,0)->(1,1)->...->(6,6) is NOT connected in right-skewed Hex!
    const diagBoard = Array<HexCellOwner>(49).fill(null);
    for (let i = 0; i < 7; i += 1) {
      diagBoard[hexCoordToIndex(i, i)] = 0;
    }
    expect(findHexWinningPath(diagBoard, 7, 0)).toEqual([]);

    // Anti-diagonal (0,6)->(1,5)->...->(6,0) IS connected via (+1,-1)!
    const antiDiagBoard = Array<HexCellOwner>(49).fill(null);
    for (let i = 0; i < 7; i += 1) {
      antiDiagBoard[hexCoordToIndex(i, 6 - i)] = 0;
    }
    expect(findHexWinningPath(antiDiagBoard, 7, 0).length).toBe(7);
  });

  it('detects Top-Bottom Red bridge win, Left-Right Blue bridge win, and clean rematch', () => {
    const rng = createSeededRng(10);
    let state = createInitialHexConnectState(
      [
        { id: 'pRed', name: 'Đỏ', avatarId: 'fox', isBot: false },
        { id: 'pBlue', name: 'Xanh', avatarId: 'bunny', isBot: false },
      ],
      { boardSize: 7 },
      rng,
    );

    // Red builds column 3 top-to-bottom (0,3)..(6,3); Blue places along col 0
    for (let r = 0; r < 6; r += 1) {
      state = applyHexConnectAction(
        state,
        { type: 'PLACE_HEX', playerId: 'pRed', index: hexCoordToIndex(r, 3) },
        rng,
      ).state;
      state = applyHexConnectAction(
        state,
        { type: 'PLACE_HEX', playerId: 'pBlue', index: hexCoordToIndex(r, 0) },
        rng,
      ).state;
    }

    // Reject occupied cell
    const dupRes = applyHexConnectAction(
      state,
      { type: 'PLACE_HEX', playerId: 'pRed', index: hexCoordToIndex(0, 3) },
      rng,
    );
    expect(dupRes.ok).toBe(false);

    // Final Red stone at (6,3) completes Top <-> Bottom bridge!
    const winRed = applyHexConnectAction(
      state,
      { type: 'PLACE_HEX', playerId: 'pRed', index: hexCoordToIndex(6, 3) },
      rng,
    );
    expect(winRed.ok).toBe(true);
    expect(winRed.state.phase).toBe('game_over');
    expect(winRed.state.winnerId).toBe('pRed');
    expect(winRed.state.winningPath.length).toBe(7);
    expect(winRed.state.lastBanner).toBe('🏆 NỐI CẦU CHIẾN THẮNG!');

    // Rematch resets board cleanly while keeping wins count
    state = applyHexConnectAction(winRed.state, { type: 'REMATCH', playerId: 'pBlue' }, rng).state;
    expect(state.phase).toBe('playing');
    expect(state.moveCount).toBe(0);
    expect(state.players[0].wins).toBe(1);

    // Now test Left-Right Blue bridge win along row 3: (3,0)..(3,6)
    for (let c = 0; c < 7; c += 1) {
      // Red places harmlessly along row 0
      state = applyHexConnectAction(
        state,
        { type: 'PLACE_HEX', playerId: 'pRed', index: hexCoordToIndex(0, c) },
        rng,
      ).state;
      state = applyHexConnectAction(
        state,
        { type: 'PLACE_HEX', playerId: 'pBlue', index: hexCoordToIndex(3, c) },
        rng,
      ).state;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('pBlue');
    expect(state.winningPath.length).toBe(7);
  });

  it('recognizes instant winning move and instant threat-block in Bot AI', () => {
    const rng = createSeededRng(55);
    const state = createInitialHexConnectState(
      [
        { id: 'human', name: 'Bạn', avatarId: 'fox', isBot: false },
        { id: 'bot', name: 'Bot', avatarId: 'cat', isBot: true },
      ],
      { boardSize: 7 },
      rng,
    );

    // Human has (0,2)..(5,2) and Bot already blocks (6,1), so (6,2) is Human's SOLE winning threat -> Bot MUST block (6,2)!
    const board = Array<HexCellOwner>(49).fill(null);
    for (let r = 0; r < 6; r += 1) {
      board[hexCoordToIndex(r, 2)] = 0;
    }
    board[hexCoordToIndex(6, 1)] = 1;
    const threatState = {
      ...state,
      board,
      currentPlayerIndex: 1,
    };

    expect(getPendingHexConnectBotPlayerId(threatState)).toBe('bot');
    expect(computeHexShortestDistance(board, 7, 0)).toBe(1);
    const blockMove = findBestHexMove(threatState, rng);
    expect(blockMove).toBe(hexCoordToIndex(6, 2));

    // Also verify instant win priority: if Bot can win immediately at (3,6), Bot takes (3,6)!
    const winBoard = Array<HexCellOwner>(49).fill(null);
    for (let c = 0; c < 6; c += 1) {
      winBoard[hexCoordToIndex(3, c)] = 1;
    }
    winBoard[hexCoordToIndex(2, 6)] = 0; // blocks alternative winning hex (2,6)
    const botWinState = { ...state, board: winBoard, currentPlayerIndex: 1 };
    expect(findBestHexMove(botWinState, rng)).toBe(hexCoordToIndex(3, 6));
  });

  it('completes 6 full Bot-vs-Bot 7×7 Hex matches with 0 draws and 0 stalls', () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const rng = createSeededRng(seed * 2027);
      let state = createInitialHexConnectState(
        [
          { id: 'botRed', name: 'Bot Đỏ', avatarId: 'fox', isBot: true },
          { id: 'botBlue', name: 'Bot Xanh', avatarId: 'cat', isBot: true },
        ],
        { boardSize: 7 },
        rng,
      );

      let steps = 0;
      while (state.phase === 'playing' && steps < 49) {
        const pendingId = getPendingHexConnectBotPlayerId(state);
        expect(pendingId).toBe(state.players[state.currentPlayerIndex].id);
        const action = getNextHexConnectBotAction(state, rng);
        expect(action).not.toBeNull();
        expect(action!.playerId).toBe(pendingId);
        const res = applyHexConnectAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      expect(state.winningPath.length).toBeGreaterThanOrEqual(7);
      expect(getPendingHexConnectBotPlayerId(state)).toBeNull();
      expect(getNextHexConnectBotAction(state, rng)).toBeNull();
    }
  });
});
