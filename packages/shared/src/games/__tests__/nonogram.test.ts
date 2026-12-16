import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NONOGRAM_SETTINGS,
  NONOGRAM_BASE_REWARD,
  NONOGRAM_CELL_COUNT,
  NONOGRAM_GRID_SIZE,
  NONOGRAM_HINT_COST,
  NONOGRAM_PUZZLES,
  applyNonogramAction,
  computeLineClues,
  createInitialNonogramState,
  getColClueMatches,
  getNextNonogramBotAction,
  getPendingNonogramBotPlayerId,
  getRowClueMatches,
  isNonogramSolved,
  type NonogramPlayerInput,
  type RngProvider,
} from '../nonogram/index.js';

function createSeededRng(seed = 8484): RngProvider {
  let s = seed >>> 0;
  let nowTick = 1_740_000_000_000;
  const nextFloat = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    nextFloat,
    now: () => {
      nowTick += 1000;
      return nowTick;
    },
  };
}

const HUMAN_COUPLE: NonogramPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Linh', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const HUMAN_VS_BOT: NonogramPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot1', name: 'Họa Sĩ Bot', avatarId: 'cat', color: '#2563EB', isBot: true },
];

const BOT_VS_BOT: NonogramPlayerInput[] = [
  { id: 'bot1', name: 'Bot A', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Bot B', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

function findHighUnicodeTofu(text: string): string[] {
  const bad: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa70) {
      bad.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return bad;
}

describe('nonogram engine (Game #84 — Tranh Mật Mã Nonogram 5×5)', () => {
  it('ships 20 unique handcrafted 5×5 pixel-art puzzles with valid clues and zero Unicode 12+/13+ tofu', () => {
    expect(NONOGRAM_PUZZLES.length).toBe(20);

    const idSet = new Set<string>();
    const titleSet = new Set<string>();
    const patternSet = new Set<string>();
    const tofuHits: string[] = [];

    for (const p of NONOGRAM_PUZZLES) {
      expect(idSet.has(p.id)).toBe(false);
      idSet.add(p.id);

      expect(titleSet.has(p.title)).toBe(false);
      titleSet.add(p.title);

      expect(p.solution.length).toBe(NONOGRAM_CELL_COUNT);
      const patternKey = p.solution.join('');
      expect(patternSet.has(patternKey)).toBe(false);
      patternSet.add(patternKey);

      const filledCount = p.solution.filter((v) => v === 1).length;
      expect(filledCount).toBeGreaterThanOrEqual(9);
      expect(filledCount).toBeLessThanOrEqual(21);

      expect(p.rowClues.length).toBe(NONOGRAM_GRID_SIZE);
      expect(p.colClues.length).toBe(NONOGRAM_GRID_SIZE);
      expect(isNonogramSolved(p.solution, p)).toBe(true);

      for (const hit of findHighUnicodeTofu(`${p.title} ${p.emoji}`)) {
        tofuHits.push(`${p.id}:${hit}`);
      }
    }

    expect(tofuHits).toEqual([]);
  });

  it('computes exact Picross run-length clues via computeLineClues', () => {
    expect(computeLineClues([0, 0, 0, 0, 0])).toEqual([0]);
    expect(computeLineClues([2, 0, 2, 0, 2])).toEqual([0]);
    expect(computeLineClues([1, 1, 1, 1, 1])).toEqual([5]);
    expect(computeLineClues([1, 1, 0, 1, 1])).toEqual([2, 2]);
    expect(computeLineClues([1, 0, 1, 0, 1])).toEqual([1, 1, 1]);
    expect(computeLineClues([0, 1, 1, 1, 0])).toEqual([3]);
    expect(computeLineClues([0, 1, 2, 1, 1])).toEqual([1, 2]);
  });

  it('handles fill/mark toggling, wrong-turn guard, USE_HINT (-15đ), auto-solve completion (+150đ), CLEAR_BOARD, and SKIP_PUZZLE', () => {
    const rng = createSeededRng(101);
    let state = createInitialNonogramState(HUMAN_COUPLE, DEFAULT_NONOGRAM_SETTINGS, rng);

    expect(state.phase).toBe('playing');
    expect(state.currentRound).toBe(1);
    expect(state.totalPuzzles).toBe(3);
    expect(state.currentTurnIndex).toBe(0);
    expect(state.cells.length).toBe(25);

    // Wrong-turn player rejected
    const wrongTurn = applyNonogramAction(
      state,
      { type: 'TOGGLE_CELL', playerId: 'p2', index: 0, mode: 'fill' },
      rng
    );
    expect(wrongTurn.ok).toBe(false);

    // Mark cell 0 as X (2), then toggle off (0)
    state = applyNonogramAction(
      state,
      { type: 'TOGGLE_CELL', playerId: 'p1', index: 0, mode: 'mark' },
      rng
    ).state;
    expect(state.cells[0]).toBe(2);
    state = applyNonogramAction(
      state,
      { type: 'TOGGLE_CELL', playerId: 'p1', index: 0, mode: 'mark' },
      rng
    ).state;
    expect(state.cells[0]).toBe(0);

    // CLEAR_BOARD resets cells cleanly
    state = applyNonogramAction(
      state,
      { type: 'TOGGLE_CELL', playerId: 'p1', index: 12, mode: 'fill' },
      rng
    ).state;
    expect(state.cells[12]).toBe(1);
    state = applyNonogramAction(state, { type: 'CLEAR_BOARD', playerId: 'p1' }, rng).state;
    expect(state.cells.every((c) => c === 0)).toBe(true);

    // Use 1 hint (-15đ deferred since score is 0) -> fills first target pixel
    state = applyNonogramAction(state, { type: 'USE_HINT', playerId: 'p1' }, rng).state;
    expect(state.hintsUsedThisPuzzle).toBe(1);
    expect(state.pendingHintDebt).toBe(NONOGRAM_HINT_COST);
    expect(state.cells.filter((c) => c === 1).length).toBe(1);

    // Fill all remaining target pixels -> auto-triggers completion & advances to Round 2 (P2)!
    const puzzle1Id = state.currentPuzzle.id;
    const solution1 = [...state.currentPuzzle.solution];
    for (let i = 0; i < solution1.length; i += 1) {
      if (solution1[i] === 1 && state.cells[i] !== 1) {
        const res = applyNonogramAction(
          state,
          { type: 'TOGGLE_CELL', playerId: 'p1', index: i, mode: 'fill' },
          rng
        );
        expect(res.ok).toBe(true);
        state = res.state;
        if (state.currentRound > 1) break;
      }
    }

    expect(state.currentRound).toBe(2);
    expect(state.currentTurnIndex).toBe(1);
    expect(state.scores.p1).toBe(NONOGRAM_BASE_REWARD - NONOGRAM_HINT_COST);
    expect(state.lastSolvedArtwork?.puzzleId).toBe(puzzle1Id);
    expect(state.lastSolvedArtwork?.skipped).toBe(false);

    // Check row/col clue matcher helpers on fresh empty puzzle 2
    expect(getRowClueMatches(state.cells, state.currentPuzzle.rowClues).length).toBe(5);
    expect(getColClueMatches(state.cells, state.currentPuzzle.colClues).length).toBe(5);

    // P2 skips Puzzle 2 -> advances to Puzzle 3 (P1)
    state = applyNonogramAction(state, { type: 'SKIP_PUZZLE', playerId: 'p2' }, rng).state;
    expect(state.currentRound).toBe(3);
    expect(state.currentTurnIndex).toBe(0);
    expect(state.players[1].skippedCount).toBe(1);

    // P1 uses hint on Puzzle 3 (score 135 -> 120 immediately!)
    state = applyNonogramAction(state, { type: 'USE_HINT', playerId: 'p1' }, rng).state;
    expect(state.scores.p1).toBe(120);
  });

  it('maintains strict O(1) getPendingNonogramBotPlayerId parity across Human-vs-Bot and full 3-puzzle Bot-vs-Bot matches + REMATCH', () => {
    const rng = createSeededRng(2026);

    // Human-vs-Bot: Round 1 is Human -> pending bot MUST be null!
    const hvb = createInitialNonogramState(HUMAN_VS_BOT, DEFAULT_NONOGRAM_SETTINGS, rng);
    expect(getPendingNonogramBotPlayerId(hvb)).toBeNull();
    expect(getNextNonogramBotAction(hvb, rng)).toBeNull();

    // Full 3-puzzle Bot-vs-Bot match completing cleanly with exact O(1) parity every tick
    let bvb = createInitialNonogramState(BOT_VS_BOT, DEFAULT_NONOGRAM_SETTINGS, rng);
    let ticks = 0;
    while (bvb.phase !== 'game_over' && ticks < 100) {
      const pendingId = getPendingNonogramBotPlayerId(bvb);
      const action = getNextNonogramBotAction(bvb, rng);
      expect(pendingId).toBeTruthy();
      expect(action).not.toBeNull();
      expect(action!.playerId).toBe(pendingId);

      const res = applyNonogramAction(bvb, action!, rng);
      expect(res.ok).toBe(true);
      bvb = res.state;
      ticks += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.history.length).toBe(3);
    expect(new Set(bvb.history.map((h) => h.puzzleId)).size).toBe(3);
    expect(ticks).toBeLessThan(80);
    expect(getPendingNonogramBotPlayerId(bvb)).toBeNull();
    expect(getNextNonogramBotAction(bvb, rng)).toBeNull();

    // REMATCH preserves roundWins and resets match cleanly
    const prevWins = (bvb.roundWins.bot1 ?? 0) + (bvb.roundWins.bot2 ?? 0);
    expect(prevWins).toBeGreaterThanOrEqual(1);

    const rematched = applyNonogramAction(bvb, { type: 'REMATCH', playerId: 'bot1' }, rng);
    expect(rematched.ok).toBe(true);
    expect(rematched.state.phase).toBe('playing');
    expect(rematched.state.currentRound).toBe(1);
    expect(rematched.state.history.length).toBe(0);
    expect(rematched.state.cells.every((c) => c === 0)).toBe(true);
    expect((rematched.state.roundWins.bot1 ?? 0) + (rematched.state.roundWins.bot2 ?? 0)).toBe(
      prevWins
    );
  });
});
