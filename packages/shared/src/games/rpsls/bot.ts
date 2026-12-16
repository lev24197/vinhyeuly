import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import { getAllowedRpslsChoices, resolveRpslsPair } from './engine.js';
import {
  RPSLS_BLUFF_PRESETS_CLASSIC,
  RPSLS_BLUFF_PRESETS_ELEMENTS,
  type RpslsAction,
  type RpslsChoice,
  type RpslsState,
} from './types.js';

/**
 * Exact O(1) bot turn / pending bot detector for simultaneous RPSLS duels.
 * - In `'choosing'`: returns the first bot that has not locked in a choice yet.
 * - In `'reveal'`: returns a bot ONLY when ALL players are bots (so human players
 *   can watch the dramatic reveal and click Next Round at their own pace).
 * - In `'game_over'`: returns `null`.
 */
export function getPendingRpslsBotPlayerId(state: RpslsState): string | null {
  if (state.phase === 'game_over' || state.players.length === 0) {
    return null;
  }

  if (state.phase === 'choosing') {
    for (const player of state.players) {
      if (player.isBot && !state.submissions[player.id]) {
        return player.id;
      }
    }
    return null;
  }

  if (state.phase === 'reveal') {
    const allBots = state.players.every((p) => p.isBot);
    return allBots ? state.players[0].id : null;
  }

  return null;
}

function pickRandom<T>(items: readonly T[], rng: RngProvider): T {
  const idx = Math.floor(rng.nextFloat() * items.length) % items.length;
  return items[idx];
}

/**
 * Subtle adaptive frequency counter + occasional cheeky mind-game bluff.
 * Guarantees 0 infinite loops because a bot only bluffs once per round
 * (`bluffText === null`) and always submits a valid choice on the next tick.
 */
export function getNextRpslsBotAction(
  state: RpslsState,
  rng: RngProvider = defaultRng,
): RpslsAction | null {
  const botId = getPendingRpslsBotPlayerId(state);
  if (!botId) {
    return null;
  }

  if (state.phase === 'reveal') {
    return { type: 'NEXT_ROUND', playerId: botId };
  }

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) {
    return null;
  }

  // Playful bluff ~28% of rounds before locking in (at most once per round).
  if (bot.bluffText === null && rng.nextFloat() < 0.28) {
    const presets =
      state.mode === 'elements5'
        ? RPSLS_BLUFF_PRESETS_ELEMENTS
        : RPSLS_BLUFF_PRESETS_CLASSIC;
    return {
      type: 'SEND_BLUFF',
      playerId: botId,
      text: pickRandom(presets, rng),
    };
  }

  const allowed = getAllowedRpslsChoices(state.mode);
  const opponent = state.players.find((p) => p.id !== botId);

  // Subtle adaptive frequency counter: 55% chance to counter opponent's favorite recent pick.
  if (opponent && state.history.length >= 2 && rng.nextFloat() < 0.55) {
    const recent = state.history.slice(-6);
    const freq = new Map<RpslsChoice, number>();
    for (const round of recent) {
      const oppPick = round.choices[opponent.id];
      if (oppPick && allowed.includes(oppPick)) {
        freq.set(oppPick, (freq.get(oppPick) ?? 0) + 1);
      }
    }

    let mostCommon: RpslsChoice | null = null;
    let maxCount = 0;
    for (const [choice, count] of freq.entries()) {
      if (count > maxCount) {
        maxCount = count;
        mostCommon = choice;
      }
    }

    if (mostCommon) {
      const counters = allowed.filter(
        (candidate) => resolveRpslsPair(candidate, mostCommon).outcome === 'a',
      );
      if (counters.length > 0) {
        return {
          type: 'SUBMIT_CHOICE',
          playerId: botId,
          choice: pickRandom(counters, rng),
        };
      }
    }
  }

  return {
    type: 'SUBMIT_CHOICE',
    playerId: botId,
    choice: pickRandom(allowed, rng),
  };
}
