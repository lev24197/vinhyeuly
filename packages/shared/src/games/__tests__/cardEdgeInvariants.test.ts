import { describe, expect, it } from 'vitest';
import {
  COUPLE_GAMES,
  applyGameAction,
  createGameState,
  getGameBotAction,
  getPendingBotPlayerId,
  isGameOver,
  type CreatePlayerInput,
  type GameId,
  type RngProvider,
} from '../../index.js';

const CARD_GAME_IDS: GameId[] = COUPLE_GAMES.filter((g) => g.category === 'card').map(
  (g) => g.id,
);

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
  { id: 'bot_1', name: 'Bot Hồng', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot_2', name: 'Bot Xanh', avatarId: 'cat', color: '#8B5CF6', isBot: true },
];

function findNonFiniteNumbers(
  value: unknown,
  path: string,
  ancestors = new Set<object>(),
  out: string[] = [],
): string[] {
  if (value === null || value === undefined) return out;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      out.push(`${path}=${String(value)}`);
    }
    return out;
  }
  if (typeof value !== 'object') return out;
  const obj = value as object;
  if (ancestors.has(obj)) return out;
  ancestors.add(obj);
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      findNonFiniteNumbers(obj[i], `${path}[${i}]`, ancestors, out);
      if (out.length >= 10) break;
    }
  } else {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      findNonFiniteNumbers(v, `${path}.${k}`, ancestors, out);
      if (out.length >= 10) break;
    }
  }
  ancestors.delete(obj);
  return out;
}

function cardElementToKey(card: unknown): string | null {
  if (typeof card === 'number') return `n:${card}`;
  if (typeof card === 'string') return `s:${card}`;
  if (card && typeof card === 'object') {
    const obj = card as Record<string, unknown>;
    if (typeof obj.id === 'string' || typeof obj.id === 'number') {
      return `id:${String(obj.id)}`;
    }
    if (obj.rank !== undefined && obj.suit !== undefined) {
      return `rs:${String(obj.rank)}_${String(obj.suit)}`;
    }
  }
  return null;
}

/**
 * Extracts per-player hand card keys across all 21 card game state schemas.
 */
function extractAllHandsSnapshot(state: unknown): Array<{ owner: string; keys: string[] }> {
  const result: Array<{ owner: string; keys: string[] }> = [];
  if (!state || typeof state !== 'object') return result;
  const rec = state as Record<string, unknown>;
  const players = rec.players;
  if (!Array.isArray(players)) return result;

  for (let i = 0; i < players.length; i += 1) {
    const p = players[i] as Record<string, unknown> | null;
    if (!p || typeof p !== 'object') continue;
    const pid = typeof p.id === 'string' ? p.id : `p${i}`;

    for (const field of ['hand', 'cards', 'pegHand'] as const) {
      const arr = p[field];
      if (!Array.isArray(arr)) continue;
      const keys: string[] = [];
      for (const item of arr) {
        const key = cardElementToKey(item);
        if (key !== null) keys.push(key);
      }
      result.push({ owner: `${pid}.${field}`, keys });
    }

    // Blackjack multi-hand support (players[].hands[].cards)
    if (Array.isArray(p.hands)) {
      for (let h = 0; h < p.hands.length; h += 1) {
        const sub = p.hands[h] as Record<string, unknown> | null;
        if (sub && Array.isArray(sub.cards)) {
          const keys: string[] = [];
          for (const item of sub.cards) {
            const key = cardElementToKey(item);
            if (key !== null) keys.push(key);
          }
          result.push({ owner: `${pid}.hands[${h}]`, keys });
        }
      }
    }
  }
  return result;
}

describe('Permanent 21-Card Game Edge-Case & Deck Integrity CI Suite', () => {
  it('covers all 21 category=card games dynamically from COUPLE_GAMES', () => {
    expect(CARD_GAME_IDS).toHaveLength(21);
    expect(new Set(CARD_GAME_IDS).size).toBe(21);
  });

  it('rejects unknown playerId & out-of-turn actors without throwing or corrupting hands across all 21 card games', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < CARD_GAME_IDS.length; idx += 1) {
      const gameId = CARD_GAME_IDS[idx];
      const rng = createSeededRng(100 + idx * 13);
      const state = createGameState(gameId, BOT_VS_BOT, undefined, rng);
      const beforeJson = JSON.stringify(state);
      const handsBefore = JSON.stringify(extractAllHandsSnapshot(state));

      const realBotAction = getGameBotAction(gameId, state);
      const unknownActions: unknown[] = [
        ...(realBotAction
          ? [{ ...(realBotAction as unknown as Record<string, unknown>), playerId: 'ghost_intruder_999' }]
          : []),
        { type: 'PLAY_CARDS', playerId: 'ghost_intruder_999', cardIds: [0] },
        { type: 'PLAY_CARD', playerId: 'ghost_intruder_999', cardId: '0' },
        { type: 'PASS_TURN', playerId: 'ghost_intruder_999' },
        { type: 'FOLD', playerId: 'ghost_intruder_999' },
        { type: 'HIT', playerId: 'ghost_intruder_999' },
        { type: 'STAND', playerId: 'ghost_intruder_999' },
      ];

      for (const badAct of unknownActions) {
        try {
          const res = applyGameAction(gameId, state, badAct as never, rng);
          if (res.ok) {
            failures.push(
              `${gameId}: accepted unknown playerId for action ${JSON.stringify(badAct)}`,
            );
          }
          if (JSON.stringify(extractAllHandsSnapshot(res.state)) !== handsBefore) {
            failures.push(`${gameId}: unknown playerId mutated hands`);
          }
          if (JSON.stringify(state) !== beforeJson) {
            failures.push(`${gameId}: unknown playerId mutated input state in place`);
          }
        } catch (err) {
          failures.push(
            `${gameId}: threw on unknown playerId (${err instanceof Error ? err.message : String(err)})`,
          );
        }
      }

      // Out-of-turn test: swap realBotAction's playerId to the inactive opponent
      if (realBotAction && typeof realBotAction.playerId === 'string') {
        const otherPlayerId = realBotAction.playerId === 'bot_1' ? 'bot_2' : 'bot_1';
        const swappedAction = {
          ...(realBotAction as unknown as Record<string, unknown>),
          playerId: otherPlayerId,
        };
        try {
          const res = applyGameAction(gameId, state, swappedAction as never, rng);
          const nonFinite = findNonFiniteNumbers(res.state, `${gameId}[out_of_turn]`);
          if (nonFinite.length > 0) {
            failures.push(...nonFinite);
          }
          // If action was rejected, hands must stay completely intact
          if (!res.ok && JSON.stringify(extractAllHandsSnapshot(res.state)) !== handsBefore) {
            failures.push(`${gameId}: rejected out-of-turn action still mutated hands`);
          }
        } catch (err) {
          failures.push(
            `${gameId}: threw on out-of-turn action (${err instanceof Error ? err.message : String(err)})`,
          );
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it('survives bogus card IDs, duplicate owned-card arrays, NaN/negative bets, and empty/malformed payloads across all 21 card games', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < CARD_GAME_IDS.length; idx += 1) {
      const gameId = CARD_GAME_IDS[idx];
      const rng = createSeededRng(300 + idx * 17);
      const state = createGameState(gameId, BOT_VS_BOT, undefined, rng);
      const handsBefore = JSON.stringify(extractAllHandsSnapshot(state));
      const realBotAction = getGameBotAction(gameId, state);
      const activeId =
        (realBotAction && typeof realBotAction.playerId === 'string'
          ? realBotAction.playerId
          : getPendingBotPlayerId(gameId, state)) ?? 'bot_1';

      // Grab an ACTUAL owned card from active player's hand to test sneaky duplicate-owned-card exploits!
      const stateRec = state as unknown as Record<string, unknown>;
      const playersArr = Array.isArray(stateRec.players) ? stateRec.players : [];
      const activeObj = playersArr.find(
        (p) => p && typeof p === 'object' && (p as Record<string, unknown>).id === activeId,
      ) as Record<string, unknown> | undefined;
      const rawHand =
        (Array.isArray(activeObj?.hand) ? activeObj?.hand : null) ??
        (Array.isArray(activeObj?.cards) ? activeObj?.cards : null) ??
        [];
      const firstCard = rawHand[0];
      const firstCardId =
        typeof firstCard === 'number' || typeof firstCard === 'string'
          ? firstCard
          : firstCard && typeof firstCard === 'object'
            ? (firstCard as Record<string, unknown>).id
            : 0;

      const malformedPayloads: unknown[] = [
        {},
        { type: 'COMPLETELY_BOGUS_ACTION', playerId: activeId },
        { type: 'PLAY_CARDS', playerId: activeId, cardIds: [] },
        { type: 'PLAY_CARDS', playerId: activeId, cardIds: [9999, -5, Number.NaN] },
        { type: 'PLAY_CARDS', playerId: activeId, cardIds: [firstCardId, firstCardId] },
        { type: 'PLAY_CARD', playerId: activeId, cardId: 'BOGUS_CARD_XYZ' },
        { type: 'PLAY_CARD', playerId: activeId, cardId: -999 },
        { type: 'PLAY_CARD', playerId: activeId, cardId: Number.NaN },
        { type: 'play_card', playerId: activeId, cardId: 'BOGUS_CARD_XYZ' },
        { type: 'ATTACK_CARD', playerId: activeId, cardId: -999 },
        { type: 'DEFEND_CARD', playerId: activeId, cardId: -999 },
        { type: 'DISCARD_CARD', playerId: activeId, cardId: 'NO_SUCH_CARD' },
        { type: 'DISCARD_TO_CRIB', playerId: activeId, cardIds: [firstCardId, firstCardId] },
        { type: 'PLAY_PEG_CARD', playerId: activeId, cardId: 'NO_SUCH_CARD' },
        { type: 'PLACE_BET', playerId: activeId, amount: Number.NaN },
        { type: 'PLACE_BET', playerId: activeId, amount: -5000 },
        { type: 'PLACE_BET', playerId: activeId, amount: Number.POSITIVE_INFINITY },
        { type: 'place_bet', playerId: activeId, amount: Number.NaN },
        { type: 'place_bet', playerId: activeId, amount: -500 },
        { type: 'place_bet', playerId: activeId, amount: Number.POSITIVE_INFINITY },
        { type: 'RAISE', playerId: activeId, amount: Number.NaN },
        { type: 'RAISE', playerId: activeId, amount: -100 },
        { type: 'RAISE', playerId: activeId, amount: Number.POSITIVE_INFINITY },
        { type: 'SUBMIT_BID', playerId: activeId, bid: -99 },
        { type: 'SUBMIT_BID', playerId: activeId, bid: Number.NaN },
        { type: 'ARRANGE_HAND', playerId: activeId, cards: [firstCardId, firstCardId, firstCardId] },
        { type: 'REPORT_PROGRESS', playerId: activeId, score: Number.NaN, foundationCount: -5, moves: -1 },
        { type: 'REPORT_PROGRESS', playerId: activeId, score: Number.POSITIVE_INFINITY, foundationCount: 10, moves: 5 },
        { type: 'FINISH_SOLITAIRE', playerId: activeId, score: Number.NaN, foundationCount: 0, moves: 0 },
      ];

      for (const payload of malformedPayloads) {
        try {
          const res = applyGameAction(gameId, state, payload as never, rng);
          const nonFinite = findNonFiniteNumbers(res.state, `${gameId}[malformed]`);
          if (nonFinite.length > 0) {
            failures.push(`${gameId}: non-finite leak on ${JSON.stringify(payload)} -> ${nonFinite.join(', ')}`);
          }
          if (!res.ok && JSON.stringify(extractAllHandsSnapshot(res.state)) !== handsBefore) {
            failures.push(`${gameId}: rejected malformed payload corrupted hands: ${JSON.stringify(payload)}`);
          }
          if (res.ok) {
            failures.push(`${gameId}: unexpectedly ACCEPTED bogus payload: ${JSON.stringify(payload)}`);
          }
        } catch (err) {
          failures.push(
            `${gameId}: threw on ${JSON.stringify(payload)} -> ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it('maintains duplicate-free hands (per-hand and cross-player), finite scores/chips across 25+ bot steps, and clean instance isolation across all 21 card games', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < CARD_GAME_IDS.length; idx += 1) {
      const gameId = CARD_GAME_IDS[idx];
      const rngA = createSeededRng(700 + idx * 23);
      const rngB = createSeededRng(700 + idx * 23);

      let stateA = createGameState(gameId, BOT_VS_BOT, undefined, rngA);
      const stateB = createGameState(gameId, BOT_VS_BOT, undefined, rngB);
      const baselineBJson = JSON.stringify(stateB);

      const checkIntegrity = (st: unknown, stepLabel: string) => {
        const nonFinite = findNonFiniteNumbers(st, `${gameId}@${stepLabel}`);
        if (nonFinite.length > 0) {
          failures.push(...nonFinite);
        }
        const hands = extractAllHandsSnapshot(st);
        const crossPlayerSeen = new Map<string, string>();
        // Blackjack deals from a 6-deck casino shoe where identical rank+suit strings legitimately recur across hands
        const isMultiDeckShoe = gameId === 'blackjack';
        for (const h of hands) {
          const uniq = new Set(h.keys);
          if (!isMultiDeckShoe && uniq.size !== h.keys.length) {
            failures.push(
              `${gameId}@${stepLabel}: duplicate card in ${h.owner} (${h.keys.join(',')})`,
            );
          }
          // Skip cribbage pegHand vs hand (same player holds both views of their own 4 cards) & multi-deck shoe
          if (isMultiDeckShoe || h.owner.endsWith('.pegHand')) continue;
          for (const k of h.keys) {
            const prevOwner = crossPlayerSeen.get(k);
            if (prevOwner && prevOwner !== h.owner) {
              failures.push(
                `${gameId}@${stepLabel}: card ${k} duplicated across ${prevOwner} and ${h.owner}`,
              );
            } else {
              crossPlayerSeen.set(k, h.owner);
            }
          }
        }
      };

      checkIntegrity(stateA, 'init');

      for (let step = 0; step < 25; step += 1) {
        if (isGameOver(gameId, stateA)) break;
        const pendingId = getPendingBotPlayerId(gameId, stateA);
        const action = getGameBotAction(gameId, stateA);
        if (!action) {
          if (pendingId !== null) {
            failures.push(`${gameId}@step${step}: pendingId=${pendingId} but action=null`);
          }
          break;
        }
        const res = applyGameAction(gameId, stateA, action, rngA);
        if (!res.ok) {
          failures.push(
            `${gameId}@step${step}: bot action rejected (${res.error ?? 'unknown'})`,
          );
          break;
        }
        stateA = res.state;
        checkIntegrity(stateA, `step${step}`);
      }

      // Verify zero shared mutable state leaked into fresh instance B
      if (JSON.stringify(stateB) !== baselineBJson) {
        failures.push(`${gameId}: playing instance A mutated independent instance B!`);
      }
    }

    expect(failures).toEqual([]);
  });
});
