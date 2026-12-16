import { describe, expect, it } from 'vitest';
import {
  ALL_GAME_IDS,
  applyGameAction,
  createGameState,
  getGameBotAction,
  getPendingBotPlayerId,
  isGameOver,
  type CreatePlayerInput,
  type GameId,
  type RngProvider,
} from '../../index.js';

const MAX_INITIAL_SNAPSHOT_BYTES = 35 * 1024; // 35 KB cap per WebRTC / Socket.IO sync snapshot

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  let tick = 1_700_000_000_000 + seed * 1000;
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

/**
 * Recursively scans a game state tree for any non-JSON-wire-safe values:
 * NaN, Infinity, -Infinity, Set, Map, Function, Symbol, BigInt, Date, RegExp, or circular refs.
 */
function findWireSafetyViolations(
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
    out.push(`${path}: unsupported wire type (${t})`);
    return out;
  }
  if (t !== 'object') return out;

  const obj = value as object;
  if (obj instanceof Set) {
    out.push(`${path}: Set instance is not JSON-wire-safe`);
    return out;
  }
  if (obj instanceof Map) {
    out.push(`${path}: Map instance is not JSON-wire-safe`);
    return out;
  }
  if (obj instanceof Date) {
    out.push(`${path}: Date instance should be numeric epoch ms`);
    return out;
  }
  if (obj instanceof RegExp) {
    out.push(`${path}: RegExp instance is not JSON-wire-safe`);
    return out;
  }
  if (ancestors.has(obj)) {
    out.push(`${path}: circular object reference`);
    return out;
  }

  ancestors.add(obj);
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      findWireSafetyViolations(obj[i], `${path}[${i}]`, ancestors, out);
      if (out.length >= 25) break;
    }
  } else {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      findWireSafetyViolations(v, `${path}.${k}`, ancestors, out);
      if (out.length >= 25) break;
    }
  }
  ancestors.delete(obj);
  return out;
}

describe('100-Game Multiplayer JSON Wire-Safety & Snapshot Weight CI', () => {
  it('verifies strict JSON wire round-trip safety and O(1) bot parity across all 100/100 initial states', () => {
    expect(ALL_GAME_IDS).toHaveLength(100);
    const violations: string[] = [];

    for (let idx = 0; idx < ALL_GAME_IDS.length; idx += 1) {
      const gameId: GameId = ALL_GAME_IDS[idx];

      for (const [label, roster] of [
        ['human_vs_bot', HUMAN_VS_BOT],
        ['bot_vs_bot', BOT_VS_BOT],
      ] as const) {
        const state = createGameState(gameId, roster, undefined, createSeededRng(100 + idx));
        const treeIssues = findWireSafetyViolations(state, `${gameId}[${label}]`);
        if (treeIssues.length > 0) {
          violations.push(...treeIssues);
          continue;
        }

        const serialized = JSON.stringify(state);
        const roundTripped = JSON.parse(serialized) as typeof state;

        const pendingBefore = getPendingBotPlayerId(gameId, state);
        const pendingAfter = getPendingBotPlayerId(gameId, roundTripped);
        if (pendingBefore !== pendingAfter) {
          violations.push(
            `${gameId}[${label}]: pendingBot mismatch after JSON round-trip (${String(pendingBefore)} vs ${String(pendingAfter)})`,
          );
        }

        const overBefore = isGameOver(gameId, state);
        const overAfter = isGameOver(gameId, roundTripped);
        if (overBefore !== overAfter) {
          violations.push(
            `${gameId}[${label}]: isGameOver mismatch after JSON round-trip (${String(overBefore)} vs ${String(overAfter)})`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('steps up to 3 Bot actions cleanly AFTER JSON wire round-tripping across all 100/100 games', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < ALL_GAME_IDS.length; idx += 1) {
      const gameId: GameId = ALL_GAME_IDS[idx];
      const rng = createSeededRng(900 + idx * 19);
      const initial = createGameState(gameId, BOT_VS_BOT, undefined, rng);
      let state = JSON.parse(JSON.stringify(initial)) as typeof initial;

      for (let step = 0; step < 3; step += 1) {
        if (isGameOver(gameId, state)) break;

        const pendingId = getPendingBotPlayerId(gameId, state);
        const action = getGameBotAction(gameId, state);
        if (!action) {
          if (pendingId !== null) {
            failures.push(`${gameId}@step${step}: pendingId=${pendingId} but action=null`);
          }
          break;
        }

        // Also round-trip the action itself through JSON (simulating network P2P/Socket delivery!)
        const wireAction = JSON.parse(JSON.stringify(action)) as typeof action;
        const res = applyGameAction(gameId, state, wireAction, rng);
        if (!res.ok) {
          failures.push(`${gameId}@step${step}: bot action rejected (${res.error ?? 'unknown'})`);
          break;
        }

        const wireIssues = findWireSafetyViolations(res.state, `${gameId}@step${step}`);
        if (wireIssues.length > 0) {
          failures.push(...wireIssues);
          break;
        }

        // Re-serialize after step to prove continuous wire-safety
        state = JSON.parse(JSON.stringify(res.state)) as typeof initial;
      }
    }

    expect(failures).toEqual([]);
  });

  it('keeps every initial serialized JSON snapshot strictly under 35 KB across all 100/100 games', () => {
    const oversized: string[] = [];

    for (let idx = 0; idx < ALL_GAME_IDS.length; idx += 1) {
      const gameId: GameId = ALL_GAME_IDS[idx];
      const state = createGameState(gameId, HUMAN_VS_BOT, undefined, createSeededRng(3000 + idx));
      const json = JSON.stringify(state);
      const bytes = Buffer.byteLength(json, 'utf8');

      if (bytes >= MAX_INITIAL_SNAPSHOT_BYTES) {
        oversized.push(`${gameId}: ${bytes} bytes (${(bytes / 1024).toFixed(2)} KB)`);
      }
    }

    expect(oversized).toEqual([]);
  });
});
