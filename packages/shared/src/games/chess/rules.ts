import type {
  ChessCastlingRights,
  ChessColor,
  ChessCoord,
  ChessLegalMove,
  ChessPiece,
  ChessPieceType,
  ChessPromotionPiece,
} from './types.js';

export const CHESS_PROMOTIONS: readonly ChessPromotionPiece[] = ['q', 'r', 'b', 'n'];

export function createInitialChessBoard(): Array<ChessPiece | null> {
  const board = new Array<ChessPiece | null>(64).fill(null);
  const backRank: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

  for (let c = 0; c < 8; c++) {
    board[0 * 8 + c] = { type: backRank[c], color: 'b' };
    board[1 * 8 + c] = { type: 'p', color: 'b' };
    board[6 * 8 + c] = { type: 'p', color: 'w' };
    board[7 * 8 + c] = { type: backRank[c], color: 'w' };
  }
  return board;
}

export function oppositeChessColor(color: ChessColor): ChessColor {
  return color === 'w' ? 'b' : 'w';
}

export function isChessInBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function findChessKing(
  board: ReadonlyArray<ChessPiece | null>,
  color: ChessColor
): ChessCoord | null {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.type === 'k' && p.color === color) {
      return { row: Math.floor(i / 8), col: i % 8 };
    }
  }
  return null;
}

const KNIGHT_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];

const BISHOP_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 1], [1, -1], [1, 1],
];

const ROOK_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
];

const KING_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

/**
 * Checks whether square `(row, col)` is attacked by any piece of `byColor`.
 */
export function isSquareAttacked(
  board: ReadonlyArray<ChessPiece | null>,
  row: number,
  col: number,
  byColor: ChessColor
): boolean {
  // Pawn attacks (a white pawn attacks upward from row+1; a black pawn attacks downward from row-1)
  const pawnSrcRow = byColor === 'w' ? row + 1 : row - 1;
  if (pawnSrcRow >= 0 && pawnSrcRow < 8) {
    for (const dc of [-1, 1]) {
      const pc = col + dc;
      if (pc >= 0 && pc < 8) {
        const p = board[pawnSrcRow * 8 + pc];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
    }
  }

  // Knight attacks
  for (const [dr, dc] of KNIGHT_OFFSETS) {
    const nr = row + dr;
    const nc = col + dc;
    if (isChessInBounds(nr, nc)) {
      const p = board[nr * 8 + nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (const [dr, dc] of KING_DIRS) {
    const nr = row + dr;
    const nc = col + dc;
    if (isChessInBounds(nr, nc)) {
      const p = board[nr * 8 + nc];
      if (p && p.color === byColor && p.type === 'k') return true;
    }
  }

  // Bishop / Queen diagonals
  for (const [dr, dc] of BISHOP_DIRS) {
    let nr = row + dr;
    let nc = col + dc;
    while (isChessInBounds(nr, nc)) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Rook / Queen orthogonals
  for (const [dr, dc] of ROOK_DIRS) {
    let nr = row + dr;
    let nc = col + dc;
    while (isChessInBounds(nr, nc)) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(
  board: ReadonlyArray<ChessPiece | null>,
  color: ChessColor
): boolean {
  const king = findChessKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.row, king.col, oppositeChessColor(color));
}

export interface AppliedChessBoardStep {
  board: Array<ChessPiece | null>;
  castling: ChessCastlingRights;
  enPassantTarget: ChessCoord | null;
  captured: ChessPieceType | undefined;
}

/**
 * Purely applies a move onto a fresh board copy, updating castling rights & en passant target.
 */
export function applyChessMoveOnBoard(
  board: ReadonlyArray<ChessPiece | null>,
  castling: ChessCastlingRights,
  move: ChessLegalMove
): AppliedChessBoardStep {
  const next = board.map((p) => (p ? { ...p } : null));
  const nextCastling: ChessCastlingRights = { ...castling };
  const moving = next[move.fromRow * 8 + move.fromCol]!;
  let captured = next[move.toRow * 8 + move.toCol]?.type;

  // Move piece
  next[move.fromRow * 8 + move.fromCol] = null;
  next[move.toRow * 8 + move.toCol] = {
    type: move.promotion ?? moving.type,
    color: moving.color,
  };

  // En passant capture removes the opponent pawn on the passed square
  if (move.isEnPassant) {
    next[move.fromRow * 8 + move.toCol] = null;
    captured = 'p';
  }

  // Castling moves the companion rook
  if (move.isCastle === 'K') {
    const r = move.fromRow;
    next[r * 8 + 5] = next[r * 8 + 7];
    next[r * 8 + 7] = null;
  } else if (move.isCastle === 'Q') {
    const r = move.fromRow;
    next[r * 8 + 3] = next[r * 8 + 0];
    next[r * 8 + 0] = null;
  }

  // Update castling rights when King or Rooks move or corner Rooks are captured
  if (moving.type === 'k') {
    if (moving.color === 'w') {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (move.fromRow === 7 && move.fromCol === 0) nextCastling.wQ = false;
  if (move.fromRow === 7 && move.fromCol === 7) nextCastling.wK = false;
  if (move.fromRow === 0 && move.fromCol === 0) nextCastling.bQ = false;
  if (move.fromRow === 0 && move.fromCol === 7) nextCastling.bK = false;
  if (move.toRow === 7 && move.toCol === 0) nextCastling.wQ = false;
  if (move.toRow === 7 && move.toCol === 7) nextCastling.wK = false;
  if (move.toRow === 0 && move.toCol === 0) nextCastling.bQ = false;
  if (move.toRow === 0 && move.toCol === 7) nextCastling.bK = false;

  // En passant target square on double pawn push
  let enPassantTarget: ChessCoord | null = null;
  if (moving.type === 'p' && Math.abs(move.toRow - move.fromRow) === 2) {
    enPassantTarget = {
      row: (move.fromRow + move.toRow) / 2,
      col: move.fromCol,
    };
  }

  return { board: next, castling: nextCastling, enPassantTarget, captured };
}

/**
 * Generates ALL strictly legal FIDE chess moves for `color`.
 */
export function getLegalChessMoves(
  board: ReadonlyArray<ChessPiece | null>,
  color: ChessColor,
  castling: ChessCastlingRights,
  enPassantTarget: ChessCoord | null
): ChessLegalMove[] {
  const pseudo: ChessLegalMove[] = [];
  const enemy = oppositeChessColor(color);
  const pawnDir = color === 'w' ? -1 : 1;
  const pawnStartRow = color === 'w' ? 6 : 1;
  const promoRow = color === 'w' ? 0 : 7;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r * 8 + c];
      if (!piece || piece.color !== color) continue;

      switch (piece.type) {
        case 'p': {
          const oneR = r + pawnDir;
          if (isChessInBounds(oneR, c) && !board[oneR * 8 + c]) {
            if (oneR === promoRow) {
              for (const promo of CHESS_PROMOTIONS) {
                pseudo.push({ fromRow: r, fromCol: c, toRow: oneR, toCol: c, promotion: promo });
              }
            } else {
              pseudo.push({ fromRow: r, fromCol: c, toRow: oneR, toCol: c });
              const twoR = r + pawnDir * 2;
              if (r === pawnStartRow && !board[twoR * 8 + c]) {
                pseudo.push({ fromRow: r, fromCol: c, toRow: twoR, toCol: c });
              }
            }
          }

          // Diagonal captures & en passant
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (!isChessInBounds(oneR, nc)) continue;
            const target = board[oneR * 8 + nc];
            if (target && target.color === enemy) {
              if (oneR === promoRow) {
                for (const promo of CHESS_PROMOTIONS) {
                  pseudo.push({
                    fromRow: r,
                    fromCol: c,
                    toRow: oneR,
                    toCol: nc,
                    promotion: promo,
                    captured: target.type,
                  });
                }
              } else {
                pseudo.push({
                  fromRow: r,
                  fromCol: c,
                  toRow: oneR,
                  toCol: nc,
                  captured: target.type,
                });
              }
            } else if (
              enPassantTarget &&
              enPassantTarget.row === oneR &&
              enPassantTarget.col === nc
            ) {
              const adjPawn = board[r * 8 + nc];
              if (adjPawn && adjPawn.color === enemy && adjPawn.type === 'p') {
                pseudo.push({
                  fromRow: r,
                  fromCol: c,
                  toRow: oneR,
                  toCol: nc,
                  isEnPassant: true,
                  captured: 'p',
                });
              }
            }
          }
          break;
        }

        case 'n': {
          for (const [dr, dc] of KNIGHT_OFFSETS) {
            const nr = r + dr;
            const nc = c + dc;
            if (!isChessInBounds(nr, nc)) continue;
            const target = board[nr * 8 + nc];
            if (!target || target.color === enemy) {
              pseudo.push({
                fromRow: r,
                fromCol: c,
                toRow: nr,
                toCol: nc,
                captured: target?.type,
              });
            }
          }
          break;
        }

        case 'b':
        case 'r':
        case 'q': {
          const dirs =
            piece.type === 'b'
              ? BISHOP_DIRS
              : piece.type === 'r'
                ? ROOK_DIRS
                : [...BISHOP_DIRS, ...ROOK_DIRS];
          for (const [dr, dc] of dirs) {
            let nr = r + dr;
            let nc = c + dc;
            while (isChessInBounds(nr, nc)) {
              const target = board[nr * 8 + nc];
              if (!target) {
                pseudo.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
              } else {
                if (target.color === enemy) {
                  pseudo.push({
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

        case 'k': {
          for (const [dr, dc] of KING_DIRS) {
            const nr = r + dr;
            const nc = c + dc;
            if (!isChessInBounds(nr, nc)) continue;
            const target = board[nr * 8 + nc];
            if (!target || target.color === enemy) {
              pseudo.push({
                fromRow: r,
                fromCol: c,
                toRow: nr,
                toCol: nc,
                captured: target?.type,
              });
            }
          }

          // Castling (King must not be in check, pass through check, or land in check)
          const homeRow = color === 'w' ? 7 : 0;
          if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
            const canK = color === 'w' ? castling.wK : castling.bK;
            const canQ = color === 'w' ? castling.wQ : castling.bQ;

            if (
              canK &&
              !board[homeRow * 8 + 5] &&
              !board[homeRow * 8 + 6] &&
              board[homeRow * 8 + 7]?.type === 'r' &&
              board[homeRow * 8 + 7]?.color === color &&
              !isSquareAttacked(board, homeRow, 5, enemy) &&
              !isSquareAttacked(board, homeRow, 6, enemy)
            ) {
              pseudo.push({
                fromRow: homeRow,
                fromCol: 4,
                toRow: homeRow,
                toCol: 6,
                isCastle: 'K',
              });
            }

            if (
              canQ &&
              !board[homeRow * 8 + 3] &&
              !board[homeRow * 8 + 2] &&
              !board[homeRow * 8 + 1] &&
              board[homeRow * 8 + 0]?.type === 'r' &&
              board[homeRow * 8 + 0]?.color === color &&
              !isSquareAttacked(board, homeRow, 3, enemy) &&
              !isSquareAttacked(board, homeRow, 2, enemy)
            ) {
              pseudo.push({
                fromRow: homeRow,
                fromCol: 4,
                toRow: homeRow,
                toCol: 2,
                isCastle: 'Q',
              });
            }
          }
          break;
        }
      }
    }
  }

  // Strictly filter out moves leaving own King in check
  const legal: ChessLegalMove[] = [];
  for (const mv of pseudo) {
    const applied = applyChessMoveOnBoard(board, castling, mv);
    if (!isKingInCheck(applied.board, color)) {
      legal.push(mv);
    }
  }
  return legal;
}

export function isInsufficientMaterial(board: ReadonlyArray<ChessPiece | null>): boolean {
  const minors: Array<{ type: ChessPieceType; color: ChessColor; squareColor: number }> = [];

  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p.type === 'k') continue;
    if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false;
    const r = Math.floor(i / 8);
    const c = i % 8;
    minors.push({ type: p.type, color: p.color, squareColor: (r + c) % 2 });
  }

  if (minors.length <= 1) return true; // K vs K, K+N vs K, K+B vs K
  if (
    minors.length === 2 &&
    minors[0].type === 'b' &&
    minors[1].type === 'b' &&
    minors[0].color !== minors[1].color &&
    minors[0].squareColor === minors[1].squareColor
  ) {
    return true; // K+B vs K+B on same square color
  }
  return false;
}

export function formatChessSquare(row: number, col: number): string {
  return `${String.fromCharCode(97 + col)}${8 - row}`;
}

export function formatChessNotation(piece: ChessPieceType, move: ChessLegalMove): string {
  if (move.isCastle === 'K') return 'O-O';
  if (move.isCastle === 'Q') return 'O-O-O';
  const prefix = piece === 'p' ? '' : piece.toUpperCase();
  const sep = move.captured ? 'x' : '-';
  const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
  return `${prefix}${formatChessSquare(move.fromRow, move.fromCol)}${sep}${formatChessSquare(move.toRow, move.toCol)}${promo}`;
}
