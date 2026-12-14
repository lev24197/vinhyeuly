import { describe, expect, it } from 'vitest';
import {
  DEFAULT_XIANGQI_SETTINGS,
  XIANGQI_COLS,
  applyXiangqiAction,
  createInitialXiangqiState,
  getLegalXiangqiMoves,
  getNextXiangqiBotAction,
  type RngProvider,
  type XiangqiAction,
  type XiangqiPiece,
  type XiangqiPlayerInput,
  type XiangqiState,
} from '../xiangqi/index.js';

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

const RED: XiangqiPlayerInput = { id: 'r', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const BLK: XiangqiPlayerInput = { id: 'b', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };
const BOT_R: XiangqiPlayerInput = { id: 'br', name: 'Mèo Đỏ', avatarId: 'cat', color: '#E11D48', isBot: true };
const BOT_B: XiangqiPlayerInput = { id: 'bb', name: 'Cáo Đen', avatarId: 'fox', color: '#2563EB', isBot: true };

describe('Xiangqi (Cờ Tướng Việt Nam) Engine', () => {
  it('initializes standard 9x10 board with 44 Red opening moves and handles unknown action safely', () => {
    const state = createInitialXiangqiState([RED, BLK], undefined, createRng());
    expect(state.settings).toEqual(DEFAULT_XIANGQI_SETTINGS);
    expect(state.board).toHaveLength(90);
    expect(state.roundNumber).toBe(1);
    const redMoves = getLegalXiangqiMoves(state.board, 'r');
    expect(redMoves).toHaveLength(44);

    const bad = applyXiangqiAction(state, { type: 'unknown', playerId: 'r' } as unknown as XiangqiAction);
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe('Hành động không hợp lệ.');
  });

  it('enforces Cannon screen jump, Horse hobbling leg, Elephant blocked eye & river limit, Soldier crossing, and Flying General', () => {
    const base = createInitialXiangqiState([RED, BLK], undefined, createRng());

    // 1. Cannon screen jump capture: Red Cannon at (7,1) can jump over Black Cannon at (2,1)? No, Red Cannon (7,1) has Black Cannon (2,1) in front and Black Horse (0,1) behind it -> legal capture (7,1)->(0,1)!
    const cannonCapture = applyXiangqiAction(
      base,
      { type: 'move', playerId: 'r', fromRow: 7, fromCol: 1, toRow: 0, toCol: 1 },
      createRng()
    );
    expect(cannonCapture.ok).toBe(true);
    expect(cannonCapture.state.players[0].captured).toContain('horse');
    // Cannon cannot capture directly without a screen: (7,1)->(2,1) is illegal!
    const cannonNoScreen = applyXiangqiAction(
      base,
      { type: 'move', playerId: 'r', fromRow: 7, fromCol: 1, toRow: 2, toCol: 1 },
      createRng()
    );
    expect(cannonNoScreen.ok).toBe(false);

    // 2. Horse hobbling leg: place blocker at (8,1) right in front of Red Horse (9,1) -> cannot jump to (7,0) or (7,2)
    const hobbleBoard = new Array<XiangqiPiece | null>(90).fill(null);
    hobbleBoard[9 * XIANGQI_COLS + 4] = { type: 'general', side: 'r' };
    hobbleBoard[0 * XIANGQI_COLS + 3] = { type: 'general', side: 'b' };
    hobbleBoard[9 * XIANGQI_COLS + 1] = { type: 'horse', side: 'r' };
    hobbleBoard[8 * XIANGQI_COLS + 1] = { type: 'soldier', side: 'r' }; // blocks forward leg!
    const hobbleMoves = getLegalXiangqiMoves(hobbleBoard, 'r').filter(
      (m) => m.fromRow === 9 && m.fromCol === 1
    );
    expect(hobbleMoves.some((m) => m.toRow === 7)).toBe(false);
    expect(hobbleMoves.some((m) => m.toRow === 8 && m.toCol === 3)).toBe(true); // right leg unblocked!

    // 3. Elephant blocked eye & cannot cross river (row 5 -> row 3 forbidden)
    const eleBoard = new Array<XiangqiPiece | null>(90).fill(null);
    eleBoard[9 * XIANGQI_COLS + 4] = { type: 'general', side: 'r' };
    eleBoard[0 * XIANGQI_COLS + 3] = { type: 'general', side: 'b' };
    eleBoard[5 * XIANGQI_COLS + 4] = { type: 'elephant', side: 'r' };
    eleBoard[6 * XIANGQI_COLS + 3] = { type: 'soldier', side: 'r' }; // blocks bottom-left eye
    const eleMoves = getLegalXiangqiMoves(eleBoard, 'r').filter(
      (m) => m.fromRow === 5 && m.fromCol === 4
    );
    expect(eleMoves).toEqual([{ fromRow: 5, fromCol: 4, toRow: 7, toCol: 6, captured: undefined }]);

    // 4. Flying General prevention: Red Soldier at (5,4) between Red General (9,4) and Black General (0,4) cannot move sideways off col 4!
    const flyBoard = new Array<XiangqiPiece | null>(90).fill(null);
    flyBoard[9 * XIANGQI_COLS + 4] = { type: 'general', side: 'r' };
    flyBoard[0 * XIANGQI_COLS + 4] = { type: 'general', side: 'b' };
    flyBoard[4 * XIANGQI_COLS + 4] = { type: 'soldier', side: 'r' }; // crossed river, normally can move left/right
    const flyMoves = getLegalXiangqiMoves(flyBoard, 'r').filter(
      (m) => m.fromRow === 4 && m.fromCol === 4
    );
    // Moving sideways to (4,3) or (4,5) would expose Flying General -> MUST be illegal; only (3,4) stays on col 4!
    expect(flyMoves).toEqual([{ fromRow: 4, fromCol: 4, toRow: 3, toCol: 4, captured: undefined }]);
  });

  it('detects checkmate and runs a Bot-vs-Bot match cleanly with 0 stalls', () => {
    const rng = createRng();
    // Checkmate in 1: Red Chariot delivers back-rank mate with General facing support
    const mateBoard = new Array<XiangqiPiece | null>(90).fill(null);
    mateBoard[0 * XIANGQI_COLS + 4] = { type: 'general', side: 'b' };
    mateBoard[9 * XIANGQI_COLS + 5] = { type: 'general', side: 'r' };
    mateBoard[1 * XIANGQI_COLS + 0] = { type: 'chariot', side: 'r' }; // covers row 1
    mateBoard[2 * XIANGQI_COLS + 8] = { type: 'chariot', side: 'r' }; // moves to (0,8) -> checkmate!
    const mateState: XiangqiState = {
      ...createInitialXiangqiState([RED, BLK], undefined, rng),
      board: mateBoard,
    };
    const mated = applyXiangqiAction(
      mateState,
      { type: 'move', playerId: 'r', fromRow: 2, fromCol: 8, toRow: 0, toCol: 8 },
      rng
    );
    expect(mated.ok).toBe(true);
    expect(mated.state.phase).toBe('game_over');
    expect(mated.state.winnerId).toBe('r');

    // Bot-vs-Bot simulation
    let botState = createInitialXiangqiState([BOT_R, BOT_B], { botDepth: 2 }, rng);
    let steps = 0;
    while (botState.phase === 'playing' && steps < 90) {
      const action = getNextXiangqiBotAction(botState);
      expect(action).not.toBeNull();
      const res = applyXiangqiAction(botState, action!, rng);
      expect(res.ok, res.error).toBe(true);
      botState = res.state;
      steps++;
    }
    expect(steps).toBeGreaterThan(10);

    const next = applyXiangqiAction(botState, { type: 'next_round', playerId: 'br' }, rng);
    expect(next.ok).toBe(true);
    expect(next.state.roundNumber).toBe(2);
  });
});
