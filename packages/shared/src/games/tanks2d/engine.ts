import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_TANKS_2D_SETTINGS,
  TANKS_ARENA_H,
  TANKS_ARENA_W,
  TANKS_GRAVITY,
  TANKS_MAX_ANGLE,
  TANKS_MAX_HP,
  TANKS_MAX_POWER,
  TANKS_MAX_TURNS,
  TANKS_MAX_WIND,
  TANKS_MIN_ANGLE,
  TANKS_MIN_POWER,
  TANKS_MIN_WIND,
  TANKS_TERRAIN_COLS,
  TANKS_TURRET_LEN,
  TANKS_WIND_ACCEL_SCALE,
  TANK_WEAPONS,
  type TankPoint,
  type TankShellDamage,
  type TankShellTrajectory,
  type TankShotOutcome,
  type TankSide,
  type TankWeaponId,
  type Tanks2DAction,
  type Tanks2DActionResult,
  type Tanks2DPlayer,
  type Tanks2DSettings,
  type Tanks2DState,
} from './types.js';

let tanksLogCounter = 1;

const TANK_COLORS: readonly [string, string] = ['#FB7185', '#22D3EE'];
const TERRAIN_FLOOR_Y = TANKS_ARENA_H - 18;
const TERRAIN_CEILING_Y = 178;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<Tanks2DSettings>): Tanks2DSettings {
  const maxHp = clamp(
    typeof partial?.maxHp === 'number' && Number.isFinite(partial.maxHp)
      ? Math.round(partial.maxHp)
      : DEFAULT_TANKS_2D_SETTINGS.maxHp,
    50,
    200
  );
  return { maxHp };
}

export function powerToMuzzleSpeed(power: number): number {
  const p = clamp(power, TANKS_MIN_POWER, TANKS_MAX_POWER);
  return 175 + ((p - TANKS_MIN_POWER) / (TANKS_MAX_POWER - TANKS_MIN_POWER)) * 485;
}

export function rollTankWind(rng: RngProvider = defaultRng): number {
  const span = TANKS_MAX_WIND - TANKS_MIN_WIND + 1;
  return TANKS_MIN_WIND + Math.floor(rng.nextFloat() * span);
}

/**
 * Generates a 128-column smooth rolling hill heightmap (y in canvas coordinates: smaller y = higher hill).
 * Guarantees comfortable perches for Left & Right tanks plus an exciting central sunset ridge!
 */
export function generateTankTerrain(rng: RngProvider = defaultRng): number[] {
  const phase1 = rng.nextFloat() * Math.PI * 2;
  const phase2 = rng.nextFloat() * Math.PI * 2;
  const ridgeAmp = 42 + rng.nextFloat() * 44; // central hill height
  const ridgeCenter = 0.44 + rng.nextFloat() * 0.12;
  const baseLine = 316 + (rng.nextFloat() * 18 - 9);

  const raw: number[] = [];
  for (let i = 0; i < TANKS_TERRAIN_COLS; i++) {
    const t = i / (TANKS_TERRAIN_COLS - 1);
    const hillDist = (t - ridgeCenter) / 0.21;
    const centralRidge = Math.exp(-hillDist * hillDist) * ridgeAmp;
    const wave1 = Math.sin(t * Math.PI * 3.2 + phase1) * 18;
    const wave2 = Math.cos(t * Math.PI * 6.4 + phase2) * 8;
    const y = baseLine - centralRidge + wave1 + wave2;
    raw.push(clamp(Math.round(y), TERRAIN_CEILING_Y, 362));
  }

  // Smooth slightly around tank perches (t ~ 0.16 and t ~ 0.84) for stable footing
  const terrain = [...raw];
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < TANKS_TERRAIN_COLS - 1; i++) {
      terrain[i] = Math.round((terrain[i - 1] + terrain[i] * 2 + terrain[i + 1]) / 4);
    }
  }
  return terrain;
}

export function sampleTerrainY(terrain: readonly number[], x: number): number {
  const cols = terrain.length;
  if (cols === 0) return 320;
  const clampedX = clamp(x, 0, TANKS_ARENA_W);
  const fIdx = (clampedX / TANKS_ARENA_W) * (cols - 1);
  const lo = Math.floor(fIdx);
  const hi = Math.min(cols - 1, lo + 1);
  const frac = fIdx - lo;
  return terrain[lo] * (1 - frac) + terrain[hi] * frac;
}

export function carveTerrainCrater(
  terrain: readonly number[],
  impactX: number,
  impactY: number,
  craterRadius: number
): number[] {
  const next = [...terrain];
  const cols = next.length;
  const rSq = craterRadius * craterRadius;

  for (let i = 0; i < cols; i++) {
    const colX = (i / (cols - 1)) * TANKS_ARENA_W;
    const dx = colX - impactX;
    const dxSq = dx * dx;
    if (dxSq >= rSq) continue;

    const depth = Math.sqrt(rSq - dxSq);
    const craterBottomY = impactY + depth;
    if (craterBottomY > next[i]) {
      next[i] = Math.min(TERRAIN_FLOOR_Y, Math.round(craterBottomY));
    }
  }

  return next;
}

export function getTankMuzzlePosition(
  tank: Pick<Tanks2DPlayer, 'x' | 'y' | 'side'>,
  angleDeg: number
): TankPoint {
  const rad = (clamp(angleDeg, TANKS_MIN_ANGLE, TANKS_MAX_ANGLE) * Math.PI) / 180;
  const dir = tank.side === 0 ? 1 : -1;
  const pivotX = tank.x;
  const pivotY = tank.y - 12;
  return {
    x: pivotX + dir * Math.cos(rad) * TANKS_TURRET_LEN,
    y: pivotY - Math.sin(rad) * TANKS_TURRET_LEN,
  };
}

export interface SimulateTankShotParams {
  terrain: readonly number[];
  shooter: Pick<Tanks2DPlayer, 'id' | 'x' | 'y' | 'side'>;
  tanks: readonly Pick<Tanks2DPlayer, 'id' | 'x' | 'y' | 'side' | 'hp'>[];
  angle: number;
  power: number;
  wind: number;
  weaponId: TankWeaponId;
  shotId?: number;
}

/**
 * Exact deterministic wind + gravity artillery simulator.
 * Handles multi-shell weapons, crater carving, direct hits, and smooth splash damage falloff.
 */
export function simulateTankProjectile(params: SimulateTankShotParams): TankShotOutcome {
  const weapon = TANK_WEAPONS[params.weaponId] ?? TANK_WEAPONS.standard;
  const baseAngle = clamp(params.angle, TANKS_MIN_ANGLE, TANKS_MAX_ANGLE);
  const clampedPower = clamp(params.power, TANKS_MIN_POWER, TANKS_MAX_POWER);
  const windAccel = params.wind * TANKS_WIND_ACCEL_SCALE;

  const beforeTerrain = [...params.terrain];
  let workingTerrain = [...params.terrain];
  const beforeTankY: Record<string, number> = {};
  for (const tk of params.tanks) {
    beforeTankY[tk.id] = tk.y;
  }

  const totalDamageByPlayer: Record<string, number> = {};
  for (const tk of params.tanks) totalDamageByPlayer[tk.id] = 0;

  const shells: TankShellTrajectory[] = [];
  let hadDirectHit = false;

  const dt = 0.0125; // 80Hz physics integration
  const maxSteps = 560; // up to 7 seconds flight

  for (let sIdx = 0; sIdx < weapon.shells; sIdx++) {
    const spreadOffset =
      weapon.shells === 1
        ? 0
        : (sIdx - (weapon.shells - 1) * 0.5) * weapon.spreadDeg;
    const shellAngle = clamp(baseAngle + spreadOffset, 5, 88);
    const rad = (shellAngle * Math.PI) / 180;
    const dir = params.shooter.side === 0 ? 1 : -1;
    const speed = powerToMuzzleSpeed(clampedPower);

    const muzzle = getTankMuzzlePosition(params.shooter, shellAngle);
    let x = muzzle.x;
    let y = muzzle.y;
    let vx = dir * Math.cos(rad) * speed;
    let vy = -Math.sin(rad) * speed;

    const path: TankPoint[] = [{ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }];
    let hitType: 'direct' | 'terrain' | 'out_of_bounds' = 'out_of_bounds';
    let directTargetId: string | null = null;

    for (let step = 1; step <= maxSteps; step++) {
      const elapsed = step * dt;
      vx += windAccel * dt;
      vy += TANKS_GRAVITY * dt;
      x += vx * dt;
      y += vy * dt;

      if (step % 2 === 0) {
        path.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
      }

      // Check off-screen termination
      if (x < -28 || x > TANKS_ARENA_W + 28 || y > TANKS_ARENA_H + 28) {
        hitType = 'out_of_bounds';
        break;
      }

      // Check direct hit against tank hulls (grace period 0.09s for shooter's own barrel)
      let hitTank = false;
      for (const tk of params.tanks) {
        if (tk.hp <= 0) continue;
        if (tk.id === params.shooter.id && elapsed < 0.09) continue;
        const tankCenterY = sampleTerrainY(workingTerrain, tk.x) - 10;
        const dist = Math.hypot(x - tk.x, y - tankCenterY);
        if (dist <= 19) {
          hitType = 'direct';
          directTargetId = tk.id;
          hitTank = true;
          break;
        }
      }
      if (hitTank) {
        path.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
        break;
      }

      // Check terrain impact
      if (x >= 0 && x <= TANKS_ARENA_W) {
        const groundY = sampleTerrainY(workingTerrain, x);
        if (y >= groundY) {
          y = groundY;
          hitType = 'terrain';
          path.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
          break;
        }
      }
    }

    const damages: TankShellDamage[] = [];
    if (hitType !== 'out_of_bounds') {
      // Evaluate splash & direct damage BEFORE tank drops
      for (const tk of params.tanks) {
        if (tk.hp <= 0) continue;
        const tankCenterY = sampleTerrainY(workingTerrain, tk.x) - 10;
        const dist = Math.hypot(x - tk.x, y - tankCenterY);
        const isDirect = hitType === 'direct' && tk.id === directTargetId;

        if (isDirect) {
          hadDirectHit = true;
          damages.push({ playerId: tk.id, damage: weapon.damage, direct: true });
          totalDamageByPlayer[tk.id] = (totalDamageByPlayer[tk.id] ?? 0) + weapon.damage;
        } else if (dist <= weapon.blastRadius + 14) {
          const falloff = Math.max(0.28, 1 - (dist / (weapon.blastRadius + 16)) * 0.72);
          const dmg = Math.max(4, Math.round(weapon.damage * falloff));
          damages.push({ playerId: tk.id, damage: dmg, direct: false });
          totalDamageByPlayer[tk.id] = (totalDamageByPlayer[tk.id] ?? 0) + dmg;
        }
      }

      workingTerrain = carveTerrainCrater(workingTerrain, x, y, weapon.craterRadius);
    }

    shells.push({
      path,
      impactX: Math.round(x * 10) / 10,
      impactY: Math.round(y * 10) / 10,
      hitType,
      craterRadius: weapon.craterRadius,
      blastRadius: weapon.blastRadius,
      damages,
    });
  }

  return {
    shotId: params.shotId ?? 1,
    shooterId: params.shooter.id,
    weaponId: weapon.id,
    angle: baseAngle,
    power: clampedPower,
    wind: params.wind,
    shells,
    totalDamageByPlayer,
    hadDirectHit,
    beforeTerrain,
    updatedTerrain: workingTerrain,
    beforeTankY,
  };
}

// ============================================================================
// Match State Machine (Turn-Based Artillery Duel, Wrong-Turn Guard, Rematch)
// ============================================================================

function addTanksLog(
  state: Tanks2DState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `tanks_${rng.now()}_${tanksLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneTanks2DState(state: Tanks2DState): Tanks2DState {
  return {
    ...state,
    settings: { ...state.settings },
    terrain: [...state.terrain],
    players: state.players.map((p) => ({
      ...p,
      ammo: { ...p.ammo },
    })),
    scores: { ...state.scores },
    lastShot: state.lastShot
      ? {
          ...state.lastShot,
          shells: state.lastShot.shells.map((sh) => ({
            ...sh,
            path: sh.path.map((pt) => ({ ...pt })),
            damages: sh.damages.map((d) => ({ ...d })),
          })),
          totalDamageByPlayer: { ...state.lastShot.totalDamageByPlayer },
          beforeTerrain: [...state.lastShot.beforeTerrain],
          updatedTerrain: [...state.lastShot.updatedTerrain],
          beforeTankY: { ...state.lastShot.beforeTankY },
        }
      : null,
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getTanks2DPlayer(
  state: Tanks2DState,
  playerId: string
): Tanks2DPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getTanks2DCurrentPlayer(state: Tanks2DState): Tanks2DPlayer {
  return state.players[state.currentTurnIndex] ?? state.players[0];
}

function createFreshAmmo(): Record<TankWeaponId, number | null> {
  return {
    standard: TANK_WEAPONS.standard.initialAmmo,
    double: TANK_WEAPONS.double.initialAmmo,
    heart_nuke: TANK_WEAPONS.heart_nuke.initialAmmo,
  };
}

function buildTanksForRound(
  baseInputs: readonly { id: string; name: string; avatarId: string; color?: string; isBot?: boolean }[],
  terrain: readonly number[],
  maxHp: number,
  rng: RngProvider
): Tanks2DPlayer[] {
  const leftX = Math.round(86 + rng.nextFloat() * 44);
  const rightX = Math.round(TANKS_ARENA_W - 86 - rng.nextFloat() * 44);
  const xs: readonly [number, number] = [leftX, rightX];

  return baseInputs.slice(0, 2).map((input, idx) => {
    const side: TankSide = idx === 0 ? 0 : 1;
    const x = xs[side];
    const y = Math.round(sampleTerrainY(terrain, x));
    return {
      id: input.id,
      name: input.name,
      avatarId: input.avatarId,
      color: input.color || TANK_COLORS[side],
      isBot: Boolean(input.isBot),
      side,
      x,
      y,
      hp: maxHp,
      maxHp,
      angle: 48,
      power: 62,
      selectedWeapon: 'standard',
      ammo: createFreshAmmo(),
      totalDamageDealt: 0,
      directHits: 0,
      shotsFired: 0,
    };
  });
}

export function createInitialTanks2DState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<Tanks2DSettings>,
  rng: RngProvider = defaultRng
): Tanks2DState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Pháo Binh Gió Lượn 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const terrain = generateTankTerrain(rng);
  const wind = rollTankWind(rng);
  const players = buildTanksForRound(playerInputs, terrain, settings.maxHp, rng);

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const first = players[0];
  const windLabel = wind === 0 ? 'Lặng gió (0)' : wind > 0 ? `Gió phải +${wind}` : `Gió trái ${wind}`;
  const statusText = `Lượt ${first.name} khai hỏa! ${windLabel} — chỉnh góc & lực để hạ đối thủ!`;

  const state: Tanks2DState = {
    phase: 'playing',
    settings,
    terrain,
    wind,
    players,
    currentTurnIndex: 0,
    turnNumber: 1,
    shotCounter: 0,
    lastShot: null,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '💣 TRẬN PHÁO BINH BẮT ĐẦU!',
    logs: [],
    updatedAt: rng.now(),
  };

  addTanksLog(state, '💣', statusText, rng, first.id);
  return state;
}

export function applyTanks2DAction(
  prevState: Tanks2DState,
  action: Tanks2DAction,
  rng: RngProvider = defaultRng
): Tanks2DActionResult {
  const actor = getTanks2DPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Pháo thủ không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'SELECT_WEAPON': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc.' };
      }
      const active = getTanks2DCurrentPlayer(prevState);
      if (active.id !== actor.id) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt bắn của bạn.' };
      }
      if (!TANK_WEAPONS[action.weaponId]) {
        return { state: prevState, ok: false, error: 'Loại đạn không hợp lệ.' };
      }
      const ammoLeft = active.ammo[action.weaponId];
      if (ammoLeft !== null && ammoLeft <= 0) {
        return { state: prevState, ok: false, error: 'Đã hết đạn loại này!' };
      }

      const next = cloneTanks2DState(prevState);
      const nextActive = getTanks2DCurrentPlayer(next);
      nextActive.selectedWeapon = action.weaponId;
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FIRE_SHOT': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc.' };
      }
      const active = getTanks2DCurrentPlayer(prevState);
      if (active.id !== actor.id) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt bắn của bạn.' };
      }

      const requestedWeapon = action.weaponId ?? active.selectedWeapon;
      if (!TANK_WEAPONS[requestedWeapon]) {
        return { state: prevState, ok: false, error: 'Loại đạn không hợp lệ.' };
      }
      const availableAmmo = active.ammo[requestedWeapon];
      if (availableAmmo !== null && availableAmmo <= 0) {
        return { state: prevState, ok: false, error: 'Đã hết đạn đặc biệt loại này!' };
      }

      if (
        typeof action.angle !== 'number' ||
        !Number.isFinite(action.angle) ||
        typeof action.power !== 'number' ||
        !Number.isFinite(action.power)
      ) {
        return { state: prevState, ok: false, error: 'Góc bắn hoặc lực bắn không hợp lệ.' };
      }

      const next = cloneTanks2DState(prevState);
      const nextShooter = getTanks2DCurrentPlayer(next);
      const nextOpponent = next.players.find((p) => p.id !== nextShooter.id)!;

      const angle = clamp(Math.round(action.angle), TANKS_MIN_ANGLE, TANKS_MAX_ANGLE);
      const power = clamp(Math.round(action.power), TANKS_MIN_POWER, TANKS_MAX_POWER);

      nextShooter.angle = angle;
      nextShooter.power = power;
      nextShooter.shotsFired += 1;

      // Consume special weapon ammo and auto-fallback to standard if depleted
      const currentAmmo = nextShooter.ammo[requestedWeapon];
      if (currentAmmo !== null) {
        const remaining = Math.max(0, currentAmmo - 1);
        nextShooter.ammo[requestedWeapon] = remaining;
        nextShooter.selectedWeapon = remaining > 0 ? requestedWeapon : 'standard';
      } else {
        nextShooter.selectedWeapon = 'standard';
      }

      next.shotCounter += 1;
      const outcome = simulateTankProjectile({
        terrain: next.terrain,
        shooter: nextShooter,
        tanks: next.players,
        angle,
        power,
        wind: next.wind,
        weaponId: requestedWeapon,
        shotId: next.shotCounter,
      });

      // Apply cratered terrain & settle tanks onto new ground
      next.terrain = outcome.updatedTerrain;
      for (const tk of next.players) {
        tk.y = Math.round(sampleTerrainY(next.terrain, tk.x));
      }

      // Apply HP damage
      let enemyDmg = 0;
      let selfDmg = 0;
      for (const tk of next.players) {
        const dmg = outcome.totalDamageByPlayer[tk.id] ?? 0;
        if (dmg > 0) {
          tk.hp = Math.max(0, tk.hp - dmg);
          if (tk.id === nextShooter.id) {
            selfDmg += dmg;
          } else {
            enemyDmg += dmg;
          }
        }
      }

      nextShooter.totalDamageDealt += enemyDmg;
      if (outcome.hadDirectHit && enemyDmg > 0) {
        nextShooter.directHits += 1;
      }
      next.scores[nextShooter.id] = nextShooter.totalDamageDealt;
      next.lastShot = outcome;

      const weaponSpec = TANK_WEAPONS[requestedWeapon];
      if (enemyDmg > 0) {
        const hitTag = outcome.hadDirectHit ? 'TRÚNG TÂM!' : 'NỔ LAN!';
        next.lastBanner = `${weaponSpec.emoji} ${nextShooter.name} ${hitTag} (-${enemyDmg} HP)`;
        addTanksLog(
          next,
          weaponSpec.emoji,
          `${nextShooter.name} bắn ${weaponSpec.name} (${angle}° · ${power}%) trúng ${nextOpponent.name} -${enemyDmg} HP!`,
          rng,
          nextShooter.id
        );
      } else if (selfDmg > 0) {
        next.lastBanner = `😅 ${nextShooter.name} gió thổi ngược tự dính -${selfDmg} HP!`;
        addTanksLog(
          next,
          '💨',
          `${nextShooter.name} bắn ngược gió tự dính -${selfDmg} HP!`,
          rng,
          nextShooter.id
        );
      } else {
        next.lastBanner = `💨 ${nextShooter.name} bắn hụt mục tiêu!`;
        addTanksLog(
          next,
          '💨',
          `${nextShooter.name} khai hỏa ${weaponSpec.name} (${angle}° · ${power}%) nhưng đạn bay trượt!`,
          rng,
          nextShooter.id
        );
      }

      // Check KO victory or turn cap
      const oppDead = nextOpponent.hp <= 0;
      const shooterDead = nextShooter.hp <= 0;
      if (oppDead || shooterDead || next.turnNumber >= TANKS_MAX_TURNS) {
        const winner =
          oppDead && !shooterDead
            ? nextShooter
            : shooterDead && !oppDead
            ? nextOpponent
            : nextShooter.hp >= nextOpponent.hp
            ? nextShooter
            : nextOpponent;
        next.phase = 'game_over';
        next.winnerId = winner.id;
        next.lastBanner = `🏆 ${winner.name} CHIẾN THẮNG PHÁO BINH!`;
        next.statusText = `${winner.name} hạ gục đối thủ (còn ${winner.hp} HP · gây ${winner.totalDamageDealt} sát thương)!`;
        addTanksLog(next, '🏆', next.statusText, rng, winner.id);
      } else {
        next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
        next.turnNumber += 1;
        next.wind = rollTankWind(rng);
        const upcoming = getTanks2DCurrentPlayer(next);
        const wStr =
          next.wind === 0
            ? 'Lặng gió 0'
            : next.wind > 0
            ? `Gió → +${next.wind}`
            : `Gió ← ${next.wind}`;
        next.statusText = `Lượt ${upcoming.name} · ${wStr}!`;
      }

      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneTanks2DState(prevState);
      const nextRound = next.roundNumber + 1;
      const terrain = generateTankTerrain(rng);
      const wind = rollTankWind(rng);
      const rebuilt = buildTanksForRound(next.players, terrain, next.settings.maxHp, rng);

      next.phase = 'playing';
      next.roundNumber = nextRound;
      next.terrain = terrain;
      next.wind = wind;
      next.players = rebuilt;
      next.currentTurnIndex = (nextRound - 1) % rebuilt.length;
      next.turnNumber = 1;
      next.lastShot = null;
      next.winnerId = null;
      for (const p of rebuilt) next.scores[p.id] = 0;

      const starter = getTanks2DCurrentPlayer(next);
      next.lastBanner = `🔄 TRẬN PHÁO BINH #${nextRound} KHAI HỎA!`;
      next.statusText = `${actor.name} mở trận mới! Lượt ${starter.name} bắn trước!`;
      next.updatedAt = rng.now();
      addTanksLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
