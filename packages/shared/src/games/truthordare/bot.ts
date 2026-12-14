import type { TruthOrDareAction, TruthOrDareState } from './types.js';

export function getNextTruthOrDareBotAction(state: TruthOrDareState): TruthOrDareAction | null {
  if (state.phase === 'game_over') return null;

  if (state.phase === 'spinning') {
    const spinner = state.players[state.currentPlayerIndex];
    if (!spinner || !spinner.isBot) return null;
    return { type: 'spin_bottle', playerId: spinner.id };
  }

  if (state.phase === 'choosing') {
    const target = state.players.find((p) => p.id === state.targetPlayerId);
    if (!target || !target.isBot) return null;
    const choice = (state.roundNumber + state.spinCount) % 2 === 0 ? 'truth' : 'dare';
    return { type: 'choose_mode', playerId: target.id, choice };
  }

  if (state.phase === 'performing') {
    const rater = state.players.find((p) => p.id === state.raterPlayerId);
    if (!rater || !rater.isBot) return null;
    const outcome = state.roundNumber % 4 === 0 ? 'skip' : 'completed';
    return { type: 'rate_turn', playerId: rater.id, outcome };
  }

  if (state.phase === 'round_over') {
    const active = state.players[state.currentPlayerIndex];
    const bot = active?.isBot ? active : state.players.find((p) => p.isBot);
    if (!bot) return null;
    return { type: 'next_round', playerId: bot.id };
  }

  return null;
}
