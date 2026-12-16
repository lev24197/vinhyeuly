import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import { computeRecommendedBasketballShot } from './engine.js';
import type {
  BasketballAction,
  BasketballBotDifficulty,
  BasketballFrame,
  BasketballState,
} from './types.js';

/**
 * Live 60fps Rival Bot basketball shot generator!
 * Uses exact closed-form swish solver + realistic difficulty-scaled scatter.
 */
export function computeBasketballBotShot(
  frame: BasketballFrame,
  difficulty: BasketballBotDifficulty = 'normal',
  rng: RngProvider = defaultRng
): { vx: number; vy: number } | null {
  if (frame.finished || frame.inFlight) return null;

  const base = computeRecommendedBasketballShot(frame);
  const angleSpread = difficulty === 'easy' ? 0.085 : difficulty === 'normal' ? 0.045 : 0.018;
  const speedSpread = difficulty === 'easy' ? 0.095 : difficulty === 'normal' ? 0.048 : 0.018;

  const angle = Math.atan2(base.vy, base.vx) + (rng.nextFloat() * 2 - 1) * angleSpread;
  const speed = Math.hypot(base.vx, base.vy) * (1 + (rng.nextFloat() * 2 - 1) * speedSpread);

  return {
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
  };
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('basketball', state)`.
 * - Returns an unfinished bot ONLY when all human players finished OR all players are bots.
 * - Returns `null` while humans are still shooting so the 60fps canvas drives the Rival Bot!
 */
export function getPendingBasketballBotPlayerId(state: BasketballState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextBasketballBotAction(
  state: BasketballState,
  rng: RngProvider = defaultRng
): BasketballAction | null {
  const botId = getPendingBasketballBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const hasLiveScore = bot.score > 0 || bot.madeShots > 0;
  const fallbackMade = 10 + Math.floor(rng.nextFloat() * 8);
  const fallbackSwishes = Math.floor(fallbackMade * 0.55);
  const fallbackScore = fallbackSwishes * 3 + (fallbackMade - fallbackSwishes) * 2 + 6;

  return {
    type: 'FINISH_SHOOTOUT',
    playerId: bot.id,
    score: hasLiveScore ? bot.score : fallbackScore,
    madeShots: hasLiveScore ? bot.madeShots : fallbackMade,
    swishes: hasLiveScore ? bot.swishes : fallbackSwishes,
    maxStreak: hasLiveScore ? bot.maxStreak : 4,
  };
}
