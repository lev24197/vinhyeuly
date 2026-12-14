import { describe, expect, it } from 'vitest';
import {
  DEFAULT_XIDACH_SETTINGS,
  applyXiDachAction,
  canXiDachPlayerStand,
  compareXiDachHands,
  createInitialXiDachState,
  evaluateXiDachHand,
  formatXiDachCardLabel,
  getNextXiDachBotAction,
  makeXiDachCardId,
  type XiDachPlayerInput,
  type XiDachRngProvider,
  type XiDachState,
} from '../index.js';

function createSeededRng(seed = 4242, startTime = 1700000000000): XiDachRngProvider {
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
  A: 0,
  '2': 1,
  '3': 2,
  '4': 3,
  '5': 4,
  '6': 5,
  '7': 6,
  '8': 7,
  '9': 8,
  '10': 9,
  J: 10,
  Q: 11,
  K: 12,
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
  return makeXiDachCardId(rank, suit);
}

const fourBots: XiDachPlayerInput[] = [
  { id: 'b1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
  { id: 'b3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
  { id: 'b4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
];

const twoHumans: XiDachPlayerInput[] = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

describe('Xì Dách — Dynamic Ace Scoring & Hand Hierarchy', () => {
  it('evaluates Xì Bàng, Xì Dách, Ngũ Linh, dynamic Aces (11/10/1), and Quắc', () => {
    expect(formatXiDachCardLabel(c('A♥'))).toBe('A♥');

    // Xì Bàng (A-A)
    const xiBang = evaluateXiDachHand([c('A♠'), c('A♥')]);
    expect(xiBang.rank).toBe('xi_bang');
    expect(xiBang.multiplier).toBe(2);

    // Xì Dách (A + 10/J/Q/K)
    const xiDach = evaluateXiDachHand([c('A♦'), c('K♠')]);
    expect(xiDach.rank).toBe('xi_dach');
    expect(xiDach.multiplier).toBe(2);

    // 3-card dynamic Ace = 10 -> A + 5 + 6 = 21 (classic VN Xì Dách!)
    const threeCardAceAs10 = evaluateXiDachHand([c('A♣'), c('5♠'), c('6♦')]);
    expect(threeCardAceAs10.rank).toBe('normal');
    expect(threeCardAceAs10.score).toBe(21);
    expect(threeCardAceAs10.isSoft).toBe(true);

    // 3-card dynamic Ace = 1 -> A + K + Q = 21
    const threeCardAceAs1 = evaluateXiDachHand([c('A♣'), c('K♠'), c('Q♦')]);
    expect(threeCardAceAs1.rank).toBe('normal');
    expect(threeCardAceAs1.score).toBe(21);

    // 3-card two Aces -> A + A + 9 = 21 (11 + 1 + 9)
    const twoAcesThreeCards = evaluateXiDachHand([c('A♠'), c('A♣'), c('9♥')]);
    expect(twoAcesThreeCards.score).toBe(21);

    // 4-card hand: Ace counts strictly as 1 -> A + 3 + 4 + 5 = 13
    const fourCardAce = evaluateXiDachHand([c('A♠'), c('3♣'), c('4♦'), c('5♥')]);
    expect(fourCardAce.rank).toBe('normal');
    expect(fourCardAce.score).toBe(13);
    expect(fourCardAce.isSoft).toBe(false);

    // 5-card Ngũ Linh: A(1) + 2 + 3 + 4 + 5 = 15 <= 21
    const nguLinhLow = evaluateXiDachHand([c('A♠'), c('2♣'), c('3♦'), c('4♥'), c('5♠')]);
    expect(nguLinhLow.rank).toBe('ngu_linh');
    expect(nguLinhLow.score).toBe(15);
    expect(nguLinhLow.multiplier).toBe(2);

    // Quắc (Bust)
    const bust = evaluateXiDachHand([c('K♠'), c('Q♣'), c('5♦')]);
    expect(bust.rank).toBe('bust');
    expect(bust.score).toBe(25);
  });

  it('orders Xì Bàng > Xì Dách > Ngũ Linh (lower beats higher) > 21 > 16..20 > Quắc', () => {
    const xiBang = evaluateXiDachHand([c('A♠'), c('A♥')]);
    const xiDach = evaluateXiDachHand([c('A♦'), c('Q♠')]);
    const nguLinh16 = evaluateXiDachHand([c('2♠'), c('3♣'), c('4♦'), c('3♥'), c('4♠')]);
    const nguLinh20 = evaluateXiDachHand([c('4♠'), c('4♣'), c('4♦'), c('4♥'), c('4♠')]);
    const normal21 = evaluateXiDachHand([c('7♠'), c('7♣'), c('7♦')]);
    const normal19 = evaluateXiDachHand([c('K♠'), c('9♣')]);
    const normal16 = evaluateXiDachHand([c('10♠'), c('6♣')]);
    const bust1 = evaluateXiDachHand([c('K♠'), c('Q♣'), c('3♦')]);
    const bust2 = evaluateXiDachHand([c('10♠'), c('9♣'), c('8♦')]);

    // Xì Bàng > Xì Dách (2x)
    expect(compareXiDachHands(xiBang, xiDach)).toEqual({ outcome: 'win', multiplier: 2 });
    expect(compareXiDachHands(xiDach, xiBang)).toEqual({ outcome: 'lose', multiplier: 2 });

    // Xì Dách > Ngũ Linh (2x)
    expect(compareXiDachHands(xiDach, nguLinh16)).toEqual({ outcome: 'win', multiplier: 2 });

    // Ngũ Linh > normal 21 (2x)
    expect(compareXiDachHands(nguLinh20, normal21)).toEqual({ outcome: 'win', multiplier: 2 });

    // Lower Ngũ Linh beats higher Ngũ Linh!
    expect(compareXiDachHands(nguLinh16, nguLinh20)).toEqual({ outcome: 'win', multiplier: 2 });
    expect(compareXiDachHands(nguLinh20, nguLinh16)).toEqual({ outcome: 'lose', multiplier: 2 });

    // Normal 21 > 19 > 16 > Quắc
    expect(compareXiDachHands(normal21, normal19)).toEqual({ outcome: 'win', multiplier: 1 });
    expect(compareXiDachHands(normal19, normal16)).toEqual({ outcome: 'win', multiplier: 1 });
    expect(compareXiDachHands(normal16, bust1)).toEqual({ outcome: 'win', multiplier: 1 });
    expect(compareXiDachHands(bust1, normal16)).toEqual({ outcome: 'lose', multiplier: 1 });

    // Pushes: same hand or both Quắc
    expect(compareXiDachHands(bust1, bust2)).toEqual({ outcome: 'push', multiplier: 0 });
    expect(compareXiDachHands(xiBang, xiBang)).toEqual({ outcome: 'push', multiplier: 0 });
    expect(compareXiDachHands(xiDach, xiDach)).toEqual({ outcome: 'push', multiplier: 0 });
    expect(compareXiDachHands(normal19, normal19)).toEqual({ outcome: 'push', multiplier: 0 });
  });

  it('enforces minimum stand scores (16 for Nhà Con, 15 for Nhà Cái)', () => {
    const score15 = [c('10♠'), c('5♣')];
    const score16 = [c('10♠'), c('6♣')];
    const score14 = [c('10♠'), c('4♣')];

    expect(canXiDachPlayerStand(score15, false)).toBe(false);
    expect(canXiDachPlayerStand(score16, false)).toBe(true);
    expect(canXiDachPlayerStand(score14, true)).toBe(false);
    expect(canXiDachPlayerStand(score15, true)).toBe(true);
  });
});

describe('Xì Dách — Engine Gameplay, Settlement, Dealer Rotation & Auto-Rebuy', () => {
  it('enforces 16/15 stand rule, settles win/lose/push/2x payouts, and rotates dealer on NEXT_HAND', () => {
    const rng = createSeededRng(500);
    const base = createInitialXiDachState(fourBots, DEFAULT_XIDACH_SETTINGS, rng);
    expect(base.phase).toBe('betting');
    expect(base.dealerIndex).toBe(0);

    // Construct a deterministic player_turns state to verify exact stand validation & settlements
    const handState: XiDachState = {
      ...base,
      phase: 'player_turns',
      currentPlayerIndex: 1,
      dealerIndex: 0,
      deck: [c('2♠'), c('3♠'), c('5♥')], // pop() draws 5♥ first
      players: [
        // Dealer (b1): 14 points (10♠ + 4♣) -> below 15, must hit!
        { ...base.players[0], chips: 1000, bet: 0, betConfirmed: true, hand: [c('10♠'), c('4♣')] },
        // b2: 15 points (10♦ + 5♣) -> below 16, cannot stand yet!
        { ...base.players[1], chips: 1000, bet: 50, betConfirmed: true, hand: [c('10♦'), c('5♣')] },
        // b3: Xì Dách (A♠ + K♥) -> already stood, expects +100 (2x)!
        {
          ...base.players[2],
          chips: 1000,
          bet: 50,
          betConfirmed: true,
          hand: [c('A♠'), c('K♥')],
          stood: true,
          hasInstantHand: true,
        },
        // b4: 18 points (10♥ + 8♠) -> stood; will lose to Dealer's 19 (-50)!
        { ...base.players[3], chips: 1000, bet: 50, betConfirmed: true, hand: [c('10♥'), c('8♠')], stood: true },
      ],
    };

    // b2 tries to stand at 15 -> rejected!
    const badStand = applyXiDachAction(handState, { type: 'STAND', playerId: 'b2' }, rng);
    expect(badStand.ok).toBe(false);

    // b2 hits 5♥ -> 20 points! Now stands cleanly -> enters dealer_turn!
    const hitRes = applyXiDachAction(handState, { type: 'HIT', playerId: 'b2' }, rng);
    expect(hitRes.ok).toBe(true);
    expect(evaluateXiDachHand(hitRes.state.players[1].hand).score).toBe(20);

    const standRes = applyXiDachAction(hitRes.state, { type: 'STAND', playerId: 'b2' }, rng);
    expect(standRes.ok).toBe(true);
    expect(standRes.state.phase).toBe('dealer_turn');
    expect(standRes.state.dealerRevealed).toBe(true);

    // Dealer tries to stand at 14 -> rejected!
    const badDealerStand = applyXiDachAction(standRes.state, { type: 'REVEAL_ALL', playerId: 'b1' }, rng);
    expect(badDealerStand.ok).toBe(false);

    // Dealer hits 3♠ (17) -> then hits 2♠ (19) -> then REVEAL_ALL!
    const dHit1 = applyXiDachAction(standRes.state, { type: 'HIT', playerId: 'b1' }, rng);
    expect(dHit1.ok).toBe(true);
    const dHit2 = applyXiDachAction(dHit1.state, { type: 'HIT', playerId: 'b1' }, rng);
    expect(dHit2.ok).toBe(true);
    expect(evaluateXiDachHand(dHit2.state.players[0].hand).score).toBe(19);

    const reveal = applyXiDachAction(dHit2.state, { type: 'REVEAL_ALL', playerId: 'b1' }, rng);
    expect(reveal.ok).toBe(true);
    const final = reveal.state;
    expect(final.phase).toBe('round_over');

    // Verify exact payouts against Dealer's 19:
    // b2 (20 vs 19) -> win +50 => 1050
    // b3 (Xì Dách vs 19) -> win +100 (2x!) => 1100
    // b4 (18 vs 19) -> lose -50 => 950
    // Dealer net = -50 - 100 + 50 = -100 => 900
    expect(final.players[1].chips).toBe(1050);
    expect(final.players[2].chips).toBe(1100);
    expect(final.players[3].chips).toBe(950);
    expect(final.players[0].chips).toBe(900);
    expect(final.dealerNetChipDelta).toBe(-100);

    // NEXT_HAND rotates dealer to index 1 and auto-rebuys busted players
    const bustedState: XiDachState = {
      ...final,
      players: final.players.map((p, idx) => (idx === 3 ? { ...p, chips: 0 } : p)),
    };
    const nextHand = applyXiDachAction(bustedState, { type: 'NEXT_HAND', playerId: 'b1' }, rng);
    expect(nextHand.ok).toBe(true);
    expect(nextHand.state.round).toBe(2);
    expect(nextHand.state.dealerIndex).toBe(1);
    expect(nextHand.state.phase).toBe('betting');
    expect(nextHand.state.players[3].chips).toBe(1000); // auto-rebuy!
  });

  it('handles 5-card Ngũ Linh auto-stand and both-bust push in engine settlement', () => {
    const rng = createSeededRng(77);
    const base = createInitialXiDachState(twoHumans, DEFAULT_XIDACH_SETTINGS, rng);

    // Player (ly) has 4 cards totaling 14, draws 3♠ -> 17 Ngũ Linh (auto-stands -> dealer_turn!)
    const nguLinhState: XiDachState = {
      ...base,
      phase: 'player_turns',
      dealerIndex: 0,
      currentPlayerIndex: 1,
      deck: [c('10♥'), c('3♠')], // pop() gives 3♠ to ly, then 10♥ to vinh if dealer hits
      players: [
        { ...base.players[0], chips: 1000, bet: 0, betConfirmed: true, hand: [c('10♠'), c('9♣')] }, // 19
        {
          ...base.players[1],
          chips: 1000,
          bet: 50,
          betConfirmed: true,
          hand: [c('2♠'), c('3♣'), c('4♦'), c('5♥')], // 14
        },
      ],
    };

    const hitRes = applyXiDachAction(nguLinhState, { type: 'HIT', playerId: 'ly' }, rng);
    expect(hitRes.ok).toBe(true);
    expect(hitRes.state.lastBanner).toBe('🌟 NGŨ LINH!');
    expect(hitRes.state.players[1].stood).toBe(true);
    expect(hitRes.state.phase).toBe('dealer_turn');

    // Dealer (19) reveals -> Ngũ Linh beats 19 with 2x payout (+100)!
    const revealRes = applyXiDachAction(hitRes.state, { type: 'REVEAL_ALL', playerId: 'vinh' }, rng);
    expect(revealRes.ok).toBe(true);
    expect(revealRes.state.players[1].chips).toBe(1100);
    expect(revealRes.state.players[0].chips).toBe(900);

    // Both bust -> push (0 chip change!)
    const bothBustState: XiDachState = {
      ...base,
      phase: 'dealer_turn',
      dealerIndex: 0,
      currentPlayerIndex: 0,
      dealerRevealed: true,
      deck: [c('K♦')], // pop() gives K♦ -> dealer busts at 24!
      players: [
        { ...base.players[0], chips: 1000, bet: 0, betConfirmed: true, hand: [c('8♠'), c('6♣')] }, // 14
        {
          ...base.players[1],
          chips: 1000,
          bet: 100,
          betConfirmed: true,
          hand: [c('K♠'), c('Q♣'), c('5♦')],
          busted: true,
        },
      ],
    };
    const dealerBust = applyXiDachAction(bothBustState, { type: 'HIT', playerId: 'vinh' }, rng);
    expect(dealerBust.ok).toBe(true);
    expect(dealerBust.state.phase).toBe('round_over');
    expect(dealerBust.state.settlements[0].outcome).toBe('push');
    expect(dealerBust.state.players[0].chips).toBe(1000);
    expect(dealerBust.state.players[1].chips).toBe(1000);
  });

  it('supports REMATCH resetting chips, round, and dealer index cleanly', () => {
    const rng = createSeededRng(88);
    let state = createInitialXiDachState(twoHumans, DEFAULT_XIDACH_SETTINGS, rng);
    state = { ...state, round: 5, dealerIndex: 1 };
    const res = applyXiDachAction(state, { type: 'REMATCH', playerId: 'vinh' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.round).toBe(1);
    expect(res.state.dealerIndex).toBe(0);
    expect(res.state.players.every((p) => p.chips === 1000)).toBe(true);
  });
});

describe('Xì Dách — 30-Hand 4-Bot Full Simulation (Zero Stalls / Zero Negative Chips)', () => {
  it('completes 30 consecutive 4-Bot hands with dealer rotation and 0 errors/stalls', () => {
    const rng = createSeededRng(2026);
    let state = createInitialXiDachState(fourBots, DEFAULT_XIDACH_SETTINGS, rng);

    for (let hand = 1; hand <= 30; hand++) {
      expect(state.round).toBe(hand);
      expect(state.dealerIndex).toBe((hand - 1) % 4);

      let steps = 0;
      const MAX_STEPS = 40;

      while (state.phase !== 'round_over' && steps < MAX_STEPS) {
        const action = getNextXiDachBotAction(state);
        expect(action, `Bot stalled on hand ${hand}, phase ${state.phase}, step ${steps}`).not.toBeNull();

        const res = applyXiDachAction(state, action!, rng);
        expect(
          res.ok,
          `Invalid bot action on hand ${hand}, step ${steps}: ${res.error}`
        ).toBe(true);

        state = res.state;
        steps++;
      }

      expect(state.phase, `Hand ${hand} did not finish within ${MAX_STEPS} steps`).toBe('round_over');
      expect(state.settlements).toHaveLength(3);
      expect(state.players.every((p) => p.chips >= 0)).toBe(true);
      expect(getNextXiDachBotAction(state)).toBeNull();

      if (hand < 30) {
        const nextRes = applyXiDachAction(state, { type: 'NEXT_HAND', playerId: 'b1' }, rng);
        expect(nextRes.ok).toBe(true);
        state = nextRes.state;
      }
    }
  });
});
