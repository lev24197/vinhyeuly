import { describe, expect, it } from 'vitest';
import {
  applyCaroAction,
  createInitialCaroState,
  getNextCaroBotAction,
  type CaroCell,
  type CaroPlayerInput,
} from '../caro/index.js';
import {
  applyChessAction,
  createInitialChessState,
  getLegalChessMoves,
  getNextChessBotAction,
  type ChessPiece,
  type ChessPlayerInput,
  type ChessState,
} from '../chess/index.js';
import {
  applyXiangqiAction,
  areGeneralsFacing,
  createInitialXiangqiState,
  getNextXiangqiBotAction,
  type XiangqiPiece,
  type XiangqiPlayerInput,
  type XiangqiState,
} from '../xiangqi/index.js';
import {
  applyHexConnectAction,
  createInitialHexConnectState,
  getNextHexConnectBotAction,
  type HexCellOwner,
  type HexConnectState,
} from '../hexconnect/index.js';
import {
  applyMiniGoAction,
  createInitialMiniGoState,
  getNextMiniGoBotAction,
  type MiniGoState,
  type MiniGoStone,
} from '../minigo/index.js';
import {
  applyNineMenMorrisAction,
  createInitialNineMenMorrisState,
  getLegalMorrisCaptureNodes,
  getNextNineMenMorrisBotAction,
  type NineMenMorrisPlayerInput,
  type NineMenMorrisSide,
  type NineMenMorrisState,
} from '../ninemenmorris/index.js';
import type { RngProvider } from '../monopoly/types.js';

function createSeededRng(seed = 2026, startTime = 1_700_000_000_000): RngProvider {
  let s = seed >>> 0;
  let clock = startTime;
  return {
    nextFloat: () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    now: () => {
      clock += 100;
      return clock;
    },
  };
}

function summarizeLatencies(times: number[]): { avgMs: number; p90Ms: number } {
  const total = times.reduce((acc, t) => acc + t, 0);
  const sorted = [...times].sort((a, b) => a - b);
  const p90Idx = Math.max(0, Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9) - 1));
  return {
    avgMs: total / times.length,
    p90Ms: sorted[p90Idx],
  };
}

describe('6-Game Deep Strategy AI Tactical Proof Suite (strategyAiTactics)', () => {
  it('1. caro: immediately completes 5-in-a-row win AND blocks open-4 / split-4 threats (< 10ms)', () => {
    const rng = createSeededRng(101);
    const bots: CaroPlayerInput[] = [
      { id: 'bot1', name: 'Bot Tim Do', avatarId: 'bear', color: '#E11D48', isBot: true },
      { id: 'bot2', name: 'Bot Tim Xanh', avatarId: 'bunny', color: '#2563EB', isBot: true },
    ];
    const base = createInitialCaroState(bots, { boardSize: 15, blockTwoEnds: false }, rng);

    // 1a. Immediate 5-in-a-row win takes priority over blocking opponent's 4-in-a-row
    const winBoard = new Array<CaroCell>(225).fill(0);
    for (const c of [5, 6, 7, 8]) winBoard[7 * 15 + c] = 1; // bot1 has 4 in a row
    for (const c of [5, 6, 7, 8]) winBoard[5 * 15 + c] = 2; // bot2 also has 4 in a row
    const winState = {
      ...base,
      board: winBoard,
      currentPlayerIndex: 0,
      moveHistory: [{ row: 5, col: 8, playerId: 'bot2', mark: 2 as const }],
    };
    const winAction = getNextCaroBotAction(winState);
    expect(winAction?.type).toBe('PLACE_MARK');
    if (winAction?.type === 'PLACE_MARK') {
      expect(winAction.row).toBe(7);
      expect([4, 9]).toContain(winAction.col);
      const afterWin = applyCaroAction(winState, winAction, rng);
      expect(afterWin.ok).toBe(true);
      expect(afterWin.state.phase).toBe('game_over');
      expect(afterWin.state.winnerId).toBe('bot1');
    }

    // 1b. Immediately blocks opponent's open-4 threat
    const blockOpen4Board = new Array<CaroCell>(225).fill(0);
    for (const c of [5, 6, 7, 8]) blockOpen4Board[6 * 15 + c] = 2;
    blockOpen4Board[8 * 15 + 7] = 1;
    blockOpen4Board[8 * 15 + 8] = 1;
    const blockState = {
      ...base,
      board: blockOpen4Board,
      currentPlayerIndex: 0,
      moveHistory: [{ row: 6, col: 8, playerId: 'bot2', mark: 2 as const }],
    };
    const blockAction = getNextCaroBotAction(blockState);
    expect(blockAction?.type).toBe('PLACE_MARK');
    if (blockAction?.type === 'PLACE_MARK') {
      expect(blockAction.row).toBe(6);
      expect([4, 9]).toContain(blockAction.col);
    }

    // 1c. Immediately blocks opponent's split-4 (XX_XX) gap
    const split4Board = new Array<CaroCell>(225).fill(0);
    split4Board[4 * 15 + 4] = 2;
    split4Board[4 * 15 + 5] = 2;
    split4Board[4 * 15 + 7] = 2;
    split4Board[4 * 15 + 8] = 2;
    split4Board[9 * 15 + 7] = 1;
    split4Board[9 * 15 + 8] = 1;
    const splitState = {
      ...base,
      board: split4Board,
      currentPlayerIndex: 0,
      moveHistory: [{ row: 4, col: 8, playerId: 'bot2', mark: 2 as const }],
    };
    expect(getNextCaroBotAction(splitState)).toEqual({
      type: 'PLACE_MARK',
      playerId: 'bot1',
      row: 4,
      col: 6,
    });

    // 1d. Latency proof across midgame Bot-vs-Bot sequence (< 10ms)
    let sim = createInitialCaroState(bots, { boardSize: 15, blockTwoEnds: false }, rng);
    for (let w = 0; w < 4 && sim.phase === 'playing'; w++) {
      const a = getNextCaroBotAction(sim)!;
      sim = applyCaroAction(sim, a, rng).state;
    }
    const times: number[] = [];
    for (let step = 0; step < 12 && sim.phase === 'playing'; step++) {
      const t0 = performance.now();
      const action = getNextCaroBotAction(sim);
      times.push(performance.now() - t0);
      expect(action).not.toBeNull();
      const res = applyCaroAction(sim, action!, rng);
      expect(res.ok).toBe(true);
      sim = res.state;
    }
    const { avgMs, p90Ms } = summarizeLatencies(times);
    expect(avgMs).toBeLessThan(10);
    expect(p90Ms).toBeLessThan(10);
  });

  it('2. chess: executes 1-move checkmate, captures free Queen, and plays 100% legal FIDE moves (< 30ms)', () => {
    const rng = createSeededRng(202);
    const bots: ChessPlayerInput[] = [
      { id: 'botW', name: 'Bot Trang', avatarId: 'bear', color: '#F8FAFC', isBot: true },
      { id: 'botB', name: 'Bot Den', avatarId: 'bunny', color: '#1E293B', isBot: true },
    ];
    const base = createInitialChessState(bots, undefined, rng);
    const noCastle = { wK: false, wQ: false, bK: false, bQ: false };

    // 2a. Back-rank Mate-in-1 (Ra8#) even with a tempting undefended Knight on d4
    const mateBoard = new Array<ChessPiece | null>(64).fill(null);
    mateBoard[0 * 8 + 6] = { type: 'k', color: 'b' }; // g8
    mateBoard[1 * 8 + 5] = { type: 'p', color: 'b' }; // f7
    mateBoard[1 * 8 + 6] = { type: 'p', color: 'b' }; // g7
    mateBoard[1 * 8 + 7] = { type: 'p', color: 'b' }; // h7
    mateBoard[4 * 8 + 3] = { type: 'n', color: 'b' }; // d4 (bait)
    mateBoard[4 * 8 + 0] = { type: 'r', color: 'w' }; // a4 -> a8#
    mateBoard[7 * 8 + 6] = { type: 'k', color: 'w' }; // g1
    mateBoard[6 * 8 + 5] = { type: 'p', color: 'w' };
    mateBoard[6 * 8 + 6] = { type: 'p', color: 'w' };
    mateBoard[6 * 8 + 7] = { type: 'p', color: 'w' };

    const mateState: ChessState = {
      ...base,
      board: mateBoard,
      castling: noCastle,
      enPassantTarget: null,
      currentPlayerIndex: 0,
      inCheck: false,
    };
    const mateAction = getNextChessBotAction(mateState);
    expect(mateAction).toEqual({
      type: 'move',
      playerId: 'botW',
      fromRow: 4,
      fromCol: 0,
      toRow: 0,
      toCol: 0,
      promotion: undefined,
    });
    const afterMate = applyChessAction(mateState, mateAction!, rng);
    expect(afterMate.ok).toBe(true);
    expect(afterMate.state.phase).toBe('game_over');
    expect(afterMate.state.winnerId).toBe('botW');

    // 2b. Captures an undefended free Queen on h4 with Rook on d4
    const freeQueenBoard = new Array<ChessPiece | null>(64).fill(null);
    freeQueenBoard[0 * 8 + 4] = { type: 'k', color: 'b' }; // e8
    freeQueenBoard[1 * 8 + 0] = { type: 'p', color: 'b' }; // a7
    freeQueenBoard[4 * 8 + 7] = { type: 'q', color: 'b' }; // h4 (undefended!)
    freeQueenBoard[4 * 8 + 3] = { type: 'r', color: 'w' }; // d4
    freeQueenBoard[7 * 8 + 4] = { type: 'k', color: 'w' }; // e1

    const queenState: ChessState = {
      ...base,
      board: freeQueenBoard,
      castling: noCastle,
      enPassantTarget: null,
      currentPlayerIndex: 0,
      inCheck: false,
    };
    const queenAction = getNextChessBotAction(queenState);
    expect(queenAction).toEqual({
      type: 'move',
      playerId: 'botW',
      fromRow: 4,
      fromCol: 3,
      toRow: 4,
      toCol: 7,
      promotion: undefined,
    });

    // 2c. 100% legal FIDE moves + < 30ms latency proof on full starting board
    let sim = createInitialChessState(bots, undefined, rng);
    for (let w = 0; w < 2 && sim.phase === 'playing'; w++) {
      const a = getNextChessBotAction(sim)!;
      sim = applyChessAction(sim, a, rng).state;
    }
    const times: number[] = [];
    for (let ply = 0; ply < 10 && sim.phase === 'playing'; ply++) {
      const actor = sim.players[sim.currentPlayerIndex];
      const legal = getLegalChessMoves(sim.board, actor.side, sim.castling, sim.enPassantTarget);
      const t0 = performance.now();
      const action = getNextChessBotAction(sim);
      times.push(performance.now() - t0);
      expect(action).not.toBeNull();
      expect(action?.type).toBe('move');
      if (action?.type === 'move') {
        expect(
          legal.some(
            (m) =>
              m.fromRow === action.fromRow &&
              m.fromCol === action.fromCol &&
              m.toRow === action.toRow &&
              m.toCol === action.toCol
          )
        ).toBe(true);
      }
      const res = applyChessAction(sim, action!, rng);
      expect(res.ok).toBe(true);
      sim = res.state;
    }
    const { avgMs, p90Ms } = summarizeLatencies(times);
    expect(avgMs).toBeLessThan(30);
    expect(p90Ms).toBeLessThan(30);
  });

  it('3. xiangqi: captures undefended Chariot, delivers checkmate, and strictly obeys Facing Generals (< 30ms)', () => {
    const rng = createSeededRng(303);
    const bots: XiangqiPlayerInput[] = [
      { id: 'botR', name: 'Bot Do', avatarId: 'bear', color: '#DC2626', isBot: true },
      { id: 'botB', name: 'Bot Den', avatarId: 'bunny', color: '#1E293B', isBot: true },
    ];
    const base = createInitialXiangqiState(bots, undefined, rng);

    // 3a. Captures undefended Black Chariot (900) over undefended Soldier (95)
    const captureBoard = new Array<XiangqiPiece | null>(90).fill(null);
    captureBoard[9 * 9 + 4] = { type: 'general', side: 'r' };
    captureBoard[0 * 9 + 3] = { type: 'general', side: 'b' };
    captureBoard[5 * 9 + 2] = { type: 'chariot', side: 'r' };
    captureBoard[5 * 9 + 7] = { type: 'chariot', side: 'b' }; // undefended Chariot!
    captureBoard[4 * 9 + 2] = { type: 'soldier', side: 'b' }; // smaller target

    const capState: XiangqiState = {
      ...base,
      board: captureBoard,
      currentPlayerIndex: 0,
      inCheck: false,
    };
    expect(getNextXiangqiBotAction(capState)).toEqual({
      type: 'move',
      playerId: 'botR',
      fromRow: 5,
      fromCol: 2,
      toRow: 5,
      toCol: 7,
    });

    // 3b. Twin-Chariot back-rank Checkmate-in-1 (Chariot (3,8) -> (0,8))
    const mateBoard = new Array<XiangqiPiece | null>(90).fill(null);
    mateBoard[0 * 9 + 4] = { type: 'general', side: 'b' };
    mateBoard[9 * 9 + 5] = { type: 'general', side: 'r' };
    mateBoard[1 * 9 + 0] = { type: 'chariot', side: 'r' }; // seals rank 1
    mateBoard[3 * 9 + 8] = { type: 'chariot', side: 'r' }; // moves to (0,8) for mate!

    const mateState: XiangqiState = {
      ...base,
      board: mateBoard,
      currentPlayerIndex: 0,
      inCheck: false,
    };
    const mateAction = getNextXiangqiBotAction(mateState);
    expect(mateAction).not.toBeNull();
    const afterMate = applyXiangqiAction(mateState, mateAction!, rng);
    expect(afterMate.ok).toBe(true);
    expect(afterMate.state.phase).toBe('game_over');
    expect(afterMate.state.winnerId).toBe('botR');

    // 3c. Strictly refuses to expose Facing Generals even for a free Black Chariot
    const pinBoard = new Array<XiangqiPiece | null>(90).fill(null);
    pinBoard[9 * 9 + 4] = { type: 'general', side: 'r' };
    pinBoard[0 * 9 + 4] = { type: 'general', side: 'b' };
    pinBoard[5 * 9 + 4] = { type: 'chariot', side: 'r' }; // pinned on col 4!
    pinBoard[5 * 9 + 8] = { type: 'chariot', side: 'b' }; // tempting free Chariot off-file

    const pinState: XiangqiState = {
      ...base,
      board: pinBoard,
      currentPlayerIndex: 0,
      inCheck: false,
    };
    const pinAction = getNextXiangqiBotAction(pinState);
    expect(pinAction).not.toBeNull();
    const afterPin = applyXiangqiAction(pinState, pinAction!, rng);
    expect(afterPin.ok).toBe(true);
    expect(areGeneralsFacing(afterPin.state.board)).toBe(false);

    // 3d. Latency proof on full 32-piece Xiangqi board (< 30ms)
    let sim = createInitialXiangqiState(bots, undefined, rng);
    for (let w = 0; w < 2 && sim.phase === 'playing'; w++) {
      const a = getNextXiangqiBotAction(sim)!;
      sim = applyXiangqiAction(sim, a, rng).state;
    }
    const times: number[] = [];
    for (let ply = 0; ply < 8 && sim.phase === 'playing'; ply++) {
      const t0 = performance.now();
      const action = getNextXiangqiBotAction(sim);
      times.push(performance.now() - t0);
      expect(action).not.toBeNull();
      const res = applyXiangqiAction(sim, action!, rng);
      expect(res.ok).toBe(true);
      expect(areGeneralsFacing(res.state.board)).toBe(false);
      sim = res.state;
    }
    const { avgMs, p90Ms } = summarizeLatencies(times);
    expect(avgMs).toBeLessThan(30);
    expect(p90Ms).toBeLessThan(30);
  });

  it('4. hexconnect: completes immediate 1-move winning bridge AND blocks opponent 1-move bridge (< 5ms)', () => {
    const rng = createSeededRng(404);
    const bots = [
      { id: 'bot1', name: 'Bot Hong', avatarId: 'bear', color: '#E11D48', isBot: true },
      { id: 'bot2', name: 'Bot Xanh', avatarId: 'bunny', color: '#2563EB', isBot: true },
    ];
    const base = createInitialHexConnectState(bots, { boardSize: 7 }, rng);

    // 4a. Side 0 (Top <-> Bottom) completes 1-move winning bridge at (3,3) [index 24]
    const winBoard = new Array<HexCellOwner>(49).fill(null);
    for (const r of [0, 1, 2, 4, 5, 6]) winBoard[r * 7 + 3] = 0;
    winBoard[2 * 7 + 0] = 1;
    winBoard[2 * 7 + 1] = 1;
    winBoard[4 * 7 + 5] = 1;
    const winState: HexConnectState = {
      ...base,
      board: winBoard,
      currentPlayerIndex: 0,
      moveCount: 9,
    };
    const winAction = getNextHexConnectBotAction(winState, rng);
    expect(winAction).toEqual({ type: 'PLACE_HEX', playerId: 'bot1', index: 24 });
    const afterWin = applyHexConnectAction(winState, winAction!, rng);
    expect(afterWin.ok).toBe(true);
    expect(afterWin.state.phase).toBe('game_over');
    expect(afterWin.state.winnerId).toBe('bot1');

    // 4b. Side 0 immediately blocks Side 1's (Left <-> Right) 1-move winning bridge at (3,3) [index 24]
    const blockBoard = new Array<HexCellOwner>(49).fill(null);
    for (const c of [0, 1, 2, 4, 5, 6]) blockBoard[3 * 7 + c] = 1;
    blockBoard[0 * 7 + 1] = 0;
    blockBoard[1 * 7 + 1] = 0;
    blockBoard[5 * 7 + 5] = 0;
    const blockState: HexConnectState = {
      ...base,
      board: blockBoard,
      currentPlayerIndex: 0,
      moveCount: 9,
    };
    expect(getNextHexConnectBotAction(blockState, rng)).toEqual({
      type: 'PLACE_HEX',
      playerId: 'bot1',
      index: 24,
    });

    // 4c. Latency proof across a full 7x7 Bot-vs-Bot Hex match (< 5ms)
    let sim = createInitialHexConnectState(bots, { boardSize: 7 }, rng);
    for (let w = 0; w < 2 && sim.phase === 'playing'; w++) {
      const a = getNextHexConnectBotAction(sim, rng)!;
      sim = applyHexConnectAction(sim, a, rng).state;
    }
    const times: number[] = [];
    while (sim.phase === 'playing' && times.length < 49) {
      const t0 = performance.now();
      const action = getNextHexConnectBotAction(sim, rng);
      times.push(performance.now() - t0);
      expect(action).not.toBeNull();
      const res = applyHexConnectAction(sim, action!, rng);
      expect(res.ok).toBe(true);
      sim = res.state;
    }
    expect(sim.phase).toBe('game_over');
    const { avgMs, p90Ms } = summarizeLatencies(times);
    expect(avgMs).toBeLessThan(5);
    expect(p90Ms).toBeLessThan(5);
  });

  it('5. minigo: immediately captures 1-liberty Atari stones (center & multi-stone edge) (< 5ms)', () => {
    const rng = createSeededRng(505);
    const bots = [
      { id: 'botB', name: 'Bot Den', avatarId: 'bear', color: '#111827', isBot: true },
      { id: 'botW', name: 'Bot Trang', avatarId: 'bunny', color: '#F8FAFC', isBot: true },
    ];
    const base = createInitialMiniGoState(bots, { boardSize: 9 }, rng);

    // 5a. Center White stone at (4,4)=40 surrounded on 3 sides (31, 49, 39), sole liberty at (4,5)=41
    const atariBoard = new Array<MiniGoStone>(81).fill(null);
    atariBoard[40] = 1;
    atariBoard[31] = 0;
    atariBoard[49] = 0;
    atariBoard[39] = 0;
    atariBoard[10] = 1;
    atariBoard[70] = 0;
    const atariState: MiniGoState = {
      ...base,
      board: atariBoard,
      currentPlayerIndex: 0,
      moveCount: 6,
    };
    const capAction = getNextMiniGoBotAction(atariState);
    expect(capAction).toEqual({ type: 'PLACE_STONE', playerId: 'botB', index: 41 });
    const afterCap = applyMiniGoAction(atariState, capAction!, rng);
    expect(afterCap.ok).toBe(true);
    expect(afterCap.state.lastCapturedIndices).toEqual([40]);
    expect(afterCap.state.players[0].captures).toBe(1);

    // 5b. Two-stone edge White group at (0,3)=3 and (0,4)=4 in 1-liberty Atari at (0,5)=5
    const edgeBoard = new Array<MiniGoStone>(81).fill(null);
    edgeBoard[3] = 1;
    edgeBoard[4] = 1;
    edgeBoard[2] = 0;
    edgeBoard[12] = 0;
    edgeBoard[13] = 0;
    edgeBoard[60] = 1;
    const edgeState: MiniGoState = {
      ...base,
      board: edgeBoard,
      currentPlayerIndex: 0,
      moveCount: 8,
    };
    const edgeAction = getNextMiniGoBotAction(edgeState);
    expect(edgeAction).toEqual({ type: 'PLACE_STONE', playerId: 'botB', index: 5 });
    const afterEdge = applyMiniGoAction(edgeState, edgeAction!, rng);
    expect(afterEdge.ok).toBe(true);
    expect(afterEdge.state.lastCapturedIndices).toHaveLength(2);

    // 5c. Latency proof across 20 Bot-vs-Bot 9x9 plies (< 5ms)
    let sim = createInitialMiniGoState(bots, { boardSize: 9 }, rng);
    for (let w = 0; w < 2 && sim.phase === 'playing'; w++) {
      const a = getNextMiniGoBotAction(sim)!;
      sim = applyMiniGoAction(sim, a, rng).state;
    }
    const times: number[] = [];
    for (let ply = 0; ply < 20 && sim.phase === 'playing'; ply++) {
      const t0 = performance.now();
      const action = getNextMiniGoBotAction(sim);
      times.push(performance.now() - t0);
      expect(action).not.toBeNull();
      const res = applyMiniGoAction(sim, action!, rng);
      expect(res.ok).toBe(true);
      sim = res.state;
    }
    const { avgMs, p90Ms } = summarizeLatencies(times);
    expect(avgMs).toBeLessThan(5);
    expect(p90Ms).toBeLessThan(5);
  });

  it('6. ninemenmorris: completes 3-in-a-row Mill (placing & moving) and executes legal Capture (< 5ms)', () => {
    const rng = createSeededRng(606);
    const bots: NineMenMorrisPlayerInput[] = [
      { id: 'bot0', name: 'Bot Hong', avatarId: 'bear', isBot: true },
      { id: 'bot1', name: 'Bot Xanh', avatarId: 'bunny', isBot: true },
    ];
    const base = createInitialNineMenMorrisState(bots, { allowFlying: true }, rng);

    // 6a. Placing stage: Bot0 holds [0, 1] -> MUST place at node 2 to complete Mill [0, 1, 2],
    //     then capture a legal non-mill opponent node (8 or 10, never protected mill [16, 17, 18])
    const placingBoard = new Array<NineMenMorrisSide | null>(24).fill(null);
    placingBoard[0] = 0;
    placingBoard[1] = 0;
    placingBoard[8] = 1;
    placingBoard[10] = 1;
    placingBoard[16] = 1;
    placingBoard[17] = 1;
    placingBoard[18] = 1; // protected opponent Mill!

    const placeState: NineMenMorrisState = {
      ...base,
      turnStage: 'placing',
      currentPlayerIndex: 0,
      board: placingBoard,
      players: [
        { ...base.players[0], piecesToPlace: 7, piecesOnBoard: 2 },
        { ...base.players[1], piecesToPlace: 4, piecesOnBoard: 5 },
      ],
    };

    const millPlaceAction = getNextNineMenMorrisBotAction(placeState, rng);
    expect(millPlaceAction).toEqual({ type: 'PLACE_PIECE', playerId: 'bot0', node: 2 });

    const afterMill = applyNineMenMorrisAction(placeState, millPlaceAction!, rng);
    expect(afterMill.error).toBeUndefined();
    expect(afterMill.state.turnStage).toBe('capturing');
    expect(afterMill.state.currentPlayerIndex).toBe(0);

    const legalCaptures = getLegalMorrisCaptureNodes(afterMill.state.board, 1);
    expect(legalCaptures).toEqual(expect.arrayContaining([8, 10]));
    expect(legalCaptures).not.toContain(16);

    const captureAction = getNextNineMenMorrisBotAction(afterMill.state, rng);
    expect(captureAction?.type).toBe('CAPTURE_PIECE');
    if (captureAction?.type === 'CAPTURE_PIECE') {
      expect(legalCaptures).toContain(captureAction.node);
    }
    const afterCapture = applyNineMenMorrisAction(afterMill.state, captureAction!, rng);
    expect(afterCapture.error).toBeUndefined();
    expect(afterCapture.state.players[0].capturesScored).toBe(1);

    // 6b. Moving stage: Bot0 holds 0, 1, 3 (3 is adjacent to 2) -> MUST slide 3 -> 2 to close Mill [0, 1, 2]
    const moveBoard = new Array<NineMenMorrisSide | null>(24).fill(null);
    moveBoard[0] = 0;
    moveBoard[1] = 0;
    moveBoard[3] = 0;
    moveBoard[14] = 0;
    moveBoard[6] = 1;
    moveBoard[8] = 1;
    moveBoard[12] = 1;
    moveBoard[20] = 1;

    const moveState: NineMenMorrisState = {
      ...base,
      turnStage: 'moving',
      currentPlayerIndex: 0,
      board: moveBoard,
      players: [
        { ...base.players[0], piecesToPlace: 0, piecesOnBoard: 4 },
        { ...base.players[1], piecesToPlace: 0, piecesOnBoard: 4 },
      ],
    };
    const millSlideAction = getNextNineMenMorrisBotAction(moveState, rng);
    expect(millSlideAction).toEqual({
      type: 'MOVE_PIECE',
      playerId: 'bot0',
      from: 3,
      to: 2,
    });
    const afterSlide = applyNineMenMorrisAction(moveState, millSlideAction!, rng);
    expect(afterSlide.error).toBeUndefined();
    expect(afterSlide.state.turnStage).toBe('capturing');

    // 6c. Latency proof across 30 Bot-vs-Bot plies (placing + capturing + moving) (< 5ms)
    let sim = createInitialNineMenMorrisState(bots, { allowFlying: true }, rng);
    for (let w = 0; w < 2 && sim.phase === 'playing'; w++) {
      const a = getNextNineMenMorrisBotAction(sim, rng)!;
      sim = applyNineMenMorrisAction(sim, a, rng).state;
    }
    const times: number[] = [];
    for (let ply = 0; ply < 30 && sim.phase === 'playing'; ply++) {
      const t0 = performance.now();
      const action = getNextNineMenMorrisBotAction(sim, rng);
      times.push(performance.now() - t0);
      expect(action).not.toBeNull();
      const res = applyNineMenMorrisAction(sim, action!, rng);
      expect(res.error).toBeUndefined();
      sim = res.state;
    }
    const { avgMs, p90Ms } = summarizeLatencies(times);
    expect(avgMs).toBeLessThan(5);
    expect(p90Ms).toBeLessThan(5);
  });
});
