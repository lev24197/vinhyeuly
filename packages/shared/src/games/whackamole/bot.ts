import type {
  WhackAMoleAction,
  WhackAMoleState,
  WhackBotDifficulty,
} from './types.js';

export interface WhackBotProfile {
  /** Minimum ms between bot whacks during live rival simulation. */
  whackIntervalMs: number;
  /** Probability of landing a clean hit on a normal/golden mole. */
  accuracy: number;
  /** Probability of accidentally hitting a bomb mole. */
  bombSlipChance: number;
}

export const WHACK_BOT_PROFILES: Record<WhackBotDifficulty, WhackBotProfile> = {
  easy: { whackIntervalMs: 920, accuracy: 0.68, bombSlipChance: 0.16 },
  normal: { whackIntervalMs: 640, accuracy: 0.82, bombSlipChance: 0.08 },
  hard: { whackIntervalMs: 440, accuracy: 0.93, bombSlipChance: 0.03 },
};

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('whackamole', state)`.
 * - Returns an unfinished bot ONLY when all human players have already finished,
 *   OR when ALL players in the match are bots (Bot-vs-Bot stress tests).
 * - Returns `null` while humans are still playing so the 60fps canvas drives the live Bot race!
 */
export function getPendingWhackAMoleBotPlayerId(state: WhackAMoleState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextWhackAMoleBotAction(state: WhackAMoleState): WhackAMoleAction | null {
  const botId = getPendingWhackAMoleBotPlayerId(state);
  if (!botId) return null;

  const botIdx = state.players.findIndex((p) => p.id === botId);
  const bot = state.players[botIdx];
  if (!bot) return null;

  // If the live canvas already accumulated scores for this bot, preserve them;
  // otherwise generate a deterministic arcade finish score for Bot-vs-Bot stress tests.
  const hasLiveScore = bot.score > 0 || bot.hits > 0;
  const fallbackHits = 18 + ((state.roundNumber * 5 + botIdx * 3) % 11);
  const fallbackGolden = 3 + ((state.roundNumber + botIdx) % 4);
  const fallbackScore = fallbackHits * 25 + fallbackGolden * 45;

  return {
    type: 'FINISH_ROUND',
    playerId: bot.id,
    score: hasLiveScore ? bot.score : fallbackScore,
    hits: hasLiveScore ? bot.hits : fallbackHits,
    goldenHits: hasLiveScore ? bot.goldenHits : fallbackGolden,
    bombsHit: hasLiveScore ? bot.bombsHit : 1,
    maxCombo: hasLiveScore ? Math.max(1, bot.maxCombo) : 5,
  };
}
