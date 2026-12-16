import {
  createMahjongBoard,
  defaultMahjongRng,
  findFreeMahjongPair,
  matchMahjongPair,
  shuffleRemainingMahjongTiles,
  type MahjongRng,
} from './engine.js';
import {
  MAHJONG_TOTAL_PAIRS,
  type MahjongBoard,
  type MahjongFreePair,
  type MahjongSolAction,
  type MahjongSolState,
} from './types.js';

export interface MahjongBotStepResult {
  board: MahjongBoard;
  moved: boolean;
  shuffled: boolean;
  matchedPair: MahjongFreePair | null;
}

function nextFloat(rng: MahjongRng): number {
  return typeof rng === 'function' ? rng() : rng.nextFloat();
}

/**
 * Advances a Rival Bot's 36-tile 2-layer Mahjong Pyramid by ONE smart move!
 * Matches the best free pair via `findFreeMahjongPair`, or reshuffles cleanly if deadlocked.
 */
export function stepMahjongBotBoard(
  board: MahjongBoard,
  rng: MahjongRng = defaultMahjongRng
): MahjongBotStepResult {
  if (board.completed || board.remainingTiles < 2) {
    return { board, moved: false, shuffled: false, matchedPair: null };
  }

  const pair = findFreeMahjongPair(board);
  if (pair) {
    const res = matchMahjongPair(board, pair.tileIdA, pair.tileIdB);
    return {
      board: res.board,
      moved: res.ok,
      shuffled: false,
      matchedPair: res.ok ? pair : null,
    };
  }

  const shuf = shuffleRemainingMahjongTiles(board, rng);
  return {
    board: shuf.board,
    moved: shuf.ok,
    shuffled: shuf.ok,
    matchedPair: null,
  };
}

/**
 * Simulates a complete bounded Mahjong Solitaire run for headless Bot-vs-Bot races (< 1ms).
 */
export function simulateMahjongBotRun(
  seed: number,
  maxSteps = 40,
  rng: MahjongRng = defaultMahjongRng
): MahjongBoard {
  let board = createMahjongBoard(seed);
  for (let i = 0; i < maxSteps; i += 1) {
    if (board.completed) break;
    const step = stepMahjongBotBoard(board, rng);
    board = step.board;
    if (!step.moved) break;
  }
  return board;
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('mahjongsol', state)`.
 * - Returns an unfinished bot ONLY when all humans finished OR all players are bots.
 * - Returns `null` while humans are playing so the live UI drives the Rival Bot board!
 */
export function getPendingMahjongSolBotPlayerId(state: MahjongSolState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextMahjongSolBotAction(
  state: MahjongSolState,
  rng: MahjongRng = defaultMahjongRng
): MahjongSolAction | null {
  const botId = getPendingMahjongSolBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  // Preserve live Rival Bot progress when UI already ran its real pyramid!
  const hasLiveProgress = bot.score > 0 || bot.pairsMatched > 0;
  if (hasLiveProgress) {
    return {
      type: 'FINISH_MAHJONG',
      playerId: bot.id,
      score: bot.score,
      pairsMatched: bot.pairsMatched,
      maxCombo: bot.maxCombo,
      shufflesUsed: bot.shufflesUsed,
      elapsedMs:
        bot.elapsedMs > 0
          ? bot.elapsedMs
          : Math.min(state.durationSec * 1000, Math.max(4000, bot.pairsMatched * 2200)),
      cleared: bot.cleared || bot.pairsMatched >= MAHJONG_TOTAL_PAIRS,
    };
  }

  // Headless Bot-vs-Bot or instant finish: play the real 36-tile pyramid!
  const stepBudget = 16 + Math.floor(nextFloat(rng) * 14);
  const simulated = simulateMahjongBotRun(state.dealSeed, stepBudget, rng);
  const elapsedMs = Math.min(
    state.durationSec * 1000,
    Math.max(5000, simulated.pairsMatched * (1700 + Math.floor(nextFloat(rng) * 600)))
  );

  return {
    type: 'FINISH_MAHJONG',
    playerId: bot.id,
    score: simulated.score,
    pairsMatched: simulated.pairsMatched,
    maxCombo: simulated.maxCombo,
    shufflesUsed: simulated.shufflesUsed,
    elapsedMs,
    cleared: simulated.completed,
  };
}
