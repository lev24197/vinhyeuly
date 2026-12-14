import { describe, expect, it } from 'vitest';
import {
  DEFAULT_XITO_SETTINGS,
  XITO_DECK,
  applyXiToAction,
  compareXiToHands,
  createInitialXiToState,
  evaluateVisibleStudHand,
  evaluateXiToHand,
  getNextXiToBotAction,
  parseXiToCard,
  type RngProvider,
  type XiToPlayerInput,
  type XiToState,
} from '../index.js';

function createSeededRng(seed = 888): RngProvider {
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

const P1: XiToPlayerInput = { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const P2: XiToPlayerInput = { id: 'p2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };
const P3: XiToPlayerInput = { id: 'p3', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706' };

const BOTS: XiToPlayerInput[] = [
  { id: 'b1', name: 'Mèo AI', avatarId: 'cat', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Cáo AI', avatarId: 'fox', color: '#D97706', isBot: true },
  { id: 'b3', name: 'Gấu Trúc AI', avatarId: 'panda', color: '#059669', isBot: true },
  { id: 'b4', name: 'Vịt AI', avatarId: 'duck', color: '#9333EA', isBot: true },
];

describe('Xì Tố 5 Lá — 32-card deck & 9 hand ranks + Vietnamese suit tie-breakers', () => {
  it('uses an exact 32-card deck (7..A only) and rejects 2..6', () => {
    expect(XITO_DECK).toHaveLength(32);
    expect(new Set(XITO_DECK).size).toBe(32);
    for (const cid of XITO_DECK) {
      expect(['7', '8', '9', '10', 'J', 'Q', 'K', 'A']).toContain(parseXiToCard(cid).rank);
    }
    expect(() => parseXiToCard('2S')).toThrow();
    expect(() => parseXiToCard('6H')).toThrow();
  });

  it('ranks all 9 Xì Tố hands strictly and applies ♠ < ♣ < ♦ < ♥ suit tie-breakers', () => {
    const tpsHigh = evaluateXiToHand(['10H', 'JH', 'QH', 'KH', 'AH']);
    const tpsLow = evaluateXiToHand(['7S', '8S', '9S', '10S', 'JS']);
    const tuQuy = evaluateXiToHand(['QS', 'QC', 'QD', 'QH', 'AS']);
    const cuLu = evaluateXiToHand(['KS', 'KC', 'KD', '8H', '8S']);
    const thungHeart = evaluateXiToHand(['7H', '9H', 'JH', 'KH', 'AH']);
    const thungSpade = evaluateXiToHand(['7S', '9S', 'JS', 'KS', 'AS']);
    const sanhAceHeart = evaluateXiToHand(['10S', 'JC', 'QD', 'KS', 'AH']);
    const sanhAceSpade = evaluateXiToHand(['10H', 'JD', 'QC', 'KH', 'AS']);
    const samCo = evaluateXiToHand(['9S', '9C', '9D', 'AH', 'KS']);
    const thu = evaluateXiToHand(['AS', 'AC', 'KD', 'KH', '10S']);
    const doiHeart = evaluateXiToHand(['JH', 'JC', 'AD', 'KS', '9S']);
    const doiSpade = evaluateXiToHand(['JS', 'JD', 'AC', 'KH', '9D']);
    const mauThauHeart = evaluateXiToHand(['AH', 'KS', 'QD', '9C', '7S']);
    const mauThauSpade = evaluateXiToHand(['AS', 'KC', 'QH', '9D', '7C']);

    expect(tpsHigh.category).toBe('straight_flush');
    expect(tuQuy.category).toBe('four_of_a_kind');
    expect(cuLu.category).toBe('full_house');
    expect(thungHeart.category).toBe('flush');
    expect(sanhAceHeart.category).toBe('straight');
    expect(samCo.category).toBe('three_of_a_kind');
    expect(thu.category).toBe('two_pair');
    expect(doiHeart.category).toBe('one_pair');
    expect(mauThauHeart.category).toBe('high_card');

    const ordered = [
      tpsHigh,
      tpsLow,
      tuQuy,
      cuLu,
      thungHeart,
      thungSpade,
      sanhAceHeart,
      sanhAceSpade,
      samCo,
      thu,
      doiHeart,
      doiSpade,
      mauThauHeart,
      mauThauSpade,
    ];

    for (let i = 0; i < ordered.length - 1; i++) {
      expect(
        compareXiToHands(ordered[i], ordered[i + 1]),
        `${ordered[i].label} should beat ${ordered[i + 1].label}`
      ).toBeGreaterThan(0);
    }
  });
});

describe('Xì Tố 5 Lá — 4 stud streets, visible lead order, Fold, All-In runout & side pots', () => {
  it('picks highest visible stud hand to lead each street across street_2..street_5 -> showdown', () => {
    const rng = createSeededRng(15);
    const base = createInitialXiToState([P1, P2], undefined, rng);
    expect(base.settings).toEqual(DEFAULT_XITO_SETTINGS);
    expect(base.phase).toBe('street_2');
    expect(base.pot).toBe(40);

    // Rig initial 2 cards & deck so P2 leads street_2 (A♥ > K♠),
    // then on street_3 P1 catches a visible Pair of K (K♠ K♦ > A♥ 7♣) so lead flips to P1!
    let state: XiToState = {
      ...base,
      currentPlayerIndex: 1,
      players: [
        { ...base.players[0], cards: ['8S', 'KS'] }, // visible: K♠
        { ...base.players[1], cards: ['9C', 'AH'] }, // visible: A♥ (leads street_2!)
      ],
      deck: ['KD', '7C', '10S', '10H', 'JH', 'JD'], // street_3: P1 gets K♦ (Pair K!), P2 gets 7♣
    };

    expect(
      compareXiToHands(
        evaluateVisibleStudHand(state.players[1].cards.slice(1)),
        evaluateVisibleStudHand(state.players[0].cards.slice(1))
      )
    ).toBeGreaterThan(0);

    // street_2 check-check -> street_3 (3 cards each)
    state = applyXiToAction(state, { type: 'CHECK', playerId: 'p2' }, rng).state;
    state = applyXiToAction(state, { type: 'CHECK', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('street_3');
    expect(state.players[0].cards).toHaveLength(3);
    expect(state.players[1].cards).toHaveLength(3);
    // Visible Pair K (P1) beats visible A♥-7♣ (P2) -> P1 leads street_3!
    expect(state.currentPlayerIndex).toBe(0);

    // street_3 -> street_4 -> street_5 -> showdown
    state = applyXiToAction(state, { type: 'CHECK', playerId: 'p1' }, rng).state;
    state = applyXiToAction(state, { type: 'CHECK', playerId: 'p2' }, rng).state;
    expect(state.phase).toBe('street_4');
    expect(state.players[0].cards).toHaveLength(4);

    state = applyXiToAction(state, { type: 'CHECK', playerId: state.players[state.currentPlayerIndex].id }, rng).state;
    state = applyXiToAction(state, { type: 'CHECK', playerId: state.players[state.currentPlayerIndex].id }, rng).state;
    expect(state.phase).toBe('street_5');
    expect(state.players[0].cards).toHaveLength(5);

    state = applyXiToAction(state, { type: 'CHECK', playerId: state.players[state.currentPlayerIndex].id }, rng).state;
    state = applyXiToAction(state, { type: 'CHECK', playerId: state.players[state.currentPlayerIndex].id }, rng).state;
    expect(state.phase).toBe('showdown');
    expect(state.players[0].chips + state.players[1].chips).toBe(2000);
  });

  it('handles FOLD instant win, All-In 5-card runout & 3-way side-pot chip conservation', () => {
    const rng = createSeededRng(42);
    const s0 = createInitialXiToState([P1, P2], undefined, rng);
    const leaderId = s0.players[s0.currentPlayerIndex].id;
    const survivorId = s0.players[1 - s0.currentPlayerIndex].id;
    const foldRes = applyXiToAction(s0, { type: 'FOLD', playerId: leaderId }, rng);
    expect(foldRes.ok).toBe(true);
    expect(foldRes.state.phase).toBe('showdown');
    expect(foldRes.state.winnerId).toBe(survivorId);
    expect(foldRes.state.players.find((p) => p.id === survivorId)!.chips).toBe(1020);

    // 3-way unequal All-In on street_2 -> auto-deals up to 5 cards and settles exact side pots!
    const base3 = createInitialXiToState([P1, P2, P3], undefined, rng);
    const rigged3: XiToState = {
      ...base3,
      phase: 'street_2',
      currentPlayerIndex: 0,
      pot: 60,
      currentBet: 0,
      players: [
        // P1: 200 total, gets Tứ Quý A (wins Main Pot 600!)
        { ...base3.players[0], chips: 180, totalContributed: 20, streetBet: 0, cards: ['AS', 'AC'] },
        // P2: 500 total, gets Tứ Quý K (wins Side Pot 600!)
        { ...base3.players[1], chips: 480, totalContributed: 20, streetBet: 0, cards: ['KS', 'KC'] },
        // P3: 1000 total, gets weaker hand (gets uncalled 500 excess refunded!)
        { ...base3.players[2], chips: 980, totalContributed: 20, streetBet: 0, cards: ['7S', '8C'] },
      ],
      // Remaining cards dealt sequentially per contender in settleShowdown:
      // P1 gets AD, AH, QS (Tứ Quý A); P2 gets KD, KH, JS (Tứ Quý K); P3 gets 9D, 10H, QC
      deck: ['AD', 'AH', 'QS', 'KD', 'KH', 'JS', '9D', '10H', 'QC'],
    };

    const a1 = applyXiToAction(rigged3, { type: 'ALL_IN', playerId: 'p1' }, rng).state;
    const a2 = applyXiToAction(a1, { type: 'ALL_IN', playerId: 'p2' }, rng).state;
    const a3 = applyXiToAction(a2, { type: 'ALL_IN', playerId: 'p3' }, rng).state;

    expect(a3.phase).toBe('showdown');
    expect(a3.players.every((p) => p.cards.length === 5)).toBe(true);
    expect(a3.players[0].chips).toBe(600);
    expect(a3.players[1].chips).toBe(600);
    expect(a3.players[2].chips).toBe(500);
    expect(a3.players[0].chips + a3.players[1].chips + a3.players[2].chips).toBe(1700);
  });
});

describe('Xì Tố Bot AI — 25-hand 4-Bot stress simulation', () => {
  it('completes 25 full 4-Bot hands with 0 stalls, 0 negative chips, and 100% chip conservation', () => {
    const rng = createSeededRng(2026);
    let state = createInitialXiToState(BOTS, undefined, rng);

    for (let hand = 1; hand <= 25; hand++) {
      expect(state.handNumber).toBe(hand);
      const startTotalChips = state.players.reduce((s, p) => s + p.chips, 0) + state.pot;

      let steps = 0;
      while (state.phase !== 'showdown' && steps < 120) {
        const action = getNextXiToBotAction(state);
        expect(action, `Bot stalled hand ${hand} phase ${state.phase} step ${steps}`).not.toBeNull();
        const res = applyXiToAction(state, action!, rng);
        expect(res.ok, `Hand ${hand} step ${steps} failed: ${res.error}`).toBe(true);
        state = res.state;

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
      expect(state.players.reduce((s, p) => s + p.chips, 0)).toBe(startTotalChips);

      if (hand < 25) {
        const nextRes = applyXiToAction(state, { type: 'NEXT_HAND', playerId: BOTS[0].id }, rng);
        expect(nextRes.ok).toBe(true);
        state = nextRes.state;
      }
    }
  });
});
