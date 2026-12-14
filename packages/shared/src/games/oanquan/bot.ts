import { applyOanQuanAction, getOanQuanLegalMoves } from './engine.js';
import type { OanQuanAction, OanQuanState } from './types.js';

export function getNextOanQuanBotAction(state: OanQuanState): OanQuanAction | null {
  if (state.phase !== 'playing') return null;

  const active = state.players[state.currentPlayerIndex];
  if (!active || !active.isBot) return null;

  const legalMoves = getOanQuanLegalMoves(state, active.id);
  if (legalMoves.length === 0) return null;

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;

  for (const move of legalMoves) {
    const action: OanQuanAction = {
      type: 'sow',
      playerId: active.id,
      cellIndex: move.cellIndex,
      direction: move.direction,
    };
    const sim = applyOanQuanAction(state, action);
    if (!sim.ok) continue;

    const nextState = sim.state;
    const myAfter = nextState.players.find((p) => p.id === active.id);
    const oppAfter = nextState.players.find((p) => p.id !== active.id);
    const immediateGain = (myAfter?.score ?? 0) - active.score;
    const quanBonus = (nextState.lastMove?.capturedQuanCount ?? 0) * 35;

    let score = immediateGain * 12 + quanBonus;

    if (nextState.phase === 'game_over') {
      if (nextState.winnerId === active.id) {
        score += 500 + ((myAfter?.score ?? 0) - (oppAfter?.score ?? 0)) * 5;
      } else if (nextState.winnerId === null) {
        score += 20;
      } else {
        score -= 400;
      }
    } else if (oppAfter) {
      // 1-ply opponent threat evaluation so the bot avoids feeding huge captures or Quan
      const oppMoves = getOanQuanLegalMoves(nextState, oppAfter.id);
      let worstOppThreat = 0;
      for (const oppMove of oppMoves) {
        const oppSim = applyOanQuanAction(nextState, {
          type: 'sow',
          playerId: oppAfter.id,
          cellIndex: oppMove.cellIndex,
          direction: oppMove.direction,
        });
        if (!oppSim.ok) continue;
        const oppGain =
          (oppSim.state.players.find((p) => p.id === oppAfter.id)?.score ?? 0) - oppAfter.score;
        const oppQuan = (oppSim.state.lastMove?.capturedQuanCount ?? 0) * 30;
        const threat = oppGain * 10 + oppQuan;
        if (threat > worstOppThreat) worstOppThreat = threat;
      }
      score -= worstOppThreat * 0.75;

      // Slight preference for keeping stones distributed on own side
      const ownSide = active.side === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
      const nonEmptyOwn = ownSide.filter((i) => nextState.cells[i].smallStones > 0).length;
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
