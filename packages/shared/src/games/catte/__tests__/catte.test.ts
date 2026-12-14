import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../../monopoly/types.js';
import {
  DEFAULT_CATTE_SETTINGS,
  applyCatTeAction,
  canCatTeCardBeat,
  checkCatTeInstantWin,
  createCatTeDeck,
  createInitialCatTeState,
  getNextCatTeBotAction,
  makeCatTeCard,
} from '../index.js';

function createSeededRng(seed = 42, startTime = 1700000000000): RngProvider {
  let state = seed >>> 0;
  let tick = startTime;
  const nextRand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
  return {
    rollDie: () => (nextRand() % 6) + 1,
    nextFloat: () => nextRand() / 4294967296,
    now: () => {
      tick += 50;
      return tick;
    },
  };
}

const threePlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#F59E0B', isBot: false },
  { id: 'meo', name: 'Mèo', avatarId: 'cat', color: '#3B82F6', isBot: false },
];

const fourBots = [
  { id: 'bot1', name: 'Gấu Tím', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'bot2', name: 'Cáo Vàng', avatarId: 'fox', color: '#F59E0B', isBot: true },
  { id: 'bot3', name: 'Trúc Xanh', avatarId: 'panda', color: '#10B981', isBot: true },
  { id: 'bot4', name: 'Mèo Biển', avatarId: 'cat', color: '#3B82F6', isBot: true },
];

describe('Cát Tê / Sắc Tê 6 Lá Engine', () => {
  it('detects all 3 Thắng Trắng patterns (Tứ quý, 6 đồng chất, 5+ lá <6) and validates same-suit higher-rank beating', () => {
    expect(createCatTeDeck()).toHaveLength(52);
    expect(DEFAULT_CATTE_SETTINGS.instantWinEnabled).toBe(true);

    // 1. Tứ quý
    const fourKind = [
      makeCatTeCard(7, 0),
      makeCatTeCard(7, 1),
      makeCatTeCard(7, 2),
      makeCatTeCard(7, 3),
      makeCatTeCard(10, 0),
      makeCatTeCard(12, 1),
    ];
    expect(checkCatTeInstantWin(fourKind)?.type).toBe('four_of_kind');

    // 2. 6 lá đồng chất
    const sixFlush = [
      makeCatTeCard(0, 3),
      makeCatTeCard(4, 3),
      makeCatTeCard(6, 3),
      makeCatTeCard(8, 3),
      makeCatTeCard(10, 3),
      makeCatTeCard(12, 3),
    ];
    expect(checkCatTeInstantWin(sixFlush)?.type).toBe('six_same_suit');

    // 3. 5+ lá nhỏ hơn 6 (ranks 0..3 = 2, 3, 4, 5)
    const fiveUnderSix = [
      makeCatTeCard(0, 0),
      makeCatTeCard(1, 1),
      makeCatTeCard(2, 2),
      makeCatTeCard(3, 3),
      makeCatTeCard(1, 0),
      makeCatTeCard(11, 2), // K♦
    ];
    expect(checkCatTeInstantWin(fiveUnderSix)?.type).toBe('five_under_six');

    // Beating rule: SAME SUIT & STRICTLY HIGHER RANK
    const tenHearts = makeCatTeCard(8, 3);
    expect(canCatTeCardBeat(makeCatTeCard(9, 3), tenHearts)).toBe(true); // J♥ > 10♥
    expect(canCatTeCardBeat(makeCatTeCard(12, 0), tenHearts)).toBe(false); // A♠ wrong suit!
    expect(canCatTeCardBeat(makeCatTeCard(7, 3), tenHearts)).toBe(false); // 9♥ lower!
  });

  it('triggers Chết Tùng elimination & Thắng Tùng solo victory when 1 player sweeps all 4 tricks', () => {
    const rng = createSeededRng(101);
    let state = createInitialCatTeState(threePlayers, { instantWinEnabled: false }, rng);

    // Give Vinh 4 Aces (will win Tricks 1..4!) and Ly/Mèo lower cards
    state.players[0].hand = [
      makeCatTeCard(12, 0),
      makeCatTeCard(12, 1),
      makeCatTeCard(12, 2),
      makeCatTeCard(12, 3),
      makeCatTeCard(11, 0),
      makeCatTeCard(11, 1),
    ];
    state.players[1].hand = [
      makeCatTeCard(0, 0),
      makeCatTeCard(1, 0),
      makeCatTeCard(2, 0),
      makeCatTeCard(3, 0),
      makeCatTeCard(4, 0),
      makeCatTeCard(5, 0),
    ];
    state.players[2].hand = [
      makeCatTeCard(0, 1),
      makeCatTeCard(1, 1),
      makeCatTeCard(2, 1),
      makeCatTeCard(3, 1),
      makeCatTeCard(4, 1),
      makeCatTeCard(5, 1),
    ];

    // Leader cannot FOLD_CARD
    expect(
      applyCatTeAction(state, { type: 'FOLD_CARD', playerId: 'vinh', cardId: state.players[0].hand[0].id }, rng).ok
    ).toBe(false);

    // Play 4 tricks: Vinh leads Ace each trick, Ly & Mèo fold
    for (let t = 1; t <= 4; t++) {
      expect(state.trickNumber).toBe(t);
      state = applyCatTeAction(
        state,
        { type: 'PLAY_CARD', playerId: 'vinh', cardId: state.players[0].hand[0].id },
        rng
      ).state;
      state = applyCatTeAction(
        state,
        { type: 'FOLD_CARD', playerId: 'ly', cardId: state.players[1].hand[0].id },
        rng
      ).state;
      state = applyCatTeAction(
        state,
        { type: 'FOLD_CARD', playerId: 'meo', cardId: state.players[2].hand[0].id },
        rng
      ).state;
    }

    expect(state.phase).toBe('round_over');
    expect(state.isThangTung).toBe(true);
    expect(state.winnerId).toBe('vinh');
    expect(state.players[1].eliminated).toBe(true);
    expect(state.players[2].eliminated).toBe(true);
    expect(state.scores.vinh).toBeGreaterThan(0);
  });

  it('handles Trick 5 Chưng steal, Trick 6 final card showdown, and NEXT_ROUND cumulative scores', () => {
    const rng = createSeededRng(202);
    let state = createInitialCatTeState(threePlayers, { instantWinEnabled: false }, rng);

    // Put state directly at start of Trick 5 (Chưng): Vinh & Ly survived with Tồn, Mèo Chết Tùng!
    state.phase = 'chung_round';
    state.trickNumber = 5;
    state.leaderIndex = 0;
    state.currentPlayerIndex = 0;
    state.players[0].wonTricks = 2;
    state.players[0].hasTon = true;
    state.players[1].wonTricks = 2;
    state.players[1].hasTon = true;
    state.players[2].wonTricks = 0;
    state.players[2].eliminated = true;

    // Vinh holds 10♥ (leads Chưng) & A♠ (last card); Ly holds K♥ (steals Chưng!) & 5♦ (leads Trick 6 -> wins since Vinh has no ♦!)
    state.players[0].hand = [makeCatTeCard(8, 3), makeCatTeCard(12, 0)];
    state.players[1].hand = [makeCatTeCard(11, 3), makeCatTeCard(3, 2)];
    state.players[2].hand = [makeCatTeCard(0, 1), makeCatTeCard(1, 1)];

    // Vinh leads 10♥ for Chưng
    state = applyCatTeAction(
      state,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'ct_8_3' },
      rng
    ).state;
    expect(state.currentPlayerIndex).toBe(1);

    // Ly beats with K♥ to steal Chưng -> triggers Trick 6 auto-reveal!
    // Ly leads 5♦ (matches ♦); Vinh reveals A♠ (wrong suit!) -> Ly wins Round!
    state = applyCatTeAction(
      state,
      { type: 'PLAY_CARD', playerId: 'ly', cardId: 'ct_11_3' },
      rng
    ).state;

    expect(state.phase).toBe('round_over');
    expect(state.trickNumber).toBe(6);
    expect(state.winnerId).toBe('ly');
    expect(state.finalReveals).toHaveLength(2);
    expect(state.finalReveals.find((r) => r.playerId === 'ly')?.isWinner).toBe(true);
    expect(state.finalReveals.find((r) => r.playerId === 'vinh')?.matchesLedSuit).toBe(false);
    expect(state.scores.ly).toBeGreaterThan(0);

    // NEXT_ROUND keeps scores & deals 6 fresh cards
    const prevLyScore = state.scores.ly;
    const nextRound = applyCatTeAction(state, { type: 'NEXT_ROUND', playerId: 'ly' }, rng).state;
    expect(nextRound.round).toBe(2);
    expect(nextRound.scores.ly).toBe(prevLyScore);
    expect(nextRound.players.every((p) => p.hand.length === 6 || nextRound.phase === 'round_over')).toBe(true);
  });

  it('completes 30 consecutive 4-Bot rounds cleanly with 0 stalls or invalid actions', () => {
    const rng = createSeededRng(888);
    let state = createInitialCatTeState(fourBots, { instantWinEnabled: true }, rng);

    for (let r = 1; r <= 30; r++) {
      let guard = 0;
      while (state.phase !== 'round_over' && guard < 40) {
        const action = getNextCatTeBotAction(state);
        expect(action).not.toBeNull();
        const res = applyCatTeAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        guard++;
      }

      expect(state.phase).toBe('round_over');
      expect(state.winnerId).toBeTruthy();

      if (r < 30) {
        const nextRes = applyCatTeAction(
          state,
          { type: 'NEXT_ROUND', playerId: 'bot1' },
          rng
        );
        expect(nextRes.ok).toBe(true);
        state = nextRes.state;
      }
    }

    const totalScore = Object.values(state.scores).reduce((a, b) => a + b, 0);
    expect(totalScore).toBeGreaterThan(0);
  });
});
