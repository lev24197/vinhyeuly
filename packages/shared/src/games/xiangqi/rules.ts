import type {
  XiangqiMove,
  XiangqiPiece,
  XiangqiPieceType,
  XiangqiSide,
} from './types.js';

export const XIANGQI_ROWS = 10;
export const XIANGQI_COLS = 9;

export const XIANGQI_PIECE_LABELS: Record<
  XiangqiSide,
  Record<XiangqiPieceType, { han: string; viet: string }>
> = {
  r: {
    general: { han: '帥', viet: 'Tướng' },
    advisor: { han: '仕', viet: 'Sĩ' },
    elephant: { han: '相', viet: 'Tượng' },
    horse: { han: '傌', viet: 'Mã' },
    chariot: { han: '俥', viet: 'Xe' },
    cannon: { han: '炮', viet: 'Pháo' },
    soldier: { han: '兵', viet: 'Tốt' },
  },
  b: {
    general: { han: '將', viet: 'Tướng' },
    advisor: { han: '士', viet: 'Sĩ' },
    elephant: { han: '象', viet: 'Tượng' },
    horse: { han: '馬', viet: 'Mã' },
    chariot: { han: '車', viet: 'Xe' },
    cannon: { han: '砲', viet: 'Pháo' },
    soldier: { han: '卒', viet: 'Tốt' },
  },
};

export function createInitialXiangqiBoard(): Array<XiangqiPiece | null> {
  const b = new Array<XiangqiPiece | null>(XIANGQI_ROWS * XIANGQI_COLS).fill(null);
  const put = (r: number, c: number, type: XiangqiPieceType, side: XiangqiSide) => {
    b[r * XIANGQI_COLS + c] = { type, side };
  };

  const backRank: XiangqiPieceType[] = [
    'chariot', 'horse', 'elephant', 'advisor', 'general', 'advisor', 'elephant', 'horse', 'chariot',
  ];
  for (let c = 0; c < 9; c++) {
    put(0, c, backRank[c], 'b');
    put(9, c, backRank[c], 'r');
  }
  // Cannons
  put(2, 1, 'cannon', 'b');
  put(2, 7, 'cannon', 'b');
  put(7, 1, 'cannon', 'r');
  put(7, 7, 'cannon', 'r');
  // Soldiers
  for (const c of [0, 2, 4, 6, 8]) {
    put(3, c, 'soldier', 'b');
    put(6, c, 'soldier', 'r');
  }
  return b;
}

export function oppositeXiangqiSide(side: XiangqiSide): XiangqiSide {
  return side === 'r' ? 'b' : 'r';
}

export function isXiangqiInBounds(r: number, c: number): boolean {
  return r >= 0 && r < XIANGQI_ROWS && c >= 0 && c < XIANGQI_COLS;
}

export function isInPalace(r: number, c: number, side: XiangqiSide): boolean {
  if (c < 3 || c > 5) return false;
  return side === 'r' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

export function hasCrossedRiver(r: number, side: XiangqiSide): boolean {
  return side === 'r' ? r <= 4 : r >= 5;
}

export function findGeneral(
  board: ReadonlyArray<XiangqiPiece | null>,
  side: XiangqiSide
): { row: number; col: number } | null {
  const rStart = side === 'r' ? 7 : 0;
  const rEnd = side === 'r' ? 9 : 2;
  for (let r = rStart; r <= rEnd; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r * XIANGQI_COLS + c];
      if (p && p.side === side && p.type === 'general') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

/**
 * Checks the authentic Xiangqi Flying General (Lộ mặt Tướng) rule:
 * both Generals on the same column with zero intervening pieces.
 */
export function areGeneralsFacing(board: ReadonlyArray<XiangqiPiece | null>): boolean {
  const red = findGeneral(board, 'r');
  const black = findGeneral(board, 'b');
  if (!red || !black || red.col !== black.col) return false;
  for (let r = black.row + 1; r < red.row; r++) {
    if (board[r * XIANGQI_COLS + red.col] !== null) return false;
  }
  return true;
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
];

const DIAG_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 1], [1, -1], [1, 1],
];

const HORSE_STEPS: ReadonlyArray<{ legR: number; legC: number; dr: number; dc: number }> = [
  { legR: -1, legC: 0, dr: -2, dc: -1 },
  { legR: -1, legC: 0, dr: -2, dc: 1 },
  { legR: 1, legC: 0, dr: 2, dc: -1 },
  { legR: 1, legC: 0, dr: 2, dc: 1 },
  { legR: 0, legC: -1, dr: -1, dc: -2 },
  { legR: 0, legC: -1, dr: 1, dc: -2 },
  { legR: 0, legC: 1, dr: -1, dc: 2 },
  { legR: 0, legC: 1, dr: 1, dc: 2 },
];

export function generatePseudoXiangqiMoves(
  board: ReadonlyArray<XiangqiPiece | null>,
  side: XiangqiSide
): XiangqiMove[] {
  const moves: XiangqiMove[] = [];
  const enemy = oppositeXiangqiSide(side);

  for (let r = 0; r < XIANGQI_ROWS; r++) {
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const piece = board[r * XIANGQI_COLS + c];
      if (!piece || piece.side !== side) continue;

      switch (piece.type) {
        case 'general': {
          for (const [dr, dc] of ORTHO_DIRS) {
            const nr = r + dr;
            const nc = c + dc;
            if (!isInPalace(nr, nc, side)) continue;
            const target = board[nr * XIANGQI_COLS + nc];
            if (!target || target.side === enemy) {
              moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, captured: target?.type });
            }
          }
          break;
        }

        case 'advisor': {
          for (const [dr, dc] of DIAG_DIRS) {
            const nr = r + dr;
            const nc = c + dc;
            if (!isInPalace(nr, nc, side)) continue;
            const target = board[nr * XIANGQI_COLS + nc];
            if (!target || target.side === enemy) {
              moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, captured: target?.type });
            }
          }
          break;
        }

        case 'elephant': {
          for (const [dr, dc] of DIAG_DIRS) {
            const eyeR = r + dr;
            const eyeC = c + dc;
            const nr = r + dr * 2;
            const nc = c + dc * 2;
            if (!isXiangqiInBounds(nr, nc)) continue;
            // Elephant cannot cross the river!
            if (hasCrossedRiver(nr, side)) continue;
            // Blocked elephant eye!
            if (board[eyeR * XIANGQI_COLS + eyeC] !== null) continue;
            const target = board[nr * XIANGQI_COLS + nc];
            if (!target || target.side === enemy) {
              moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, captured: target?.type });
            }
          }
          break;
        }

        case 'horse': {
          for (const step of HORSE_STEPS) {
            const lr = r + step.legR;
            const lc = c + step.legC;
            const nr = r + step.dr;
            const nc = c + step.dc;
            if (!isXiangqiInBounds(nr, nc)) continue;
            // Hobbling horse leg check (cản chân Mã)
            if (board[lr * XIANGQI_COLS + lc] !== null) continue;
            const target = board[nr * XIANGQI_COLS + nc];
            if (!target || target.side === enemy) {
              moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, captured: target?.type });
            }
          }
          break;
        }

        case 'chariot': {
          for (const [dr, dc] of ORTHO_DIRS) {
            let nr = r + dr;
            let nc = c + dc;
            while (isXiangqiInBounds(nr, nc)) {
              const target = board[nr * XIANGQI_COLS + nc];
              if (!target) {
                moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
              } else {
                if (target.side === enemy) {
                  moves.push({
                    fromRow: r,
                    fromCol: c,
                    toRow: nr,
                    toCol: nc,
                    captured: target.type,
                  });
                }
                break;
              }
              nr += dr;
              nc += dc;
            }
          }
          break;
        }

        case 'cannon': {
          for (const [dr, dc] of ORTHO_DIRS) {
            let nr = r + dr;
            let nc = c + dc;
            let jumped = false;
            while (isXiangqiInBounds(nr, nc)) {
              const target = board[nr * XIANGQI_COLS + nc];
              if (!jumped) {
                if (!target) {
                  moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
                } else {
                  jumped = true; // Found screen piece (ngòi Pháo)
                }
              } else if (target) {
                if (target.side === enemy) {
                  moves.push({
                    fromRow: r,
                    fromCol: c,
                    toRow: nr,
                    toCol: nc,
                    captured: target.type,
                  });
                }
                break;
              }
              nr += dr;
              nc += dc;
            }
          }
          break;
        }

        case 'soldier': {
          const forward = side === 'r' ? -1 : 1;
          const candidates: Array<[number, number]> = [[r + forward, c]];
          if (hasCrossedRiver(r, side)) {
            candidates.push([r, c - 1], [r, c + 1]);
          }
          for (const [nr, nc] of candidates) {
            if (!isXiangqiInBounds(nr, nc)) continue;
            const target = board[nr * XIANGQI_COLS + nc];
            if (!target || target.side === enemy) {
              moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, captured: target?.type });
            }
          }
          break;
        }
      }
    }
  }

  return moves;
}

export function applyXiangqiMoveOnBoard(
  board: ReadonlyArray<XiangqiPiece | null>,
  move: XiangqiMove
): Array<XiangqiPiece | null> {
  const next = board.map((p) => (p ? { ...p } : null));
  next[move.toRow * XIANGQI_COLS + move.toCol] = next[move.fromRow * XIANGQI_COLS + move.fromCol];
  next[move.fromRow * XIANGQI_COLS + move.fromCol] = null;
  return next;
}

export function isGeneralInCheck(
  board: ReadonlyArray<XiangqiPiece | null>,
  side: XiangqiSide
): boolean {
  if (areGeneralsFacing(board)) return true;
  const gen = findGeneral(board, side);
  if (!gen) return true;
  const enemy = oppositeXiangqiSide(side);
  const enemyMoves = generatePseudoXiangqiMoves(board, enemy);
  return enemyMoves.some((m) => m.toRow === gen.row && m.toCol === gen.col);
}

export function getLegalXiangqiMoves(
  board: ReadonlyArray<XiangqiPiece | null>,
  side: XiangqiSide
): XiangqiMove[] {
  const pseudo = generatePseudoXiangqiMoves(board, side);
  const legal: XiangqiMove[] = [];
  for (const mv of pseudo) {
    const nextBoard = applyXiangqiMoveOnBoard(board, mv);
    if (!areGeneralsFacing(nextBoard) && !isGeneralInCheck(nextBoard, side)) {
      legal.push(mv);
    }
  }
  return legal;
}
