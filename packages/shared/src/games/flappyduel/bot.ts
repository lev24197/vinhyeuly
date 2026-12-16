import type { RngProvider } from '../monopoly/types.js';
import {
  FLAPPY_BIRD_RADIUS,
  FLAPPY_BIRD_X,
  FLAPPY_FLAP_VELOCITY,
  FLAPPY_GRAVITY,
  FLAPPY_PIPE_WIDTH,
  type FlappyArenaFrame,
  type FlappyBotDifficulty,
  type FlappyDuelAction,
  type FlappyDuelState,
  type FlappyPipe,
} from './types.js';

const FLAP_APEX_RISE = (FLAPPY_FLAP_VELOCITY * FLAPPY_FLAP_VELOCITY) / (2 * FLAPPY_GRAVITY);

/**
 * Smart predictive Flappy Bird controller aiming smoothly through upcoming pipe gaps.
 * Uses exact flap apex rise math so flaps never bump overhead pipes while clearing lower lips.
 */
export function chooseFlappyBotFlap(
  frame: FlappyArenaFrame,
  difficulty: FlappyBotDifficulty = 'medium',
  birdIndex: 0 | 1 = 1
): boolean {
  const bird = frame.birds[birdIndex];
  if (!bird || !bird.alive) return false;
  if (!frame.started) return false;

  // Locate any pipe currently overlapping bird horizontally + the next upcoming pipe
  let currentPipe: FlappyPipe | null = null;
  let nextPipe: FlappyPipe | null = null;

  for (let i = 0; i < frame.pipes.length; i += 1) {
    const p = frame.pipes[i];
    if (
      p.x <= FLAPPY_BIRD_X + FLAPPY_BIRD_RADIUS + 8 &&
      p.x + FLAPPY_PIPE_WIDTH >= FLAPPY_BIRD_X - FLAPPY_BIRD_RADIUS - 4
    ) {
      currentPipe = p;
    }
    if (!nextPipe && p.x + FLAPPY_PIPE_WIDTH >= FLAPPY_BIRD_X - FLAPPY_BIRD_RADIUS) {
      nextPipe = p;
    }
  }

  // Emergency ground safety check
  if (bird.y > frame.groundY - 36 && bird.vy > 0) {
    return true;
  }

  const targetPipe = nextPipe ?? currentPipe;
  let targetY = targetPipe ? targetPipe.gapY : frame.groundY * 0.48;

  // In hard mode, gently bias toward golden Heart Coin while staying safely centered
  if (difficulty === 'hard' && targetPipe && targetPipe.hasCoin && !targetPipe.coinCollectedBy[bird.id]) {
    const coinBias = Math.max(-5, Math.min(10, targetPipe.coinOffsetY * 0.35));
    targetY += coinBias;
  }

  // Difficulty-scaled human wobble
  if (difficulty === 'medium' && targetPipe) {
    targetY += Math.sin(frame.elapsed * 2.1 + targetPipe.id * 1.7) * 10;
  } else if (difficulty === 'easy' && targetPipe) {
    targetY += Math.sin(frame.elapsed * 2.6 + targetPipe.id * 2.3) * 20;
  }

  // Compute safe ceiling from any overhead or imminent pipe so a flap apex cannot hit the top lip
  const imminentPipe =
    nextPipe && nextPipe.x <= FLAPPY_BIRD_X + 75 ? nextPipe : null;
  let ceilingY = 8;
  if (currentPipe) {
    ceilingY = Math.max(ceilingY, currentPipe.gapY - currentPipe.gapHeight * 0.5);
  }
  if (imminentPipe) {
    ceilingY = Math.max(ceilingY, imminentPipe.gapY - imminentPipe.gapHeight * 0.5);
  }

  // Emergency current pipe lower-lip guard
  if (currentPipe) {
    const currentFloor = currentPipe.gapY + currentPipe.gapHeight * 0.5 - FLAPPY_BIRD_RADIUS - 6;
    if (bird.y >= currentFloor && bird.vy > -30) {
      return true;
    }
  }

  // Never flap if the flap apex would strike the overhead pipe lip
  const projectedApexY = bird.y - FLAP_APEX_RISE;
  if (projectedApexY < ceilingY + FLAPPY_BIRD_RADIUS + 2) {
    return false;
  }

  // Flap from slightly below targetY so the ~54px flap arc sails right through the gap center
  const triggerOffset = difficulty === 'hard' ? 22 : difficulty === 'medium' ? 24 : 27;
  const lookaheadSec = difficulty === 'hard' ? 0.025 : 0.015;
  const nextY = bird.y + bird.vy * lookaheadSec;

  if (nextY >= targetY + triggerOffset && bird.vy > -40) {
    return true;
  }

  return false;
}

/**
 * Exact O(1) pending bot turn resolver for shared dispatch.ts wiring:
 * - round_over -> bot player advances round cleanly
 * - playing && all players are bots -> players[0] drives Bot-vs-Bot stress simulations
 * - playing with a human -> returns null (live 60fps canvas drives the rival ghost bot!)
 */
export function getPendingFlappyDuelBotPlayerId(state: FlappyDuelState): string | null {
  if (state.phase === 'round_over') {
    return state.players.find((p) => p.isBot)?.id ?? null;
  }
  if (
    state.phase === 'playing' &&
    state.players.length > 0 &&
    state.players.every((p) => p.isBot)
  ) {
    return state.players[0].id;
  }
  return null;
}

export function getNextFlappyDuelBotAction(
  state: FlappyDuelState,
  rng?: RngProvider
): FlappyDuelAction | null {
  if (state.phase === 'game_over') {
    return null;
  }

  if (state.phase === 'round_over') {
    const bot = state.players.find((p) => p.isBot);
    return bot ? { type: 'NEXT_ROUND', playerId: bot.id } : null;
  }

  if (state.phase !== 'playing') {
    return null;
  }

  // Human-vs-Bot live play runs on the 60fps Canvas loop
  if (state.players.length === 0 || !state.players.every((p) => p.isBot)) {
    return null;
  }

  // Pure Bot-vs-Bot deterministic flight progression for stress tests
  const totalPipes = state.players.reduce((acc, p) => acc + p.pipesCleared, 0);
  const actor = state.players[totalPipes % state.players.length];
  if (!actor || !actor.alive) return null;

  const roll = rng ? rng.nextFloat() : ((totalPipes * 29 + state.roundNumber * 17) % 100) / 100;
  // Occasional crash on deep flights, otherwise crisp pipe clears toward targetPipes
  if (actor.pipesCleared >= Math.floor(state.settings.targetPipes * 0.45) && roll > 0.88) {
    return {
      type: 'PLAYER_CRASH',
      playerId: actor.id,
      pipesCleared: actor.pipesCleared,
      coins: actor.coins,
    };
  }

  const stepPipes = Math.min(state.settings.targetPipes, actor.pipesCleared + (roll > 0.45 ? 3 : 2));
  const bonusCoin = roll > 0.35 ? 1 : 0;
  return {
    type: 'REPORT_FLIGHT',
    playerId: actor.id,
    pipesCleared: stepPipes,
    coins: actor.coins + bonusCoin,
  };
}
