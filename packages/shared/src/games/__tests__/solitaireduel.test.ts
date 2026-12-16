import { describe, expect, it } from 'vitest';
import {
  SOLITAIRE_CLEAR_BONUS,
  SOLITAIRE_DECK_SIZE,
  SOLITAIRE_FLIP_POINTS,
  SOLITAIRE_FOUNDATION_POINTS,
  SOLITAIRE_TABLEAU_COLS,
  applySolitaireDuelAction,
  autoCompleteSolitaireStep,
  createInitialSolitaireDuelState,
  createSolitaireBoard,
  drawSolitaireStock,
  findBestSolitaireHint,
  getNextSolitaireDuelBotAction,
  getPendingSolitaireDuelBotPlayerId,
  makeSolitaireCardId,
  moveSolitaireStack,
  moveSolitaireToFoundation,
  simulateSolitaireBotRun,
  stepSolitaireBotBoard,
  type RngProvider,
  type SolitaireBoard,
  type SolitaireCard,
  type SolitaireRank,
  type SolitaireSuit,
} from '../solitaireduel/index.js';

function makeSeededRng(seedStart = 42): RngProvider {
  let s = seedStart >>> 0;
  let clock = 1_700_000_000_000;
  const nextFloat = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    nextFloat,
    now: () => {
      clock += 250;
      return clock;
    },
  };
}

function makeCard(suit: SolitaireSuit, rank: SolitaireRank, faceUp = true): SolitaireCard {
  return { id: makeSolitaireCardId(suit, rank), suit, rank, faceUp };
}

function assert28CardConservation(board: SolitaireBoard): void {
  const allIds = new Set<string>();
  let total = 0;

  for (const col of board.tableau) {
    for (const c of col) {
      allIds.add(c.id);
      total += 1;
    }
  }
  for (const c of board.stock) {
    allIds.add(c.id);
    total += 1;
  }
  for (const c of board.waste) {
    allIds.add(c.id);
    total += 1;
  }
  for (const f of board.foundations) {
    for (const c of f) {
      allIds.add(c.id);
      total += 1;
    }
  }

  expect(total).toBe(SOLITAIRE_DECK_SIZE);
  expect(allIds.size).toBe(SOLITAIRE_DECK_SIZE);
}

describe('solitaireduel engine & bot', () => {
  it('deals a valid deterministic 28-card Mini-Klondike board (15 tableau + 13 stock) with strict card conservation', () => {
    const boardA = createSolitaireBoard(20261217);
    const boardB = createSolitaireBoard(20261217);

    expect(boardA.tableau).toHaveLength(SOLITAIRE_TABLEAU_COLS);
    expect(boardA.tableau.map((c) => c.length)).toEqual([1, 2, 3, 4, 5]);
    expect(boardA.stock).toHaveLength(13);
    expect(boardA.waste).toHaveLength(0);
    expect(boardA.foundations.map((f) => f.length)).toEqual([0, 0, 0, 0]);
    expect(boardA.foundationCount).toBe(0);
    expect(boardA.completed).toBe(false);

    // Same seed produces exact identical fair deal for both racing players
    expect(boardA.tableau).toEqual(boardB.tableau);
    expect(boardA.stock).toEqual(boardB.stock);

    // Only the top card of each column starts face-up
    for (const col of boardA.tableau) {
      for (let i = 0; i < col.length; i += 1) {
        expect(col[i].faceUp).toBe(i === col.length - 1);
      }
    }
    expect(boardA.stock.every((c) => !c.faceUp)).toBe(true);

    assert28CardConservation(boardA);
  });

  it('enforces alternating-color descending tableau rules, 7-on-empty, ascending same-suit foundation, flip +10 and full-clear +100 bonus', () => {
    // Craft a controlled valid board to test every rule deterministically
    const base: SolitaireBoard = {
      seed: 99,
      tableau: [
        [makeCard(3, 7, true)], // Col 0: 7♠
        [makeCard(0, 5, false), makeCard(2, 6, true)], // Col 1: [5♣ down, 6♥ up]
        [], // Col 2: empty
        [makeCard(3, 1, true)], // Col 3: A♠
        [makeCard(0, 6, true)], // Col 4: 6♣ (same black color as 7♠)
      ],
      stock: [],
      waste: [makeCard(3, 2, true), makeCard(1, 7, true)], // top of waste is 7♦
      foundations: [[], [], [], []],
      score: 0,
      foundationCount: 0,
      moves: 0,
      stockRecycles: 0,
      passesSinceProgress: 0,
      completed: false,
    };

    // Reject same-color descending move (6♣ onto 7♠)
    const sameColorFail = moveSolitaireStack(
      base,
      { kind: 'tableau', col: 4, cardIndex: 0 },
      0
    );
    expect(sameColorFail.ok).toBe(false);

    // Reject non-7 onto empty column (6♣ onto Col 2)
    const nonSevenEmptyFail = moveSolitaireStack(
      base,
      { kind: 'tableau', col: 4, cardIndex: 0 },
      2
    );
    expect(nonSevenEmptyFail.ok).toBe(false);

    // Accept 7♦ from waste onto empty Col 2!
    const sevenToEmpty = moveSolitaireStack(base, { kind: 'waste' }, 2);
    expect(sevenToEmpty.ok).toBe(true);
    expect(sevenToEmpty.board.tableau[2]).toHaveLength(1);
    expect(sevenToEmpty.board.tableau[2][0].id).toBe('1-7');

    // Accept alternating-color descending 6♥ onto 7♠ (reveals hidden 5♣ -> +10đ!)
    const redOnBlack = moveSolitaireStack(
      sevenToEmpty.board,
      { kind: 'tableau', col: 1, cardIndex: 1 },
      0
    );
    expect(redOnBlack.ok).toBe(true);
    expect(redOnBlack.flippedCard).toBe(true);
    expect(redOnBlack.pointsDelta).toBe(SOLITAIRE_FLIP_POINTS);
    expect(redOnBlack.board.tableau[1][0].faceUp).toBe(true);
    expect(redOnBlack.board.tableau[0].map((c) => c.id)).toEqual(['3-7', '2-6']);

    // Reject 2♠ to foundation before A♠ is placed
    const skipAceFail = moveSolitaireToFoundation(redOnBlack.board, { kind: 'waste' });
    expect(skipAceFail.ok).toBe(false);

    // Accept A♠ from Col 3 -> Foundation (+15đ)
    const aceUp = moveSolitaireToFoundation(redOnBlack.board, { kind: 'tableau', col: 3 });
    expect(aceUp.ok).toBe(true);
    expect(aceUp.pointsDelta).toBe(SOLITAIRE_FOUNDATION_POINTS);
    expect(aceUp.board.foundations[3]).toHaveLength(1);
    expect(aceUp.board.foundationCount).toBe(1);

    // Now accept 2♠ from Waste -> Foundation (+15đ)
    const twoUp = moveSolitaireToFoundation(aceUp.board, { kind: 'waste' });
    expect(twoUp.ok).toBe(true);
    expect(twoUp.board.foundations[3]).toHaveLength(2);
    expect(twoUp.board.score).toBe(SOLITAIRE_FLIP_POINTS + SOLITAIRE_FOUNDATION_POINTS * 2);

    // Test 28/28 full-clear +100 bonus!
    const almostDone: SolitaireBoard = {
      seed: 100,
      tableau: [[makeCard(3, 7, true)], [], [], [], []],
      stock: [],
      waste: [],
      foundations: [
        [1, 2, 3, 4, 5, 6, 7].map((r) => makeCard(0, r as SolitaireRank)),
        [1, 2, 3, 4, 5, 6, 7].map((r) => makeCard(1, r as SolitaireRank)),
        [1, 2, 3, 4, 5, 6, 7].map((r) => makeCard(2, r as SolitaireRank)),
        [1, 2, 3, 4, 5, 6].map((r) => makeCard(3, r as SolitaireRank)),
      ],
      score: 405,
      foundationCount: 27,
      moves: 40,
      stockRecycles: 0,
      passesSinceProgress: 0,
      completed: false,
    };

    const clearRes = moveSolitaireToFoundation(almostDone, { kind: 'tableau', col: 0 });
    expect(clearRes.ok).toBe(true);
    expect(clearRes.completedNow).toBe(true);
    expect(clearRes.board.completed).toBe(true);
    expect(clearRes.board.foundationCount).toBe(28);
    expect(clearRes.pointsDelta).toBe(SOLITAIRE_FOUNDATION_POINTS + SOLITAIRE_CLEAR_BONUS);
    expect(clearRes.board.score).toBe(405 + SOLITAIRE_FOUNDATION_POINTS + SOLITAIRE_CLEAR_BONUS);
    assert28CardConservation(clearRes.board);
  });

  it('supports Stock draw & recycle, findBestSolitaireHint, autoCompleteSolitaireStep, and loop-free stepSolitaireBotBoard', () => {
    let board = createSolitaireBoard(777);
    const initialStockIds = board.stock.map((c) => c.id);

    // Draw all 13 stock cards
    for (let i = 0; i < 13; i += 1) {
      const res = drawSolitaireStock(board);
      expect(res.ok).toBe(true);
      board = res.board;
    }
    expect(board.stock).toHaveLength(0);
    expect(board.waste).toHaveLength(13);
    assert28CardConservation(board);

    // Recycle waste back into stock preserving exact draw order!
    const recycled = drawSolitaireStock(board);
    expect(recycled.ok).toBe(true);
    expect(recycled.board.stock).toHaveLength(13);
    expect(recycled.board.waste).toHaveLength(0);
    expect(recycled.board.stockRecycles).toBe(1);
    expect(recycled.board.stock.map((c) => c.id)).toEqual(initialStockIds);
    assert28CardConservation(recycled.board);

    // Hint & autoComplete step test on a board with an exposed Ace
    const hintBoard: SolitaireBoard = {
      seed: 5,
      tableau: [[makeCard(2, 1, true)], [], [], [], []],
      stock: [],
      waste: [],
      foundations: [[], [], [], []],
      score: 0,
      foundationCount: 0,
      moves: 0,
      stockRecycles: 0,
      passesSinceProgress: 0,
      completed: false,
    };
    const hint = findBestSolitaireHint(hintBoard);
    expect(hint).not.toBeNull();
    expect(hint?.kind).toBe('to_foundation');

    const autoStep = autoCompleteSolitaireStep(hintBoard);
    expect(autoStep.ok).toBe(true);
    expect(autoStep.board.foundationCount).toBe(1);

    // Run stepSolitaireBotBoard across 10 seeds — must make real progress with 0 crashes & 28-card conservation
    let totalFoundationsAcrossSeeds = 0;
    for (let seed = 101; seed <= 110; seed += 1) {
      let b = createSolitaireBoard(seed);
      for (let stepIdx = 0; stepIdx < 80; stepIdx += 1) {
        const res = stepSolitaireBotBoard(b);
        b = res.board;
        if (!res.moved || res.deadlocked || b.completed) break;
      }
      assert28CardConservation(b);
      totalFoundationsAcrossSeeds += b.foundationCount;
    }
    expect(totalFoundationsAcrossSeeds).toBeGreaterThan(25);
  });

  it('completes Human-vs-Bot & 6 Bot-vs-Bot races cleanly with strict O(1) pending-bot parity and REMATCH', () => {
    const rng = makeSeededRng(2026);

    // 1. Human vs Bot O(1) parity test
    let vsBot = createInitialSolitaireDuelState(
      [
        { id: 'human_1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot_1', name: 'Bot Klondike', avatarId: 'cat', isBot: true },
      ],
      { durationSec: 90 },
      rng
    );

    // While human is still playing, pending bot MUST be null (UI drives live Rival Bot!)
    expect(getPendingSolitaireDuelBotPlayerId(vsBot)).toBeNull();
    expect(getNextSolitaireDuelBotAction(vsBot, rng)).toBeNull();

    // Live progress reports update scoreboard cleanly for both human and live Rival Bot
    const progRes = applySolitaireDuelAction(
      vsBot,
      {
        type: 'REPORT_PROGRESS',
        playerId: 'human_1',
        score: 165,
        foundationCount: 9,
        moves: 21,
        elapsedMs: 28000,
      },
      rng
    );
    expect(progRes.ok).toBe(true);
    vsBot = progRes.state;

    const botProgRes = applySolitaireDuelAction(
      vsBot,
      {
        type: 'REPORT_PROGRESS',
        playerId: 'bot_1',
        score: 180,
        foundationCount: 10,
        moves: 22,
        elapsedMs: 30000,
      },
      rng
    );
    expect(botProgRes.ok).toBe(true);
    vsBot = botProgRes.state;
    expect(vsBot.scores['human_1']).toBe(165);
    expect(vsBot.scores['bot_1']).toBe(180);
    expect(getPendingSolitaireDuelBotPlayerId(vsBot)).toBeNull();

    // Human finishes with full 28/28 clear -> pending bot wakes up immediately!
    const humanFin = applySolitaireDuelAction(
      vsBot,
      {
        type: 'FINISH_SOLITAIRE',
        playerId: 'human_1',
        score: 620,
        foundationCount: 28,
        moves: 54,
        elapsedMs: 42000,
        cleared: true,
      },
      rng
    );
    expect(humanFin.ok).toBe(true);
    vsBot = humanFin.state;
    expect(vsBot.phase).toBe('playing');
    expect(getPendingSolitaireDuelBotPlayerId(vsBot)).toBe('bot_1');

    const botAct = getNextSolitaireDuelBotAction(vsBot, rng);
    expect(botAct).not.toBeNull();
    expect(botAct?.type).toBe('FINISH_SOLITAIRE');
    if (botAct?.type === 'FINISH_SOLITAIRE') {
      expect(botAct.score).toBe(180);
      expect(botAct.foundationCount).toBe(10);
    }
    const botFin = applySolitaireDuelAction(vsBot, botAct!, rng);
    expect(botFin.ok).toBe(true);
    vsBot = botFin.state;
    expect(vsBot.phase).toBe('game_over');
    expect(vsBot.winnerId).toBe('human_1');
    expect(vsBot.matchWins['human_1']).toBe(1);
    expect(getPendingSolitaireDuelBotPlayerId(vsBot)).toBeNull();

    // REMATCH resets round cleanly while preserving matchWins & rotating dealSeed
    const oldSeed = vsBot.dealSeed;
    const rematchRes = applySolitaireDuelAction(vsBot, { type: 'REMATCH', playerId: 'human_1' }, rng);
    expect(rematchRes.ok).toBe(true);
    expect(rematchRes.state.phase).toBe('playing');
    expect(rematchRes.state.roundNumber).toBe(2);
    expect(rematchRes.state.dealSeed).not.toBe(oldSeed);
    expect(rematchRes.state.matchWins['human_1']).toBe(1);
    expect(rematchRes.state.scores['human_1']).toBe(0);

    // 2. 6 full Bot-vs-Bot stress matches verifying O(1) parity & real Klondike simulations
    for (let matchIdx = 0; matchIdx < 6; matchIdx += 1) {
      let state = createInitialSolitaireDuelState(
        [
          { id: 'bot_a', name: 'Bot A', avatarId: 'bear', isBot: true },
          { id: 'bot_b', name: 'Bot B', avatarId: 'cat', isBot: true },
        ],
        { durationSec: 90 },
        rng
      );

      let safety = 0;
      while (state.phase === 'playing' && safety < 10) {
        const pendingId = getPendingSolitaireDuelBotPlayerId(state);
        const action = getNextSolitaireDuelBotAction(state, rng);
        expect(Boolean(pendingId)).toBe(Boolean(action));
        if (!action) break;
        if (action.type === 'FINISH_SOLITAIRE') {
          expect(action.playerId).toBe(pendingId);
        }
        const applied = applySolitaireDuelAction(state, action, rng);
        expect(applied.ok).toBe(true);
        state = applied.state;
        safety += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(getPendingSolitaireDuelBotPlayerId(state)).toBeNull();
      expect(getNextSolitaireDuelBotAction(state, rng)).toBeNull();
    }

    // Verify simulateSolitaireBotRun directly returns valid board
    const sim = simulateSolitaireBotRun(12345);
    assert28CardConservation(sim);
  });
});
