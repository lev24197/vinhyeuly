import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_PLINKO_SETTINGS,
  PLINKO_ARENA_W,
  PLINKO_BASE_POINTS,
  PLINKO_BUCKET_COUNT,
  PLINKO_BUCKET_LEFT,
  PLINKO_BUCKET_RIGHT,
  PLINKO_BUCKET_TOP_Y,
  PLINKO_BUCKET_WIDTH,
  PLINKO_DROP_MAX_X,
  PLINKO_DROP_MIN_X,
  PLINKO_DROP_Y,
  PLINKO_GRAVITY,
  PLINKO_MARBLES_PER_PLAYER,
  PLINKO_MARBLE_RADIUS,
  PLINKO_MULTIPLIERS,
  PLINKO_PEG_DX,
  PLINKO_PEG_DY,
  PLINKO_PEG_RADIUS,
  PLINKO_ROWS,
  PLINKO_TOP_PEG_Y,
  type PlinkoAction,
  type PlinkoActionResult,
  type PlinkoBoardFrame,
  type PlinkoLandingEvent,
  type PlinkoMarble,
  type PlinkoPeg,
  type PlinkoPlayer,
  type PlinkoSettings,
  type PlinkoState,
} from './types.js';

const PLAYER_COLORS = ['#fb7185', '#38bdf8', '#fbbf24', '#a78bfa'];

/** Generates the authentic 10-row triangular Plinko peg pyramid (3..12 pegs = 75 pegs). */
export function createPlinkoPegPyramid(): PlinkoPeg[] {
  const pegs: PlinkoPeg[] = [];
  const centerX = PLINKO_ARENA_W / 2;
  let id = 1;

  for (let row = 0; row < PLINKO_ROWS; row += 1) {
    const count = row + 3;
    const rowWidth = (count - 1) * PLINKO_PEG_DX;
    const startX = centerX - rowWidth / 2;
    const y = PLINKO_TOP_PEG_Y + row * PLINKO_PEG_DY;

    for (let col = 0; col < count; col += 1) {
      pegs.push({
        id: id++,
        row,
        col,
        x: startX + col * PLINKO_PEG_DX,
        y,
        glow: 0,
      });
    }
  }

  return pegs;
}

export function clampPlinkoDropX(x: number): number {
  if (!Number.isFinite(x)) return (PLINKO_DROP_MIN_X + PLINKO_DROP_MAX_X) / 2;
  return Math.max(PLINKO_DROP_MIN_X, Math.min(PLINKO_DROP_MAX_X, x));
}

export function getPlinkoBucketIndexForX(x: number): number {
  const raw = Math.floor((x - PLINKO_BUCKET_LEFT) / PLINKO_BUCKET_WIDTH);
  return Math.max(0, Math.min(PLINKO_BUCKET_COUNT - 1, raw));
}

export function getPlinkoPointsForSlot(slotIndex: number): {
  multiplier: number;
  points: number;
} {
  const safe = Math.max(0, Math.min(PLINKO_BUCKET_COUNT - 1, slotIndex));
  const multiplier = PLINKO_MULTIPLIERS[safe];
  return {
    multiplier,
    points: Math.round(PLINKO_BASE_POINTS * multiplier),
  };
}

export function createPlinkoBoardFrame(
  totalMarbles: number = PLINKO_MARBLES_PER_PLAYER,
): PlinkoBoardFrame {
  return {
    pegs: createPlinkoPegPyramid(),
    marbles: [],
    sparks: [],
    bucketGlows: Array<number>(PLINKO_BUCKET_COUNT).fill(0),
    totalMarbles: Math.max(1, Math.floor(totalMarbles)),
    droppedCount: 0,
    landedCount: 0,
    score: 0,
    jackpots: 0,
    bigHits: 0,
    bestMultiplier: 0,
    nextMarbleId: 1,
    recentEvents: [],
    finished: false,
    timeSec: 0,
  };
}

export function clonePlinkoBoardFrame(frame: PlinkoBoardFrame): PlinkoBoardFrame {
  return {
    ...frame,
    pegs: frame.pegs.map((p) => ({ ...p })),
    marbles: frame.marbles.map((m) => ({
      ...m,
      trail: m.trail.map((t) => ({ ...t })),
    })),
    sparks: frame.sparks.map((s) => ({ ...s })),
    bucketGlows: [...frame.bucketGlows],
    recentEvents: frame.recentEvents.map((e) => ({ ...e })),
  };
}

/**
 * Drops a new glowing marble from `dropX` along the top rail (supports rapid multi-ball drops!).
 */
export function dropPlinkoMarble(
  frame: PlinkoBoardFrame,
  dropX: number,
  rng: RngProvider = defaultRng,
): PlinkoBoardFrame {
  const next = clonePlinkoBoardFrame(frame);
  if (next.finished || next.droppedCount >= next.totalMarbles) {
    return next;
  }

  const clampedX = clampPlinkoDropX(dropX);
  const id = next.nextMarbleId;
  // Subtle deterministic micro-nudge so consecutive drops at the exact same X bounce livelily
  const nudge = (rng.nextFloat() * 2 - 1) * 16;
  const hue = (335 + (id - 1) * 42) % 360;

  const marble: PlinkoMarble = {
    id,
    x: clampedX,
    y: PLINKO_DROP_Y,
    vx: nudge,
    vy: 28,
    hue,
    ageSec: 0,
    trail: [{ x: clampedX, y: PLINKO_DROP_Y }],
  };

  next.marbles.push(marble);
  next.droppedCount += 1;
  next.nextMarbleId += 1;
  return next;
}

/**
 * Sub-stepped 60fps Plinko peg-board physics:
 * - Gravity + elastic peg deflection + deterministic anti-stick jitter + peg hit glow
 * - Outer wall containment + divider lip bounces
 * - Exact 9-bucket landing scoring + celebratory landing events!
 */
export function stepPlinkoBoardFrame(
  frame: PlinkoBoardFrame,
  dtSec: number,
): PlinkoBoardFrame {
  const dt = Number.isFinite(dtSec) ? Math.min(0.05, Math.max(0, dtSec)) : 0;
  const next = clonePlinkoBoardFrame(frame);
  next.timeSec += dt;
  next.recentEvents = [];

  // Decay peg & bucket glows
  for (const peg of next.pegs) {
    if (peg.glow > 0) peg.glow = Math.max(0, peg.glow - dt * 2.8);
  }
  for (let i = 0; i < next.bucketGlows.length; i += 1) {
    if (next.bucketGlows[i] > 0) {
      next.bucketGlows[i] = Math.max(0, next.bucketGlows[i] - dt * 1.9);
    }
  }

  // Step spark particles
  const liveSparks = [];
  for (const s of next.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 260 * dt;
    s.life -= dt * 2.4;
    if (s.life > 0) liveSparks.push(s);
  }
  next.sparks = liveSparks;

  if (next.marbles.length === 0) {
    if (next.droppedCount >= next.totalMarbles) {
      next.finished = true;
    }
    return next;
  }

  const SUBSTEPS = 3;
  const subDt = dt / SUBSTEPS;
  const minDist = PLINKO_MARBLE_RADIUS + PLINKO_PEG_RADIUS;
  const minDistSq = minDist * minDist;
  const wallLeft = PLINKO_BUCKET_LEFT + PLINKO_MARBLE_RADIUS;
  const wallRight = PLINKO_BUCKET_RIGHT - PLINKO_MARBLE_RADIUS;

  const landedIds = new Set<number>();

  for (let step = 0; step < SUBSTEPS; step += 1) {
    for (const m of next.marbles) {
      if (landedIds.has(m.id)) continue;

      m.ageSec += subDt;
      m.vy += PLINKO_GRAVITY * subDt;
      m.vx *= Math.pow(0.985, subDt);
      m.x += m.vx * subDt;
      m.y += m.vy * subDt;

      // Soft triangular funnel bounce on outer walls
      if (m.x < wallLeft) {
        m.x = wallLeft;
        m.vx = Math.abs(m.vx) * 0.65 + 14;
      } else if (m.x > wallRight) {
        m.x = wallRight;
        m.vx = -Math.abs(m.vx) * 0.65 - 14;
      }

      // Elastic collisions against 10-row triangular pegs
      for (const peg of next.pegs) {
        const dy = m.y - peg.y;
        if (dy > minDist || dy < -minDist) continue;
        const dx = m.x - peg.x;
        if (dx > minDist || dx < -minDist) continue;

        const distSq = dx * dx + dy * dy;
        if (distSq < minDistSq) {
          const dist = Math.sqrt(distSq) || 0.001;
          let nx = dx / dist;
          const ny = dy / dist;

          // Deterministic symmetry breaker if hitting dead center on top of peg
          if (Math.abs(nx) < 0.08) {
            nx = ((m.id * 17 + peg.id * 31) % 2 === 0 ? 1 : -1) * 0.22;
          }

          const overlap = minDist - dist;
          m.x += nx * overlap;
          m.y += ny * overlap;

          const vn = m.vx * nx + m.vy * ny;
          if (vn < 0) {
            const restitution = 0.56;
            m.vx -= (1 + restitution) * vn * nx;
            m.vy -= (1 + restitution) * vn * ny;
            // Subtle crisp horizontal scatter across pegs
            const jitter = (((m.id * 29 + peg.id * 13) % 11) - 5) * 3.8;
            m.vx += jitter;
            // Clamp extreme horizontal speed so marbles stay playful
            m.vx = Math.max(-290, Math.min(290, m.vx));
          }

          peg.glow = 1;
          if (next.sparks.length < 36 && step === 0) {
            next.sparks.push({
              x: peg.x,
              y: peg.y,
              vx: nx * 55 + (((peg.id * 7) % 5) - 2) * 18,
              vy: ny * 55 - 24,
              life: 0.55,
              color: '#fde047',
            });
          }
        }
      }

      // Bucket landing check (or safety timeout after 7.5s)
      if (m.y >= PLINKO_BUCKET_TOP_Y || m.ageSec >= 7.5) {
        landedIds.add(m.id);
        const slotIndex = getPlinkoBucketIndexForX(m.x);
        const { multiplier, points } = getPlinkoPointsForSlot(slotIndex);

        next.landedCount += 1;
        next.score += points;
        next.bucketGlows[slotIndex] = 1;
        if (multiplier > next.bestMultiplier) next.bestMultiplier = multiplier;
        if (multiplier >= 10) next.jackpots += 1;
        if (multiplier >= 5) next.bigHits += 1;

        const ev: PlinkoLandingEvent = {
          marbleId: m.id,
          slotIndex,
          multiplier,
          points,
          x: PLINKO_BUCKET_LEFT + (slotIndex + 0.5) * PLINKO_BUCKET_WIDTH,
          isJackpot: multiplier >= 10,
          isBigHit: multiplier >= 5,
        };
        next.recentEvents.push(ev);

        // Celebration sparks on bucket landing
        const burstCount = multiplier >= 10 ? 10 : multiplier >= 5 ? 6 : 3;
        for (let k = 0; k < burstCount && next.sparks.length < 48; k += 1) {
          const ang = -Math.PI * (0.15 + (0.7 * k) / Math.max(1, burstCount - 1));
          const spd = 85 + (k % 3) * 45;
          next.sparks.push({
            x: ev.x,
            y: PLINKO_BUCKET_TOP_Y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.85,
            color: multiplier >= 10 ? '#fde047' : multiplier >= 5 ? '#fb7185' : '#38bdf8',
          });
        }
      }
    }
  }

  // Update trails & filter landed marbles
  const remaining: PlinkoMarble[] = [];
  for (const m of next.marbles) {
    if (landedIds.has(m.id)) continue;
    m.trail.push({ x: m.x, y: m.y });
    if (m.trail.length > 7) m.trail.shift();
    remaining.push(m);
  }
  next.marbles = remaining;

  if (next.droppedCount >= next.totalMarbles && next.marbles.length === 0) {
    next.finished = true;
  }

  return next;
}

// ============================================================
// MULTIPLAYER / ROOM STATE ENGINE
// ============================================================

function makeScoresRecord(players: readonly PlinkoPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

function appendLog(
  logs: readonly GameLogEntry[],
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string,
): GameLogEntry[] {
  const now = rng.now();
  const entry: GameLogEntry = {
    id: `plinko-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [entry, ...logs].slice(0, 40);
}

export function getPlinkoPlayer(
  state: PlinkoState,
  playerId: string,
): PlinkoPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function determinePlinkoWinner(players: readonly PlinkoPlayer[]): PlinkoPlayer | null {
  if (players.length === 0) return null;
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.jackpots !== a.jackpots) return b.jackpots - a.jackpots;
    return b.bestMultiplier - a.bestMultiplier;
  });
  return sorted[0] ?? null;
}

export function createInitialPlinkoState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<PlinkoSettings>,
  rng: RngProvider = defaultRng,
): PlinkoState {
  const marblesPerPlayer = Math.max(
    4,
    Math.min(16, Math.floor(settingsInput?.marblesPerPlayer ?? DEFAULT_PLINKO_SETTINGS.marblesPerPlayer)),
  );
  const settings: PlinkoSettings = { marblesPerPlayer };

  const players: PlinkoPlayer[] = playersInput.slice(0, 2).map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    score: 0,
    droppedCount: 0,
    landedCount: 0,
    jackpots: 0,
    bestMultiplier: 0,
    finished: false,
    wins: 0,
  }));

  return {
    phase: 'playing',
    settings,
    players,
    scores: makeScoresRecord(players),
    lastBanner: null,
    winnerId: null,
    statusText: `Thả đủ ${marblesPerPlayer} viên bi săn Jackpot 10× (+1000đ)!`,
    logs: appendLog([], '🎰', `Bắt đầu Thả Bi May Mắn Plinko (${marblesPerPlayer} bi/người)!`, rng),
    updatedAt: rng.now(),
  };
}

export function applyPlinkoAction(
  state: PlinkoState,
  action: PlinkoAction,
  rng: RngProvider = defaultRng,
): PlinkoActionResult {
  const actor = getPlinkoPlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'REMATCH') {
    const resetPlayers = state.players.map((p) => ({
      ...p,
      score: 0,
      droppedCount: 0,
      landedCount: 0,
      jackpots: 0,
      bestMultiplier: 0,
      finished: false,
    }));
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        players: resetPlayers,
        scores: makeScoresRecord(resetPlayers),
        lastBanner: '🎰 VÁN PLINKO MỚI!',
        winnerId: null,
        statusText: `Ván mới (${state.settings.marblesPerPlayer} bi)! Chạm thanh trên để thả bi săn 10×!`,
        logs: appendLog(state.logs, '🔥', `${actor.name} mở màn ván Plinko mới!`, rng, actor.id),
        updatedAt: rng.now(),
      },
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván Plinko đã kết thúc.' };
  }

  if (action.type !== 'REPORT_DROP' && action.type !== 'FINISH_MATCH') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const safeScore =
    typeof action.score === 'number' && Number.isFinite(action.score)
      ? Math.max(0, Math.floor(action.score))
      : actor.score;
  const safeLanded =
    typeof action.landedCount === 'number' && Number.isFinite(action.landedCount)
      ? Math.max(0, Math.min(state.settings.marblesPerPlayer, Math.floor(action.landedCount)))
      : actor.landedCount;
  const safeJackpots =
    typeof action.jackpots === 'number' && Number.isFinite(action.jackpots)
      ? Math.max(0, Math.floor(action.jackpots))
      : actor.jackpots;
  const safeBestMult =
    typeof action.bestMultiplier === 'number' && Number.isFinite(action.bestMultiplier)
      ? Math.max(0, action.bestMultiplier)
      : actor.bestMultiplier;

  if (action.type === 'REPORT_DROP') {
    if (actor.finished) {
      return { state, ok: false, error: 'Người chơi đã thả xong lượt.' };
    }
    const rawDropped =
      typeof action.droppedCount === 'number' && Number.isFinite(action.droppedCount)
        ? Math.floor(action.droppedCount)
        : actor.droppedCount;
    const safeDropped = Math.max(safeLanded, Math.min(state.settings.marblesPerPlayer, rawDropped));
    const nextPlayers = state.players.map((p) =>
      p.id === actor.id
        ? {
            ...p,
            score: Math.max(p.score, safeScore),
            droppedCount: Math.max(p.droppedCount, safeDropped),
            landedCount: Math.max(p.landedCount, safeLanded),
            jackpots: Math.max(p.jackpots, safeJackpots),
            bestMultiplier: Math.max(p.bestMultiplier, safeBestMult),
          }
        : p,
    );
    return {
      ok: true,
      state: {
        ...state,
        players: nextPlayers,
        scores: makeScoresRecord(nextPlayers),
        updatedAt: rng.now(),
      },
    };
  }

  // FINISH_MATCH
  if (actor.finished) {
    return { state, ok: false, error: 'Người chơi này đã hoàn thành 8 bi rồi.' };
  }

  const updatedPlayers = state.players.map((p) =>
    p.id === actor.id
      ? {
          ...p,
          score: Math.max(p.score, safeScore),
          droppedCount: state.settings.marblesPerPlayer,
          landedCount: Math.max(safeLanded, state.settings.marblesPerPlayer),
          jackpots: Math.max(p.jackpots, safeJackpots),
          bestMultiplier: Math.max(p.bestMultiplier, safeBestMult),
          finished: true,
        }
      : p,
  );

  const allFinished = updatedPlayers.every((p) => p.finished);
  if (!allFinished) {
    return {
      ok: true,
      state: {
        ...state,
        players: updatedPlayers,
        scores: makeScoresRecord(updatedPlayers),
        statusText: `${actor.name} đạt ${safeScore}đ! Đang chờ đối thủ thả xong...`,
        logs: appendLog(
          state.logs,
          '🎰',
          `${actor.name} hoàn tất ${state.settings.marblesPerPlayer} bi Plinko với ${safeScore}đ!`,
          rng,
          actor.id,
        ),
        updatedAt: rng.now(),
      },
    };
  }

  const winner = determinePlinkoWinner(updatedPlayers);
  const finalPlayers = updatedPlayers.map((p) => ({
    ...p,
    wins: winner && p.id === winner.id ? p.wins + 1 : p.wins,
  }));

  const banner = winner ? `👑 ${winner.name.toUpperCase()} TRÚNG LỚN!` : '🏆 HOÀN TẤT PLINKO!';
  const statusText = winner
    ? `👑 ${winner.name} thắng Plinko với ${winner.score} điểm!`
    : 'Kết thúc trận Plinko!';

  return {
    ok: true,
    state: {
      ...state,
      phase: 'game_over',
      players: finalPlayers,
      scores: makeScoresRecord(finalPlayers),
      lastBanner: banner,
      winnerId: winner?.id ?? null,
      statusText,
      logs: appendLog(
        state.logs,
        '👑',
        winner
          ? `${winner.name} vô địch Thả Bi May Mắn Plinko (${winner.score}đ)!`
          : 'Kết thúc trận Plinko!',
        rng,
        winner?.id,
      ),
      updatedAt: rng.now(),
    },
  };
}
