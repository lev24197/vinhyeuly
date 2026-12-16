import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MINIGO_SETTINGS,
  MINIGO_BOARD_SIZE,
  MINIGO_KOMI,
  applyMiniGoAction,
  computeMiniGoAreaScore,
  createInitialMiniGoState,
  findBestMiniGoMove,
  getMiniGoGroup,
  getNextMiniGoBotAction,
  getPendingMiniGoBotPlayerId,
  miniGoCoordToIndex,
  type MiniGoCreatePlayerInput,
  type MiniGoStone,
} from '../minigo/index.js';

const TWO_HUMANS: MiniGoCreatePlayerInput[] = [
  { id: 'black', name: 'Bé Gấu', avatarId: 'peach', isBot: false },
  { id: 'white', name: 'Bé Mèo', avatarId: 'bunny', isBot: false },
];

const TWO_BOTS: MiniGoCreatePlayerInput[] = [
  { id: 'bot-black', name: 'Bot Đen', avatarId: 'peach', isBot: true },
  { id: 'bot-white', name: 'Bot Trắng', avatarId: 'bunny', isBot: true },
];

describe('Mini Go 9x9 Engine & Tactical Bot', () => {
  it('computes connected group liberties and executes multi-stone capture accurately', () => {
    let state = createInitialMiniGoState(TWO_HUMANS);
    expect(state.settings).toEqual(DEFAULT_MINIGO_SETTINGS);
    expect(state.board).toHaveLength(81);
    expect(state.komi).toBe(MINIGO_KOMI);

    // Wrong-turn actor guard
    const wrongTurn = applyMiniGoAction(state, {
      type: 'PLACE_STONE',
      playerId: 'white',
      index: miniGoCoordToIndex(4, 4),
    });
    expect(wrongTurn.ok).toBe(false);

    // Build a 2-stone White group at (4,4) and (4,5) surrounded by Black except (5,5)
    const board = new Array<MiniGoStone>(81).fill(null);
    const set = (r: number, c: number, s: MiniGoStone) => {
      board[miniGoCoordToIndex(r, c)] = s;
    };
    set(4, 4, 1);
    set(4, 5, 1);
    set(3, 4, 0);
    set(3, 5, 0);
    set(4, 3, 0);
    set(4, 6, 0);
    set(5, 4, 0);
    // Only liberty left for the 2 White stones is (5,5)!
    const whiteGroup = getMiniGoGroup(board, miniGoCoordToIndex(4, 4));
    expect(whiteGroup?.stones).toHaveLength(2);
    expect(whiteGroup?.liberties).toEqual([miniGoCoordToIndex(5, 5)]);

    state = { ...state, board, currentPlayerIndex: 0 };

    // Tactical Bot/Hint MUST spot the immediate 2-stone capture at (5,5)!
    const hint = findBestMiniGoMove(state);
    expect(hint.type).toBe('PLACE_STONE');
    if (hint.type === 'PLACE_STONE') {
      expect(hint.index).toBe(miniGoCoordToIndex(5, 5));
    }

    const capRes = applyMiniGoAction(state, {
      type: 'PLACE_STONE',
      playerId: 'black',
      index: miniGoCoordToIndex(5, 5),
    });
    expect(capRes.ok).toBe(true);
    expect(capRes.state.lastCapturedIndices).toHaveLength(2);
    expect(capRes.state.board[miniGoCoordToIndex(4, 4)]).toBeNull();
    expect(capRes.state.board[miniGoCoordToIndex(4, 5)]).toBeNull();
    expect(capRes.state.players[0].captures).toBe(2);
  });

  it('blocks suicide moves while allowing capturing moves, and enforces Simple Ko rule', () => {
    const base = createInitialMiniGoState(TWO_HUMANS);

    // 1. Suicide rejection: corner (0,0) surrounded by White at (0,1) and (1,0) -> Black (0,0) is suicide!
    const suicideBoard = new Array<MiniGoStone>(81).fill(null);
    suicideBoard[miniGoCoordToIndex(0, 1)] = 1;
    suicideBoard[miniGoCoordToIndex(1, 0)] = 1;
    const suicideState = { ...base, board: suicideBoard, currentPlayerIndex: 0 as const };

    const suicideAttempt = applyMiniGoAction(suicideState, {
      type: 'PLACE_STONE',
      playerId: 'black',
      index: miniGoCoordToIndex(0, 0),
    });
    expect(suicideAttempt.ok).toBe(false);
    expect(suicideAttempt.error).toContain('tự sát');

    // 2. Simple Ko shape around (4,4) and (4,5):
    // Black stones at (3,4), (5,4), (4,3)
    // White stones at (4,4), (3,5), (5,5), (4,6)
    // Black plays (4,5) -> captures White at (4,4)!
    // White immediately trying to recapture at (4,4) MUST be rejected by Simple Ko!
    const koBoard = new Array<MiniGoStone>(81).fill(null);
    koBoard[miniGoCoordToIndex(3, 4)] = 0;
    koBoard[miniGoCoordToIndex(5, 4)] = 0;
    koBoard[miniGoCoordToIndex(4, 3)] = 0;

    koBoard[miniGoCoordToIndex(4, 4)] = 1;
    koBoard[miniGoCoordToIndex(3, 5)] = 1;
    koBoard[miniGoCoordToIndex(5, 5)] = 1;
    koBoard[miniGoCoordToIndex(4, 6)] = 1;

    const koStart = { ...base, board: koBoard, currentPlayerIndex: 0 as const };
    const blackCapturesKo = applyMiniGoAction(koStart, {
      type: 'PLACE_STONE',
      playerId: 'black',
      index: miniGoCoordToIndex(4, 5),
    });
    expect(blackCapturesKo.ok).toBe(true);
    expect(blackCapturesKo.state.board[miniGoCoordToIndex(4, 4)]).toBeNull();
    expect(blackCapturesKo.state.lastCapturedIndices).toEqual([miniGoCoordToIndex(4, 4)]);

    // Immediate White recapture at (4,4) -> BLOCKED by Simple Ko!
    const illegalKoRecapture = applyMiniGoAction(blackCapturesKo.state, {
      type: 'PLACE_STONE',
      playerId: 'white',
      index: miniGoCoordToIndex(4, 4),
    });
    expect(illegalKoRecapture.ok).toBe(false);
    expect(illegalKoRecapture.error).toContain('Ko');

    // White plays a Ko threat elsewhere -> Black answers elsewhere -> NOW White can recapture Ko!
    const threat = applyMiniGoAction(blackCapturesKo.state, {
      type: 'PLACE_STONE',
      playerId: 'white',
      index: miniGoCoordToIndex(0, 0),
    });
    expect(threat.ok).toBe(true);
    const answer = applyMiniGoAction(threat.state, {
      type: 'PLACE_STONE',
      playerId: 'black',
      index: miniGoCoordToIndex(8, 8),
    });
    expect(answer.ok).toBe(true);
    const legalRecapture = applyMiniGoAction(answer.state, {
      type: 'PLACE_STONE',
      playerId: 'white',
      index: miniGoCoordToIndex(4, 4),
    });
    expect(legalRecapture.ok).toBe(true);
    expect(legalRecapture.state.board[miniGoCoordToIndex(4, 5)]).toBeNull();
  });

  it('completes game on double PASS with exact Chinese Area Scoring + 5.5 Komi, RESIGN, and REMATCH', () => {
    const base = createInitialMiniGoState(TWO_HUMANS);

    // Construct a clean split board: Black owns top-left 3x3 enclosed corner (stones on row 2 & col 2 -> 5 stones + 4 territory = 9)
    // White has 4 stones forming bottom-right corner -> 5 stones + 4 territory + 5.5 Komi = 14.5 -> White wins!
    const splitBoard = new Array<MiniGoStone>(81).fill(null);
    // Black wall sealing (0..1, 0..1) => 4 empty enclosed cells
    splitBoard[miniGoCoordToIndex(0, 2)] = 0;
    splitBoard[miniGoCoordToIndex(1, 2)] = 0;
    splitBoard[miniGoCoordToIndex(2, 2)] = 0;
    splitBoard[miniGoCoordToIndex(2, 1)] = 0;
    splitBoard[miniGoCoordToIndex(2, 0)] = 0;
    // White wall sealing (7..8, 7..8) => 4 empty enclosed cells
    splitBoard[miniGoCoordToIndex(8, 6)] = 1;
    splitBoard[miniGoCoordToIndex(7, 6)] = 1;
    splitBoard[miniGoCoordToIndex(6, 6)] = 1;
    splitBoard[miniGoCoordToIndex(6, 7)] = 1;
    splitBoard[miniGoCoordToIndex(6, 8)] = 1;

    const previewScore = computeMiniGoAreaScore(splitBoard, MINIGO_KOMI, MINIGO_BOARD_SIZE);
    expect(previewScore.blackStones).toBe(5);
    expect(previewScore.blackTerritory).toBe(4);
    expect(previewScore.blackTotal).toBe(9);
    expect(previewScore.whiteStones).toBe(5);
    expect(previewScore.whiteTerritory).toBe(4);
    expect(previewScore.whiteTotal).toBe(14.5);
    expect(previewScore.winnerSide).toBe(1);

    const ready = { ...base, board: splitBoard, currentPlayerIndex: 0 as const };
    const pass1 = applyMiniGoAction(ready, { type: 'PASS', playerId: 'black' });
    expect(pass1.ok).toBe(true);
    expect(pass1.state.phase).toBe('playing');
    expect(pass1.state.consecutivePasses).toBe(1);

    const pass2 = applyMiniGoAction(pass1.state, { type: 'PASS', playerId: 'white' });
    expect(pass2.ok).toBe(true);
    expect(pass2.state.phase).toBe('game_over');
    expect(pass2.state.winnerId).toBe('white');
    expect(pass2.state.finalScoring?.whiteTotal).toBe(14.5);
    expect(pass2.state.finalScoring?.blackTotal).toBe(9);

    // Rematch resets board & increments round
    const rematch = applyMiniGoAction(pass2.state, { type: 'REMATCH', playerId: 'black' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.board.every((c) => c === null)).toBe(true);
    expect(rematch.state.matchWins.white).toBe(1);

    // Resign test
    const resign = applyMiniGoAction(rematch.state, { type: 'RESIGN', playerId: 'black' });
    expect(resign.ok).toBe(true);
    expect(resign.state.phase).toBe('game_over');
    expect(resign.state.winnerId).toBe('white');
  });

  it('completes a full Bot-vs-Bot 9x9 match cleanly in <90 moves with exact O(1) bot parity', () => {
    let state = createInitialMiniGoState(TWO_BOTS);
    const t0 = performance.now();

    let steps = 0;
    while (state.phase === 'playing' && steps < 100) {
      const pending = getPendingMiniGoBotPlayerId(state);
      expect(pending).toBe(state.players[state.currentPlayerIndex].id);

      const action = getNextMiniGoBotAction(state);
      expect(action).not.toBeNull();
      const res = applyMiniGoAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps += 1;
    }
    const elapsedMs = performance.now() - t0;

    expect(state.phase).toBe('game_over');
    expect(getPendingMiniGoBotPlayerId(state)).toBeNull();
    expect(state.winnerId).not.toBeNull();
    expect(state.finalScoring).not.toBeNull();
    expect(steps).toBeLessThan(90);
    // Entire 9x9 Bot-vs-Bot match runs super fast (<250ms total)
    expect(elapsedMs).toBeLessThan(250);
  });
});
