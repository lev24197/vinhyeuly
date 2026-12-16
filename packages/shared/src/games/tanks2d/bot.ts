import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  getTanks2DCurrentPlayer,
  getTanks2DPlayer,
  simulateTankProjectile,
} from './engine.js';
import {
  TANKS_MAX_ANGLE,
  TANKS_MAX_POWER,
  TANKS_MIN_ANGLE,
  TANKS_MIN_POWER,
  type TankSolvedShot,
  type TankWeaponId,
  type Tanks2DAction,
  type Tanks2DState,
} from './types.js';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function chooseSmartWeapon(
  shooter: Tanks2DState['players'][number],
  targetHp: number,
  turnNumber: number
): TankWeaponId {
  if ((shooter.ammo.heart_nuke ?? 0) > 0 && (targetHp <= 55 || turnNumber >= 3)) {
    return 'heart_nuke';
  }
  if ((shooter.ammo.double ?? 0) > 0 && turnNumber >= 2) {
    return 'double';
  }
  return 'standard';
}

/**
 * Fast <3ms ballistic solver searching angle/power against exact gravity + wind + terrain.
 * Shared by both the Bot AI and the On-Demand `💡 Gợi ý góc bắn` helper!
 */
export function computeBestTankShot(
  state: Tanks2DState,
  playerId?: string,
  forcedWeaponId?: TankWeaponId
): TankSolvedShot {
  const shooter =
    (playerId ? getTanks2DPlayer(state, playerId) : undefined) ??
    getTanks2DCurrentPlayer(state);
  const opponent = state.players.find((p) => p.id !== shooter.id) ?? state.players[0];

  const weaponId: TankWeaponId =
    forcedWeaponId && (shooter.ammo[forcedWeaponId] === null || (shooter.ammo[forcedWeaponId] ?? 0) > 0)
      ? forcedWeaponId
      : shooter.selectedWeapon;

  const evaluateCandidate = (angle: number, power: number) => {
    const sim = simulateTankProjectile({
      terrain: state.terrain,
      shooter,
      tanks: state.players,
      angle,
      power,
      wind: state.wind,
      weaponId: 'standard', // fast 1-shell search, accurate for all weapons
      shotId: 0,
    });
    const enemyDmg = sim.totalDamageByPlayer[opponent.id] ?? 0;
    const selfDmg = sim.totalDamageByPlayer[shooter.id] ?? 0;
    const sh = sim.shells[0];
    const distToEnemy =
      sh.hitType === 'out_of_bounds'
        ? 900
        : Math.hypot(sh.impactX - opponent.x, sh.impactY - (opponent.y - 10));
    const score = enemyDmg * 4.5 - selfDmg * 9 - distToEnemy * 0.25 + (sim.hadDirectHit ? 40 : 0);
    return { score, enemyDmg, path: sh.path };
  };

  let bestAngle = 48;
  let bestPower = 64;
  let bestScore = -Infinity;

  // Stage 1: Coarse 6x7 ballistic sweep (42 evaluations)
  for (let angle = 24; angle <= 74; angle += 10) {
    for (let power = 32; power <= 96; power += 10) {
      const res = evaluateCandidate(angle, power);
      if (res.score > bestScore) {
        bestScore = res.score;
        bestAngle = angle;
        bestPower = power;
      }
    }
  }

  // Stage 2: Fine refinement around best coarse shot (±6° step 2°, ±10% step 2%)
  const refAngle = bestAngle;
  const refPower = bestPower;
  for (let da = -6; da <= 6; da += 2) {
    const a = clamp(refAngle + da, TANKS_MIN_ANGLE, TANKS_MAX_ANGLE);
    for (let dp = -10; dp <= 10; dp += 2) {
      const p = clamp(refPower + dp, TANKS_MIN_POWER, TANKS_MAX_POWER);
      const res = evaluateCandidate(a, p);
      if (res.score > bestScore) {
        bestScore = res.score;
        bestAngle = a;
        bestPower = p;
      }
    }
  }

  // Compute exact preview path for the chosen weapon
  const finalSim = simulateTankProjectile({
    terrain: state.terrain,
    shooter,
    tanks: state.players,
    angle: bestAngle,
    power: bestPower,
    wind: state.wind,
    weaponId,
    shotId: 0,
  });

  return {
    angle: bestAngle,
    power: bestPower,
    weaponId,
    expectedDamage: finalSim.totalDamageByPlayer[opponent.id] ?? 0,
    previewPath: finalSim.shells[0]?.path ?? [],
  };
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('tanks2d', state)`.
 */
export function getPendingTanks2DBotPlayerId(state: Tanks2DState): string | null {
  if (state.phase !== 'playing') return null;
  const active = getTanks2DCurrentPlayer(state);
  return active?.isBot ? active.id : null;
}

export function getNextTanks2DBotAction(
  state: Tanks2DState,
  rng: RngProvider = defaultRng
): Tanks2DAction | null {
  const botId = getPendingTanks2DBotPlayerId(state);
  if (!botId) return null;

  const bot = getTanks2DCurrentPlayer(state);
  const opponent = state.players.find((p) => p.id !== bot.id) ?? state.players[0];
  const weaponId = chooseSmartWeapon(bot, opponent.hp, state.turnNumber);
  const solved = computeBestTankShot(state, bot.id, weaponId);

  // Subtle realistic artillery scatter (±1° angle, ±2% power) so duels stay exciting yet decisive
  const jitterAngle = Math.round((rng.nextFloat() * 2 - 1) * 1.2);
  const jitterPower = Math.round((rng.nextFloat() * 2 - 1) * 2.2);

  return {
    type: 'FIRE_SHOT',
    playerId: bot.id,
    angle: clamp(solved.angle + jitterAngle, TANKS_MIN_ANGLE, TANKS_MAX_ANGLE),
    power: clamp(solved.power + jitterPower, TANKS_MIN_POWER, TANKS_MAX_POWER),
    weaponId,
  };
}
