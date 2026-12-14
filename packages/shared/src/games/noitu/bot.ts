import type { NoiTuAction, NoiTuState } from './types.js';
import { findNextValidWords, getSyllables } from './dictionary.js';

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Smart, human-feeling, stall-free Bot AI for Vietnamese Nối Từ:
 * - Searches valid dictionary continuations.
 * - Prefers rich chainable words for lively rallies, occasionally picks a spicy low-outgoing word.
 * - On very long chains (when few candidates remain) or dead syllables, realistically yields with TIMEOUT_OR_SKIP
 *   so human players have a fun fair challenge and Bot-vs-Bot simulations converge cleanly!
 */
export function getNextNoiTuBotAction(state: NoiTuState): NoiTuAction | null {
  if (state.phase !== 'playing') return null;

  const current = state.players[state.currentPlayerIndex];
  if (!current || !current.isBot || current.eliminated) return null;

  const usedSet = new Set(state.usedWords);
  const candidates = findNextValidWords(state.requiredStart, usedSet);
  if (candidates.length === 0) {
    return { type: 'TIMEOUT_OR_SKIP', playerId: current.id };
  }

  const hash = deterministicHash(
    `${state.turnCount}_${state.requiredStart}_${current.id}_${state.chain.length}`
  );

  // Realistic human-like fatigue on deep chains so matches against Bot are genuinely winnable
  // and Bot-vs-Bot simulations terminate crisply without playing 600+ turns
  if (state.chain.length >= 24 && hash % 100 < 22) {
    return { type: 'TIMEOUT_OR_SKIP', playerId: current.id };
  }
  if (state.chain.length >= 14 && candidates.length <= 2 && hash % 100 < 20) {
    return { type: 'TIMEOUT_OR_SKIP', playerId: current.id };
  }

  // Evaluate outgoing chainability for each candidate
  const scored = candidates.map((word) => {
    const syl = getSyllables(word)!;
    const outgoing = findNextValidWords(syl[1], usedSet).length;
    return { word, outgoing };
  });

  // 20% of the time play a clever spicy trap word (fewest outgoing continuations)
  if (state.chain.length >= 4 && hash % 100 < 20) {
    scored.sort((a, b) => a.outgoing - b.outgoing || a.word.localeCompare(b.word));
    const pick = scored[hash % Math.min(3, scored.length)].word;
    return { type: 'SUBMIT_WORD', playerId: current.id, word: pick };
  }

  // Normally prefer chainable words (outgoing >= 2) for exciting long rallies
  const chainable = scored.filter((s) => s.outgoing >= 2);
  const pool = chainable.length > 0 ? chainable : scored;
  pool.sort((a, b) => b.outgoing - a.outgoing || a.word.localeCompare(b.word));

  const topSlice = pool.slice(0, Math.min(6, pool.length));
  const chosen = topSlice[hash % topSlice.length].word;
  return { type: 'SUBMIT_WORD', playerId: current.id, word: chosen };
}
