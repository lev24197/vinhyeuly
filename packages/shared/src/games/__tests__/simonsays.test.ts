import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SIMON_SAYS_SETTINGS,
  SIMON_PADS,
  applySimonSaysAction,
  createInitialSimonSaysState,
  getNextSimonSaysBotAction,
  getPendingSimonSaysBotPlayerId,
  getSimonTempoMs,
  type SimonPadColor,
} from '../simonsays/index.js';

const PLAYERS = [
  { id: 'p1', name: 'Anh', avatarId: 'cat', color: '#FF6B8B', isBot: false },
  { id: 'p2', name: 'Em', avatarId: 'bunny', color: '#38BDF8', isBot: true },
];

describe('Simon Says (Ghi Nhớ Sắc Màu Âm Nhạc) shared engine', () => {
  it('initializes with 4 musical pads, default startLength 3, and monotonically accelerating tempo', () => {
    expect(SIMON_PADS).toHaveLength(4);
    expect(SIMON_PADS.map((p) => p.note)).toEqual(['C4', 'E4', 'G4', 'C5']);

    const state = createInitialSimonSaysState(PLAYERS);
    expect(state.settings).toEqual(DEFAULT_SIMON_SAYS_SETTINGS);
    expect(state.round).toBe(1);
    expect(state.sequence).toHaveLength(3);
    expect(state.players[0].replaysLeft).toBe(1);
    expect(getPendingSimonSaysBotPlayerId(state)).toBeNull();
    expect(getSimonTempoMs(1)).toBeGreaterThan(getSimonTempoMs(6));
    expect(getSimonTempoMs(6)).toBeGreaterThan(getSimonTempoMs(12));
  });

  it('validates step-by-step sequence input and escalates round + sequence length once both clear', () => {
    let state = createInitialSimonSaysState(PLAYERS);
    const seq1 = [...state.sequence];

    // Out-of-turn action rejected
    const bad = applySimonSaysAction(state, {
      type: 'SUBMIT_SEQUENCE_STEP',
      playerId: 'p2',
      pad: seq1[0],
    });
    expect(bad.ok).toBe(false);

    // p1 taps all 3 steps accurately
    for (let i = 0; i < seq1.length; i++) {
      const res = applySimonSaysAction(state, {
        type: 'SUBMIT_SEQUENCE_STEP',
        playerId: 'p1',
        pad: seq1[i],
      });
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.players[0].score).toBe(35); // 3*10 + 1*5
    expect(state.players[0].longestSequence).toBe(3);
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.round).toBe(1);
    expect(getPendingSimonSaysBotPlayerId(state)).toBe('p2');

    // p2 completes round 1 -> round escalates to 2 and sequence grows to 4!
    const res2 = applySimonSaysAction(state, {
      type: 'COMPLETE_ROUND_SEQUENCE',
      playerId: 'p2',
    });
    expect(res2.ok).toBe(true);
    state = res2.state;

    expect(state.round).toBe(2);
    expect(state.sequence).toHaveLength(4);
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.lastBanner).toContain('TĂNG TỐC');
  });

  it('eliminates player on wrong pad step and declares survivor winner immediately in 2P duel', () => {
    let state = createInitialSimonSaysState(PLAYERS);
    const wrongPad = ((state.sequence[0] + 1) % 4) as SimonPadColor;

    const res = applySimonSaysAction(state, {
      type: 'SUBMIT_SEQUENCE_STEP',
      playerId: 'p1',
      pad: wrongPad,
    });
    expect(res.ok).toBe(true);
    state = res.state;

    expect(state.phase).toBe('game_over');
    expect(state.players[0].eliminated).toBe(true);
    expect(state.lastErrorBy).toBe('p1');
    expect(state.winnerId).toBe('p2');
    expect(state.players[1].wins).toBe(1);
    expect(getPendingSimonSaysBotPlayerId(state)).toBeNull();
    expect(getNextSimonSaysBotAction(state)).toBeNull();
  });

  it('enforces 1-per-game USE_REPLAY lifeline and supports REMATCH preserving cumulative wins', () => {
    let state = createInitialSimonSaysState(PLAYERS);

    // First replay succeeds
    const r1 = applySimonSaysAction(state, { type: 'USE_REPLAY', playerId: 'p1' });
    expect(r1.ok).toBe(true);
    state = r1.state;
    expect(state.players[0].replaysLeft).toBe(0);

    // Second replay rejected
    const r2 = applySimonSaysAction(state, { type: 'USE_REPLAY', playerId: 'p1' });
    expect(r2.ok).toBe(false);

    // p1 fails -> p2 wins (wins = 1)
    state = applySimonSaysAction(state, { type: 'FAIL_SEQUENCE', playerId: 'p1' }).state;
    expect(state.phase).toBe('game_over');
    expect(state.players[1].wins).toBe(1);

    // Rematch resets round, score, replaysLeft, keeps wins!
    const rematch = applySimonSaysAction(state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.round).toBe(1);
    expect(rematch.state.players[0].replaysLeft).toBe(1);
    expect(rematch.state.players[1].wins).toBe(1);
  });

  it('concludes cleanly when reaching maxRound if both players clear all rounds', () => {
    let state = createInitialSimonSaysState(PLAYERS, { startLength: 2, maxRound: 4 });
    let safety = 0;
    while (state.phase === 'playing' && safety < 20) {
      const actor = state.players[state.currentPlayerIndex];
      state = applySimonSaysAction(state, {
        type: 'COMPLETE_ROUND_SEQUENCE',
        playerId: actor.id,
      }).state;
      safety += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(state.round).toBe(4);
    expect(state.winnerId).not.toBeNull();
  });

  it('completes full Bot-vs-Bot simulations cleanly with 0 stalls', () => {
    const bots = [
      { id: 'b1', name: 'Bot A', avatarId: 'fox', color: '#FF6B8B', isBot: true },
      { id: 'b2', name: 'Bot B', avatarId: 'panda', color: '#38BDF8', isBot: true },
    ];

    let state = createInitialSimonSaysState(bots);
    let steps = 0;
    while (state.phase === 'playing' && steps < 60) {
      const pendingId = getPendingSimonSaysBotPlayerId(state);
      const action = getNextSimonSaysBotAction(state);
      expect(pendingId).not.toBeNull();
      expect(action).not.toBeNull();
      const res = applySimonSaysAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      steps += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
    expect(getPendingSimonSaysBotPlayerId(state)).toBeNull();
  });
});
