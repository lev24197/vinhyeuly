import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BAITAN_SETTINGS,
  applyBaiTanAction,
  canAttackBaiTanWithCard,
  canDefendBaiTanCard,
  createInitialBaiTanState,
  getBaiTanCardSuit,
  getNextBaiTanBotAction,
  makeBaiTanCardId,
  type BaiTanPlayerInput,
  type BaiTanRngProvider,
  type BaiTanState,
} from '../index.js';

function createSeededRng(seed = 5150, startTime = 1700000000000): BaiTanRngProvider {
  let s = seed >>> 0;
  let tick = startTime;
  return {
    nextFloat: () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    now: () => {
      tick += 100;
      return tick;
    },
  };
}

const RANK_MAP: Record<string, number> = {
  '2': 0,
  '3': 1,
  '4': 2,
  '5': 3,
  '6': 4,
  '7': 5,
  '8': 6,
  '9': 7,
  '10': 8,
  J: 9,
  Q: 10,
  K: 11,
  A: 12,
};
const SUIT_MAP: Record<string, number> = {
  '♠': 0,
  '♣': 1,
  '♦': 2,
  '♥': 3,
};

function c(label: string): number {
  const suit = SUIT_MAP[label.slice(-1)];
  const rank = RANK_MAP[label.slice(0, -1)];
  if (rank === undefined || suit === undefined) {
    throw new Error(`Invalid card shorthand: ${label}`);
  }
  return makeBaiTanCardId(rank, suit);
}

function assert52CardConservation(state: BaiTanState): void {
  const all: number[] = [...state.deck, ...state.discardPile];
  for (const p of state.players) all.push(...p.hand);
  for (const pair of state.tablePairs) {
    all.push(pair.attackCard);
    if (pair.defenseCard !== null) all.push(pair.defenseCard);
  }
  expect(all).toHaveLength(52);
  expect(new Set(all).size).toBe(52);
}

const fourBots: BaiTanPlayerInput[] = [
  { id: 'b1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
  { id: 'b3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
  { id: 'b4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
];

const twoHumans: BaiTanPlayerInput[] = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

describe('Bài Tấn — 8-Card Deal, Trump Suit & Attack/Defend Rules', () => {
  it('deals 8 cards per player, flips bottom deck card as Trump, and conserves all 52 cards', () => {
    const state = createInitialBaiTanState(fourBots, DEFAULT_BAITAN_SETTINGS, createSeededRng(12));
    expect(state.phase).toBe('attacking');
    for (const p of state.players) {
      expect(p.hand).toHaveLength(8);
    }
    expect(state.deck).toHaveLength(20); // 52 - 32
    expect(state.trumpCardId).toBe(state.deck[0]);
    expect(state.trumpSuit).toBe(getBaiTanCardSuit(state.trumpCardId));
    assert52CardConservation(state);
  });

  it('validates same-suit higher rank, trump defense, illegal defenses, and matching-rank follow-up attacks', () => {
    const trumpHearts = 3; // ♥
    // Same suit higher rank -> valid
    expect(canDefendBaiTanCard(c('9♠'), c('7♠'), trumpHearts)).toBe(true);
    // Same suit lower rank -> invalid
    expect(canDefendBaiTanCard(c('5♠'), c('7♠'), trumpHearts)).toBe(false);
    // Different non-trump suit -> invalid
    expect(canDefendBaiTanCard(c('A♣'), c('7♠'), trumpHearts)).toBe(false);
    // Any trump beats non-trump -> valid
    expect(canDefendBaiTanCard(c('2♥'), c('A♠'), trumpHearts)).toBe(true);
    // Trump vs Trump requires strictly higher rank
    expect(canDefendBaiTanCard(c('8♥'), c('6♥'), trumpHearts)).toBe(true);
    expect(canDefendBaiTanCard(c('4♥'), c('6♥'), trumpHearts)).toBe(false);

    // Matching-rank follow-up attack check
    const pairs = [{ attackCard: c('7♠'), defenseCard: c('9♠') }];
    expect(canAttackBaiTanWithCard(c('7♦'), pairs, 5)).toBe(true); // matches attack rank 7
    expect(canAttackBaiTanWithCard(c('9♣'), pairs, 5)).toBe(true); // matches defense rank 9
    expect(canAttackBaiTanWithCard(c('10♠'), pairs, 5)).toBe(false); // non-matching rank
  });
});

describe('Bài Tấn — END_BOUT Refill, TAKE_CARDS (Ôm Bài) & Empty-Deck Victory', () => {
  it('chains matching-rank attack, refills hands to 8 on END_BOUT, and swaps attacker', () => {
    const rng = createSeededRng(21);
    const base = createInitialBaiTanState(twoHumans, DEFAULT_BAITAN_SETTINGS, rng);
    const trumpHearts = 3;

    // Build custom state with exact 52 cards conserved
    const vinhHand = [c('6♠'), c('6♦'), c('8♣'), c('10♠'), c('J♦'), c('Q♣'), c('K♠'), c('A♣')];
    const lyHand = [c('8♠'), c('2♥'), c('4♣'), c('5♦'), c('7♣'), c('9♦'), c('J♣'), c('Q♦')];
    const used = new Set([...vinhHand, ...lyHand]);
    const deck = Array.from({ length: 52 }, (_, i) => i).filter((id) => !used.has(id));
    // Ensure bottom card is ♥ so trumpSuit = 3
    const heartIdx = deck.findIndex((id) => getBaiTanCardSuit(id) === trumpHearts);
    [deck[0], deck[heartIdx]] = [deck[heartIdx], deck[0]];

    let state: BaiTanState = {
      ...base,
      phase: 'attacking',
      attackerIndex: 0,
      defenderIndex: 1,
      trumpSuit: trumpHearts,
      trumpCardId: deck[0],
      deck,
      discardPile: [],
      tablePairs: [],
      players: [
        { ...base.players[0], hand: vinhHand },
        { ...base.players[1], hand: lyHand },
      ],
    };

    // 1. Vinh attacks 6♠ -> Ly defends 8♠
    let res = applyBaiTanAction(state, { type: 'ATTACK_CARD', playerId: 'vinh', cardId: c('6♠') }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('defending');

    // Illegal defense (4♣ vs 6♠) rejected!
    expect(
      applyBaiTanAction(res.state, { type: 'DEFEND_CARD', playerId: 'ly', cardId: c('4♣') }, rng).ok
    ).toBe(false);

    res = applyBaiTanAction(res.state, { type: 'DEFEND_CARD', playerId: 'ly', cardId: c('8♠') }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('attacking');

    // 2. Non-matching attack 10♠ rejected; matching rank 8♣ accepted!
    expect(
      applyBaiTanAction(res.state, { type: 'ATTACK_CARD', playerId: 'vinh', cardId: c('10♠') }, rng).ok
    ).toBe(false);

    res = applyBaiTanAction(res.state, { type: 'ATTACK_CARD', playerId: 'vinh', cardId: c('8♣') }, rng);
    expect(res.ok).toBe(true);

    // Ly defends 8♣ using Trump 2♥!
    res = applyBaiTanAction(res.state, { type: 'DEFEND_CARD', playerId: 'ly', cardId: c('2♥') }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('attacking');

    // 3. Vinh clicks END_BOUT -> 4 cards to discard, both refill to 8, Ly becomes attacker!
    res = applyBaiTanAction(res.state, { type: 'END_BOUT', playerId: 'vinh' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.tablePairs).toHaveLength(0);
    expect(state.discardPile).toHaveLength(4);
    expect(state.players[0].hand).toHaveLength(8);
    expect(state.players[1].hand).toHaveLength(8);
    expect(state.attackerIndex).toBe(1); // Ly attacks next!
    expect(state.defenderIndex).toBe(0);
    assert52CardConservation(state);
  });

  it('handles TAKE_CARDS (Ôm bài) retaining attacker turn and empty-deck win condition', () => {
    const rng = createSeededRng(33);
    const base = createInitialBaiTanState(twoHumans, DEFAULT_BAITAN_SETTINGS, rng);

    const vinhHand = [c('A♠'), c('K♠')];
    const lyHand = [c('3♣'), c('4♣')];
    const used = new Set([...vinhHand, ...lyHand]);
    const discard = Array.from({ length: 52 }, (_, i) => i).filter((id) => !used.has(id));

    // Empty deck! Vinh attacks A♠ -> Ly takes -> Vinh still has K♠ -> Vinh attacks K♠ -> Vinh wins!
    let state: BaiTanState = {
      ...base,
      phase: 'attacking',
      attackerIndex: 0,
      defenderIndex: 1,
      trumpSuit: 3, // ♥
      deck: [],
      discardPile: discard,
      tablePairs: [],
      players: [
        { ...base.players[0], hand: vinhHand },
        { ...base.players[1], hand: lyHand },
      ],
    };

    let res = applyBaiTanAction(state, { type: 'ATTACK_CARD', playerId: 'vinh', cardId: c('A♠') }, rng);
    expect(res.ok).toBe(true);

    res = applyBaiTanAction(res.state, { type: 'TAKE_CARDS', playerId: 'ly' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.players[1].hand).toContain(c('A♠'));
    expect(res.state.attackerIndex).toBe(0); // Vinh keeps attacking!
    expect(res.state.lastBanner).toBe('😅 ÔM BÀI!');
    assert52CardConservation(res.state);

    // Vinh plays final card K♠ with empty deck -> immediate win!
    res = applyBaiTanAction(res.state, { type: 'ATTACK_CARD', playerId: 'vinh', cardId: c('K♠') }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('round_over');
    expect(res.state.winnerId).toBe('vinh');
    expect(res.state.scores.vinh).toBe(1);
    assert52CardConservation(res.state);
  });
});

describe('Bài Tấn — 25-Game 2–4 Bot Simulation (Zero Stalls & Strict 52-Card Conservation)', () => {
  it('completes 25 full Bot games across 2p, 3p, and 4p with 0 stalls and 52-card conservation', () => {
    for (let game = 1; game <= 25; game++) {
      const playerCount = (game % 3) + 2; // cycles 3p, 4p, 2p
      const players = fourBots.slice(0, playerCount);
      const rng = createSeededRng(game * 6131 + 29);

      let state = createInitialBaiTanState(players, DEFAULT_BAITAN_SETTINGS, rng);
      let steps = 0;
      const MAX_STEPS = 400;

      while (state.phase !== 'round_over' && steps < MAX_STEPS) {
        assert52CardConservation(state);
        const action = getNextBaiTanBotAction(state);
        expect(action, `Bot stalled on game ${game} (${playerCount}p), phase ${state.phase}, step ${steps}`).not.toBeNull();

        const res = applyBaiTanAction(state, action!, rng);
        expect(
          res.ok,
          `Invalid bot action on game ${game}, step ${steps}: ${res.error}`
        ).toBe(true);

        state = res.state;
        steps++;
      }

      expect(state.phase, `Game ${game} (${playerCount}p) did not finish within ${MAX_STEPS} steps`).toBe('round_over');
      expect(state.winnerId).not.toBeNull();
      expect(state.deck).toHaveLength(0);
      expect(getNextBaiTanBotAction(state)).toBeNull();
      assert52CardConservation(state);
    }
  });
});
