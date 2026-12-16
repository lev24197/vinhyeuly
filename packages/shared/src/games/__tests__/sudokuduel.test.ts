import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SUDOKU_DUEL_SETTINGS,
  SUDOKU_BLANK_COUNTS,
  SUDOKU_COMPLETE_BONUS,
  SUDOKU_CORRECT_POINTS,
  SUDOKU_MAX_HINTS,
  applySudokuDuelAction,
  createInitialSudokuDuelState,
  generateSudoku6x6,
  getNextSudokuDuelBotAction,
  getPendingSudokuDuelBotPlayerId,
  validateSudoku6x6Solution,
  type SudokuDifficulty,
} from '../sudokuduel/index.js';

function makeSeededRng(seed = 2026) {
  let s = seed >>> 0;
  let now = 1700000000000;
  return {
    nextFloat: () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    rollDie: () => 2,
    now: () => {
      now += 100;
      return now;
    },
  };
}

describe('Sudoku 6x6 Duel Engine & Bot AI', () => {
  it('generates 100% valid 6x6 rows, cols, and 2x3 boxes with exact blank counts across all 3 difficulties', () => {
    expect(DEFAULT_SUDOKU_DUEL_SETTINGS).toEqual({ difficulty: 'normal', maxMistakes: 3 });

    const diffs: SudokuDifficulty[] = ['easy', 'normal', 'hard'];
    for (const diff of diffs) {
      for (let seed = 1; seed <= 5; seed += 1) {
        const { givens, solution, totalBlanks } = generateSudoku6x6(diff, makeSeededRng(seed * 73));
        expect(solution).toHaveLength(36);
        expect(givens).toHaveLength(36);
        expect(validateSudoku6x6Solution(solution)).toBe(true);
        expect(totalBlanks).toBe(SUDOKU_BLANK_COUNTS[diff]);
        expect(givens.filter((v) => v === 0)).toHaveLength(SUDOKU_BLANK_COUNTS[diff]);

        // Every non-zero given must match solution
        for (let i = 0; i < 36; i += 1) {
          if (givens[i] !== 0) {
            expect(givens[i]).toBe(solution[i]);
          }
        }
      }
    }
  });

  it('handles PLACE_DIGIT scoring, USE_HINT cap, and immediate completion victory', () => {
    const rng = makeSeededRng(11);
    let state = createInitialSudokuDuelState(
      [
        { id: 'p1', name: 'Ly', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'p2', name: 'Vinh', avatarId: 'bunny', color: '#0EA5E9', isBot: false },
      ],
      { difficulty: 'easy', maxMistakes: 3 },
      rng
    );

    expect(state.phase).toBe('playing');
    expect(state.players[0].totalBlanks).toBe(14);

    // Use 3 hints cleanly, then 4th hint should reject
    for (let h = 0; h < SUDOKU_MAX_HINTS; h += 1) {
      const res = applySudokuDuelAction(state, { type: 'USE_HINT', playerId: 'p1' }, rng);
      expect(res.ok).toBe(true);
      state = res.state;
    }
    expect(state.players[0].hintsUsed).toBe(3);
    expect(state.players[0].filledCount).toBe(3);
    expect(applySudokuDuelAction(state, { type: 'USE_HINT', playerId: 'p1' }, rng).ok).toBe(false);

    // Place remaining 11 empty cells correctly -> immediate victory + completion bonus!
    let placedCorrect = 0;
    for (let idx = 0; idx < 36; idx += 1) {
      if (state.players[0].board[idx] === 0) {
        const res = applySudokuDuelAction(
          state,
          { type: 'PLACE_DIGIT', playerId: 'p1', index: idx, digit: state.solution[idx] },
          rng
        );
        expect(res.ok).toBe(true);
        state = res.state;
        placedCorrect += 1;
      }
    }

    expect(placedCorrect).toBe(11);
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.players[0].finished).toBe(true);
    expect(state.players[0].score).toBe(11 * SUDOKU_CORRECT_POINTS + SUDOKU_COMPLETE_BONUS);
  });

  it('awards victory to rival when a player busts 3 mistake hearts, and resets cleanly on CHANGE_DIFFICULTY / REMATCH', () => {
    const rng = makeSeededRng(27);
    let state = createInitialSudokuDuelState(
      [
        { id: 'p1', name: 'An', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'p2', name: 'Bình', avatarId: 'bunny', color: '#0EA5E9', isBot: false },
      ],
      { difficulty: 'normal', maxMistakes: 3 },
      rng
    );

    const blankIdx = state.givens.findIndex((v) => v === 0);
    const wrongDigit = (state.solution[blankIdx] % 6) + 1;

    for (let m = 0; m < 3; m += 1) {
      const res = applySudokuDuelAction(
        state,
        { type: 'PLACE_DIGIT', playerId: 'p1', index: blankIdx, digit: wrongDigit },
        rng
      );
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.players[0].mistakes).toBe(3);
    expect(state.players[0].failed).toBe(true);
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p2');

    // Change difficulty & rematch reset cleanly
    let res = applySudokuDuelAction(
      state,
      { type: 'CHANGE_DIFFICULTY', playerId: 'p1', difficulty: 'hard' },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(state.difficulty).toBe('hard');
    expect(state.players[0].totalBlanks).toBe(22);
    expect(state.players[0].mistakes).toBe(0);

    res = applySudokuDuelAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.roundNumber).toBe(2);
    expect(res.state.phase).toBe('playing');
  });

  it('satisfies O(1) getPendingSudokuDuelBotPlayerId and completes a full Bot-vs-Bot match cleanly', () => {
    const rng = makeSeededRng(99);
    const hvb = createInitialSudokuDuelState(
      [
        { id: 'human', name: 'Ly', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'bot1', name: 'Bot', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { difficulty: 'normal' },
      rng
    );
    expect(getPendingSudokuDuelBotPlayerId(hvb)).toBeNull();
    expect(getNextSudokuDuelBotAction(hvb, rng)).toBeNull();

    let bvb = createInitialSudokuDuelState(
      [
        { id: 'bot-a', name: 'Bot Hồng', avatarId: 'peach', color: '#F43F5E', isBot: true },
        { id: 'bot-b', name: 'Bot Xanh', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { difficulty: 'normal' },
      rng
    );
    expect(getPendingSudokuDuelBotPlayerId(bvb)).toBe('bot-a');

    let steps = 0;
    while (bvb.phase !== 'game_over' && steps < 80) {
      const act = getNextSudokuDuelBotAction(bvb, rng);
      expect(act).not.toBeNull();
      const applied = applySudokuDuelAction(bvb, act!, rng);
      expect(applied.ok).toBe(true);
      bvb = applied.state;
      steps += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.winnerId).toBeTruthy();
    expect(getPendingSudokuDuelBotPlayerId(bvb)).toBeNull();
  });
});
