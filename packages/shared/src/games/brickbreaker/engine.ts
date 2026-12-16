import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  BRICK_ARENA_H,
  BRICK_ARENA_W,
  BRICK_COLS,
  BRICK_HEART_BONUS_POINTS,
  BRICK_INITIAL_LIVES,
  BRICK_ROWS,
  BRICK_WAVE_CLEAR_BONUS,
  DEFAULT_BRICK_BREAKER_SETTINGS,
  type BrickArenaFrame,
  type BrickArenaStepInput,
  type BrickBall,
  type BrickBreakerAction,
  type BrickBreakerActionResult,
  type BrickBreakerPlayer,
  type BrickBreakerSettings,
  type BrickBreakerState,
  type BrickCell,
  type BrickPowerup,
  type BrickPowerupKind,
} from './types.js';

let brickLogCounter = 1;

export const PADDLE_BASE_WIDTH = 116;
export const PADDLE_WIDE_WIDTH = 168;
export const PADDLE_HEIGHT = 14;
export const PADDLE_Y = BRICK_ARENA_H - 36;
export const PADDLE_KEY_SPEED = 520;
export const BALL_RADIUS = 8;
export const MAX_ACTIVE_BALLS = 5;
export const WIDE_DURATION_SEC = 10;

const ROW_PALETTES: readonly { color: string; light: string; dark: string }[] = [
  { color: '#FB7185', light: '#FFE4E6', dark: '#BE123C' }, // Coral Rose
  { color: '#FB923C', light: '#FFEDD5', dark: '#C2410C' }, // Peach Tangerine
  { color: '#FACC15', light: '#FEF9C3', dark: '#A16207' }, // Sunny Gold
  { color: '#34D399', light: '#D1FAE5', dark: '#047857' }, // Mint Emerald
  { color: '#22D3EE', light: '#CFFAFE', dark: '#0E7490' }, // Sky Cyan
  { color: '#C084FC', light: '#F3E8FF', dark: '#7E22CE' }, // Orchid Violet
];

const STEEL_PALETTE = { color: '#94A3B8', light: '#F1F5F9', dark: '#475569' };
const PLAYER_COLORS = ['#FB7185', '#22D3EE'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeSettings(partial?: Partial<BrickBreakerSettings>): BrickBreakerSettings {
  const targetWins = clamp(
    typeof partial?.targetWins === 'number' && Number.isFinite(partial.targetWins)
      ? Math.round(partial.targetWins)
      : DEFAULT_BRICK_BREAKER_SETTINGS.targetWins,
    1,
    5
  );
  const targetScore = clamp(
    typeof partial?.targetScore === 'number' && Number.isFinite(partial.targetScore)
      ? Math.round(partial.targetScore)
      : DEFAULT_BRICK_BREAKER_SETTINGS.targetScore,
    400,
    5000
  );
  return { targetWins, targetScore };
}

function getBaseBallSpeed(wave: number): number {
  return Math.min(540, 380 + (Math.max(1, wave) - 1) * 26);
}

/**
 * Generates a 6x8 pastel-neon heart/gem brick wall with 1-hit gem bricks & 2-hit steel bricks.
 */
export function createBrickWall(wave = 1, startId = 1): { bricks: BrickCell[]; nextId: number } {
  const bricks: BrickCell[] = [];
  let id = startId;

  const padX = 24;
  const topY = 44;
  const gapX = 6;
  const gapY = 6;
  const brickW = (BRICK_ARENA_W - padX * 2 - gapX * (BRICK_COLS - 1)) / BRICK_COLS;
  const brickH = 22;

  for (let r = 0; r < BRICK_ROWS; r++) {
    const pal = ROW_PALETTES[r % ROW_PALETTES.length];
    for (let c = 0; c < BRICK_COLS; c++) {
      // Symmetrical heart-shaped center motif (cols 2..5, rows 1..4)
      const isHeart =
        (r === 1 && (c === 2 || c === 5)) ||
        (r === 2 && c >= 2 && c <= 5) ||
        (r === 3 && (c === 3 || c === 4));
      // 2-hit steel bricks along top crown + extra rows on higher waves
      const isSteel =
        (r === 0 && (c === 1 || c === 3 || c === 4 || c === 6)) ||
        (wave >= 2 && r === 2 && (c === 0 || c === 7)) ||
        (wave >= 3 && r === 4 && (c === 2 || c === 5));

      const maxHp = isSteel ? 2 : 1;
      const chosenPal = isSteel ? STEEL_PALETTE : pal;

      bricks.push({
        id: id++,
        row: r,
        col: c,
        x: padX + c * (brickW + gapX),
        y: topY + r * (brickH + gapY),
        w: brickW,
        h: brickH,
        hp: maxHp,
        maxHp,
        color: chosenPal.color,
        light: chosenPal.light,
        dark: chosenPal.dark,
        points: isSteel ? 45 : isHeart ? 30 : 20,
        heartBrick: isHeart,
      });
    }
  }

  return { bricks, nextId: id };
}

export function cloneBrickArenaFrame(frame: BrickArenaFrame): BrickArenaFrame {
  return {
    ...frame,
    balls: frame.balls.map((b) => ({ ...b })),
    bricks: frame.bricks.map((br) => ({ ...br })),
    powerups: frame.powerups.map((p) => ({ ...p })),
    events: frame.events.map((e) => ({ ...e })),
  };
}

export function createBrickArenaFrame(wave = 1): BrickArenaFrame {
  const { bricks, nextId } = createBrickWall(wave, 1);
  const paddleX = BRICK_ARENA_W * 0.5;
  const firstBall: BrickBall = {
    id: nextId,
    x: paddleX,
    y: PADDLE_Y - PADDLE_HEIGHT * 0.5 - BALL_RADIUS - 1,
    vx: 0,
    vy: 0,
    radius: BALL_RADIUS,
    stuckToPaddle: true,
  };

  return {
    width: BRICK_ARENA_W,
    height: BRICK_ARENA_H,
    wave,
    paddleX,
    paddleY: PADDLE_Y,
    paddleWidth: PADDLE_BASE_WIDTH,
    paddleHeight: PADDLE_HEIGHT,
    wideTimerSec: 0,
    balls: [firstBall],
    bricks,
    powerups: [],
    nextEntityId: nextId + 1,
    score: 0,
    bricksBroken: 0,
    combo: 0,
    lives: BRICK_INITIAL_LIVES,
    alive: true,
    events: [],
  };
}

function rollPowerupKind(rng: RngProvider): BrickPowerupKind {
  const r = rng.nextFloat();
  if (r < 0.38) return 'multiball';
  if (r < 0.72) return 'wide';
  return 'heart_bonus';
}

function normalizeBallSpeed(ball: BrickBall, targetSpeed: number): void {
  const mag = Math.hypot(ball.vx, ball.vy);
  if (mag < 1) {
    ball.vx = targetSpeed * 0.42;
    ball.vy = -targetSpeed * 0.9;
    return;
  }
  ball.vx = (ball.vx / mag) * targetSpeed;
  ball.vy = (ball.vy / mag) * targetSpeed;
  // Prevent near-horizontal infinite loops
  const minVy = targetSpeed * 0.24;
  if (Math.abs(ball.vy) < minVy) {
    ball.vy = (ball.vy >= 0 ? 1 : -1) * minVy;
    const remVx = Math.sqrt(Math.max(1, targetSpeed * targetSpeed - ball.vy * ball.vy));
    ball.vx = (ball.vx >= 0 ? 1 : -1) * remVx;
  }
}

/**
 * Steps the 60fps Arkanoid neon brick-breaker physics frame forward by `dtSec` seconds.
 */
export function stepBrickArenaFrame(
  prevFrame: BrickArenaFrame,
  input: BrickArenaStepInput = {},
  dtSec = 1 / 60,
  rng: RngProvider = defaultRng
): BrickArenaFrame {
  if (!prevFrame.alive) {
    return { ...cloneBrickArenaFrame(prevFrame), events: [] };
  }

  const dt = Number.isFinite(dtSec) ? clamp(dtSec, 0.001, 0.05) : 0.001;
  const next = cloneBrickArenaFrame(prevFrame);
  next.events = [];

  // 1. Update wide-paddle powerup timer
  if (next.wideTimerSec > 0) {
    next.wideTimerSec = Math.max(0, next.wideTimerSec - dt);
    next.paddleWidth = next.wideTimerSec > 0 ? PADDLE_WIDE_WIDTH : PADDLE_BASE_WIDTH;
  } else {
    next.paddleWidth = PADDLE_BASE_WIDTH;
  }

  // 2. Move paddle cleanly within arena bounds
  const minPadX = next.paddleWidth * 0.5 + 8;
  const maxPadX = next.width - next.paddleWidth * 0.5 - 8;
  if (typeof input.targetPaddleX === 'number' && Number.isFinite(input.targetPaddleX)) {
    next.paddleX = clamp(input.targetPaddleX, minPadX, maxPadX);
  } else if (typeof input.moveDir === 'number' && Number.isFinite(input.moveDir) && input.moveDir !== 0) {
    const safeDir = clamp(input.moveDir, -1, 1);
    next.paddleX = clamp(next.paddleX + safeDir * PADDLE_KEY_SPEED * dt, minPadX, maxPadX);
  } else {
    next.paddleX = clamp(next.paddleX, minPadX, maxPadX);
  }

  // 3. Launch stuck ball(s) on tap/Space or ride paddle cleanly
  const speed = getBaseBallSpeed(next.wave);
  for (const ball of next.balls) {
    if (!ball.stuckToPaddle) continue;
    if (input.launch) {
      const angle = -Math.PI / 2 + (rng.nextFloat() - 0.5) * 0.65;
      ball.vx = Math.cos(angle) * speed;
      ball.vy = Math.sin(angle) * speed;
      ball.stuckToPaddle = false;
      next.events.push({ kind: 'paddle_bounce', x: ball.x, y: ball.y });
    } else {
      ball.x = next.paddleX;
      ball.y = next.paddleY - next.paddleHeight * 0.5 - ball.radius - 1;
    }
  }

  // 4. Sub-stepped ball movement & collision (2 sub-steps -> zero brick tunneling!)
  const subSteps = 2;
  const subDt = dt / subSteps;
  const padTop = next.paddleY - next.paddleHeight * 0.5;
  const padBottom = next.paddleY + next.paddleHeight * 0.5;
  const padLeft = next.paddleX - next.paddleWidth * 0.5;
  const padRight = next.paddleX + next.paddleWidth * 0.5;

  for (let s = 0; s < subSteps; s++) {
    for (const ball of next.balls) {
      if (ball.stuckToPaddle) continue;

      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // Left / Right / Top wall reflections
      if (ball.x - ball.radius < 4) {
        ball.x = 4 + ball.radius;
        ball.vx = Math.abs(ball.vx);
      } else if (ball.x + ball.radius > next.width - 4) {
        ball.x = next.width - 4 - ball.radius;
        ball.vx = -Math.abs(ball.vx);
      }
      if (ball.y - ball.radius < 4) {
        ball.y = 4 + ball.radius;
        ball.vy = Math.abs(ball.vy);
      }

      // Paddle angled deflection
      if (
        ball.vy > 0 &&
        ball.y + ball.radius >= padTop &&
        ball.y - ball.radius <= padBottom &&
        ball.x + ball.radius >= padLeft &&
        ball.x - ball.radius <= padRight
      ) {
        const hitNorm = clamp((ball.x - next.paddleX) / (next.paddleWidth * 0.5), -1, 1);
        const bounceAngle = hitNorm * 1.08; // up to ~62 degrees off vertical
        ball.vx = Math.sin(bounceAngle) * speed;
        ball.vy = -Math.cos(bounceAngle) * speed;
        ball.y = padTop - ball.radius - 0.5;
        next.combo = 0;
        next.events.push({ kind: 'paddle_bounce', x: ball.x, y: padTop });
      }

      // Brick AABB collision (at most 1 brick hit per substep per ball)
      for (let bi = next.bricks.length - 1; bi >= 0; bi--) {
        const br = next.bricks[bi];
        const closestX = clamp(ball.x, br.x, br.x + br.w);
        const closestY = clamp(ball.y, br.y, br.y + br.h);
        const dx = ball.x - closestX;
        const dy = ball.y - closestY;
        if (dx * dx + dy * dy > ball.radius * ball.radius) continue;

        // Reflect along dominant collision axis
        const overlapX = br.w * 0.5 + ball.radius - Math.abs(ball.x - (br.x + br.w * 0.5));
        const overlapY = br.h * 0.5 + ball.radius - Math.abs(ball.y - (br.y + br.h * 0.5));
        if (overlapX < overlapY) {
          ball.vx = ball.x < br.x + br.w * 0.5 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
        } else {
          ball.vy = ball.y < br.y + br.h * 0.5 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
        }
        normalizeBallSpeed(ball, speed);

        br.hp -= 1;
        const cx = br.x + br.w * 0.5;
        const cy = br.y + br.h * 0.5;

        if (br.hp <= 0) {
          next.bricks.splice(bi, 1);
          next.bricksBroken += 1;
          next.combo += 1;
          const pts = br.points + Math.min(40, (next.combo - 1) * 5);
          next.score += pts;
          next.events.push({
            kind: 'brick_break',
            x: cx,
            y: cy,
            color: br.color,
            points: pts,
          });

          // 24% powerup pill drop chance
          if (rng.nextFloat() < 0.24) {
            next.powerups.push({
              id: next.nextEntityId++,
              kind: rollPowerupKind(rng),
              x: cx,
              y: cy,
              vy: 148,
            });
          }
        } else {
          // Steel brick cracked! Switch to bright lavender-cyan gleam
          br.color = '#60A5FA';
          br.light = '#DBEAFE';
          br.dark = '#1D4ED8';
          next.score += 10;
          next.events.push({
            kind: 'brick_hit',
            x: cx,
            y: cy,
            color: '#E2E8F0',
            points: 10,
          });
        }
        break;
      }
    }
  }

  // 5. Step falling powerups & resolve paddle catches
  for (let pi = next.powerups.length - 1; pi >= 0; pi--) {
    const p = next.powerups[pi];
    p.y += p.vy * dt;

    if (p.y > next.height + 24) {
      next.powerups.splice(pi, 1);
      continue;
    }

    if (
      p.y + 12 >= padTop &&
      p.y - 12 <= padBottom &&
      p.x + 18 >= padLeft &&
      p.x - 18 <= padRight
    ) {
      next.powerups.splice(pi, 1);
      next.events.push({
        kind: 'powerup_catch',
        x: p.x,
        y: padTop,
        powerup: p.kind,
      });

      if (p.kind === 'multiball') {
        const source = next.balls.find((b) => !b.stuckToPaddle) ?? next.balls[0];
        if (source) {
          const baseAngle = source.stuckToPaddle
            ? -Math.PI / 2
            : Math.atan2(source.vy, source.vx);
          for (const offset of [-0.36, 0.36]) {
            if (next.balls.length >= MAX_ACTIVE_BALLS) break;
            const b: BrickBall = {
              id: next.nextEntityId++,
              x: source.x,
              y: Math.min(source.y, padTop - BALL_RADIUS - 4),
              vx: Math.cos(baseAngle + offset) * speed,
              vy: Math.sin(baseAngle + offset) * speed,
              radius: BALL_RADIUS,
              stuckToPaddle: false,
            };
            normalizeBallSpeed(b, speed);
            next.balls.push(b);
          }
        }
      } else if (p.kind === 'wide') {
        next.wideTimerSec = WIDE_DURATION_SEC;
        next.paddleWidth = PADDLE_WIDE_WIDTH;
      } else if (p.kind === 'heart_bonus') {
        next.score += BRICK_HEART_BONUS_POINTS;
        if (next.lives < 4) next.lives += 1;
      }
    }
  }

  // 6. Remove balls that fell past the floor
  next.balls = next.balls.filter((b) => b.y - b.radius <= next.height + 2);

  if (next.balls.length === 0) {
    next.lives = Math.max(0, next.lives - 1);
    next.combo = 0;
    next.events.push({ kind: 'life_lost', x: next.paddleX, y: next.paddleY });

    if (next.lives <= 0) {
      next.alive = false;
      return next;
    }

    // Spawn a fresh ready ball on paddle
    next.balls.push({
      id: next.nextEntityId++,
      x: next.paddleX,
      y: next.paddleY - next.paddleHeight * 0.5 - BALL_RADIUS - 1,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
      stuckToPaddle: true,
    });
  }

  // 7. Wave Clear Bonus -> spawn next vibrant 6x8 brick wall!
  if (next.bricks.length === 0) {
    next.wave += 1;
    next.score += BRICK_WAVE_CLEAR_BONUS;
    const wall = createBrickWall(next.wave, next.nextEntityId);
    next.bricks = wall.bricks;
    next.nextEntityId = wall.nextId;
    next.powerups = [];
    next.balls = [
      {
        id: next.nextEntityId++,
        x: next.paddleX,
        y: next.paddleY - next.paddleHeight * 0.5 - BALL_RADIUS - 1,
        vx: 0,
        vy: 0,
        radius: BALL_RADIUS,
        stuckToPaddle: true,
      },
    ];
    next.events.push({
      kind: 'wave_clear',
      x: next.width * 0.5,
      y: next.height * 0.4,
      points: BRICK_WAVE_CLEAR_BONUS,
    });
  }

  return next;
}

// ============================================================================
// Match State Machine (BO3 Rounds, Target Score Win, KO Win, Rematch)
// ============================================================================

function addBrickLog(
  state: BrickBreakerState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `brick_${rng.now()}_${brickLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneBrickBreakerState(state: BrickBreakerState): BrickBreakerState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getBrickBreakerPlayer(
  state: BrickBreakerState,
  playerId: string
): BrickBreakerPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function createInitialBrickBreakerState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<BrickBreakerSettings>,
  rng: RngProvider = defaultRng
): BrickBreakerState {
  if (playerInputs.length < 2) {
    throw new Error('Cần 2 người chơi để bắt đầu Phá Gạch Neon 60fps.');
  }

  const settings = sanitizeSettings(partialSettings);
  const players: BrickBreakerPlayer[] = playerInputs.slice(0, 2).map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(input.isBot),
    score: 0,
    bricksBroken: 0,
    wins: 0,
    lives: BRICK_INITIAL_LIVES,
    alive: true,
  }));

  const scores: Record<string, number> = {
    [players[0].id]: 0,
    [players[1].id]: 0,
  };

  const statusText = `Ván #1 Phá Gạch Neon! Chạm ${settings.targetScore} điểm trước (hoặc trụ vững hơn) để thắng ván!`;

  const state: BrickBreakerState = {
    phase: 'playing',
    settings,
    players,
    scores,
    roundNumber: 1,
    roundWinnerId: null,
    winnerId: null,
    statusText,
    lastBanner: '💥 BẮN BÓNG PHÁ GẠCH!',
    logs: [],
    updatedAt: rng.now(),
  };

  addBrickLog(state, '💥', statusText, rng);
  return state;
}

function awardRoundWin(
  next: BrickBreakerState,
  winner: BrickBreakerPlayer,
  loser: BrickBreakerPlayer,
  reason: string,
  rng: RngProvider
): void {
  winner.wins += 1;
  next.scores[winner.id] = winner.wins;
  next.roundWinnerId = winner.id;
  next.updatedAt = rng.now();

  if (winner.wins >= next.settings.targetWins) {
    next.phase = 'game_over';
    next.winnerId = winner.id;
    next.lastBanner = `🏆 ${winner.name} VÔ ĐỊCH PHÁ GẠCH (${winner.wins} – ${loser.wins})!`;
    next.statusText = `${reason} ${winner.name} thắng chung cuộc ${winner.wins} – ${loser.wins}!`;
    addBrickLog(next, '🏆', next.statusText, rng, winner.id);
  } else {
    next.phase = 'round_over';
    next.lastBanner = `✨ ${winner.name} THẮNG VÁN #${next.roundNumber}! (${winner.wins} – ${loser.wins})`;
    next.statusText = `${reason} ${winner.name} dẫn ${winner.wins} – ${loser.wins}.`;
    addBrickLog(next, '💥', next.statusText, rng, winner.id);
  }
}

export function applyBrickBreakerAction(
  prevState: BrickBreakerState,
  action: BrickBreakerAction,
  rng: RngProvider = defaultRng
): BrickBreakerActionResult {
  const actor = getBrickBreakerPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'REPORT_PROGRESS': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }

      const next = cloneBrickBreakerState(prevState);
      const nextActor = getBrickBreakerPlayer(next, actor.id)!;
      const opponent = next.players.find((p) => p.id !== actor.id)!;

      if (typeof action.score === 'number' && Number.isFinite(action.score)) {
        nextActor.score = Math.max(nextActor.score, Math.floor(action.score));
      }
      if (typeof action.bricksBroken === 'number' && Number.isFinite(action.bricksBroken)) {
        nextActor.bricksBroken = Math.max(nextActor.bricksBroken, Math.floor(action.bricksBroken));
      }
      if (typeof action.lives === 'number' && Number.isFinite(action.lives)) {
        nextActor.lives = clamp(Math.floor(action.lives), 0, 4);
      }

      next.updatedAt = rng.now();

      if (nextActor.score >= next.settings.targetScore) {
        awardRoundWin(
          next,
          nextActor,
          opponent,
          `${nextActor.name} bứt phá chạm mốc ${nextActor.score} điểm!`,
          rng
        );
      }

      return { state: next, ok: true };
    }

    case 'PLAYER_LOST_LIVES': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: true };
      }

      const next = cloneBrickBreakerState(prevState);
      const loser = getBrickBreakerPlayer(next, actor.id)!;
      const winner = next.players.find((p) => p.id !== actor.id)!;

      if (typeof action.score === 'number' && Number.isFinite(action.score)) {
        loser.score = Math.max(loser.score, Math.floor(action.score));
      }
      if (typeof action.bricksBroken === 'number' && Number.isFinite(action.bricksBroken)) {
        loser.bricksBroken = Math.max(loser.bricksBroken, Math.floor(action.bricksBroken));
      }

      loser.lives = 0;
      loser.alive = false;

      awardRoundWin(next, winner, loser, `${loser.name} đã hết mạng bóng!`, rng);
      return { state: next, ok: true };
    }

    case 'NEXT_ROUND': {
      if (prevState.phase !== 'round_over') {
        return { state: prevState, ok: false, error: 'Chưa thể chuyển sang ván mới.' };
      }

      const next = cloneBrickBreakerState(prevState);
      next.phase = 'playing';
      next.roundNumber += 1;
      next.roundWinnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.bricksBroken = 0;
        p.lives = BRICK_INITIAL_LIVES;
        p.alive = true;
      }
      next.lastBanner = `💥 VÁN #${next.roundNumber} KHỞI TRANH!`;
      next.statusText = `Ván #${next.roundNumber} — ai chạm ${next.settings.targetScore} điểm trước?`;
      next.updatedAt = rng.now();
      addBrickLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    case 'REMATCH': {
      const next = cloneBrickBreakerState(prevState);
      next.phase = 'playing';
      next.roundNumber = 1;
      next.roundWinnerId = null;
      next.winnerId = null;
      for (const p of next.players) {
        p.score = 0;
        p.bricksBroken = 0;
        p.wins = 0;
        p.lives = BRICK_INITIAL_LIVES;
        p.alive = true;
        next.scores[p.id] = 0;
      }
      next.lastBanner = '🔄 TRẬN PHÁ GẠCH MỚI BẮT ĐẦU!';
      next.statusText = `${actor.name} mở trận Phá Gạch Neon mới!`;
      next.updatedAt = rng.now();
      addBrickLog(next, '🔄', next.statusText, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
