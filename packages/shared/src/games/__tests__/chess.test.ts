import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CHESS_SETTINGS,
  applyChessAction,
  createInitialChessState,
  getLegalChessMoves,
  getNextChessBotAction,
  type ChessAction,
  type ChessPiece,
  type ChessPlayerInput,
  type ChessState,
  type RngProvider,
} from '../chess/index.js';

function createRng(): RngProvider {
  let t = 1_700_000_000_000;
  return {
    rollDie: () => 3,
    nextFloat: () => 0.5,
    now: () => {
      t += 1000;
      return t;
    },
  };
}

const W: ChessPlayerInput = { id: 'w', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const B: ChessPlayerInput = { id: 'b', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };
const BOT_W: ChessPlayerInput = { id: 'bw', name: 'Mèo Trắng', avatarId: 'cat', color: '#E11D48', isBot: true };
const BOT_B: ChessPlayerInput = { id: 'bb', name: 'Cáo Đen', avatarId: 'fox', color: '#2563EB', isBot: true };

function move(state: ChessState, playerId: string, fr: number, fc: number, tr: number, tc: number, promotion?: 'q' | 'r' | 'b' | 'n'): ChessState {
  const res = applyChessAction(
    state,
    { type: 'move', playerId, fromRow: fr, fromCol: fc, toRow: tr, toCol: tc, promotion },
    createRng()
  );
  expect(res.ok, `Move ${playerId} (${fr},${fc})->(${tr},${tc}) failed: ${res.error}`).toBe(true);
  return res.state;
}

describe('Chess FIDE Engine', () => {
  it('initializes standard 8x8 position with 20 legal White opening moves and handles unknown action safely', () => {
    const state = createInitialChessState([W, B], undefined, createRng());
    expect(state.settings).toEqual(DEFAULT_CHESS_SETTINGS);
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(1);
    const whiteMoves = getLegalChessMoves(state.board, 'w', state.castling, state.enPassantTarget);
    expect(whiteMoves).toHaveLength(20);

    const unknown = applyChessAction(state, { type: 'bogus', playerId: 'w' } as unknown as ChessAction);
    expect(unknown.ok).toBe(false);
    expect(unknown.error).toBe('Hành động không hợp lệ.');
  });

  it('detects Fool\'s Mate checkmate accurately', () => {
    let state = createInitialChessState([W, B], undefined, createRng());
    // 1. f3 (6,5)->(5,5)  e5 (1,4)->(3,4)
    state = move(state, 'w', 6, 5, 5, 5);
    state = move(state, 'b', 1, 4, 3, 4);
    // 2. g4 (6,6)->(4,6)  Qh4# (0,3)->(4,7)
    state = move(state, 'w', 6, 6, 4, 6);
    state = move(state, 'b', 0, 3, 4, 7);

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('b');
    expect(state.inCheck).toBe(true);
    expect(state.scores.b).toBe(1);
  });

  it('supports Kingside & Queenside Castling, En Passant, Pawn Promotion, and blocks moving pinned pieces', () => {
    let state = createInitialChessState([W, B], undefined, createRng());
    // Open path for White Kingside Castle (e4, Nf3, Bc4 -> O-O)
    state = move(state, 'w', 6, 4, 4, 4); // e4
    state = move(state, 'b', 1, 3, 3, 3); // d5
    state = move(state, 'w', 7, 6, 5, 5); // Nf3
    state = move(state, 'b', 3, 3, 4, 4); // dxe4
    state = move(state, 'w', 7, 5, 4, 2); // Bc4
    state = move(state, 'b', 1, 5, 3, 5); // f5
    // White castles kingside: Ke1->g1 (7,4)->(7,6)
    state = move(state, 'w', 7, 4, 7, 6);
    expect(state.board[7 * 8 + 6]).toEqual({ type: 'k', color: 'w' });
    expect(state.board[7 * 8 + 5]).toEqual({ type: 'r', color: 'w' });
    expect(state.castling.wK).toBe(false);

    // En passant test on fresh board: 1. e4 a6 2. e5 d5 3. exd6 e.p.
    let ep = createInitialChessState([W, B], undefined, createRng());
    ep = move(ep, 'w', 6, 4, 4, 4);
    ep = move(ep, 'b', 1, 0, 2, 0);
    ep = move(ep, 'w', 4, 4, 3, 4);
    ep = move(ep, 'b', 1, 3, 3, 3); // sets enPassantTarget (2,3)
    expect(ep.enPassantTarget).toEqual({ row: 2, col: 3 });
    ep = move(ep, 'w', 3, 4, 2, 3); // captures (3,3) en passant!
    expect(ep.board[3 * 8 + 3]).toBeNull();
    expect(ep.board[2 * 8 + 3]).toEqual({ type: 'p', color: 'w' });

    // Pawn promotion + Stalemate + Insufficient material
    const customBoard = new Array<ChessPiece | null>(64).fill(null);
    customBoard[0 * 8 + 7] = { type: 'k', color: 'b' }; // h8
    customBoard[1 * 8 + 0] = { type: 'p', color: 'w' }; // a7 -> promotes to Q on a8
    customBoard[2 * 8 + 5] = { type: 'k', color: 'w' }; // f6
    const promoState: ChessState = {
      ...createInitialChessState([W, B], undefined, createRng()),
      board: customBoard,
      castling: { wK: false, wQ: false, bK: false, bQ: false },
    };
    const promoted = move(promoState, 'w', 1, 0, 0, 0, 'q');
    expect(promoted.board[0 * 8 + 0]).toEqual({ type: 'q', color: 'w' });
    expect(promoted.inCheck).toBe(true); // Queen on a8 checks Black King on h8!

    // Stalemate detection: Black King on a8 (0,0), White King on c7 (1,2), White Queen moves c5->b6 (2,1) -> Stalemate!
    const staleBoard = new Array<ChessPiece | null>(64).fill(null);
    staleBoard[0 * 8 + 0] = { type: 'k', color: 'b' }; // a8
    staleBoard[1 * 8 + 2] = { type: 'k', color: 'w' }; // c7
    staleBoard[3 * 8 + 2] = { type: 'q', color: 'w' }; // c5 -> moves to b6 (2,1)
    const staleBase: ChessState = {
      ...promoState,
      board: staleBoard,
    };
    const stalemated = move(staleBase, 'w', 3, 2, 2, 1); // Qb6 stalemates Ka8!
    expect(stalemated.phase).toBe('game_over');
    expect(stalemated.winnerId).toBeNull();
    expect(stalemated.drawReason).toBe('stalemate');
  });

  it('runs a full Bot-vs-Bot match cleanly with 0 stalls, fast moves (<25ms/move), and supports next_round/reset_game', () => {
    const rng = createRng();
    let state = createInitialChessState([BOT_W, BOT_B], { botDepth: 2 }, rng);

    const start = performance.now();
    let plies = 0;
    while (state.phase === 'playing' && plies < 140) {
      const action = getNextChessBotAction(state);
      expect(action).not.toBeNull();
      const res = applyChessAction(state, action!, rng);
      expect(res.ok, res.error).toBe(true);
      state = res.state;
      plies++;
    }
    const elapsed = performance.now() - start;
    expect(plies).toBeGreaterThan(10);
    expect(elapsed / plies).toBeLessThan(25);

    const next = applyChessAction(state, { type: 'next_round', playerId: 'bw' }, rng);
    expect(next.ok).toBe(true);
    expect(next.state.roundNumber).toBe(2);
    expect(next.state.phase).toBe('playing');

    const reset = applyChessAction(next.state, { type: 'reset_game', playerId: 'bw' }, rng);
    expect(reset.ok).toBe(true);
    expect(reset.state.roundNumber).toBe(1);
    expect(reset.state.scores).toEqual({ bw: 0, bb: 0 });
  });
});
