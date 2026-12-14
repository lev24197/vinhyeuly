import { getOthelloFlipsAt, getOthelloValidMoves } from './engine.js';
import type { OthelloAction, OthelloCell, OthelloState } from './types.js';

// Classic 8x8 Othello positional weights: corners huge (+120), X-squares heavy penalty (-45), C-squares (-20), edges (+15)
const POSITIONAL_WEIGHTS: readonly number[] = [
  120, -20,  20,   5,   5,  20, -20, 120,
  -20, -45,  -5,  -5,  -5,  -5, -45, -20,
   20,  -5,  15,   3,   3,  15,  -5,  20,
    5,  -5,   3,   3,   3,   3,  -5,   5,
    5,  -5,   3,   3,   3,   3,  -5,   5,
   20,  -5,  15,   3,   3,  15,  -5,  20,
  -20, -45,  -5,  -5,  -5,  -5, -45, -20,
  120, -20,  20,   5,   5,  20, -20, 120,
];

function evaluateBoard(
  board: readonly OthelloCell[],
  botDisc: 1 | 2,
  size: number
): number {
  const oppDisc: 1 | 2 = botDisc === 1 ? 2 : 1;
  let posScore = 0;
  let botCount = 0;
  let oppCount = 0;

  for (let i = 0; i < board.length; i++) {
    const cell = board[i];
    if (cell === botDisc) {
      botCount++;
      posScore += POSITIONAL_WEIGHTS[i] ?? 0;
    } else if (cell === oppDisc) {
      oppCount++;
      posScore -= POSITIONAL_WEIGHTS[i] ?? 0;
    }
  }

  const totalDiscs = botCount + oppCount;
  // Endgame: disc count dominates; early/mid-game: positional weights & mobility dominate!
  if (totalDiscs >= 54) {
    return (botCount - oppCount) * 20 + posScore * 0.25;
  }

  const botMob = getOthelloValidMoves(board, botDisc, size).length;
  const oppMob = getOthelloValidMoves(board, oppDisc, size).length;
  return posScore + (botMob - oppMob) * 8;
}

/**
 * Positional 2-ply Othello Bot AI (corners high weight, X-square/C-square penalty,
 * mobility advantage, endgame disc count focus). Fast (<2ms/move) and stall-free.
 */
export function getNextOthelloBotAction(state: OthelloState): OthelloAction | null {
  if (state.phase !== 'playing') return null;

  const actor = state.players[state.currentPlayerIndex];
  if (!actor || !actor.isBot) return null;

  const moves =
    state.validMoves.length > 0
      ? state.validMoves
      : getOthelloValidMoves(state.board, actor.disc, state.size);

  if (moves.length === 0) return null;

  const oppDisc: 1 | 2 = actor.disc === 1 ? 2 : 1;
  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const mv of moves) {
    const flips = getOthelloFlipsAt(state.board, mv.r, mv.c, actor.disc, state.size);
    const nextBoard = [...state.board];
    nextBoard[mv.r * state.size + mv.c] = actor.disc;
    for (const f of flips) nextBoard[f.r * state.size + f.c] = actor.disc;

    // 2-ply reply lookahead: assume opponent chooses their best positional counter
    const oppMoves = getOthelloValidMoves(nextBoard, oppDisc, state.size);
    let score: number;

    if (oppMoves.length === 0) {
      // Opponent forced to pass! Huge tempo bonus!
      score = evaluateBoard(nextBoard, actor.disc, state.size) + 65;
    } else {
      let worstForBot = Infinity;
      for (const om of oppMoves) {
        const oFlips = getOthelloFlipsAt(nextBoard, om.r, om.c, oppDisc, state.size);
        const replyBoard = [...nextBoard];
        replyBoard[om.r * state.size + om.c] = oppDisc;
        for (const f of oFlips) replyBoard[f.r * state.size + f.c] = oppDisc;
        const val = evaluateBoard(replyBoard, actor.disc, state.size);
        if (val < worstForBot) worstForBot = val;
      }
      score = worstForBot;
    }

    // Immediate bonus for grabbing an actual corner directly
    const idx = mv.r * state.size + mv.c;
    if ((POSITIONAL_WEIGHTS[idx] ?? 0) >= 100) {
      score += 40;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = mv;
    }
  }

  return {
    type: 'place_disc',
    playerId: actor.id,
    r: bestMove.r,
    c: bestMove.c,
  };
}
