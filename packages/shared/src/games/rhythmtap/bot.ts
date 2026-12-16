import { computeRhythmHitPoints } from './songs.js';
import type {
  RhythmTapAction,
  RhythmTapState,
  RngProvider,
} from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * O(1) pending-bot check for `dispatch.ts`:
 * - Only yields an unfinished bot once all human players have finished
 *   (or when all players are bots, e.g., automated stress tests).
 * - While a human is actively playing, returns `null` so the live 60fps
 *   RhythmTapGame canvas drives the Bot's real-time progress bar smoothly.
 */
export function getPendingRhythmTapBotPlayerId(state: RhythmTapState): string | null {
  if (state.phase !== 'playing') return null;
  const allHumansFinished = state.players.every((p) => p.isBot || p.finished);
  if (!allHumansFinished) return null;
  const pendingBot = state.players.find((p) => p.isBot && !p.finished);
  return pendingBot ? pendingBot.id : null;
}

/**
 * Generates a realistic, deterministic finish action for a pending Rhythm Tap Bot.
 */
export function getNextRhythmTapBotAction(
  state: RhythmTapState,
  rng: RngProvider = defaultBotRng
): RhythmTapAction | null {
  const botId = getPendingRhythmTapBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  let score = bot.score;
  let combo = bot.combo;
  let maxCombo = bot.maxCombo;
  let perfects = bot.perfects;
  let greats = bot.greats;
  let misses = bot.misses;

  const already = Math.min(state.totalNotes, perfects + greats + misses);
  const remaining = Math.max(0, state.totalNotes - already);

  for (let i = 0; i < remaining; i++) {
    const roll = rng.nextFloat();
    if (roll < 0.62) {
      combo += 1;
      perfects += 1;
      score += computeRhythmHitPoints('perfect', combo);
      if (combo > maxCombo) maxCombo = combo;
    } else if (roll < 0.89) {
      combo += 1;
      greats += 1;
      score += computeRhythmHitPoints('great', combo);
      if (combo > maxCombo) maxCombo = combo;
    } else {
      combo = 0;
      misses += 1;
    }
  }

  return {
    type: 'FINISH_SONG',
    playerId: bot.id,
    score,
    combo,
    maxCombo,
    perfects,
    greats,
    misses,
  };
}
