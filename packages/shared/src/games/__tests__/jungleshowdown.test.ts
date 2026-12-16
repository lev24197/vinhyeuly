import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  JUNGLE_COLS,
  JUNGLE_ROWS,
  applyJungleAction,
  createInitialJungleState,
  findBestJungleMoveForSide,
  getJungleTerrain,
  getLegalJungleMoves,
  getNextJungleBotAction,
  getPendingJungleBotPlayerId,
  type JunglePiece,
} from '../jungleshowdown/index.js';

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

function emptyBoard(): (JunglePiece | null)[][] {
  return Array.from({ length: JUNGLE_ROWS }, () =>
    Array.from({ length: JUNGLE_COLS }, () => null),
  );
}

describe('jungleshowdown (Cờ Thú Việt Nam 9×7) engine', () => {
  it('initializes authentic 9×7 terrain (rivers, traps, dens) and 16 symmetric pieces', () => {
    const state = createInitialJungleState([
      { id: 'p1', name: 'Anh', avatarId: 'fox', isBot: false },
      { id: 'p2', name: 'Em', avatarId: 'bunny', isBot: false },
    ]);

    expect(state.board.length).toBe(9);
    expect(state.board[0].length).toBe(7);
    expect(getJungleTerrain(0, 3)).toBe('den_blue');
    expect(getJungleTerrain(8, 3)).toBe('den_red');
    expect(getJungleTerrain(0, 2)).toBe('trap_blue');
    expect(getJungleTerrain(0, 4)).toBe('trap_blue');
    expect(getJungleTerrain(1, 3)).toBe('trap_blue');
    expect(getJungleTerrain(8, 2)).toBe('trap_red');
    expect(getJungleTerrain(8, 4)).toBe('trap_red');
    expect(getJungleTerrain(7, 3)).toBe('trap_red');
    expect(getJungleTerrain(4, 1)).toBe('river');
    expect(getJungleTerrain(4, 3)).toBe('land'); // center bridge
    expect(getJungleTerrain(4, 5)).toBe('river');

    let redCount = 0;
    let blueCount = 0;
    for (let r = 0; r < JUNGLE_ROWS; r += 1) {
      for (let c = 0; c < JUNGLE_COLS; c += 1) {
        const p = state.board[r][c];
        if (p?.side === 'red') redCount += 1;
        if (p?.side === 'blue') blueCount += 1;
      }
    }
    expect(redCount).toBe(8);
    expect(blueCount).toBe(8);
    expect(state.board[6][0]?.rank).toBe(8); // Red Elephant
    expect(state.board[2][6]?.rank).toBe(8); // Blue Elephant
  });

  it('enforces Rat eating Elephant land-to-land, Elephant blocked from eating Rat, and Rat river rules', () => {
    const board = emptyBoard();
    board[6][3] = { id: 'red_1', side: 'red', rank: 1 }; // Red Rat on land
    board[5][3] = { id: 'blue_8', side: 'blue', rank: 8 }; // Blue Elephant on center bridge

    // Land-to-land: Red Rat CAN capture Blue Elephant
    const ratMoves = getLegalJungleMoves(board, 6, 3);
    expect(ratMoves.some((m) => m.toRow === 5 && m.toCol === 3 && m.isCapture)).toBe(true);

    // Elephant CANNOT capture Rat
    const elephantMoves = getLegalJungleMoves(board, 5, 3);
    expect(elephantMoves.some((m) => m.toRow === 6 && m.toCol === 3)).toBe(false);

    // Rat can swim into river (5,2)
    board[5][2] = { id: 'red_1_swim', side: 'red', rank: 1 }; // Red Rat INSIDE river
    const swimRatMoves = getLegalJungleMoves(board, 5, 2);
    // Rat in water can swim to adjacent river (4,2) or (5,1)
    expect(swimRatMoves.some((m) => m.toRow === 4 && m.toCol === 2)).toBe(true);
    // Rat in water CANNOT attack Blue Elephant on land (5,3)!
    expect(swimRatMoves.some((m) => m.toRow === 5 && m.toCol === 3)).toBe(false);

    // Rat in water CAN capture enemy Rat in water!
    board[4][2] = { id: 'blue_1_swim', side: 'blue', rank: 1 };
    const waterBattleMoves = getLegalJungleMoves(board, 5, 2);
    expect(waterBattleMoves.some((m) => m.toRow === 4 && m.toCol === 2 && m.isCapture)).toBe(true);
  });

  it('enforces Lion and Tiger river leaps (vertical & horizontal) and Rat jump blocking', () => {
    const board = emptyBoard();
    // Lion at (6,1) ready to leap vertically over (5,1),(4,1),(3,1) to (2,1)
    board[6][1] = { id: 'red_7', side: 'red', rank: 7 };
    // Tiger at (4,0) ready to leap horizontally over (4,1),(4,2) to (4,3)
    board[4][0] = { id: 'red_6', side: 'red', rank: 6 };
    // Enemy Leopard at (4,3) as jump-capture target
    board[4][3] = { id: 'blue_5', side: 'blue', rank: 5 };

    const lionMovesOpen = getLegalJungleMoves(board, 6, 1);
    expect(lionMovesOpen.some((m) => m.toRow === 2 && m.toCol === 1 && m.isRiverJump)).toBe(true);

    const tigerMovesOpen = getLegalJungleMoves(board, 4, 0);
    expect(
      tigerMovesOpen.some((m) => m.toRow === 4 && m.toCol === 3 && m.isRiverJump && m.isCapture),
    ).toBe(true);

    // Place ANY Rat at (4,1) inside the river -> blocks BOTH the Lion's vertical leap AND Tiger's horizontal leap!
    board[4][1] = { id: 'blue_1', side: 'blue', rank: 1 };

    const lionMovesBlocked = getLegalJungleMoves(board, 6, 1);
    expect(lionMovesBlocked.some((m) => m.toRow === 2 && m.toCol === 1)).toBe(false);

    const tigerMovesBlocked = getLegalJungleMoves(board, 4, 0);
    expect(tigerMovesBlocked.some((m) => m.toRow === 4 && m.toCol === 3)).toBe(false);
  });

  it('drops trapped enemy rank to 0, forbids entering own Den, and grants instant win on enemy Den', () => {
    const rng = createSeededRng(123);
    const state = createInitialJungleState(
      [
        { id: 'redP', name: 'Đỏ', avatarId: 'fox', isBot: false },
        { id: 'blueP', name: 'Xanh', avatarId: 'bunny', isBot: false },
      ],
      {},
      rng,
    );

    // Custom test board:
    // 1) Blue Elephant trapped in Red trap (8,2) -> Red Cat at (7,2) can capture it!
    // 2) Red Cat at (7,3) cannot enter own Red Den (8,3).
    // 3) Red Dog at (1,3) can step directly into Blue Den (0,3) to WIN instantly!
    const customBoard = emptyBoard();
    customBoard[8][2] = { id: 'blue_8', side: 'blue', rank: 8 }; // trapped in Red's trap!
    customBoard[7][2] = { id: 'red_2', side: 'red', rank: 2 }; // Red Cat
    customBoard[7][3] = { id: 'red_3', side: 'red', rank: 3 }; // Red Dog on Red's own trap
    customBoard[1][3] = { id: 'red_4', side: 'red', rank: 4 }; // Red Wolf at Blue's doorstep
    customBoard[2][0] = { id: 'blue_2', side: 'blue', rank: 2 }; // keeps Blue alive before Den win

    const catMoves = getLegalJungleMoves(customBoard, 7, 2);
    expect(catMoves.some((m) => m.toRow === 8 && m.toCol === 2 && m.isCapture)).toBe(true);

    const dogMoves = getLegalJungleMoves(customBoard, 7, 3);
    expect(dogMoves.some((m) => m.toRow === 8 && m.toCol === 3)).toBe(false); // own Den forbidden

    // Execute Den capture move!
    const riggedState = { ...state, board: customBoard };
    const winRes = applyJungleAction(
      riggedState,
      { type: 'MOVE_PIECE', playerId: 'redP', fromRow: 1, fromCol: 3, toRow: 0, toCol: 3 },
      rng,
    );
    expect(winRes.ok).toBe(true);
    expect(winRes.state.phase).toBe('game_over');
    expect(winRes.state.winnerId).toBe('redP');
    expect(winRes.state.winReason).toBe('den');
    expect(winRes.state.lastBanner).toBe('👑 CHIẾM HANG ĐỊCH!');

    // Rematch resets cleanly
    const rematchRes = applyJungleAction(winRes.state, { type: 'REMATCH', playerId: 'blueP' }, rng);
    expect(rematchRes.ok).toBe(true);
    expect(rematchRes.state.phase).toBe('playing');
    expect(rematchRes.state.winnerId).toBeNull();
    expect(rematchRes.state.players[0].piecesLeft).toBe(8);
  });

  it('completes Bot-vs-Bot matches cleanly with exact O(1) pending-bot parity and 0 stalls', () => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const rng = createSeededRng(seed * 4099);
      let state = createInitialJungleState(
        [
          { id: 'botRed', name: 'Sư Tử Đỏ', avatarId: 'fox', isBot: true },
          { id: 'botBlue', name: 'Hổ Xanh', avatarId: 'cat', isBot: true },
        ],
        {},
        rng,
      );

      let steps = 0;
      while (state.phase === 'playing' && steps < 180) {
        const pendingId = getPendingJungleBotPlayerId(state);
        expect(pendingId).toBe(state.players[state.currentPlayerIndex].id);
        const action = getNextJungleBotAction(state, rng);
        expect(action).not.toBeNull();
        expect(action!.playerId).toBe(pendingId);
        const res = applyJungleAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      expect(getPendingJungleBotPlayerId(state)).toBeNull();
      expect(getNextJungleBotAction(state, rng)).toBeNull();
    }

    // Hint helper works on initial board too
    const fresh = createInitialJungleState([
      { id: 'h1', name: 'Bạn', avatarId: 'fox', isBot: false },
      { id: 'b2', name: 'Bot', avatarId: 'cat', isBot: true },
    ]);
    expect(getPendingJungleBotPlayerId(fresh)).toBeNull();
    const hint = findBestJungleMoveForSide(fresh, 'red', createSeededRng(7));
    expect(hint).not.toBeNull();
  });
});
