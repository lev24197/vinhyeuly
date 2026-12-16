import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_SUIKA_DUEL_SETTINGS,
  SUIKA_BOX_HEIGHT,
  SUIKA_BOX_WIDTH,
  SUIKA_DANGER_Y,
  SUIKA_DROP_Y,
  SUIKA_FRUIT_TIERS,
  SUIKA_MAX_TIER,
  SUIKA_OVERFLOW_GRACE_AGE,
  SUIKA_OVERFLOW_LIMIT_SECONDS,
  SUIKA_SPAWN_MAX_TIER,
  type SuikaBoxFrame,
  type SuikaCreatePlayerInput,
  type SuikaDuelAction,
  type SuikaDuelActionResult,
  type SuikaDuelPhase,
  type SuikaDuelPlayer,
  type SuikaDuelSettings,
  type SuikaDuelState,
  type SuikaFruitBody,
  type SuikaFruitTier,
  type SuikaMergeEvent,
  type SuikaStepResult,
} from './types.js';

export const SUIKA_GRAVITY = 860;
const WALL_RESTITUTION = 0.2;
const FLOOR_RESTITUTION = 0.14;
const BALL_RESTITUTION = 0.12;
const MERGE_TOUCH_EPSILON = 1.6;
const SOLVER_ITERATIONS = 6;
const MAX_STEP_DT = 0.05;
const MAX_LOGS = 24;

export const defaultSuikaDuelRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function nextRandomFloat(rng?: RngProvider | (() => number)): number {
  if (typeof rng === 'function') return rng();
  if (rng && typeof rng.nextFloat === 'function') return rng.nextFloat();
  return Math.random();
}

function nowTimestamp(rng?: RngProvider | (() => number)): number {
  if (rng && typeof rng !== 'function' && typeof rng.now === 'function') {
    return rng.now();
  }
  return Date.now();
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

export function clampSuikaTier(tier: number): SuikaFruitTier {
  if (typeof tier !== 'number' || !Number.isFinite(tier)) return 0;
  const rounded = Math.round(tier);
  if (rounded <= 0) return 0;
  if (rounded >= SUIKA_MAX_TIER) return SUIKA_MAX_TIER;
  return rounded as SuikaFruitTier;
}

export function getSuikaTierDef(tier: SuikaFruitTier) {
  return SUIKA_FRUIT_TIERS[clampSuikaTier(tier)];
}

export function rollNextSuikaTier(rng?: RngProvider | (() => number)): SuikaFruitTier {
  const r = nextRandomFloat(rng);
  // Weighted small-to-medium spawn table (tiers 0..4: Cherry..Peach)
  if (r < 0.27) return 0;
  if (r < 0.52) return 1;
  if (r < 0.74) return 2;
  if (r < 0.90) return 3;
  return SUIKA_SPAWN_MAX_TIER;
}

export function createSuikaBoxFrame(
  width: number = SUIKA_BOX_WIDTH,
  height: number = SUIKA_BOX_HEIGHT,
  dangerY: number = SUIKA_DANGER_Y
): SuikaBoxFrame {
  return {
    width,
    height,
    dangerY,
    bodies: [],
    nextBodyId: 1,
    score: 0,
    merges: 0,
    highestTier: 0,
    watermelons: 0,
    overflowTimer: 0,
    overflowDanger: false,
    overflowed: false,
    elapsed: 0,
  };
}

export function cloneSuikaBoxFrame(frame: SuikaBoxFrame): SuikaBoxFrame {
  return {
    ...frame,
    bodies: frame.bodies.map((b) => ({ ...b })),
  };
}

export function dropFruitInBox(
  frame: SuikaBoxFrame,
  tier: SuikaFruitTier,
  dropX: number,
  dropY?: number
): { frame: SuikaBoxFrame; body: SuikaFruitBody } {
  const safeTier = clampSuikaTier(tier);
  const def = SUIKA_FRUIT_TIERS[safeTier];
  const minX = def.radius + 2;
  const maxX = Math.max(minX, frame.width - def.radius - 2);
  const clampedX = clamp(dropX, minX, maxX);
  const y = dropY !== undefined ? clamp(dropY, def.radius + 1, frame.height - def.radius - 1) : Math.max(SUIKA_DROP_Y, def.radius + 2);

  const body: SuikaFruitBody = {
    id: frame.nextBodyId,
    tier: safeTier,
    x: clampedX,
    y,
    vx: 0,
    vy: 28,
    radius: def.radius,
    angle: 0,
    angularVelocity: 0,
    age: 0,
  };

  const nextFrame: SuikaBoxFrame = {
    ...frame,
    bodies: [...frame.bodies.map((b) => ({ ...b })), body],
    nextBodyId: frame.nextBodyId + 1,
    highestTier: safeTier > frame.highestTier ? safeTier : frame.highestTier,
  };

  return { frame: nextFrame, body };
}

export function stepSuikaBoxPhysics(frame: SuikaBoxFrame, rawDt: number): SuikaStepResult {
  const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0, 0, MAX_STEP_DT);
  const next = cloneSuikaBoxFrame(frame);

  if (dt <= 0 || next.overflowed) {
    return {
      frame: next,
      merges: [],
      scoreGained: 0,
      newlyOverflowed: false,
    };
  }

  const merges: SuikaMergeEvent[] = [];
  let scoreGained = 0;

  const subSteps = Math.max(2, Math.ceil(dt / (1 / 120)));
  const subDt = dt / subSteps;
  const airDamp = Math.pow(0.996, subDt * 60);
  const rotDamp = Math.pow(0.96, subDt * 60);

  for (let s = 0; s < subSteps; s += 1) {
    const bodies = next.bodies;

    // 1. Integrate gravity, velocity, and spin
    for (let i = 0; i < bodies.length; i += 1) {
      const b = bodies[i];
      b.age += subDt;
      b.vy += SUIKA_GRAVITY * subDt;
      b.vx *= airDamp;
      b.vy *= airDamp;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.angle += b.angularVelocity * subDt;
      b.angularVelocity *= rotDamp;
    }

    // 2. Detect same-tier merges before hard separation so touching twins fuse smoothly
    const consumed = new Set<number>();
    const spawned: SuikaFruitBody[] = [];

    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (consumed.has(a.id)) continue;

      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (consumed.has(b.id) || a.tier !== b.tier) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const touchDist = a.radius + b.radius + MERGE_TOUCH_EPSILON;
        if (dx * dx + dy * dy <= touchDist * touchDist) {
          consumed.add(a.id);
          consumed.add(b.id);

          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;

          if (a.tier < SUIKA_MAX_TIER) {
            const resultTier = (a.tier + 1) as SuikaFruitTier;
            const def = SUIKA_FRUIT_TIERS[resultTier];
            const clampedX = clamp(mx, def.radius + 1, next.width - def.radius - 1);
            const clampedY = clamp(my, def.radius + 1, next.height - def.radius - 1);
            const newId = next.nextBodyId;
            next.nextBodyId += 1;

            const newBody: SuikaFruitBody = {
              id: newId,
              tier: resultTier,
              x: clampedX,
              y: clampedY,
              vx: clamp((a.vx + b.vx) * 0.25, -140, 140),
              vy: Math.min((a.vy + b.vy) * 0.22, -68),
              radius: def.radius,
              angle: 0,
              angularVelocity: clamp((a.angularVelocity + b.angularVelocity) * 0.3, -3, 3),
              age: 0.35,
            };
            spawned.push(newBody);

            const pts = def.points;
            scoreGained += pts;
            next.score += pts;
            next.merges += 1;
            if (resultTier > next.highestTier) {
              next.highestTier = resultTier;
            }
            if (resultTier === SUIKA_MAX_TIER) {
              next.watermelons += 1;
            }

            merges.push({
              x: clampedX,
              y: clampedY,
              fromTier: a.tier,
              resultTier,
              points: pts,
              isDoubleWatermelon: false,
              newBodyId: newId,
            });

            // Gentle outward pop nudge on immediate neighbors
            const popRange = def.radius * 1.9;
            for (let k = 0; k < bodies.length; k += 1) {
              const other = bodies[k];
              if (consumed.has(other.id)) continue;
              const ox = other.x - clampedX;
              const oy = other.y - clampedY;
              const dSq = ox * ox + oy * oy;
              if (dSq > 0.01 && dSq < popRange * popRange) {
                const d = Math.sqrt(dSq);
                const strength = (1 - d / popRange) * 75;
                other.vx += (ox / d) * strength;
                other.vy += (oy / d) * strength - 18;
              }
            }
          } else {
            // Double Watermelon celebratory pop!
            const pts = SUIKA_FRUIT_TIERS[SUIKA_MAX_TIER].points;
            scoreGained += pts;
            next.score += pts;
            next.merges += 1;
            next.watermelons += 1;

            merges.push({
              x: mx,
              y: my,
              fromTier: SUIKA_MAX_TIER,
              resultTier: null,
              points: pts,
              isDoubleWatermelon: true,
              newBodyId: null,
            });
          }
          break;
        }
      }
    }

    if (consumed.size > 0) {
      const remaining: SuikaFruitBody[] = [];
      for (let i = 0; i < bodies.length; i += 1) {
        if (!consumed.has(bodies[i].id)) {
          remaining.push(bodies[i]);
        }
      }
      for (let i = 0; i < spawned.length; i += 1) {
        remaining.push(spawned[i]);
      }
      next.bodies = remaining;
    }

    // 3. Multi-iteration circle-circle & crate wall/floor constraint solver
    const active = next.bodies;
    for (let iter = 0; iter < SOLVER_ITERATIONS; iter += 1) {
      for (let i = 0; i < active.length; i += 1) {
        const a = active[i];
        const massA = SUIKA_FRUIT_TIERS[a.tier].mass;
        const invMassA = 1 / massA;

        for (let j = i + 1; j < active.length; j += 1) {
          const b = active[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.radius + b.radius;
          const distSq = dx * dx + dy * dy;

          if (distSq < minDist * minDist) {
            let dist = Math.sqrt(distSq);
            let nx = 0;
            let ny = -1;
            if (dist > 0.0001) {
              nx = dx / dist;
              ny = dy / dist;
            } else {
              dist = 0.0001;
              nx = a.id < b.id ? 1 : -1;
              ny = 0;
            }

            const massB = SUIKA_FRUIT_TIERS[b.tier].mass;
            const invMassB = 1 / massB;
            const invMassSum = invMassA + invMassB;

            // Positional correction
            const overlap = minDist - dist;
            const correction = overlap * 0.82;
            const shareA = invMassA / invMassSum;
            const shareB = invMassB / invMassSum;

            a.x -= nx * correction * shareA;
            a.y -= ny * correction * shareA;
            b.x += nx * correction * shareB;
            b.y += ny * correction * shareB;

            // Relative velocity impulse along normal (apply once on first pass)
            if (iter === 0) {
              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                const jImpulse = (-(1 + BALL_RESTITUTION) * velAlongNormal) / invMassSum;
                a.vx -= jImpulse * nx * invMassA;
                a.vy -= jImpulse * ny * invMassA;
                b.vx += jImpulse * nx * invMassB;
                b.vy += jImpulse * ny * invMassB;

                // Tangential friction & rolling spin
                const tx = -ny;
                const ty = nx;
                const velAlongTangent = rvx * tx + rvy * ty;
                const jt = (-velAlongTangent * 0.16) / invMassSum;
                a.vx -= jt * tx * invMassA;
                a.vy -= jt * ty * invMassA;
                b.vx += jt * tx * invMassB;
                b.vy += jt * ty * invMassB;

                a.angularVelocity += (velAlongTangent * 0.015) / Math.max(12, a.radius);
                b.angularVelocity -= (velAlongTangent * 0.015) / Math.max(12, b.radius);
              }
            }
          }
        }

        // Wall & floor boundaries
        if (a.x - a.radius < 0) {
          a.x = a.radius;
          if (a.vx < 0) a.vx = -a.vx * WALL_RESTITUTION;
        } else if (a.x + a.radius > next.width) {
          a.x = next.width - a.radius;
          if (a.vx > 0) a.vx = -a.vx * WALL_RESTITUTION;
        }

        if (a.y + a.radius > next.height) {
          a.y = next.height - a.radius;
          if (a.vy > 0) a.vy = -a.vy * FLOOR_RESTITUTION;
          if (iter === 0) {
            a.vx *= 0.94;
            a.angularVelocity = clamp(a.vx / Math.max(12, a.radius), -5, 5);
          }
        }
      }
    }
  }

  // 4. Danger-line overflow check after grace age
  next.elapsed += dt;
  let anyAboveDanger = false;
  for (let i = 0; i < next.bodies.length; i += 1) {
    const b = next.bodies[i];
    if (b.age >= SUIKA_OVERFLOW_GRACE_AGE && b.y - b.radius < next.dangerY) {
      anyAboveDanger = true;
      break;
    }
  }

  let newlyOverflowed = false;
  if (anyAboveDanger) {
    next.overflowDanger = true;
    next.overflowTimer += dt;
    if (next.overflowTimer >= SUIKA_OVERFLOW_LIMIT_SECONDS) {
      next.overflowed = true;
      newlyOverflowed = true;
    }
  } else {
    next.overflowDanger = false;
    next.overflowTimer = Math.max(0, next.overflowTimer - dt * 1.6);
  }

  return {
    frame: next,
    merges,
    scoreGained,
    newlyOverflowed,
  };
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `suika-${timestamp}-${Math.floor(Math.random() * 100000)}`,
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

function syncScoreMap(players: SuikaDuelPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) {
    out[p.id] = p.score;
  }
  return out;
}

export function createInitialSuikaDuelState(
  playerInputs: SuikaCreatePlayerInput[],
  settings?: Partial<SuikaDuelSettings>,
  rng: RngProvider = defaultSuikaDuelRng
): SuikaDuelState {
  const resolvedSettings: SuikaDuelSettings = {
    targetScore: Math.max(
      200,
      Math.round(settings?.targetScore ?? DEFAULT_SUIKA_DUEL_SETTINGS.targetScore)
    ),
    targetWins: Math.max(
      1,
      Math.round(settings?.targetWins ?? DEFAULT_SUIKA_DUEL_SETTINGS.targetWins)
    ),
  };

  const normalizedInputs: SuikaCreatePlayerInput[] =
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
            id: 'bot-suika',
            name: 'Bot Dưa Hấu',
            avatarId: 'bunny',
            color: '#0EA5E9',
            isBot: true,
          },
        ];

  const players: SuikaDuelPlayer[] = normalizedInputs.map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color || (idx === 0 ? '#F43F5E' : '#0EA5E9'),
    isBot: Boolean(input.isBot),
    score: 0,
    wins: 0,
    highestTier: 0,
    merges: 0,
    watermelons: 0,
    alive: true,
  }));

  const ts = nowTimestamp(rng);

  return {
    phase: 'playing',
    settings: resolvedSettings,
    players,
    scores: syncScoreMap(players),
    roundNumber: 1,
    roundWinnerId: null,
    winnerId: null,
    winReason: null,
    statusText: `Ván 1 bắt đầu! Ghép hoa quả đạt ${resolvedSettings.targetScore}đ trước hoặc trụ vững để thắng!`,
    lastEvent: null,
    logs: [
      makeLog(
        `🍉 Ván 1 bắt đầu — Mục tiêu ${resolvedSettings.targetScore} điểm (BO${resolvedSettings.targetWins * 2 - 1})!`,
        '🍉',
        ts
      ),
    ],
    updatedAt: ts,
  };
}

export function applySuikaDuelAction(
  state: SuikaDuelState,
  action: SuikaDuelAction,
  rng: RngProvider = defaultSuikaDuelRng
): SuikaDuelActionResult {
  const ts = nowTimestamp(rng);

  switch (action.type) {
    case 'REPORT_MERGE': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván đấu không còn ở trạng thái đang chơi.' };
      }

      const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (actorIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }

      const actor = state.players[actorIdx];
      if (!actor.alive) {
        return { ok: false, state, error: 'Thùng hoa quả của người chơi đã tràn.' };
      }

      const mergedTier = clampSuikaTier(action.mergedTier);
      const tierDef = SUIKA_FRUIT_TIERS[mergedTier];
      const rawChain =
        typeof action.chainCount === 'number' && Number.isFinite(action.chainCount)
          ? action.chainCount
          : 1;
      const chainCount = Math.max(1, Math.min(12, Math.round(rawChain)));
      const computedBase = tierDef.points + Math.round((chainCount - 1) * tierDef.points * 0.25);
      const gainedPoints =
        action.points !== undefined && Number.isFinite(action.points)
          ? clamp(Math.round(action.points), 4, 2400)
          : computedBase;

      const createdWatermelon = Boolean(action.createdWatermelon) || mergedTier === SUIKA_MAX_TIER;
      const reportedHighest =
        action.highestTier !== undefined ? clampSuikaTier(action.highestTier) : mergedTier;

      const nextPlayers = state.players.map((p, idx) => {
        if (idx !== actorIdx) return p;
        return {
          ...p,
          score: p.score + gainedPoints,
          merges: p.merges + chainCount,
          highestTier: Math.max(p.highestTier, mergedTier, reportedHighest) as SuikaFruitTier,
          watermelons: p.watermelons + (createdWatermelon ? 1 : 0),
        };
      });

      const updatedActor = nextPlayers[actorIdx];
      let nextPhase: SuikaDuelPhase = state.phase;
      let roundWinnerId = state.roundWinnerId;
      let winnerId = state.winnerId;
      let winReason = state.winReason;
      let statusText = createdWatermelon
        ? `🍉 ${updatedActor.name} ghép thành công Dưa Hấu (+${gainedPoints}đ)!`
        : chainCount > 1
          ? `✨ ${updatedActor.name} chuỗi ghép ×${chainCount} tạo ${tierDef.emoji} ${tierDef.name} (+${gainedPoints}đ)!`
          : `${tierDef.emoji} ${updatedActor.name} ghép được ${tierDef.name} (+${gainedPoints}đ)`;

      let nextLogs = state.logs;
      if (createdWatermelon || mergedTier >= 5 || chainCount >= 2) {
        nextLogs = appendLog(
          nextLogs,
          makeLog(statusText, createdWatermelon ? '🍉' : tierDef.emoji, ts, updatedActor.id)
        );
      }

      if (updatedActor.score >= state.settings.targetScore) {
        nextPlayers[actorIdx] = {
          ...updatedActor,
          wins: updatedActor.wins + 1,
        };
        roundWinnerId = updatedActor.id;
        winReason = `Đạt mốc ${state.settings.targetScore} điểm trước`;

        if (nextPlayers[actorIdx].wins >= state.settings.targetWins) {
          nextPhase = 'game_over';
          winnerId = updatedActor.id;
          statusText = `🏆 ${updatedActor.name} vô địch Suika Đối Kháng (${nextPlayers[actorIdx].wins} thắng)!`;
        } else {
          nextPhase = 'round_over';
          statusText = `🌟 ${updatedActor.name} thắng Ván ${state.roundNumber} với ${updatedActor.score} điểm!`;
        }
        nextLogs = appendLog(nextLogs, makeLog(statusText, '🏆', ts, updatedActor.id));
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          players: nextPlayers,
          scores: syncScoreMap(nextPlayers),
          roundWinnerId,
          winnerId,
          winReason,
          statusText,
          lastEvent: {
            type:
              nextPhase !== 'playing'
                ? 'round_win'
                : createdWatermelon
                  ? 'watermelon'
                  : 'merge',
            actorId: updatedActor.id,
            mergedTier,
            chainCount,
            points: gainedPoints,
            timestamp: ts,
          },
          logs: nextLogs,
          updatedAt: ts,
        },
      };
    }

    case 'PLAYER_OVERFLOW': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván đấu đã kết thúc.' };
      }

      const loserIdx = state.players.findIndex((p) => p.id === action.playerId);
      if (loserIdx < 0) {
        return { ok: false, state, error: 'Không tìm thấy người chơi.' };
      }

      const winnerIdx = loserIdx === 0 ? 1 : 0;
      const loser = state.players[loserIdx];
      const winner = state.players[winnerIdx] ?? loser;

      const nextPlayers = state.players.map((p, idx) => {
        if (idx === loserIdx) {
          return { ...p, alive: false };
        }
        if (idx === winnerIdx) {
          return { ...p, wins: p.wins + 1 };
        }
        return p;
      });

      const updatedWinner = nextPlayers[winnerIdx] ?? nextPlayers[0];
      const isMatchOver = updatedWinner.wins >= state.settings.targetWins;
      const statusText = isMatchOver
        ? `🏆 ${loser.name} tràn thùng! ${updatedWinner.name} thắng chung cuộc (${updatedWinner.wins} ván)!`
        : `💥 ${loser.name} tràn thùng hoa quả! ${updatedWinner.name} thắng Ván ${state.roundNumber}!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: isMatchOver ? 'game_over' : 'round_over',
          players: nextPlayers,
          scores: syncScoreMap(nextPlayers),
          roundWinnerId: updatedWinner.id,
          winnerId: isMatchOver ? updatedWinner.id : null,
          winReason: `${loser.name} bị tràn vạch giới hạn`,
          statusText,
          lastEvent: {
            type: 'overflow',
            actorId: loser.id,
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
      const nextPlayers = state.players.map((p) => ({
        ...p,
        score: 0,
        highestTier: 0 as SuikaFruitTier,
        merges: 0,
        watermelons: 0,
        alive: true,
      }));

      const statusText = `🍉 Ván ${nextRoundNumber} bắt đầu! Ghép tới Dưa Hấu nào!`;
      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          players: nextPlayers,
          scores: syncScoreMap(nextPlayers),
          roundNumber: nextRoundNumber,
          roundWinnerId: null,
          winReason: null,
          statusText,
          lastEvent: null,
          logs: appendLog(state.logs, makeLog(statusText, '🍉', ts)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextPlayers = state.players.map((p) => ({
        ...p,
        score: 0,
        wins: 0,
        highestTier: 0 as SuikaFruitTier,
        merges: 0,
        watermelons: 0,
        alive: true,
      }));

      const statusText = `🔄 Trận mới bắt đầu! Mục tiêu ${state.settings.targetScore} điểm!`;
      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          players: nextPlayers,
          scores: syncScoreMap(nextPlayers),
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
