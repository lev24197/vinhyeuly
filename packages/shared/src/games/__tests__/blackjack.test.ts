import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BLACKJACK_SETTINGS,
  applyBlackjackAction,
  createInitialBlackjackState,
  evaluateBlackjackHand,
  getNextBlackjackBotAction,
  type BlackjackAction,
  type BlackjackPlayerInput,
  type BlackjackState,
  type RngProvider,
} from '../blackjack/index.js';

function createSeededRng(seed = 55): RngProvider {
  let s = seed >>> 0;
  let now = 1_700_000_000_000;
  return {
    rollDie: () => 3,
    nextFloat: () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    now: () => {
      now += 1000;
      return now;
    },
  };
}

const P1: BlackjackPlayerInput = { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const P2: BlackjackPlayerInput = { id: 'p2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };
const BOTS: BlackjackPlayerInput[] = [
  { id: 'b1', name: 'Mèo AI', avatarId: 'cat', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Cáo AI', avatarId: 'fox', color: '#D97706', isBot: true },
  { id: 'b3', name: 'Gấu Trúc AI', avatarId: 'panda', color: '#059669', isBot: true },
];

describe('Blackjack 21 Casino Engine', () => {
  it('initializes a 4-deck 208-card shoe, evaluates soft/hard totals, and handles unknown action safely', () => {
    const state = createInitialBlackjackState([P1, P2], undefined, createSeededRng());
    expect(state.settings).toEqual(DEFAULT_BLACKJACK_SETTINGS);
    expect(state.shoe).toHaveLength(208);
    expect(state.phase).toBe('betting');

    expect(evaluateBlackjackHand(['AS', 'KH']).isBlackjack).toBe(true);
    expect(evaluateBlackjackHand(['AS', 'KH'], true).isBlackjack).toBe(false); // split 21 is NOT natural BJ
    expect(evaluateBlackjackHand(['AS', '6D'])).toEqual({
      total: 17,
      isSoft: true,
      isBust: false,
      isBlackjack: false,
    });
    expect(evaluateBlackjackHand(['AS', '6D', '9C'])).toEqual({
      total: 16,
      isSoft: false,
      isBust: false,
      isBlackjack: false,
    });

    const bad = applyBlackjackAction(state, { type: 'invalid', playerId: 'p1' } as unknown as BlackjackAction);
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe('Hành động không hợp lệ.');
  });

  it('pays 3:2 on Natural Blackjack, handles Insurance 2:1 when Dealer has Ace+10, and supports Double Down & Split Pairs', () => {
    const rng = createSeededRng(10);
    const pad = new Array<string>(45).fill('2C');
    // 1. Natural Blackjack 3:2 payout (bet 100 -> receives 250 back -> chips = 1150)
    const base = createInitialBlackjackState([P1], undefined, rng);
    // Shoe pops from end: P1 gets AS, KH; Dealer gets 9S, 8D (stands on 17)
    const riggedBJ: BlackjackState = {
      ...base,
      shoe: [...pad, '8D', '9S', 'KH', 'AS'],
    };
    const afterBJ = applyBlackjackAction(riggedBJ, { type: 'place_bet', playerId: 'p1', amount: 100 }, rng);
    expect(afterBJ.ok).toBe(true);
    expect(afterBJ.state.phase).toBe('hand_over');
    expect(afterBJ.state.players[0].hands[0].outcome).toBe('blackjack');
    expect(afterBJ.state.players[0].chips).toBe(1150);

    // 2. Insurance 2:1 payout when Dealer shows Ace and has 10 underneath
    const riggedIns: BlackjackState = {
      ...base,
      shoe: [...pad, 'KD', 'AS', '9H', '10S'], // P1: 10S, 9H (19); Dealer: AS (up), KD (BJ!)
    };
    let sIns = applyBlackjackAction(riggedIns, { type: 'place_bet', playerId: 'p1', amount: 100 }, rng).state;
    expect(sIns.phase).toBe('insurance');
    sIns = applyBlackjackAction(sIns, { type: 'take_insurance', playerId: 'p1' }, rng).state;
    expect(sIns.phase).toBe('hand_over');
    // Main bet 100 lost (-100), Insurance 50 won 2:1 (+100 net) -> break even at 1000!
    expect(sIns.players[0].chips).toBe(1000);

    // 3. Split Pairs (8S, 8H) into 2 active hands + Double Down on Hand 1!
    const riggedSplit: BlackjackState = {
      ...base,
      // Pop order: P1 c1=8S, P1 c2=8H, Dealer up=6D, Dealer hole=10S,
      // Split draw h1=3C (total 11 -> Double draws 10H = 21!), Split draw h2=10C (total 18 -> Stand!),
      // Dealer draws 9C (16+9=25 Bust!)
      shoe: [...pad, '9C', '10H', '10C', '3C', '10S', '6D', '8H', '8S'],
    };
    let sSplit = applyBlackjackAction(riggedSplit, { type: 'place_bet', playerId: 'p1', amount: 100 }, rng).state;
    expect(sSplit.phase).toBe('player_turns');
    sSplit = applyBlackjackAction(sSplit, { type: 'split', playerId: 'p1' }, rng).state;
    expect(sSplit.players[0].hands).toHaveLength(2);
    expect(sSplit.players[0].chips).toBe(800); // two 100 bets

    // Double Down on Hand 0 (8+3=11 -> gets 10H = 21, bet becomes 200)
    sSplit = applyBlackjackAction(sSplit, { type: 'double', playerId: 'p1' }, rng).state;
    expect(sSplit.activeHandIndex).toBe(1);
    expect(sSplit.players[0].hands[0].bet).toBe(200);
    expect(sSplit.players[0].chips).toBe(700);

    // Stand on Hand 1 (8+10=18) -> Dealer draws 9C and busts -> both hands win!
    sSplit = applyBlackjackAction(sSplit, { type: 'stand', playerId: 'p1' }, rng).state;
    expect(sSplit.phase).toBe('hand_over');
    expect(sSplit.players[0].hands[0].outcome).toBe('win');
    expect(sSplit.players[0].hands[1].outcome).toBe('win');
    expect(sSplit.players[0].chips).toBe(700 + 400 + 200); // 1300!
  });

  it('auto-refills busted chips on next_round and runs a 20-hand 3-Bot simulation with 0 stalls', () => {
    const rng = createSeededRng(2026);
    let state = createInitialBlackjackState(BOTS, undefined, rng);

    for (let hand = 1; hand <= 20; hand++) {
      let safety = 0;
      while (state.phase !== 'hand_over' && safety < 50) {
        const action = getNextBlackjackBotAction(state);
        expect(action, `Bot stalled hand ${hand} phase ${state.phase}`).not.toBeNull();
        const res = applyBlackjackAction(state, action!, rng);
        expect(res.ok, res.error).toBe(true);
        state = res.state;
        for (const p of state.players) {
          expect(p.chips).toBeGreaterThanOrEqual(0);
        }
        safety++;
      }
      expect(state.phase).toBe('hand_over');

      if (hand < 20) {
        // Force a bust on b1 on hand 10 to prove auto-refill works
        if (hand === 10) {
          state = {
            ...state,
            players: state.players.map((p, idx) => (idx === 0 ? { ...p, chips: 0 } : p)),
          };
        }
        const next = applyBlackjackAction(state, { type: 'next_round', playerId: 'b1' }, rng);
        expect(next.ok).toBe(true);
        state = next.state;
        if (hand === 10) {
          expect(state.players[0].chips).toBe(1000);
          expect(state.players[0].rebuys).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });
});
