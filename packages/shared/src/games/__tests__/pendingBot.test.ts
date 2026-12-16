import { describe, expect, it } from 'vitest';
import {
  applyGameAction,
  createGameState,
  getGameBotAction,
  getPendingBotPlayerId,
  getRegisteredGameIds,
  hasPendingBotTurn,
  isGameOver,
  type CreatePlayerInput,
  type GameId,
  type RngProvider,
} from '../../index.js';

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  let tick = 1_700_000_000_000;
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
  { id: 'p_human', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p_bot', name: 'Bé Mèo', avatarId: 'cat', color: '#8B5CF6', isBot: true },
];

const BOT_VS_HUMAN: CreatePlayerInput[] = [
  { id: 'p_bot', name: 'Bé Mèo', avatarId: 'cat', color: '#8B5CF6', isBot: true },
  { id: 'p_human', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
];

const BOT_VS_BOT: CreatePlayerInput[] = [
  { id: 'bot_1', name: 'Bot Gấu', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot_2', name: 'Bot Mèo', avatarId: 'cat', color: '#8B5CF6', isBot: true },
];

const ALL_HUMANS: CreatePlayerInput[] = [
  { id: 'h_1', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'h_2', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

describe('O(1) Pending Bot Turn Detection across all 100 registered games', () => {
  const allGameIds = getRegisteredGameIds();

  it('covers all 100 registered games', () => {
    expect(allGameIds.length).toBe(100);
  });

  it('returns null/false for null/invalid states and all-human initial states across all 100 games', () => {
    for (const gameId of allGameIds) {
      expect(getPendingBotPlayerId(gameId, null)).toBeNull();
      expect(hasPendingBotTurn(gameId, undefined)).toBe(false);

      const state = createGameState(gameId, ALL_HUMANS, undefined, createSeededRng(101));
      expect(getPendingBotPlayerId(gameId, state)).toBeNull();
      expect(hasPendingBotTurn(gameId, state)).toBe(false);
    }
  });

  it('matches getGameBotAction() exactly on Human-vs-Bot and Bot-vs-Human initial states across all 100 games', () => {
    const mismatches: string[] = [];

    for (let gIdx = 0; gIdx < allGameIds.length; gIdx++) {
      const gameId: GameId = allGameIds[gIdx];
      for (const [label, roster] of [
        ['human_vs_bot', HUMAN_VS_BOT],
        ['bot_vs_human', BOT_VS_HUMAN],
      ] as const) {
        const state = createGameState(gameId, roster, undefined, createSeededRng(300 + gIdx));
        const pendingId = getPendingBotPlayerId(gameId, state);
        const hasPending = hasPendingBotTurn(gameId, state);
        const actualAction = getGameBotAction(gameId, state);
        const expectedId = actualAction?.playerId ?? null;

        if (pendingId !== expectedId || hasPending !== Boolean(actualAction)) {
          mismatches.push(
            `${gameId}[${label}] phase=${String((state as { phase?: unknown }).phase)}: pending=${String(pendingId)} expected=${String(expectedId)}`
          );
        }
      }
    }

    expect(mismatches).toEqual([]);
  });

  it('matches getGameBotAction() across live multi-phase Bot-vs-Bot progressions for all 100 games (zero false positives or false negatives)', () => {
    const mismatches: string[] = [];

    for (let gIdx = 0; gIdx < allGameIds.length; gIdx++) {
      const gameId: GameId = allGameIds[gIdx];
      const rng = createSeededRng(1000 + gIdx * 17);
      let state = createGameState(gameId, BOT_VS_BOT, undefined, rng);

      for (let step = 0; step < 30; step++) {
        const pendingId = getPendingBotPlayerId(gameId, state);
        const hasPending = hasPendingBotTurn(gameId, state);
        const actualAction = getGameBotAction(gameId, state);
        const expectedId = actualAction?.playerId ?? null;

        if (pendingId !== expectedId || hasPending !== Boolean(actualAction)) {
          mismatches.push(
            `${gameId}@step${step} phase=${String((state as { phase?: unknown }).phase)}: pending=${String(pendingId)} expected=${String(expectedId)}`
          );
          break;
        }

        if (isGameOver(gameId, state)) {
          expect(pendingId).toBeNull();
          expect(hasPending).toBe(false);
          break;
        }

        if (!actualAction) break;
        const res = applyGameAction(gameId, state, actualAction, rng);
        if (!res.ok) break;
        state = res.state;
      }
    }

    expect(mismatches).toEqual([]);
  });

  it('executes getPendingBotPlayerId & hasPendingBotTurn in O(1) microseconds (< 1ms per game, even on heavy AI engines)', () => {
    const states = allGameIds.map((gameId, idx) => ({
      gameId,
      state: createGameState(gameId, BOT_VS_BOT, undefined, createSeededRng(2000 + idx)),
    }));

    // Warm up JIT
    for (const { gameId, state } of states) {
      hasPendingBotTurn(gameId, state);
    }

    const iterations = 100;
    const t0 = performance.now();
    for (let iter = 0; iter < iterations; iter++) {
      for (const { gameId, state } of states) {
        const id = getPendingBotPlayerId(gameId, state);
        const has = hasPendingBotTurn(gameId, state);
        if ((id !== null) !== has) {
          throw new Error(`Inconsistent pending bot result for ${gameId}`);
        }
      }
    }
    const elapsedMs = performance.now() - t0;
    const avgPerCallMs = elapsedMs / (iterations * states.length);

    expect(avgPerCallMs).toBeLessThan(0.5);
    // Entire 100-game sweep x1 should easily be under 1ms
    expect(elapsedMs / iterations).toBeLessThan(1.0);
  });
});
