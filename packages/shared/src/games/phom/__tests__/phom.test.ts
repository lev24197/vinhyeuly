import { describe, expect, it } from 'vitest';
import {
  applyPhomAction,
  canDiscardCard,
  canEatCard,
  classifyMeld,
  createInitialPhomState,
  createPhomDeck,
  findBestMelds,
  getCardPoints,
  getNextPhomBotAction,
  isValidMeld,
  makePhomCard,
  type PhomCard,
  type PhomRank,
  type PhomRng,
  type PhomState,
  type PhomSuit,
} from '../index.js';

function createSeededRng(initialSeed = 202501): PhomRng {
  let seed = initialSeed >>> 0;
  let now = 1_700_000_000_000;
  return {
    nextFloat: () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    now: () => {
      now += 100;
      return now;
    },
  };
}

// Helper: c(rank 0=A..12=K, suit 0=♠,1=♣,2=♦,3=♥)
function c(rank: PhomRank, suit: PhomSuit): PhomCard {
  return makePhomCard(rank, suit);
}

const fourBots = [
  { id: 'b1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
  { id: 'b3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
  { id: 'b4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
];

const twoHumans = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

describe('Phỏm Rules — Deck, Melds, Optimal Partition & Eating', () => {
  it('builds a valid 52-card deck with standard Phỏm deadwood point values', () => {
    const deck = createPhomDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((card) => card.id)).size).toBe(52);

    expect(getCardPoints(c(0, 0))).toBe(1); // A = 1
    expect(getCardPoints(c(1, 0))).toBe(2); // 2 = 2
    expect(getCardPoints(c(9, 1))).toBe(10); // 10 = 10
    expect(getCardPoints(c(10, 2))).toBe(11); // J = 11
    expect(getCardPoints(c(11, 3))).toBe(12); // Q = 12
    expect(getCardPoints(c(12, 3))).toBe(13); // K = 13
  });

  it('detects Sáp (sets) and Sảnh đồng chất (runs) accurately', () => {
    // 3-card and 4-card sets
    expect(classifyMeld([c(6, 0), c(6, 1), c(6, 2)])).toBe('set');
    expect(classifyMeld([c(6, 0), c(6, 1), c(6, 2), c(6, 3)])).toBe('set');

    // Runs: A-2-3 valid, J-Q-K valid, 4-card run valid
    expect(classifyMeld([c(0, 3), c(1, 3), c(2, 3)])).toBe('run');
    expect(classifyMeld([c(10, 0), c(11, 0), c(12, 0)])).toBe('run');
    expect(classifyMeld([c(3, 2), c(4, 2), c(5, 2), c(6, 2)])).toBe('run');

    // Invalid melds: Q-K-A wrap, mixed suits, duplicate card, gap
    expect(isValidMeld([c(11, 0), c(12, 0), c(0, 0)])).toBe(false);
    expect(isValidMeld([c(0, 0), c(1, 0), c(2, 1)])).toBe(false);
    expect(isValidMeld([c(5, 0), c(5, 0), c(5, 1)])).toBe(false);
    expect(isValidMeld([c(2, 1), c(4, 1), c(5, 1)])).toBe(false);
    expect(isValidMeld([c(2, 1), c(3, 1)])).toBe(false);
  });

  it('findBestMelds chooses the optimal partition minimizing deadwood points', () => {
    // Card 10♥ (rank 9, suit 3) can belong EITHER to Set [10♠,10♣,10♥] (30 pts)
    // OR to Run [10♥,J♥,Q♥] (10+11+12 = 33 pts).
    // Optimal choice takes the Run [10♥,J♥,Q♥] (saving 33 pts -> deadwood 10♠+10♣ = 20 pts)
    // instead of the Set (saving 30 pts -> deadwood J♥+Q♥ = 23 pts)!
    const hand = [c(9, 0), c(9, 1), c(9, 3), c(10, 3), c(11, 3), c(0, 0)];
    const best = findBestMelds(hand, []);

    expect(best.valid).toBe(true);
    expect(best.melds).toHaveLength(1);
    expect(best.melds[0].kind).toBe('run');
    expect(best.deadwoodPoints).toBe(21); // 10♠ (10) + 10♣ (10) + A♠ (1)

    // Now force 10♠ as an eaten card: solver MUST choose the Set [10♠,10♣,10♥] so 10♠ is used!
    const bestWithEaten = findBestMelds(hand, [c(9, 0).id]);
    expect(bestWithEaten.valid).toBe(true);
    expect(bestWithEaten.melds).toHaveLength(1);
    expect(bestWithEaten.melds[0].kind).toBe('set');
    expect(bestWithEaten.deadwoodPoints).toBe(24); // J♥(11) + Q♥(12) + A♠(1)
  });

  it('canEatCard validates forming a Phỏm while keeping prior eaten cards valid', () => {
    const hand = [c(4, 3), c(5, 3), c(8, 0), c(8, 1), c(12, 2)];

    // 6♥ completes [5♥, 6♥, 7♥] (ranks 4,5,6)
    expect(canEatCard(hand, c(6, 3), [])).toBe(true);
    // 9♦ completes [9♠, 9♣, 9♦] (rank 8)
    expect(canEatCard(hand, c(8, 2), [])).toBe(true);
    // 2♣ cannot form any meld
    expect(canEatCard(hand, c(1, 1), [])).toBe(false);

    // If 9♠ (rank 8, suit 0) was already eaten, trying to eat 8♠ (rank 7, suit 0) with [7♠] in hand
    // can't break the 9s set; test conflict where shared card is needed by previous eaten card:
    const tightHand = [c(6, 0), c(6, 1), c(6, 2), c(7, 2), c(0, 3)]; // eaten = 7♠ (6_0)
    // Eating 9♦ (8_2) would need 7♦ (6_2) which is still free only because [7♠,7♣,7♦] needs 7♦!
    // Without 7♦, 7♠ (eaten) has NO valid meld -> must return false!
    expect(canEatCard(tightHand, c(8, 2), [c(6, 0).id])).toBe(false);
  });
});

describe('Phỏm Engine — Gameplay, Turn 4 Melding/Sending, Móm & Ù', () => {
  it('deals 10 cards to starter (in discarding phase), 9 to others, and remaining to deck', () => {
    const rng = createSeededRng(101);
    const state = createInitialPhomState(fourBots, undefined, rng);

    expect(state.phase).toBe('discarding');
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.players[0].hand).toHaveLength(10);
    expect(state.players[1].hand).toHaveLength(9);
    expect(state.players[2].hand).toHaveLength(9);
    expect(state.players[3].hand).toHaveLength(9);
    expect(state.deck).toHaveLength(15); // 52 - (10 + 9 + 9 + 9) = 15
  });

  it('supports EAT_CARD vs DRAW_CARD and blocks discarding eaten cards or breaking their meld', () => {
    const rng = createSeededRng(202);
    let state = createInitialPhomState(twoHumans, undefined, rng);

    // Construct deterministic hands so Vinh discards 6♥ and Ly eats it into [4♥,5♥,6♥]
    state.players[0].hand = [
      c(5, 3), // 6♥ to discard
      c(0, 0),
      c(2, 1),
      c(4, 2),
      c(7, 0),
      c(8, 1),
      c(9, 2),
      c(10, 0),
      c(11, 1),
      c(12, 2),
    ];
    state.players[1].hand = [
      c(3, 3), // 4♥
      c(4, 3), // 5♥
      c(0, 1),
      c(1, 2),
      c(6, 0),
      c(7, 1),
      c(9, 0),
      c(11, 2),
      c(12, 0),
    ];

    const discardRes = applyPhomAction(
      state,
      { type: 'DISCARD_CARD', playerId: 'vinh', cardId: c(5, 3).id },
      rng
    );
    expect(discardRes.ok).toBe(true);
    state = discardRes.state;
    expect(state.phase).toBe('draw_or_eat');
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.lastDiscard?.card.id).toBe(c(5, 3).id);

    const eatRes = applyPhomAction(state, { type: 'EAT_CARD', playerId: 'ly' }, rng);
    expect(eatRes.ok).toBe(true);
    state = eatRes.state;
    expect(state.phase).toBe('discarding');
    expect(state.players[1].eatenCardIds).toContain(c(5, 3).id);
    expect(state.lastEvent).toContain('ĂN BÀI');
    expect(state.players[0].discards).toHaveLength(0); // moved from Vinh's discard pile
    expect(state.players[0].turnsCompleted).toBe(1); // turn counter preserved!

    // Ly cannot discard the eaten 6♥ or the 4♥ needed to keep [4♥,5♥,6♥]
    expect(canDiscardCard(state.players[1].hand, c(5, 3).id, state.players[1].eatenCardIds)).toBe(false);
    expect(canDiscardCard(state.players[1].hand, c(3, 3).id, state.players[1].eatenCardIds)).toBe(false);

    const illegalDiscard = applyPhomAction(
      state,
      { type: 'DISCARD_CARD', playerId: 'ly', cardId: c(5, 3).id },
      rng
    );
    expect(illegalDiscard.ok).toBe(false);

    // Ly CAN discard K♠ (12_0)
    const validDiscard = applyPhomAction(
      state,
      { type: 'DISCARD_CARD', playerId: 'ly', cardId: c(12, 0).id },
      rng
    );
    expect(validDiscard.ok).toBe(true);
    expect(validDiscard.state.phase).toBe('draw_or_eat');
    expect(validDiscard.state.currentPlayerIndex).toBe(0);

    // Vinh draws from deck
    const deckBefore = validDiscard.state.deck.length;
    const drawRes = applyPhomAction(validDiscard.state, { type: 'DRAW_CARD', playerId: 'vinh' }, rng);
    expect(drawRes.ok).toBe(true);
    expect(drawRes.state.deck.length).toBe(deckBefore - 1);
    expect(drawRes.state.phase).toBe('discarding');
  });

  it('supports Turn 4 Hạ Phỏm, Gửi Bài (SEND_CARD), Móm ranking, and cumulative scores', () => {
    const rng = createSeededRng(303);
    const base = createInitialPhomState(
      [
        { id: 'p1', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
        { id: 'p2', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
        { id: 'p3', name: 'An', avatarId: 'cat', color: '#2563EB', isBot: false },
      ],
      undefined,
      rng
    );

    // Jump right to Turn 4 (turnsCompleted = 3 for all 3 players)
    // p1 has meld [4♥,5♥,6♥] + deadwood [2♠, 3♣, 5♦, 8♠, 9♣, 10♦] (draws 1 card -> 10 cards)
    // p2 has meld [9♠,9♦,9♥] + 7♥ (can SEND 7♥ onto p1's [4♥,5♥,6♥]!) + low deadwood [A♠, 2♣, 3♦, 4♠, 5♣]
    // p3 has NO melds (Móm!) even though deadwood is very low (A♣,A♦,2♥,3♠,4♣,5♠,6♣,7♦,8♦)
    const state: PhomState = {
      ...base,
      phase: 'draw_or_eat',
      currentPlayerIndex: 0,
      deck: [c(11, 0), c(12, 1), c(1, 0)], // 3 cards left for p1, p2, p3 draws
      lastDiscard: null,
      players: [
        {
          ...base.players[0],
          turnsCompleted: 3,
          hand: [c(3, 3), c(4, 3), c(5, 3), c(1, 0), c(2, 1), c(4, 2), c(7, 0), c(8, 1), c(9, 2)],
        },
        {
          ...base.players[1],
          turnsCompleted: 3,
          hand: [c(8, 0), c(8, 2), c(8, 3), c(6, 3), c(0, 0), c(1, 1), c(2, 2), c(3, 0), c(4, 1)],
        },
        {
          ...base.players[2],
          turnsCompleted: 3,
          hand: [c(0, 1), c(0, 2), c(1, 3), c(2, 0), c(3, 1), c(4, 0), c(5, 1), c(6, 2), c(7, 2)],
        },
      ],
    };

    // P1 draws Q♠ (11_0) -> enters 'melding' on Turn 4
    let cur = applyPhomAction(state, { type: 'DRAW_CARD', playerId: 'p1' }, rng).state;
    expect(cur.phase).toBe('melding');

    // P1 lays melds ([4♥,5♥,6♥]) -> transitions to 'discarding'
    cur = applyPhomAction(cur, { type: 'LAY_MELDS', playerId: 'p1' }, rng).state;
    expect(cur.players[0].hasLaidMelds).toBe(true);
    expect(cur.players[0].melds).toHaveLength(1);
    expect(cur.phase).toBe('discarding');

    // P1 discards Q♠ (11_0)
    cur = applyPhomAction(cur, { type: 'DISCARD_CARD', playerId: 'p1', cardId: c(11, 0).id }, rng).state;
    expect(cur.currentPlayerIndex).toBe(1);
    expect(cur.phase).toBe('draw_or_eat');

    // P2 draws K♣ (12_1) -> enters 'melding'
    cur = applyPhomAction(cur, { type: 'DRAW_CARD', playerId: 'p2' }, rng).state;
    expect(cur.phase).toBe('melding');

    // P2 lays melds ([9♠,9♦,9♥]) -> stays in 'melding' because 7♥ (6_3) can be sent to P1's [4♥,5♥,6♥]!
    cur = applyPhomAction(cur, { type: 'LAY_MELDS', playerId: 'p2' }, rng).state;
    expect(cur.phase).toBe('melding');
    expect(cur.players[1].melds).toHaveLength(1);

    const p1MeldId = cur.players[0].melds[0].id;
    const sendRes = applyPhomAction(
      cur,
      { type: 'SEND_CARD', playerId: 'p2', cardId: c(6, 3).id, targetPlayerId: 'p1', meldId: p1MeldId },
      rng
    );
    expect(sendRes.ok).toBe(true);
    cur = sendRes.state;
    expect(cur.players[0].melds[0].cards).toHaveLength(4); // 4♥,5♥,6♥,7♥!
    expect(cur.players[1].hand.some((card) => card.id === c(6, 3).id)).toBe(false);
    expect(cur.phase).toBe('discarding');

    // P2 discards K♣ (12_1) -> leaves [A♠,2♣,3♦,4♠,5♣] = 1+2+3+4+5 = 15 pts
    cur = applyPhomAction(cur, { type: 'DISCARD_CARD', playerId: 'p2', cardId: c(12, 1).id }, rng).state;
    expect(cur.currentPlayerIndex).toBe(2);

    // P3 draws 2♠ (1_0), has 0 melds (Móm!), tries AUTO_LAY_MELDS -> isMom = true
    cur = applyPhomAction(cur, { type: 'DRAW_CARD', playerId: 'p3' }, rng).state;
    cur = applyPhomAction(cur, { type: 'AUTO_LAY_MELDS', playerId: 'p3' }, rng).state;
    expect(cur.players[2].isMom).toBe(true);
    expect(cur.players[2].melds).toHaveLength(0);

    // P3 discards 8♦ (7_2) -> all 3 players completed 4 turns -> round_over!
    cur = applyPhomAction(cur, { type: 'DISCARD_CARD', playerId: 'p3', cardId: c(7, 2).id }, rng).state;
    expect(cur.phase).toBe('round_over');
    expect(cur.winType).toBe('points');

    // Rankings: P2 (15 pts, 1 meld) 1st -> P1 (33 pts, 1 meld) 2nd -> P3 (Móm!) ALWAYS LAST!
    expect(cur.roundRankings.map((r) => r.playerId)).toEqual(['p2', 'p1', 'p3']);
    expect(cur.roundRankings[2].isMom).toBe(true);
    expect(cur.winnerId).toBe('p2');
    expect(cur.players.find((p) => p.id === 'p2')!.score).toBeGreaterThan(0);

    // NEXT_ROUND preserves cumulative scores and advances round counter
    const p2ScoreAfterR1 = cur.players.find((p) => p.id === 'p2')!.score;
    const nextRound = applyPhomAction(cur, { type: 'NEXT_ROUND', playerId: 'p2' }, rng);
    expect(nextRound.ok).toBe(true);
    expect(nextRound.state.round).toBe(2);
    expect(nextRound.state.players.find((p) => p.id === 'p2')!.score).toBe(p2ScoreAfterR1);
    expect(nextRound.state.currentPlayerIndex).toBe(1); // Previous winner starts with 10 cards!
    expect(nextRound.state.players[1].hand).toHaveLength(10);

    // REMATCH resets cumulative scores and returns to round 1
    const rematch = applyPhomAction(nextRound.state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.round).toBe(1);
    expect(rematch.state.players.every((p) => p.score === 0)).toBe(true);
  });

  it('breaks equal deadwood ties in favor of the player who laid down earlier', () => {
    const rng = createSeededRng(350);
    const base = createInitialPhomState(twoHumans, undefined, rng);

    // Both players end Turn 4 with 1 meld and identical 10 deadwood points (10♠ vs 10♣)
    // Vinh lays down first (laidOrder 1) -> Vinh MUST win the tie-break over Ly (laidOrder 2)!
    const state: PhomState = {
      ...base,
      phase: 'draw_or_eat',
      currentPlayerIndex: 0,
      deck: [c(12, 0), c(12, 1)], // K♠ for Vinh, K♣ for Ly (both discarded on turn 4)
      lastDiscard: null,
      players: [
        {
          ...base.players[0],
          turnsCompleted: 3,
          hand: [c(0, 0), c(1, 0), c(2, 0), c(9, 0)], // [A-2-3♠] + 10♠ (10 pts)
        },
        {
          ...base.players[1],
          turnsCompleted: 3,
          hand: [c(4, 3), c(5, 3), c(6, 3), c(9, 1)], // [5-6-7♥] + 10♣ (10 pts)
        },
      ],
    };

    let cur = applyPhomAction(state, { type: 'DRAW_CARD', playerId: 'vinh' }, rng).state;
    cur = applyPhomAction(cur, { type: 'LAY_MELDS', playerId: 'vinh' }, rng).state;
    cur = applyPhomAction(cur, { type: 'DISCARD_CARD', playerId: 'vinh', cardId: c(12, 0).id }, rng).state;

    cur = applyPhomAction(cur, { type: 'DRAW_CARD', playerId: 'ly' }, rng).state;
    cur = applyPhomAction(cur, { type: 'LAY_MELDS', playerId: 'ly' }, rng).state;
    cur = applyPhomAction(cur, { type: 'DISCARD_CARD', playerId: 'ly', cardId: c(12, 1).id }, rng).state;

    expect(cur.phase).toBe('round_over');
    expect(cur.players[0].deadwoodPoints).toBe(10);
    expect(cur.players[1].deadwoodPoints).toBe(10);
    expect(cur.players[0].laidOrder).toBeLessThan(cur.players[1].laidOrder!);
    expect(cur.winnerId).toBe('vinh');
    expect(cur.roundRankings.map((r) => r.playerId)).toEqual(['vinh', 'ly']);
  });

  it('triggers instant Ù TRÒN win on 0 deadwood (both 9-card after discard and 10-card on draw)', () => {
    const rng = createSeededRng(404);
    const state9 = createInitialPhomState(twoHumans, undefined, rng);

    // Vinh has 3 melds (9 cards) + K♠ (1 extra card) -> discarding K♠ leaves 0 deadwood = instant Ù!
    state9.players[0].hand = [
      c(0, 0), c(1, 0), c(2, 0), // A-2-3♠
      c(4, 3), c(5, 3), c(6, 3), // 5-6-7♥
      c(9, 0), c(9, 1), c(9, 2), // 10♠-10♣-10♦
      c(12, 0), // K♠ extra card
    ];

    const uRes = applyPhomAction(
      state9,
      { type: 'DISCARD_CARD', playerId: 'vinh', cardId: c(12, 0).id },
      rng
    );
    expect(uRes.ok).toBe(true);
    expect(uRes.state.phase).toBe('round_over');
    expect(uRes.state.winType).toBe('u');
    expect(uRes.state.winnerId).toBe('vinh');
    expect(uRes.state.winReason).toContain('Ù TRÒN');
    expect(uRes.state.players[0].deadwoodPoints).toBe(0);
    expect(uRes.state.players[0].melds).toHaveLength(3);

    // 10-card instant Ù on DRAW_CARD (3+3+4 = 10 cards, 0 deadwood!)
    const state10 = createInitialPhomState(twoHumans, undefined, rng);
    state10.phase = 'draw_or_eat';
    state10.currentPlayerIndex = 1;
    state10.players[1].hand = [
      c(0, 0), c(1, 0), c(2, 0), // A-2-3♠
      c(4, 3), c(5, 3), c(6, 3), // 5-6-7♥
      c(9, 0), c(9, 1), c(9, 2), // 10♠-10♣-10♦
    ];
    state10.deck = [c(9, 3), c(3, 1)]; // Drawing 10♥ completes 4-card set -> 10 cards, 0 deadwood!

    const u10Res = applyPhomAction(state10, { type: 'DRAW_CARD', playerId: 'ly' }, rng);
    expect(u10Res.ok).toBe(true);
    expect(u10Res.state.phase).toBe('round_over');
    expect(u10Res.state.winType).toBe('u');
    expect(u10Res.state.winnerId).toBe('ly');
  });

  it('completes a 25-round 4-Bot full simulation with 0 stalls, 0 illegal moves, and 52-card conservation', () => {
    const rng = createSeededRng(98765);
    let state = createInitialPhomState(fourBots, undefined, rng);
    let completedRounds = 0;

    for (let r = 0; r < 25; r++) {
      let safetySteps = 0;

      while (state.phase !== 'round_over') {
        expect(safetySteps).toBeLessThan(120);
        const action = getNextPhomBotAction(state);
        expect(action).not.toBeNull();

        const res = applyPhomAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        safetySteps++;

        // Verify strict 52-card conservation at every single step
        const totalCards =
          state.deck.length +
          state.players.reduce(
            (sum, p) =>
              sum +
              p.hand.length +
              p.discards.length +
              p.melds.reduce((mSum, m) => mSum + m.cards.length, 0),
            0
          );
        expect(totalCards).toBe(52);
      }

      expect(state.winnerId).not.toBeNull();
      expect(state.roundRankings).toHaveLength(4);
      completedRounds++;

      if (r < 24) {
        const nextRes = applyPhomAction(state, { type: 'NEXT_ROUND', playerId: 'b1' }, rng);
        expect(nextRes.ok).toBe(true);
        state = nextRes.state;
      }
    }

    expect(completedRounds).toBe(25);
    expect(state.round).toBe(25);
    expect(state.players.some((p) => p.score > 0)).toBe(true);
  });
});
