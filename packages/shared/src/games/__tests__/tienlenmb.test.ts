import { describe, expect, it } from 'vitest';
import {
  applyTienLenMBAction,
  canBeatTienLenMBCombo,
  checkTienLenMBInstantWin,
  classifyTienLenMBCombo,
  createInitialTienLenMBState,
  getNextTienLenMBBotAction,
  isTienLenMBChatHeo,
  makeTienLenMBCardId,
  type TienLenMBAction,
  type TienLenMBPlayerInput,
  type TienLenMBRngProvider,
} from '../tienlenmb/index.js';

function createSeededRng(seed: number): TienLenMBRngProvider {
  let s = seed >>> 0;
  let clock = 1_700_000_000_000;
  return {
    nextFloat: () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    now: () => {
      clock += 100;
      return clock;
    },
  };
}

function makePlayers(count: number, allBots = false): TienLenMBPlayerInput[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Người chơi ${idx + 1}`,
    avatarId: `av_${idx + 1}`,
    color: ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'][idx],
    isBot: allBots,
  }));
}

// Helper: rank 0='3'..11='A', 12='2'; suit 0='♠', 1='♣', 2='♦', 3='♥'
const C = (rank: number, suit: number) => makeTienLenMBCardId(rank, suit);

describe('Tiến Lên Miền Bắc (tienlenmb)', () => {
  it('deals 13 cards per player and lets 3♠ lead round 1', () => {
    const state = createInitialTienLenMBState(
      makePlayers(4),
      { instantWinEnabled: false },
      createSeededRng(42)
    );
    expect(state.players).toHaveLength(4);
    for (const p of state.players) {
      expect(p.hand).toHaveLength(13);
    }
    const leader = state.players[state.currentPlayerIndex];
    expect(state.requiredFirstCardId).toBe(C(0, 0)); // 3♠
    expect(leader.hand).toContain(C(0, 0));
  });

  it('enforces same-color pairs (Đỏ ♥♦ vs Đen ♠♣) and đồng chất straights', () => {
    // Same-color pairs are valid
    const redPair = classifyTienLenMBCombo([C(2, 2), C(2, 3)]); // 5♦ 5♥
    const blackPair = classifyTienLenMBCombo([C(2, 0), C(2, 1)]); // 5♠ 5♣
    expect(redPair?.type).toBe('pair');
    expect(redPair?.color).toBe('red');
    expect(blackPair?.type).toBe('pair');
    expect(blackPair?.color).toBe('black');

    // Mixed-color pair is INVALID in Miền Bắc!
    expect(classifyTienLenMBCombo([C(2, 0), C(2, 3)])).toBeNull(); // 5♠ 5♥

    // Same-suit straight (đồng chất) is valid; mixed-suit straight is INVALID!
    const validStraight = classifyTienLenMBCombo([C(0, 3), C(1, 3), C(2, 3)]); // 3♥ 4♥ 5♥
    expect(validStraight?.type).toBe('straight');
    expect(validStraight?.suit).toBe(3);

    const mixedStraight = classifyTienLenMBCombo([C(0, 3), C(1, 2), C(2, 3)]); // 3♥ 4♦ 5♥
    expect(mixedStraight).toBeNull();

    // Straight containing 2 is INVALID
    expect(classifyTienLenMBCombo([C(10, 0), C(11, 0), C(12, 0)])).toBeNull(); // K♠ A♠ 2♠
  });

  it('enforces exact-suit beating for singles/straights and same-color beating for pairs/triples', () => {
    const fiveHeart = classifyTienLenMBCombo([C(2, 3)])!; // 5♥
    const tenSpade = classifyTienLenMBCombo([C(7, 0)])!; // 10♠
    const nineHeart = classifyTienLenMBCombo([C(6, 3)])!; // 9♥
    const twoSpade = classifyTienLenMBCombo([C(12, 0)])!; // 2♠ (any 2 beats non-2 single)
    const twoHeart = classifyTienLenMBCombo([C(12, 3)])!; // 2♥

    // Single MUST match exact suit (10♠ and 2♠ CANNOT beat 5♥; 9♥ and 2♥ CAN beat 5♥); 2♥ beats 2♠
    expect(canBeatTienLenMBCombo(tenSpade, fiveHeart)).toBe(false);
    expect(canBeatTienLenMBCombo(twoSpade, fiveHeart)).toBe(false);
    expect(canBeatTienLenMBCombo(nineHeart, fiveHeart)).toBe(true);
    expect(canBeatTienLenMBCombo(twoHeart, fiveHeart)).toBe(true);
    expect(canBeatTienLenMBCombo(twoHeart, twoSpade)).toBe(true);
    expect(canBeatTienLenMBCombo(twoSpade, twoHeart)).toBe(false);

    // Pairs MUST match color (8♠8♣ CANNOT beat 5♦5♥; 8♦8♥ CAN beat 5♦5♥)
    const pair5Red = classifyTienLenMBCombo([C(2, 2), C(2, 3)])!;
    const pair8Black = classifyTienLenMBCombo([C(5, 0), C(5, 1)])!;
    const pair8Red = classifyTienLenMBCombo([C(5, 2), C(5, 3)])!;
    expect(canBeatTienLenMBCombo(pair8Black, pair5Red)).toBe(false);
    expect(canBeatTienLenMBCombo(pair8Red, pair5Red)).toBe(true);

    // Straights MUST match exact suit & length
    const strHeartLow = classifyTienLenMBCombo([C(0, 3), C(1, 3), C(2, 3)])!; // 3♥4♥5♥
    const strSpadeHigh = classifyTienLenMBCombo([C(5, 0), C(6, 0), C(7, 0)])!; // 8♠9♠10♠
    const strHeartHigh = classifyTienLenMBCombo([C(5, 3), C(6, 3), C(7, 3)])!; // 8♥9♥10♥
    expect(canBeatTienLenMBCombo(strSpadeHigh, strHeartLow)).toBe(false);
    expect(canBeatTienLenMBCombo(strHeartHigh, strHeartLow)).toBe(true);
  });

  it('supports Chặt Heo via Tứ Quý and 3 Đôi Thông', () => {
    const pigSingle = classifyTienLenMBCombo([C(12, 3)])!; // 2♥
    const pigPair = classifyTienLenMBCombo([C(12, 2), C(12, 3)])!; // 2♦ 2♥
    const tuQuy = classifyTienLenMBCombo([C(4, 0), C(4, 1), C(4, 2), C(4, 3)])!; // Tứ quý 7
    const threePairs = classifyTienLenMBCombo([
      C(0, 0), C(0, 1), // 3♠3♣
      C(1, 0), C(1, 1), // 4♠4♣
      C(2, 0), C(2, 1), // 5♠5♣
    ])!;

    expect(tuQuy.type).toBe('four_of_kind');
    expect(threePairs.type).toBe('double_seq');

    expect(canBeatTienLenMBCombo(threePairs, pigSingle)).toBe(true);
    expect(isTienLenMBChatHeo(threePairs, pigSingle)).toBe(true);
    expect(canBeatTienLenMBCombo(tuQuy, pigSingle)).toBe(true);
    expect(canBeatTienLenMBCombo(tuQuy, pigPair)).toBe(true);
    expect(canBeatTienLenMBCombo(tuQuy, threePairs)).toBe(true);
    expect(isTienLenMBChatHeo(tuQuy, pigPair)).toBe(true);
  });

  it('flags and penalizes ending on a 2 (Thối 2 warning/guard)', () => {
    const state = createInitialTienLenMBState(
      makePlayers(2),
      { mustIncludeLowestOnFirstTurn: false, instantWinEnabled: false },
      createSeededRng(7)
    );
    const active = state.players[state.currentPlayerIndex];
    active.hand = [C(12, 3)]; // only 2♥ left
    state.tableCards = [];
    state.tableCombo = null;
    state.requiredFirstCardId = null;

    const res = applyTienLenMBAction(
      state,
      { type: 'play_cards', playerId: active.id, cardIds: [C(12, 3)] },
      createSeededRng(8)
    );
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('round_over');
    expect(res.state.lastBanner).toBe('🐷 THỐI 2!');
    expect(res.state.winReason).toContain('Thối 2');
    const winnerSummary = res.state.lastRoundResults.find((r) => r.playerId === active.id);
    expect(winnerSummary?.hadThoiHeo).toBe(true);
    expect(winnerSummary?.deltaScore).toBe(1); // penalized vs normal 3 pts
  });

  it('detects Tới Trắng (Tứ quý 2, Sảnh rồng, 6 đôi đồng màu)', () => {
    const tuQuy2 = [
      C(12, 0), C(12, 1), C(12, 2), C(12, 3),
      C(0, 0), C(1, 1), C(2, 2), C(3, 3), C(4, 0), C(5, 1), C(6, 2), C(7, 3), C(8, 0),
    ];
    expect(checkTienLenMBInstantWin(tuQuy2)).toBe('tu_quy_2');

    const sanhRong = [
      C(0, 0), C(1, 1), C(2, 2), C(3, 3), C(4, 0), C(5, 1),
      C(6, 2), C(7, 3), C(8, 0), C(9, 1), C(10, 2), C(11, 3), C(0, 1),
    ];
    expect(checkTienLenMBInstantWin(sanhRong)).toBe('sanh_rong');

    const sauDoi = [
      C(0, 0), C(0, 1),
      C(1, 2), C(1, 3),
      C(2, 0), C(2, 1),
      C(3, 2), C(3, 3),
      C(4, 0), C(4, 1),
      C(5, 2), C(5, 3),
      C(10, 0),
    ];
    expect(checkTienLenMBInstantWin(sauDoi)).toBe('sau_doi');
  });

  it('safely handles unknown action, next_round, and reset_game', () => {
    const rng = createSeededRng(99);
    const state = createInitialTienLenMBState(
      makePlayers(2),
      { instantWinEnabled: false },
      rng
    );
    const bad = applyTienLenMBAction(
      state,
      { type: 'unknown_action' } as unknown as TienLenMBAction,
      rng
    );
    expect(bad.ok).toBe(false);
    expect(bad.state).toBe(state);

    // next_round rejected while still playing
    const earlyNext = applyTienLenMBAction(state, { type: 'next_round', playerId: 'p1' }, rng);
    expect(earlyNext.ok).toBe(false);

    // Once round finishes, next_round deals round 2 keeping scores
    const finishedState = { ...state, phase: 'round_over' as const, winnerId: 'p1' };
    const nextR = applyTienLenMBAction(finishedState, { type: 'next_round', playerId: 'p1' }, rng);
    expect(nextR.ok).toBe(true);
    expect(nextR.state.roundNumber).toBe(2);

    const reset = applyTienLenMBAction(nextR.state, { type: 'reset_game', playerId: 'p1' }, rng);
    expect(reset.ok).toBe(true);
    expect(reset.state.roundNumber).toBe(1);
    expect(reset.state.scores.p1).toBe(0);
  });

  it('completes 10 full 4-Bot simulations with 0 stalls', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const rng = createSeededRng(1000 + seed * 37);
      let state = createInitialTienLenMBState(makePlayers(4, true), undefined, rng);
      let steps = 0;

      while (state.phase === 'playing' && steps < 400) {
        const botAction = getNextTienLenMBBotAction(state);
        expect(botAction).not.toBeNull();
        const res = applyTienLenMBAction(state, botAction!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('round_over');
      expect(state.winnerId).not.toBeNull();
      expect(steps).toBeLessThan(400);
    }
  });
});
