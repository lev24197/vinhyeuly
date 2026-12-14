import {
  applyCheckersAction,
  getCheckersOwner,
  isCheckersKing,
} from './engine.js';
import type { CheckersAction, CheckersMove, CheckersState } from './types.js';

function evaluateCheckersBoard(state: CheckersState, botSide: 0 | 1): number {
  const botPlayer = state.players[botSide];
  if (state.phase === 'game_over') {
    if (state.isDraw) return 0;
    return state.winnerId === botPlayer.id ? 10000 : -10000;
  }

  let score = 0;
  const size = state.size;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = state.board[r * size + c];
      const owner = getCheckersOwner(cell);
      if (owner === null) continue;

      const king = isCheckersKing(cell);
      let pieceValue = king ? 175 : 100;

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
        pieceValue += progress * 6;
        const onHomeRow = (owner === 0 && r === size - 1) || (owner === 1 && r === 0);
        if (onHomeRow) pieceValue += 14;
      }

      score += owner === botSide ? pieceValue : -pieceValue;
    }
  }

  // Mobility bonus
  if (state.currentPlayerIndex === botSide) {
    score += state.validMoves.length * 2;
  } else {
    score -= state.validMoves.length * 2;
  }

  return score;
}

function scoreMoveImmediate(state: CheckersState, move: CheckersMove, botSide: 0 | 1): number {
  let bonus = 0;
  if (move.captured) bonus += 40;
  const movingCell = state.board[move.fromR * state.size + move.fromC];
  if ((movingCell === 1 && move.toR === 0) || (movingCell === 2 && move.toR === state.size - 1)) {
    bonus += 60;
  }
  const simRng = { nextFloat: () => 0.5, now: () => 0 };
  const after1 = applyCheckersAction(
    state,
    {
      type: 'move_piece',
      playerId: state.players[botSide].id,
      fromR: move.fromR,
      fromC: move.fromC,
      toR: move.toR,
      toC: move.toC,
    },
    simRng
  );
  if (!after1.ok) return -999999;

  const s1 = after1.state;
  if (s1.phase === 'game_over') {
    return evaluateCheckersBoard(s1, botSide) + bonus;
  }

  // If continuing a multi-jump, evaluate the best follow-up jump
  if (s1.currentPlayerIndex === botSide && s1.mustContinueFrom) {
    let bestChain = -999999;
    for (const nextMove of s1.validMoves) {
      const chainRes = applyCheckersAction(
        s1,
        {
          type: 'move_piece',
          playerId: s1.players[botSide].id,
          fromR: nextMove.fromR,
          fromC: nextMove.fromC,
          toR: nextMove.toR,
          toC: nextMove.toC,
        },
        simRng
      );
      if (chainRes.ok) {
        const val = evaluateCheckersBoard(chainRes.state, botSide) + 50;
        if (val > bestChain) bestChain = val;
      }
    }
    return bestChain + bonus;
  }

  // 1-ply opponent reply (minimax depth 2)
  const oppPlayer = s1.players[s1.currentPlayerIndex];
  if (s1.validMoves.length === 0) {
    return evaluateCheckersBoard(s1, botSide) + bonus;
  }

  let worstForBot = Infinity;
  for (const oppMove of s1.validMoves) {
    const after2 = applyCheckersAction(
      s1,
      {
        type: 'move_piece',
        playerId: oppPlayer.id,
        fromR: oppMove.fromR,
        fromC: oppMove.fromC,
        toR: oppMove.toR,
        toC: oppMove.toC,
      },
      simRng
    );
    if (!after2.ok) continue;
    const val = evaluateCheckersBoard(after2.state, botSide);
    if (val < worstForBot) worstForBot = val;
  }

  if (worstForBot === Infinity) {
    return evaluateCheckersBoard(s1, botSide) + bonus;
  }
  return worstForBot + bonus * 0.25;
}

export function getNextCheckersBotAction(state: CheckersState): CheckersAction | null {
  if (state.phase !== 'playing') return null;

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !activePlayer.isBot) return null;
  if (state.validMoves.length === 0) return null;

  const botSide = activePlayer.side;
  let bestMove = state.validMoves[0];
  let bestScore = -Infinity;

  for (const move of state.validMoves) {
    const score = scoreMoveImmediate(state, move, botSide);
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
