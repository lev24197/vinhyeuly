import { describe, expect, it } from 'vitest';
import {
  applyCrazy8Action,
  createCrazy8Deck,
  createInitialCrazy8State,
  getNextCrazy8BotAction,
  type Crazy8Action,
  type Crazy8PlayerInput,
  type Crazy8Rng,
  type Crazy8State,
} from '../crazy8/index.js';

function createSeededRng(seedStart: number): Crazy8Rng {
  let seed = seedStart >>> 0;
  let nowMs = 1_700_000_000_000;
  return {
    nextFloat: () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    now: () => {
      nowMs += 100;
      return nowMs;
    },
  };
}

function makePlayers(count: number, isBot = false): Crazy8PlayerInput[] {
  const list: Crazy8PlayerInput[] = [
    { id: 'p1', name: 'An', avatarId: 'bear', color: '#E11D48', isBot },
    { id: 'p2', name: 'Bình', avatarId: 'bunny', color: '#2563EB', isBot },
    { id: 'p3', name: 'Chi', avatarId: 'cat', color: '#16A34A', isBot },
    { id: 'p4', name: 'Dũng', avatarId: 'fox', color: '#D97706', isBot },
  ];
  return list.slice(0, count);
}

describe('Crazy 8s (crazy8) engine', () => {
  it('builds a full 52-card deck and deals 7 cards each for 2 to 4 players', () => {
    expect(createCrazy8Deck()).toHaveLength(52);
    const state = createInitialCrazy8State(makePlayers(4), undefined, createSeededRng(101));
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(1);
    expect(state.winnerId).toBeNull();
    expect(state.players).toHaveLength(4);
    for (const p of state.players) {
      expect(p.hand).toHaveLength(7);
    }
    expect(state.discardPile).toHaveLength(1);
    expect(state.drawPile).toHaveLength(52 - 28 - 1);
  });

  it('supports Wild 8 suit selection, +2 stacking/draw, J skip, and Q reverse (skip in 2P)', () => {
    const rng = createSeededRng(202);
    const base = createInitialCrazy8State(makePlayers(2), undefined, rng);

    const controlled: Crazy8State = {
      ...base,
      currentPlayerIndex: 0,
      direction: 1,
      activeSuit: 'hearts',
      pendingDraw: 0,
      discardPile: [{ id: '5_hearts', suit: 'hearts', rank: '5' }],
      drawPile: [
        { id: '3_clubs', suit: 'clubs', rank: '3' },
        { id: '4_clubs', suit: 'clubs', rank: '4' },
        { id: '6_clubs', suit: 'clubs', rank: '6' },
        { id: '7_clubs', suit: 'clubs', rank: '7' },
      ],
      players: [
        {
          ...base.players[0],
          hand: [
            { id: '8_spades', suit: 'spades', rank: '8' },
            { id: 'J_diamonds', suit: 'diamonds', rank: 'J' },
            { id: 'Q_diamonds', suit: 'diamonds', rank: 'Q' },
            { id: '2_diamonds', suit: 'diamonds', rank: '2' },
            { id: '9_diamonds', suit: 'diamonds', rank: '9' },
          ],
        },
        {
          ...base.players[1],
          hand: [
            { id: '2_spades', suit: 'spades', rank: '2' },
            { id: '10_clubs', suit: 'clubs', rank: '10' },
          ],
        },
      ],
    };

    // 1. P1 plays Wild 8 choosing diamonds
    const r1 = applyCrazy8Action(
      controlled,
      { type: 'play_card', playerId: 'p1', cardId: '8_spades', chosenSuit: 'diamonds' },
      rng
    );
    expect(r1.ok).toBe(true);
    expect(r1.state.activeSuit).toBe('diamonds');
    expect(r1.state.currentPlayerIndex).toBe(1);

    // P2 cannot play 10_clubs (wrong suit & rank)
    const badPlay = applyCrazy8Action(
      r1.state,
      { type: 'play_card', playerId: 'p2', cardId: '10_clubs' },
      rng
    );
    expect(badPlay.ok).toBe(false);

    // P2 draws 1 card -> back to P1
    const r2 = applyCrazy8Action(r1.state, { type: 'draw_card', playerId: 'p2' }, rng);
    expect(r2.ok).toBe(true);
    expect(r2.state.currentPlayerIndex).toBe(0);

    // 2. P1 plays J_diamonds -> skips P2, stays on P1!
    const r3 = applyCrazy8Action(
      r2.state,
      { type: 'play_card', playerId: 'p1', cardId: 'J_diamonds' },
      rng
    );
    expect(r3.ok).toBe(true);
    expect(r3.state.currentPlayerIndex).toBe(0);

    // 3. P1 plays Q_diamonds -> reverses direction AND acts as skip in 2P, stays on P1!
    const r4 = applyCrazy8Action(
      r3.state,
      { type: 'play_card', playerId: 'p1', cardId: 'Q_diamonds' },
      rng
    );
    expect(r4.ok).toBe(true);
    expect(r4.state.direction).toBe(-1);
    expect(r4.state.currentPlayerIndex).toBe(0);

    // 4. P1 plays 2_diamonds -> pendingDraw = 2, turn to P2
    const r5 = applyCrazy8Action(
      r4.state,
      { type: 'play_card', playerId: 'p1', cardId: '2_diamonds' },
      rng
    );
    expect(r5.ok).toBe(true);
    expect(r5.state.pendingDraw).toBe(2);
    expect(r5.state.currentPlayerIndex).toBe(1);

    // 5. P2 stacks 2_spades -> pendingDraw = 4, turn back to P1
    const r6 = applyCrazy8Action(
      r5.state,
      { type: 'play_card', playerId: 'p2', cardId: '2_spades' },
      rng
    );
    expect(r6.ok).toBe(true);
    expect(r6.state.pendingDraw).toBe(4);
    expect(r6.state.currentPlayerIndex).toBe(0);

    // 6. P1 has no 2 -> draws pendingDraw (with auto-reshuffle from discard pile!)
    const beforeP1Count = r6.state.players[0].hand.length;
    const r7 = applyCrazy8Action(r6.state, { type: 'draw_card', playerId: 'p1' }, rng);
    expect(r7.ok).toBe(true);
    expect(r7.state.pendingDraw).toBe(0);
    expect(r7.state.players[0].hand.length).toBe(beforeP1Count + 4);
  });

  it('reverses turn order correctly in 3-player game on Q', () => {
    const rng = createSeededRng(303);
    const base = createInitialCrazy8State(makePlayers(3), undefined, rng);
    const state: Crazy8State = {
      ...base,
      currentPlayerIndex: 0,
      direction: 1,
      activeSuit: 'hearts',
      discardPile: [{ id: '4_hearts', suit: 'hearts', rank: '4' }],
      players: [
        { ...base.players[0], hand: [{ id: 'Q_hearts', suit: 'hearts', rank: 'Q' }, { id: '3_hearts', suit: 'hearts', rank: '3' }] },
        base.players[1],
        base.players[2],
      ],
    };
    const res = applyCrazy8Action(state, { type: 'play_card', playerId: 'p1', cardId: 'Q_hearts' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.direction).toBe(-1);
    expect(res.state.currentPlayerIndex).toBe(2); // wraps backward from 0 to 2
  });

  it('rejects wrong-turn and unknown action types without mutating state', () => {
    const rng = createSeededRng(404);
    const state = createInitialCrazy8State(makePlayers(2), undefined, rng);
    const snap = JSON.stringify(state);

    const wrongTurn = applyCrazy8Action(state, { type: 'draw_card', playerId: 'p2' }, rng);
    expect(wrongTurn.ok).toBe(false);
    expect(JSON.stringify(wrongTurn.state)).toBe(snap);

    const unknownAction = applyCrazy8Action(
      state,
      { type: 'FAKE_ACTION', playerId: 'p1' } as unknown as Crazy8Action,
      rng
    );
    expect(unknownAction.ok).toBe(false);
    expect(JSON.stringify(unknownAction.state)).toBe(snap);
  });

  it('completes full 2-player and 4-player Bot-vs-Bot matches cleanly with next_round and reset_game', () => {
    for (const count of [2, 3, 4]) {
      const rng = createSeededRng(500 + count);
      let state = createInitialCrazy8State(makePlayers(count, true), undefined, rng);
      let steps = 0;

      while (state.phase !== 'game_over' && steps < 250) {
        const action = getNextCrazy8BotAction(state);
        expect(action).not.toBeNull();
        const res = applyCrazy8Action(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();

      const nextR = applyCrazy8Action(state, { type: 'next_round', playerId: 'p1' }, rng);
      expect(nextR.ok).toBe(true);
      expect(nextR.state.roundNumber).toBe(2);

      const reset = applyCrazy8Action(nextR.state, { type: 'reset_game', playerId: 'p1' }, rng);
      expect(reset.ok).toBe(true);
      expect(reset.state.roundNumber).toBe(1);
    }
  });
});
