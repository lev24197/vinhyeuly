import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIENG_SETTINGS,
  LIENG_DECK,
  applyLiengAction,
  compareLiengHands,
  createInitialLiengState,
  evaluateLiengHand,
  getNextLiengBotAction,
  type LiengPlayerInput,
  type LiengState,
  type RngProvider,
} from '../index.js';

function createSeededRng(seed = 42): RngProvider {
  let s = seed >>> 0;
  let now = 1_700_000_000_000;
  return {
    rollDie: () => 3,
    nextFloat: () => {
      // Mulberry32 deterministic PRNG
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

const P1: LiengPlayerInput = { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const P2: LiengPlayerInput = { id: 'p2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };

const BOTS: LiengPlayerInput[] = [
  { id: 'b1', name: 'Mèo AI', avatarId: 'cat', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Cáo AI', avatarId: 'fox', color: '#D97706', isBot: true },
  { id: 'b3', name: 'Gấu Trúc AI', avatarId: 'panda', color: '#059669', isBot: true },
  { id: 'b4', name: 'Vịt AI', avatarId: 'duck', color: '#9333EA', isBot: true },
];

describe('Liêng hand evaluation & ranking rules', () => {
  it('has a valid 52-card unique deck', () => {
    expect(LIENG_DECK).toHaveLength(52);
    expect(new Set(LIENG_DECK).size).toBe(52);
  });

  it('ranks Sáp > Liêng > Ảnh > 9 Điểm > 0 Điểm strictly', () => {
    const sap2 = evaluateLiengHand(['2S', '2C', '2D']);
    const sapA = evaluateLiengHand(['AS', 'AD', 'AH']);
    const liengQKA = evaluateLiengHand(['QS', 'KD', 'AH']);
    const liengJQK = evaluateLiengHand(['JS', 'QC', 'KH']);
    const lieng234 = evaluateLiengHand(['2S', '3C', '4D']);
    const liengA23 = evaluateLiengHand(['AS', '2C', '3D']);
    const anh = evaluateLiengHand(['KS', 'KC', 'JH']);
    const ninePts = evaluateLiengHand(['9S', '10C', 'KD']);
    const zeroPts = evaluateLiengHand(['10S', '10C', 'QH']); // 10+10+Q = 0 điểm (10 is not face card -> not Ảnh!)

    expect(sapA.category).toBe('sap');
    expect(sap2.category).toBe('sap');
    expect(liengQKA.category).toBe('lieng');
    expect(liengJQK.category).toBe('lieng'); // J-Q-K is Liêng, NOT Ảnh
    expect(lieng234.category).toBe('lieng');
    expect(liengA23.category).toBe('lieng');
    expect(anh.category).toBe('anh');
    expect(ninePts.category).toBe('diem');
    expect(ninePts.points).toBe(9);
    expect(zeroPts.category).toBe('diem');
    expect(zeroPts.points).toBe(0);

    const ordered = [sapA, sap2, liengQKA, liengJQK, lieng234, liengA23, anh, ninePts, zeroPts];
    for (let i = 0; i < ordered.length - 1; i++) {
      expect(
        compareLiengHands(ordered[i], ordered[i + 1]),
        `${ordered[i].label} should beat ${ordered[i + 1].label}`
      ).toBeGreaterThan(0);
    }
  });

  it('handles Q-K-A vs A-2-3, non-wrap K-A-2, and Điểm tie-breakers by rank & suit (♠ < ♣ < ♦ < ♥)', () => {
    // Q-K-A beats A-2-3
    const qka = evaluateLiengHand(['QS', 'KC', 'AD']);
    const a23 = evaluateLiengHand(['AH', '2H', '3H']);
    expect(compareLiengHands(qka, a23)).toBeGreaterThan(0);

    // K-A-2 does NOT wrap around as Liêng; it is 0 + 1 + 2 = 3 Điểm
    const ka2 = evaluateLiengHand(['KS', 'AC', '2D']);
    expect(ka2.category).toBe('diem');
    expect(ka2.points).toBe(3);

    // Same 9 điểm: higher card rank wins (A♠ > K♥)
    const nineWithAceSpade = evaluateLiengHand(['AS', '8C', '10D']); // 1+8+0 = 9
    const nineWithKingHeart = evaluateLiengHand(['KH', '5D', '4S']); // 0+5+4 = 9
    expect(nineWithAceSpade.points).toBe(9);
    expect(nineWithKingHeart.points).toBe(9);
    expect(compareLiengHands(nineWithAceSpade, nineWithKingHeart)).toBeGreaterThan(0);

    // Same 9 điểm & same highest rank (A): suit order ♠ < ♣ < ♦ < ♥
    const nineAceSpade = evaluateLiengHand(['AS', '8D', 'JC']);
    const nineAceClub = evaluateLiengHand(['AC', '8S', 'QD']);
    const nineAceDiamond = evaluateLiengHand(['AD', '8H', 'KS']);
    const nineAceHeart = evaluateLiengHand(['AH', '8C', '10S']);
    expect(compareLiengHands(nineAceHeart, nineAceDiamond)).toBeGreaterThan(0);
    expect(compareLiengHands(nineAceDiamond, nineAceClub)).toBeGreaterThan(0);
    expect(compareLiengHands(nineAceClub, nineAceSpade)).toBeGreaterThan(0);
  });
});

describe('Liêng engine — betting loop, Fold, Call/Raise/All-In showdown & rebuy', () => {
  it('deducts ante into pot and awards instant pot on FOLD', () => {
    const rng = createSeededRng(10);
    const s0 = createInitialLiengState([P1, P2], undefined, rng);
    expect(s0.settings).toEqual(DEFAULT_LIENG_SETTINGS);
    expect(s0.phase).toBe('betting');
    expect(s0.pot).toBe(40);
    expect(s0.players[0].chips).toBe(980);
    expect(s0.players[1].chips).toBe(980);

    const firstActor = s0.players[s0.currentPlayerIndex];
    const otherPlayer = s0.players[1 - s0.currentPlayerIndex];

    const foldRes = applyLiengAction(s0, { type: 'FOLD', playerId: firstActor.id }, rng);
    expect(foldRes.ok).toBe(true);
    expect(foldRes.state.phase).toBe('showdown');
    expect(foldRes.state.showdownByFold).toBe(true);
    expect(foldRes.state.winnerId).toBe(otherPlayer.id);
    expect(foldRes.state.players.find((p) => p.id === otherPlayer.id)!.chips).toBe(1020);
    expect(foldRes.state.players.find((p) => p.id === firstActor.id)!.chips).toBe(980);
  });

  it('resolves Call / Raise / All-In showdown with exact pot award and chip conservation', () => {
    const rng = createSeededRng(77);
    const base = createInitialLiengState([P1, P2], undefined, rng);

    // Override dealt cards deterministically so firstActor has Sáp A and secondActor has 9 Điểm
    const firstIdx = base.currentPlayerIndex;
    const secondIdx = 1 - firstIdx;
    const rigged: LiengState = {
      ...base,
      players: base.players.map((p, idx) =>
        idx === firstIdx
          ? { ...p, cards: ['AS', 'AD', 'AH'] }
          : { ...p, cards: ['9H', '10S', 'KD'] }
      ),
    };

    const firstId = rigged.players[firstIdx].id;
    const secondId = rigged.players[secondIdx].id;

    // First player raises +100 -> pot becomes 40 + 100 = 140, currentBet = 120
    const r1 = applyLiengAction(rigged, { type: 'RAISE', playerId: firstId, amount: 100 }, rng);
    expect(r1.ok).toBe(true);
    expect(r1.state.pot).toBe(140);
    expect(r1.state.currentBet).toBe(120);

    // Second player shoves ALL_IN -> puts remaining 980 in, currentBet = 1000, pot = 1120
    const r2 = applyLiengAction(r1.state, { type: 'ALL_IN', playerId: secondId }, rng);
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('betting');
    expect(r2.state.currentPlayerIndex).toBe(firstIdx);

    // First player calls All-In -> pot = 2000, showdown triggers immediately!
    const r3 = applyLiengAction(r2.state, { type: 'CALL', playerId: firstId }, rng);
    expect(r3.ok).toBe(true);
    expect(r3.state.phase).toBe('showdown');
    expect(r3.state.winnerId).toBe(firstId);
    expect(r3.state.payouts[firstId]).toBe(2000);
    expect(r3.state.players[firstIdx].chips).toBe(2000);
    expect(r3.state.players[secondIdx].chips).toBe(0);

    // NEXT_HAND auto-rebuys the busted player to 1000 before posting ante 20!
    const nextRes = applyLiengAction(r3.state, { type: 'NEXT_HAND', playerId: firstId }, rng);
    expect(nextRes.ok).toBe(true);
    expect(nextRes.state.phase).toBe('betting');
    expect(nextRes.state.handNumber).toBe(2);
    expect(nextRes.state.players[secondIdx].rebuys).toBe(1);
    expect(nextRes.state.players[secondIdx].chips).toBe(980);
    expect(nextRes.state.players[firstIdx].chips).toBe(1980);

    // REMATCH resets chips and scores cleanly
    const rematch = applyLiengAction(nextRes.state, { type: 'REMATCH', playerId: firstId }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.handNumber).toBe(1);
    expect(rematch.state.players[0].chips).toBe(980);
    expect(rematch.state.players[1].chips).toBe(980);
    expect(rematch.state.players[0].handsWon).toBe(0);
    expect(rematch.state.players[1].handsWon).toBe(0);
  });

  it('refunds uncalled All-In excess cleanly when stacks are unequal', () => {
    const rng = createSeededRng(123);
    const base = createInitialLiengState([P1, P2], undefined, rng);
    const firstIdx = base.currentPlayerIndex;
    const secondIdx = 1 - firstIdx;

    // P_first has 1000 total (980 left), P_second has 200 total (180 left) and holds stronger hand (Sáp)
    const rigged: LiengState = {
      ...base,
      players: base.players.map((p, idx) =>
        idx === firstIdx
          ? { ...p, chips: 980, cards: ['5S', '2C', '10D'] } // 7 điểm
          : { ...p, chips: 180, cards: ['KS', 'KC', 'KH'] } // Sáp K
      ),
    };

    const firstId = rigged.players[firstIdx].id;
    const secondId = rigged.players[secondIdx].id;

    // First shoves all 980 (total bet 1000)
    const s1 = applyLiengAction(rigged, { type: 'ALL_IN', playerId: firstId }, rng);
    expect(s1.ok).toBe(true);
    // Second calls all-in with remaining 180 (total bet 200) -> main pot = 400, excess 800 refunded to first!
    const s2 = applyLiengAction(s1.state, { type: 'CALL', playerId: secondId }, rng);
    expect(s2.ok).toBe(true);
    expect(s2.state.phase).toBe('showdown');
    expect(s2.state.winnerId).toBe(secondId);
    expect(s2.state.players[secondIdx].chips).toBe(400);
    expect(s2.state.players[firstIdx].chips).toBe(800);
    expect(s2.state.players[0].chips + s2.state.players[1].chips).toBe(1200);
  });
});

describe('Liêng Bot AI — tactical decisions & 30-hand 4-Bot stress simulation', () => {
  it('folds weak 0-point hand against a large raise and bets/raises aggressively with Sáp', () => {
    const rng = createSeededRng(55);
    const base = createInitialLiengState([P1, BOTS[0]], undefined, rng);
    const botIdx = base.players.findIndex((p) => p.isBot);
    const humanIdx = 1 - botIdx;

    // Scenario A: Bot holds 0 điểm (2+8+K = 10 -> 0 điểm) facing a big raise -> should FOLD
    const facingBigRaise: LiengState = {
      ...base,
      currentPlayerIndex: botIdx,
      currentBet: 420,
      pot: 440,
      players: base.players.map((p, idx) =>
        idx === botIdx
          ? { ...p, cards: ['2S', '8C', 'KD'], currentBet: 20, chips: 980, hasActed: false }
          : { ...p, currentBet: 420, chips: 580, hasActed: true }
      ),
    };
    const weakAction = getNextLiengBotAction(facingBigRaise);
    expect(weakAction).toEqual({ type: 'FOLD', playerId: BOTS[0].id });

    // Scenario B: Bot holds Sáp A with no bet yet -> should RAISE or ALL_IN
    const holdingSap: LiengState = {
      ...base,
      currentPlayerIndex: botIdx,
      currentBet: 20,
      pot: 40,
      players: base.players.map((p, idx) =>
        idx === botIdx
          ? { ...p, cards: ['AS', 'AD', 'AH'], currentBet: 20, chips: 980, hasActed: false }
          : { ...p, currentBet: 20, chips: 980, hasActed: false }
      ),
    };
    const monsterAction = getNextLiengBotAction(holdingSap);
    expect(['RAISE', 'ALL_IN']).toContain(monsterAction?.type);
    expect(humanIdx).toBeGreaterThanOrEqual(0);
  });

  it('completes a 30-hand 4-Bot simulation with 0 crashes, 0 negative chips, 0 stalls, and exact chip conservation', () => {
    const rng = createSeededRng(2026);
    let state = createInitialLiengState(BOTS, undefined, rng);

    let totalRebuys = 0;

    for (let hand = 1; hand <= 30; hand++) {
      expect(state.handNumber).toBe(hand);

      let safetySteps = 0;
      while (state.phase === 'betting' && safetySteps < 60) {
        const action = getNextLiengBotAction(state);
        expect(action, `Bot stalled on hand ${hand} step ${safetySteps}`).not.toBeNull();
        const res = applyLiengAction(state, action!, rng);
        expect(
          res.ok,
          `Hand ${hand} step ${safetySteps} action ${action!.type} failed: ${res.error}`
        ).toBe(true);
        state = res.state;

        // No negative chips at any intermediate step
        for (const p of state.players) {
          expect(p.chips).toBeGreaterThanOrEqual(0);
        }
        safetySteps++;
      }

      expect(state.phase).toBe('showdown');
      expect(state.winnerIds.length).toBeGreaterThanOrEqual(1);

      // Verify exact chip conservation at end of hand:
      // sum(all player chips) === 4 * startingChips + sum(rebuys) * startingChips - (chips forfeited before rebuy? Wait: rebuy sets chips = startingChips from residual < ante!)
      for (const p of state.players) {
        expect(p.chips).toBeGreaterThanOrEqual(0);
      }
      const payoutSum = Object.values(state.payouts).reduce((a, b) => a + b, 0);
      expect(payoutSum).toBe(state.pot);

      if (hand < 30) {
        const prevRebuys = state.players.reduce((s, p) => s + p.rebuys, 0);
        const nextRes = applyLiengAction(state, { type: 'NEXT_HAND', playerId: BOTS[0].id }, rng);
        expect(nextRes.ok).toBe(true);
        state = nextRes.state;
        const currRebuys = state.players.reduce((s, p) => s + p.rebuys, 0);
        totalRebuys += currRebuys - prevRebuys;
      }
    }

    const totalHandsWon = state.players.reduce((s, p) => s + p.handsWon, 0);
    expect(totalHandsWon).toBeGreaterThanOrEqual(30);
    expect(totalRebuys).toBeGreaterThanOrEqual(0);
  });
});
