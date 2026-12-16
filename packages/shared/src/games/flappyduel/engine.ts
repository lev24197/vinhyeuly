import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_FLAPPY_DUEL_SETTINGS,
  FLAPPY_BASE_SCROLL_SPEED,
  FLAPPY_BIRD_RADIUS,
  FLAPPY_BIRD_X,
  FLAPPY_FLAP_VELOCITY,
  FLAPPY_GRAVITY,
  FLAPPY_GROUND_Y,
  FLAPPY_HEART_COIN_BONUS,
  FLAPPY_MAX_SCROLL_SPEED,
  FLAPPY_PIPE_GAP,
  FLAPPY_PIPE_SPACING,
  FLAPPY_PIPE_WIDTH,
  FLAPPY_WORLD_HEIGHT,
  FLAPPY_WORLD_WIDTH,
  type FlappyArenaFrame,
  type FlappyBirdBody,
  type FlappyCreatePlayerInput,
  type FlappyDuelAction,
  type FlappyDuelActionResult,
  type FlappyDuelPhase,
  type FlappyDuelPlayer,
  type FlappyDuelSettings,
  type FlappyDuelState,
  type FlappyPipe,
  type FlappyStepEvent,
  type FlappyStepResult,
} from './types.js';

const MAX_STEP_DT = 0.04;
const MAX_FALL_SPEED = 470;
const PIPE_HITBOX_FORGIVENESS = 2.5;
const MAX_LOGS = 24;

export const defaultFlappyDuelRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function nowTimestamp(rng?: RngProvider): number {
  return rng && typeof rng.now === 'function' ? rng.now() : Date.now();
}

function deterministicHash01(seed: number, index: number): number {
  let x = (Math.imul(seed ^ 0x9e3779b9, 1664525) + Math.imul(index + 1, 1013904223)) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d) >>> 0;
  x ^= x >>> 12;
  return (x >>> 0) / 4294967296;
}

export function createDeterministicFlappyPipe(
  seed: number,
  pipeId: number,
  x: number,
  prevGapY: number | null,
  groundY: number = FLAPPY_GROUND_Y
): FlappyPipe {
  const gapHeight = Math.max(96, FLAPPY_PIPE_GAP - Math.min(14, Math.floor(pipeId / 4) * 2));
  const minGapY = gapHeight * 0.5 + 34;
  const maxGapY = groundY - gapHeight * 0.5 - 34;
  const raw = deterministicHash01(seed, pipeId * 3 + 1);
  let gapY = minGapY + raw * (maxGapY - minGapY);

  // Smooth vertical transitions between consecutive pipes so no jump is impossible
  if (prevGapY !== null) {
    const maxDelta = 82;
    gapY = clamp(gapY, prevGapY - maxDelta, prevGapY + maxDelta);
    gapY = clamp(gapY, minGapY, maxGapY);
  }

  const coinRoll = deterministicHash01(seed, pipeId * 3 + 2);
  const coinOffsetRoll = deterministicHash01(seed, pipeId * 3 + 3);

  return {
    id: pipeId,
    x,
    gapY,
    gapHeight,
    hasCoin: coinRoll < 0.72,
    coinOffsetY: (coinOffsetRoll - 0.5) * (gapHeight * 0.34),
    passedBy: {},
    coinCollectedBy: {},
  };
}

function cloneBird(b: FlappyBirdBody): FlappyBirdBody {
  return { ...b };
}

function clonePipe(p: FlappyPipe): FlappyPipe {
  return {
    ...p,
    passedBy: { ...p.passedBy },
    coinCollectedBy: { ...p.coinCollectedBy },
  };
}

export function cloneFlappyArenaFrame(frame: FlappyArenaFrame): FlappyArenaFrame {
  return {
    ...frame,
    birds: [cloneBird(frame.birds[0]), cloneBird(frame.birds[1])],
    pipes: frame.pipes.map(clonePipe),
  };
}

export function createFlappyArenaFrame(
  seed: number = 1337,
  birdIds: readonly [string, string] = ['p1', 'p2'],
  targetPipes: number = DEFAULT_FLAPPY_DUEL_SETTINGS.targetPipes
): FlappyArenaFrame {
  const startY = FLAPPY_GROUND_Y * 0.45;
  const pipes: FlappyPipe[] = [];
  let prevGapY: number | null = startY;
  const firstPipeX = FLAPPY_BIRD_X + 268;

  for (let i = 0; i < 4; i += 1) {
    const pipe = createDeterministicFlappyPipe(
      seed,
      i + 1,
      firstPipeX + i * FLAPPY_PIPE_SPACING,
      prevGapY,
      FLAPPY_GROUND_Y
    );
    pipes.push(pipe);
    prevGapY = pipe.gapY;
  }

  return {
    seed,
    width: FLAPPY_WORLD_WIDTH,
    height: FLAPPY_WORLD_HEIGHT,
    groundY: FLAPPY_GROUND_Y,
    scrollSpeed: FLAPPY_BASE_SCROLL_SPEED,
    distance: 0,
    elapsed: 0,
    started: false,
    birds: [
      {
        id: birdIds[0],
        y: startY,
        vy: 0,
        alive: true,
        pipesCleared: 0,
        coins: 0,
        score: 0,
        wingPhase: 0,
        crashReason: null,
      },
      {
        id: birdIds[1],
        y: startY + 6,
        vy: 0,
        alive: true,
        pipesCleared: 0,
        coins: 0,
        score: 0,
        wingPhase: 0,
        crashReason: null,
      },
    ],
    pipes,
    nextPipeId: 5,
    targetPipes: Math.max(5, targetPipes),
  };
}

export function flapFlappyBird(
  frame: FlappyArenaFrame,
  birdIndex: 0 | 1
): FlappyArenaFrame {
  const next = cloneFlappyArenaFrame(frame);
  const bird = next.birds[birdIndex];
  if (!bird.alive) return next;
  next.started = true;
  bird.vy = FLAPPY_FLAP_VELOCITY;
  bird.wingPhase = 1;
  return next;
}

function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const nearestX = clamp(cx, rx, rx + rw);
  const nearestY = clamp(cy, ry, ry + rh);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < r * r;
}

export function stepFlappyArenaFrame(
  frame: FlappyArenaFrame,
  rawDt: number
): FlappyStepResult {
  const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0, 0, MAX_STEP_DT);
  const next = cloneFlappyArenaFrame(frame);
  const events: FlappyStepEvent[] = [];

  if (dt <= 0) {
    return { frame: next, events };
  }

  next.elapsed += dt;

  // Idle hover bobbing before the first flap
  if (!next.started) {
    const hoverBase = next.groundY * 0.45;
    next.birds[0].y = hoverBase + Math.sin(next.elapsed * 4.4) * 6;
    next.birds[1].y = hoverBase + 6 + Math.sin(next.elapsed * 4.4 + 0.9) * 6;
    next.birds[0].wingPhase = (next.elapsed * 5) % 1;
    next.birds[1].wingPhase = (next.elapsed * 5 + 0.4) % 1;
    return { frame: next, events };
  }

  // Smooth speed scaling with progress
  const maxCleared = Math.max(next.birds[0].pipesCleared, next.birds[1].pipesCleared);
  next.scrollSpeed = Math.min(
    FLAPPY_MAX_SCROLL_SPEED,
    FLAPPY_BASE_SCROLL_SPEED + maxCleared * 2.1
  );

  const dx = next.scrollSpeed * dt;
  next.distance += dx;

  // Scroll pipes left and ensure stream extends beyond screen width
  for (let i = 0; i < next.pipes.length; i += 1) {
    next.pipes[i].x -= dx;
  }

  while (next.pipes.length > 0 && next.pipes[0].x + FLAPPY_PIPE_WIDTH < -36) {
    next.pipes.shift();
  }

  while (
    next.pipes.length === 0 ||
    next.pipes[next.pipes.length - 1].x < next.width + FLAPPY_PIPE_SPACING
  ) {
    const lastPipe = next.pipes[next.pipes.length - 1];
    const spawnX = lastPipe ? lastPipe.x + FLAPPY_PIPE_SPACING : FLAPPY_BIRD_X + 260;
    const newPipe = createDeterministicFlappyPipe(
      next.seed,
      next.nextPipeId,
      spawnX,
      lastPipe ? lastPipe.gapY : next.groundY * 0.45,
      next.groundY
    );
    next.pipes.push(newPipe);
    next.nextPipeId += 1;
  }

  const hitRadius = Math.max(6, FLAPPY_BIRD_RADIUS - PIPE_HITBOX_FORGIVENESS);

  for (let idx = 0; idx < 2; idx += 1) {
    const birdIndex = idx as 0 | 1;
    const bird = next.birds[birdIndex];
    if (!bird.alive) continue;

    bird.vy = Math.min(MAX_FALL_SPEED, bird.vy + FLAPPY_GRAVITY * dt);
    bird.y += bird.vy * dt;
    bird.wingPhase = Math.max(0, bird.wingPhase - dt * 3.4);

    // Gentle sky ceiling clamp
    if (bird.y < FLAPPY_BIRD_RADIUS + 2) {
      bird.y = FLAPPY_BIRD_RADIUS + 2;
      if (bird.vy < 0) bird.vy = 0;
    }

    // Ground collision
    if (bird.y + hitRadius >= next.groundY) {
      bird.y = next.groundY - hitRadius;
      bird.vy = 0;
      bird.alive = false;
      bird.crashReason = 'ground';
      events.push({
        type: 'crash',
        birdIndex,
        birdId: bird.id,
        x: FLAPPY_BIRD_X,
        y: bird.y,
      });
      continue;
    }

    // Pipe collisions, coin pickups, and clearances
    let crashed = false;
    for (let pIdx = 0; pIdx < next.pipes.length; pIdx += 1) {
      const pipe = next.pipes[pIdx];
      const topHeight = Math.max(0, pipe.gapY - pipe.gapHeight * 0.5);
      const bottomY = pipe.gapY + pipe.gapHeight * 0.5;
      const bottomHeight = Math.max(0, next.groundY - bottomY);

      if (
        circleIntersectsRect(
          FLAPPY_BIRD_X,
          bird.y,
          hitRadius,
          pipe.x,
          0,
          FLAPPY_PIPE_WIDTH,
          topHeight
        ) ||
        circleIntersectsRect(
          FLAPPY_BIRD_X,
          bird.y,
          hitRadius,
          pipe.x,
          bottomY,
          FLAPPY_PIPE_WIDTH,
          bottomHeight
        )
      ) {
        bird.alive = false;
        bird.crashReason = 'pipe';
        crashed = true;
        events.push({
          type: 'crash',
          birdIndex,
          birdId: bird.id,
          x: FLAPPY_BIRD_X,
          y: bird.y,
        });
        break;
      }

      // Golden Heart Coin pickup inside gap
      if (pipe.hasCoin && !pipe.coinCollectedBy[bird.id]) {
        const coinX = pipe.x + FLAPPY_PIPE_WIDTH * 0.5;
        const coinY = pipe.gapY + pipe.coinOffsetY;
        const cdx = FLAPPY_BIRD_X - coinX;
        const cdy = bird.y - coinY;
        const pickupR = FLAPPY_BIRD_RADIUS + 13;
        if (cdx * cdx + cdy * cdy <= pickupR * pickupR) {
          pipe.coinCollectedBy[bird.id] = true;
          bird.coins += 1;
          bird.score += FLAPPY_HEART_COIN_BONUS;
          events.push({
            type: 'coin',
            birdIndex,
            birdId: bird.id,
            x: coinX,
            y: coinY,
            points: FLAPPY_HEART_COIN_BONUS,
          });
        }
      }

      // Pipe clearance check
      if (!pipe.passedBy[bird.id] && pipe.x + FLAPPY_PIPE_WIDTH < FLAPPY_BIRD_X) {
        pipe.passedBy[bird.id] = true;
        bird.pipesCleared += 1;
        bird.score += 1;
        events.push({
          type: 'pipe_pass',
          birdIndex,
          birdId: bird.id,
          x: FLAPPY_BIRD_X,
          y: bird.y,
          points: 1,
        });

        if (bird.pipesCleared >= next.targetPipes) {
          events.push({
            type: 'finish',
            birdIndex,
            birdId: bird.id,
            x: FLAPPY_BIRD_X,
            y: bird.y,
          });
        }
      }
    }

    if (crashed) continue;
  }

  return { frame: next, events };
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `flappy-${timestamp}-${Math.floor(Math.random() * 100000)}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function appendLog(logs: GameLogEntry[], entry: GameLogEntry): GameLogEntry[] {
  const next = [...logs, entry];
  return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
}

function syncScores(players: FlappyDuelPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) {
    out[p.id] = p.score;
  }
  return out;
}

export function createInitialFlappyDuelState(
  playerInputs: FlappyCreatePlayerInput[],
  settings?: Partial<FlappyDuelSettings>,
  rng: RngProvider = defaultFlappyDuelRng
): FlappyDuelState {
  const resolvedSettings: FlappyDuelSettings = {
    targetWins: Math.max(
      1,
      Math.round(settings?.targetWins ?? DEFAULT_FLAPPY_DUEL_SETTINGS.targetWins)
    ),
    targetPipes: Math.max(
      5,
      Math.round(settings?.targetPipes ?? DEFAULT_FLAPPY_DUEL_SETTINGS.targetPipes)
    ),
  };

  const normalizedInputs: FlappyCreatePlayerInput[] =
    playerInputs.length >= 2
      ? playerInputs.slice(0, 2)
      : [
          playerInputs[0] ?? {
            id: 'p1',
            name: 'Bạn',
            avatarId: 'peach',
            color: '#F43F5E',
            isBot: false,
          },
          {
            id: 'bot-flappy',
            name: 'Bot Chim Xanh',
            avatarId: 'bunny',
            color: '#0EA5E9',
            isBot: true,
          },
        ];

  const players: FlappyDuelPlayer[] = normalizedInputs.map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || (idx === 0 ? '#F43F5E' : '#0EA5E9'),
    isBot: Boolean(input.isBot),
    score: 0,
    bestScore: 0,
    wins: 0,
    coins: 0,
    pipesCleared: 0,
    alive: true,
  }));

  const ts = nowTimestamp(rng);
  const seed = Math.max(1, Math.floor((rng.nextFloat?.() ?? 0.42) * 900000) + 1000);

  return {
    phase: 'playing',
    settings: resolvedSettings,
    seed,
    players,
    scores: syncScores(players),
    roundNumber: 1,
    roundWinnerId: null,
    winnerId: null,
    winReason: null,
    statusText: `🐥 Ván 1 bắt đầu! Bay qua ${resolvedSettings.targetPipes} ống trước hoặc trụ vững để thắng!`,
    lastEvent: null,
    logs: [
      makeLog(
        `🐥 Ván 1 bắt đầu — Chạm hoặc bấm Space để vỗ cánh (Mục tiêu ${resolvedSettings.targetPipes} ống)!`,
        '🐥',
        ts
      ),
    ],
    updatedAt: ts,
  };
}

export function applyFlappyDuelAction(
  state: FlappyDuelState,
  action: FlappyDuelAction,
  rng: RngProvider = defaultFlappyDuelRng
): FlappyDuelActionResult {
  const ts = nowTimestamp(rng);

  switch (action.type) {
    case 'REPORT_FLIGHT': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván đấu không ở trạng thái đang bay.' };
      }
      const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }
      const actor = state.players[actorIdx];
      if (!actor.alive) {
        return { ok: false, state, error: 'Chim của người chơi đã va chạm.' };
      }

      const rawPipes =
        typeof action.pipesCleared === 'number' && Number.isFinite(action.pipesCleared)
          ? action.pipesCleared
          : actor.pipesCleared;
      const rawCoins =
        typeof action.coins === 'number' && Number.isFinite(action.coins)
          ? action.coins
          : actor.coins;
      const nextPipes = Math.max(actor.pipesCleared, Math.max(0, Math.round(rawPipes)));
      const nextCoins = Math.max(actor.coins, Math.max(0, Math.round(rawCoins)));
      const computedScore = nextPipes + nextCoins * FLAPPY_HEART_COIN_BONUS;
      const nextScore = Math.max(
        actor.score,
        action.score !== undefined && Number.isFinite(action.score)
          ? Math.max(computedScore, Math.round(action.score))
          : computedScore
      );

      const nextPlayers = state.players.map((p, idx) => {
        if (idx !== actorIdx) return p;
        return {
          ...p,
          pipesCleared: nextPipes,
          coins: nextCoins,
          score: nextScore,
          bestScore: Math.max(p.bestScore, nextScore),
        };
      });

      const updatedActor = nextPlayers[actorIdx];
      let nextPhase: FlappyDuelPhase = state.phase;
      let roundWinnerId = state.roundWinnerId;
      let winnerId = state.winnerId;
      let winReason = state.winReason;
      let statusText = `🐥 ${updatedActor.name} vượt ${updatedActor.pipesCleared}/${state.settings.targetPipes} ống (${updatedActor.score}đ)!`;
      let nextLogs = state.logs;

      if (updatedActor.pipesCleared >= state.settings.targetPipes) {
        nextPlayers[actorIdx] = {
          ...updatedActor,
          wins: updatedActor.wins + 1,
        };
        roundWinnerId = updatedActor.id;
        winReason = `Cán đích ${state.settings.targetPipes} ống đầu tiên`;

        if (nextPlayers[actorIdx].wins >= state.settings.targetWins) {
          nextPhase = 'game_over';
          winnerId = updatedActor.id;
          statusText = `🏆 ${updatedActor.name} vô địch Chim Vỗ Cánh (${nextPlayers[actorIdx].wins} thắng)!`;
        } else {
          nextPhase = 'round_over';
          statusText = `🌟 ${updatedActor.name} về đích Ván ${state.roundNumber} với ${updatedActor.score}đ!`;
        }
        nextLogs = appendLog(nextLogs, makeLog(statusText, '🏆', ts, updatedActor.id));
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundWinnerId,
          winnerId,
          winReason,
          statusText,
          lastEvent: {
            type: nextPhase !== 'playing' ? 'round_win' : 'flight',
            actorId: updatedActor.id,
            pipesCleared: updatedActor.pipesCleared,
            coins: updatedActor.coins,
            score: updatedActor.score,
            timestamp: ts,
          },
          logs: nextLogs,
          updatedAt: ts,
        },
      };
    }

    case 'PLAYER_CRASH': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván đấu đã kết thúc.' };
      }
      const loserIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (loserIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }

      const winnerIdx = loserIdx === 0 ? 1 : 0;
      const loser = state.players[loserIdx];
      const rawCrashPipes =
        typeof action.pipesCleared === 'number' && Number.isFinite(action.pipesCleared)
          ? action.pipesCleared
          : loser.pipesCleared;
      const rawCrashCoins =
        typeof action.coins === 'number' && Number.isFinite(action.coins)
          ? action.coins
          : loser.coins;
      const nextPipes = Math.max(
        loser.pipesCleared,
        Math.max(0, Math.round(rawCrashPipes))
      );
      const nextCoins = Math.max(
        loser.coins,
        Math.max(0, Math.round(rawCrashCoins))
      );
      const nextScore = Math.max(
        loser.score,
        action.score !== undefined && Number.isFinite(action.score)
          ? Math.round(action.score)
          : nextPipes + nextCoins * FLAPPY_HEART_COIN_BONUS
      );

      const nextPlayers = state.players.map((p, idx) => {
        if (idx === loserIdx) {
          return {
            ...p,
            alive: false,
            pipesCleared: nextPipes,
            coins: nextCoins,
            score: nextScore,
            bestScore: Math.max(p.bestScore, nextScore),
          };
        }
        if (idx === winnerIdx) {
          return {
            ...p,
            wins: p.wins + 1,
          };
        }
        return p;
      });

      const updatedWinner = nextPlayers[winnerIdx] ?? nextPlayers[0];
      const isMatchOver = updatedWinner.wins >= state.settings.targetWins;
      const statusText = isMatchOver
        ? `🏆 ${loser.name} va chạm! ${updatedWinner.name} vô địch (${updatedWinner.wins} ván)!`
        : `💥 ${loser.name} đâm ống! ${updatedWinner.name} thắng Ván ${state.roundNumber}!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: isMatchOver ? 'game_over' : 'round_over',
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundWinnerId: updatedWinner.id,
          winnerId: isMatchOver ? updatedWinner.id : null,
          winReason: `${loser.name} va chạm chướng ngại vật`,
          statusText,
          lastEvent: {
            type: 'crash',
            actorId: loser.id,
            pipesCleared: nextPipes,
            coins: nextCoins,
            score: nextScore,
            timestamp: ts,
          },
          logs: appendLog(state.logs, makeLog(statusText, '💥', ts, loser.id)),
          updatedAt: ts,
        },
      };
    }

    case 'NEXT_ROUND':
    case 'next_round': {
      if (state.phase !== 'round_over') {
        return { ok: false, state, error: 'Chưa thể sang ván mới lúc này.' };
      }

      const nextRoundNumber = state.roundNumber + 1;
      const nextSeed = ((state.seed + 7919) % 900000) + 1000;
      const nextPlayers = state.players.map((p) => ({
        ...p,
        score: 0,
        coins: 0,
        pipesCleared: 0,
        alive: true,
      }));
      const statusText = `🐥 Ván ${nextRoundNumber} bắt đầu! Bay cùng nhau nào!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          seed: nextSeed,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRoundNumber,
          roundWinnerId: null,
          winReason: null,
          statusText,
          lastEvent: null,
          logs: appendLog(state.logs, makeLog(statusText, '🐥', ts)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextSeed = Math.max(1, Math.floor((rng.nextFloat?.() ?? 0.37) * 900000) + 1000);
      const nextPlayers = state.players.map((p) => ({
        ...p,
        score: 0,
        wins: 0,
        coins: 0,
        pipesCleared: 0,
        alive: true,
      }));
      const statusText = `🔄 Trận mới bắt đầu! Bay qua ${state.settings.targetPipes} ống nào!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          seed: nextSeed,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: 1,
          roundWinnerId: null,
          winnerId: null,
          winReason: null,
          statusText,
          lastEvent: {
            type: 'rematch',
            actorId: action.playerId ?? nextPlayers[0]?.id ?? 'p1',
            timestamp: ts,
          },
          logs: [makeLog(statusText, '🔄', ts)],
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động không hợp lệ.' };
  }
}
