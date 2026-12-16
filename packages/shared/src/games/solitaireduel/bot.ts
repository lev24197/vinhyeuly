import {
  createSolitaireBoard,
  defaultSolitaireRng,
  drawSolitaireStock,
  findBestSolitaireHint,
  moveSolitaireStack,
  moveSolitaireToFoundation,
  type SolitaireRng,
} from './engine.js';
import {
  SOLITAIRE_DECK_SIZE,
  type SolitaireBoard,
  type SolitaireDuelAction,
  type SolitaireDuelState,
  type SolitaireHint,
} from './types.js';

export interface SolitaireBotStepResult {
  board: SolitaireBoard;
  moved: boolean;
  hint: SolitaireHint | null;
  deadlocked: boolean;
}

function nextFloat(rng: SolitaireRng): number {
  return typeof rng === 'function' ? rng() : rng.nextFloat();
}

/**
 * Advances a Rival Bot's local 28-card Mini-Klondike board by ONE optimal move
 * using `findBestSolitaireHint`! Pure & immutable.
 */
export function stepSolitaireBotBoard(board: SolitaireBoard): SolitaireBotStepResult {
  if (board.completed) {
    return { board, moved: false, hint: null, deadlocked: false };
  }

  const hint = findBestSolitaireHint(board);
  if (!hint) {
    return { board, moved: false, hint: null, deadlocked: true };
  }

  if (hint.kind === 'to_foundation') {
    const res = moveSolitaireToFoundation(board, hint.source);
    return {
      board: res.board,
      moved: res.ok,
      hint,
      deadlocked: !res.ok,
    };
  }

  if (hint.kind === 'to_tableau') {
    const res = moveSolitaireStack(board, hint.source, hint.targetCol);
    return {
      board: res.board,
      moved: res.ok,
      hint,
      deadlocked: !res.ok,
    };
  }

  const res = drawSolitaireStock(board);
  return {
    board: res.board,
    moved: res.ok,
    hint,
    deadlocked: !res.ok,
  };
}

/**
 * Simulates a full bounded Mini-Klondike run for headless Bot-vs-Bot races (< 1ms).
 */
export function simulateSolitaireBotRun(
  seed: number,
  maxSteps = 90
): SolitaireBoard {
  let board = createSolitaireBoard(seed);
  for (let i = 0; i < maxSteps; i += 1) {
    if (board.completed) break;
    const step = stepSolitaireBotBoard(board);
    board = step.board;
    if (!step.moved || step.deadlocked) break;
  }
  return board;
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('solitaireduel', state)`.
 * - Returns an unfinished bot ONLY when all human players finished OR all players are bots.
 * - Returns `null` while humans are still playing so the UI drives the live Rival Bot board!
 */
export function getPendingSolitaireDuelBotPlayerId(
  state: SolitaireDuelState
): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextSolitaireDuelBotAction(
  state: SolitaireDuelState,
  rng: SolitaireRng = defaultSolitaireRng
): SolitaireDuelAction | null {
  const botId = getPendingSolitaireDuelBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  // If live UI already drove the Rival Bot's real board, finish with its live score/progress!
  const hasLiveProgress = bot.score > 0 || bot.foundationCount > 0 || bot.moves > 0;
  if (hasLiveProgress) {
    return {
      type: 'FINISH_SOLITAIRE',
      playerId: bot.id,
      score: bot.score,
      foundationCount: bot.foundationCount,
      moves: bot.moves,
      elapsedMs: bot.elapsedMs > 0 ? bot.elapsedMs : Math.min(state.durationSec * 1000, bot.moves * 1350),
      cleared: bot.cleared || bot.foundationCount >= SOLITAIRE_DECK_SIZE,
    };
  }

  // Headless Bot-vs-Bot or instant finish: simulate a real Mini-Klondike board on the match seed!
  const stepBudget = 45 + Math.floor(nextFloat(rng) * 45);
  const simulated = simulateSolitaireBotRun(state.dealSeed, stepBudget);
  const elapsedMs = Math.min(
    state.durationSec * 1000,
    Math.max(4000, simulated.moves * (950 + Math.floor(nextFloat(rng) * 350)))
  );

  return {
    type: 'FINISH_SOLITAIRE',
    playerId: bot.id,
    score: simulated.score,
    foundationCount: simulated.foundationCount,
    moves: simulated.moves,
    elapsedMs,
    cleared: simulated.completed,
  };
}
