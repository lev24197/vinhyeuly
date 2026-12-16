import { evaluateWordleGuess } from './engine.js';
import { WORDLE_WORD_BANK } from './words.js';
import type {
  RngProvider,
  WordleAction,
  WordleGuessRow,
  WordleState,
  WordleWordEntry,
} from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

const SMART_OPENERS = ['TRANG', 'CHUOI', 'NGUOI', 'THUAN', 'HUONG', 'CHIEU'] as const;

/**
 * Constraint-filtering Wordle solver: returns every dictionary entry consistent
 * with all Green/Yellow/Gray feedback rows observed so far.
 */
export function filterWordleCandidates(
  guesses: readonly WordleGuessRow[],
  pool: readonly WordleWordEntry[] = WORDLE_WORD_BANK
): WordleWordEntry[] {
  if (guesses.length === 0) return [...pool];

  return pool.filter((candidate) => {
    for (const row of guesses) {
      const simulated = evaluateWordleGuess(row.guess, candidate.word);
      for (let i = 0; i < 5; i++) {
        if (simulated[i] !== row.states[i]) return false;
      }
    }
    return true;
  });
}

/**
 * Exact O(1) pending-bot check for `dispatch.ts`:
 * - `round_over`: advances ONLY when all players are bots (so humans get to see the revealed word!).
 * - `playing`:
 *   - If all active players are bots (or all humans already failed), alternates bots by fewest guesses.
 *   - In Human-vs-Bot, lets the Bot submit 1 guess right after each Human guess (`bot.guesses < maxHumanGuesses`)
 *     so it feels like a fair, thrilling move-for-move Wordle race!
 */
export function getPendingWordleBotPlayerId(state: WordleState): string | null {
  if (state.phase === 'round_over') {
    const allBots = state.players.length > 0 && state.players.every((p) => p.isBot);
    return allBots ? state.players[0].id : null;
  }

  if (state.phase !== 'playing') return null;

  const activeBots = state.players.filter((p) => p.isBot && !p.solved && !p.failed);
  if (activeBots.length === 0) return null;

  const activeHumans = state.players.filter((p) => !p.isBot && !p.solved && !p.failed);
  if (activeHumans.length === 0) {
    // Pure Bot-vs-Bot or humans already finished -> pick bot with fewest guesses
    let best = activeBots[0];
    for (let i = 1; i < activeBots.length; i++) {
      if (activeBots[i].guesses.length < best.guesses.length) {
        best = activeBots[i];
      }
    }
    return best.id;
  }

  let maxHumanGuesses = 0;
  for (const h of activeHumans) {
    if (h.guesses.length > maxHumanGuesses) maxHumanGuesses = h.guesses.length;
  }

  const laggingBot = activeBots.find((b) => b.guesses.length < maxHumanGuesses);
  return laggingBot ? laggingBot.id : null;
}

/**
 * Smart constraint-filtering Wordle Bot move generator.
 */
export function getNextWordleBotAction(
  state: WordleState,
  rng: RngProvider = defaultBotRng
): WordleAction | null {
  const actorId = getPendingWordleBotPlayerId(state);
  if (!actorId) return null;

  if (state.phase === 'round_over') {
    return { type: 'NEXT_ROUND', playerId: actorId };
  }

  const bot = state.players.find((p) => p.id === actorId);
  if (!bot) return null;

  const triedSet = new Set(bot.guesses.map((g) => g.guess));

  if (bot.guesses.length === 0) {
    const r = Math.min(0.9999999, Math.max(0, rng.nextFloat()));
    const opener = SMART_OPENERS[Math.floor(r * SMART_OPENERS.length)];
    return { type: 'SUBMIT_GUESS', playerId: bot.id, guess: opener };
  }

  const candidates = filterWordleCandidates(bot.guesses, WORDLE_WORD_BANK).filter(
    (c) => !triedSet.has(c.word)
  );
  const pool =
    candidates.length > 0
      ? candidates
      : WORDLE_WORD_BANK.filter((c) => !triedSet.has(c.word));

  const r = Math.min(0.9999999, Math.max(0, rng.nextFloat()));
  const picked = pool[Math.floor(r * pool.length)] ?? WORDLE_WORD_BANK[0];

  return {
    type: 'SUBMIT_GUESS',
    playerId: bot.id,
    guess: picked.word,
  };
}
