import type {
  BrickArenaFrame,
  BrickBotDifficulty,
  BrickBreakerAction,
  BrickBreakerState,
} from './types.js';

/**
 * Computes the desired paddle X coordinate for a live 60fps Rival Bot simulation.
 * Tracks the lowest descending ball (or nearest falling powerup when balls are safely high),
 * scaled by difficulty accuracy so the Bot feels genuinely human & beatable.
 */
export function computeBrickBotTargetX(
  frame: BrickArenaFrame,
  difficulty: BrickBotDifficulty = 'normal',
  timeSec = 0
): number {
  const activeBalls = frame.balls.filter((b) => !b.stuckToPaddle);
  if (activeBalls.length === 0) {
    return frame.width * 0.5;
  }

  // Prioritize the lowest ball moving downward, else lowest overall ball
  const descending = activeBalls.filter((b) => b.vy > 0);
  const pool = descending.length > 0 ? descending : activeBalls;
  let targetBall = pool[0];
  for (const b of pool) {
    if (b.y > targetBall.y) targetBall = b;
  }

  let aimX = targetBall.x;

  // If ball is safely high, opportunistically catch a nearby falling powerup!
  if (targetBall.y < frame.height * 0.52 && frame.powerups.length > 0) {
    const lowPow = frame.powerups.reduce((best, p) => (p.y > best.y ? p : best), frame.powerups[0]);
    if (lowPow.y > frame.height * 0.48) {
      aimX = lowPow.x;
    }
  }

  // Add subtle rhythmic human imperfection scaled by difficulty
  const swayAmp = difficulty === 'easy' ? 46 : difficulty === 'normal' ? 24 : 8;
  const sway = Math.sin(timeSec * 3.1 + frame.wave) * swayAmp;
  const followRate = difficulty === 'easy' ? 0.11 : difficulty === 'normal' ? 0.18 : 0.34;
  return frame.paddleX + (aimX + sway - frame.paddleX) * followRate;
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('brickbreaker', state)`.
 * - Returns bot id on `round_over` to advance cleanly to the next BO3 round.
 * - Returns `players[0].id` when ALL players are bots in `playing` (Bot-vs-Bot stress tests).
 * - Returns `null` during live Human-vs-Bot `playing` so the 60fps canvas drives the Bot race!
 */
export function getPendingBrickBreakerBotPlayerId(state: BrickBreakerState): string | null {
  if (state.phase === 'round_over') {
    return state.players.find((p) => p.isBot)?.id ?? null;
  }
  if (state.phase === 'playing' && state.players.length >= 2 && state.players.every((p) => p.isBot)) {
    return state.players[0].id;
  }
  return null;
}

export function getNextBrickBreakerBotAction(state: BrickBreakerState): BrickBreakerAction | null {
  if (state.phase === 'round_over') {
    const bot = state.players.find((p) => p.isBot);
    if (!bot) return null;
    return { type: 'NEXT_ROUND', playerId: bot.id };
  }

  if (state.phase === 'playing' && state.players.length >= 2 && state.players.every((p) => p.isBot)) {
    const winnerIdx = (state.roundNumber - 1) % 2;
    const winner = state.players[winnerIdx];
    return {
      type: 'REPORT_PROGRESS',
      playerId: winner.id,
      score: state.settings.targetScore,
      bricksBroken: 36,
      lives: 2,
    };
  }

  return null;
}
