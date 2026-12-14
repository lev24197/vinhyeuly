import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../../monopoly/types.js';
import {
  DEFAULT_BAICAO_SETTINGS,
  applyBaiCaoAction,
  compareBaiCaoHands,
  createBaiCaoDeck,
  createInitialBaiCaoState,
  evaluateBaiCaoHand,
  getNextBaiCaoBotAction,
  makeBaiCaoCard,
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

const twoPlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#F59E0B', isBot: false },
];

const fourBots = [
  { id: 'bot1', name: 'Gấu Đỏ', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'bot2', name: 'Cáo Vàng', avatarId: 'fox', color: '#F59E0B', isBot: true },
  { id: 'bot3', name: 'Trúc Xanh', avatarId: 'panda', color: '#10B981', isBot: true },
  { id: 'bot4', name: 'Mèo Biển', avatarId: 'cat', color: '#3B82F6', isBot: true },
];

describe('Bài Cào / Ba Cây Engine', () => {
  it('ranks Sáp > Ba Tây > 9 nút > 0 nút (Bù) and tie-breaks by highest rank & suit (♠ < ♣ < ♦ < ♥)', () => {
    expect(createBaiCaoDeck()).toHaveLength(52);

    // rank: 0=2..7=9, 8=10, 9=J, 10=Q, 11=K, 12=A; suit: 0=♠,1=♣,2=♦,3=♥
    const sapA = evaluateBaiCaoHand([makeBaiCaoCard(12, 0), makeBaiCaoCard(12, 1), makeBaiCaoCard(12, 2)]);
    const sap2 = evaluateBaiCaoHand([makeBaiCaoCard(0, 0), makeBaiCaoCard(0, 1), makeBaiCaoCard(0, 2)]);
    const baTay = evaluateBaiCaoHand([makeBaiCaoCard(9, 0), makeBaiCaoCard(10, 2), makeBaiCaoCard(11, 3)]);
    const ninePtsHighHeart = evaluateBaiCaoHand([
      makeBaiCaoCard(12, 3), // A♥ = 1
      makeBaiCaoCard(6, 0), // 8♠ = 8
      makeBaiCaoCard(8, 1), // 10♣ = 0 -> sum = 9
    ]);
    const ninePtsHighSpade = evaluateBaiCaoHand([
      makeBaiCaoCard(12, 0), // A♠ = 1
      makeBaiCaoCard(6, 3), // 8♥ = 8
      makeBaiCaoCard(8, 2), // 10♦ = 0 -> sum = 9
    ]);
    const zeroBu = evaluateBaiCaoHand([
      makeBaiCaoCard(8, 0), // 10 = 0
      makeBaiCaoCard(3, 1), // 5
      makeBaiCaoCard(3, 2), // 5 -> 10 % 10 = 0
    ]);

    expect(sapA.tier).toBe('sap');
    expect(sapA.multiplier).toBe(3);
    expect(baTay.tier).toBe('ba_tay');
    expect(baTay.multiplier).toBe(2);
    expect(ninePtsHighHeart.points).toBe(9);
    expect(zeroBu.points).toBe(0);

    expect(compareBaiCaoHands(sapA, sap2)).toBeGreaterThan(0);
    expect(compareBaiCaoHands(sap2, baTay)).toBeGreaterThan(0);
    expect(compareBaiCaoHands(baTay, ninePtsHighHeart)).toBeGreaterThan(0);
    expect(compareBaiCaoHands(ninePtsHighHeart, ninePtsHighSpade)).toBeGreaterThan(0); // A♥ > A♠
    expect(compareBaiCaoHands(ninePtsHighSpade, zeroBu)).toBeGreaterThan(0);
  });

  it('supports 1-by-1 peel reveal, Cào Rùa pot sweep, and exact split-pot tie', () => {
    const rng = createSeededRng(10);
    let state = createInitialBaiCaoState(twoPlayers, { mode: 'rua', ante: 50 }, rng);
    expect(state.settings).toEqual(DEFAULT_BAICAO_SETTINGS);
    expect(state.phase).toBe('peeling');
    expect(state.pot).toBe(100);
    expect(state.players[0].chips).toBe(950);
    expect(state.players[1].chips).toBe(950);

    // Give Vinh Ba Tây (J-Q-K) and Ly 5 nút
    state.players[0].hand = [makeBaiCaoCard(9, 0), makeBaiCaoCard(10, 1), makeBaiCaoCard(11, 2)];
    state.players[1].hand = [makeBaiCaoCard(0, 0), makeBaiCaoCard(1, 1), makeBaiCaoCard(8, 2)]; // 2+3+0=5

    // Vinh peels cards 1-by-1: 0 -> 1 -> 2
    state = applyBaiCaoAction(state, { type: 'REVEAL_CARD', playerId: 'vinh', cardIndex: 2 }, rng).state;
    expect(state.players[0].revealedIndices).toEqual([2]);
    expect(state.players[0].revealedCount).toBe(1);
    expect(state.phase).toBe('peeling');

    state = applyBaiCaoAction(state, { type: 'REVEAL_CARD', playerId: 'vinh' }, rng).state;
    expect(state.players[0].revealedIndices).toEqual([0, 2]);
    expect(state.players[0].revealedCount).toBe(2);

    state = applyBaiCaoAction(state, { type: 'REVEAL_CARD', playerId: 'vinh' }, rng).state;
    expect(state.players[0].revealedCount).toBe(3);
    expect(state.phase).toBe('peeling'); // Still waiting on Ly!

    // Ly reveals all -> Showdown! Vinh sweeps 100 Xu pot
    state = applyBaiCaoAction(state, { type: 'REVEAL_ALL', playerId: 'ly' }, rng).state;
    expect(state.phase).toBe('showdown');
    expect(state.winnerId).toBe('vinh');
    expect(state.players[0].chips).toBe(1050);
    expect(state.players[1].chips).toBe(950);
    expect(state.scores.vinh).toBe(1);

    // Next hand & test exact split-pot tie
    state = applyBaiCaoAction(state, { type: 'NEXT_HAND', playerId: 'vinh' }, rng).state;
    expect(state.handNumber).toBe(2);
    expect(state.dealerIndex).toBe(1);
    const sameHand = [makeBaiCaoCard(5, 0), makeBaiCaoCard(0, 1), makeBaiCaoCard(8, 2)];
    state.players[0].hand = [...sameHand];
    state.players[1].hand = [...sameHand];
    const chipsBefore0 = state.players[0].chips;
    const chipsBefore1 = state.players[1].chips;
    state = applyBaiCaoAction(state, { type: 'REVEAL_ALL', playerId: 'vinh' }, rng).state;
    state = applyBaiCaoAction(state, { type: 'REVEAL_ALL', playerId: 'ly' }, rng).state;
    expect(state.winnerIds).toEqual(['vinh', 'ly']);
    expect(state.players[0].chips).toBe(chipsBefore0 + 50);
    expect(state.players[1].chips).toBe(chipsBefore1 + 50);
  });

  it('settles Cào Cái 1v1 with Nhà Cái rotation and x2 Ba Tây / x3 Sáp multipliers with zero negative chips', () => {
    const rng = createSeededRng(20);
    let state = createInitialBaiCaoState(twoPlayers, { mode: 'cai', startingChips: 1000 }, rng);
    expect(state.phase).toBe('betting');
    expect(state.dealerIndex).toBe(0); // Vinh is Nhà Cái

    // Nhà Cái cannot place bet
    expect(
      applyBaiCaoAction(state, { type: 'PLACE_BET', playerId: 'vinh', amount: 50 }, rng).ok
    ).toBe(false);

    // Ly (Nhà Con) bets 100 Xu -> transitions to peeling
    state = applyBaiCaoAction(state, { type: 'PLACE_BET', playerId: 'ly', amount: 100 }, rng).state;
    expect(state.phase).toBe('peeling');
    expect(state.players[1].bet).toBe(100);

    // Give Ly Sáp A (x3 = +300 Xu!) vs Vinh 8 nút
    state.players[0].hand = [makeBaiCaoCard(1, 0), makeBaiCaoCard(3, 1), makeBaiCaoCard(8, 2)]; // 3+5+0=8
    state.players[1].hand = [makeBaiCaoCard(12, 0), makeBaiCaoCard(12, 1), makeBaiCaoCard(12, 2)]; // Sáp A!

    state = applyBaiCaoAction(state, { type: 'REVEAL_ALL', playerId: 'vinh' }, rng).state;
    state = applyBaiCaoAction(state, { type: 'REVEAL_ALL', playerId: 'ly' }, rng).state;

    expect(state.phase).toBe('showdown');
    expect(state.winnerId).toBe('ly');
    expect(state.players[1].chips).toBe(1300); // +300 (x3 Sáp!)
    expect(state.players[0].chips).toBe(700); // -300
    expect(state.players[0].chips + state.players[1].chips).toBe(2000);

    // Next hand rotates Nhà Cái to Ly (index 1); test Ba Tây x2 for Nhà Cái!
    state = applyBaiCaoAction(state, { type: 'NEXT_HAND', playerId: 'vinh' }, rng).state;
    expect(state.dealerIndex).toBe(1);
    expect(state.phase).toBe('betting');

    state = applyBaiCaoAction(state, { type: 'PLACE_BET', playerId: 'vinh', amount: 100 }, rng).state;
    state.players[1].hand = [makeBaiCaoCard(9, 0), makeBaiCaoCard(10, 1), makeBaiCaoCard(11, 2)]; // Ly Ba Tây x2
    state.players[0].hand = [makeBaiCaoCard(0, 0), makeBaiCaoCard(2, 1), makeBaiCaoCard(8, 2)]; // Vinh 6 nút

    state = applyBaiCaoAction(state, { type: 'REVEAL_ALL', playerId: 'vinh' }, rng).state;
    state = applyBaiCaoAction(state, { type: 'REVEAL_ALL', playerId: 'ly' }, rng).state;

    expect(state.players[1].chips).toBe(1500); // +200 (x2 Ba Tây!)
    expect(state.players[0].chips).toBe(500); // -200

    // REMATCH resets chips to 1000 & scores to 0
    const rematch = applyBaiCaoAction(state, { type: 'REMATCH', playerId: 'vinh' }, rng).state;
    expect(rematch.handNumber).toBe(1);
    expect(rematch.players.every((p) => p.chips === 1000)).toBe(true);
    expect(rematch.scores).toEqual({ vinh: 0, ly: 0 });
  });

  it('completes 30 consecutive 4-Bot hands across both Cào Rùa and Cào Cái with 0 stalls and 0 negative chips', () => {
    for (const mode of ['rua', 'cai'] as const) {
      const rng = createSeededRng(mode === 'rua' ? 777 : 999);
      let state = createInitialBaiCaoState(fourBots, { mode, startingChips: 1000, ante: 50 }, rng);

      for (let h = 1; h <= 15; h++) {
        let guard = 0;
        while (state.phase !== 'showdown' && guard < 40) {
          const action = getNextBaiCaoBotAction(state);
          expect(action).not.toBeNull();
          const res = applyBaiCaoAction(state, action!, rng);
          expect(res.ok).toBe(true);
          state = res.state;
          guard++;
        }

        expect(state.phase).toBe('showdown');
        expect(state.players.every((p) => p.chips >= 0 && Number.isFinite(p.chips))).toBe(true);
        expect(state.players.every((p) => p.revealedCount === 3)).toBe(true);

        if (h < 15) {
          const nextRes = applyBaiCaoAction(
            state,
            { type: 'NEXT_HAND', playerId: 'bot1' },
            rng
          );
          expect(nextRes.ok).toBe(true);
          state = nextRes.state;
        }
      }
    }
  });
});
