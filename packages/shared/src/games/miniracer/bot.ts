import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import { RACER_CENTERLINE_WAYPOINTS } from './engine.js';
import type {
  MiniRacerAction,
  MiniRacerBotDifficulty,
  MiniRacerState,
  RacerCarState,
  RacerStepInput,
} from './types.js';

function wrapAngleRad(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * Smooth waypoint lookahead steering for live 60fps Rival Bot kart racing.
 * Reliably completes all 3 laps cleanly without ever getting stuck!
 */
export function computeMiniRacerBotInput(
  car: RacerCarState,
  difficulty: MiniRacerBotDifficulty = 'normal'
): RacerStepInput {
  if (car.finished) {
    return { steer: 0, nitro: false, speedScale: 1 };
  }

  const wps = RACER_CENTERLINE_WAYPOINTS;
  let nearestIdx = 0;
  let nearestDistSq = Infinity;
  for (let i = 0; i < wps.length; i++) {
    const dx = wps[i].x - car.x;
    const dy = wps[i].y - car.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < nearestDistSq) {
      nearestDistSq = dSq;
      nearestIdx = i;
    }
  }

  // Aim 2 waypoints ahead along the CCW racing line for clean apexes!
  const target = wps[(nearestIdx + 2) % wps.length];
  const desiredHeading = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = wrapAngleRad(desiredHeading - car.heading);

  const deadzone = difficulty === 'easy' ? 0.14 : 0.08;
  const steer: -1 | 0 | 1 = diff > deadzone ? 1 : diff < -deadzone ? -1 : 0;

  const speedScale =
    difficulty === 'easy' ? 0.86 : difficulty === 'normal' ? 0.96 : 1.04;
  const useNitro =
    Math.abs(diff) < 0.24 &&
    (car.nitroActive ? car.nitro > 12 : car.nitro >= (difficulty === 'hard' ? 42 : 68));

  return {
    steer,
    nitro: useNitro,
    speedScale,
  };
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('miniracer', state)`.
 * - Returns an unfinished bot ONLY when all human players finished OR all players are bots.
 * - Returns `null` while humans are still racing so the 60fps canvas drives the Rival Bot live!
 */
export function getPendingMiniRacerBotPlayerId(state: MiniRacerState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextMiniRacerBotAction(
  state: MiniRacerState,
  rng: RngProvider = defaultRng
): MiniRacerAction | null {
  const botId = getPendingMiniRacerBotPlayerId(state);
  if (!botId) return null;

  const baseLapMs = 5900 + Math.round(rng.nextFloat() * 1100);
  const totalMs = baseLapMs * state.totalLaps + Math.round(rng.nextFloat() * 900);
  const bestLapMs = Math.max(4800, baseLapMs - Math.round(rng.nextFloat() * 400));

  return {
    type: 'FINISH_RACE',
    playerId: botId,
    finishMs: totalMs,
    bestLapMs,
  };
}
