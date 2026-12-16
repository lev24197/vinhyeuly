import { describe, expect, it } from 'vitest';
import {
  applyGameAction,
  createGameState,
  getDefaultSettingsForGame,
  getGameBotAction,
  getGameEngine,
  getRegisteredGameIds,
  isGameOver,
} from '../dispatch.js';
import { ALL_GAME_IDS, type GameId } from '../registry.js';
import type { RngProvider } from '../monopoly/types.js';
import type { CreatePlayerInput } from '../monopoly/engine.js';

function createSeededRng(initialSeed: number): RngProvider {
  let seed = initialSeed >>> 0;
  let nowMs = 1_700_000_000_000;
  const nextU32 = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };
  return {
    rollDie: () => (nextU32() % 6) + 1,
    nextFloat: () => nextU32() / 4294967296,
    now: () => {
      nowMs += 250;
      return nowMs;
    },
  };
}

function makeBotRoster(count: number): CreatePlayerInput[] {
  const templates: CreatePlayerInput[] = [
    { id: 'bot_1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
    { id: 'bot_2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
    { id: 'bot_3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
    { id: 'bot_4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
  ];
  return templates.slice(0, count);
}

/**
 * Recursively walks any game state to guarantee ZERO NaN, Infinity, or -Infinity numbers,
 * and ensures all player score / money / chips fields are finite numbers (and chips >= 0).
 */
function assertStateNumericInvariants(gameId: string, state: unknown): void {
  const stack: Array<{ val: unknown; path: string }> = [{ val: state, path: gameId }];
  while (stack.length > 0) {
    const { val, path } = stack.pop()!;
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) {
        throw new Error(`Invalid non-finite number (${String(val)}) at ${path}`);
      }
      continue;
    }
    if (Array.isArray(val)) {
      for (let i = 0; i < val.length; i++) {
        stack.push({ val: val[i], path: `${path}[${i}]` });
      }
      continue;
    }
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      for (const key of Object.keys(obj)) {
        stack.push({ val: obj[key], path: `${path}.${key}` });
      }
    }
  }

  // Specific player currency/score checks
  const root = state as Record<string, unknown>;
  if (Array.isArray(root.players)) {
    for (const rawPlayer of root.players) {
      const p = rawPlayer as Record<string, unknown>;
      if ('score' in p) {
        expect(typeof p.score, `${gameId} player.score type`).toBe('number');
        expect(Number.isFinite(p.score as number), `${gameId} player.score finite`).toBe(true);
      }
      if ('money' in p) {
        expect(typeof p.money, `${gameId} player.money type`).toBe('number');
        expect(Number.isFinite(p.money as number), `${gameId} player.money finite`).toBe(true);
      }
      if ('chips' in p) {
        expect(typeof p.chips, `${gameId} player.chips type`).toBe('number');
        expect(Number.isFinite(p.chips as number), `${gameId} player.chips finite`).toBe(true);
        expect(p.chips as number, `${gameId} player.chips non-negative`).toBeGreaterThanOrEqual(0);
      }
    }
  }

  if (root.scores && typeof root.scores === 'object' && !Array.isArray(root.scores)) {
    for (const [k, v] of Object.entries(root.scores as Record<string, unknown>)) {
      expect(typeof v, `${gameId} scores[${k}] type`).toBe('number');
      expect(Number.isFinite(v as number), `${gameId} scores[${k}] finite`).toBe(true);
    }
  }
}

interface StressProfile {
  matches: number;
  maxSteps: number;
  getSettings?: (matchIdx: number) => Record<string, unknown>;
}

const STRESS_PROFILES: Partial<Record<string, StressProfile>> = {
  monopoly: {
    matches: 6,
    maxSteps: 600,
    getSettings: () => ({ mode: 'quick', maxRounds: 8 }),
  },
  caro: {
    matches: 10,
    maxSteps: 250,
  },
  tienlen: {
    matches: 12,
    maxSteps: 300,
  },
  ludo: {
    matches: 10,
    maxSteps: 700,
    getSettings: (idx) => ({ tokensToWin: idx % 2 === 0 ? 2 : 4 }),
  },
  drawguess: {
    matches: 10,
    maxSteps: 120,
    getSettings: () => ({ totalRounds: 2 }),
  },
  lieng: {
    matches: 12,
    maxSteps: 120,
  },
  phom: {
    matches: 10,
    maxSteps: 140,
  },
  xidach: {
    matches: 12,
    maxSteps: 120,
  },
  uno: {
    matches: 10,
    maxSteps: 500,
  },
  battleship: {
    matches: 6,
    maxSteps: 260,
  },
  couplequiz: {
    matches: 8,
    maxSteps: 80,
    getSettings: () => ({ totalQuestions: 6 }),
  },
  memory: {
    matches: 8,
    maxSteps: 260,
    getSettings: (idx) => ({ difficulty: idx % 2 === 0 ? 'normal' : 'hard' }),
  },
  connect4: {
    matches: 4,
    maxSteps: 60,
  },
  airhockey: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ targetScore: 5 }),
  },
  chess: {
    matches: 2,
    maxSteps: 300,
  },
  xiangqi: {
    matches: 2,
    maxSteps: 300,
  },
  billiards: {
    matches: 3,
    maxSteps: 300,
  },
  yahtzee: {
    matches: 4,
    maxSteps: 600,
  },
  snakesladders: {
    matches: 4,
    maxSteps: 500,
  },
  pong: {
    matches: 4,
    maxSteps: 60,
    getSettings: () => ({ targetScore: 5 }),
  },
  game2048: {
    matches: 4,
    maxSteps: 300,
  },
  truthordare: {
    matches: 4,
    maxSteps: 120,
    getSettings: () => ({ totalRounds: 6 }),
  },
  minisoccer: {
    matches: 4,
    maxSteps: 60,
    getSettings: () => ({ targetScore: 5 }),
  },
  tetrisduel: {
    matches: 4,
    maxSteps: 80,
    getSettings: () => ({ targetWins: 2 }),
  },
  bubbleshooter: {
    matches: 4,
    maxSteps: 80,
    getSettings: () => ({ targetWins: 2 }),
  },
  lovematch: {
    matches: 4,
    maxSteps: 60,
    getSettings: () => ({ totalRounds: 6 }),
  },
  snakebattle: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ targetWins: 2 }),
  },
  suikaduel: {
    matches: 4,
    maxSteps: 120,
    getSettings: () => ({ targetScore: 1500, targetWins: 2 }),
  },
  darts: {
    matches: 4,
    maxSteps: 180,
    getSettings: (m) => ({ startScore: m % 2 === 0 ? 301 : 501, dartsPerTurn: 3 }),
  },
  rhythmtap: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ songId: 'sakura_waltz' }),
  },
  whackamole: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 45 }),
  },
  flappyduel: {
    matches: 4,
    maxSteps: 120,
    getSettings: () => ({ targetWins: 2, targetPipes: 20 }),
  },
  wordle: {
    matches: 4,
    maxSteps: 80,
    getSettings: () => ({ maxGuesses: 6, targetWins: 2 }),
  },
  simonsays: {
    matches: 4,
    maxSteps: 60,
    getSettings: () => ({ startLength: 3, maxRound: 12 }),
  },
  reactionduel: {
    matches: 4,
    maxSteps: 50,
    getSettings: () => ({ targetWins: 3 }),
  },
  brickbreaker: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ targetWins: 2, targetScore: 1200 }),
  },
  mathduel: {
    matches: 4,
    maxSteps: 80,
    getSettings: () => ({ durationSec: 45, difficulty: 'normal' }),
  },
  rpsls: {
    matches: 4,
    maxSteps: 80,
    getSettings: (m) => ({ mode: m % 2 === 0 ? 'classic3' : 'elements5', targetWins: 3 }),
  },
  sudokuduel: {
    matches: 4,
    maxSteps: 80,
    getSettings: (m) => ({ difficulty: m % 2 === 0 ? 'easy' : 'normal', maxMistakes: 3 }),
  },
  archeryduel: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ arrowsPerPlayer: 5 }),
  },
  heartcatcher: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 45 }),
  },
  slidingpuzzle: {
    matches: 4,
    maxSteps: 160,
    getSettings: () => ({ size: 3 }),
  },
  jungleshowdown: {
    matches: 4,
    maxSteps: 200,
    getSettings: () => ({}),
  },
  lovestory: {
    matches: 4,
    maxSteps: 40,
    getSettings: (m) => ({
      storyId: m % 3 === 0 ? 'dalat_trip' : m % 3 === 1 ? 'cooking_chaos' : 'first_date',
    }),
  },
  mancala: {
    matches: 4,
    maxSteps: 140,
    getSettings: () => ({ seedsPerPit: 4 }),
  },
  hexconnect: {
    matches: 4,
    maxSteps: 60,
    getSettings: () => ({ boardSize: 7 }),
  },
  spaceinvaders: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 45, lives: 3 }),
  },
  thisorthat: {
    matches: 4,
    maxSteps: 60,
    getSettings: (m) => ({
      totalRounds: 8,
      pack: m % 2 === 0 ? 'mix' : 'love',
    }),
  },
  minigo: {
    matches: 4,
    maxSteps: 180,
    getSettings: () => ({ boardSize: 9, komi: 5.5 }),
  },
  stacktower: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({}),
  },
  minigolf: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ totalHoles: 6, maxStrokesPerHole: 8 }),
  },
  wordscramble: {
    matches: 4,
    maxSteps: 40,
    getSettings: (m) => ({
      totalRounds: 8,
      pack: m % 2 === 0 ? 'mix' : 'love',
    }),
  },
  mastermind: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ codeLength: 4, colorCount: 6, maxAttempts: 8 }),
  },
  bowling2d: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ totalFrames: 5 }),
  },
  tanks2d: {
    matches: 4,
    maxSteps: 50,
    getSettings: () => ({ maxHp: 100 }),
  },
  colormatch: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ totalRounds: 12 }),
  },
  pikachuconnect: {
    matches: 4,
    maxSteps: 60,
    getSettings: () => ({ rows: 6, cols: 10 }),
  },
  plinko: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ marblesPerPlayer: 8 }),
  },
  miniracer: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ totalLaps: 3 }),
  },
  typinglove: {
    matches: 4,
    maxSteps: 40,
    getSettings: (m) => ({
      totalRounds: 5,
      pack: m % 2 === 0 ? 'mix' : 'sweet',
    }),
  },
  domino: {
    matches: 4,
    maxSteps: 80,
    getSettings: () => ({ maxPip: 6, handSize: 7 }),
  },
  farkle: {
    matches: 4,
    maxSteps: 160,
    getSettings: () => ({ targetScore: 3000 }),
  },
  fruitninja: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 45, lives: 3 }),
  },
  nonogram: {
    matches: 4,
    maxSteps: 120,
    getSettings: () => ({ totalPuzzles: 3, gridSize: 5 }),
  },
  ginrummy: {
    matches: 4,
    maxSteps: 140,
    getSettings: () => ({}),
  },
  hearts: {
    matches: 4,
    maxSteps: 220,
    getSettings: () => ({}),
  },
  pinball: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ totalBalls: 3 }),
  },
  xocdia: {
    matches: 4,
    maxSteps: 60,
    getSettings: () => ({ totalRounds: 8, startingBalance: 1000 }),
  },
  spades: {
    matches: 4,
    maxSteps: 260,
    getSettings: () => ({ targetScore: 100, maxHands: 2 }),
  },
  backgammon: {
    matches: 4,
    maxSteps: 500,
    getSettings: () => ({}),
  },
  basketball: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 45 }),
  },
  liarsdice: {
    matches: 4,
    maxSteps: 260,
    getSettings: () => ({ startingDice: 4 }),
  },
  solitaireduel: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 90 }),
  },
  ninemenmorris: {
    matches: 4,
    maxSteps: 220,
    getSettings: () => ({ allowFlying: true }),
  },
  doodlejump: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 45 }),
  },
  vietriddles: {
    matches: 4,
    maxSteps: 40,
    getSettings: (m) => ({ totalRounds: 8, pack: m % 2 === 0 ? 'mix' : 'folk' }),
  },
  mahjongsol: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 90 }),
  },
  cribbage: {
    matches: 4,
    maxSteps: 260,
    getSettings: () => ({ targetScore: 61 }),
  },
  crossyroad: {
    matches: 4,
    maxSteps: 40,
    getSettings: () => ({ durationSec: 45 }),
  },
  lanternsky: {
    matches: 4,
    maxSteps: 40,
    getSettings: (m) => ({ totalRounds: 6, theme: m % 2 === 0 ? 'mix' : 'love' }),
  },
};

// Games/phases where multiple players are explicitly permitted to submit actions simultaneously
function isSimultaneousPhase(gameId: string, state: Record<string, unknown>): boolean {
  const phase = state.phase;
  if (gameId === 'couplequiz' && phase === 'answering') return true;
  if (gameId === 'battleship' && phase === 'setup') return true;
  if (gameId === 'xidach' && phase === 'betting') return true;
  if (gameId === 'maubinh' && phase === 'arranging') return true;
  if (gameId === 'baicao' && (phase === 'betting' || phase === 'peeling')) return true;
  if (gameId === 'airhockey') return true;
  if (gameId === 'blackjack' && (phase === 'betting' || phase === 'insurance')) return true;
  if (gameId === 'cardwar' && (phase === 'picking' || phase === 'war' || phase === 'round_reveal')) return true;
  if (gameId === 'baucua' && phase === 'betting') return true;
  if (gameId === 'taixiu' && phase === 'betting') return true;
  if (gameId === 'game2048' && phase === 'playing') return true;
  if (gameId === 'pong') return true;
  if (gameId === 'minisoccer') return true;
  if (gameId === 'tetrisduel') return true;
  if (gameId === 'bubbleshooter') return true;
  if (gameId === 'lovematch' && (phase === 'answering' || phase === 'reveal')) return true;
  if (gameId === 'snakebattle') return true;
  if (gameId === 'suikaduel') return true;
  if (gameId === 'rhythmtap') return true;
  if (gameId === 'whackamole') return true;
  if (gameId === 'flappyduel') return true;
  if (gameId === 'wordle') return true;
  if (gameId === 'reactionduel') return true;
  if (gameId === 'brickbreaker') return true;
  if (gameId === 'mathduel') return true;
  if (gameId === 'rpsls') return true;
  if (gameId === 'sudokuduel') return true;
  if (gameId === 'heartcatcher') return true;
  if (gameId === 'slidingpuzzle') return true;
  if (gameId === 'lovestory' && (phase === 'choosing' || phase === 'reveal')) return true;
  if (gameId === 'spaceinvaders') return true;
  if (gameId === 'thisorthat' && (phase === 'choosing' || phase === 'reveal')) return true;
  if (gameId === 'stacktower') return true;
  if (gameId === 'minigolf') return true;
  if (gameId === 'bowling2d') return true;
  if (gameId === 'plinko') return true;
  if (gameId === 'miniracer') return true;
  if (gameId === 'fruitninja') return true;
  if (gameId === 'pinball') return true;
  if (gameId === 'xocdia' && (phase === 'betting' || phase === 'result')) return true;
  if (gameId === 'basketball') return true;
  if (gameId === 'solitaireduel') return true;
  if (gameId === 'doodlejump') return true;
  if (gameId === 'mahjongsol') return true;
  if (gameId === 'cribbage' && state.stage === 'discard') return true;
  if (gameId === 'crossyroad') return true;
  if (gameId === 'lanternsky' && (phase === 'crafting' || phase === 'sky_glow')) return true;
  return false;
}

describe('Multi-Game Dispatch Fuzz & Invariant Stress Suite', () => {
  const registeredIds = getRegisteredGameIds();

  it('registers EVERY SINGLE ONE of the 100 games from ALL_GAME_IDS in dispatch.ts', () => {
    expect(ALL_GAME_IDS.length).toBe(100);
    expect(registeredIds.length).toBe(100);
    for (const id of ALL_GAME_IDS) {
      expect(registeredIds, `Missing dispatch registration for ${id}`).toContain(id);
    }
  });

  it('rejects non-existent actors and wrong-turn actors across EVERY registered game without corrupting state', () => {
    for (const gameId of registeredIds) {
      const adapter = getGameEngine(gameId)!;
      expect(adapter).toBeDefined();

      const rng = createSeededRng(1000 + registeredIds.indexOf(gameId) * 37);
      const roster = makeBotRoster(adapter.minPlayers);
      let state = createGameState(gameId, roster, undefined, rng);
      const initialSnapshot = JSON.stringify(state);

      // 1. Spoofed non-existent playerId using a real game action -> ok: false, state uncorrupted
      const validBotAction = getGameBotAction(gameId, state);
      const realAction = validBotAction ?? { type: 'REMATCH', playerId: roster[0].id };
      const intruderRes = applyGameAction(
        gameId,
        state,
        { ...realAction, playerId: 'intruder_999' },
        rng
      );
      expect(intruderRes?.ok, `${gameId} should reject non-existent playerId`).toBe(false);
      expect(JSON.stringify(intruderRes.state)).toBe(initialSnapshot);

      // 2. Wrong-turn player rejection (advance out of simultaneous setup/betting phases if needed)
      let probeSteps = 0;
      while (
        probeSteps < 10 &&
        !isGameOver(gameId, state) &&
        isSimultaneousPhase(gameId, state as Record<string, unknown>)
      ) {
        const stepAction = getGameBotAction(gameId, state);
        if (!stepAction) break;
        const stepRes = applyGameAction(gameId, state, stepAction, rng);
        if (!stepRes.ok) break;
        state = stepRes.state;
        probeSteps++;
      }

      if (
        !isGameOver(gameId, state) &&
        !isSimultaneousPhase(gameId, state as Record<string, unknown>)
      ) {
        const turnAction = getGameBotAction(gameId, state);
        if (turnAction) {
          const wrongPlayer = roster.find((p) => p.id !== turnAction.playerId);
          if (wrongPlayer) {
            const beforeWrong = JSON.stringify(state);
            const wrongRes = applyGameAction(
              gameId,
              state,
              { ...turnAction, playerId: wrongPlayer.id },
              rng
            );
            expect(
              wrongRes?.ok,
              `${gameId} (${String((state as Record<string, unknown>).phase)}) should reject wrong-turn actor ${wrongPlayer.id}`
            ).toBe(false);
            expect(JSON.stringify(wrongRes.state)).toBe(beforeWrong);
          }
        }
      }
    }
  });

  it(
    'completes 400+ randomized Bot-vs-Bot stress matches across EVERY ONE of the 100 registered games with 0 stalls and valid numeric invariants',
    () => {
    let totalMatchesCompleted = 0;

    for (let gIdx = 0; gIdx < registeredIds.length; gIdx++) {
      const gameId = registeredIds[gIdx];
      const adapter = getGameEngine(gameId)!;
      const profile: StressProfile = STRESS_PROFILES[gameId] ?? {
        matches: 4,
        maxSteps: 300,
      };

      for (let m = 0; m < profile.matches; m++) {
        const seed = 70_000 + gIdx * 1009 + m * 97;
        const rng = createSeededRng(seed);

        // Vary player count across supported range [minPlayers..maxPlayers]
        const span = Math.max(1, adapter.maxPlayers - adapter.minPlayers + 1);
        const playerCount = adapter.minPlayers + (m % span);
        const roster = makeBotRoster(playerCount);
        const settings = profile.getSettings ? profile.getSettings(m) : undefined;

        let state = createGameState(gameId, roster, settings, rng);
        assertStateNumericInvariants(gameId, state);

        let steps = 0;
        while (!isGameOver(gameId, state)) {
          expect(
            steps,
            `${gameId} match #${m} (seed ${seed}, ${playerCount}p) exceeded maxSteps=${profile.maxSteps} in phase=${String((state as Record<string, unknown>).phase)}`
          ).toBeLessThan(profile.maxSteps);

          let action = getGameBotAction(gameId, state);

          // Driver assists for interactive non-bot reveal / real-time physics scoring phases
          if (!action && gameId === 'couplequiz' && (state as Record<string, unknown>).phase === 'reveal') {
            action = { type: 'NEXT_QUESTION', playerId: roster[0].id };
          } else if (!action && gameId === 'airhockey' && (state as Record<string, unknown>).phase === 'playing') {
            const scorer = roster[steps % roster.length];
            action = { type: 'SCORE_GOAL', playerId: roster[0].id, scorerId: scorer.id };
          }

          expect(
            action,
            `${gameId} match #${m} stalled at step ${steps} (phase=${String((state as Record<string, unknown>).phase)})`
          ).not.toBeNull();

          const res = applyGameAction(gameId, state, action!, rng);
          expect(
            res.ok,
            `${gameId} match #${m} rejected bot action ${action!.type}: ${res.error ?? 'unknown error'}`
          ).toBe(true);

          state = res.state;
          steps++;

          // Spot-check numeric invariants periodically + at terminal state
          if (steps % 25 === 0) {
            assertStateNumericInvariants(gameId, state);
          }
        }

        assertStateNumericInvariants(gameId, state);
        totalMatchesCompleted++;
      }
    }

    expect(totalMatchesCompleted).toBeGreaterThanOrEqual(180);
  },
    30_000
  );

  it('cycles cleanly through ALL registered games with 2-player and 4-player rosters (In-Room Switch-Game integrity)', () => {
    const twoRoster = makeBotRoster(2);
    const fourRoster = makeBotRoster(4);
    const rng = createSeededRng(202604);

    // 2-player cycle through every registered game
    for (const gameId of registeredIds) {
      const defaults = getDefaultSettingsForGame(gameId);
      expect(defaults && typeof defaults === 'object').toBe(true);

      const state2 = createGameState(gameId, twoRoster, defaults, rng);
      expect(state2).toBeDefined();
      assertStateNumericInvariants(gameId, state2);

      // Must be pure JSON-serializable for P2P WebRTC & Socket.IO snapshots
      const roundTripped = JSON.parse(JSON.stringify(state2)) as Record<string, unknown>;
      expect(roundTripped).toBeDefined();
      expect(Array.isArray(roundTripped.players)).toBe(true);
      expect((roundTripped.players as unknown[]).length).toBe(2);
    }

    // 4-player cycle through every registered game with maxPlayers >= 4
    const fourPlayerGames: GameId[] = registeredIds.filter(
      (id) => (getGameEngine(id)?.maxPlayers ?? 0) >= 4
    );
    expect(fourPlayerGames.length).toBeGreaterThanOrEqual(28);

    for (const gameId of fourPlayerGames) {
      const defaults = getDefaultSettingsForGame(gameId);
      const state4 = createGameState(gameId, fourRoster, defaults, rng);
      expect(state4).toBeDefined();
      assertStateNumericInvariants(gameId, state4);

      const roundTripped = JSON.parse(JSON.stringify(state4)) as Record<string, unknown>;
      expect((roundTripped.players as unknown[]).length).toBe(4);
    }
  });
});
