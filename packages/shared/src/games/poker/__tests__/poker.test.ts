import { describe, expect, it } from 'vitest';
import {
  DEFAULT_POKER_SETTINGS,
  POKER_DECK,
  applyPokerAction,
  comparePokerHands,
  createInitialPokerState,
  evaluateHoldemBestFive,
  getNextPokerBotAction,
  type PokerPlayerInput,
  type PokerState,
  type RngProvider,
} from '../index.js';

function createSeededRng(seed = 2026): RngProvider {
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

const P1: PokerPlayerInput = { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const P2: PokerPlayerInput = { id: 'p2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };
const P3: PokerPlayerInput = { id: 'p3', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706' };

const BOTS: PokerPlayerInput[] = [
  { id: 'b1', name: 'Mèo AI', avatarId: 'cat', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Cáo AI', avatarId: 'fox', color: '#D97706', isBot: true },
  { id: 'b3', name: 'Gấu Trúc AI', avatarId: 'panda', color: '#059669', isBot: true },
  { id: 'b4', name: 'Vịt AI', avatarId: 'duck', color: '#9333EA', isBot: true },
];

describe('Poker Texas Hold\'em — 7-card best-5 hand evaluation', () => {
  it('has a valid 52-card unique deck', () => {
    expect(POKER_DECK).toHaveLength(52);
    expect(new Set(POKER_DECK).size).toBe(52);
  });

  it('ranks all 10 official Hold\'em hands strictly, including A-2-3-4-5 wheel straight', () => {
    const royalFlush = evaluateHoldemBestFive(['10H', 'JH', 'QH', 'KH', 'AH', '2C', '3D']);
    const straightFlush = evaluateHoldemBestFive(['5S', '6S', '7S', '8S', '9S', 'KD', '2C']);
    const wheelSF = evaluateHoldemBestFive(['AC', '2C', '3C', '4C', '5C', 'KH', 'QD']);
    const fourOfKind = evaluateHoldemBestFive(['QS', 'QC', 'QD', 'QH', 'AS', '2C', '3D']);
    const fullHouse = evaluateHoldemBestFive(['KS', 'KC', 'KD', '9H', '9S', '2D', '4C']);
    const flush = evaluateHoldemBestFive(['2H', '5H', '9H', 'JH', 'AH', 'KS', 'QD']);
    const broadwayStraight = evaluateHoldemBestFive(['10S', 'JC', 'QD', 'KH', 'AS', '2C', '2D']);
    const sixHighStraight = evaluateHoldemBestFive(['2S', '3C', '4D', '5H', '6S', 'KC', '9D']);
    const wheelStraight = evaluateHoldemBestFive(['AS', '2C', '3D', '4H', '5S', 'KC', '9D']);
    const threeOfKind = evaluateHoldemBestFive(['8S', '8C', '8D', 'AH', 'KS', '2C', '4D']);
    const twoPair = evaluateHoldemBestFive(['AS', 'AC', 'KD', 'KH', '10S', '3C', '2D']);
    const onePair = evaluateHoldemBestFive(['JS', 'JC', 'AD', 'KH', '9S', '3C', '2D']);
    const highCard = evaluateHoldemBestFive(['AS', 'KC', 'QD', '9H', '7S', '3C', '2D']);

    expect(royalFlush.category).toBe('royal_flush');
    expect(straightFlush.category).toBe('straight_flush');
    expect(wheelSF.category).toBe('straight_flush');
    expect(fourOfKind.category).toBe('four_of_a_kind');
    expect(fullHouse.category).toBe('full_house');
    expect(flush.category).toBe('flush');
    expect(broadwayStraight.category).toBe('straight');
    expect(sixHighStraight.category).toBe('straight');
    expect(wheelStraight.category).toBe('straight');
    expect(wheelStraight.tieBreakers[0]).toBe(3); // 5-high wheel (rankValue 3)
    expect(threeOfKind.category).toBe('three_of_a_kind');
    expect(twoPair.category).toBe('two_pair');
    expect(onePair.category).toBe('one_pair');
    expect(highCard.category).toBe('high_card');

    const ordered = [
      royalFlush,
      straightFlush,
      wheelSF,
      fourOfKind,
      fullHouse,
      flush,
      broadwayStraight,
      sixHighStraight,
      wheelStraight,
      threeOfKind,
      twoPair,
      onePair,
      highCard,
    ];

    for (let i = 0; i < ordered.length - 1; i++) {
      expect(
        comparePokerHands(ordered[i], ordered[i + 1]),
        `${ordered[i].label} should beat ${ordered[i + 1].label}`
      ).toBeGreaterThan(0);
    }
  });

  it('resolves kickers accurately and produces 0 for exact split-pot ties regardless of suits', () => {
    const board = ['AS', '7D', '4C', '2H', '9S'];
    const pairAceKingKicker = evaluateHoldemBestFive(['AH', 'KC', ...board]);
    const pairAceQueenKicker = evaluateHoldemBestFive(['AD', 'QH', ...board]);
    expect(comparePokerHands(pairAceKingKicker, pairAceQueenKicker)).toBeGreaterThan(0);

    // Exact tie: both players have Ace-King two pair with identical kicker (suits do NOT break ties!)
    const splitBoard = ['AD', 'KC', 'QH', '3S', '2D'];
    const handA = evaluateHoldemBestFive(['AS', 'KH', ...splitBoard]);
    const handB = evaluateHoldemBestFive(['AC', 'KS', ...splitBoard]);
    expect(comparePokerHands(handA, handB)).toBe(0);
  });
});

describe('Poker Texas Hold\'em — heads-up blinds, 4 streets, Fold, split pot & side pots', () => {
  it('enforces official heads-up blind order and progresses preflop -> flop -> turn -> river -> showdown', () => {
    const rng = createSeededRng(10);
    let state = createInitialPokerState([P1, P2], undefined, rng);
    expect(state.settings).toEqual(DEFAULT_POKER_SETTINGS);
    expect(state.phase).toBe('preflop');
    expect(state.communityCards).toHaveLength(0);

    // Heads-up: Dealer (P1) posts SB (10) and acts FIRST pre-flop!
    expect(state.dealerIndex).toBe(0);
    expect(state.smallBlindIndex).toBe(0);
    expect(state.bigBlindIndex).toBe(1);
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.players[0].chips).toBe(990);
    expect(state.players[1].chips).toBe(980);
    expect(state.pot).toBe(30);

    // P1 cannot CHECK facing BB
    expect(applyPokerAction(state, { type: 'CHECK', playerId: 'p1' }, rng).ok).toBe(false);

    // P1 calls 10 -> action goes to BB (P2) for BB option!
    state = applyPokerAction(state, { type: 'CALL', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('preflop');
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.pot).toBe(40);

    // P2 checks BB -> Flop (3 community cards)! Post-flop, non-dealer (P2) acts FIRST!
    state = applyPokerAction(state, { type: 'CHECK', playerId: 'p2' }, rng).state;
    expect(state.phase).toBe('flop');
    expect(state.communityCards).toHaveLength(3);
    expect(state.currentPlayerIndex).toBe(1);

    // Flop check-check -> Turn (4 community cards)
    state = applyPokerAction(state, { type: 'CHECK', playerId: 'p2' }, rng).state;
    state = applyPokerAction(state, { type: 'CHECK', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('turn');
    expect(state.communityCards).toHaveLength(4);
    expect(state.currentPlayerIndex).toBe(1);

    // Turn check-check -> River (5 community cards)
    state = applyPokerAction(state, { type: 'CHECK', playerId: 'p2' }, rng).state;
    state = applyPokerAction(state, { type: 'CHECK', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('river');
    expect(state.communityCards).toHaveLength(5);
    expect(state.currentPlayerIndex).toBe(1);

    // River check-check -> Showdown!
    state = applyPokerAction(state, { type: 'CHECK', playerId: 'p2' }, rng).state;
    state = applyPokerAction(state, { type: 'CHECK', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('showdown');
    expect(state.players[0].chips + state.players[1].chips).toBe(2000);
  });

  it('awards instant pot on FOLD and splits pot evenly on identical Showdown hands', () => {
    const rng = createSeededRng(20);
    const s0 = createInitialPokerState([P1, P2], undefined, rng);
    const folded = applyPokerAction(s0, { type: 'FOLD', playerId: 'p1' }, rng);
    expect(folded.ok).toBe(true);
    expect(folded.state.phase).toBe('showdown');
    expect(folded.state.showdownByFold).toBe(true);
    expect(folded.state.winnerId).toBe('p2');
    expect(folded.state.players[1].chips).toBe(1010);
    expect(folded.state.players[0].chips).toBe(990);

    // Rig a Royal Flush on the community board so both players split a 200-chip pot evenly (100 each)
    const rigged: PokerState = {
      ...s0,
      phase: 'river',
      communityCards: ['10H', 'JH', 'QH', 'KH', 'AH'],
      pot: 200,
      currentBet: 0,
      currentPlayerIndex: 1,
      players: [
        { ...s0.players[0], cards: ['2S', '3C'], chips: 900, streetBet: 0, totalContributed: 100, hasActed: false },
        { ...s0.players[1], cards: ['4D', '5C'], chips: 900, streetBet: 0, totalContributed: 100, hasActed: false },
      ],
    };
    const r1 = applyPokerAction(rigged, { type: 'CHECK', playerId: 'p2' }, rng).state;
    const r2 = applyPokerAction(r1, { type: 'CHECK', playerId: 'p1' }, rng).state;
    expect(r2.phase).toBe('showdown');
    expect(r2.winnerIds).toHaveLength(2);
    expect(r2.payouts.p1).toBe(100);
    expect(r2.payouts.p2).toBe(100);
    expect(r2.players[0].chips).toBe(1000);
    expect(r2.players[1].chips).toBe(1000);
  });

  it('runs out all 5 board cards on All-In and settles 3-way side pots with exact chip conservation', () => {
    const rng = createSeededRng(33);
    const base = createInitialPokerState([P1, P2, P3], undefined, rng);

    // 3 players with unequal stacks pre-flop:
    // P1 (200 total, AA -> wins Main Pot 600!)
    // P2 (500 total, KK -> wins Side Pot 600!)
    // P3 (1000 total, QQ -> gets uncalled 500 excess refunded!)
    const rigged: PokerState = {
      ...base,
      phase: 'preflop',
      communityCards: [],
      deck: ['2C', '7D', '9S', '4H', '8C'], // No A/K/Q on board -> AA > KK > QQ
      pot: 30,
      currentBet: 20,
      currentPlayerIndex: 0,
      players: [
        { ...base.players[0], cards: ['AS', 'AD'], chips: 200, streetBet: 0, totalContributed: 0, allIn: false, folded: false, hasActed: false },
        { ...base.players[1], cards: ['KS', 'KD'], chips: 490, streetBet: 10, totalContributed: 10, allIn: false, folded: false, hasActed: false },
        { ...base.players[2], cards: ['QS', 'QD'], chips: 980, streetBet: 20, totalContributed: 20, allIn: false, folded: false, hasActed: false },
      ],
    };

    const s1 = applyPokerAction(rigged, { type: 'ALL_IN', playerId: 'p1' }, rng).state; // total 200
    const s2 = applyPokerAction(s1, { type: 'ALL_IN', playerId: 'p2' }, rng).state;     // total 500
    const s3 = applyPokerAction(s2, { type: 'ALL_IN', playerId: 'p3' }, rng).state;     // total 1000 -> auto runout!

    expect(s3.phase).toBe('showdown');
    expect(s3.communityCards).toHaveLength(5);
    expect(s3.players[0].chips).toBe(600); // Main pot 200 * 3
    expect(s3.players[1].chips).toBe(600); // Side pot (500 - 200) * 2
    expect(s3.players[2].chips).toBe(500); // Uncalled excess (1000 - 500) refunded!
    expect(s3.players[0].chips + s3.players[1].chips + s3.players[2].chips).toBe(1700);

    // NEXT_HAND rotates Dealer button & REMATCH resets stacks cleanly
    const nextHand = applyPokerAction(s3, { type: 'NEXT_HAND', playerId: 'p1' }, rng).state;
    expect(nextHand.handNumber).toBe(2);
    expect(nextHand.dealerIndex).toBe(1);

    const rematch = applyPokerAction(nextHand, { type: 'REMATCH', playerId: 'p1' }, rng).state;
    expect(rematch.handNumber).toBe(1);
    expect(rematch.dealerIndex).toBe(0);
    expect(rematch.players.reduce((sum, p) => sum + p.chips, 0) + rematch.pot).toBe(3000);
  });
});

describe('Poker Bot AI — 25-hand 4-Bot stress simulation', () => {
  it('completes 25 full 4-Bot hands with 0 stalls, 0 negative chips, and 100% chip conservation', () => {
    const rng = createSeededRng(777);
    let state = createInitialPokerState(BOTS, undefined, rng);

    for (let hand = 1; hand <= 25; hand++) {
      expect(state.handNumber).toBe(hand);
      const startTotalChips = state.players.reduce((s, p) => s + p.chips, 0) + state.pot;

      let steps = 0;
      while (state.phase !== 'showdown' && steps < 120) {
        const action = getNextPokerBotAction(state);
        expect(action, `Bot stalled on hand ${hand} phase ${state.phase} step ${steps}`).not.toBeNull();
        const res = applyPokerAction(state, action!, rng);
        expect(
          res.ok,
          `Hand ${hand} step ${steps} action ${action!.type} failed: ${res.error}`
        ).toBe(true);
        state = res.state;

        // Exact chip conservation & non-negativity at every intermediate step
        let liveChips = 0;
        for (const p of state.players) {
          expect(p.chips).toBeGreaterThanOrEqual(0);
          liveChips += p.chips;
        }
        if (state.phase !== 'showdown') {
          expect(liveChips + state.pot).toBe(startTotalChips);
        }
        steps++;
      }

      expect(state.phase).toBe('showdown');
      expect(state.winnerIds.length).toBeGreaterThanOrEqual(1);
      const endTotalChips = state.players.reduce((s, p) => s + p.chips, 0);
      expect(endTotalChips).toBe(startTotalChips);

      if (hand < 25) {
        const nextRes = applyPokerAction(state, { type: 'NEXT_HAND', playerId: BOTS[0].id }, rng);
        expect(nextRes.ok).toBe(true);
        state = nextRes.state;
      }
    }
  });
});
