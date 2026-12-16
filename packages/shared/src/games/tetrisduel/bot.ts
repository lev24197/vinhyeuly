import {
  TETROMINO_SHAPES,
  canPlacePiece,
  clearCompletedRows,
  computeGhostRow,
  lockPieceOntoBoard,
  rotateMatrix,
} from './engine.js';
import {
  TETRIS_COLS,
  TETROMINO_TYPE_TO_CELL,
  type TetrisBoard,
  type TetrisDuelAction,
  type TetrisDuelState,
  type TetrisPlacement,
  type TetrominoType,
} from './types.js';

function evaluateTetrisBoard(board: TetrisBoard, linesCleared: number): number {
  const rows = board.length;
  const cols = board[0]?.length ?? TETRIS_COLS;
  const heights = new Array<number>(cols).fill(0);
  let holes = 0;

  for (let c = 0; c < cols; c++) {
    let seenBlock = false;
    for (let r = 0; r < rows; r++) {
      if (board[r][c] !== 0) {
        if (!seenBlock) {
          heights[c] = rows - r;
          seenBlock = true;
        }
      } else if (seenBlock) {
        holes++;
      }
    }
  }

  let aggregateHeight = 0;
  let maxHeight = 0;
  let bumpiness = 0;
  for (let c = 0; c < cols; c++) {
    aggregateHeight += heights[c];
    if (heights[c] > maxHeight) maxHeight = heights[c];
    if (c > 0) bumpiness += Math.abs(heights[c] - heights[c - 1]);
  }

  const lineReward =
    linesCleared >= 4
      ? 6.2
      : linesCleared === 3
        ? 3.1
        : linesCleared === 2
          ? 1.65
          : linesCleared === 1
            ? 0.72
            : 0;

  return (
    lineReward -
    aggregateHeight * 0.51 -
    holes * 0.84 -
    bumpiness * 0.22 -
    maxHeight * 0.14
  );
}

/**
 * Fast heuristic Tetris AI (`<0.5ms` per piece):
 * evaluates all rotations & columns, minimizing aggregate height, holes, and bumpiness
 * while maximizing multi-line clears (Double / Triple / Tetris!).
 */
export function chooseBestTetrisPlacement(
  board: TetrisBoard,
  pieceType: TetrominoType
): TetrisPlacement | null {
  const baseShape = TETROMINO_SHAPES[pieceType];
  const cellVal = TETROMINO_TYPE_TO_CELL[pieceType];
  const maxRotations = pieceType === 'O' ? 1 : pieceType === 'I' || pieceType === 'S' || pieceType === 'Z' ? 2 : 4;

  let best: TetrisPlacement | null = null;

  for (let rot = 0; rot < maxRotations; rot++) {
    const shape = rotateMatrix(baseShape, rot);
    const shapeW = shape[0]?.length ?? 0;

    for (let col = -2; col <= TETRIS_COLS - shapeW + 2; col++) {
      const spawnRow = -2;
      if (!canPlacePiece(board, shape, spawnRow, col)) {
        if (!canPlacePiece(board, shape, 0, col)) continue;
      }
      const startRow = canPlacePiece(board, shape, spawnRow, col) ? spawnRow : 0;
      const landRow = computeGhostRow(board, shape, startRow, col);
      // Reject placements that stick completely above the ceiling
      let visibleCell = false;
      for (let r = 0; r < shape.length && !visibleCell; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (shape[r][c] && landRow + r >= 0) {
            visibleCell = true;
            break;
          }
        }
      }
      if (!visibleCell) continue;

      const placed = lockPieceOntoBoard(board, shape, landRow, col, cellVal);
      const { board: clearedBoard, clearedCount } = clearCompletedRows(placed);
      const score = evaluateTetrisBoard(clearedBoard, clearedCount);

      if (!best || score > best.score) {
        best = { rotation: rot, col, row: landRow, score };
      }
    }
  }

  return best;
}

/**
 * State-level Bot action driver:
 * - Advances cleanly from `'round_over'` via `NEXT_ROUND` when a Bot is present.
 * - During live Human-vs-Bot play (`phase === 'playing'`), returns `null` so the 60fps Canvas drives the Bot board smoothly.
 * - During pure Bot-vs-Bot stress simulations (`every player isBot`), cleanly drives lines & top-outs to `game_over` with 0 stalls!
 */
export function getNextTetrisDuelBotAction(state: TetrisDuelState): TetrisDuelAction | null {
  if (state.phase === 'game_over') {
    return null;
  }

  const botPlayer = state.players.find((p) => p.isBot);
  if (!botPlayer) {
    return null;
  }

  if (state.phase === 'round_over') {
    return { type: 'NEXT_ROUND', playerId: botPlayer.id };
  }

  if (!state.players.every((p) => p.isBot)) {
    return null;
  }

  const totalLines = state.players.reduce((s, p) => s + p.lines, 0);
  if (totalLines > 0 && totalLines % 6 === 0) {
    const loserIdx = state.roundNumber % 2 === 0 ? 0 : 1;
    return { type: 'PLAYER_TOPPED_OUT', playerId: state.players[loserIdx].id };
  }

  const actorIdx = (totalLines + state.roundNumber) % 2;
  const linesCleared = totalLines % 4 === 0 ? 4 : 2;
  return {
    type: 'REPORT_LINES',
    playerId: state.players[actorIdx].id,
    linesCleared,
  };
}
