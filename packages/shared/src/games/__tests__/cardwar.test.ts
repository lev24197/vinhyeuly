import { describe, expect, it } from 'vitest';
import {
  applyCardWarAction,
  createInitialCardWarState,
  getCardWarRank,
  getCardWarTotalCards,
  getNextCardWarBotAction,
  type CardWarAction,
  type CardWarPlayerInput,
  type CardWarRngProvider,
} from '../cardwar/index.js';

function createSeededRng(seed: number): CardWarRngProvider {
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

function makePlayers(count: number, allBots = false): CardWarPlayerInput[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Chiến Binh ${idx + 1}`,
    avatarId: `av_${idx + 1}`,
    color: ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'][idx],
    isBot: allBots,
  }));
}

// Helper: rank 0='2'..12='A', suit 0..3
const CW = (rank: number, suit: number) => rank * 4 + suit;

describe('Chiến Trận Bài 3 Làn (cardwar)', () => {
  it('divides 52 cards equally and deals a 3-card tactical hand to each player', () => {
    const s2 = createInitialCardWarState(makePlayers(2), undefined, createSeededRng(1));
    expect(s2.phase).toBe('picking');
    expect(s2.players[0].hand).toHaveLength(3);
    expect(s2.players[1].hand).toHaveLength(3);
    expect(getCardWarTotalCards(s2.players[0])).toBe(26);
    expect(getCardWarTotalCards(s2.players[1])).toBe(26);

    const s4 = createInitialCardWarState(makePlayers(4), undefined, createSeededRng(2));
    for (const p of s4.players) {
      expect(p.hand).toHaveLength(3);
      expect(getCardWarTotalCards(p)).toBe(13);
    }
  });

  it('resolves simultaneous picks and awards the pot to the highest rank', () => {
    const rng = createSeededRng(3);
    const state = createInitialCardWarState(makePlayers(2), undefined, rng);
    state.players[0].hand = [CW(12, 0), CW(4, 0), CW(2, 0)]; // A♠, 6♠, 4♠
    state.players[1].hand = [CW(10, 3), CW(5, 3), CW(1, 3)]; // Q♥, 7♥, 3♥

    const r1 = applyCardWarAction(
      state,
      { type: 'play_card', playerId: 'p1', cardId: CW(12, 0) },
      rng
    );
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('picking'); // waiting for p2

    // Duplicate play in same battle rejected
    const dup = applyCardWarAction(
      r1.state,
      { type: 'play_card', playerId: 'p1', cardId: CW(4, 0) },
      rng
    );
    expect(dup.ok).toBe(false);

    const r2 = applyCardWarAction(
      r1.state,
      { type: 'play_card', playerId: 'p2', cardId: CW(10, 3) },
      rng
    );
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('round_reveal');
    expect(r2.state.lastBattleWinnerId).toBe('p1');
    expect(r2.state.lastBattlePotSize).toBe(2);
    expect(r2.state.players[0].roundWins).toBe(1);
    expect(r2.state.players[0].wonPile).toHaveLength(2);
    expect(r2.state.players[0].hand).toHaveLength(3); // refilled

    const adv = applyCardWarAction(r2.state, { type: 'advance_round', playerId: 'p1' }, rng);
    expect(adv.ok).toBe(true);
    expect(adv.state.phase).toBe('picking');
    expect(adv.state.battleNumber).toBe(2);
  });

  it('triggers CHIẾN TRANH (WAR) on tie, burns 2 face-down cards each, and lets war winner take entire pot', () => {
    const rng = createSeededRng(4);
    const state = createInitialCardWarState(makePlayers(2), { warBurnCount: 2 }, rng);
    state.players[0].hand = [CW(11, 0), CW(12, 0), CW(3, 0)]; // K♠, A♠, 5♠
    state.players[1].hand = [CW(11, 3), CW(9, 3), CW(2, 3)]; // K♥, J♥, 4♥

    let res = applyCardWarAction(
      state,
      { type: 'play_card', playerId: 'p1', cardId: CW(11, 0) },
      rng
    );
    expect(res.ok).toBe(true);
    res = applyCardWarAction(
      res.state,
      { type: 'play_card', playerId: 'p2', cardId: CW(11, 3) },
      rng
    );
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('war');
    expect(res.state.warDepth).toBe(1);
    expect(res.state.burnedCards.p1).toHaveLength(2);
    expect(res.state.burnedCards.p2).toHaveLength(2);
    // Pot now has 2 tied Kings + 4 burned cards = 6 cards!
    expect(res.state.battlePot).toHaveLength(6);

    // Resolve the war: p1 plays A♠, p2 plays J♥
    const p1Ace = res.state.players[0].hand.find((c) => getCardWarRank(c) === 12)!;
    const p2Jack = res.state.players[1].hand.find((c) => getCardWarRank(c) === 9)!;
    res = applyCardWarAction(res.state, { type: 'play_card', playerId: 'p1', cardId: p1Ace }, rng);
    res = applyCardWarAction(res.state, { type: 'play_card', playerId: 'p2', cardId: p2Jack }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('round_reveal');
    expect(res.state.lastWarTriggered).toBe(true);
    expect(res.state.lastBattleWinnerId).toBe('p1');
    expect(res.state.lastBattlePotSize).toBe(8); // 2 + 4 + 2!
    expect(res.state.players[0].wonPile).toHaveLength(8);
  });

  it('handles unknown actions, next_round, and reset_game safely', () => {
    const rng = createSeededRng(5);
    const state = createInitialCardWarState(makePlayers(2), undefined, rng);
    const bad = applyCardWarAction(
      state,
      { type: 'weird' } as unknown as CardWarAction,
      rng
    );
    expect(bad.ok).toBe(false);

    const nextR = applyCardWarAction(state, { type: 'next_round', playerId: 'p1' }, rng);
    expect(nextR.ok).toBe(true);
    expect(nextR.state.roundNumber).toBe(2);

    const reset = applyCardWarAction(nextR.state, { type: 'reset_game', playerId: 'p1' }, rng);
    expect(reset.ok).toBe(true);
    expect(reset.state.roundNumber).toBe(1);
  });

  it('completes 10 full Bot-vs-Bot matches (2p and 4p) with 0 stalls', () => {
    for (const playerCount of [2, 4]) {
      for (let seed = 1; seed <= 5; seed++) {
        const rng = createSeededRng(500 + playerCount * 100 + seed);
        let state = createInitialCardWarState(makePlayers(playerCount, true), undefined, rng);
        let steps = 0;

        while (state.phase !== 'game_over' && steps < 250) {
          const action = getNextCardWarBotAction(state);
          expect(action).not.toBeNull();
          const res = applyCardWarAction(state, action!, rng);
          expect(res.ok).toBe(true);
          state = res.state;
          steps++;
        }

        expect(state.phase).toBe('game_over');
        expect(steps).toBeLessThan(250);
        if (!state.isDraw) {
          expect(state.winnerId).not.toBeNull();
        }
      }
    }
  });
});
