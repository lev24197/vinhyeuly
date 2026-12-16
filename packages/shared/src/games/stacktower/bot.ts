import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  createStackTowerArena,
  dropStackTowerBlock,
  stepStackTowerArena,
} from './engine.js';
import type {
  StackTowerAction,
  StackTowerArena,
  StackTowerBotDifficulty,
  StackTowerState,
} from './types.js';

/**
 * Exact O(1) bot detector for `dispatch.ts` parity:
 * Returns an unfinished bot ONLY when all humans are finished OR all players are bots,
 * so the UI drives a smooth live 60fps parallel Rival Bot simulation while the human plays!
 */
export function getPendingStackTowerBotPlayerId(state: StackTowerState): string | null {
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
 * Live 60fps Rival Bot drop trigger:
 * Evaluates whether the bot should release its oscillating slab on the current frame.
 */
export function computeStackTowerBotDrop(
  arena: StackTowerArena,
  difficulty: StackTowerBotDifficulty,
  rng: RngProvider = defaultRng,
): boolean {
  if (arena.finished) return false;
  const top = arena.blocks[arena.blocks.length - 1];
  if (!top) return false;

  const activeCenter = arena.active.x + arena.active.width / 2;
  const topCenter = top.x + top.width / 2;
  const diff = Math.abs(activeCenter - topCenter);

  // Calibrated alignment windows & slight human-like hesitation/imperfection
  if (difficulty === 'hard') {
    if (diff <= 5.5) return rng.nextFloat() < 0.85;
    if (diff <= 11 && arena.floors > 18) return rng.nextFloat() < 0.32;
    return false;
  }

  if (difficulty === 'normal') {
    if (diff <= 8) return rng.nextFloat() < 0.68;
    if (diff <= 18) return rng.nextFloat() < 0.16;
    return false;
  }

  // Easy
  if (diff <= 14) return rng.nextFloat() < 0.45;
  if (diff <= 28) return rng.nextFloat() < 0.12;
  return false;
}

/**
 * Simulates a complete realistic Bot tower run deterministically via `rng` for stress tests & post-human finish.
 */
export function getNextStackTowerBotAction(
  state: StackTowerState,
  rng: RngProvider = defaultRng,
): StackTowerAction | null {
  const botId = getPendingStackTowerBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  // If the UI already reported live progress for this bot, respect it as minimum!
  if (bot.floors > 0 && bot.score > 0) {
    return {
      type: 'FINISH_RUN',
      playerId: botId,
      score: bot.score,
      floors: bot.floors,
      bestStreak: bot.bestStreak,
      perfectCount: bot.perfectCount,
    };
  }

  // Simulate an authentic physics tower run (10..26 floors typical)
  let arena = createStackTowerArena(Math.floor(rng.nextFloat() * 360));
  const maxSimFrames = 1400;
  let cooldown = 0;

  for (let frame = 0; frame < maxSimFrames && !arena.finished && arena.floors < 28; frame += 1) {
    arena = stepStackTowerArena(arena, 1 / 60);
    if (cooldown > 0) {
      cooldown -= 1;
      continue;
    }
    if (computeStackTowerBotDrop(arena, 'normal', rng)) {
      const dropped = dropStackTowerBlock(arena);
      arena = dropped.arena;
      cooldown = 16;
    }
  }

  return {
    type: 'FINISH_RUN',
    playerId: botId,
    score: Math.max(arena.score, 20),
    floors: Math.max(arena.floors, 2),
    bestStreak: arena.maxStreak,
    perfectCount: arena.perfectCount,
  };
}
