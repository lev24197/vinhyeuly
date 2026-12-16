import { describe, expect, it } from 'vitest';
import {
  HANGMAN_CATEGORIES,
  HANGMAN_DICTIONARY,
  applyHangmanAction,
  createInitialHangmanState,
  getHangmanMaskedDisplay,
  getNextHangmanBotAction,
  normalizeHangmanLetter,
  normalizeHangmanPhrase,
  type HangmanAction,
  type HangmanPlayerInput,
  type HangmanRng,
  type HangmanState,
} from '../hangman/index.js';

function createSeededRng(seedStart: number): HangmanRng {
  let seed = seedStart >>> 0;
  let nowMs = 1_700_000_000_000;
  return {
    nextFloat: () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    now: () => {
      nowMs += 100;
      return nowMs;
    },
  };
}

const PLAYERS: HangmanPlayerInput[] = [
  { id: 'p1', name: 'An', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Bình', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const BOT_PLAYERS: HangmanPlayerInput[] = [
  { id: 'b1', name: 'Bot Gấu', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Bot Thỏ', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

describe('Vietnamese Hangman (hangman) engine', () => {
  it('provides 360 curated unique Vietnamese words across all 5 categories (72 each) with hints and strict zero tofu emojis', () => {
    expect(HANGMAN_DICTIONARY.length).toBe(360);
    expect(HANGMAN_CATEGORIES).toHaveLength(5);

    const seen = new Set<string>();
    const perCategory: Record<string, number> = {};
    for (const entry of HANGMAN_DICTIONARY) {
      expect(entry.word.trim().length).toBeGreaterThanOrEqual(3);
      expect(entry.hint.trim().length).toBeGreaterThanOrEqual(8);
      for (const ch of `${entry.word} ${entry.category} ${entry.hint}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
      const norm = normalizeHangmanPhrase(entry.word);
      expect(seen.has(norm)).toBe(false);
      seen.add(norm);
      perCategory[entry.category] = (perCategory[entry.category] ?? 0) + 1;
    }

    for (const cat of HANGMAN_CATEGORIES) {
      expect(perCategory[cat]).toBe(72);
    }
  });

  it('matches accented Vietnamese letters via base ASCII letters (A/Ă/Â, D/Đ, E/Ê, O/Ô/Ơ, U/Ư)', () => {
    expect(normalizeHangmanLetter('á')).toBe('A');
    expect(normalizeHangmanLetter('Ă')).toBe('A');
    expect(normalizeHangmanLetter('ậ')).toBe('A');
    expect(normalizeHangmanLetter('đ')).toBe('D');
    expect(normalizeHangmanLetter('Đ')).toBe('D');
    expect(normalizeHangmanLetter('ế')).toBe('E');
    expect(normalizeHangmanLetter('ơ')).toBe('O');
    expect(normalizeHangmanLetter('ự')).toBe('U');

    const base = createInitialHangmanState(PLAYERS, { totalRounds: 2 }, createSeededRng(11));
    const custom: HangmanState = {
      ...base,
      secretWord: 'Đà Lạt Ơi',
      guessedLetters: [],
      wrongLetters: [],
    };

    // Guess 'D' -> reveals 'Đ'
    const r1 = applyHangmanAction(custom, { type: 'guess_letter', playerId: 'p1', letter: 'd' });
    expect(r1.ok).toBe(true);
    expect(r1.state.guessedLetters).toContain('D');
    expect(getHangmanMaskedDisplay(r1.state.secretWord, r1.state.guessedLetters)).toContain('Đ');

    // Guess 'A' -> reveals both 'à' and 'ạ'
    const r2 = applyHangmanAction(r1.state, { type: 'guess_letter', playerId: 'p2', letter: 'A' });
    expect(r2.ok).toBe(true);
    expect(r2.state.players[1].correctLetters).toBe(2);
    const display = getHangmanMaskedDisplay(r2.state.secretWord, r2.state.guessedLetters);
    expect(display).toContain('à');
    expect(display).toContain('ạ');

    // Accent-insensitive full-word guess solves the round
    const r3 = applyHangmanAction(r2.state, {
      type: 'guess_word',
      playerId: 'p1',
      word: 'da lat oi',
    });
    expect(r3.ok).toBe(true);
    expect(r3.state.phase).toBe('round_over');
    expect(r3.state.roundOutcome).toBe('solved');
    expect(r3.state.roundSolverId).toBe('p1');
  });

  it('tracks 6 lives and ends the round when lives drop to 0', () => {
    const base = createInitialHangmanState(PLAYERS, { totalRounds: 1, maxLives: 6 }, createSeededRng(22));
    let state: HangmanState = {
      ...base,
      secretWord: 'Phở bò',
      guessedLetters: [],
      wrongLetters: [],
    };

    const wrongLetters = ['X', 'Z', 'W', 'Q', 'K', 'M'];
    for (let i = 0; i < wrongLetters.length; i++) {
      const actorId = state.players[state.currentPlayerIndex].id;
      const res = applyHangmanAction(state, {
        type: 'guess_letter',
        playerId: actorId,
        letter: wrongLetters[i],
      });
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.livesLeft).toBe(0);
    expect(state.phase).toBe('game_over');
    expect(state.roundOutcome).toBe('lost');
  });

  it('supports custom word setter mode cleanly', () => {
    const rng = createSeededRng(33);
    const state = createInitialHangmanState(
      PLAYERS,
      { totalRounds: 2, customWordMode: true },
      rng
    );
    expect(state.phase).toBe('setting_word');
    expect(state.setterPlayerId).toBe('p1');

    // Non-setter cannot set custom word
    const wrongSetter = applyHangmanAction(state, {
      type: 'set_custom_word',
      playerId: 'p2',
      word: 'Bánh mì',
    });
    expect(wrongSetter.ok).toBe(false);

    const setRes = applyHangmanAction(state, {
      type: 'set_custom_word',
      playerId: 'p1',
      word: 'Cà phê sữa',
      hint: 'Đồ uống buổi sáng',
    });
    expect(setRes.ok).toBe(true);
    expect(setRes.state.phase).toBe('playing');
    expect(setRes.state.players[setRes.state.currentPlayerIndex].id).toBe('p2');

    // Guesser solves it
    const solveRes = applyHangmanAction(setRes.state, {
      type: 'guess_word',
      playerId: 'p2',
      word: 'ca phe sua',
    });
    expect(solveRes.ok).toBe(true);
    expect(solveRes.state.phase).toBe('round_over');
    expect(solveRes.state.players[1].wordsSolved).toBe(1);
  });

  it('rejects duplicate guesses, wrong-turn guesses, and unknown actions', () => {
    const state = createInitialHangmanState(PLAYERS, undefined, createSeededRng(44));
    const snap = JSON.stringify(state);

    const wrongTurn = applyHangmanAction(state, {
      type: 'guess_letter',
      playerId: 'p2',
      letter: 'A',
    });
    expect(wrongTurn.ok).toBe(false);
    expect(JSON.stringify(wrongTurn.state)).toBe(snap);

    const r1 = applyHangmanAction(state, { type: 'guess_letter', playerId: 'p1', letter: 'A' });
    expect(r1.ok).toBe(true);

    const dup = applyHangmanAction(r1.state, {
      type: 'guess_letter',
      playerId: r1.state.players[r1.state.currentPlayerIndex].id,
      letter: 'á',
    });
    expect(dup.ok).toBe(false);

    const unknownAction = applyHangmanAction(state, {
      type: 'BOGUS',
      playerId: 'p1',
    } as unknown as HangmanAction);
    expect(unknownAction.ok).toBe(false);
  });

  it('completes full multi-round Bot-vs-Bot matches in both dictionary and custom modes', () => {
    for (const customWordMode of [false, true]) {
      const rng = createSeededRng(customWordMode ? 902 : 901);
      let state = createInitialHangmanState(
        BOT_PLAYERS,
        { totalRounds: 3, customWordMode },
        rng
      );
      let steps = 0;

      while (state.phase !== 'game_over' && steps < 150) {
        const action = getNextHangmanBotAction(state);
        expect(action).not.toBeNull();
        const res = applyHangmanAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.roundNumber).toBe(3);

      const reset = applyHangmanAction(state, { type: 'reset_game', playerId: 'b1' }, rng);
      expect(reset.ok).toBe(true);
      expect(reset.state.roundNumber).toBe(1);
      expect(reset.state.players[0].score).toBe(0);
    }
  });
});
