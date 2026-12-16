import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GIN_RUMMY_SETTINGS,
  GIN_BONUS_POINTS,
  GIN_UNDERCUT_BONUS,
  applyGinRummyAction,
  countAllGinCards,
  createInitialGinRummyState,
  evaluateGinHand,
  getNextGinRummyBotAction,
  getPendingGinRummyBotPlayerId,
  type GinCard,
  type GinCreatePlayerInput,
  type GinRank,
  type GinSuit,
} from '../ginrummy/index.js';

const TWO_HUMANS: GinCreatePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'peach', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'bunny', isBot: false },
];

const TWO_BOTS: GinCreatePlayerInput[] = [
  { id: 'bot-a', name: 'Bot Gin A', avatarId: 'peach', isBot: true },
  { id: 'bot-b', name: 'Bot Gin B', avatarId: 'bunny', isBot: true },
];

function card(suit: GinSuit, rank: GinRank): GinCard {
  const code = suit === 'spades' ? 'S' : suit === 'hearts' ? 'H' : suit === 'diamonds' ? 'D' : 'C';
  return { id: `${code}-${rank}`, suit, rank };
}

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Gin Rummy 10-Card Engine, Optimal Meld Solver & Bot', () => {
  it('solves overlapping Set vs Run partitions strictly minimizing deadwood points', () => {
    // 7♥ overlaps between Set (7♠ 7♣ 7♥ = 21pts) and Run (7♥ 8♥ 9♥ = 24pts)!
    // Optimal partition MUST pick Run (7♥ 8♥ 9♥ = 24pts) leaving 7♠ + 7♣ (14pts) vs Set (21pts) leaving 8♥ + 9♥ (17pts)!
    // Add a clean Set of Kings (K♠ K♥ K♦ = 30pts) + 2♣ + 3♦ => 10 cards total!
    const overlappingHand: GinCard[] = [
      card('hearts', 7),
      card('hearts', 8),
      card('hearts', 9),
      card('spades', 7),
      card('clubs', 7),
      card('spades', 13),
      card('hearts', 13),
      card('diamonds', 13),
      card('clubs', 2),
      card('diamonds', 3),
    ];

    const ev = evaluateGinHand(overlappingHand);
    // Run 7-8-9♥ (24) + Set K (30) = 54 saved -> deadwood = 7+7+2+3 = 19 (strictly beats Set 7s -> 8+9+2+3 = 22!)
    expect(ev.deadwoodPoints).toBe(19);
    expect(ev.melds).toHaveLength(2);
    expect(ev.melds.some((m) => m.kind === 'run')).toBe(true);
    expect(ev.melds.some((m) => m.kind === 'set')).toBe(true);

    // Perfect 10-card Gin hand (0 deadwood): 3-card set + 3-card run + 4-card run
    const ginHand: GinCard[] = [
      card('spades', 1),
      card('hearts', 1),
      card('clubs', 1),
      card('diamonds', 4),
      card('diamonds', 5),
      card('diamonds', 6),
      card('hearts', 10),
      card('hearts', 11),
      card('hearts', 12),
      card('hearts', 13),
    ];
    const ginEv = evaluateGinHand(ginHand);
    expect(ginEv.deadwoodPoints).toBe(0);
    expect(ginEv.isGin).toBe(true);
    expect(ginEv.canKnock).toBe(true);
  });

  it('enforces draw->discard turn flow, anti-bounce discard guard, and wrong-turn guard', () => {
    const rng = createSeededRng(55);
    const state = createInitialGinRummyState(TWO_HUMANS, undefined, rng);
    expect(state.settings).toEqual(DEFAULT_GIN_RUMMY_SETTINGS);
    expect(countAllGinCards(state)).toBe(52);
    expect(state.players[0].hand).toHaveLength(10);
    expect(state.players[1].hand).toHaveLength(10);
    expect(state.discardPile).toHaveLength(1);
    expect(state.stock).toHaveLength(31);

    // Wrong-turn guard
    expect(applyGinRummyAction(state, { type: 'DRAW_STOCK', playerId: 'p2' }).ok).toBe(false);

    // Cannot discard before drawing
    expect(
      applyGinRummyAction(state, {
        type: 'DISCARD_CARD',
        playerId: 'p1',
        cardId: state.players[0].hand[0].id,
      }).ok
    ).toBe(false);

    // Draw top discard -> cannot immediately re-discard the exact same card!
    const topDiscardId = state.discardPile[0].id;
    const drewDiscard = applyGinRummyAction(state, { type: 'DRAW_DISCARD', playerId: 'p1' });
    expect(drewDiscard.ok).toBe(true);
    expect(drewDiscard.state.turnStage).toBe('discard');
    expect(drewDiscard.state.players[0].hand).toHaveLength(11);

    const bounceAttempt = applyGinRummyAction(drewDiscard.state, {
      type: 'DISCARD_CARD',
      playerId: 'p1',
      cardId: topDiscardId,
    });
    expect(bounceAttempt.ok).toBe(false);

    // Discard another card -> switches cleanly to p2 draw stage
    const otherCard = drewDiscard.state.players[0].hand.find((c) => c.id !== topDiscardId)!;
    const discarded = applyGinRummyAction(drewDiscard.state, {
      type: 'DISCARD_CARD',
      playerId: 'p1',
      cardId: otherCard.id,
    });
    expect(discarded.ok).toBe(true);
    expect(discarded.state.currentPlayerIndex).toBe(1);
    expect(discarded.state.turnStage).toBe('draw');
    expect(countAllGinCards(discarded.state)).toBe(52);
  });

  it('awards exact +25 Gin bonus and +25 Undercut reversal bonus cleanly', () => {
    const base = createInitialGinRummyState(TWO_HUMANS, undefined, createSeededRng(77));

    // 1. GIN test (0 deadwood + 1 discard = 11 cards in discard stage)
    const ginHand11: GinCard[] = [
      card('spades', 2),
      card('hearts', 2),
      card('clubs', 2),
      card('diamonds', 4),
      card('diamonds', 5),
      card('diamonds', 6),
      card('spades', 10),
      card('spades', 11),
      card('spades', 12),
      card('spades', 13),
      card('clubs', 9), // discard this -> 0 deadwood GIN!
    ];
    // Defender has 35 deadwood points
    const defHand: GinCard[] = [
      card('hearts', 1),
      card('clubs', 3),
      card('diamonds', 7),
      card('spades', 8),
      card('hearts', 9),
      card('clubs', 4),
      card('diamonds', 2),
      card('spades', 1),
      card('hearts', 3),
      card('clubs', 5), // sum = 1+3+7+8+9+4+2+1+3+5 = 43 (no melds)
    ];

    const ginReady = {
      ...base,
      turnStage: 'discard' as const,
      players: [
        { ...base.players[0], hand: ginHand11 },
        { ...base.players[1], hand: defHand },
      ],
    };

    const ginRes = applyGinRummyAction(ginReady, {
      type: 'KNOCK',
      playerId: 'p1',
      discardCardId: 'C-9',
    });
    expect(ginRes.ok).toBe(true);
    expect(ginRes.state.phase).toBe('game_over');
    expect(ginRes.state.showdown?.outcome).toBe('gin');
    expect(ginRes.state.winnerId).toBe('p1');
    const defDeadwood = evaluateGinHand(defHand).deadwoodPoints;
    expect(ginRes.state.showdown?.pointsAwarded).toBe(defDeadwood + GIN_BONUS_POINTS);

    // 2. UNDERCUT test: Knocker knocks with 7 deadwood, Defender has only 4 deadwood -> Defender wins (7-4)+25 = 28!
    const knockHand11: GinCard[] = [
      card('spades', 2),
      card('hearts', 2),
      card('clubs', 2),
      card('diamonds', 4),
      card('diamonds', 5),
      card('diamonds', 6),
      card('spades', 10),
      card('spades', 11),
      card('spades', 12),
      card('hearts', 7), // 7 deadwood
      card('clubs', 13), // discard K♣
    ];
    const undercutDefHand: GinCard[] = [
      card('hearts', 4),
      card('spades', 4),
      card('clubs', 4),
      card('hearts', 8),
      card('hearts', 9),
      card('hearts', 10),
      card('clubs', 8),
      card('clubs', 9),
      card('clubs', 10),
      card('diamonds', 4 === 4 ? 3 : 3), // Wait: 3♦ = 3 deadwood!
    ];

    const undercutReady = {
      ...base,
      turnStage: 'discard' as const,
      players: [
        { ...base.players[0], hand: knockHand11 },
        { ...base.players[1], hand: undercutDefHand },
      ],
    };

    const undercutRes = applyGinRummyAction(undercutReady, {
      type: 'KNOCK',
      playerId: 'p1',
      discardCardId: 'C-13',
    });
    expect(undercutRes.ok).toBe(true);
    expect(undercutRes.state.phase).toBe('game_over');
    expect(undercutRes.state.showdown?.outcome).toBe('undercut');
    expect(undercutRes.state.winnerId).toBe('p2');
    expect(undercutRes.state.showdown?.pointsAwarded).toBe(7 - 3 + GIN_UNDERCUT_BONUS);
  });

  it('completes 6 full Bot-vs-Bot Gin Rummy hands cleanly with exact O(1) parity & REMATCH', () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const rng = createSeededRng(seed * 733);
      let state = createInitialGinRummyState(TWO_BOTS, undefined, rng);
      let steps = 0;

      while (state.phase === 'playing' && steps < 90) {
        const pending = getPendingGinRummyBotPlayerId(state);
        expect(pending).toBe(state.players[state.currentPlayerIndex].id);

        const action = getNextGinRummyBotAction(state);
        expect(action).not.toBeNull();
        const res = applyGinRummyAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        expect(countAllGinCards(state)).toBe(52);
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(getPendingGinRummyBotPlayerId(state)).toBeNull();
      expect(state.showdown).not.toBeNull();

      const rematch = applyGinRummyAction(state, { type: 'REMATCH', playerId: 'bot-a' }, rng);
      expect(rematch.ok).toBe(true);
      expect(rematch.state.phase).toBe('playing');
      expect(rematch.state.roundNumber).toBe(2);
      expect(rematch.state.currentPlayerIndex).toBe(1);
      expect(countAllGinCards(rematch.state)).toBe(52);
    }
  });
});
