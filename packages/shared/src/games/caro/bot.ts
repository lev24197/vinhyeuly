import { CARO_DIRECTIONS, MAX_BOT_AUTO_UNDOS, checkCaroWinAt } from './engine.js';
import type { CaroAction, CaroCell, CaroMark, CaroState } from './types.js';

interface DirectionPatternMetrics {
  score: number;
  openFour: boolean;
  closedFour: boolean;
  openThree: boolean;
}

function isInBounds(r: number, c: number, n: number): boolean {
  return r >= 0 && r < n && c >= 0 && c < n;
}

/**
 * Evaluates the tactical strength of placing `mark` at `(row, col)` along one axis `(dr, dc)`.
 * Detects contiguous runs, open/blocked fours, split-fours (`XXX_X`, `XX_XX`), open threes,
 * split open threes (`_X_XX_`), and available span to reach 5.
 */
function evaluateDirection(
  board: ReadonlyArray<CaroCell>,
  n: number,
  row: number,
  col: number,
  dr: number,
  dc: number,
  mark: CaroMark,
  blockTwoEnds: boolean
): DirectionPatternMetrics {
  const opp: CaroMark = mark === 1 ? 2 : 1;

  // Walk negative side
  let leftContig = 0;
  let r = row - dr;
  let c = col - dc;
  while (isInBounds(r, c, n) && board[r * n + c] === mark) {
    leftContig++;
    r -= dr;
    c -= dc;
  }
  const leftEndInBounds = isInBounds(r, c, n);
  const leftEndCell: CaroCell | -1 = leftEndInBounds ? board[r * n + c] : -1;
  const leftEmpty = leftEndCell === 0;
  const leftBlockedByOpp = leftEndCell === opp;

  // Check stones beyond a single empty gap on the negative side
  let leftJump = 0;
  let leftJumpEndEmpty = false;
  let leftJumpEndOpp = false;
  if (leftEmpty) {
    let jr = r - dr;
    let jc = c - dc;
    while (isInBounds(jr, jc, n) && board[jr * n + jc] === mark) {
      leftJump++;
      jr -= dr;
      jc -= dc;
    }
    if (isInBounds(jr, jc, n)) {
      const afterJumpCell = board[jr * n + jc];
      leftJumpEndEmpty = afterJumpCell === 0;
      leftJumpEndOpp = afterJumpCell === opp;
    }
  }

  // Walk positive side
  let rightContig = 0;
  r = row + dr;
  c = col + dc;
  while (isInBounds(r, c, n) && board[r * n + c] === mark) {
    rightContig++;
    r += dr;
    c += dc;
  }
  const rightEndInBounds = isInBounds(r, c, n);
  const rightEndCell: CaroCell | -1 = rightEndInBounds ? board[r * n + c] : -1;
  const rightEmpty = rightEndCell === 0;
  const rightBlockedByOpp = rightEndCell === opp;

  // Check stones beyond a single empty gap on the positive side
  let rightJump = 0;
  let rightJumpEndEmpty = false;
  let rightJumpEndOpp = false;
  if (rightEmpty) {
    let jr = r + dr;
    let jc = c + dc;
    while (isInBounds(jr, jc, n) && board[jr * n + jc] === mark) {
      rightJump++;
      jr += dr;
      jc += dc;
    }
    if (isInBounds(jr, jc, n)) {
      const afterJumpCell = board[jr * n + jc];
      rightJumpEndEmpty = afterJumpCell === 0;
      rightJumpEndOpp = afterJumpCell === opp;
    }
  }

  // Available non-opponent span (capped at 4 steps each way)
  let span = 1;
  for (let step = 1; step <= 4; step++) {
    const sr = row - dr * step;
    const sc = col - dc * step;
    if (!isInBounds(sr, sc, n) || board[sr * n + sc] === opp) break;
    span++;
  }
  for (let step = 1; step <= 4; step++) {
    const sr = row + dr * step;
    const sc = col + dc * step;
    if (!isInBounds(sr, sc, n) || board[sr * n + sc] === opp) break;
    span++;
  }

  const contig = 1 + leftContig + rightContig;

  // Immediate 5+ in a row
  if (contig >= 5) {
    if (blockTwoEnds && contig === 5 && leftBlockedByOpp && rightBlockedByOpp) {
      return { score: 0, openFour: false, closedFour: false, openThree: false };
    }
    return { score: 2_000_000, openFour: true, closedFour: false, openThree: false };
  }

  // If line cannot possibly hold 5 cells, it is dead
  if (span < 5) {
    return { score: 0, openFour: false, closedFour: false, openThree: false };
  }

  // Contiguous 4
  if (contig === 4) {
    if (leftEmpty && rightEmpty) {
      return { score: 220_000, openFour: true, closedFour: false, openThree: false };
    }
    if (leftEmpty || rightEmpty) {
      // With blockTwoEnds, check if completing to 5 on the empty end would still be blocked on both ends
      if (blockTwoEnds) {
        const canWinLeft =
          leftEmpty && !(rightBlockedByOpp && leftJump === 0 && leftJumpEndOpp);
        const canWinRight =
          rightEmpty && !(leftBlockedByOpp && rightJump === 0 && rightJumpEndOpp);
        if (!canWinLeft && !canWinRight) {
          return { score: 500, openFour: false, closedFour: false, openThree: false };
        }
      }
      return { score: 26_000, openFour: false, closedFour: true, openThree: false };
    }
    return { score: 0, openFour: false, closedFour: false, openThree: false };
  }

  // Split-4 threats (e.g., XXX_X or XX_XX): placing here creates an immediate winning spot in the gap
  const leftSplitFour =
    leftEmpty &&
    leftJump > 0 &&
    contig + leftJump >= 4 &&
    !(blockTwoEnds && contig + leftJump === 4 && rightBlockedByOpp && leftJumpEndOpp);
  const rightSplitFour =
    rightEmpty &&
    rightJump > 0 &&
    contig + rightJump >= 4 &&
    !(blockTwoEnds && contig + rightJump === 4 && leftBlockedByOpp && rightJumpEndOpp);

  if (leftSplitFour && rightSplitFour) {
    // Threatens 5 on BOTH gaps simultaneously — equivalent to an Open 4!
    return { score: 200_000, openFour: true, closedFour: false, openThree: false };
  }
  if (leftSplitFour || rightSplitFour) {
    return { score: 21_000, openFour: false, closedFour: true, openThree: false };
  }

  // Contiguous 3
  if (contig === 3) {
    if (leftEmpty && rightEmpty) {
      // Ensure at least one extra empty space beyond the two ends so it can become a true open 4
      const canExpandToOpenFour =
        (leftJumpEndEmpty || rightJumpEndEmpty) || span >= 6;
      if (canExpandToOpenFour) {
        return { score: 16_000, openFour: false, closedFour: false, openThree: true };
      }
      return { score: 3_500, openFour: false, closedFour: false, openThree: false };
    }
    if (leftEmpty || rightEmpty) {
      return { score: 1_400, openFour: false, closedFour: false, openThree: false };
    }
    return { score: 0, openFour: false, closedFour: false, openThree: false };
  }

  // Split Open 3 (e.g., _XX_X_ or _X_XX_)
  const leftSplitThree =
    leftEmpty &&
    leftJump > 0 &&
    contig + leftJump === 3 &&
    rightEmpty &&
    leftJumpEndEmpty;
  const rightSplitThree =
    rightEmpty &&
    rightJump > 0 &&
    contig + rightJump === 3 &&
    leftEmpty &&
    rightJumpEndEmpty;

  if (leftSplitThree || rightSplitThree) {
    return { score: 12_000, openFour: false, closedFour: false, openThree: true };
  }

  // Contiguous 2
  if (contig === 2) {
    if (leftEmpty && rightEmpty) {
      return { score: 1_100, openFour: false, closedFour: false, openThree: false };
    }
    if (leftEmpty || rightEmpty) {
      return { score: 220, openFour: false, closedFour: false, openThree: false };
    }
  }

  // Split 2 (e.g., _X_X_)
  if (
    (leftEmpty && leftJump === 1 && rightEmpty && leftJumpEndEmpty) ||
    (rightEmpty && rightJump === 1 && leftEmpty && rightJumpEndEmpty)
  ) {
    return { score: 520, openFour: false, closedFour: false, openThree: false };
  }

  // Single stone with open space
  if (leftEmpty && rightEmpty) {
    return { score: 85, openFour: false, closedFour: false, openThree: false };
  }
  return { score: 20, openFour: false, closedFour: false, openThree: false };
}

function scoreCandidateForMark(
  board: ReadonlyArray<CaroCell>,
  n: number,
  row: number,
  col: number,
  mark: CaroMark,
  blockTwoEnds: boolean
): number {
  let total = 0;
  let openFours = 0;
  let closedFours = 0;
  let openThrees = 0;

  for (const [dr, dc] of CARO_DIRECTIONS) {
    const metrics = evaluateDirection(board, n, row, col, dr, dc, mark, blockTwoEnds);
    total += metrics.score;
    if (metrics.openFour) openFours++;
    if (metrics.closedFour) closedFours++;
    if (metrics.openThree) openThrees++;
  }

  // Winning / forcing fork combinations
  if (openFours >= 1) {
    total += 600_000;
  } else if (closedFours >= 2) {
    total += 520_000;
  } else if (closedFours >= 1 && openThrees >= 1) {
    total += 360_000;
  } else if (openThrees >= 2) {
    total += 140_000;
  }

  return total;
}

function collectCandidateCells(
  board: ReadonlyArray<CaroCell>,
  n: number,
  radius = 2
): Array<[number, number]> {
  const seen = new Uint8Array(n * n);
  const candidates: Array<[number, number]> = [];
  let hasAnyStone = false;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (board[r * n + c] === 0) continue;
      hasAnyStone = true;

      const rMin = Math.max(0, r - radius);
      const rMax = Math.min(n - 1, r + radius);
      const cMin = Math.max(0, c - radius);
      const cMax = Math.min(n - 1, c + radius);

      for (let nr = rMin; nr <= rMax; nr++) {
        for (let nc = cMin; nc <= cMax; nc++) {
          const idx = nr * n + nc;
          if (board[idx] === 0 && seen[idx] === 0) {
            seen[idx] = 1;
            candidates.push([nr, nc]);
          }
        }
      }
    }
  }

  if (!hasAnyStone) {
    const center = Math.floor(n / 2);
    return [[center, center]];
  }

  return candidates;
}

export function getNextCaroBotAction(state: CaroState): CaroAction | null {
  if (state.phase !== 'playing') return null;

  // 1. Handle incoming Couple Undo request directed at a Bot
  if (state.pendingUndo) {
    const target = state.players.find((p) => p.id === state.pendingUndo!.targetId);
    if (!target?.isBot) return null;

    if (state.botUndoAcceptedCount < MAX_BOT_AUTO_UNDOS) {
      return { type: 'ACCEPT_UNDO', playerId: target.id };
    }
    return { type: 'REJECT_UNDO', playerId: target.id };
  }

  // 2. Check if it is currently a Bot's turn
  const current = state.players[state.currentPlayerIndex];
  if (!current?.isBot) return null;

  const n = state.settings.boardSize;
  const blockTwoEnds = state.settings.blockTwoEnds;
  const myMark: CaroMark = current.mark;
  const oppMark: CaroMark = myMark === 1 ? 2 : 1;

  // Fast opening: take center on empty board
  if (state.moveHistory.length === 0) {
    const center = Math.floor(n / 2);
    return { type: 'PLACE_MARK', playerId: current.id, row: center, col: center };
  }

  const candidates = collectCandidateCells(state.board, n, 2);
  if (candidates.length === 0) return null;

  // Mutable working copy so win checks allocate only once per turn
  const workBoard = [...state.board];
  const center = (n - 1) / 2;

  // Priority 1: Take immediate 5-in-a-row win
  for (const [r, c] of candidates) {
    const idx = r * n + c;
    workBoard[idx] = myMark;
    const win = checkCaroWinAt(workBoard, n, r, c, myMark, blockTwoEnds);
    workBoard[idx] = 0;
    if (win) {
      return { type: 'PLACE_MARK', playerId: current.id, row: r, col: c };
    }
  }

  // Priority 2: Block opponent's immediate 5-in-a-row win (pick strongest counter-threat if multiple)
  const urgentBlocks: Array<[number, number]> = [];
  for (const [r, c] of candidates) {
    const idx = r * n + c;
    workBoard[idx] = oppMark;
    const oppWin = checkCaroWinAt(workBoard, n, r, c, oppMark, blockTwoEnds);
    workBoard[idx] = 0;
    if (oppWin) {
      urgentBlocks.push([r, c]);
    }
  }

  const pool = urgentBlocks.length > 0 ? urgentBlocks : candidates;

  let bestRow = pool[0][0];
  let bestCol = pool[0][1];
  let bestScore = -Infinity;

  for (const [r, c] of pool) {
    const atkScore = scoreCandidateForMark(workBoard, n, r, c, myMark, blockTwoEnds);
    const defScore = scoreCandidateForMark(workBoard, n, r, c, oppMark, blockTwoEnds);

    // Center proximity tiebreaker
    const distFromCenter = Math.abs(r - center) + Math.abs(c - center);
    const centerBonus = Math.max(0, n - distFromCenter) * 8;

    let combined: number;
    if (atkScore >= 360_000) {
      // Bot creates an unstoppable Open-4 / Double-4 / 4-3 winning threat
      combined = atkScore * 1.2 + defScore * 0.4 + centerBonus;
    } else if (defScore >= 360_000) {
      // Must block opponent's unstoppable Open-4 / Double-4 / 4-3
      combined = defScore * 1.08 + atkScore * 0.55 + centerBonus;
    } else {
      combined = atkScore * 1.06 + defScore * 0.96 + centerBonus;
    }

    if (combined > bestScore) {
      bestScore = combined;
      bestRow = r;
      bestCol = c;
    }
  }

  return {
    type: 'PLACE_MARK',
    playerId: current.id,
    row: bestRow,
    col: bestCol,
  };
}
