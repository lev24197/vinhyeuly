import {
  HANGMAN_DICTIONARY,
  normalizeHangmanLetter,
  normalizeHangmanPhrase,
} from './dictionary.js';
import {
  DEFAULT_HANGMAN_SETTINGS,
  type HangmanAction,
  type HangmanActionResult,
  type HangmanCategory,
  type HangmanPlayer,
  type HangmanPlayerInput,
  type HangmanRng,
  type HangmanSettings,
  type HangmanState,
  type HangmanWordEntry,
} from './types.js';

const defaultHangmanRng: HangmanRng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export interface HangmanMaskedSlot {
  char: string;
  base: string;
  isSpace: boolean;
  revealed: boolean;
}

export function getHangmanMaskedSlots(
  secretWord: string,
  guessedLetters: readonly string[],
  revealAll = false
): HangmanMaskedSlot[] {
  const guessedSet = new Set(guessedLetters.map((l) => normalizeHangmanLetter(l)));
  const slots: HangmanMaskedSlot[] = [];

  for (const ch of secretWord) {
    if (ch === ' ') {
      slots.push({ char: ' ', base: ' ', isSpace: true, revealed: true });
      continue;
    }
    const base = normalizeHangmanLetter(ch);
    const isLetter = base.length === 1;
    const revealed = revealAll || !isLetter || guessedSet.has(base);
    slots.push({ char: ch, base, isSpace: false, revealed });
  }
  return slots;
}

export function getHangmanMaskedDisplay(
  secretWord: string,
  guessedLetters: readonly string[],
  revealAll = false
): string {
  const slots = getHangmanMaskedSlots(secretWord, guessedLetters, revealAll);
  return slots
    .map((slot) => {
      if (slot.isSpace) return '  ';
      return slot.revealed ? slot.char : '_';
    })
    .join(' ')
    .replace(/\s{4,}/g, '   ')
    .trim();
}

export function isHangmanWordFullyRevealed(
  secretWord: string,
  guessedLetters: readonly string[]
): boolean {
  const slots = getHangmanMaskedSlots(secretWord, guessedLetters, false);
  return slots.every((s) => s.isSpace || s.revealed);
}

function getAllBaseLettersOfWord(secretWord: string): string[] {
  const set = new Set<string>();
  for (const ch of secretWord) {
    const base = normalizeHangmanLetter(ch);
    if (base) set.add(base);
  }
  return Array.from(set);
}

function normalizeSettings(partial?: Partial<HangmanSettings>): HangmanSettings {
  return {
    totalRounds: Math.max(
      1,
      Math.min(10, Math.floor(partial?.totalRounds ?? DEFAULT_HANGMAN_SETTINGS.totalRounds))
    ),
    maxLives: Math.max(
      3,
      Math.min(10, Math.floor(partial?.maxLives ?? DEFAULT_HANGMAN_SETTINGS.maxLives))
    ),
    category: partial?.category ?? DEFAULT_HANGMAN_SETTINGS.category,
    customWordMode: Boolean(partial?.customWordMode ?? DEFAULT_HANGMAN_SETTINGS.customWordMode),
  };
}

function pickDictionaryWord(
  category: HangmanCategory | 'all',
  usedWords: readonly string[],
  rng: HangmanRng
): HangmanWordEntry {
  const pool =
    category === 'all'
      ? HANGMAN_DICTIONARY
      : HANGMAN_DICTIONARY.filter((e) => e.category === category);
  const safePool = pool.length > 0 ? pool : HANGMAN_DICTIONARY;
  const usedSet = new Set(usedWords.map((w) => normalizeHangmanPhrase(w)));
  const fresh = safePool.filter((e) => !usedSet.has(normalizeHangmanPhrase(e.word)));
  const candidates = fresh.length > 0 ? fresh : safePool;
  const idx = Math.floor(rng.nextFloat() * candidates.length) % candidates.length;
  return candidates[idx];
}

function getNextGuesserIndex(
  players: readonly HangmanPlayer[],
  currentIdx: number,
  setterPlayerId: string | null
): number {
  if (players.length <= 1) return 0;
  for (let step = 1; step <= players.length; step++) {
    const idx = (currentIdx + step) % players.length;
    if (!setterPlayerId || players[idx].id !== setterPlayerId) {
      return idx;
    }
  }
  return currentIdx;
}

function setupHangmanRound(
  players: HangmanPlayer[],
  settings: HangmanSettings,
  roundNumber: number,
  usedWords: string[],
  roundWins: Record<string, number>,
  rng: HangmanRng
): HangmanState {
  const clonedPlayers = players.map((p) => ({ ...p }));

  if (settings.customWordMode && clonedPlayers.length >= 2) {
    const setterIdx = (roundNumber - 1) % clonedPlayers.length;
    const setter = clonedPlayers[setterIdx];
    return {
      phase: 'setting_word',
      settings,
      players: clonedPlayers,
      currentPlayerIndex: setterIdx,
      setterPlayerId: setter.id,
      roundNumber,
      secretWord: '',
      category: 'Tự đặt ✍️',
      hint: '',
      guessedLetters: [],
      wrongLetters: [],
      wrongWords: [],
      livesLeft: settings.maxLives,
      usedWords: [...usedWords],
      guessHistory: [],
      roundOutcome: null,
      roundSolverId: null,
      lastEvent: `Vòng ${roundNumber}/${settings.totalRounds}: ${setter.name} hãy đặt từ bí mật cho đối phương đoán!`,
      winnerId: null,
      winReason: null,
      roundWins: { ...roundWins },
    };
  }

  const picked = pickDictionaryWord(settings.category, usedWords, rng);
  const startIdx = clonedPlayers.length > 0 ? (roundNumber - 1) % clonedPlayers.length : 0;
  const starter = clonedPlayers[startIdx];

  return {
    phase: 'playing',
    settings,
    players: clonedPlayers,
    currentPlayerIndex: startIdx,
    setterPlayerId: null,
    roundNumber,
    secretWord: picked.word,
    category: picked.category,
    hint: picked.hint,
    guessedLetters: [],
    wrongLetters: [],
    wrongWords: [],
    livesLeft: settings.maxLives,
    usedWords: [...usedWords, picked.word],
    guessHistory: [],
    roundOutcome: null,
    roundSolverId: null,
    lastEvent: starter
      ? `Vòng ${roundNumber}/${settings.totalRounds} (${picked.category})! Đến lượt ${starter.name} đoán chữ.`
      : `Vòng ${roundNumber}/${settings.totalRounds} bắt đầu!`,
    winnerId: null,
    winReason: null,
    roundWins: { ...roundWins },
  };
}

export function createInitialHangmanState(
  players: HangmanPlayerInput[],
  settings?: Partial<HangmanSettings>,
  rng: HangmanRng = defaultHangmanRng
): HangmanState {
  const resolved = normalizeSettings(settings);
  const clamped = players.slice(0, 4);
  const initialPlayers: HangmanPlayer[] = clamped.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: 0,
    wordsSolved: 0,
    correctLetters: 0,
  }));

  const roundWins: Record<string, number> = {};
  for (const p of initialPlayers) {
    roundWins[p.id] = 0;
  }

  return setupHangmanRound(initialPlayers, resolved, 1, [], roundWins, rng);
}

function finalizeMatchWinner(
  players: readonly HangmanPlayer[],
  roundWins: Record<string, number>
): { winnerId: string | null; winReason: string; updatedWins: Record<string, number> } {
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.wordsSolved - a.wordsSolved;
  });

  const updatedWins = { ...roundWins };
  const top = sorted[0];
  const second = sorted[1];

  if (!top) {
    return { winnerId: null, winReason: 'Kết thúc trò chơi!', updatedWins };
  }

  if (second && top.score === second.score && top.wordsSolved === second.wordsSolved) {
    return {
      winnerId: null,
      winReason: `Hòa nhau kịch tính với ${top.score} điểm!`,
      updatedWins,
    };
  }

  updatedWins[top.id] = (updatedWins[top.id] ?? 0) + 1;
  return {
    winnerId: top.id,
    winReason: `${top.name} vô địch Đuổi Chữ với ${top.score} điểm (${top.wordsSolved} từ đúng)!`,
    updatedWins,
  };
}

export function applyHangmanAction(
  state: HangmanState,
  action: HangmanAction,
  rng: HangmanRng = defaultHangmanRng
): HangmanActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (actorIdx === -1) {
    return { state, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'reset_game': {
      const inputs: HangmanPlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      return { state: createInitialHangmanState(inputs, state.settings, rng), ok: true };
    }

    case 'next_round': {
      if (state.phase === 'round_over') {
        const nextRoundNum = state.roundNumber + 1;
        if (nextRoundNum > state.settings.totalRounds) {
          const fin = finalizeMatchWinner(state.players, state.roundWins);
          return {
            state: {
              ...state,
              phase: 'game_over',
              winnerId: fin.winnerId,
              winReason: fin.winReason,
              lastEvent: fin.winReason,
              roundWins: fin.updatedWins,
            },
            ok: true,
          };
        }
        return {
          state: setupHangmanRound(
            state.players,
            state.settings,
            nextRoundNum,
            state.usedWords,
            state.roundWins,
            rng
          ),
          ok: true,
        };
      }

      if (state.phase === 'game_over') {
        const resetPlayers: HangmanPlayer[] = state.players.map((p) => ({
          ...p,
          score: 0,
          wordsSolved: 0,
          correctLetters: 0,
        }));
        return {
          state: setupHangmanRound(
            resetPlayers,
            state.settings,
            1,
            state.usedWords,
            state.roundWins,
            rng
          ),
          ok: true,
        };
      }

      return { state, ok: false, error: 'Vòng chơi hiện tại chưa kết thúc.' };
    }

    case 'set_custom_word': {
      if (state.phase !== 'setting_word') {
        return { state, ok: false, error: 'Không ở giai đoạn đặt từ bí mật.' };
      }
      if (state.setterPlayerId && action.playerId !== state.setterPlayerId) {
        return { state, ok: false, error: 'Chỉ người đặt từ mới được chọn từ bí mật.' };
      }

      const trimmedWord = typeof action.word === 'string' ? action.word.trim().replace(/\s+/g, ' ') : '';
      const normalized = normalizeHangmanPhrase(trimmedWord);
      if (normalized.replace(/\s/g, '').length < 2 || trimmedWord.length > 48) {
        return { state, ok: false, error: 'Từ bí mật phải có từ 2 đến 48 ký tự chữ cái.' };
      }

      const hint =
        typeof action.hint === 'string' && action.hint.trim().length > 0
          ? action.hint.trim().slice(0, 100)
          : 'Từ tự đặt bởi đối thủ!';

      const firstGuesserIdx = getNextGuesserIndex(state.players, actorIdx, state.setterPlayerId);
      const guesser = state.players[firstGuesserIdx];

      return {
        state: {
          ...state,
          phase: 'playing',
          secretWord: trimmedWord,
          category: 'Tự đặt ✍️',
          hint,
          currentPlayerIndex: firstGuesserIdx,
          usedWords: [...state.usedWords, trimmedWord],
          lastEvent: `${state.players[actorIdx].name} đã khóa từ bí mật! Đến lượt ${guesser?.name ?? 'người đoán'}.`,
        },
        ok: true,
      };
    }

    case 'guess_letter': {
      if (state.phase !== 'playing') {
        return { state, ok: false, error: 'Hiện không ở lượt đoán chữ.' };
      }
      if (actorIdx !== state.currentPlayerIndex) {
        return { state, ok: false, error: 'Chưa đến lượt của bạn.' };
      }
      if (state.setterPlayerId && action.playerId === state.setterPlayerId) {
        return { state, ok: false, error: 'Người đặt từ không được đoán từ của chính mình.' };
      }

      const normalizedLetter = normalizeHangmanLetter(
        typeof action.letter === 'string' ? action.letter.trim() : ''
      );
      if (!normalizedLetter) {
        return { state, ok: false, error: 'Vui lòng nhập một chữ cái tiếng Việt hợp lệ.' };
      }

      if (
        state.guessedLetters.includes(normalizedLetter) ||
        state.wrongLetters.includes(normalizedLetter)
      ) {
        return { state, ok: false, error: `Chữ "${normalizedLetter}" đã được đoán trước đó.` };
      }

      const players = state.players.map((p) => ({ ...p }));
      const actor = players[actorIdx];

      let occurrences = 0;
      for (const ch of state.secretWord) {
        if (normalizeHangmanLetter(ch) === normalizedLetter) {
          occurrences += 1;
        }
      }

      const guessedLetters = [...state.guessedLetters];
      const wrongLetters = [...state.wrongLetters];
      let livesLeft = state.livesLeft;
      let pointsEarned = 0;

      if (occurrences > 0) {
        guessedLetters.push(normalizedLetter);
        pointsEarned = occurrences * 15;
        actor.score += pointsEarned;
        actor.correctLetters += occurrences;
      } else {
        wrongLetters.push(normalizedLetter);
        livesLeft = Math.max(0, livesLeft - 1);
      }

      const guessHistory = [
        ...state.guessHistory,
        {
          playerId: actor.id,
          playerName: actor.name,
          kind: 'letter' as const,
          value: normalizedLetter,
          correct: occurrences > 0,
          points: pointsEarned,
        },
      ];

      // Check solved
      if (occurrences > 0 && isHangmanWordFullyRevealed(state.secretWord, guessedLetters)) {
        const solveBonus = 40 + livesLeft * 5;
        actor.score += solveBonus;
        actor.wordsSolved += 1;
        const isLastRound = state.roundNumber >= state.settings.totalRounds;

        if (isLastRound) {
          const fin = finalizeMatchWinner(players, state.roundWins);
          return {
            state: {
              ...state,
              phase: 'game_over',
              players,
              guessedLetters,
              wrongLetters,
              livesLeft,
              guessHistory,
              roundOutcome: 'solved',
              roundSolverId: actor.id,
              winnerId: fin.winnerId,
              winReason: fin.winReason,
              lastEvent: `${actor.name} giải trọn từ "${state.secretWord}" (+${pointsEarned + solveBonus}đ)! ${fin.winReason}`,
              roundWins: fin.updatedWins,
            },
            ok: true,
          };
        }

        return {
          state: {
            ...state,
            phase: 'round_over',
            players,
            guessedLetters,
            wrongLetters,
            livesLeft,
            guessHistory,
            roundOutcome: 'solved',
            roundSolverId: actor.id,
            lastEvent: `${actor.name} giải đúng "${state.secretWord}" (+${pointsEarned + solveBonus}đ)! Sẵn sàng vòng tiếp theo.`,
          },
          ok: true,
        };
      }

      // Check out of lives
      if (livesLeft <= 0) {
        if (state.setterPlayerId) {
          const setter = players.find((p) => p.id === state.setterPlayerId);
          if (setter) setter.score += 40;
        }
        const isLastRound = state.roundNumber >= state.settings.totalRounds;
        if (isLastRound) {
          const fin = finalizeMatchWinner(players, state.roundWins);
          return {
            state: {
              ...state,
              phase: 'game_over',
              players,
              guessedLetters,
              wrongLetters,
              livesLeft: 0,
              guessHistory,
              roundOutcome: 'lost',
              roundSolverId: null,
              winnerId: fin.winnerId,
              winReason: fin.winReason,
              lastEvent: `Hết mạng! Đáp án là "${state.secretWord}". ${fin.winReason}`,
              roundWins: fin.updatedWins,
            },
            ok: true,
          };
        }

        return {
          state: {
            ...state,
            phase: 'round_over',
            players,
            guessedLetters,
            wrongLetters,
            livesLeft: 0,
            guessHistory,
            roundOutcome: 'lost',
            roundSolverId: null,
            lastEvent: `Hết mạng! Đáp án vòng ${state.roundNumber} là "${state.secretWord}".`,
          },
          ok: true,
        };
      }

      const nextPlayerIndex = getNextGuesserIndex(players, actorIdx, state.setterPlayerId);
      const nextPlayer = players[nextPlayerIndex];
      const eventText =
        occurrences > 0
          ? `${actor.name} mở được ${occurrences} chữ "${normalizedLetter}" (+${pointsEarned}đ)! Lượt của ${nextPlayer.name}.`
          : `${actor.name} đoán sai chữ "${normalizedLetter}" (còn ${livesLeft} mạng). Lượt của ${nextPlayer.name}.`;

      return {
        state: {
          ...state,
          players,
          currentPlayerIndex: nextPlayerIndex,
          guessedLetters,
          wrongLetters,
          livesLeft,
          guessHistory,
          lastEvent: eventText,
        },
        ok: true,
      };
    }

    case 'guess_word': {
      if (state.phase !== 'playing') {
        return { state, ok: false, error: 'Hiện không ở lượt đoán từ.' };
      }
      if (actorIdx !== state.currentPlayerIndex) {
        return { state, ok: false, error: 'Chưa đến lượt của bạn.' };
      }
      if (state.setterPlayerId && action.playerId === state.setterPlayerId) {
        return { state, ok: false, error: 'Người đặt từ không được đoán từ của chính mình.' };
      }

      const rawGuess = typeof action.word === 'string' ? action.word.trim() : '';
      const normalizedGuess = normalizeHangmanPhrase(rawGuess);
      if (!normalizedGuess) {
        return { state, ok: false, error: 'Vui lòng nhập đáp án cần đoán.' };
      }

      const players = state.players.map((p) => ({ ...p }));
      const actor = players[actorIdx];
      const isExact = normalizedGuess === normalizeHangmanPhrase(state.secretWord);

      if (isExact) {
        const unrevealedCount = getHangmanMaskedSlots(state.secretWord, state.guessedLetters, false).filter(
          (s) => !s.isSpace && !s.revealed
        ).length;
        const pointsEarned = 60 + unrevealedCount * 15 + state.livesLeft * 5;
        actor.score += pointsEarned;
        actor.wordsSolved += 1;

        const allBaseLetters = Array.from(
          new Set([...state.guessedLetters, ...getAllBaseLettersOfWord(state.secretWord)])
        );

        const guessHistory = [
          ...state.guessHistory,
          {
            playerId: actor.id,
            playerName: actor.name,
            kind: 'word' as const,
            value: rawGuess,
            correct: true,
            points: pointsEarned,
          },
        ];

        const isLastRound = state.roundNumber >= state.settings.totalRounds;
        if (isLastRound) {
          const fin = finalizeMatchWinner(players, state.roundWins);
          return {
            state: {
              ...state,
              phase: 'game_over',
              players,
              guessedLetters: allBaseLetters,
              guessHistory,
              roundOutcome: 'solved',
              roundSolverId: actor.id,
              winnerId: fin.winnerId,
              winReason: fin.winReason,
              lastEvent: `${actor.name} chốt hạ đáp án "${state.secretWord}" (+${pointsEarned}đ)! ${fin.winReason}`,
              roundWins: fin.updatedWins,
            },
            ok: true,
          };
        }

        return {
          state: {
            ...state,
            phase: 'round_over',
            players,
            guessedLetters: allBaseLetters,
            guessHistory,
            roundOutcome: 'solved',
            roundSolverId: actor.id,
            lastEvent: `${actor.name} đoán trọn cụm từ "${state.secretWord}" (+${pointsEarned}đ)!`,
          },
          ok: true,
        };
      }

      // Wrong full-word guess costs 1 life
      const livesLeft = Math.max(0, state.livesLeft - 1);
      const wrongWords = [...state.wrongWords, rawGuess];
      const guessHistory = [
        ...state.guessHistory,
        {
          playerId: actor.id,
          playerName: actor.name,
          kind: 'word' as const,
          value: rawGuess,
          correct: false,
          points: 0,
        },
      ];

      if (livesLeft <= 0) {
        if (state.setterPlayerId) {
          const setter = players.find((p) => p.id === state.setterPlayerId);
          if (setter) setter.score += 40;
        }
        const isLastRound = state.roundNumber >= state.settings.totalRounds;
        if (isLastRound) {
          const fin = finalizeMatchWinner(players, state.roundWins);
          return {
            state: {
              ...state,
              phase: 'game_over',
              players,
              wrongWords,
              livesLeft: 0,
              guessHistory,
              roundOutcome: 'lost',
              roundSolverId: null,
              winnerId: fin.winnerId,
              winReason: fin.winReason,
              lastEvent: `${actor.name} đoán sai "${rawGuess}" và hết mạng! Đáp án là "${state.secretWord}". ${fin.winReason}`,
              roundWins: fin.updatedWins,
            },
            ok: true,
          };
        }

        return {
          state: {
            ...state,
            phase: 'round_over',
            players,
            wrongWords,
            livesLeft: 0,
            guessHistory,
            roundOutcome: 'lost',
            roundSolverId: null,
            lastEvent: `${actor.name} đoán sai "${rawGuess}" và hết mạng! Đáp án là "${state.secretWord}".`,
          },
          ok: true,
        };
      }

      const nextPlayerIndex = getNextGuesserIndex(players, actorIdx, state.setterPlayerId);
      const nextPlayer = players[nextPlayerIndex];
      return {
        state: {
          ...state,
          players,
          currentPlayerIndex: nextPlayerIndex,
          wrongWords,
          livesLeft,
          guessHistory,
          lastEvent: `${actor.name} đoán sai cụm "${rawGuess}" (còn ${livesLeft} mạng). Lượt của ${nextPlayer.name}.`,
        },
        ok: true,
      };
    }

    default:
      return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
