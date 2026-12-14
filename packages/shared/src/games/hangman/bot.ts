import {
  HANGMAN_DICTIONARY,
  normalizeHangmanLetter,
  normalizeHangmanPhrase,
} from './dictionary.js';
import { getHangmanMaskedSlots } from './engine.js';
import type { HangmanAction, HangmanState } from './types.js';

// Empirical frequency order of ASCII base letters in Vietnamese words
const VIETNAMESE_LETTER_PRIORITY = [
  'A',
  'N',
  'H',
  'O',
  'I',
  'T',
  'C',
  'G',
  'U',
  'E',
  'R',
  'M',
  'D',
  'B',
  'L',
  'S',
  'K',
  'P',
  'V',
  'X',
  'Q',
  'Y',
  'W',
  'J',
  'F',
  'Z',
] as const;

function matchesCurrentMask(candidateWord: string, state: HangmanState): boolean {
  const targetSlots = getHangmanMaskedSlots(state.secretWord, state.guessedLetters, false);
  const normCandidate = normalizeHangmanPhrase(candidateWord);
  const normSecret = normalizeHangmanPhrase(state.secretWord);

  if (normCandidate.length !== normSecret.length) return false;

  const wrongSet = new Set(state.wrongLetters);
  const guessedSet = new Set(state.guessedLetters);

  let slotCursor = 0;
  for (let i = 0; i < normCandidate.length; i++) {
    const ch = normCandidate[i];
    // Match spaces
    while (slotCursor < targetSlots.length && !targetSlots[slotCursor].isSpace && !targetSlots[slotCursor].base) {
      slotCursor++;
    }
    if (ch === ' ') {
      if (normSecret[i] !== ' ') return false;
      continue;
    }
    if (normSecret[i] === ' ') return false;
    if (wrongSet.has(ch)) return false;

    const secretBase = normSecret[i];
    if (guessedSet.has(secretBase) && ch !== secretBase) return false;
    if (!guessedSet.has(secretBase) && guessedSet.has(ch)) return false;
  }

  return true;
}

export function getNextHangmanBotAction(state: HangmanState): HangmanAction | null {
  if (state.phase === 'game_over') return null;

  if (state.phase === 'round_over') {
    const active = state.players[state.currentPlayerIndex];
    const bot = active?.isBot ? active : state.players.find((p) => p.isBot);
    if (!bot) return null;
    return { type: 'next_round', playerId: bot.id };
  }

  if (state.phase === 'setting_word') {
    const setter = state.players.find((p) => p.id === state.setterPlayerId);
    if (!setter || !setter.isBot) return null;
    const usedSet = new Set(state.usedWords.map((w) => normalizeHangmanPhrase(w)));
    const fresh = HANGMAN_DICTIONARY.find((e) => !usedSet.has(normalizeHangmanPhrase(e.word)));
    const chosen = fresh ?? HANGMAN_DICTIONARY[state.roundNumber % HANGMAN_DICTIONARY.length];
    return {
      type: 'set_custom_word',
      playerId: setter.id,
      word: chosen.word,
      hint: chosen.hint,
    };
  }

  // phase === 'playing'
  const active = state.players[state.currentPlayerIndex];
  if (!active || !active.isBot) return null;

  const tried = new Set([...state.guessedLetters, ...state.wrongLetters]);

  // If word is from dictionary, filter matching candidates honestly by visible mask & category
  const candidates = HANGMAN_DICTIONARY.filter((entry) => {
    if (state.category !== 'Tự đặt ✍️' && entry.category !== state.category) return false;
    return matchesCurrentMask(entry.word, state);
  });

  const slots = getHangmanMaskedSlots(state.secretWord, state.guessedLetters, false);
  const letterSlots = slots.filter((s) => !s.isSpace && s.base);
  const revealedCount = letterSlots.filter((s) => s.revealed).length;

  // If a unique dictionary candidate matches and at least 35% is revealed, guess the full word
  if (
    candidates.length === 1 &&
    letterSlots.length > 0 &&
    revealedCount / letterSlots.length >= 0.35
  ) {
    return {
      type: 'guess_word',
      playerId: active.id,
      word: candidates[0].word,
    };
  }

  // Score candidate letters by how many matching dictionary entries contain them
  if (candidates.length > 0) {
    const freq: Record<string, number> = {};
    for (const cand of candidates) {
      const uniqueInWord = new Set<string>();
      for (const ch of cand.word) {
        const base = normalizeHangmanLetter(ch);
        if (base && !tried.has(base)) {
          uniqueInWord.add(base);
        }
      }
      for (const letter of uniqueInWord) {
        freq[letter] = (freq[letter] ?? 0) + 1;
      }
    }

    let bestLetter: string | null = null;
    let bestCount = -1;
    for (const letter of VIETNAMESE_LETTER_PRIORITY) {
      if (tried.has(letter)) continue;
      const count = freq[letter] ?? 0;
      if (count > bestCount) {
        bestCount = count;
        bestLetter = letter;
      }
    }
    if (bestLetter) {
      return {
        type: 'guess_letter',
        playerId: active.id,
        letter: bestLetter,
      };
    }
  }

  // Fallback to pure Vietnamese letter frequency order
  for (const letter of VIETNAMESE_LETTER_PRIORITY) {
    if (!tried.has(letter)) {
      return {
        type: 'guess_letter',
        playerId: active.id,
        letter,
      };
    }
  }

  return null;
}
