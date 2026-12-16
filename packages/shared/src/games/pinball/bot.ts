import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import type {
  PinballAction,
  PinballBotDifficulty,
  PinballFrame,
  PinballState,
  PinballStepInput,
} from './types.js';

/**
 * Live 60fps Rival Bot flipper & plunger controller!
 * Launches plunger automatically and triggers Left/Right flippers cleanly when ball enters flipper zone.
 */
export function computePinballBotInput(
  frame: PinballFrame,
  difficulty: PinballBotDifficulty = 'normal',
  rng: RngProvider = defaultRng
): PinballStepInput {
  if (frame.finished) {
    return { leftFlipper: false, rightFlipper: false, launch: false };
  }

  if (!frame.inPlay) {
    return { leftFlipper: false, rightFlipper: false, launch: true };
  }

  const inFlipperY = frame.ballY >= 430 && frame.ballY <= 506 && frame.ballVy > -35;
  if (!inFlipperY) {
    return { leftFlipper: false, rightFlipper: false, launch: false };
  }

  const missChance = difficulty === 'easy' ? 0.34 : difficulty === 'normal' ? 0.14 : 0.04;
  if (rng.nextFloat() < missChance) {
    return { leftFlipper: false, rightFlipper: false, launch: false };
  }

  const leftFlipper = frame.ballX >= 84 && frame.ballX <= 174;
  const rightFlipper = frame.ballX >= 174 && frame.ballX <= 264;
  return { leftFlipper, rightFlipper, launch: false };
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('pinball', state)`.
 * - Returns an unfinished bot ONLY when all human players finished OR all players are bots.
 * - Returns `null` while humans are still playing so the 60fps canvas drives the Rival Bot!
 */
export function getPendingPinballBotPlayerId(state: PinballState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextPinballBotAction(
  state: PinballState,
  rng: RngProvider = defaultRng
): PinballAction | null {
  const botId = getPendingPinballBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const hasLiveScore = bot.score > 0 || bot.bumperHits > 0;
  const fallbackScore = 750 + Math.floor(rng.nextFloat() * 1450);

  return {
    type: 'FINISH_GAME',
    playerId: bot.id,
    score: hasLiveScore ? bot.score : fallbackScore,
    maxMultiplier: hasLiveScore ? bot.maxMultiplier : 2,
    bumperHits: hasLiveScore ? bot.bumperHits : 14,
  };
}
