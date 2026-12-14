import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  type Connect4Action,
  type Connect4State,
} from './types.js';

const CENTER_ORDER = [3, 2, 4, 1, 5, 0, 6] as const;
const SEARCH_DEPTH = 5;
const WIN_SCORE = 100_000;

function hasWinAt(
  board: Int8Array,
  row: number,
  col: number,
  mark: number
): boolean {
  // Horizontal
  let count = 1;
  for (let c = col - 1; c >= 0 && board[row * 7 + c] === mark; c--) count++;
  for (let c = col + 1; c < 7 && board[row * 7 + c] === mark; c++) count++;
  if (count >= 4) return true;

  // Vertical
  count = 1;
  for (let r = row + 1; r < 6 && board[r * 7 + col] === mark; r++) count++;
  if (count >= 4) return true;

  // Diagonal down-right
  count = 1;
  for (let r = row - 1, c = col - 1; r >= 0 && c >= 0 && board[r * 7 + c] === mark; r--, c--) count++;
  for (let r = row + 1, c = col + 1; r < 6 && c < 7 && board[r * 7 + c] === mark; r++, c++) count++;
  if (count >= 4) return true;

  // Diagonal down-left
  count = 1;
  for (let r = row - 1, c = col + 1; r >= 0 && c < 7 && board[r * 7 + c] === mark; r--, c++) count++;
  for (let r = row + 1, c = col - 1; r < 6 && c >= 0 && board[r * 7 + c] === mark; r++, c--) count++;
  return count >= 4;
}

function scoreWindow(
  c0: number,
  c1: number,
  c2: number,
  c3: number,
  botMark: number,
  oppMark: number
): number {
  let botCount = 0;
  let oppCount = 0;
  let emptyCount = 0;

  if (c0 === botMark) botCount++;
  else if (c0 === oppMark) oppCount++;
  else emptyCount++;

  if (c1 === botMark) botCount++;
  else if (c1 === oppMark) oppCount++;
  else emptyCount++;

  if (c2 === botMark) botCount++;
  else if (c2 === oppMark) oppCount++;
  else emptyCount++;

  if (c3 === botMark) botCount++;
  else if (c3 === oppMark) oppCount++;
  else emptyCount++;

  if (botCount === 4) return 10_000;
  if (oppCount === 4) return -10_000;
  if (botCount === 3 && emptyCount === 1) return 18;
  if (botCount === 2 && emptyCount === 2) return 4;
  if (oppCount === 3 && emptyCount === 1) return -22;
  if (oppCount === 2 && emptyCount === 2) return -4;
  return 0;
}

function evaluateBoard(board: Int8Array, botMark: number, oppMark: number): number {
  let score = 0;

  // Center column dominance bonus
  for (let r = 0; r < 6; r++) {
    const center = board[r * 7 + 3];
    if (center === botMark) score += 5;
    else if (center === oppMark) score -= 5;

    const leftMid = board[r * 7 + 2];
    if (leftMid === botMark) score += 2;
    else if (leftMid === oppMark) score -= 2;

    const rightMid = board[r * 7 + 4];
    if (rightMid === botMark) score += 2;
    else if (rightMid === oppMark) score -= 2;
  }

  // Horizontal windows (6 * 4 = 24)
  for (let r = 0; r < 6; r++) {
    const rowOff = r * 7;
    for (let c = 0; c < 4; c++) {
      score += scoreWindow(
        board[rowOff + c],
        board[rowOff + c + 1],
        board[rowOff + c + 2],
        board[rowOff + c + 3],
        botMark,
        oppMark
      );
    }
  }

  // Vertical windows (7 * 3 = 21)
  for (let c = 0; c < 7; c++) {
    for (let r = 0; r < 3; r++) {
      score += scoreWindow(
        board[r * 7 + c],
        board[(r + 1) * 7 + c],
        board[(r + 2) * 7 + c],
        board[(r + 3) * 7 + c],
        botMark,
        oppMark
      );
    }
  }

  // Diagonal down-right windows (3 * 4 = 12)
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      score += scoreWindow(
        board[r * 7 + c],
        board[(r + 1) * 7 + c + 1],
        board[(r + 2) * 7 + c + 2],
        board[(r + 3) * 7 + c + 3],
        botMark,
        oppMark
      );
    }
  }

  // Diagonal down-left windows (3 * 4 = 12)
  for (let r = 0; r < 3; r++) {
    for (let c = 3; c < 7; c++) {
      score += scoreWindow(
        board[r * 7 + c],
        board[(r + 1) * 7 + c - 1],
        board[(r + 2) * 7 + c - 2],
        board[(r + 3) * 7 + c - 3],
        botMark,
        oppMark
      );
    }
  }

  return score;
}

function alphabeta(
  board: Int8Array,
  heights: Int8Array,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  botMark: number,
  oppMark: number,
  movesPlayed: number
): number {
  if (movesPlayed >= 42) return 0;
  if (depth === 0) return evaluateBoard(board, botMark, oppMark);

  if (maximizing) {
    let value = -Infinity;
    for (let i = 0; i < 7; i++) {
      const col = CENTER_ORDER[i];
      const row = heights[col];
      if (row < 0) continue;

      const idx = row * 7 + col;
      board[idx] = botMark;
      heights[col] = row - 1;

      let childScore: number;
      if (hasWinAt(board, row, col, botMark)) {
        childScore = WIN_SCORE + depth * 100;
      } else {
        childScore = alphabeta(
          board,
          heights,
          depth - 1,
          alpha,
          beta,
          false,
          botMark,
          oppMark,
          movesPlayed + 1
        );
      }

      board[idx] = 0;
      heights[col] = row;

      if (childScore > value) value = childScore;
      if (value > alpha) alpha = value;
      if (alpha >= beta) break;
    }
    return value;
  } else {
    let value = Infinity;
    for (let i = 0; i < 7; i++) {
      const col = CENTER_ORDER[i];
      const row = heights[col];
      if (row < 0) continue;

      const idx = row * 7 + col;
      board[idx] = oppMark;
      heights[col] = row - 1;

      let childScore: number;
      if (hasWinAt(board, row, col, oppMark)) {
        childScore = -WIN_SCORE - depth * 100;
      } else {
        childScore = alphabeta(
          board,
          heights,
          depth - 1,
          alpha,
          beta,
          true,
          botMark,
          oppMark,
          movesPlayed + 1
        );
      }

      board[idx] = 0;
      heights[col] = row;

      if (childScore < value) value = childScore;
      if (value < beta) beta = value;
      if (alpha >= beta) break;
    }
    return value;
  }
}

/**
 * Strong, fast (<15ms/move) Connect 4 Bot AI using Depth-5 Alpha-Beta Minimax
 * with center-column move ordering, instant win/block checks, and threat scoring.
 */
export function getNextConnect4BotAction(state: Connect4State): Connect4Action | null {
  if (state.phase !== 'playing') return null;
  if (state.cols !== CONNECT4_COLS || state.rows !== CONNECT4_ROWS) return null;

  const actor = state.players[state.currentPlayerIndex];
  if (!actor || !actor.isBot) return null;

  const board = new Int8Array(42);
  for (let i = 0; i < 42; i++) {
    board[i] = state.board[i] ?? 0;
  }

  // Precompute drop row for each column (5 = empty column, -1 = full)
  const heights = new Int8Array(7);
  let validCount = 0;
  for (let c = 0; c < 7; c++) {
    let r = 5;
    while (r >= 0 && board[r * 7 + c] !== 0) r--;
    heights[c] = r;
    if (r >= 0) validCount++;
  }
  if (validCount === 0) return null;

  const botMark = actor.mark;
  const oppMark = botMark === 1 ? 2 : 1;

  // Fast opening move: take center column (or slight deterministic variation by round)
  if (state.moveCount === 0) {
    const openingCols = [3, 3, 2, 4];
    const col = openingCols[(state.round - 1) % openingCols.length];
    if (heights[col] >= 0) {
      return { type: 'DROP_DISC', playerId: actor.id, col };
    }
  }

  // 1. Take immediate winning move right away
  for (let i = 0; i < 7; i++) {
    const col = CENTER_ORDER[i];
    const row = heights[col];
    if (row < 0) continue;
    board[row * 7 + col] = botMark;
    const wins = hasWinAt(board, row, col, botMark);
    board[row * 7 + col] = 0;
    if (wins) {
      return { type: 'DROP_DISC', playerId: actor.id, col };
    }
  }

  // 2. Block immediate opponent winning threat right away
  for (let i = 0; i < 7; i++) {
    const col = CENTER_ORDER[i];
    const row = heights[col];
    if (row < 0) continue;
    board[row * 7 + col] = oppMark;
    const oppWins = hasWinAt(board, row, col, oppMark);
    board[row * 7 + col] = 0;
    if (oppWins) {
      return { type: 'DROP_DISC', playerId: actor.id, col };
    }
  }

  // 3. Depth-5 Alpha-Beta Minimax search
  let bestCol: number = CENTER_ORDER.find((c) => heights[c] >= 0) ?? 3;
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  for (let i = 0; i < 7; i++) {
    const col = CENTER_ORDER[i];
    const row = heights[col];
    if (row < 0) continue;

    const idx = row * 7 + col;
    board[idx] = botMark;
    heights[col] = row - 1;

    const score = alphabeta(
      board,
      heights,
      SEARCH_DEPTH - 1,
      alpha,
      beta,
      false,
      botMark,
      oppMark,
      state.moveCount + 1
    );

    board[idx] = 0;
    heights[col] = row;

    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
    if (score > alpha) alpha = score;
  }

  return { type: 'DROP_DISC', playerId: actor.id, col: bestCol };
}
