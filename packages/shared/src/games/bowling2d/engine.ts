import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  BOWLING_BALL_RADIUS,
  BOWLING_FOUL_LINE_Y,
  BOWLING_LANE_CENTER_X,
  BOWLING_LANE_LEFT,
  BOWLING_LANE_RIGHT,
  BOWLING_LAUNCH_SPEED,
  BOWLING_PIN_RADIUS,
  BOWLING_PIT_BACK_Y,
  BOWLING_TOTAL_FRAMES,
  DEFAULT_BOWLING2D_SETTINGS,
  type Bowling2DAction,
  type Bowling2DActionResult,
  type Bowling2DPlayer,
  type Bowling2DSettings,
  type Bowling2DState,
  type BowlingFrameScore,
  type BowlingLaneFrame,
  type BowlingPin,
  type BowlingRollEvent,
  type BowlingScoreboardSummary,
  type BowlingThrowParams,
} from './types.js';

const PLAYER_COLORS = ['#fb7185', '#38bdf8', '#fbbf24', '#a78bfa'];

const PIN_DX = 29;
const PIN_DY = 24;
const HEAD_PIN_Y = 128;

/** Creates the authentic 10-pin triangle rack centered on the maple lane. */
export function createTenPinRack(): BowlingPin[] {
  const layout: Array<[number, number, number]> = [
    // Row 1 (head pin)
    [1, BOWLING_LANE_CENTER_X, HEAD_PIN_Y],
    // Row 2
    [2, BOWLING_LANE_CENTER_X - PIN_DX * 0.5, HEAD_PIN_Y - PIN_DY],
    [3, BOWLING_LANE_CENTER_X + PIN_DX * 0.5, HEAD_PIN_Y - PIN_DY],
    // Row 3
    [4, BOWLING_LANE_CENTER_X - PIN_DX, HEAD_PIN_Y - PIN_DY * 2],
    [5, BOWLING_LANE_CENTER_X, HEAD_PIN_Y - PIN_DY * 2],
    [6, BOWLING_LANE_CENTER_X + PIN_DX, HEAD_PIN_Y - PIN_DY * 2],
    // Row 4 (back row)
    [7, BOWLING_LANE_CENTER_X - PIN_DX * 1.5, HEAD_PIN_Y - PIN_DY * 3],
    [8, BOWLING_LANE_CENTER_X - PIN_DX * 0.5, HEAD_PIN_Y - PIN_DY * 3],
    [9, BOWLING_LANE_CENTER_X + PIN_DX * 0.5, HEAD_PIN_Y - PIN_DY * 3],
    [10, BOWLING_LANE_CENTER_X + PIN_DX * 1.5, HEAD_PIN_Y - PIN_DY * 3],
  ];

  return layout.map(([id, x, y]) => ({
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    standing: true,
    knockedThisRoll: false,
  }));
}

/**
 * Authentic N-frame Ten-Pin Bowling scoring engine (default 5 frames):
 * - Frames 1..N-1: Strike (`X`) = 10 + next 2 rolls; Spare (`/`) = 10 + next 1 roll; Open = sum of 2 rolls.
 * - Final Frame N: 2 rolls normally, or 3 rolls if Strike on roll 1 or Spare on rolls 1+2!
 */
export function computeBowlingScoreboard(
  rolls: readonly number[],
  totalFrames: number = BOWLING_TOTAL_FRAMES,
): BowlingScoreboardSummary {
  const frames: BowlingFrameScore[] = [];
  let cursor = 0;
  let runningTotal = 0;
  let strikes = 0;
  let spares = 0;
  let currentFrameIndex = totalFrames;
  let rollInFrame = 0;
  let needsFreshRack = true;
  let isFinished = true;

  for (let f = 0; f < totalFrames; f += 1) {
    const isLast = f === totalFrames - 1;

    if (!isLast) {
      if (cursor >= rolls.length) {
        if (isFinished) {
          currentFrameIndex = f;
          rollInFrame = 0;
          needsFreshRack = true;
          isFinished = false;
        }
        frames.push({
          frameIndex: f,
          rolls: [],
          symbols: [],
          framePoints: null,
          cumulative: null,
          isComplete: false,
        });
        continue;
      }

      const r0 = rolls[cursor];
      if (r0 === 10) {
        strikes += 1;
        const b1 = rolls[cursor + 1];
        const b2 = rolls[cursor + 2];
        const hasBonuses = b1 !== undefined && b2 !== undefined;
        const pts = hasBonuses ? 10 + b1 + b2 : null;
        if (pts !== null) runningTotal += pts;
        frames.push({
          frameIndex: f,
          rolls: [10],
          symbols: ['X'],
          framePoints: pts,
          cumulative: pts !== null ? runningTotal : null,
          isComplete: true,
        });
        cursor += 1;
      } else {
        const r1 = rolls[cursor + 1];
        if (r1 === undefined) {
          if (isFinished) {
            currentFrameIndex = f;
            rollInFrame = 1;
            needsFreshRack = false;
            isFinished = false;
          }
          frames.push({
            frameIndex: f,
            rolls: [r0],
            symbols: [r0 === 0 ? '-' : String(r0)],
            framePoints: null,
            cumulative: null,
            isComplete: false,
          });
          cursor += 1;
        } else {
          const sum = r0 + r1;
          const isSpare = sum === 10;
          if (isSpare) spares += 1;
          const b1 = rolls[cursor + 2];
          const pts = isSpare ? (b1 !== undefined ? 10 + b1 : null) : sum;
          if (pts !== null) runningTotal += pts;
          frames.push({
            frameIndex: f,
            rolls: [r0, r1],
            symbols: [r0 === 0 ? '-' : String(r0), isSpare ? '/' : r1 === 0 ? '-' : String(r1)],
            framePoints: pts,
            cumulative: pts !== null ? runningTotal : null,
            isComplete: true,
          });
          cursor += 2;
        }
      }
    } else {
      // Final Frame (allows 3rd bonus ball on Strike or Spare!)
      const rem = rolls.slice(cursor, cursor + 3);
      if (rem.length === 0) {
        if (isFinished) {
          currentFrameIndex = f;
          rollInFrame = 0;
          needsFreshRack = true;
          isFinished = false;
        }
        frames.push({
          frameIndex: f,
          rolls: [],
          symbols: [],
          framePoints: null,
          cumulative: null,
          isComplete: false,
        });
        continue;
      }

      const [r0, r1, r2] = rem;
      const syms: string[] = [];
      if (r0 === 10) {
        strikes += 1;
        syms.push('X');
      } else {
        syms.push(r0 === 0 ? '-' : String(r0));
      }

      if (r1 !== undefined) {
        if (r0 === 10) {
          if (r1 === 10) {
            strikes += 1;
            syms.push('X');
          } else {
            syms.push(r1 === 0 ? '-' : String(r1));
          }
        } else if (r0 + r1 === 10) {
          spares += 1;
          syms.push('/');
        } else {
          syms.push(r1 === 0 ? '-' : String(r1));
        }
      }

      if (r2 !== undefined) {
        if (r2 === 10 && (r1 === 10 || (r0 !== 10 && r0 + (r1 ?? 0) === 10))) {
          strikes += 1;
          syms.push('X');
        } else if (r0 === 10 && r1 !== undefined && r1 < 10 && r1 + r2 === 10) {
          spares += 1;
          syms.push('/');
        } else {
          syms.push(r2 === 0 ? '-' : String(r2));
        }
      }

      const earnedBonusBall = r0 === 10 || (r1 !== undefined && r0 + r1 === 10);
      const neededRolls = earnedBonusBall ? 3 : 2;
      const frameComplete = rem.length >= neededRolls;

      if (!frameComplete && isFinished) {
        currentFrameIndex = f;
        rollInFrame = rem.length;
        isFinished = false;
        // Fresh rack if roll 1 was Strike, OR roll 2 was Strike/Spare
        if (rem.length === 1) {
          needsFreshRack = r0 === 10;
        } else {
          needsFreshRack = r1 === 10 || r0 + (r1 ?? 0) === 10;
        }
      }

      const pts = frameComplete ? rem.reduce((acc, v) => acc + v, 0) : null;
      if (pts !== null) runningTotal += pts;

      frames.push({
        frameIndex: f,
        rolls: rem,
        symbols: syms,
        framePoints: pts,
        cumulative: pts !== null ? runningTotal : null,
        isComplete: frameComplete,
      });
    }
  }

  // Compute live display total including pending strikes/spares so player always sees live points
  let liveTotal = runningTotal;
  if (!isFinished) {
    // Add partial open pins already knocked in uncompleted frames
    let provisional = 0;
    for (const fr of frames) {
      if (fr.framePoints !== null) {
        provisional += fr.framePoints;
      } else if (fr.rolls.length > 0) {
        provisional += fr.rolls.reduce((a, b) => a + b, 0);
      }
    }
    liveTotal = Math.max(runningTotal, provisional);
  }

  return {
    frames,
    totalScore: isFinished ? runningTotal : liveTotal,
    strikes,
    spares,
    currentFrameIndex: isFinished ? totalFrames - 1 : currentFrameIndex,
    rollInFrame: isFinished ? 0 : rollInFrame,
    isFinished,
    needsFreshRack,
  };
}

export function createBowlingLaneFrame(
  totalFrames: number = BOWLING_TOTAL_FRAMES,
): BowlingLaneFrame {
  return {
    pins: createTenPinRack(),
    ball: {
      x: BOWLING_LANE_CENTER_X,
      y: BOWLING_FOUL_LINE_Y,
      vx: 0,
      vy: 0,
      spin: 0,
      rollAngle: 0,
      rolling: false,
      inGutter: false,
    },
    sparks: [],
    rolls: [],
    totalFrames,
    rollElapsedSec: 0,
    settledHoldSec: 0,
    lastEvent: null,
    scoreboard: computeBowlingScoreboard([], totalFrames),
  };
}

export function cloneBowlingLaneFrame(lane: BowlingLaneFrame): BowlingLaneFrame {
  return {
    ...lane,
    pins: lane.pins.map((p) => ({ ...p })),
    ball: { ...lane.ball },
    sparks: lane.sparks.map((s) => ({ ...s })),
    rolls: [...lane.rolls],
    lastEvent: lane.lastEvent ? { ...lane.lastEvent } : null,
    scoreboard: {
      ...lane.scoreboard,
      frames: lane.scoreboard.frames.map((f) => ({
        ...f,
        rolls: [...f.rolls],
        symbols: [...f.symbols],
      })),
    },
  };
}

export function clampBowlingStartX(x: number): number {
  const minX = BOWLING_LANE_LEFT + BOWLING_BALL_RADIUS + 4;
  const maxX = BOWLING_LANE_RIGHT - BOWLING_BALL_RADIUS - 4;
  if (!Number.isFinite(x)) return (minX + maxX) / 2;
  return Math.max(minX, Math.min(maxX, x));
}

/**
 * Launches the bowling ball down the polished maple lane with position, aim angle, and hook spin.
 */
export function launchBowlingBall(
  lane: BowlingLaneFrame,
  params: BowlingThrowParams,
): BowlingLaneFrame {
  const next = cloneBowlingLaneFrame(lane);
  if (next.ball.rolling || next.scoreboard.isFinished) {
    return next;
  }

  // Clear previously knocked pins before 2nd roll, or rack fresh 10 pins if starting a fresh rack
  if (next.scoreboard.needsFreshRack) {
    next.pins = createTenPinRack();
  } else {
    next.pins = next.pins.filter((p) => p.standing);
    for (const p of next.pins) {
      p.vx = 0;
      p.vy = 0;
      p.knockedThisRoll = false;
    }
  }

  const startX = clampBowlingStartX(params.startX);
  const rawAngle = Number.isFinite(params.angleDeg) ? params.angleDeg : 0;
  const rawSpin = Number.isFinite(params.spin) ? params.spin : 0;
  const rawPower = typeof params.power === 'number' && Number.isFinite(params.power) ? params.power : 1;
  const clampedAngle = Math.max(-18, Math.min(18, rawAngle));
  const clampedSpin = Math.max(-1, Math.min(1, rawSpin));
  const power = Math.max(0.7, Math.min(1.15, rawPower));
  const speed = BOWLING_LAUNCH_SPEED * power;
  const rad = (clampedAngle * Math.PI) / 180;

  next.ball = {
    x: startX,
    y: BOWLING_FOUL_LINE_Y,
    vx: Math.sin(rad) * speed,
    vy: -Math.cos(rad) * speed,
    spin: clampedSpin,
    rollAngle: 0,
    rolling: true,
    inGutter: false,
  };
  next.rollElapsedSec = 0;
  next.settledHoldSec = 0;
  next.lastEvent = null;
  return next;
}

/**
 * Sub-stepped 60fps 2D Ten-Pin Bowling physics:
 * - Spin hook across polished maple planks
 * - Left/right gutters
 * - Elastic ball-vs-pin & pin-vs-pin chain-reaction collisions + kickback walls
 * - Automatic roll completion, rack refresh, and authentic 5-frame scoring update!
 */
export function stepBowlingLaneFrame(lane: BowlingLaneFrame, dtSec: number): BowlingLaneFrame {
  const dt = Number.isFinite(dtSec) ? Math.min(0.05, Math.max(0, dtSec)) : 0;
  const next = cloneBowlingLaneFrame(lane);

  // Step spark particles regardless of roll state
  const liveSparks = [];
  for (const s of next.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt * 2.4;
    if (s.life > 0) liveSparks.push(s);
  }
  next.sparks = liveSparks;

  if (!next.ball.rolling) {
    return next;
  }

  const SUBSTEPS = 4;
  const subDt = dt / SUBSTEPS;
  const BALL_MASS = 6.5;
  const PIN_MASS = 1.0;

  next.rollElapsedSec += dt;

  for (let step = 0; step < SUBSTEPS; step += 1) {
    const ball = next.ball;

    // 1. Ball motion & spin hook curve
    if (!ball.inGutter && ball.y > BOWLING_PIT_BACK_Y) {
      // Stronger hook in backend dry zone (y < 270)
      const hookScale = ball.y < 270 ? 205 : 115;
      ball.vx += ball.spin * hookScale * subDt;
      ball.vx *= Math.pow(0.96, subDt);
      ball.vy *= Math.pow(0.95, subDt);
    }

    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;
    ball.rollAngle += (Math.hypot(ball.vx, ball.vy) * subDt) / BOWLING_BALL_RADIUS;

    // 2. Left/right gutter drop (before pin deck)
    if (!ball.inGutter && ball.y > 142) {
      if (ball.x - BOWLING_BALL_RADIUS * 0.72 < BOWLING_LANE_LEFT) {
        ball.inGutter = true;
        ball.x = BOWLING_LANE_LEFT - 11;
        ball.vx = 0;
        ball.spin = 0;
      } else if (ball.x + BOWLING_BALL_RADIUS * 0.72 > BOWLING_LANE_RIGHT) {
        ball.inGutter = true;
        ball.x = BOWLING_LANE_RIGHT + 11;
        ball.vx = 0;
        ball.spin = 0;
      }
    }

    // Clamp ball inside pin pit back
    if (ball.y < BOWLING_PIT_BACK_Y) {
      ball.y = BOWLING_PIT_BACK_Y;
      ball.vx = 0;
      ball.vy = 0;
    }

    // 3. Ball-vs-Pin elastic collisions (only when ball is on lane, not in gutter!)
    if (!ball.inGutter && ball.y > BOWLING_PIT_BACK_Y) {
      const minDist = BOWLING_BALL_RADIUS + BOWLING_PIN_RADIUS;
      for (const pin of next.pins) {
        const dx = pin.x - ball.x;
        const dy = pin.y - ball.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0.0001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;

          // Separate overlap
          const overlap = minDist - dist;
          pin.x += nx * overlap * 0.85;
          pin.y += ny * overlap * 0.85;
          ball.x -= nx * overlap * 0.15;
          ball.y -= ny * overlap * 0.15;

          const rvx = pin.vx - ball.vx;
          const rvy = pin.vy - ball.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const restitution = 0.86;
            const impulse =
              (-(1 + restitution) * velAlongNormal) / (1 / PIN_MASS + 1 / BALL_MASS);
            pin.vx += (impulse / PIN_MASS) * nx;
            pin.vy += (impulse / PIN_MASS) * ny;
            ball.vx -= (impulse / BALL_MASS) * nx;
            ball.vy -= (impulse / BALL_MASS) * ny;
          }

          // Give knocked pin realistic crisp scatter & spin
          if (pin.standing) {
            pin.standing = false;
            pin.knockedThisRoll = true;
            pin.vrot = (nx >= 0 ? 1 : -1) * (8 + Math.abs(ball.vy) * 0.015);
            // Boost lateral spray slightly for realistic pocket chain-reaction Strikes!
            pin.vx += nx * 72;
            pin.vy += ny * 48;

            if (next.sparks.length < 32) {
              for (let k = 0; k < 4; k += 1) {
                const ang = (Math.PI * 2 * k) / 4 + pin.id * 0.4;
                next.sparks.push({
                  x: pin.x,
                  y: pin.y,
                  vx: Math.cos(ang) * (70 + k * 25),
                  vy: Math.sin(ang) * (70 + k * 25),
                  life: 0.75,
                  color: k % 2 === 0 ? '#fde047' : '#fb7185',
                });
              }
            }
          }
        }
      }
    }

    // 4. Pin motion + Pin-vs-Pin chain reactions + kickback side walls
    const pinMinDist = BOWLING_PIN_RADIUS * 2.08;
    for (let i = 0; i < next.pins.length; i += 1) {
      const p = next.pins[i];
      if (!p.standing || Math.abs(p.vx) > 1 || Math.abs(p.vy) > 1) {
        p.x += p.vx * subDt;
        p.y += p.vy * subDt;
        p.rot += p.vrot * subDt;
        p.vx *= Math.pow(0.18, subDt);
        p.vy *= Math.pow(0.18, subDt);
        p.vrot *= Math.pow(0.25, subDt);

        // Kickback wall bounce inside pin deck (enables classic messenger pins!)
        if (p.x - BOWLING_PIN_RADIUS < BOWLING_LANE_LEFT) {
          p.x = BOWLING_LANE_LEFT + BOWLING_PIN_RADIUS;
          p.vx = Math.abs(p.vx) * 0.72;
        } else if (p.x + BOWLING_PIN_RADIUS > BOWLING_LANE_RIGHT) {
          p.x = BOWLING_LANE_RIGHT - BOWLING_PIN_RADIUS;
          p.vx = -Math.abs(p.vx) * 0.72;
        }
        if (p.y < BOWLING_PIT_BACK_Y) {
          p.y = BOWLING_PIT_BACK_Y;
          p.vy = Math.abs(p.vy) * 0.45;
        }
      }
    }

    for (let i = 0; i < next.pins.length; i += 1) {
      for (let j = i + 1; j < next.pins.length; j += 1) {
        const a = next.pins[i];
        const b = next.pins[j];
        if (a.standing && b.standing) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0.0001 && distSq < pinMinDist * pinMinDist) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (pinMinDist - dist) * 0.52;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velN = rvx * nx + rvy * ny;
          if (velN < 0) {
            const imp = -0.92 * velN;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;
          }

          // Domino knockdown when hit fast enough!
          const relSpeed = Math.hypot(a.vx - b.vx, a.vy - b.vy);
          if (relSpeed > 32) {
            if (a.standing) {
              a.standing = false;
              a.knockedThisRoll = true;
              a.vx -= nx * 58;
              a.vy -= ny * 46;
              a.vrot = (nx >= 0 ? -9 : 9);
            }
            if (b.standing) {
              b.standing = false;
              b.knockedThisRoll = true;
              b.vx += nx * 58;
              b.vy += ny * 46;
              b.vrot = (nx >= 0 ? 9 : -9);
            }
          }
        }
      }
    }
  }

  // 5. Check if roll has settled!
  const ballDone =
    next.ball.y <= BOWLING_PIT_BACK_Y + 2 ||
    Math.hypot(next.ball.vx, next.ball.vy) < 18;
  const pinsSettled = next.pins.every(
    (p) => p.standing || Math.hypot(p.vx, p.vy) < 22,
  );

  if ((ballDone && pinsSettled) || next.rollElapsedSec >= 2.5) {
    if (next.settledHoldSec < 0.28 && next.rollElapsedSec < 2.5) {
      next.settledHoldSec += dt;
      return next;
    }

    const pinsHit = next.pins.filter((p) => p.knockedThisRoll).length;
    const prevSummary = next.scoreboard;
    const nextRolls = [...next.rolls, pinsHit];
    const nextSummary = computeBowlingScoreboard(nextRolls, next.totalFrames);

    let kind: BowlingRollEvent['kind'] = 'open';
    if (pinsHit === 0) {
      kind = 'gutter';
    } else if (pinsHit === 10 && prevSummary.needsFreshRack) {
      kind = 'strike';
    } else if (next.pins.every((p) => !p.standing)) {
      kind = 'spare';
    }

    next.rolls = nextRolls;
    next.scoreboard = nextSummary;
    next.lastEvent = {
      kind,
      pinsHit,
      frameIndex: prevSummary.currentFrameIndex,
      rollInFrame: prevSummary.rollInFrame,
    };

    // Reset ball to foul line for next throw & prep pins if fresh rack needed
    next.ball = {
      x: BOWLING_LANE_CENTER_X,
      y: BOWLING_FOUL_LINE_Y,
      vx: 0,
      vy: 0,
      spin: 0,
      rollAngle: 0,
      rolling: false,
      inGutter: false,
    };
    if (!nextSummary.isFinished && nextSummary.needsFreshRack) {
      next.pins = createTenPinRack();
    } else if (!nextSummary.isFinished) {
      next.pins = next.pins.filter((p) => p.standing);
      for (const p of next.pins) {
        p.vx = 0;
        p.vy = 0;
        p.knockedThisRoll = false;
      }
    }
  }

  return next;
}

// ============================================================
// MULTIPLAYER / ROOM STATE ENGINE
// ============================================================

function makeScoresRecord(players: readonly Bowling2DPlayer[]): Record<string, number> {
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
    id: `bowl-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [entry, ...logs].slice(0, 40);
}

export function getBowling2DPlayer(
  state: Bowling2DState,
  playerId: string,
): Bowling2DPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function determineBowlingWinner(players: readonly Bowling2DPlayer[]): Bowling2DPlayer | null {
  if (players.length === 0) return null;
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.strikes !== a.strikes) return b.strikes - a.strikes;
    return b.spares - a.spares;
  });
  return sorted[0] ?? null;
}

export function createInitialBowling2DState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<Bowling2DSettings>,
  rng: RngProvider = defaultRng,
): Bowling2DState {
  const totalFrames = Math.max(
    3,
    Math.min(10, Math.floor(settingsInput?.totalFrames ?? DEFAULT_BOWLING2D_SETTINGS.totalFrames)),
  );
  const settings: Bowling2DSettings = { totalFrames };

  const players: Bowling2DPlayer[] = playersInput.slice(0, 2).map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    rolls: [],
    score: 0,
    strikes: 0,
    spares: 0,
    framesCompleted: 0,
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
    statusText: `Bowling ${totalFrames} khung! Chỉnh vị trí, xoáy bóng rồi nhấn Ném Bóng!`,
    logs: appendLog([], '🎳', `Bắt đầu Bowling Đôi 60fps (${totalFrames} khung)!`, rng),
    updatedAt: rng.now(),
  };
}

export function applyBowling2DAction(
  state: Bowling2DState,
  action: Bowling2DAction,
  rng: RngProvider = defaultRng,
): Bowling2DActionResult {
  const actor = getBowling2DPlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'REMATCH') {
    const resetPlayers = state.players.map((p) => ({
      ...p,
      rolls: [],
      score: 0,
      strikes: 0,
      spares: 0,
      framesCompleted: 0,
      finished: false,
    }));
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        players: resetPlayers,
        scores: makeScoresRecord(resetPlayers),
        lastBanner: '🎳 VÁN BOWLING MỚI!',
        winnerId: null,
        statusText: `Ván mới (${state.settings.totalFrames} khung)! Sẵn sàng tung Strike!`,
        logs: appendLog(state.logs, '🔥', `${actor.name} bắt đầu ván Bowling mới!`, rng, actor.id),
        updatedAt: rng.now(),
      },
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Trận Bowling đã kết thúc.' };
  }

  if (action.type !== 'REPORT_FRAME' && action.type !== 'FINISH_MATCH') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const rawRolls = Array.isArray(action.rolls) ? action.rolls : actor.rolls;
  const sanitizedRolls = rawRolls
    .slice(0, state.settings.totalFrames * 2 + 2)
    .map((v) =>
      typeof v === 'number' && Number.isFinite(v)
        ? Math.max(0, Math.min(10, Math.floor(v)))
        : 0,
    );
  const verified = computeBowlingScoreboard(sanitizedRolls, state.settings.totalFrames);
  const rawScore =
    typeof action.score === 'number' && Number.isFinite(action.score) ? Math.floor(action.score) : 0;
  const rawStrikes =
    typeof action.strikes === 'number' && Number.isFinite(action.strikes) ? Math.floor(action.strikes) : 0;
  const rawSpares =
    typeof action.spares === 'number' && Number.isFinite(action.spares) ? Math.floor(action.spares) : 0;
  const score = Math.max(verified.totalScore, Math.max(0, rawScore));
  const strikes = Math.max(verified.strikes, Math.max(0, rawStrikes));
  const spares = Math.max(verified.spares, Math.max(0, rawSpares));
  const completedCount = verified.frames.filter((f) => f.isComplete).length;

  if (action.type === 'REPORT_FRAME') {
    if (actor.finished) {
      return { state, ok: false, error: 'Người chơi đã hoàn tất trận đấu.' };
    }
    const safeFramesCompleted =
      typeof action.framesCompleted === 'number' && Number.isFinite(action.framesCompleted)
        ? Math.max(completedCount, Math.min(state.settings.totalFrames, Math.floor(action.framesCompleted)))
        : completedCount;
    const nextPlayers = state.players.map((p) =>
      p.id === actor.id
        ? {
            ...p,
            rolls: sanitizedRolls,
            score,
            strikes,
            spares,
            framesCompleted: safeFramesCompleted,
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
    return { state, ok: false, error: 'Người chơi này đã hoàn tất 5 khung rồi.' };
  }

  const updatedPlayers = state.players.map((p) =>
    p.id === actor.id
      ? {
          ...p,
          rolls: sanitizedRolls,
          score,
          strikes,
          spares,
          framesCompleted: state.settings.totalFrames,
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
        statusText: `${actor.name} đạt ${score} điểm! Đang chờ đối thủ hoàn tất...`,
        logs: appendLog(
          state.logs,
          '🎳',
          `${actor.name} hoàn tất ${state.settings.totalFrames} khung với ${score} điểm (${strikes} Strike, ${spares} Spare)!`,
          rng,
          actor.id,
        ),
        updatedAt: rng.now(),
      },
    };
  }

  const winner = determineBowlingWinner(updatedPlayers);
  const finalPlayers = updatedPlayers.map((p) => ({
    ...p,
    wins: winner && p.id === winner.id ? p.wins + 1 : p.wins,
  }));

  const banner = winner ? `👑 ${winner.name.toUpperCase()} VÔ ĐỊCH BOWLING!` : '🏆 KẾT THÚC BOWLING!';
  const statusText = winner
    ? `👑 ${winner.name} thắng chung cuộc với ${winner.score} điểm!`
    : 'Kết thúc trận Bowling!';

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
          ? `${winner.name} vô địch Bowling Đôi 60fps (${winner.score} điểm)!`
          : 'Kết thúc trận Bowling!',
        rng,
        winner?.id,
      ),
      updatedAt: rng.now(),
    },
  };
}
