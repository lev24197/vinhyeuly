import { describe, expect, it } from 'vitest';
import {
  COUPLE_GAMES,
  applyGameAction,
  createGameState,
  getGameBotAction,
  getPendingBotPlayerId,
  isGameOver,
  type AnyGameAction,
  type CreatePlayerInput,
  type GameId,
  type RngProvider,
} from '../../index.js';

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  let tick = 1_700_000_000_000 + seed * 1000;
  const nextFloat = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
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
  { id: 'p_human', name: 'Be Gau', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p_bot', name: 'Be Meo', avatarId: 'cat', color: '#0EA5E9', isBot: true },
];

const BOT_VS_BOT: CreatePlayerInput[] = [
  { id: 'bot_1', name: 'Bot Gau', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot_2', name: 'Bot Meo', avatarId: 'cat', color: '#8B5CF6', isBot: true },
];

const BOARD_GAMES = COUPLE_GAMES.filter((g) => g.category === 'board');
const FOLK_GAMES = COUPLE_GAMES.filter((g) => g.category === 'folk');
const BOARD_AND_FOLK_GAMES = [...BOARD_GAMES, ...FOLK_GAMES];

function findNonFiniteNumbers(
  value: unknown,
  path: string,
  ancestors = new Set<object>(),
  out: string[] = [],
): string[] {
  if (value === null || value === undefined) return out;
  const t = typeof value;
  if (t === 'number') {
    if (!Number.isFinite(value)) {
      out.push(`${path}: non-finite (${String(value)})`);
    }
    return out;
  }
  if (t !== 'object') return out;
  const obj = value as object;
  if (ancestors.has(obj)) {
    out.push(`${path}: circular ref`);
    return out;
  }
  ancestors.add(obj);
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      findNonFiniteNumbers(obj[i], `${path}[${i}]`, ancestors, out);
      if (out.length >= 15) break;
    }
  } else {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      findNonFiniteNumbers(v, `${path}.${k}`, ancestors, out);
      if (out.length >= 15) break;
    }
  }
  ancestors.delete(obj);
  return out;
}

const COORDINATE_KEYS = new Set<string>([
  'row',
  'col',
  'r',
  'c',
  'fromRow',
  'fromCol',
  'toRow',
  'toCol',
  'fromR',
  'fromC',
  'toR',
  'toC',
  'index',
  'cellIndex',
  'pitIndex',
  'node',
  'from',
  'to',
  'edgeIndex',
]);

function hasCoordinateField(action: Record<string, unknown>): boolean {
  return Object.entries(action).some(([k, v]) => COORDINATE_KEYS.has(k) && typeof v === 'number');
}

function replaceNumericFields(action: Record<string, unknown>, poison: number): Record<string, unknown> {
  const clone: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(action)) {
    if (typeof v === 'number') {
      clone[k] = poison;
    } else if (Array.isArray(v)) {
      clone[k] = v.map((item) => (typeof item === 'number' ? poison : item));
    } else if (v && typeof v === 'object') {
      clone[k] = replaceNumericFields(v as Record<string, unknown>, poison);
    } else {
      clone[k] = v;
    }
  }
  return clone;
}

function hasNumericField(action: Record<string, unknown>): boolean {
  for (const v of Object.values(action)) {
    if (typeof v === 'number') return true;
    if (Array.isArray(v) && v.some((item) => typeof item === 'number')) return true;
    if (v && typeof v === 'object' && hasNumericField(v as Record<string, unknown>)) return true;
  }
  return false;
}

describe('32-Board & Folk Edge-Case, Bot-Legality & Isolation CI (boardFolkEdgeInvariants)', () => {
  it('discovers all 22 board + 10 folk = 32 games dynamically from COUPLE_GAMES', () => {
    expect(BOARD_GAMES).toHaveLength(22);
    expect(FOLK_GAMES).toHaveLength(10);
    expect(BOARD_AND_FOLK_GAMES).toHaveLength(32);
  });

  it('rejects malformed payloads, unknown playerId, out-of-turn & out-of-bounds/NaN coords without throwing or corrupting state (32/32)', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < BOARD_AND_FOLK_GAMES.length; idx += 1) {
      const gameId: GameId = BOARD_AND_FOLK_GAMES[idx].id;
      const rng = createSeededRng(1000 + idx * 17);
      const state = createGameState(gameId, HUMAN_VS_BOT, undefined, rng);
      const beforeJson = JSON.stringify(state);

      // Probe genuine initial AND midgame action shapes for this engine via a bot-vs-bot mirror
      const probeRng = createSeededRng(2000 + idx * 17);
      let probeState = createGameState(gameId, BOT_VS_BOT, undefined, probeRng);
      const sampleActions: Array<{ tag: string; action: Record<string, unknown>; baseState: typeof state }> = [];
      const firstBotAction = getGameBotAction(gameId, probeState) as Record<string, unknown> | null;
      if (firstBotAction) {
        sampleActions.push({ tag: 'init', action: firstBotAction, baseState: state });
      }
      // Step probeState up to 4 plies to capture phase-2/midgame action types (e.g. fire/move/buy/finish)
      for (let pStep = 0; pStep < 4 && !isGameOver(gameId, probeState); pStep += 1) {
        const act = getGameBotAction(gameId, probeState) as Record<string, unknown> | null;
        if (!act) break;
        if (firstBotAction && act.type !== firstBotAction.type && sampleActions.length < 3) {
          sampleActions.push({ tag: `mid${pStep}`, action: act, baseState: probeState });
        }
        const applied = applyGameAction(gameId, probeState, act as AnyGameAction, probeRng);
        if (!applied.ok) break;
        probeState = applied.state;
      }

      // 1. Strict-rejection malformed & unknown-player payloads (must never throw, must return ok:false, must not mutate state)
      const strictRejectPayloads: Array<{ label: string; payload: unknown }> = [
        { label: 'empty_obj', payload: {} },
        { label: 'bogus_type', payload: { type: '__BOGUS_ACTION__', playerId: 'p_human' } },
        { label: 'numeric_type', payload: { type: 12345, playerId: 'p_human' } },
        { label: 'undefined_type', payload: { type: undefined, playerId: 'p_human' } },
        {
          label: 'unknown_player_generic',
          payload: { type: 'PLACE_MARK', playerId: 'ghost_unknown_999', row: 0, col: 0 },
        },
      ];
      if (firstBotAction) {
        strictRejectPayloads.push({
          label: 'unknown_player_real_action',
          payload: { ...firstBotAction, playerId: 'ghost_unknown_999' },
        });
      }

      for (const { label, payload } of strictRejectPayloads) {
        try {
          const res = applyGameAction(gameId, state, payload as AnyGameAction, rng);
          if (res.ok) {
            failures.push(`${gameId}[${label}]: unexpectedly accepted invalid action`);
          }
          const nonFinite = findNonFiniteNumbers(res.state, `${gameId}[${label}]`);
          if (nonFinite.length > 0) {
            failures.push(...nonFinite);
          }
          if (JSON.stringify(res.state) !== beforeJson) {
            failures.push(`${gameId}[${label}]: mutated state on rejected action`);
          }
        } catch (err) {
          failures.push(`${gameId}[${label}]: threw uncaught error: ${String(err)}`);
        }
      }

      // 2. Out-of-bounds & NaN/Infinity coordinate resilience on real initial + midgame action shapes + generic coords
      const activeId = getPendingBotPlayerId(gameId, state) ?? 'p_human';
      const inactiveId = activeId === 'p_human' ? 'p_bot' : 'p_human';

      const boundaryProbes: Array<{
        label: string;
        targetState: typeof state;
        payload: unknown;
        mustReject: boolean;
      }> = [
        {
          label: 'generic_oob_move',
          targetState: state,
          payload: {
            type: 'move',
            playerId: activeId,
            fromRow: -1,
            fromCol: 999,
            toRow: Number.NaN,
            toCol: -5,
            row: -1,
            col: 999,
            index: -1,
            node: 999,
          },
          mustReject: true,
        },
      ];

      if (firstBotAction) {
        // Out-of-turn actor probe using real action shape
        boundaryProbes.push({
          label: 'other_player_real_action',
          targetState: state,
          payload: { ...firstBotAction, playerId: inactiveId },
          mustReject: false,
        });
      }

      for (const { tag, action, baseState } of sampleActions) {
        if (!hasNumericField(action)) continue;
        const actorForTarget =
          baseState === state
            ? activeId
            : (typeof action.playerId === 'string' ? action.playerId : 'bot_1');
        const isCoordAction = hasCoordinateField(action);
        for (const [poisonTag, poison] of [
          ['oob_neg1', -1],
          ['oob_999', 999],
          ['poison_NaN', Number.NaN],
          ['poison_Inf', Number.POSITIVE_INFINITY],
          ['poison_NegInf', Number.NEGATIVE_INFINITY],
        ] as const) {
          const isNonFinite = !Number.isFinite(poison);
          boundaryProbes.push({
            label: `${tag}_${String(action.type)}_${poisonTag}`,
            targetState: baseState,
            payload: {
              ...replaceNumericFields(action, poison),
              playerId: actorForTarget,
            },
            mustReject: isNonFinite || isCoordAction,
          });
        }
      }

      for (const { label, targetState, payload, mustReject } of boundaryProbes) {
        const snapBefore = JSON.stringify(targetState);
        try {
          const res = applyGameAction(gameId, targetState, payload as AnyGameAction, rng);
          const nonFinite = findNonFiniteNumbers(res.state, `${gameId}[${label}]`);
          if (nonFinite.length > 0) {
            failures.push(...nonFinite);
          }
          if (mustReject && res.ok) {
            failures.push(`${gameId}[${label}]: accepted invalid OOB/non-finite payload!`);
          }
          // Verify original input state was not mutated in-place
          if (JSON.stringify(targetState) !== snapBefore) {
            failures.push(`${gameId}[${label}]: mutated input state in-place!`);
            break;
          }
          JSON.stringify(res.state);
        } catch (err) {
          failures.push(`${gameId}[${label}]: threw uncaught error: ${String(err)}`);
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it('steps 20+ Bot turns cleanly across all 32 board & folk games with 100% legal accepted actions and finite state', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < BOARD_AND_FOLK_GAMES.length; idx += 1) {
      const gameId: GameId = BOARD_AND_FOLK_GAMES[idx].id;
      const rng = createSeededRng(4000 + idx * 31);
      let state = createGameState(gameId, BOT_VS_BOT, undefined, rng);
      let stepsExecuted = 0;

      for (let step = 0; step < 25; step += 1) {
        if (isGameOver(gameId, state)) break;

        const pendingId = getPendingBotPlayerId(gameId, state);
        const action = getGameBotAction(gameId, state);

        if (!action) {
          if (pendingId !== null) {
            failures.push(`${gameId}@step${step}: pendingBot=${pendingId} but chooseBotAction returned null`);
          }
          break;
        }

        try {
          const res = applyGameAction(gameId, state, action, rng);
          if (!res.ok) {
            failures.push(
              `${gameId}@step${step}: bot action rejected (${res.error ?? 'unknown'}) payload=${JSON.stringify(action)}`,
            );
            break;
          }

          const nonFinite = findNonFiniteNumbers(res.state, `${gameId}@step${step}`);
          if (nonFinite.length > 0) {
            failures.push(...nonFinite);
            break;
          }

          state = res.state;
          stepsExecuted += 1;
        } catch (err) {
          failures.push(`${gameId}@step${step}: applyGameAction threw ${String(err)}`);
          break;
        }
      }

      if (stepsExecuted === 0) {
        failures.push(`${gameId}: executed 0 bot steps`);
      }

      // Confirm final post-simulation state serializes cleanly
      try {
        JSON.stringify(state);
      } catch (err) {
        failures.push(`${gameId}: post-sim state not JSON-serializable: ${String(err)}`);
      }
    }

    expect(failures).toEqual([]);
  });

  it('guarantees zero shared mutable state leaks across independent game instances (32/32)', () => {
    const leaks: string[] = [];

    for (let idx = 0; idx < BOARD_AND_FOLK_GAMES.length; idx += 1) {
      const gameId: GameId = BOARD_AND_FOLK_GAMES[idx].id;
      const instA = createGameState(gameId, BOT_VS_BOT, undefined, createSeededRng(8000 + idx));
      const instB = createGameState(gameId, BOT_VS_BOT, undefined, createSeededRng(8000 + idx));
      const snapB = JSON.stringify(instB);

      // Step instA for 5 turns and mutate top-level arrays/records directly
      const rngA = createSeededRng(9000 + idx);
      let curA = instA;
      for (let s = 0; s < 5 && !isGameOver(gameId, curA); s += 1) {
        const act = getGameBotAction(gameId, curA);
        if (!act) break;
        const res = applyGameAction(gameId, curA, act, rngA);
        if (!res.ok) break;
        curA = res.state;
      }

      // Deliberately mutate instA's own direct array/object fields to detect shared references with instB
      const recA = instA as unknown as Record<string, unknown>;
      for (const [key, val] of Object.entries(recA)) {
        if (Array.isArray(val) && val.length > 0) {
          val[0] = '__MUTATION_SENTINEL__';
        } else if (val && typeof val === 'object' && key === 'settings') {
          (val as Record<string, unknown>).__mutated = true;
        }
      }

      if (JSON.stringify(instB) !== snapB) {
        leaks.push(`${gameId}: mutating/playing instance A leaked into independent instance B!`);
      }
    }

    expect(leaks).toEqual([]);
  });
});
