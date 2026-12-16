import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  applyHeartsAction,
  createInitialHeartsState,
  findBestHeartsCard,
  getLegalHeartsCardIds,
  getNextHeartsBotAction,
  getPendingHeartsBotPlayerId,
  makeHeartsCardId,
  type HeartsCard,
  type HeartsRank,
  type HeartsSuit,
} from '../hearts/index.js';

function createSeededRng(seed: number): RngProvider {
  let state = seed >>> 0;
  let tick = 1700000000000;
  return {
    rollDie: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return (state % 6) + 1;
    },
    nextFloat: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    },
    now: () => {
      tick += 1000;
      return tick;
    },
  };
}

function card(rank: HeartsRank, suit: HeartsSuit): HeartsCard {
  return { id: makeHeartsCardId(rank, suit), rank, suit };
}

describe('hearts (Bắt Tim Tránh Q♠) engine', () => {
  it('enforces opening club lead, strict follow-suit, Hearts-broken rule, and wrong-turn guard', () => {
    const rng = createSeededRng(77);
    const state = createInitialHeartsState(
      [
        { id: 'p1', name: 'Anh', avatarId: 'fox', isBot: false },
        { id: 'p2', name: 'Em', avatarId: 'bunny', isBot: false },
      ],
      {},
      rng,
    );

    expect(state.players[0].hand.length).toBe(12);
    expect(state.players[1].hand.length).toBe(12);
    expect(state.tricksPerHand).toBe(12);

    const starter = state.players[state.currentPlayerIndex];
    const other = state.players[(state.currentPlayerIndex + 1) % 2];
    const openingClubId = makeHeartsCardId(9, 0); // 9♣ in 2P

    // Opening lead MUST be 9♣
    expect(getLegalHeartsCardIds(state, starter.id)).toEqual([openingClubId]);

    // Wrong-turn player rejected
    const wrongTurn = applyHeartsAction(
      state,
      { type: 'PLAY_CARD', playerId: other.id, cardId: other.hand[0].id },
      rng,
    );
    expect(wrongTurn.ok).toBe(false);

    // On Trick 2 before Hearts are broken, cannot lead ♥ if non-♥ exists
    const riggedMid = {
      ...state,
      tricksPlayed: 2,
      heartsBroken: false,
      currentPlayerIndex: 0,
      currentTrick: [],
      players: [
        { ...state.players[0], hand: [card(10, 0), card(14, 3)] }, // 10♣ and A♥
        { ...state.players[1], hand: [card(12, 0), card(12, 2)] }, // Q♣ and Q♠
      ],
    };
    const legalLeads = getLegalHeartsCardIds(riggedMid, 'p1');
    expect(legalLeads).toEqual([makeHeartsCardId(10, 0)]); // A♥ blocked!

    // Once p1 plays 10♣, p2 holding Q♣ MUST follow Clubs (cannot dump Q♠!)
    const afterLead = applyHeartsAction(
      riggedMid,
      { type: 'PLAY_CARD', playerId: 'p1', cardId: makeHeartsCardId(10, 0) },
      rng,
    ).state;
    expect(getLegalHeartsCardIds(afterLead, 'p2')).toEqual([makeHeartsCardId(12, 0)]);
  });

  it('awards Q♠ & ♥ penalties to trick winner and Bot dumps Q♠ when void', () => {
    const rng = createSeededRng(12);
    const base = createInitialHeartsState(
      [
        { id: 'p1', name: 'Anh', avatarId: 'fox', isBot: false },
        { id: 'p2', name: 'Bot', avatarId: 'cat', isBot: true },
      ],
      {},
      rng,
    );

    // Trick 4: p1 leads A♦; p2 is void in Diamonds holding Q♠ and 10♣ -> Bot MUST dump Q♠!
    const rigged = {
      ...base,
      tricksPlayed: 3,
      currentPlayerIndex: 0,
      currentTrick: [],
      players: [
        { ...base.players[0], hand: [card(14, 1), card(9, 0)], handPenalty: 0 },
        { ...base.players[1], hand: [card(12, 2), card(10, 0)], handPenalty: 0 },
      ],
    };

    const afterP1 = applyHeartsAction(
      rigged,
      { type: 'PLAY_CARD', playerId: 'p1', cardId: makeHeartsCardId(14, 1) },
      rng,
    ).state;

    // Bot sees void in Diamonds -> chooses Q♠ to dump onto p1!
    const bestDump = findBestHeartsCard(afterP1, 'p2');
    expect(bestDump?.id).toBe(makeHeartsCardId(12, 2));

    const afterP2 = applyHeartsAction(
      afterP1,
      { type: 'PLAY_CARD', playerId: 'p2', cardId: bestDump!.id },
      rng,
    ).state;

    expect(afterP2.players[0].handPenalty).toBe(10); // Q♠ = +10 penalty on 2P!
    expect(afterP2.lastCompletedTrick?.hadQueenOfSpades).toBe(true);
    expect(afterP2.lastBanner).toContain('DÍNH ĐẦM BÍCH Q♠');
  });

  it('reverses all penalty points onto opponents on Shoot the Moon (🌙 Bắn Trăng!)', () => {
    const rng = createSeededRng(88);
    const base = createInitialHeartsState(
      [
        { id: 'p1', name: 'Minh', avatarId: 'fox', isBot: false },
        { id: 'p2', name: 'Linh', avatarId: 'bunny', isBot: false },
      ],
      { targetPenalty: 32 },
      rng,
    );

    // Last trick (12/12): p1 already holds 15 penalty pts (Q♠ + 5♥) and wins the final A♥ trick -> 16/16!
    const riggedLastTrick = {
      ...base,
      tricksPlayed: 11,
      heartsBroken: true,
      currentPlayerIndex: 0,
      currentTrick: [],
      players: [
        { ...base.players[0], hand: [card(14, 3)], handPenalty: 15, totalPenalty: 0 },
        { ...base.players[1], hand: [card(9, 2)], handPenalty: 0, totalPenalty: 0 },
      ],
    };

    let state = applyHeartsAction(
      riggedLastTrick,
      { type: 'PLAY_CARD', playerId: 'p1', cardId: makeHeartsCardId(14, 3) },
      rng,
    ).state;
    state = applyHeartsAction(
      state,
      { type: 'PLAY_CARD', playerId: 'p2', cardId: makeHeartsCardId(9, 2) },
      rng,
    ).state;

    expect(state.phase).toBe('hand_over');
    expect(state.lastMoonShooterId).toBe('p1');
    expect(state.players[0].totalPenalty).toBe(0); // shooter gets 0!
    expect(state.players[1].totalPenalty).toBe(16); // opponent eats all 16!
    expect(state.players[0].shotMoonCount).toBe(1);
    expect(state.lastBanner).toContain('BẮN TRĂNG');

    // NEXT_HAND cleanly deals Hand 2 keeping cumulative penalties
    const nextHand = applyHeartsAction(state, { type: 'NEXT_HAND', playerId: 'p1' }, rng);
    expect(nextHand.ok).toBe(true);
    expect(nextHand.state.phase).toBe('playing');
    expect(nextHand.state.handNumber).toBe(2);
    expect(nextHand.state.players[1].totalPenalty).toBe(16);
  });

  it('completes 6 full Bot-vs-Bot 2P & 4P matches cleanly with exact O(1) parity and REMATCH', () => {
    const configs = [
      { count: 2, seed: 101 },
      { count: 2, seed: 202 },
      { count: 2, seed: 303 },
      { count: 3, seed: 404 },
      { count: 4, seed: 505 },
      { count: 4, seed: 606 },
    ];

    for (const cfg of configs) {
      const rng = createSeededRng(cfg.seed);
      const bots = Array.from({ length: cfg.count }, (_, i) => ({
        id: `bot_${i}`,
        name: `Bot ${i + 1}`,
        avatarId: 'fox',
        isBot: true,
      }));
      let state = createInitialHeartsState(bots, {}, rng);

      let steps = 0;
      while (state.phase !== 'game_over' && steps < 400) {
        const pid = getPendingHeartsBotPlayerId(state);
        expect(pid).not.toBeNull();
        const act = getNextHeartsBotAction(state);
        expect(act).not.toBeNull();
        expect(act!.playerId).toBe(pid);
        const res = applyHeartsAction(state, act!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      expect(getPendingHeartsBotPlayerId(state)).toBeNull();

      // Winner must have the lowest totalPenalty
      const winner = state.players.find((p) => p.id === state.winnerId)!;
      const minPenalty = Math.min(...state.players.map((p) => p.totalPenalty));
      expect(winner.totalPenalty).toBe(minPenalty);

      // REMATCH resets cleanly
      const rem = applyHeartsAction(state, { type: 'REMATCH', playerId: bots[0].id }, rng);
      expect(rem.ok).toBe(true);
      expect(rem.state.phase).toBe('playing');
      expect(rem.state.handNumber).toBe(1);
    }
  });
});
