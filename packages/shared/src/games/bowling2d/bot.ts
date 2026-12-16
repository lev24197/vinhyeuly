import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  clampBowlingStartX,
  createBowlingLaneFrame,
  launchBowlingBall,
  stepBowlingLaneFrame,
} from './engine.js';
import {
  BOWLING_FOUL_LINE_Y,
  BOWLING_LANE_CENTER_X,
  type Bowling2DAction,
  type Bowling2DState,
  type BowlingBotDifficulty,
  type BowlingLaneFrame,
  type BowlingThrowParams,
} from './types.js';

/**
 * Exact O(1) bot detector for `dispatch.ts` parity:
 * Returns an unfinished bot ONLY when all humans finished or all players are bots,
 * so the UI drives a live 60fps parallel Rival Bot bowling lane while humans bowl!
 */
export function getPendingBowling2DBotPlayerId(state: Bowling2DState): string | null {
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
 * Computes a realistic bowling throw aimed at the strike pocket (full rack) or
 * remaining standing pins' centroid (spare pickup), with calibrated scatter per difficulty.
 */
export function computeBowlingBotThrow(
  lane: BowlingLaneFrame,
  difficulty: BowlingBotDifficulty = 'normal',
  rng: RngProvider = defaultRng,
): BowlingThrowParams {
  const standing = lane.pins.filter((p) => p.standing);
  const scatter =
    difficulty === 'hard' ? 1.8 : difficulty === 'normal' ? 4.4 : 8.5;
  const jitterAngle = (rng.nextFloat() * 2 - 1) * scatter;
  const jitterX = (rng.nextFloat() * 2 - 1) * (scatter * 2.2);

  if (standing.length >= 9 || standing.length === 0) {
    // Pocket strike throw with gentle hook curve
    const hookSign = rng.nextFloat() < 0.5 ? -1 : 1;
    const startX = clampBowlingStartX(BOWLING_LANE_CENTER_X - hookSign * 14 + jitterX);
    const angleDeg = Math.max(-14, Math.min(14, hookSign * 4.5 + jitterAngle));
    const spin = hookSign * (0.28 + rng.nextFloat() * 0.22);
    return { startX, angleDeg, spin, power: 0.96 + rng.nextFloat() * 0.1 };
  }

  // Spare pickup: aim directly at remaining pins centroid
  let sumX = 0;
  let sumY = 0;
  for (const p of standing) {
    sumX += p.x;
    sumY += p.y;
  }
  const targetX = sumX / standing.length;
  const targetY = sumY / standing.length;
  const startX = clampBowlingStartX(targetX + jitterX * 0.8);
  const dx = targetX - startX;
  const dy = Math.max(80, BOWLING_FOUL_LINE_Y - targetY);
  const idealAngle = (Math.atan2(dx, dy) * 180) / Math.PI;

  return {
    startX,
    angleDeg: Math.max(-16, Math.min(16, idealAngle + jitterAngle)),
    spin: (rng.nextFloat() * 2 - 1) * 0.12,
    power: 0.95 + rng.nextFloat() * 0.1,
  };
}

/**
 * Simulates any remaining frames of the Bot's 5-frame bowling match cleanly using real physics.
 */
export function getNextBowling2DBotAction(
  state: Bowling2DState,
  rng: RngProvider = defaultRng,
): Bowling2DAction | null {
  const botId = getPendingBowling2DBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const totalFrames = state.settings.totalFrames;
  let lane = createBowlingLaneFrame(totalFrames);

  // If the UI already recorded full/partial frames for this bot, preserve them cleanly
  if (bot.rolls.length > 0 && bot.framesCompleted >= totalFrames) {
    return {
      type: 'FINISH_MATCH',
      playerId: botId,
      rolls: bot.rolls,
      score: bot.score,
      strikes: bot.strikes,
      spares: bot.spares,
    };
  }

  // Run fast deterministic 5-frame physics simulation (max ~15 rolls)
  let guard = 0;
  while (!lane.scoreboard.isFinished && guard < 20) {
    guard += 1;
    const throwParams = computeBowlingBotThrow(lane, 'normal', rng);
    lane = launchBowlingBall(lane, throwParams);
    let ticks = 0;
    while (lane.ball.rolling && ticks < 160) {
      lane = stepBowlingLaneFrame(lane, 0.04);
      ticks += 1;
    }
  }

  return {
    type: 'FINISH_MATCH',
    playerId: botId,
    rolls: lane.rolls,
    score: lane.scoreboard.totalScore,
    strikes: lane.scoreboard.strikes,
    spares: lane.scoreboard.spares,
  };
}
