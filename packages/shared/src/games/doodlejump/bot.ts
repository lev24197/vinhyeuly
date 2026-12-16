import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import { wrappedDeltaX } from './engine.js';
import {
  DOODLE_GRAVITY,
  DOODLE_JUMPER_RADIUS,
  DOODLE_MAX_VX,
  DOODLE_POINTS_PER_METER,
  DOODLE_STAR_BONUS,
  type DoodleJumpAction,
  type DoodleJumpBotDifficulty,
  type DoodleJumpFrame,
  type DoodleJumpInput,
  type DoodleJumpState,
  type DoodlePlatform,
} from './types.js';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function predictPlatformX(plat: DoodlePlatform, tSec: number, arenaWidth: number): number {
  if (plat.kind !== 'moving' || plat.vx === 0 || tSec <= 0) return plat.x;
  const minX = plat.width * 0.5 + 10;
  const maxX = arenaWidth - plat.width * 0.5 - 10;
  const span = Math.max(1, maxX - minX);
  const raw = plat.x - minX + plat.vx * tSec;
  const cycle = span * 2;
  let mod = raw % cycle;
  if (mod < 0) mod += cycle;
  return mod <= span ? minX + mod : maxX - (mod - span);
}

/**
 * Live 60fps Rival Bot steering controller!
 * Uses kinematic fall-time prediction + toroidal screen wrap to land safely on
 * high clouds, prioritize golden spring trampolines, and grab floating Heart Stars.
 */
export function computeDoodleJumpBotInput(
  frame: DoodleJumpFrame,
  difficulty: DoodleJumpBotDifficulty = 'normal'
): DoodleJumpInput {
  if (frame.finished) return { steer: 0 };

  const activePlatforms = frame.platforms.filter((p) => !p.broken);
  if (activePlatforms.length === 0) return { steer: 0 };

  const footY = frame.playerY + DOODLE_JUMPER_RADIUS;
  const kp = difficulty === 'hard' ? 7.6 : difficulty === 'normal' ? 6.2 : 4.8;
  const maxSteer = difficulty === 'hard' ? 1.0 : difficulty === 'normal' ? 0.9 : 0.76;
  const deadzone = difficulty === 'hard' ? 4 : difficulty === 'normal' ? 7 : 10;

  let chosenTargetX: number | null = null;

  // 1. While rising fast, snatch any nearby uncollected Heart Star directly overhead
  if (frame.playerVy < -140 && difficulty !== 'easy') {
    let bestStarDist = Infinity;
    for (const star of frame.stars) {
      if (star.collected) continue;
      if (star.y > frame.playerY + 6 || star.y < frame.playerY - 115) continue;
      const dx = Math.abs(wrappedDeltaX(frame.playerX, star.x, frame.width));
      if (dx <= 88 && dx < bestStarDist) {
        bestStarDist = dx;
        chosenTargetX = star.x;
      }
    }
  }

  // 2. Rising toward apex: pre-align over the highest reachable platform just below apex
  if (chosenTargetX === null && frame.playerVy < -40) {
    const timeToApex = -frame.playerVy / DOODLE_GRAVITY;
    const apexFootY = footY + frame.playerVy * timeToApex + 0.5 * DOODLE_GRAVITY * timeToApex * timeToApex;

    let bestScore = -Infinity;
    for (const plat of activePlatforms) {
      const platTop = plat.y - plat.height * 0.5;
      if (platTop < apexFootY + 8 || platTop > frame.cameraY + frame.height - 16) continue;

      const dropDist = Math.max(0, platTop - apexFootY);
      const tLand = timeToApex + Math.sqrt((2 * dropDist) / DOODLE_GRAVITY);
      const predX = predictPlatformX(plat, tLand, frame.width);
      const dx = Math.abs(wrappedDeltaX(frame.playerX, predX, frame.width));
      const maxReach = DOODLE_MAX_VX * maxSteer * tLand * 0.88 + plat.width * 0.35;
      if (dx > maxReach) continue;

      let value = -(platTop - apexFootY) * 1.4 - dx * 0.28;
      if (plat.kind === 'spring') value += 155;
      if (plat.kind === 'fragile') value -= 24;
      if (value > bestScore) {
        bestScore = value;
        chosenTargetX = predX;
      }
    }
  }

  // 3. Falling (or fallback): lock onto the highest reachable platform beneath feet!
  if (chosenTargetX === null) {
    let bestScore = -Infinity;
    let emergencyX: number | null = null;
    let emergencyDist = Infinity;

    for (const plat of activePlatforms) {
      const platTop = plat.y - plat.height * 0.5;
      if (platTop < footY - 6 || platTop > frame.cameraY + frame.height + 14) continue;

      const dy = Math.max(0, platTop - footY);
      const vy = Math.max(0, frame.playerVy);
      const disc = vy * vy + 2 * DOODLE_GRAVITY * dy;
      const tFall = (-vy + Math.sqrt(Math.max(0, disc))) / DOODLE_GRAVITY;
      const predX = predictPlatformX(plat, tFall, frame.width);
      const dx = Math.abs(wrappedDeltaX(frame.playerX, predX, frame.width));

      if (dx < emergencyDist) {
        emergencyDist = dx;
        emergencyX = predX;
      }

      const maxReach = DOODLE_MAX_VX * maxSteer * tFall * 0.92 + plat.width * 0.42;
      if (dx > maxReach) continue;

      let value = -dy * 1.35 - dx * 0.36;
      if (plat.kind === 'spring') value += 165;
      if (plat.kind === 'fragile') value -= 20;
      if (value > bestScore) {
        bestScore = value;
        chosenTargetX = predX;
      }
    }

    if (chosenTargetX === null) {
      chosenTargetX = emergencyX;
    }
  }

  if (chosenTargetX === null) return { steer: 0 };

  const dx = wrappedDeltaX(frame.playerX, chosenTargetX, frame.width);
  if (Math.abs(dx) <= deadzone && Math.abs(frame.playerVx) < 40) {
    return { steer: 0 };
  }

  const desiredVx = clamp(dx * kp, -DOODLE_MAX_VX, DOODLE_MAX_VX);
  const steer = clamp(
    (desiredVx - frame.playerVx * 0.14) / DOODLE_MAX_VX,
    -maxSteer,
    maxSteer
  );
  return { steer };
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('doodlejump', state)`.
 * - Returns an unfinished bot ONLY when all humans finished OR all players are bots.
 * - Returns `null` while humans are still climbing so the 60fps canvas drives the Rival Bot!
 */
export function getPendingDoodleJumpBotPlayerId(state: DoodleJumpState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextDoodleJumpBotAction(
  state: DoodleJumpState,
  rng: RngProvider = defaultRng
): DoodleJumpAction | null {
  const botId = getPendingDoodleJumpBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const hasLiveScore = bot.score > 0 || bot.maxAltitudeMeters > 0;
  const fallbackAlt = 210 + Math.floor(rng.nextFloat() * 240);
  const fallbackStars = 3 + Math.floor(rng.nextFloat() * 6);
  const fallbackSprings = 2 + Math.floor(rng.nextFloat() * 5);
  const fallbackScore =
    fallbackAlt * DOODLE_POINTS_PER_METER + fallbackStars * DOODLE_STAR_BONUS;

  return {
    type: 'FINISH_CLIMB',
    playerId: bot.id,
    score: hasLiveScore ? bot.score : fallbackScore,
    maxAltitudeMeters: hasLiveScore ? bot.maxAltitudeMeters : fallbackAlt,
    starsCollected: hasLiveScore ? bot.starsCollected : fallbackStars,
    springsHit: hasLiveScore ? bot.springsHit : fallbackSprings,
    endReason: 'timeout',
  };
}
