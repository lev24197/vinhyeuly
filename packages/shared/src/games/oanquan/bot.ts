import { applyOanQuanAction, getOanQuanLegalMoves } from './engine.js';
import type { OanQuanAction, OanQuanState } from './types.js';

const SIDE_0_CELLS = [1, 2, 3, 4, 5] as const;
const SIDE_1_CELLS = [7, 8, 9, 10, 11] as const;

/**
 * Tactical 2-ply O An Quan Bot AI evaluating both 'cw' and 'ccw' sowing directions
 * across every legal citizen pit, decisively prioritizing Quan captures (+10 pts)
 * and chained captures while defending against opponent counter-captures (<1ms/move).
 */
export function getNextOanQuanBotAction(state: OanQuanState): OanQuanAction | null {
  if (state.phase !== 'playing') return null;

  const active = state.players[state.currentPlayerIndex];
  if (!active || !active.isBot) return null;

  const legalMoves = getOanQuanLegalMoves(state, active.id);
  if (legalMoves.length === 0) return null;

  if (legalMoves.length === 1) {
    return {
      type: 'sow',
      playerId: active.id,
      cellIndex: legalMoves[0].cellIndex,
      direction: legalMoves[0].direction,
    };
  }

  const activeNetBefore = active.score - active.debt;
  const ownSide = active.side === 0 ? SIDE_0_CELLS : SIDE_1_CELLS;

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;

  for (let m = 0; m < legalMoves.length; m++) {
    const move = legalMoves[m];
    const action: OanQuanAction = {
      type: 'sow',
      playerId: active.id,
      cellIndex: move.cellIndex,
      direction: move.direction,
    };
    const sim = applyOanQuanAction(state, action);
    if (!sim.ok) continue;

    const nextState = sim.state;
    const myAfter = nextState.players[state.currentPlayerIndex];
    const oppIdx = (state.currentPlayerIndex + 1) % nextState.players.length;
    const oppAfter = nextState.players[oppIdx];

    const capturedPoints = nextState.lastMove?.capturedPoints ?? 0;
    const capturedQuanCount = nextState.lastMove?.capturedQuanCount ?? 0;
    const netDelta = (myAfter ? myAfter.score - myAfter.debt : activeNetBefore) - activeNetBefore;

    // Maximize immediate capture gain (especially capturing Quan +10 pts) while respecting redeal cost
    const effectiveGain = Math.max(capturedPoints, netDelta);
    const redealPenalty = netDelta < 0 ? netDelta * 6 : 0;
    const quanBonus = capturedQuanCount * 45;

    let score = effectiveGain * 14 + redealPenalty + quanBonus;

    if (nextState.phase === 'game_over') {
      const myFinal = myAfter ? myAfter.score - myAfter.debt : 0;
      const oppFinal = oppAfter ? oppAfter.score - oppAfter.debt : 0;
      if (nextState.winnerId === active.id) {
        score += 600 + (myFinal - oppFinal) * 6;
      } else if (nextState.winnerId === null) {
        score += 25;
      } else {
        score -= 450 - (myFinal - oppFinal) * 4;
      }
    } else if (oppAfter) {
      // 1-ply opponent threat evaluation across both 'cw' and 'ccw' directions
      const oppNetBefore = oppAfter.score - oppAfter.debt;
      const oppMoves = getOanQuanLegalMoves(nextState, oppAfter.id);
      let worstOppThreat = 0;

      for (let o = 0; o < oppMoves.length; o++) {
        const oppMove = oppMoves[o];
        const oppSim = applyOanQuanAction(nextState, {
          type: 'sow',
          playerId: oppAfter.id,
          cellIndex: oppMove.cellIndex,
          direction: oppMove.direction,
        });
        if (!oppSim.ok) continue;

        const oppNextPlayer = oppSim.state.players[oppIdx];
        const oppCaptured = oppSim.state.lastMove?.capturedPoints ?? 0;
        const oppNetDelta =
          (oppNextPlayer ? oppNextPlayer.score - oppNextPlayer.debt : oppNetBefore) - oppNetBefore;
        const oppQuan = (oppSim.state.lastMove?.capturedQuanCount ?? 0) * 32;
        let threat = Math.max(oppCaptured, oppNetDelta) * 10 + oppQuan;

        if (oppSim.state.phase === 'game_over' && oppSim.state.winnerId === oppAfter.id) {
          threat += 350;
        }
        if (threat > worstOppThreat) worstOppThreat = threat;
      }

      score -= worstOppThreat * 0.7;

      // Slight preference for keeping stones distributed across own pits to avoid redeal debt
      let nonEmptyOwn = 0;
      for (let i = 0; i < 5; i++) {
        if (nextState.cells[ownSide[i]].smallStones > 0) nonEmptyOwn++;
      }
      score += nonEmptyOwn * 1.5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return {
    type: 'sow',
    playerId: active.id,
    cellIndex: bestMove.cellIndex,
    direction: bestMove.direction,
  };
}
