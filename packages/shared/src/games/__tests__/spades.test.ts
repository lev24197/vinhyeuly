import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPADES_SETTINGS,
  SPADES_NIL_BONUS,
  applySpadesAction,
  calculateSpadesHandDelta,
  createInitialSpadesState,
  getLegalSpadesCardIds,
  getNextSpadesBotAction,
  getPendingSpadesBotPlayerId,
  makeSpadesCardId,
  type SpadesCard,
  type SpadesCreatePlayerInput,
  type SpadesRank,
  type SpadesSuit,
} from '../spades/index.js';

const TWO_HUMANS: SpadesCreatePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'peach', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'bunny', isBot: false },
];

const TWO_BOTS: SpadesCreatePlayerInput[] = [
  { id: 'bot-1', name: 'Bot Bích 1', avatarId: 'peach', isBot: true },
  { id: 'bot-2', name: 'Bot Bích 2', avatarId: 'bunny', isBot: true },
];

const FOUR_BOTS: SpadesCreatePlayerInput[] = [
  { id: 'b1', name: 'Bot 1', avatarId: 'peach', isBot: true },
  { id: 'b2', name: 'Bot 2', avatarId: 'bunny', isBot: true },
  { id: 'b3', name: 'Bot 3', avatarId: 'cat', isBot: true },
  { id: 'b4', name: 'Bot 4', avatarId: 'bear', isBot: true },
];

function mkCard(suit: SpadesSuit, rank: SpadesRank): SpadesCard {
  return { id: makeSpadesCardId(suit, rank), suit, rank };
}

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Spades 2-4P Bid & Trump Trick-Taking Engine & Bot', () => {
  it('enforces bidding flow, strict follow-suit, Spades-broken lead guard, trump cut, and wrong-turn guard', () => {
    const base = createInitialSpadesState(TWO_HUMANS, undefined, createSeededRng(42));
    expect(base.settings).toEqual(DEFAULT_SPADES_SETTINGS);
    expect(base.phase).toBe('bidding');
    expect(base.players[0].hand).toHaveLength(12);
    expect(base.players[1].hand).toHaveLength(12);

    // Wrong-turn bid guard
    expect(applySpadesAction(base, { type: 'SUBMIT_BID', playerId: 'p2', bid: 4 }).ok).toBe(false);

    // Crafted hands to verify Spades-broken & Trump Cut cleanly
    const staged = {
      ...base,
      players: [
        {
          ...base.players[0],
          hand: [mkCard(2, 14), mkCard(3, 14)], // A♥, A♠
        },
        {
          ...base.players[1],
          hand: [mkCard(0, 9), mkCard(3, 9)], // 9♣, 9♠ (void in Hearts!)
        },
      ],
    };

    const bid1 = applySpadesAction(staged, { type: 'SUBMIT_BID', playerId: 'p1', bid: 1 });
    expect(bid1.ok).toBe(true);
    const bid2 = applySpadesAction(bid1.state, { type: 'SUBMIT_BID', playerId: 'p2', bid: 1 });
    expect(bid2.ok).toBe(true);
    expect(bid2.state.phase).toBe('playing');

    // Cannot lead A♠ before Spades are broken while holding A♥!
    const illegalSpadeLead = applySpadesAction(bid2.state, {
      type: 'PLAY_CARD',
      playerId: 'p1',
      cardId: makeSpadesCardId(3, 14),
    });
    expect(illegalSpadeLead.ok).toBe(false);
    expect(getLegalSpadesCardIds(bid2.state.players[0].hand, [], false)).toEqual([
      makeSpadesCardId(2, 14),
    ]);

    // P1 leads A♥ -> P2 is void in Hearts and cuts with 9♠ (TRUMP CUT!) -> P2 wins trick & breaks Spades!
    const leadHeart = applySpadesAction(bid2.state, {
      type: 'PLAY_CARD',
      playerId: 'p1',
      cardId: makeSpadesCardId(2, 14),
    });
    expect(leadHeart.ok).toBe(true);

    const trumpCut = applySpadesAction(leadHeart.state, {
      type: 'PLAY_CARD',
      playerId: 'p2',
      cardId: makeSpadesCardId(3, 9),
    });
    expect(trumpCut.ok).toBe(true);
    expect(trumpCut.state.spadesBroken).toBe(true);
    expect(trumpCut.state.lastCompletedTrick?.winnerId).toBe('p2');
    expect(trumpCut.state.lastCompletedTrick?.wasTrumpCut).toBe(true);
    expect(trumpCut.state.lastCallout).toBe('trump_cut');
  });

  it('scores Bid-made (+overtricks), Bid-set (-bid*10), and NIL (+50 / -50) accurately', () => {
    expect(calculateSpadesHandDelta(5, 5)).toEqual({ delta: 50, outcome: 'bid_made' });
    expect(calculateSpadesHandDelta(5, 7)).toEqual({ delta: 52, outcome: 'bid_made' });
    expect(calculateSpadesHandDelta(5, 4)).toEqual({ delta: -50, outcome: 'bid_set' });
    expect(calculateSpadesHandDelta(0, 0)).toEqual({
      delta: SPADES_NIL_BONUS,
      outcome: 'nil_success',
    });
    expect(calculateSpadesHandDelta(0, 1)).toEqual({
      delta: -SPADES_NIL_BONUS,
      outcome: 'nil_fail',
    });
  });

  it('handles NEXT_HAND progression and REMATCH cleanly after hand completion', () => {
    const rng = createSeededRng(77);
    const base = createInitialSpadesState(TWO_HUMANS, { targetScore: 200, maxHands: 2 }, rng);

    // 1-trick mini hand to verify NIL +50 -> hand_over -> NEXT_HAND -> game_over -> REMATCH
    const oneTrick = {
      ...base,
      phase: 'playing' as const,
      tricksPerHand: 1,
      spadesBroken: true,
      players: [
        { ...base.players[0], bid: 0, tricksWon: 0, hand: [mkCard(0, 9)] }, // P1 bids NIL, plays 9♣
        { ...base.players[1], bid: 1, tricksWon: 0, hand: [mkCard(0, 14)] }, // P2 bids 1, plays A♣
      ],
    };

    const p1Play = applySpadesAction(oneTrick, {
      type: 'PLAY_CARD',
      playerId: 'p1',
      cardId: makeSpadesCardId(0, 9),
    });
    expect(p1Play.ok).toBe(true);

    const p2Play = applySpadesAction(p1Play.state, {
      type: 'PLAY_CARD',
      playerId: 'p2',
      cardId: makeSpadesCardId(0, 14),
    });
    expect(p2Play.ok).toBe(true);
    expect(p2Play.state.phase).toBe('hand_over');
    expect(p2Play.state.players[0].score).toBe(50); // NIL success +50!
    expect(p2Play.state.players[1].score).toBe(10); // Bid 1 made +10!
    expect(p2Play.state.lastCallout).toBe('nil_success');

    // NEXT_HAND deals fresh 12-card Hand 2 and rotates starter to p2
    const hand2 = applySpadesAction(p2Play.state, { type: 'NEXT_HAND', playerId: 'p1' }, rng);
    expect(hand2.ok).toBe(true);
    expect(hand2.state.phase).toBe('bidding');
    expect(hand2.state.handNumber).toBe(2);
    expect(hand2.state.currentPlayerIndex).toBe(1);
    expect(hand2.state.players[0].hand).toHaveLength(12);

    // REMATCH resets scores to 0 and increments roundNumber
    const rematch = applySpadesAction(hand2.state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('bidding');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.players[0].score).toBe(0);
  });

  it('completes 6 full Bot-vs-Bot 2P and 4P Spades matches cleanly with exact O(1) parity', () => {
    const configs = [
      { roster: TWO_BOTS, seed: 11 },
      { roster: TWO_BOTS, seed: 22 },
      { roster: TWO_BOTS, seed: 33 },
      { roster: FOUR_BOTS, seed: 44 },
      { roster: FOUR_BOTS, seed: 55 },
      { roster: FOUR_BOTS, seed: 66 },
    ];

    for (const cfg of configs) {
      const rng = createSeededRng(cfg.seed * 199);
      let state = createInitialSpadesState(cfg.roster, undefined, rng);
      let steps = 0;

      while (state.phase !== 'game_over' && steps < 180) {
        const pending = getPendingSpadesBotPlayerId(state);
        expect(pending).not.toBeNull();

        const action = getNextSpadesBotAction(state);
        expect(action).not.toBeNull();
        const res = applySpadesAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(getPendingSpadesBotPlayerId(state)).toBeNull();
      expect(steps).toBeLessThan(180);
    }
  });
});
