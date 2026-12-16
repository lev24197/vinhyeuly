import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MANCALA_SETTINGS,
  MANCALA_P0_STORE,
  MANCALA_P1_STORE,
  applyMancalaAction,
  countTotalGems,
  createInitialMancalaState,
  findBestMancalaPit,
  getLegalMancalaPits,
  getNextMancalaBotAction,
  getPendingMancalaBotPlayerId,
  previewMancalaLanding,
  type MancalaCreatePlayerInput,
} from '../mancala/index.js';

const TWO_HUMANS: MancalaCreatePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'peach', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'bunny', isBot: false },
];

const TWO_BOTS: MancalaCreatePlayerInput[] = [
  { id: 'bot-a', name: 'Bot Kim Cương', avatarId: 'peach', isBot: true },
  { id: 'bot-b', name: 'Bot Ngọc Bích', avatarId: 'bunny', isBot: true },
];

describe('Mancala Kalah 6x2 Engine & Alpha-Beta Bot', () => {
  it('initializes with 48 gems (4 per pit, 0 in stores) and preserves conservation invariant', () => {
    const state = createInitialMancalaState(TWO_HUMANS);
    expect(state.settings).toEqual(DEFAULT_MANCALA_SETTINGS);
    expect(state.pits).toHaveLength(14);
    expect(state.pits).toEqual([4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]);
    expect(countTotalGems(state.pits)).toBe(48);
    expect(getLegalMancalaPits(state.pits, 0)).toEqual([0, 1, 2, 3, 4, 5]);

    // Wrong-turn actor guard
    const wrongTurn = applyMancalaAction(state, {
      type: 'SOW_PIT',
      playerId: 'p2',
      pitIndex: 7,
    });
    expect(wrongTurn.ok).toBe(false);

    // Opponent pit guard
    const wrongSide = applyMancalaAction(state, {
      type: 'SOW_PIT',
      playerId: 'p1',
      pitIndex: 7,
    });
    expect(wrongSide.ok).toBe(false);

    // Standard opening move from pit 0 -> lands at pit 4, passes turn to p2
    const step1 = applyMancalaAction(state, {
      type: 'SOW_PIT',
      playerId: 'p1',
      pitIndex: 0,
    });
    expect(step1.ok).toBe(true);
    expect(step1.state.pits).toEqual([0, 5, 5, 5, 5, 4, 0, 4, 4, 4, 4, 4, 4, 0]);
    expect(countTotalGems(step1.state.pits)).toBe(48);
    expect(step1.state.currentPlayerIndex).toBe(1);
    expect(step1.state.lastEvent).toBe('normal');
  });

  it('awards Extra Turn when last gem lands in own Store and skips opponent Store on wrap-around', () => {
    const initial = createInitialMancalaState(TWO_HUMANS);

    // Pit 2 has 4 gems -> 3, 4, 5, 6 (own Store!) -> Extra Turn!
    const preview = previewMancalaLanding(initial.pits, 2, 0);
    expect(preview).not.toBeNull();
    expect(preview?.landingIndex).toBe(MANCALA_P0_STORE);
    expect(preview?.isExtraTurn).toBe(true);

    const res = applyMancalaAction(initial, {
      type: 'SOW_PIT',
      playerId: 'p1',
      pitIndex: 2,
    });
    expect(res.ok).toBe(true);
    expect(res.state.currentPlayerIndex).toBe(0);
    expect(res.state.lastEvent).toBe('extra_turn');
    expect(res.state.pits[MANCALA_P0_STORE]).toBe(1);
    expect(res.state.players[0].extraTurns).toBe(1);
    expect(countTotalGems(res.state.pits)).toBe(48);

    // Verify skipping opponent Store (index 13) when sowing 14 gems from pit 5
    const wrapState = {
      ...initial,
      pits: [1, 1, 1, 1, 1, 14, 10, 2, 2, 2, 2, 2, 2, 7],
    };
    const wrapped = applyMancalaAction(wrapState, {
      type: 'SOW_PIT',
      playerId: 'p1',
      pitIndex: 5,
    });
    expect(wrapped.ok).toBe(true);
    // Opponent store (index 13) MUST remain 7!
    expect(wrapped.state.pits[MANCALA_P1_STORE]).toBe(7);
    expect(countTotalGems(wrapped.state.pits)).toBe(48);
  });

  it('executes opposite-pit Capture (12 - pitIndex) into own Store and handles sweep-end + rematch', () => {
    const base = createInitialMancalaState(TWO_HUMANS);
    // P1 pit 1 has 2 gems -> lands in empty pit 3, opposite pit 9 has 6 gems -> captures 1 + 6 = 7!
    const captureBoard = {
      ...base,
      pits: [1, 2, 1, 0, 2, 1, 12, 3, 3, 6, 3, 2, 2, 10],
    };
    const preview = previewMancalaLanding(captureBoard.pits, 1, 0);
    expect(preview?.isCapture).toBe(true);
    expect(preview?.oppositeIndex).toBe(9);
    expect(preview?.captureAmount).toBe(7);

    const capRes = applyMancalaAction(captureBoard, {
      type: 'SOW_PIT',
      playerId: 'p1',
      pitIndex: 1,
    });
    expect(capRes.ok).toBe(true);
    expect(capRes.state.lastEvent).toBe('capture');
    expect(capRes.state.lastCapturedCount).toBe(7);
    expect(capRes.state.pits[3]).toBe(0);
    expect(capRes.state.pits[9]).toBe(0);
    expect(capRes.state.pits[MANCALA_P0_STORE]).toBe(19);
    expect(capRes.state.players[0].captures).toBe(1);
    expect(countTotalGems(capRes.state.pits)).toBe(48);

    // Sweep-end test: P1 has only 1 gem left in pit 5 -> sowing into Store 6 empties P1 side -> sweeps P2 gems to Store 13
    const endBoard = {
      ...base,
      pits: [0, 0, 0, 0, 0, 1, 26, 2, 2, 1, 1, 2, 2, 11],
    };
    const endRes = applyMancalaAction(endBoard, {
      type: 'SOW_PIT',
      playerId: 'p1',
      pitIndex: 5,
    });
    expect(endRes.ok).toBe(true);
    expect(endRes.state.phase).toBe('game_over');
    expect(endRes.state.pits[MANCALA_P0_STORE]).toBe(27);
    expect(endRes.state.pits[MANCALA_P1_STORE]).toBe(21);
    expect(endRes.state.winnerId).toBe('p1');
    expect(endRes.state.matchWins.p1).toBe(1);
    expect(countTotalGems(endRes.state.pits)).toBe(48);

    // Rematch resets to 48 gems & alternates starter to Player 1 (index 1)
    const rematchRes = applyMancalaAction(endRes.state, { type: 'REMATCH', playerId: 'p1' });
    expect(rematchRes.ok).toBe(true);
    expect(rematchRes.state.phase).toBe('playing');
    expect(rematchRes.state.roundNumber).toBe(2);
    expect(rematchRes.state.currentPlayerIndex).toBe(1);
    expect(rematchRes.state.pits).toEqual([4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]);
    expect(rematchRes.state.matchWins.p1).toBe(1);
  });

  it('runs depth-4 Alpha-Beta Bot with exact O(1) pending guard and finishes full Bot-vs-Bot match cleanly', () => {
    let state = createInitialMancalaState(TWO_BOTS);

    // Opening move: depth-4 Alpha-Beta picks one of Kalah(6,4)'s two strongest openings (pit 2 or pit 5)
    const openingBest = findBestMancalaPit(state);
    expect([2, 5]).toContain(openingBest);

    // Tactical 2-move combo: pit 5 gives FREE Extra Turn (+1) BEFORE pit 1 captures +9 -> Bot finds pit 5 -> pit 1!
    const comboState = {
      ...state,
      pits: [1, 2, 3, 0, 1, 1, 10, 2, 2, 8, 2, 2, 2, 12],
    };
    expect(findBestMancalaPit(comboState)).toBe(5);
    const afterExtra = applyMancalaAction(comboState, {
      type: 'SOW_PIT',
      playerId: 'bot-a',
      pitIndex: 5,
    });
    expect(afterExtra.ok).toBe(true);
    expect(afterExtra.state.currentPlayerIndex).toBe(0);
    expect(findBestMancalaPit(afterExtra.state)).toBe(1);

    // Direct capture check (no extra turn available): pit 1 captures 1 + 8 = 9 gems immediately!
    const tacticalState = {
      ...state,
      pits: [1, 2, 3, 0, 1, 2, 10, 2, 2, 8, 2, 2, 2, 11],
    };
    expect(findBestMancalaPit(tacticalState)).toBe(1);

    // Tactical extra-turn sweep win: pit 4 (2 gems) -> Store 6 extra turn -> pit 5 (1 gem) wins!
    const extraWinState = {
      ...state,
      pits: [0, 0, 0, 0, 2, 0, 22, 2, 2, 2, 2, 2, 2, 12],
    };
    expect(findBestMancalaPit(extraWinState)).toBe(4);

    let steps = 0;
    const t0 = performance.now();
    while (state.phase === 'playing' && steps < 180) {
      const pendingId = getPendingMancalaBotPlayerId(state);
      expect(pendingId).toBe(state.players[state.currentPlayerIndex].id);

      const action = getNextMancalaBotAction(state);
      expect(action).not.toBeNull();
      const res = applyMancalaAction(state, action!);
      expect(res.ok).toBe(true);
      state = res.state;
      expect(countTotalGems(state.pits)).toBe(48);
      steps += 1;
    }
    const elapsedMs = performance.now() - t0;

    expect(state.phase).toBe('game_over');
    expect(getPendingMancalaBotPlayerId(state)).toBeNull();
    expect(state.pits[MANCALA_P0_STORE] + state.pits[MANCALA_P1_STORE]).toBe(48);
    expect(steps).toBeLessThan(180);
    // Entire full game of depth-4 Alpha-Beta moves should run well under 250ms total
    expect(elapsedMs).toBeLessThan(250);
  });
});
