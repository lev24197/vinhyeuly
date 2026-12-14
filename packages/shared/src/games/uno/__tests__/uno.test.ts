import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../../monopoly/types.js';
import {
  DEFAULT_UNO_SETTINGS,
  applyUnoAction,
  canPlayUnoCard,
  createInitialUnoState,
  createUnoDeck,
  getNextUnoBotAction,
  getUnoCardPoints,
  getUnoTopDiscard,
  type UnoCard,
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
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#3B82F6', isBot: false },
];

const threePlayers = [
  ...twoPlayers,
  { id: 'meo', name: 'Mèo', avatarId: 'cat', color: '#10B981', isBot: false },
];

const fourBots = [
  { id: 'bot1', name: 'Gấu Đỏ', avatarId: 'bear', color: '#EF4444', isBot: true },
  { id: 'bot2', name: 'Cáo Vàng', avatarId: 'fox', color: '#F59E0B', isBot: true },
  { id: 'bot3', name: 'Trúc Xanh', avatarId: 'panda', color: '#10B981', isBot: true },
  { id: 'bot4', name: 'Mèo Biển', avatarId: 'cat', color: '#3B82F6', isBot: true },
];

describe('Uno Tình Yêu (Couple UNO) Engine', () => {
  it('generates the exact 108-card UNO deck, deals 7 cards each, and flips a non-wild starter', () => {
    const deck = createUnoDeck();
    expect(deck).toHaveLength(108);
    expect(new Set(deck.map((c) => c.id)).size).toBe(108);

    expect(deck.filter((c) => c.value === '0')).toHaveLength(4);
    expect(deck.filter((c) => c.value === 'skip')).toHaveLength(8);
    expect(deck.filter((c) => c.value === 'reverse')).toHaveLength(8);
    expect(deck.filter((c) => c.value === 'draw2')).toHaveLength(8);
    expect(deck.filter((c) => c.value === 'wild')).toHaveLength(4);
    expect(deck.filter((c) => c.value === 'wild4')).toHaveLength(4);

    const state = createInitialUnoState(fourBots, undefined, createSeededRng(7));
    expect(state.settings).toEqual(DEFAULT_UNO_SETTINGS);
    expect(state.players.every((p) => p.hand.length === 7)).toBe(true);
    expect(state.discardPile).toHaveLength(1);
    expect(state.discardPile[0].color).not.toBe('wild');
    expect(state.drawPile).toHaveLength(108 - 4 * 7 - 1);
  });

  it('validates card play by matching color, value, or wild and enforces chosenColor on wilds', () => {
    const top: UnoCard = { id: 'red_5_a', color: 'red', value: '5' };
    expect(canPlayUnoCard({ id: 'red_2_a', color: 'red', value: '2' }, top, 'red', 0, true)).toBe(true);
    expect(canPlayUnoCard({ id: 'blue_5_a', color: 'blue', value: '5' }, top, 'red', 0, true)).toBe(true);
    expect(canPlayUnoCard({ id: 'wild_1', color: 'wild', value: 'wild' }, top, 'red', 0, true)).toBe(true);
    expect(canPlayUnoCard({ id: 'blue_9_a', color: 'blue', value: '9' }, top, 'red', 0, true)).toBe(false);

    const rng = createSeededRng(11);
    const state = createInitialUnoState(twoPlayers, undefined, rng);
    state.discardPile = [top];
    state.activeColor = 'red';
    state.players[0].hand = [
      { id: 'wild_1', color: 'wild', value: 'wild' },
      { id: 'blue_9_a', color: 'blue', value: '9' },
      { id: 'red_3_a', color: 'red', value: '3' },
    ];

    // Mismatched color & value rejected
    expect(
      applyUnoAction(state, { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'blue_9_a' }, rng).ok
    ).toBe(false);

    // Wild without chosenColor rejected
    expect(
      applyUnoAction(state, { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'wild_1' }, rng).ok
    ).toBe(false);

    // Wild with chosenColor succeeds and updates activeColor
    const okRes = applyUnoAction(
      state,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'wild_1', chosenColor: 'green' },
      rng
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.state.activeColor).toBe('green');
    expect(okRes.state.currentPlayerIndex).toBe(1);
  });

  it('treats Reverse as Skip in 2-player mode and reverses direction in 3+ player mode', () => {
    const rng = createSeededRng(22);

    // 2-player mode: Vinh plays Reverse -> stays Vinh's turn!
    const state2p = createInitialUnoState(twoPlayers, undefined, rng);
    state2p.discardPile = [{ id: 'blue_4_a', color: 'blue', value: '4' }];
    state2p.activeColor = 'blue';
    state2p.players[0].hand = [
      { id: 'blue_reverse_a', color: 'blue', value: 'reverse' },
      { id: 'blue_7_a', color: 'blue', value: '7' },
    ];

    const res2p = applyUnoAction(
      state2p,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'blue_reverse_a', callUno: true },
      rng
    );
    expect(res2p.ok).toBe(true);
    expect(res2p.state.currentPlayerIndex).toBe(0); // Vinh goes again!

    // 3-player mode: Vinh (0) plays Reverse -> direction becomes -1, next player is Mèo (2)!
    const state3p = createInitialUnoState(threePlayers, undefined, rng);
    state3p.discardPile = [{ id: 'green_1_a', color: 'green', value: '1' }];
    state3p.activeColor = 'green';
    state3p.players[0].hand = [
      { id: 'green_reverse_a', color: 'green', value: 'reverse' },
      { id: 'red_8_a', color: 'red', value: '8' },
    ];

    const res3p = applyUnoAction(
      state3p,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'green_reverse_a', callUno: true },
      rng
    );
    expect(res3p.ok).toBe(true);
    expect(res3p.state.direction).toBe(-1);
    expect(res3p.state.currentPlayerIndex).toBe(2);
  });

  it('supports +2 stacking escalation and wild4 +4 draw with skip', () => {
    const rng = createSeededRng(33);
    let state = createInitialUnoState(threePlayers, { stackDrawTwo: true }, rng);
    state.discardPile = [{ id: 'yellow_3_a', color: 'yellow', value: '3' }];
    state.activeColor = 'yellow';
    state.players[0].hand = [
      { id: 'yellow_draw2_a', color: 'yellow', value: 'draw2' },
      { id: 'red_1_a', color: 'red', value: '1' },
    ];
    state.players[1].hand = [
      { id: 'green_draw2_a', color: 'green', value: 'draw2' },
      { id: 'yellow_9_a', color: 'yellow', value: '9' },
    ];
    state.players[2].hand = [
      { id: 'green_4_a', color: 'green', value: '4' },
      { id: 'blue_4_a', color: 'blue', value: '4' },
    ];

    // Vinh plays +2 -> pendingDrawCount = 2, turn to Ly
    state = applyUnoAction(
      state,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'yellow_draw2_a', callUno: true },
      rng
    ).state;
    expect(state.pendingDrawCount).toBe(2);
    expect(state.currentPlayerIndex).toBe(1);

    // Ly cannot play yellow_9 while under +2 stack
    expect(
      applyUnoAction(state, { type: 'PLAY_CARD', playerId: 'ly', cardId: 'yellow_9_a' }, rng).ok
    ).toBe(false);

    // Ly stacks green +2 -> pendingDrawCount = 4, turn to Mèo
    state = applyUnoAction(
      state,
      { type: 'PLAY_CARD', playerId: 'ly', cardId: 'green_draw2_a', callUno: true },
      rng
    ).state;
    expect(state.pendingDrawCount).toBe(4);
    expect(state.currentPlayerIndex).toBe(2);

    // Mèo has no +2 -> draws 4 penalty cards and loses turn (turn wraps to Vinh 0)
    const handBefore = state.players[2].hand.length;
    state = applyUnoAction(state, { type: 'DRAW_CARD', playerId: 'meo' }, rng).state;
    expect(state.players[2].hand.length).toBe(handBefore + 4);
    expect(state.pendingDrawCount).toBe(0);
    expect(state.currentPlayerIndex).toBe(0);

    // Now test Wild +4: Vinh plays wild4 choosing blue -> Ly draws 4 & is skipped -> Mèo (2)!
    state.players[0].hand.push({ id: 'wild4_1', color: 'wild', value: 'wild4' });
    const lyBefore = state.players[1].hand.length;
    state = applyUnoAction(
      state,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'wild4_1', chosenColor: 'blue', callUno: true },
      rng
    ).state;
    expect(state.activeColor).toBe('blue');
    expect(state.players[1].hand.length).toBe(lyBefore + 4);
    expect(state.currentPlayerIndex).toBe(2); // Ly skipped!
  });

  it('handles UNO callout protection and CATCH_UNO +2 penalty when forgotten', () => {
    const rng = createSeededRng(44);
    let state = createInitialUnoState(twoPlayers, undefined, rng);
    state.discardPile = [{ id: 'red_6_a', color: 'red', value: '6' }];
    state.activeColor = 'red';
    state.players[0].hand = [
      { id: 'red_2_a', color: 'red', value: '2' },
      { id: 'blue_7_a', color: 'blue', value: '7' },
    ];

    // Vinh plays down to 1 card WITHOUT callUno -> becomes unoVulnerablePlayerId!
    state = applyUnoAction(
      state,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'red_2_a', callUno: false },
      rng
    ).state;
    expect(state.players[0].hand).toHaveLength(1);
    expect(state.unoVulnerablePlayerId).toBe('vinh');

    // Ly catches Vinh! Vinh draws 2 penalty cards (1 -> 3 cards)
    const catchRes = applyUnoAction(
      state,
      { type: 'CATCH_UNO', playerId: 'ly', targetPlayerId: 'vinh' },
      rng
    );
    expect(catchRes.ok).toBe(true);
    state = catchRes.state;
    expect(state.players[0].hand).toHaveLength(3);
    expect(state.unoVulnerablePlayerId).toBeNull();

    // Calling UNO protects from being caught
    state.currentPlayerIndex = 0;
    state.players[0].hand = [
      { id: 'red_8_a', color: 'red', value: '8' },
      { id: 'green_1_a', color: 'green', value: '1' },
    ];
    state = applyUnoAction(
      state,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'red_8_a', callUno: true },
      rng
    ).state;
    expect(state.unoVulnerablePlayerId).toBeNull();
    expect(state.players[0].calledUno).toBe(true);
    expect(
      applyUnoAction(state, { type: 'CATCH_UNO', playerId: 'ly', targetPlayerId: 'vinh' }, rng).ok
    ).toBe(false);
  });

  it('auto-reshuffles discard pile into drawPile when deck runs empty and preserves top discard', () => {
    const rng = createSeededRng(55);
    const state = createInitialUnoState(twoPlayers, undefined, rng);
    state.drawPile = []; // Force empty draw pile!
    state.discardPile = [
      { id: 'yellow_1_a', color: 'yellow', value: '1' },
      { id: 'green_2_a', color: 'green', value: '2' },
      { id: 'blue_3_a', color: 'blue', value: '3' },
      { id: 'red_9_a', color: 'red', value: '9' }, // top card (must stay on discard!)
    ];
    state.activeColor = 'red';

    const res = applyUnoAction(state, { type: 'DRAW_CARD', playerId: 'vinh' }, rng);
    expect(res.ok).toBe(true);
    expect(getUnoTopDiscard(res.state)?.id).toBe('red_9_a');
    expect(res.state.discardPile).toHaveLength(1);
    expect(res.state.drawPile).toHaveLength(2); // 3 recycled minus 1 drawn
    expect(res.state.players[0].hand).toHaveLength(8);
  });

  it('awards opponent card points on win, keeps scores on NEXT_ROUND, and resets on REMATCH', () => {
    const rng = createSeededRng(66);
    let state = createInitialUnoState(twoPlayers, undefined, rng);
    state.discardPile = [{ id: 'blue_5_a', color: 'blue', value: '5' }];
    state.activeColor = 'blue';
    state.players[0].hand = [{ id: 'blue_9_a', color: 'blue', value: '9' }];
    state.players[1].hand = [
      { id: 'wild_2', color: 'wild', value: 'wild' }, // 50
      { id: 'red_skip_a', color: 'red', value: 'skip' }, // 20
      { id: 'green_7_a', color: 'green', value: '7' }, // 7
    ];
    expect(
      state.players[1].hand.reduce((sum, c) => sum + getUnoCardPoints(c), 0)
    ).toBe(77);

    state = applyUnoAction(
      state,
      { type: 'PLAY_CARD', playerId: 'vinh', cardId: 'blue_9_a' },
      rng
    ).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('vinh');
    expect(state.lastRoundPoints).toBe(77);
    expect(state.scores.vinh).toBe(77);

    // NEXT_ROUND deals fresh 7-card hands preserving scores
    const nextRound = applyUnoAction(state, { type: 'NEXT_ROUND', playerId: 'vinh' }, rng).state;
    expect(nextRound.phase).toBe('playing');
    expect(nextRound.round).toBe(2);
    expect(nextRound.scores.vinh).toBe(77);
    expect(nextRound.players.every((p) => p.hand.length === 7)).toBe(true);

    // REMATCH resets scores & round back to 1
    const rematch = applyUnoAction(nextRound, { type: 'REMATCH', playerId: 'vinh' }, rng).state;
    expect(rematch.round).toBe(1);
    expect(rematch.scores.vinh).toBe(0);
    expect(rematch.scores.ly).toBe(0);
  });

  it('completes 30 full 4-Bot games cleanly with 100% completion and zero stalls', () => {
    const TOTAL_GAMES = 30;
    const MAX_STEPS = 2500;

    for (let g = 0; g < TOTAL_GAMES; g++) {
      const rng = createSeededRng(500 + g * 131);
      const stackDrawTwo = g % 4 !== 0; // Test both stacking ON and OFF!
      let state = createInitialUnoState(fourBots, { stackDrawTwo }, rng);

      let steps = 0;
      while (state.phase !== 'game_over' && steps < MAX_STEPS) {
        const action = getNextUnoBotAction(state);
        expect(action).not.toBeNull();
        const res = applyUnoAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).toBeTruthy();
      const winner = state.players.find((p) => p.id === state.winnerId);
      expect(winner).toBeDefined();
      expect(winner!.hand).toHaveLength(0);
      expect(state.scores[winner!.id]).toBeGreaterThanOrEqual(0);
    }
  });
});
