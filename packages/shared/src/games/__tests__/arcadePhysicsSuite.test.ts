import { describe, expect, it } from 'vitest';
import {
  COUPLE_GAMES,
  applyGameAction,
  createBasketballFrame,
  createBowlingLaneFrame,
  createBrickArenaFrame,
  createCatcherArenaFrame,
  createCrossyFrame,
  createDoodleJumpFrame,
  createFlappyArenaFrame,
  createFruitArenaFrame,
  createGameState,
  createGolfHoleFrame,
  createInitialBilliardsRack,
  createInitialMiniSoccerFrame,
  createInitialPongFrame,
  createInitialRinkState,
  createInitialSnakeArenaFrame,
  createMiniRacerFrame,
  createPinballFrame,
  createPlinkoBoardFrame,
  createSpaceArenaFrame,
  createStackTowerArena,
  createSuikaBoxFrame,
  createWhackArenaFrame,
  dropFruitInBox,
  dropPlinkoMarble,
  flapFlappyBird,
  getGameBotAction,
  isGameOver,
  launchBowlingBall,
  shootBasketball,
  shootGolfBall,
  simulateBilliardsShot,
  stepAirHockeyPhysics,
  stepBasketballFrame,
  stepBowlingLaneFrame,
  stepBrickArenaFrame,
  stepCatcherArenaFrame,
  stepCrossyFrame,
  stepDoodleJumpFrame,
  stepFlappyArenaFrame,
  stepFruitArenaFrame,
  stepGolfHoleFrame,
  stepMiniRacerFrame,
  stepMiniSoccerPhysics,
  stepPinballFrame,
  stepPlinkoBoardFrame,
  stepPongFrame,
  stepSnakeArenaFrame,
  stepSpaceArenaFrame,
  stepStackTowerArena,
  stepSuikaBoxPhysics,
  stepWhackArenaFrame,
  type CreatePlayerInput,
  type GameId,
  type RngProvider,
} from '../../index.js';

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  let tick = 1_710_000_000_000 + seed * 1000;
  const nextFloat = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    nextFloat,
    rollDie(): number {
      return 1 + Math.floor(nextFloat() * 6);
    },
    now(): number {
      tick += 1000;
      return tick;
    },
  };
}

const HUMAN_VS_BOT: CreatePlayerInput[] = [
  { id: 'p_human', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p_bot', name: 'Bé Mèo', avatarId: 'cat', color: '#0EA5E9', isBot: true },
];

const BOT_VS_BOT: CreatePlayerInput[] = [
  { id: 'bot_1', name: 'Bot Gấu', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot_2', name: 'Bot Mèo', avatarId: 'cat', color: '#8B5CF6', isBot: true },
];

const ARCADE_GAMES = COUPLE_GAMES.filter((g) => g.category === 'arcade');

/**
 * Recursively scans any state/frame tree for non-finite numbers (NaN, Infinity, -Infinity),
 * circular references, or non-JSON-wire-safe built-ins.
 */
function findFiniteAndWireViolations(
  value: unknown,
  path: string,
  ancestors = new Set<object>(),
  out: string[] = [],
): string[] {
  if (value === null || value === undefined) return out;

  const t = typeof value;
  if (t === 'number') {
    if (!Number.isFinite(value)) {
      out.push(`${path}: non-finite number (${String(value)})`);
    }
    return out;
  }
  if (t === 'function' || t === 'symbol' || t === 'bigint') {
    out.push(`${path}: invalid runtime type (${t})`);
    return out;
  }
  if (t !== 'object') return out;

  const obj = value as object;
  if (obj instanceof Set || obj instanceof Map || obj instanceof Date || obj instanceof RegExp) {
    out.push(`${path}: non-JSON object (${obj.constructor.name})`);
    return out;
  }
  if (ancestors.has(obj)) {
    out.push(`${path}: circular object reference`);
    return out;
  }

  ancestors.add(obj);
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      findFiniteAndWireViolations(obj[i], `${path}[${i}]`, ancestors, out);
      if (out.length >= 20) break;
    }
  } else {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      findFiniteAndWireViolations(v, `${path}.${k}`, ancestors, out);
      if (out.length >= 20) break;
    }
  }
  ancestors.delete(obj);
  return out;
}

/**
 * Deeply clones a plain object/array and replaces every numeric leaf with `replacement`.
 */
function fuzzNumericLeaves(value: unknown, replacement: number): unknown {
  if (typeof value === 'number') return replacement;
  if (Array.isArray(value)) return value.map((item) => fuzzNumericLeaves(item, replacement));
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = fuzzNumericLeaves(v, replacement);
    }
    return out;
  }
  return value;
}

/**
 * Collects every nested object/array reference in a state tree to prove zero shared mutable refs.
 */
function collectObjectRefs(value: unknown, refs = new Set<object>()): Set<object> {
  if (value === null || value === undefined || typeof value !== 'object') return refs;
  const obj = value as object;
  if (refs.has(obj)) return refs;
  refs.add(obj);
  if (Array.isArray(obj)) {
    for (const item of obj) collectObjectRefs(item, refs);
  } else {
    for (const v of Object.values(obj as Record<string, unknown>)) {
      collectObjectRefs(v, refs);
    }
  }
  return refs;
}

/**
 * Safely mutates shallow/nested fields of a played state to verify a sibling instance is never aliased.
 */
function mutateStateInPlace(state: unknown): void {
  if (!state || typeof state !== 'object') return;
  const rec = state as Record<string, unknown>;
  if (Array.isArray(rec.players) && rec.players.length > 0 && rec.players[0] && typeof rec.players[0] === 'object') {
    (rec.players[0] as Record<string, unknown>).name = '__MUTATED_INSTANCE_A__';
    (rec.players[0] as Record<string, unknown>).score = 777777;
  }
  if (rec.scores && typeof rec.scores === 'object' && !Array.isArray(rec.scores)) {
    (rec.scores as Record<string, unknown>).__poisoned__ = 999999;
  }
  if (Array.isArray(rec.log)) {
    rec.log.push('__MUTATED_LOG__');
  }
  if (Array.isArray(rec.logs)) {
    rec.logs.push('__MUTATED_LOGS__');
  }
  if (Array.isArray(rec.cells) && rec.cells.length > 0 && typeof rec.cells[0] === 'object' && rec.cells[0] !== null) {
    (rec.cells[0] as Record<string, unknown>).__poisoned__ = true;
  }
}

const GENERIC_ADVERSARIAL_ACTIONS: Array<Record<string, unknown>> = [
  {},
  { type: '' },
  { type: '__UNKNOWN_BOGUS_ACTION__', playerId: 'p_human' },
  { type: 'REPORT_SCORE', playerId: '__ghost_player__', score: NaN },
  {
    type: 'REPORT_SCORE',
    playerId: 'p_human',
    score: NaN,
    bestCombo: Infinity,
    maxRow: -Infinity,
    maxAltitudeMeters: -9999,
    starsCollected: 99999,
    lives: NaN,
    hp: -9999,
  },
  { type: 'FINISH_ROUND', playerId: 'p_human', score: NaN, finalScore: Infinity },
  { type: 'FINISH_RUN', playerId: 'p_human', score: -9999, height: NaN, perfectCount: 99999 },
  { type: 'FINISH_GAME', playerId: 'p_human', score: Infinity, ballsUsed: NaN },
  { type: 'FINISH_SHOOTOUT', playerId: 'p_human', score: NaN, made: 99999, attempts: -9999 },
  { type: 'FINISH_CLIMB', playerId: 'p_human', score: Infinity, maxAltitudeMeters: NaN },
  { type: 'FINISH_CROSSING', playerId: 'p_human', score: NaN, maxRow: 99999, coins: -9999 },
  { type: 'FINISH_MISSION', playerId: 'p_human', score: NaN, wave: 99999, accuracy: Infinity },
  { type: 'FINISH_COURSE', playerId: 'p_human', totalStrokes: NaN, score: -9999 },
  { type: 'FINISH_MATCH', playerId: 'p_human', score: Infinity, totalPins: NaN },
  { type: 'FINISH_RACE', playerId: 'p_human', totalTimeMs: NaN, lapsCompleted: 99999 },
  { type: 'SCORE_GOAL', playerId: 'p_human', scorerId: '__ghost__', side: 'bogus' },
  { type: 'score_goal', playerId: 'p_human', scorerSide: 'bogus' },
  { type: 'sync_paddle', playerId: 'p_human', y: NaN, targetY: -9999 },
  { type: 'shoot', playerId: 'p_human', angleRad: NaN, power: 99999 },
  { type: 'place_cue', playerId: 'p_human', x: NaN, y: -9999 },
  { type: 'reveal_cell', playerId: 'p_human', row: NaN, col: 99999, index: -9999 },
  { type: 'toggle_flag', playerId: 'p_human', row: -9999, col: NaN, index: 99999 },
  { type: 'draw_edge', playerId: 'p_human', orientation: 'h', row: -9999, col: 99999 },
  { type: 'THROW_DART', playerId: 'p_human', x: NaN, y: -9999, aimX: Infinity, aimY: 99999, sector: 99999, ring: 'bogus' },
  { type: 'FIRE_ARROW', playerId: 'p_human', aimX: NaN, aimY: -9999, power: Infinity, windOffset: NaN },
  { type: 'FIRE_SHOT', playerId: 'p_human', angleDeg: NaN, power: 99999 },
  { type: 'SELECT_WEAPON', playerId: 'p_human', weapon: '__bogus__' },
  { type: 'SUBMIT_ROUND_RESULT', playerId: 'p_human', reactionMs: NaN, falseStart: false },
  { type: 'SUBMIT_SEQUENCE_STEP', playerId: 'p_human', padIndex: 99999, colorIndex: -9999 },
  { type: 'REPORT_LINES', playerId: 'p_human', linesCleared: NaN, score: Infinity, level: -9999, combo: 99999 },
  { type: 'REPORT_POP', playerId: 'p_human', popped: NaN, score: Infinity, combo: -9999, sendGarbage: 99999 },
  { type: 'REPORT_MERGE', playerId: 'p_human', score: NaN, highestTier: 99999, mergesCount: -9999 },
  { type: 'REPORT_FLIGHT', playerId: 'p_human', score: NaN, pipesPassed: 99999, coins: -9999, distance: Infinity },
  { type: 'REPORT_PROGRESS', playerId: 'p_human', score: NaN, bricksDestroyed: -9999, wave: 99999, lives: NaN },
  { type: 'REPORT_HOLE', playerId: 'p_human', holeIndex: -9999, strokes: NaN, par: 99999 },
  { type: 'REPORT_FRAME', playerId: 'p_human', frameIndex: 99999, pinsDown: NaN, score: -9999, roll1: NaN, roll2: Infinity },
  { type: 'REPORT_DROP', playerId: 'p_human', score: NaN, multiplier: Infinity, slotIndex: -9999 },
  { type: 'REPORT_LAP', playerId: 'p_human', lap: NaN, lapTimeMs: -9999, totalTimeMs: Infinity },
];

describe('30-Arcade Physics & Edge-Case CI Suite', () => {
  it('dynamically discovers all 30 category === "arcade" games from COUPLE_GAMES', () => {
    expect(ARCADE_GAMES).toHaveLength(30);
    const uniqueIds = new Set(ARCADE_GAMES.map((g) => g.id));
    expect(uniqueIds.size).toBe(30);
  });

  it('rejects or sanitizes adversarial & malformed inputs without throwing or injecting NaN/Infinity across all 30 arcade games', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < ARCADE_GAMES.length; idx += 1) {
      const gameId: GameId = ARCADE_GAMES[idx].id;
      const rng = createSeededRng(4100 + idx * 31);
      const baseState = createGameState(gameId, HUMAN_VS_BOT, undefined, rng);
      const botBaseState = createGameState(gameId, BOT_VS_BOT, undefined, createSeededRng(4200 + idx * 31));

      // Build game-specific adversarial clones from a real bot action shape when available
      const gameSpecificFuzz: Array<{ label: string; targetState: unknown; payload: unknown }> = [];
      const realBotAction = getGameBotAction(gameId, botBaseState);
      if (realBotAction && typeof realBotAction === 'object') {
        const rec = realBotAction as Record<string, unknown>;
        gameSpecificFuzz.push({
          label: `realAction(${String(rec.type)})+unknownPlayer`,
          targetState: botBaseState,
          payload: { ...rec, playerId: '__unknown_ghost__' },
        });
        for (const badNum of [NaN, -9999, 99999, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
          gameSpecificFuzz.push({
            label: `realAction(${String(rec.type)})+nums=${String(badNum)}`,
            targetState: botBaseState,
            payload: fuzzNumericLeaves(rec, badNum),
          });
        }
      }

      for (let i = 0; i < GENERIC_ADVERSARIAL_ACTIONS.length; i += 1) {
        const payload = GENERIC_ADVERSARIAL_ACTIONS[i];
        try {
          const res = applyGameAction(gameId, baseState, payload, rng);
          const issues = findFiniteAndWireViolations(
            res.state,
            `${gameId}[generic#${i}:${String(payload.type ?? 'empty')}]`,
          );
          if (issues.length > 0) {
            failures.push(...issues);
            break;
          }
        } catch (err) {
          failures.push(
            `${gameId}[generic#${i}:${String(payload.type ?? 'empty')}]: threw ${err instanceof Error ? err.message : String(err)}`,
          );
          break;
        }
      }

      for (const item of gameSpecificFuzz) {
        try {
          const res = applyGameAction(gameId, item.targetState as typeof botBaseState, item.payload, rng);
          const issues = findFiniteAndWireViolations(res.state, `${gameId}[${item.label}]`);
          if (issues.length > 0) {
            failures.push(...issues);
            break;
          }
        } catch (err) {
          failures.push(
            `${gameId}[${item.label}]: threw ${err instanceof Error ? err.message : String(err)}`,
          );
          break;
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it('executes at least 25 bot gameplay steps with finite numbers and valid JSON snapshots across all 30 arcade games', () => {
    const MIN_STEPS = 25;
    const failures: string[] = [];

    for (let idx = 0; idx < ARCADE_GAMES.length; idx += 1) {
      const gameId: GameId = ARCADE_GAMES[idx].id;
      const rng = createSeededRng(7000 + idx * 47);
      let state = createGameState(gameId, BOT_VS_BOT, undefined, rng);
      let executedSteps = 0;
      let resets = 0;

      for (let iter = 0; iter < 60 && executedSteps < MIN_STEPS; iter += 1) {
        if (isGameOver(gameId, state)) {
          // Prefer in-engine rematch if available, otherwise start fresh round
          const rematchCandidate =
            applyGameAction(gameId, state, { type: 'REMATCH', playerId: 'bot_1' }, rng);
          if (rematchCandidate.ok && !isGameOver(gameId, rematchCandidate.state)) {
            state = rematchCandidate.state;
            resets += 1;
          } else {
            const resetCandidate =
              applyGameAction(gameId, state, { type: 'reset_game', playerId: 'bot_1' }, rng);
            if (resetCandidate.ok && !isGameOver(gameId, resetCandidate.state)) {
              state = resetCandidate.state;
              resets += 1;
            } else {
              state = createGameState(gameId, BOT_VS_BOT, undefined, rng);
              resets += 1;
            }
          }
          continue;
        }

        const action = getGameBotAction(gameId, state);
        if (!action) {
          // Real-time 60fps Air Hockey intentionally returns null during 'playing' so server never interferes with local canvas rink
          if (gameId === 'airhockey') {
            const scorerId = executedSteps % 2 === 0 ? 'bot_1' : 'bot_2';
            const goalRes = applyGameAction(
              gameId,
              state,
              { type: 'SCORE_GOAL', playerId: 'bot_1', scorerId },
              rng,
            );
            if (!goalRes.ok) {
              failures.push(`${gameId}@step${executedSteps}: SCORE_GOAL rejected (${goalRes.error ?? 'unknown'})`);
              break;
            }
            const issues = findFiniteAndWireViolations(goalRes.state, `${gameId}@step${executedSteps}`);
            if (issues.length > 0) {
              failures.push(...issues);
              break;
            }
            state = JSON.parse(JSON.stringify(goalRes.state)) as typeof state;
            executedSteps += 1;
            continue;
          }
          // If a game pauses briefly between rounds, try NEXT_ROUND / next_round
          const nextUpper = applyGameAction(gameId, state, { type: 'NEXT_ROUND', playerId: 'bot_1' }, rng);
          if (nextUpper.ok) {
            state = nextUpper.state;
            executedSteps += 1;
            continue;
          }
          const nextLower = applyGameAction(gameId, state, { type: 'next_round', playerId: 'bot_1' }, rng);
          if (nextLower.ok) {
            state = nextLower.state;
            executedSteps += 1;
            continue;
          }
          failures.push(`${gameId}@step${executedSteps} (resets=${resets}): getGameBotAction returned null while not game_over`);
          break;
        }

        const res = applyGameAction(gameId, state, action, rng);
        if (!res.ok) {
          failures.push(
            `${gameId}@step${executedSteps}: bot action ${String((action as { type?: unknown }).type)} rejected (${res.error ?? 'unknown'})`,
          );
          break;
        }

        const issues = findFiniteAndWireViolations(res.state, `${gameId}@step${executedSteps}`);
        if (issues.length > 0) {
          failures.push(...issues);
          break;
        }

        let roundTripped: typeof state;
        try {
          const serialized = JSON.stringify(res.state);
          roundTripped = JSON.parse(serialized) as typeof state;
        } catch (err) {
          failures.push(
            `${gameId}@step${executedSteps}: JSON snapshot failed (${err instanceof Error ? err.message : String(err)})`,
          );
          break;
        }

        state = roundTripped;
        executedSteps += 1;
      }

      if (executedSteps < MIN_STEPS && !failures.some((f) => f.startsWith(gameId))) {
        failures.push(`${gameId}: only executed ${executedSteps}/${MIN_STEPS} bot steps`);
      }
    }

    expect(failures).toEqual([]);
  });

  it('guarantees zero shared mutable references across consecutive instances and rematches for all 30 arcade games', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < ARCADE_GAMES.length; idx += 1) {
      const gameId: GameId = ARCADE_GAMES[idx].id;
      const rngA = createSeededRng(9100 + idx * 17);
      const rngB = createSeededRng(9200 + idx * 17);

      let stateA = createGameState(gameId, BOT_VS_BOT, undefined, rngA);
      // Play up to 5 real steps on stateA before creating sibling instance stateB
      for (let s = 0; s < 5; s += 1) {
        if (isGameOver(gameId, stateA)) break;
        const act = getGameBotAction(gameId, stateA);
        if (!act) break;
        const res = applyGameAction(gameId, stateA, act, rngA);
        if (res.ok) stateA = res.state;
      }

      const stateB = createGameState(gameId, BOT_VS_BOT, undefined, rngB);
      const snapshotBBefore = JSON.stringify(stateB);

      // Verify zero shared object/array references between played stateA and fresh stateB
      const refsA = collectObjectRefs(stateA);
      const refsB = collectObjectRefs(stateB);
      let sharedCount = 0;
      for (const ref of refsB) {
        if (refsA.has(ref)) {
          sharedCount += 1;
          break;
        }
      }
      if (sharedCount > 0) {
        failures.push(`${gameId}: stateA and fresh stateB share mutable object/array references`);
        continue;
      }

      // Mutate stateA aggressively and verify stateB is untouched
      mutateStateInPlace(stateA);
      const snapshotBAfter = JSON.stringify(stateB);
      if (snapshotBBefore !== snapshotBAfter) {
        failures.push(`${gameId}: mutating played stateA corrupted sibling stateB`);
        continue;
      }

      // Also verify fresh third instance after mutating stateA has clean finite state and zero shared refs with stateB
      const stateC = createGameState(gameId, BOT_VS_BOT, undefined, createSeededRng(9300 + idx * 17));
      const issuesC = findFiniteAndWireViolations(stateC, `${gameId}[resetC]`);
      if (issuesC.length > 0) {
        failures.push(...issuesC);
        continue;
      }
      const refsC = collectObjectRefs(stateC);
      for (const ref of refsC) {
        if (refsB.has(ref)) {
          failures.push(`${gameId}: stateB and stateC share mutable object/array references`);
          break;
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it('keeps all 20 exported real-time 2D physics steppers finite under normal ticks and extreme adversarial dt/inputs', () => {
    const rng = createSeededRng(2026056);
    const badDts = [0, -1, Number.NaN, 999, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    const failures: string[] = [];

    const checkStepper = (
      name: string,
      makeInitial: () => unknown,
      stepNormal: (frame: unknown) => unknown,
      stepBad: (frame: unknown, badDt: number) => unknown,
    ) => {
      try {
        let frame = makeInitial();
        const initIssues = findFiniteAndWireViolations(frame, `${name}[init]`);
        if (initIssues.length > 0) {
          failures.push(...initIssues);
          return;
        }
        // 25 normal 60fps steps
        for (let i = 0; i < 25; i += 1) {
          frame = stepNormal(frame);
          const stepIssues = findFiniteAndWireViolations(frame, `${name}[step#${i}]`);
          if (stepIssues.length > 0) {
            failures.push(...stepIssues);
            return;
          }
        }
        // Adversarial dt + input fuzz
        for (const badDt of badDts) {
          const out = stepBad(frame, badDt);
          const badIssues = findFiniteAndWireViolations(out, `${name}[badDt=${String(badDt)}]`);
          if (badIssues.length > 0) {
            failures.push(...badIssues);
            return;
          }
        }
      } catch (err) {
        failures.push(`${name}: threw ${err instanceof Error ? err.message : String(err)}`);
      }
    };

    checkStepper(
      'airhockey',
      () => createInitialRinkState('left', 0),
      (f) => stepAirHockeyPhysics(f as ReturnType<typeof createInitialRinkState>, 1 / 60, { x: 180, y: 260 }, { x: 720, y: 260 }).rink,
      (f, dt) => stepAirHockeyPhysics(f as ReturnType<typeof createInitialRinkState>, dt, { x: NaN, y: -9999 }, { x: 99999, y: Infinity }).rink,
    );

    checkStepper(
      'pong',
      () => createInitialPongFrame('right', 0),
      (f) => stepPongFrame(f as ReturnType<typeof createInitialPongFrame>, 1 / 60, 260, 260).frame,
      (f, dt) => stepPongFrame(f as ReturnType<typeof createInitialPongFrame>, dt, NaN, -9999).frame,
    );

    checkStepper(
      'minisoccer',
      () => createInitialMiniSoccerFrame('left', 0),
      (f) => stepMiniSoccerPhysics(f as ReturnType<typeof createInitialMiniSoccerFrame>, 1 / 60, { moveX: 1, moveY: 0, kick: true }, { moveX: -1, moveY: 0, kick: false }).frame,
      (f, dt) => stepMiniSoccerPhysics(f as ReturnType<typeof createInitialMiniSoccerFrame>, dt, { moveX: NaN, moveY: 99999, kick: true }, { moveX: -Infinity, moveY: -9999, kick: true }).frame,
    );

    checkStepper(
      'snakebattle',
      () => createInitialSnakeArenaFrame(undefined, undefined, rng),
      (f) => stepSnakeArenaFrame(f as ReturnType<typeof createInitialSnakeArenaFrame>, {}, 115, rng),
      (f, dt) => stepSnakeArenaFrame(f as ReturnType<typeof createInitialSnakeArenaFrame>, {}, dt, rng),
    );

    checkStepper(
      'suikaduel',
      () => dropFruitInBox(createSuikaBoxFrame(), 1, 160).frame,
      (f) => stepSuikaBoxPhysics(f as ReturnType<typeof createSuikaBoxFrame>, 1 / 60).frame,
      (f, dt) => stepSuikaBoxPhysics(dropFruitInBox(f as ReturnType<typeof createSuikaBoxFrame>, NaN as never, NaN).frame, dt).frame,
    );

    checkStepper(
      'whackamole',
      () => createWhackArenaFrame(),
      (f) => stepWhackArenaFrame(f as ReturnType<typeof createWhackArenaFrame>, 50, rng),
      (f, dt) => stepWhackArenaFrame(f as ReturnType<typeof createWhackArenaFrame>, dt, rng),
    );

    checkStepper(
      'flappyduel',
      () => flapFlappyBird(createFlappyArenaFrame(1337), 0),
      (f) => stepFlappyArenaFrame(f as ReturnType<typeof createFlappyArenaFrame>, 1 / 60).frame,
      (f, dt) => stepFlappyArenaFrame(f as ReturnType<typeof createFlappyArenaFrame>, dt).frame,
    );

    checkStepper(
      'brickbreaker',
      () => createBrickArenaFrame(1),
      (f) => stepBrickArenaFrame(f as ReturnType<typeof createBrickArenaFrame>, { moveDir: 1, launch: true }, 1 / 60, rng),
      (f, dt) => stepBrickArenaFrame(f as ReturnType<typeof createBrickArenaFrame>, { targetPaddleX: NaN, moveDir: 99999 as unknown as -1 | 0 | 1, launch: true }, dt, rng),
    );

    checkStepper(
      'heartcatcher',
      () => createCatcherArenaFrame(),
      (f) => stepCatcherArenaFrame(f as ReturnType<typeof createCatcherArenaFrame>, { moveDir: 1 }, 1 / 60, rng),
      (f, dt) => stepCatcherArenaFrame(f as ReturnType<typeof createCatcherArenaFrame>, { targetBasketX: NaN, moveDir: -9999 as unknown as -1 | 0 | 1 }, dt, rng),
    );

    checkStepper(
      'spaceinvaders',
      () => createSpaceArenaFrame(),
      (f) => stepSpaceArenaFrame(f as ReturnType<typeof createSpaceArenaFrame>, { moveDir: 1, fire: true }, 1 / 60, rng),
      (f, dt) => stepSpaceArenaFrame(f as ReturnType<typeof createSpaceArenaFrame>, { targetShipX: Infinity, moveDir: NaN as unknown as -1 | 0 | 1, fire: true }, dt, rng),
    );

    checkStepper(
      'stacktower',
      () => createStackTowerArena(),
      (f) => stepStackTowerArena(f as ReturnType<typeof createStackTowerArena>, 1 / 60),
      (f, dt) => stepStackTowerArena(f as ReturnType<typeof createStackTowerArena>, dt),
    );

    checkStepper(
      'minigolf',
      () => shootGolfBall(createGolfHoleFrame(0), 260, -140),
      (f) => stepGolfHoleFrame(f as ReturnType<typeof createGolfHoleFrame>, 1 / 60),
      (f, dt) => stepGolfHoleFrame(shootGolfBall(f as ReturnType<typeof createGolfHoleFrame>, NaN, Infinity), dt),
    );

    checkStepper(
      'bowling2d',
      () => launchBowlingBall(createBowlingLaneFrame(), { startX: 180, angleDeg: 0, spin: 0.2, power: 1 }),
      (f) => stepBowlingLaneFrame(f as ReturnType<typeof createBowlingLaneFrame>, 1 / 60),
      (f, dt) => stepBowlingLaneFrame(launchBowlingBall(f as ReturnType<typeof createBowlingLaneFrame>, { startX: NaN, angleDeg: Infinity, spin: NaN, power: -9999 }), dt),
    );

    checkStepper(
      'plinko',
      () => dropPlinkoMarble(createPlinkoBoardFrame(), 220, rng),
      (f) => stepPlinkoBoardFrame(f as ReturnType<typeof createPlinkoBoardFrame>, 1 / 60),
      (f, dt) => stepPlinkoBoardFrame(dropPlinkoMarble(f as ReturnType<typeof createPlinkoBoardFrame>, NaN, rng), dt),
    );

    checkStepper(
      'miniracer',
      () => createMiniRacerFrame(),
      (f) => stepMiniRacerFrame(f as ReturnType<typeof createMiniRacerFrame>, [{ steer: 0.2, nitro: false }, { steer: -0.2, nitro: false }], 1 / 60),
      (f, dt) => stepMiniRacerFrame(f as ReturnType<typeof createMiniRacerFrame>, [{ steer: NaN, nitro: true, speedScale: Infinity }, { steer: Infinity, nitro: false, speedScale: NaN }], dt),
    );

    checkStepper(
      'fruitninja',
      () => createFruitArenaFrame(undefined, undefined, rng),
      (f) => stepFruitArenaFrame(f as ReturnType<typeof createFruitArenaFrame>, 1 / 60, rng),
      (f, dt) => stepFruitArenaFrame(f as ReturnType<typeof createFruitArenaFrame>, dt, rng),
    );

    checkStepper(
      'pinball',
      () => createPinballFrame(),
      (f) => stepPinballFrame(f as ReturnType<typeof createPinballFrame>, { leftFlipper: true, rightFlipper: false, launch: true }, 1 / 60, rng),
      (f, dt) => stepPinballFrame(f as ReturnType<typeof createPinballFrame>, { leftFlipper: true, rightFlipper: true, launch: true }, dt, rng),
    );

    checkStepper(
      'basketball',
      () => shootBasketball(createBasketballFrame(), 340, -560),
      (f) => stepBasketballFrame(f as ReturnType<typeof createBasketballFrame>, 1 / 60),
      (f, dt) => stepBasketballFrame(shootBasketball(f as ReturnType<typeof createBasketballFrame>, NaN, Infinity), dt),
    );

    checkStepper(
      'doodlejump',
      () => createDoodleJumpFrame(),
      (f) => stepDoodleJumpFrame(f as ReturnType<typeof createDoodleJumpFrame>, { steer: 0.6 }, 1 / 60),
      (f, dt) => stepDoodleJumpFrame(f as ReturnType<typeof createDoodleJumpFrame>, { targetX: NaN, steer: Infinity }, dt),
    );

    checkStepper(
      'crossyroad',
      () => createCrossyFrame(),
      (f) => stepCrossyFrame(f as ReturnType<typeof createCrossyFrame>, 1 / 60),
      (f, dt) => stepCrossyFrame(f as ReturnType<typeof createCrossyFrame>, dt),
    );

    // Also verify Billiards shot & stationary launcher helpers stay 100% finite under extreme NaN/Infinity args
    const rack = createInitialBilliardsRack();
    for (const [angle, power] of [
      [0, 0.85],
      [Number.NaN, 1],
      [1.2, Number.POSITIVE_INFINITY],
      [-9999, -9999],
    ] as const) {
      const shot = simulateBilliardsShot(rack, angle, power);
      const shotIssues = findFiniteAndWireViolations(shot, `billiards[angle=${String(angle)},power=${String(power)}]`);
      if (shotIssues.length > 0) {
        failures.push(...shotIssues);
        break;
      }
    }
    const badBowling = stepBowlingLaneFrame(
      launchBowlingBall(createBowlingLaneFrame(), { startX: NaN, angleDeg: Infinity, spin: NaN, power: -9999 }),
      1 / 60,
    );
    failures.push(...findFiniteAndWireViolations(badBowling, 'bowling2d[stationaryBadLaunch]'));
    const badGolf = stepGolfHoleFrame(shootGolfBall(createGolfHoleFrame(0), NaN, Infinity), 1 / 60);
    failures.push(...findFiniteAndWireViolations(badGolf, 'minigolf[stationaryBadShot]'));
    const badHoops = stepBasketballFrame(shootBasketball(createBasketballFrame(), NaN, -Infinity), 1 / 60);
    failures.push(...findFiniteAndWireViolations(badHoops, 'basketball[stationaryBadShot]'));

    expect(failures).toEqual([]);
  });
});
