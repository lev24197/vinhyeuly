import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  CRIBBAGE_TARGET_SCORE,
  applyCribbageAction,
  createInitialCribbageState,
  findBestCribbageDiscard,
  findBestCribbagePegCard,
  getNextCribbageBotAction,
  getPendingCribbageBotPlayerId,
  makeCribbageCard,
  scoreCribbageHand,
  scoreCribbagePegPlay,
  type CribbagePlayerInput,
  type CribbageState,
} from '../cribbage/index.js';

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  let tick = 1700000000000 + seed * 1000;
  return {
    rollDie: () => Math.floor(next() * 6) + 1,
    nextFloat: () => next(),
    now: () => {
      tick += 100;
      return tick;
    },
  };
}

const HUMAN_VS_BOT: readonly CribbagePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
  { id: 'bot-1', name: 'Bot Mèo', avatarId: 'cat', isBot: true },
];

const BOT_VS_BOT: readonly CribbagePlayerInput[] = [
  { id: 'bot-a', name: 'Bot Hồng', avatarId: 'bear', isBot: true },
  { id: 'bot-b', name: 'Bot Xanh', avatarId: 'cat', isBot: true },
];

describe('Cribbage 61-Point Engine & Bot', () => {
  it('scores the legendary 29-point hand, double runs, 4/5-card flushes, and Crib flush rule accurately', () => {
    // 1. Famous 29-point hand: 5♠ 5♥ 5♦ J♣ + Starter 5♣
    const hand29 = [
      makeCribbageCard(5, 'S'),
      makeCribbageCard(5, 'H'),
      makeCribbageCard(5, 'D'),
      makeCribbageCard(11, 'C'),
    ];
    const starter29 = makeCribbageCard(5, 'C');
    const res29 = scoreCribbageHand(hand29, starter29, false);
    expect(res29.total).toBe(29);
    expect(res29.fifteensCount).toBe(8); // 16 pts
    expect(res29.pairsCount).toBe(6); // 12 pts
    expect(res29.nobsPoints).toBe(1); // 1 pt
    expect(res29.items.length).toBeGreaterThanOrEqual(3);

    // 2. Double run + pair + fifteens: 3♠ 3♥ 4♦ 5♣ + Starter 10♠
    //    Runs: 2x(3-4-5) = 6; Pair(3,3) = 2; 15s: (5+10), (3+3+4+5) = 4 -> Total 12
    const doubleRunHand = [
      makeCribbageCard(3, 'S'),
      makeCribbageCard(3, 'H'),
      makeCribbageCard(4, 'D'),
      makeCribbageCard(5, 'C'),
    ];
    const resRun = scoreCribbageHand(doubleRunHand, makeCribbageCard(10, 'S'), false);
    expect(resRun.runPoints).toBe(6);
    expect(resRun.pairsCount).toBe(1);
    expect(resRun.fifteensCount).toBe(2);
    expect(resRun.total).toBe(12);

    // 3. Flush rule: 4 hearts + non-heart starter -> +4 in Hand, 0 in Crib!
    const flushHand = [
      makeCribbageCard(2, 'H'),
      makeCribbageCard(4, 'H'),
      makeCribbageCard(7, 'H'),
      makeCribbageCard(9, 'H'),
    ];
    const handFlush4 = scoreCribbageHand(flushHand, makeCribbageCard(13, 'S'), false);
    const cribFlush4 = scoreCribbageHand(flushHand, makeCribbageCard(13, 'S'), true);
    expect(handFlush4.flushPoints).toBe(4);
    expect(cribFlush4.flushPoints).toBe(0);
    // 5-card flush counts +5 in BOTH hand and Crib!
    const cribFlush5 = scoreCribbageHand(flushHand, makeCribbageCard(13, 'H'), true);
    expect(cribFlush5.flushPoints).toBe(5);
  });

  it('scores Pegging 15/31/Pair/out-of-order Run/Go accurately and enforces wrong-turn guard', () => {
    const rng = createSeededRng(303);

    // Pure Pegging unit verification: out-of-order run 4-6-5 hits BOTH 15 (+2) & Run 3 (+3) = +5!
    const pegRunRes = scoreCribbagePegPlay(
      [makeCribbageCard(4, 'S'), makeCribbageCard(6, 'H'), makeCribbageCard(5, 'D')],
      15,
    );
    expect(pegRunRes.points).toBe(5);

    // Construct deterministic Pegging state where P1 leads
    const base = createInitialCribbageState(HUMAN_VS_BOT, {}, rng);
    const p1Cards = [
      makeCribbageCard(5, 'H'),
      makeCribbageCard(10, 'D'),
      makeCribbageCard(8, 'S'),
      makeCribbageCard(9, 'C'),
    ];
    const botCards = [
      makeCribbageCard(10, 'S'),
      makeCribbageCard(6, 'C'),
      makeCribbageCard(9, 'D'),
      makeCribbageCard(10, 'H'),
    ];

    let state: CribbageState = {
      ...base,
      stage: 'pegging',
      dealerIndex: 1,
      currentPlayerIndex: 0,
      starter: makeCribbageCard(2, 'C'),
      crib: [
        makeCribbageCard(2, 'S'),
        makeCribbageCard(3, 'S'),
        makeCribbageCard(7, 'D'),
        makeCribbageCard(12, 'C'),
      ],
      discardedPlayerIds: ['p1', 'bot-1'],
      players: [
        { ...base.players[0], hand: p1Cards, pegHand: p1Cards },
        { ...base.players[1], hand: botCards, pegHand: botCards },
      ],
    };

    // Wrong-turn guard: Bot cannot play on P1's turn
    const wrongTurn = applyCribbageAction(
      state,
      { type: 'PLAY_PEG_CARD', playerId: 'bot-1', cardId: '10S' },
      rng,
    );
    expect(wrongTurn.error).toBeDefined();

    // P1 plays 5♥ (count=5)
    state = applyCribbageAction(
      state,
      { type: 'PLAY_PEG_CARD', playerId: 'p1', cardId: '5H' },
      rng,
    ).state;
    expect(state.pegCount).toBe(5);

    // Bot plays 10♠ (count=15 -> +2đ!)
    const botHint = findBestCribbagePegCard(state, 'bot-1');
    expect(botHint?.cardId).toBe('10S');
    state = applyCribbageAction(
      state,
      { type: 'PLAY_PEG_CARD', playerId: 'bot-1', cardId: '10S' },
      rng,
    ).state;
    expect(state.pegCount).toBe(15);
    expect(state.players[1].score).toBe(2);

    // P1 plays 10♦ (count=25 -> Pair +2đ!)
    state = applyCribbageAction(
      state,
      { type: 'PLAY_PEG_CARD', playerId: 'p1', cardId: '10D' },
      rng,
    ).state;
    expect(state.pegCount).toBe(25);
    expect(state.players[0].score).toBe(2);

    // Bot plays 6♣ (count=31 -> Exact 31 +2đ and resets pegCount to 0!)
    state = applyCribbageAction(
      state,
      { type: 'PLAY_PEG_CARD', playerId: 'bot-1', cardId: '6C' },
      rng,
    ).state;
    expect(state.players[1].score).toBe(4);
    expect(state.pegCount).toBe(0);
    expect(state.pegSequence).toHaveLength(0);

    // Now test explicit CALL_GO: P1 plays 8♠ (8), Bot plays 9♦ (17), P1 plays 9♣ (26, Pair +2 -> 4đ).
    state = applyCribbageAction(state, { type: 'PLAY_PEG_CARD', playerId: 'p1', cardId: '8S' }, rng).state;
    state = applyCribbageAction(state, { type: 'PLAY_PEG_CARD', playerId: 'bot-1', cardId: '9D' }, rng).state;
    state = applyCribbageAction(state, { type: 'PLAY_PEG_CARD', playerId: 'p1', cardId: '9C' }, rng).state;
    expect(state.pegCount).toBe(26);
    expect(state.players[0].score).toBe(4);

    // Bot holds only 10♥ (26+10=36 > 31): playing 10♥ MUST fail, CALL_GO succeeds -> P1 gets +1 Go (5đ) & resets to 0!
    const illegalOver31 = applyCribbageAction(
      state,
      { type: 'PLAY_PEG_CARD', playerId: 'bot-1', cardId: '10H' },
      rng,
    );
    expect(illegalOver31.error).toBeDefined();

    const goRes = applyCribbageAction(state, { type: 'CALL_GO', playerId: 'bot-1' }, rng);
    expect(goRes.error).toBeUndefined();
    expect(goRes.state.players[0].score).toBe(5);
    expect(goRes.state.pegCount).toBe(0);
  });

  it('applies Non-Dealer-first Show peg-out victory at 61 points and rotates Dealer on NEXT_ROUND', () => {
    const rng = createSeededRng(404);
    const base = createInitialCribbageState(HUMAN_VS_BOT, {}, rng);

    // Dealer = Bot (index 1, score 59), Non-Dealer = P1 (index 0, score 58)
    // Last card played by P1 gives P1 +1 (59), entering Show where P1 counts FIRST and scores >= 2 -> wins 61!
    const p1Hand = [
      makeCribbageCard(5, 'S'),
      makeCribbageCard(10, 'S'),
      makeCribbageCard(2, 'H'),
      makeCribbageCard(7, 'D'),
    ];
    const botHand = [
      makeCribbageCard(5, 'H'),
      makeCribbageCard(5, 'D'),
      makeCribbageCard(10, 'H'),
      makeCribbageCard(10, 'D'),
    ];
    const pegEndState: CribbageState = {
      ...base,
      stage: 'pegging',
      dealerIndex: 1,
      currentPlayerIndex: 0,
      starter: makeCribbageCard(10, 'C'),
      crib: [
        makeCribbageCard(3, 'C'),
        makeCribbageCard(4, 'C'),
        makeCribbageCard(6, 'C'),
        makeCribbageCard(8, 'C'),
      ],
      discardedPlayerIds: ['p1', 'bot-1'],
      pegCount: 5,
      players: [
        { ...base.players[0], score: 58, hand: p1Hand, pegHand: [p1Hand[0]] },
        { ...base.players[1], score: 59, hand: botHand, pegHand: [] },
      ],
    };

    const res = applyCribbageAction(
      pegEndState,
      { type: 'PLAY_PEG_CARD', playerId: 'p1', cardId: '5S' },
      rng,
    );
    expect(res.error).toBeUndefined();
    expect(res.state.phase).toBe('game_over');
    expect(res.state.winnerId).toBe('p1');
    expect(res.state.players[0].score).toBe(CRIBBAGE_TARGET_SCORE);
    // Dealer did NOT count because Non-Dealer pegged out FIRST!
    expect(res.state.showSummary?.nonDealer.applied).toBe(true);
    expect(res.state.showSummary?.dealer.applied).toBe(false);
    expect(res.state.showSummary?.crib.applied).toBe(false);

    // Also verify Human-vs-Bot Show waits for human (O(1) bot returns null) & NEXT_ROUND rotates Dealer
    const normalShowState: CribbageState = {
      ...pegEndState,
      players: [
        { ...pegEndState.players[0], score: 10 },
        { ...pegEndState.players[1], score: 12 },
      ],
    };
    const showRes = applyCribbageAction(
      normalShowState,
      { type: 'PLAY_PEG_CARD', playerId: 'p1', cardId: '5S' },
      rng,
    );
    expect(showRes.state.phase).toBe('playing');
    expect(showRes.state.stage).toBe('show');
    expect(getPendingCribbageBotPlayerId(showRes.state)).toBeNull();

    const nextRoundRes = applyCribbageAction(
      showRes.state,
      { type: 'NEXT_ROUND', playerId: 'p1' },
      rng,
    );
    expect(nextRoundRes.error).toBeUndefined();
    expect(nextRoundRes.state.round).toBe(2);
    expect(nextRoundRes.state.dealerIndex).toBe(0); // rotated 1 -> 0
    expect(nextRoundRes.state.stage).toBe('discard');
    expect(nextRoundRes.state.players[0].hand).toHaveLength(6);
    expect(nextRoundRes.state.players[1].hand).toHaveLength(6);
  });

  it('completes 6 full Bot-vs-Bot 61-point matches cleanly with exact O(1) parity and REMATCH', () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const rng = createSeededRng(900 + seed * 53);
      let state = createInitialCribbageState(BOT_VS_BOT, {}, rng);

      // Verify discard advisor works on dealt 6-card hand
      const discHint = findBestCribbageDiscard(state.players[0].hand, true);
      expect(discHint?.cardIds).toHaveLength(2);

      let steps = 0;
      const MAX_STEPS = 420;

      while (state.phase === 'playing' && steps < MAX_STEPS) {
        const pendingId = getPendingCribbageBotPlayerId(state);
        const action = getNextCribbageBotAction(state);

        expect(pendingId).not.toBeNull();
        expect(action).not.toBeNull();
        expect(action?.playerId).toBe(pendingId);

        const res = applyCribbageAction(state, action!, rng);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).toBeTruthy();
      const winner = state.players.find((p) => p.id === state.winnerId);
      expect(winner?.score).toBe(CRIBBAGE_TARGET_SCORE);
      expect(getPendingCribbageBotPlayerId(state)).toBeNull();
      expect(getNextCribbageBotAction(state)).toBeNull();

      // REMATCH resets cleanly
      const rematched = applyCribbageAction(
        state,
        { type: 'REMATCH', playerId: 'bot-a' },
        rng,
      );
      expect(rematched.error).toBeUndefined();
      expect(rematched.state.phase).toBe('playing');
      expect(rematched.state.stage).toBe('discard');
      expect(rematched.state.round).toBe(1);
      expect(rematched.state.players[0].score).toBe(0);
      expect(rematched.state.players[1].score).toBe(0);
      expect(rematched.state.players[0].hand).toHaveLength(6);
    }
  });
});
