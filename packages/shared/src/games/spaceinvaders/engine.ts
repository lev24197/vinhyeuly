import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_SPACE_INVADERS_SETTINGS,
  SPACE_ALIEN_COLS,
  SPACE_ALIEN_ROWS,
  SPACE_ARENA_H,
  SPACE_ARENA_W,
  SPACE_SHIP_H,
  SPACE_SHIP_W,
  SPACE_SHIP_Y,
  SPACE_TWIN_LASER_SEC,
  SPACE_UFO_POINTS,
  SPACE_WAVE_CLEAR_BONUS,
  type SpaceAlien,
  type SpaceAlienTier,
  type SpaceArenaFrame,
  type SpaceInvadersAction,
  type SpaceInvadersActionResult,
  type SpaceInvadersPlayer,
  type SpaceInvadersSettings,
  type SpaceInvadersState,
  type SpaceShield,
  type SpaceStepInput,
} from './types.js';

let spaceLogCounter = 1;

const SHIP_KEY_SPEED = 440;
const PLAYER_COLORS = ['#FB7185', '#22D3EE', '#34D399', '#FACC15'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<SpaceInvadersSettings>): SpaceInvadersSettings {
  const durationSec = clamp(
    typeof partial?.durationSec === 'number' && Number.isFinite(partial.durationSec)
      ? Math.round(partial.durationSec)
      : DEFAULT_SPACE_INVADERS_SETTINGS.durationSec,
    15,
    90
  );
  const lives = clamp(
    typeof partial?.lives === 'number' && Number.isFinite(partial.lives)
      ? Math.round(partial.lives)
      : DEFAULT_SPACE_INVADERS_SETTINGS.lives,
    1,
    5
  );
  return { durationSec, lives };
}

export function createAlienFormation(
  wave = 1,
  startId = 1
): { aliens: SpaceAlien[]; nextId: number } {
  const aliens: SpaceAlien[] = [];
  let id = startId;

  const w = 36;
  const h = 24;
  const gapX = 24;
  const gapY = 18;
  const totalW = SPACE_ALIEN_COLS * w + (SPACE_ALIEN_COLS - 1) * gapX;
  const startX = (SPACE_ARENA_W - totalW) * 0.5 + w * 0.5;
  const startY = Math.min(92, 68 + (wave - 1) * 4);

  for (let r = 0; r < SPACE_ALIEN_ROWS; r++) {
    const tier: SpaceAlienTier = r === 0 ? 2 : r === 1 ? 1 : 0;
    const points = tier === 2 ? 30 : tier === 1 ? 20 : 10;
    for (let c = 0; c < SPACE_ALIEN_COLS; c++) {
      aliens.push({
        id: id++,
        row: r,
        col: c,
        x: startX + c * (w + gapX),
        y: startY + r * (h + gapY),
        w,
        h,
        tier,
        points,
        alive: true,
      });
    }
  }

  return { aliens, nextId: id };
}

export function createEnergyShields(): SpaceShield[] {
  const positions = [156, 340, 524];
  return positions.map((x, idx) => ({
    id: idx + 1,
    x,
    y: 374,
    width: 72,
    height: 18,
    hp: 6,
    maxHp: 6,
  }));
}

export function cloneSpaceArenaFrame(frame: SpaceArenaFrame): SpaceArenaFrame {
  return {
    ...frame,
    aliens: frame.aliens.map((a) => ({ ...a })),
    ufo: { ...frame.ufo },
    shields: frame.shields.map((s) => ({ ...s })),
    bolts: frame.bolts.map((b) => ({ ...b })),
    powerups: frame.powerups.map((p) => ({ ...p })),
    events: frame.events.map((e) => ({ ...e })),
  };
}

export function createSpaceArenaFrame(
  durationSec = DEFAULT_SPACE_INVADERS_SETTINGS.durationSec,
  lives = DEFAULT_SPACE_INVADERS_SETTINGS.lives
): SpaceArenaFrame {
  const safeDur = clamp(Math.round(durationSec), 15, 90);
  const safeLives = clamp(Math.round(lives), 1, 5);
  const { aliens, nextId } = createAlienFormation(1, 1);

  return {
    width: SPACE_ARENA_W,
    height: SPACE_ARENA_H,
    durationSec: safeDur,
    timeLeftSec: safeDur,
    shipX: SPACE_ARENA_W * 0.5,
    shipY: SPACE_SHIP_Y,
    invulnSec: 0,
    twinLaserSec: 0,
    fireCooldownSec: 0,
    wave: 1,
    alienDir: 1,
    alienAnimPhase: 0,
    alienFireCooldownSec: 1.0,
    aliens,
    ufo: { active: false, x: -50, y: 36, vx: 145, width: 52, height: 22 },
    ufoCooldownSec: 6.2,
    shields: createEnergyShields(),
    bolts: [],
    powerups: [],
    nextEntityId: nextId,
    score: 0,
    aliensDestroyed: 0,
    ufosHit: 0,
    lives: safeLives,
    finished: false,
    events: [],
  };
}

/**
 * Steps the 60fps Space Invaders arcade physics simulation forward by `dtSec` seconds.
 */
export function stepSpaceArenaFrame(
  prevFrame: SpaceArenaFrame,
  input: SpaceStepInput = {},
  dtSec = 1 / 60,
  rng: RngProvider = defaultRng
): SpaceArenaFrame {
  if (prevFrame.finished) {
    return { ...cloneSpaceArenaFrame(prevFrame), events: [] };
  }

  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneSpaceArenaFrame(prevFrame);
  next.events = [];

  next.timeLeftSec = Math.max(0, next.timeLeftSec - dt);
  next.invulnSec = Math.max(0, next.invulnSec - dt);
  next.twinLaserSec = Math.max(0, next.twinLaserSec - dt);
  next.fireCooldownSec = Math.max(0, next.fireCooldownSec - dt);

  // 1. Steer starfighter smoothly within arena bounds
  const minX = SPACE_SHIP_W * 0.5 + 12;
  const maxX = next.width - SPACE_SHIP_W * 0.5 - 12;
  if (typeof input.targetShipX === 'number' && Number.isFinite(input.targetShipX)) {
    next.shipX = clamp(input.targetShipX, minX, maxX);
  } else if (typeof input.moveDir === 'number' && Number.isFinite(input.moveDir) && input.moveDir !== 0) {
    const safeDir = clamp(input.moveDir, -1, 1);
    next.shipX = clamp(next.shipX + safeDir * SHIP_KEY_SPEED * dt, minX, maxX);
  } else {
    next.shipX = clamp(next.shipX, minX, maxX);
  }

  // 2. Player laser firing (single or ⚡ Twin Laser!)
  if (input.fire && next.fireCooldownSec <= 0) {
    const isTwin = next.twinLaserSec > 0;
    if (isTwin) {
      next.bolts.push(
        {
          id: next.nextEntityId++,
          x: next.shipX - 13,
          y: next.shipY - 14,
          vy: -600,
          fromPlayer: true,
          twin: true,
        },
        {
          id: next.nextEntityId++,
          x: next.shipX + 13,
          y: next.shipY - 14,
          vy: -600,
          fromPlayer: true,
          twin: true,
        }
      );
      next.fireCooldownSec = 0.2;
    } else {
      next.bolts.push({
        id: next.nextEntityId++,
        x: next.shipX,
        y: next.shipY - 16,
        vy: -560,
        fromPlayer: true,
        twin: false,
      });
      next.fireCooldownSec = 0.27;
    }
    next.events.push({ kind: 'player_fire', x: next.shipX, y: next.shipY - 16 });
  }

  // 3. March 4x8 alien formation (speeds up cleanly as wave grows or aliens thin out!)
  const aliveAliens = next.aliens.filter((a) => a.alive);
  if (aliveAliens.length > 0) {
    const remainingRatio = aliveAliens.length / (SPACE_ALIEN_ROWS * SPACE_ALIEN_COLS);
    const marchSpeed = (44 + (next.wave - 1) * 14) * (1 + (1 - remainingRatio) * 1.15);
    next.alienAnimPhase += dt * (3.5 + (1 - remainingRatio) * 3.5);

    let hitEdge = false;
    for (const a of aliveAliens) {
      a.x += next.alienDir * marchSpeed * dt;
      if ((next.alienDir > 0 && a.x + a.w * 0.5 >= next.width - 18) || (next.alienDir < 0 && a.x - a.w * 0.5 <= 18)) {
        hitEdge = true;
      }
    }
    if (hitEdge) {
      next.alienDir = next.alienDir === 1 ? -1 : 1;
      let lowestY = 0;
      for (const a of aliveAliens) {
        a.y += 14;
        if (a.y > lowestY) lowestY = a.y;
      }
      // If formation dives into the shield line, bounce it back up slightly & cost 1 life!
      if (lowestY >= 348 && next.invulnSec <= 0) {
        next.lives = Math.max(0, next.lives - 1);
        next.invulnSec = 1.4;
        next.events.push({ kind: 'player_hit', x: next.shipX, y: next.shipY });
        for (const a of aliveAliens) a.y -= 56;
        if (next.lives <= 0) {
          next.finished = true;
          return next;
        }
      }
    }

    // Alien plasma return fire (from random column's bottom-most alive alien!)
    next.alienFireCooldownSec -= dt;
    if (next.alienFireCooldownSec <= 0) {
      const bottomByCol = new Map<number, SpaceAlien>();
      for (const a of aliveAliens) {
        const cur = bottomByCol.get(a.col);
        if (!cur || a.row > cur.row) bottomByCol.set(a.col, a);
      }
      const shooters = Array.from(bottomByCol.values());
      if (shooters.length > 0) {
        const shooter = shooters[Math.floor(rng.nextFloat() * shooters.length)];
        next.bolts.push({
          id: next.nextEntityId++,
          x: shooter.x,
          y: shooter.y + shooter.h * 0.5 + 4,
          vy: 230 + (next.wave - 1) * 20,
          fromPlayer: false,
          twin: false,
        });
      }
      next.alienFireCooldownSec = clamp(1.05 - (next.wave - 1) * 0.1 + rng.nextFloat() * 0.45, 0.45, 1.5);
    }
  }

  // 4. Golden Bonus UFO Saucer crossing top lane
  if (next.ufo.active) {
    next.ufo.x += next.ufo.vx * dt;
    if (next.ufo.x < -70 || next.ufo.x > next.width + 70) {
      next.ufo.active = false;
      next.ufoCooldownSec = 8.5 + rng.nextFloat() * 4;
    }
  } else {
    next.ufoCooldownSec -= dt;
    if (next.ufoCooldownSec <= 0 && next.timeLeftSec > 4) {
      const fromLeft = rng.nextFloat() < 0.5;
      next.ufo = {
        active: true,
        x: fromLeft ? -40 : next.width + 40,
        y: 36,
        vx: fromLeft ? 148 : -148,
        width: 52,
        height: 22,
      };
    }
  }

  // 5. Advance bolts & resolve collisions (Aliens, UFO, Energy Shields, Player Ship)
  for (let i = next.bolts.length - 1; i >= 0; i--) {
    const bolt = next.bolts[i];
    bolt.y += bolt.vy * dt;

    if (bolt.y < -20 || bolt.y > next.height + 20) {
      next.bolts.splice(i, 1);
      continue;
    }

    if (bolt.fromPlayer) {
      // Check Golden UFO hit (+50đ + drops ⚡ Twin Laser powerup!)
      if (
        next.ufo.active &&
        Math.abs(bolt.x - next.ufo.x) <= next.ufo.width * 0.52 &&
        Math.abs(bolt.y - next.ufo.y) <= next.ufo.height * 0.65
      ) {
        next.bolts.splice(i, 1);
        next.ufo.active = false;
        next.ufoCooldownSec = 9 + rng.nextFloat() * 4;
        next.score += SPACE_UFO_POINTS;
        next.ufosHit += 1;
        next.powerups.push({
          id: next.nextEntityId++,
          x: clamp(next.ufo.x, 42, next.width - 42),
          y: next.ufo.y + 10,
          vy: 155,
          kind: 'twin_laser',
        });
        next.events.push({
          kind: 'ufo_hit',
          x: next.ufo.x,
          y: next.ufo.y,
          color: '#FACC15',
          points: SPACE_UFO_POINTS,
        });
        continue;
      }

      // Check Alien hit
      let hitAlien = false;
      for (const alien of next.aliens) {
        if (!alien.alive) continue;
        if (
          Math.abs(bolt.x - alien.x) <= alien.w * 0.5 + 3 &&
          Math.abs(bolt.y - alien.y) <= alien.h * 0.5 + 5
        ) {
          alien.alive = false;
          next.bolts.splice(i, 1);
          next.score += alien.points;
          next.aliensDestroyed += 1;
          next.events.push({
            kind: 'alien_hit',
            x: alien.x,
            y: alien.y,
            color: alien.tier === 2 ? '#FB7185' : alien.tier === 1 ? '#22D3EE' : '#34D399',
            points: alien.points,
          });
          hitAlien = true;
          break;
        }
      }
      if (hitAlien) continue;
    } else {
      // Enemy plasma bolt vs Energy Shields
      let hitShield = false;
      for (const sh of next.shields) {
        if (sh.hp <= 0) continue;
        if (
          Math.abs(bolt.x - sh.x) <= sh.width * 0.5 &&
          Math.abs(bolt.y - sh.y) <= sh.height * 0.5 + 4
        ) {
          sh.hp -= 1;
          next.bolts.splice(i, 1);
          hitShield = true;
          break;
        }
      }
      if (hitShield) continue;

      // Enemy plasma bolt vs Player Starfighter
      if (
        next.invulnSec <= 0 &&
        Math.abs(bolt.x - next.shipX) <= SPACE_SHIP_W * 0.44 &&
        Math.abs(bolt.y - next.shipY) <= SPACE_SHIP_H * 0.5
      ) {
        next.bolts.splice(i, 1);
        next.lives = Math.max(0, next.lives - 1);
        next.invulnSec = 1.25;
        next.events.push({ kind: 'player_hit', x: next.shipX, y: next.shipY, color: '#F43F5E' });
        if (next.lives <= 0) {
          next.finished = true;
          return next;
        }
        continue;
      }
    }
  }

  // 6. Falling ⚡ Twin Laser Powerups
  for (let pi = next.powerups.length - 1; pi >= 0; pi--) {
    const p = next.powerups[pi];
    p.y += p.vy * dt;
    if (p.y > next.height + 24) {
      next.powerups.splice(pi, 1);
      continue;
    }
    if (
      Math.abs(p.x - next.shipX) <= SPACE_SHIP_W * 0.65 &&
      Math.abs(p.y - next.shipY) <= SPACE_SHIP_H * 0.75
    ) {
      next.powerups.splice(pi, 1);
      next.twinLaserSec = SPACE_TWIN_LASER_SEC;
      next.events.push({ kind: 'powerup_catch', x: p.x, y: p.y, color: '#FACC15' });
    }
  }

  // 7. Wave Clear -> +100 Bonus & Next Wave Formation!
  if (next.aliens.every((a) => !a.alive)) {
    next.wave += 1;
    next.score += SPACE_WAVE_CLEAR_BONUS;
    const waveData = createAlienFormation(next.wave, next.nextEntityId);
    next.aliens = waveData.aliens;
    next.nextEntityId = waveData.nextId;
    next.alienDir = 1;
    for (const sh of next.shields) {
      sh.hp = Math.min(sh.maxHp, sh.hp + 2);
    }
    next.events.push({
      kind: 'wave_clear',
      x: next.width * 0.5,
      y: next.height * 0.35,
      points: SPACE_WAVE_CLEAR_BONUS,
    });
  }

  // 8. Finish cleanly when mission clock hits 0
  if (next.timeLeftSec <= 0) {
    next.finished = true;
  }

  return next;
}

// ============================================================================
// Match State Machine (Score Sync, Mission Finish, Winner Crown, Rematch)
// ============================================================================

function addSpaceLog(
  state: SpaceInvadersState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `space_${rng.now()}_${spaceLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneSpaceInvadersState(state: SpaceInvadersState): SpaceInvadersState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getSpaceInvadersPlayer(
  state: SpaceInvadersState,
  playerId: string
): SpaceInvadersPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function createInitialSpaceInvadersState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<SpaceInvadersSettings>,
  rng: RngProvider = defaultRng
): SpaceInvadersState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Bắn Phi Thuyền Đôi 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: SpaceInvadersPlayer[] = playerInputs.slice(0, 4).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    aliensDestroyed: 0,
    ufosHit: 0,
    wave: 1,
    lives: settings.lives,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const statusText = `Bảo vệ ngân hà ${settings.durationSec} giây! Bắn UFO vàng +50đ & hứng ⚡ Đạn Đôi Laser!`;

  const state: SpaceInvadersState = {
    phase: 'playing',
    settings,
    durationSec: settings.durationSec,
    players,
    scores,
    roundNumber: 1,
    winnerId: null,
    statusText,
    lastBanner: '🚀 PHI THUYỀN CẤT CÁNH!',
    logs: [],
    updatedAt: rng.now(),
  };

  addSpaceLog(state, '🚀', statusText, rng);
  return state;
}

function applySpaceStats(
  target: SpaceInvadersPlayer,
  scoresMap: Record<string, number>,
  patch: {
    score?: number;
    aliensDestroyed?: number;
    ufosHit?: number;
    wave?: number;
    lives?: number;
  }
): void {
  if (typeof patch.score === 'number' && Number.isFinite(patch.score)) {
    target.score = Math.max(0, Math.floor(patch.score));
    scoresMap[target.id] = target.score;
  }
  if (typeof patch.aliensDestroyed === 'number' && Number.isFinite(patch.aliensDestroyed)) {
    target.aliensDestroyed = Math.max(0, Math.floor(patch.aliensDestroyed));
  }
  if (typeof patch.ufosHit === 'number' && Number.isFinite(patch.ufosHit)) {
    target.ufosHit = Math.max(0, Math.floor(patch.ufosHit));
  }
  if (typeof patch.wave === 'number' && Number.isFinite(patch.wave)) {
    target.wave = Math.max(1, Math.floor(patch.wave));
  }
  if (typeof patch.lives === 'number' && Number.isFinite(patch.lives)) {
    target.lives = clamp(Math.floor(patch.lives), 0, 5);
  }
}

export function applySpaceInvadersAction(
  prevState: SpaceInvadersState,
  action: SpaceInvadersAction,
  rng: RngProvider = defaultRng
): SpaceInvadersActionResult {
  const actor = getSpaceInvadersPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Phi công không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_SCORE': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneSpaceInvadersState(prevState);
      const nextActor = getSpaceInvadersPlayer(next, actor.id)!;
      if (nextActor.finished) return { state: prevState, ok: true };

      applySpaceStats(nextActor, next.scores, action);
      next.updatedAt = rng.now();
      return { state: next, ok: true };
    }

    case 'FINISH_MISSION': {
      if (prevState.phase !== 'playing') return { state: prevState, ok: true };
      const next = cloneSpaceInvadersState(prevState);
      const nextActor = getSpaceInvadersPlayer(next, actor.id)!;

      applySpaceStats(nextActor, next.scores, action);
      nextActor.finished = true;
      next.updatedAt = rng.now();

      addSpaceLog(
        next,
        '🚀',
        `${nextActor.name} kết thúc nhiệm vụ với ${nextActor.score} điểm (Đợt #${nextActor.wave}, ${nextActor.aliensDestroyed} quái)!`,
        rng,
        nextActor.id
      );

      if (next.players.every((p) => p.finished)) {
        const sorted = [...next.players].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.ufosHit !== a.ufosHit) return b.ufosHit - a.ufosHit;
          if (b.aliensDestroyed !== a.aliensDestroyed) return b.aliensDestroyed - a.aliensDestroyed;
          return b.wave - a.wave;
        });
        const champ = sorted[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.lastBanner = `🏆 ${champ.name} ANH HÙNG NGÂN HÀ (${champ.score} điểm)!`;
        next.statusText = `${champ.name} chiến thắng với ${champ.score} điểm · Đợt #${champ.wave}!`;
        addSpaceLog(next, '🏆', next.statusText, rng, champ.id);
      } else {
        next.statusText = `${nextActor.name} chốt ${nextActor.score} điểm — đang chờ đồng đội hoàn thành...`;
      }

      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneSpaceInvadersState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.winnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.aliensDestroyed = 0;
        p.ufosHit = 0;
        p.wave = 1;
        p.lives = next.settings.lives;
        p.finished = false;
        next.scores[p.id] = 0;
      }
      next.lastBanner = `🔄 CHIẾN DỊCH #${next.roundNumber} KHỞI ĐỘNG!`;
      next.statusText = `${actor.name} mở chiến dịch Bắn Phi Thuyền #${next.roundNumber}!`;
      next.updatedAt = rng.now();
      addSpaceLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
