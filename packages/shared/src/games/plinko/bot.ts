import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  clampPlinkoDropX,
  createPlinkoBoardFrame,
  dropPlinkoMarble,
  stepPlinkoBoardFrame,
} from './engine.js';
import {
  PLINKO_ARENA_W,
  PLINKO_DROP_MAX_X,
  PLINKO_DROP_MIN_X,
  type PlinkoAction,
  type PlinkoBoardFrame,
  type PlinkoBotDifficulty,
  type PlinkoState,
} from './types.js';

/**
 * Exact O(1) bot detector for `dispatch.ts` parity:
 * Returns an unfinished bot ONLY when all humans finished or all players are bots,
 * so the UI runs live parallel Rival Bot drops cleanly while the human plays!
 */
export function getPendingPlinkoBotPlayerId(state: PlinkoState): string | null {
  if (state.phase !== 'playing' || state.players.length === 0) {
    return null;
  }

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((h) => h.finished);
  if (!allHumansDone) {
    return null;
  }

  const pendingBot = state.players.find((p) => p.isBot && !p.finished);
  return pendingBot ? pendingBot.id : null;
}

/**
 * Computes a drop X position along the top rail for the Rival Bot.
 * - `easy`: center-heavy drops
 * - `normal`: varied sweeps across the pyramid
 * - `hard`: aims deliberately near left/right outer shoulders chasing 5× / 10× Jackpots!
 */
export function computePlinkoBotDropX(
  frame: PlinkoBoardFrame,
  difficulty: PlinkoBotDifficulty = 'normal',
  rng: RngProvider = defaultRng,
): number {
  const centerX = PLINKO_ARENA_W / 2;
  const span = PLINKO_DROP_MAX_X - PLINKO_DROP_MIN_X;

  if (difficulty === 'hard') {
    const flank = (frame.droppedCount + (rng.nextFloat() < 0.5 ? 0 : 1)) % 2 === 0 ? -1 : 1;
    const x = centerX + flank * (115 + rng.nextFloat() * 38);
    return clampPlinkoDropX(x);
  }

  if (difficulty === 'easy') {
    const x = centerX + (rng.nextFloat() * 2 - 1) * 75;
    return clampPlinkoDropX(x);
  }

  return clampPlinkoDropX(PLINKO_DROP_MIN_X + rng.nextFloat() * span);
}

/**
 * Simulates the Bot's remaining Plinko drops deterministically via real 2D peg physics.
 */
export function getNextPlinkoBotAction(
  state: PlinkoState,
  rng: RngProvider = defaultRng,
): PlinkoAction | null {
  const botId = getPendingPlinkoBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const totalMarbles = state.settings.marblesPerPlayer;
  if (bot.landedCount >= totalMarbles && bot.score > 0) {
    return {
      type: 'FINISH_MATCH',
      playerId: botId,
      score: bot.score,
      landedCount: totalMarbles,
      jackpots: bot.jackpots,
      bestMultiplier: bot.bestMultiplier,
    };
  }

  let board = createPlinkoBoardFrame(totalMarbles);
  // Rapidly drop all marbles staggered by ~0.18s and simulate to settle cleanly!
  let dropCooldown = 0;
  let ticks = 0;
  while (!board.finished && ticks < 480) {
    ticks += 1;
    if (board.droppedCount < totalMarbles && dropCooldown <= 0) {
      const dx = computePlinkoBotDropX(board, 'normal', rng);
      board = dropPlinkoMarble(board, dx, rng);
      dropCooldown = 4;
    } else {
      dropCooldown -= 1;
    }
    board = stepPlinkoBoardFrame(board, 0.04);
  }

  return {
    type: 'FINISH_MATCH',
    playerId: botId,
    score: Math.max(board.score, 50),
    landedCount: totalMarbles,
    jackpots: board.jackpots,
    bestMultiplier: Math.max(board.bestMultiplier, 0.5),
  };
}
