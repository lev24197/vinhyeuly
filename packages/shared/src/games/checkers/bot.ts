import {
  getCheckersCapturesForPiece,
  getCheckersOwner,
  getCheckersValidMoves,
  isCheckersKing,
} from './engine.js';
import type { CheckersAction, CheckersCell, CheckersMove, CheckersState } from './types.js';

const MAX_CHAIN_DEPTH = 5;
const CAPTURE_BONUS = 35;
const CHAIN_HOP_BONUS = 48;
const KING_PROMOTION_BONUS = 95;

function evaluateBoardRaw(
  board: readonly CheckersCell[],
  botSide: 0 | 1,
  size: number,
  sideToMove: 0 | 1,
  sideMobility: number
): number {
  let score = 0;
  let botPieces = 0;
  let oppPieces = 0;

  for (let r = 0; r < size; r++) {
    const rowOff = r * size;
    for (let c = 0; c < size; c++) {
      const cell = board[rowOff + c];
      if (cell === 0) continue;
      const owner = getCheckersOwner(cell);
      if (owner === null) continue;

      const king = isCheckersKing(cell);
      let pieceValue = king ? 190 : 100;

      // Center control bonus
      if (r >= 2 && r <= 5 && c >= 2 && c <= 5) {
        pieceValue += 12;
      }

      // Edge safety bonus
      if (c === 0 || c === size - 1) {
        pieceValue += 8;
      }

      // Advancement & back-row defense for men
      if (!king) {
        const progress = owner === 0 ? size - 1 - r : r;
        pieceValue += progress * 7;
        const onHomeRow = (owner === 0 && r === size - 1) || (owner === 1 && r === 0);
        if (onHomeRow) pieceValue += 14;
      }

      if (owner === botSide) {
        botPieces++;
        score += pieceValue;
      } else {
        oppPieces++;
        score -= pieceValue;
      }
    }
  }

  if (oppPieces === 0) return 10000;
  if (botPieces === 0) return -10000;

  score += sideToMove === botSide ? sideMobility * 2 : -sideMobility * 2;
  return score;
}

function applyBoardMoveLight(
  board: readonly CheckersCell[],
  move: CheckersMove,
  size: number
): { nextBoard: CheckersCell[]; promoted: boolean } {
  const nextBoard = board.slice();
  const movingCell = nextBoard[move.fromR * size + move.fromC];
  nextBoard[move.fromR * size + move.fromC] = 0;

  if (move.captured) {
    nextBoard[move.captured.r * size + move.captured.c] = 0;
  }

  let finalCell: CheckersCell = movingCell;
  let promoted = false;
  if (movingCell === 1 && move.toR === 0) {
    finalCell = 3;
    promoted = true;
  } else if (movingCell === 2 && move.toR === size - 1) {
    finalCell = 4;
    promoted = true;
  }

  nextBoard[move.toR * size + move.toC] = finalCell;
  return { nextBoard, promoted };
}

function evaluateOppChain(
  board: readonly CheckersCell[],
  oppSide: 0 | 1,
  botSide: 0 | 1,
  fromR: number,
  fromC: number,
  size: number,
  depthLeft: number
): number {
  const followUps = depthLeft > 0 ? getCheckersCapturesForPiece(board, fromR, fromC, size) : [];
  if (followUps.length === 0) {
    const botNext = getCheckersValidMoves(board, botSide, null, size);
    if (botNext.moves.length === 0) return -10000;
    return evaluateBoardRaw(board, botSide, size, botSide, botNext.moves.length);
  }

  let worstForBot = Infinity;
  for (let i = 0; i < followUps.length; i++) {
    const hop = followUps[i];
    const { nextBoard, promoted } = applyBoardMoveLight(board, hop, size);
    let val: number;
    if (!promoted) {
      val = evaluateOppChain(nextBoard, oppSide, botSide, hop.toR, hop.toC, size, depthLeft - 1);
    } else {
      const botNext = getCheckersValidMoves(nextBoard, botSide, null, size);
      val =
        botNext.moves.length === 0
          ? -10000
          : evaluateBoardRaw(nextBoard, botSide, size, botSide, botNext.moves.length) - 45;
    }
    if (val < worstForBot) worstForBot = val;
  }
  return worstForBot;
}

function evaluateOpponentReply(
  board: readonly CheckersCell[],
  botSide: 0 | 1,
  size: number
): number {
  const oppSide: 0 | 1 = botSide === 0 ? 1 : 0;
  const oppLegal = getCheckersValidMoves(board, oppSide, null, size);
  if (oppLegal.moves.length === 0) {
    return 10000;
  }

  let worstForBot = Infinity;
  for (let i = 0; i < oppLegal.moves.length; i++) {
    const oppMove = oppLegal.moves[i];
    const { nextBoard, promoted } = applyBoardMoveLight(board, oppMove, size);

    let val: number;
    if (oppMove.captured && !promoted) {
      val = evaluateOppChain(
        nextBoard,
        oppSide,
        botSide,
        oppMove.toR,
        oppMove.toC,
        size,
        MAX_CHAIN_DEPTH - 1
      );
    } else {
      const botNext = getCheckersValidMoves(nextBoard, botSide, null, size);
      if (botNext.moves.length === 0) {
        val = -10000;
      } else {
        val = evaluateBoardRaw(nextBoard, botSide, size, botSide, botNext.moves.length);
        if (promoted) val -= 45;
      }
    }

    if (val < worstForBot) worstForBot = val;
  }

  return worstForBot;
}

function evaluateBotChain(
  board: readonly CheckersCell[],
  botSide: 0 | 1,
  fromR: number,
  fromC: number,
  size: number,
  depthLeft: number
): number {
  const followUps = depthLeft > 0 ? getCheckersCapturesForPiece(board, fromR, fromC, size) : [];
  if (followUps.length === 0) {
    return evaluateOpponentReply(board, botSide, size);
  }

  let bestChain = -Infinity;
  for (let i = 0; i < followUps.length; i++) {
    const hop = followUps[i];
    const { nextBoard, promoted } = applyBoardMoveLight(board, hop, size);
    const hopBonus = CHAIN_HOP_BONUS + (promoted ? KING_PROMOTION_BONUS : 0);

    let val: number;
    if (!promoted) {
      val =
        evaluateBotChain(nextBoard, botSide, hop.toR, hop.toC, size, depthLeft - 1) + hopBonus;
    } else {
      val = evaluateOpponentReply(nextBoard, botSide, size) + hopBonus;
    }

    if (val > bestChain) bestChain = val;
  }

  return bestChain;
}

function scoreMoveImmediate(
  board: readonly CheckersCell[],
  move: CheckersMove,
  botSide: 0 | 1,
  size: number
): number {
  const { nextBoard, promoted } = applyBoardMoveLight(board, move, size);
  const bonus =
    (move.captured ? CAPTURE_BONUS : 0) + (promoted ? KING_PROMOTION_BONUS : 0);

  if (move.captured && !promoted) {
    const followUps = getCheckersCapturesForPiece(nextBoard, move.toR, move.toC, size);
    if (followUps.length > 0) {
      return (
        evaluateBotChain(nextBoard, botSide, move.toR, move.toC, size, MAX_CHAIN_DEPTH) + bonus
      );
    }
  }

  return evaluateOpponentReply(nextBoard, botSide, size) + bonus;
}

/**
 * Fast (<1ms/move) Checkers Bot AI that strictly obeys mandatory captures and
 * multi-jump chains, recursively resolves multi-captures (up to 5 hops) for both
 * sides, and strongly prioritizes King promotions and safe material gains.
 */
export function getNextCheckersBotAction(state: CheckersState): CheckersAction | null {
  if (state.phase !== 'playing') return null;

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !activePlayer.isBot) return null;

  const botSide = activePlayer.side;
  const size = state.size;
  const computed = getCheckersValidMoves(state.board, botSide, state.mustContinueFrom, size);
  const legalMoves = state.validMoves.length > 0 ? state.validMoves : computed.moves;
  if (legalMoves.length === 0) return null;

  if (legalMoves.length === 1) {
    const only = legalMoves[0];
    return {
      type: 'move_piece',
      playerId: activePlayer.id,
      fromR: only.fromR,
      fromC: only.fromC,
      toR: only.toR,
      toC: only.toC,
    };
  }

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;

  for (let i = 0; i < legalMoves.length; i++) {
    const move = legalMoves[i];
    const score = scoreMoveImmediate(state.board, move, botSide, size);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return {
    type: 'move_piece',
    playerId: activePlayer.id,
    fromR: bestMove.fromR,
    fromC: bestMove.fromC,
    toR: bestMove.toR,
    toC: bestMove.toC,
  };
}
