import type { RngProvider } from '../monopoly/types.js';
import type {
  MathDuelAction,
  MathDuelDifficulty,
  MathDuelState,
  MathQuestion,
} from './types.js';

export function chooseMathBotChoice(
  question: MathQuestion,
  difficulty: MathDuelDifficulty,
  rng?: RngProvider | (() => number)
): number {
  const accuracy = difficulty === 'hard' ? 0.92 : difficulty === 'normal' ? 0.85 : 0.78;
  const roll =
    typeof rng === 'function'
      ? rng()
      : rng && typeof rng.nextFloat === 'function'
        ? rng.nextFloat()
        : Math.random();

  if (roll < accuracy) {
    return question.answer;
  }
  const wrongChoices = question.choices.filter((c) => c !== question.answer);
  if (wrongChoices.length === 0) return question.answer;
  const pickIdx = Math.floor((roll * 100) % wrongChoices.length);
  return wrongChoices[pickIdx] ?? wrongChoices[0];
}

/**
 * Exact O(1) pending bot turn selector for shared dispatch.ts wiring:
 * - Returns an unfinished bot ONLY when all human players have finished
 *   (or when all players are bots, e.g. stress tests).
 * - While a human is actively sprinting, returns null so the UI drives
 *   a smooth real-time Bot rival race!
 */
export function getPendingMathDuelBotPlayerId(state: MathDuelState): string | null {
  if (state.phase !== 'playing') return null;
  const hasUnfinishedHuman = state.players.some((p) => !p.isBot && !p.finished);
  if (hasUnfinishedHuman) return null;
  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextMathDuelBotAction(
  state: MathDuelState,
  rng?: RngProvider
): MathDuelAction | null {
  const botId = getPendingMathDuelBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot || bot.finished) return null;

  const hasAnyHuman = state.players.some((p) => !p.isBot);
  // If human already finished their 45s timer, finish the bot immediately rather than granting free extra time!
  if (hasAnyHuman) {
    return {
      type: 'FINISH_SPRINT',
      playerId: bot.id,
      remainingSec: 0,
    };
  }

  // Pure Bot-vs-Bot simulation: sprint realistically to 16 questions then finish cleanly
  const sprintCap = Math.min(state.questions.length, 16);
  if (bot.currentIndex >= sprintCap) {
    return {
      type: 'FINISH_SPRINT',
      playerId: bot.id,
      remainingSec: 0,
    };
  }

  const question = state.questions[bot.currentIndex];
  if (!question) {
    return {
      type: 'FINISH_SPRINT',
      playerId: bot.id,
      remainingSec: 0,
    };
  }

  const choice = chooseMathBotChoice(question, state.difficulty, rng);
  return {
    type: 'SUBMIT_ANSWER',
    playerId: bot.id,
    choice,
    questionIndex: bot.currentIndex,
  };
}
