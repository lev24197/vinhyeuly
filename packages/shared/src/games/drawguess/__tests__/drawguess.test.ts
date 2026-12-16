import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DRAWGUESS_SETTINGS,
  DRAW_CATEGORIES,
  DRAW_WORD_BANK,
  MAX_DRAW_STROKES,
  applyDrawGuessAction,
  createInitialDrawGuessState,
  getMaskedWord,
  getNextDrawGuessBotAction,
  levenshteinDistance,
  normalizeVietnameseGuess,
  type DrawGuessRng,
  type DrawGuessState,
  type DrawWordEntry,
} from '../index.js';

function createDeterministicRng(startMs = 1_700_000_000_000) {
  let seed = 1337;
  let nowMs = startMs;
  const rng: DrawGuessRng = {
    nextFloat: () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    },
    now: () => nowMs,
  };
  return {
    rng,
    advanceMs: (delta: number) => {
      nowMs += delta;
    },
    getNow: () => nowMs,
  };
}

const twoPlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

const threePlayers = [
  ...twoPlayers,
  { id: 'an', name: 'An', avatarId: 'cat', color: '#2563EB', isBot: false },
];

function forceDrawingWord(state: DrawGuessState, wordEntry: DrawWordEntry, startedAt: number): DrawGuessState {
  return {
    ...state,
    phase: 'drawing',
    currentWord: wordEntry,
    revealedIndices: [],
    strokes: [],
    guessedPlayerIds: [],
    guesses: [],
    roundStartedAt: startedAt,
    roundEndsAt: startedAt + state.settings.drawSeconds * 1000,
  };
}

describe('DrawGuess Word Bank & Vietnamese Normalization', () => {
  it('contains 280 unique Vietnamese words across all 5 categories (56 each) with strict zero tofu emojis', () => {
    expect(DRAW_CATEGORIES).toEqual([
      'Hẹn hò & Tình yêu',
      'Đồ ăn Việt Nam',
      'Động vật dễ thương',
      'Du lịch & Địa danh',
      'Đời sống vui nhộn',
    ]);
    expect(DRAW_WORD_BANK.length).toBe(280);

    const rawSet = new Set<string>();
    const normalizedSet = new Set<string>();
    const perCategory = new Map<string, number>();

    for (const entry of DRAW_WORD_BANK) {
      expect(entry.word.trim().length).toBeGreaterThan(0);
      expect([1, 2, 3]).toContain(entry.difficulty);
      expect(DRAW_CATEGORIES).toContain(entry.category);
      for (const ch of `${entry.word} ${entry.category}`) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }

      rawSet.add(entry.word);
      normalizedSet.add(normalizeVietnameseGuess(entry.word));
      perCategory.set(entry.category, (perCategory.get(entry.category) ?? 0) + 1);
    }

    expect(rawSet.size).toBe(DRAW_WORD_BANK.length);
    expect(normalizedSet.size).toBe(DRAW_WORD_BANK.length);

    for (const cat of DRAW_CATEGORIES) {
      expect(perCategory.get(cat) ?? 0).toBe(56);
    }
  });

  it('normalizes Vietnamese accents and đ/Đ cleanly', () => {
    expect(normalizeVietnameseGuess('Phở bò')).toBe('pho bo');
    expect(normalizeVietnameseGuess('pho bo')).toBe('pho bo');
    expect(normalizeVietnameseGuess('Đà Lạt')).toBe('da lat');
    expect(normalizeVietnameseGuess('da lat')).toBe('da lat');
    expect(normalizeVietnameseGuess('  ĐÀ   Lạt!! ')).toBe('da lat');
    expect(normalizeVietnameseGuess('Cà phê sữa đá')).toBe('ca phe sua da');
    expect(normalizeVietnameseGuess('Đồng hồ báo thức')).toBe('dong ho bao thuc');
  });

  it('computes accurate Levenshtein distance', () => {
    expect(levenshteinDistance('pho bo', 'pho bo')).toBe(0);
    expect(levenshteinDistance('pho bo', 'pho ba')).toBe(1);
    expect(levenshteinDistance('da lat', 'da la')).toBe(1);
    expect(levenshteinDistance('banh mi', 'ban mi')).toBe(1);
    expect(levenshteinDistance('banh mi', 'banh myy')).toBe(2);
    expect(levenshteinDistance('abc', '')).toBe(3);
  });

  it('formats masked word hints accurately', () => {
    expect(getMaskedWord('Phở bò', [])).toBe('_ _ _  _ _');
    expect(getMaskedWord('Phở bò', [0])).toBe('P _ _  _ _');
    expect(getMaskedWord('Phở bò', [0, 4])).toBe('P _ _  b _');
    expect(getMaskedWord('Đà Lạt', [0, 3])).toBe('Đ _  L _ _');
  });
});

describe('DrawGuess Engine — Core Gameplay', () => {
  it('initializes with default settings and 3 distinct word choices', () => {
    const { rng } = createDeterministicRng();
    const state = createInitialDrawGuessState(twoPlayers, undefined, rng);

    expect(state.phase).toBe('choosing_word');
    expect(state.settings).toEqual(DEFAULT_DRAWGUESS_SETTINGS);
    expect(state.players).toHaveLength(2);
    expect(state.drawerIndex).toBe(0);
    expect(state.round).toBe(1);
    expect(state.turnInRound).toBe(1);
    expect(state.wordChoices).toHaveLength(3);
    expect(new Set(state.wordChoices.map((w) => w.word)).size).toBe(3);
    expect(state.currentWord).toBeNull();
  });

  it('allows only drawer to choose word and starts drawing timer', () => {
    const { rng, advanceMs, getNow } = createDeterministicRng();
    const initial = createInitialDrawGuessState(twoPlayers, { drawSeconds: 60 }, rng);

    const wrongActor = applyDrawGuessAction(
      initial,
      { type: 'CHOOSE_WORD', playerId: 'ly', wordIndex: 0 },
      rng
    );
    expect(wrongActor.ok).toBe(false);

    advanceMs(5000);
    const chosen = applyDrawGuessAction(
      initial,
      { type: 'CHOOSE_WORD', playerId: 'vinh', wordIndex: 1 },
      rng
    );
    expect(chosen.ok).toBe(true);
    expect(chosen.state.phase).toBe('drawing');
    expect(chosen.state.currentWord).toEqual(initial.wordChoices[1]);
    expect(chosen.state.roundStartedAt).toBe(getNow());
    expect(chosen.state.roundEndsAt).toBe(getNow() + 60_000);
  });

  it('supports accent-insensitive exact matching ("pho bo" == "Phở bò", "da lat" == "Đà Lạt") and hides secret word', () => {
    const { rng, advanceMs, getNow } = createDeterministicRng();
    let state = createInitialDrawGuessState(twoPlayers, { drawSeconds: 75 }, rng);
    state = forceDrawingWord(
      state,
      { word: 'Phở bò', category: 'Đồ ăn Việt Nam', difficulty: 1 },
      getNow()
    );

    // Advance 15 seconds (60s remaining of 75s -> speedRatio = 0.8 -> 100 + 120 = 220 pts)
    advanceMs(15_000);
    const guessRes = applyDrawGuessAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'ly', text: 'pho bo' },
      rng
    );
    expect(guessRes.ok).toBe(true);
    expect(guessRes.state.guessedPlayerIds).toEqual(['ly']);
    expect(guessRes.state.phase).toBe('round_summary');

    const ly = guessRes.state.players.find((p) => p.id === 'ly')!;
    const vinh = guessRes.state.players.find((p) => p.id === 'vinh')!;
    expect(ly.score).toBe(220);
    expect(ly.score).toBeGreaterThanOrEqual(100);
    expect(ly.score).toBeLessThanOrEqual(250);
    expect(vinh.score).toBe(80);

    const lastGuess = guessRes.state.guesses[guessRes.state.guesses.length - 1];
    expect(lastGuess.status).toBe('correct');
    expect(lastGuess.text).toBe('🎉 Ly đã đoán chính xác!');
    expect(normalizeVietnameseGuess(lastGuess.text)).not.toContain('pho bo');

    // Also verify "da lat" == "Đà Lạt"
    const daLatState = forceDrawingWord(
      createInitialDrawGuessState(twoPlayers, { drawSeconds: 75 }, rng),
      { word: 'Đà Lạt', category: 'Du lịch & Địa danh', difficulty: 2 },
      getNow()
    );
    const daLatRes = applyDrawGuessAction(
      daLatState,
      { type: 'SUBMIT_GUESS', playerId: 'ly', text: 'da lat' },
      rng
    );
    expect(daLatRes.ok).toBe(true);
    expect(daLatRes.state.guessedPlayerIds).toContain('ly');
    expect(daLatRes.state.phase).toBe('round_summary');
  });

  it('detects close guesses (Levenshtein <= 2 and normalized length >= 4) vs wrong guesses', () => {
    const { rng, getNow } = createDeterministicRng();
    let state = createInitialDrawGuessState(twoPlayers, undefined, rng);
    state = forceDrawingWord(
      state,
      { word: 'Đà Lạt', category: 'Du lịch & Địa danh', difficulty: 2 },
      getNow()
    );

    // Distance 1 ("da la" vs "da lat") -> close
    const close1 = applyDrawGuessAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'ly', text: 'da la' },
      rng
    );
    expect(close1.ok).toBe(true);
    expect(close1.state.guesses[0].status).toBe('close');
    expect(close1.state.phase).toBe('drawing');

    // Distance 2 ("da laat" -> 1, "da lota" -> 2) -> close
    const close2 = applyDrawGuessAction(
      close1.state,
      { type: 'SUBMIT_GUESS', playerId: 'ly', text: 'da lota' },
      rng
    );
    expect(close2.state.guesses[1].status).toBe('close');

    // Far guess -> wrong
    const wrong = applyDrawGuessAction(
      close2.state,
      { type: 'SUBMIT_GUESS', playerId: 'ly', text: 'ha noi' },
      rng
    );
    expect(wrong.state.guesses[2].status).toBe('wrong');

    // Short target word (< 4 chars) should NOT trigger 'close'
    const shortState = forceDrawingWord(
      state,
      { word: 'Mèo', category: 'Động vật dễ thương', difficulty: 1 },
      getNow()
    );
    const shortGuess = applyDrawGuessAction(
      shortState,
      { type: 'SUBMIT_GUESS', playerId: 'ly', text: 'me' },
      rng
    );
    expect(shortGuess.state.guesses[0].status).toBe('wrong');
  });

  it('waits until all non-drawer non-bot players guess before ending round', () => {
    const { rng, advanceMs, getNow } = createDeterministicRng();
    const mixedPlayers = [
      ...threePlayers,
      { id: 'bot1', name: 'Bé Mèo', avatarId: 'fox', color: '#D97706', isBot: true },
    ];
    let state = createInitialDrawGuessState(mixedPlayers, { drawSeconds: 100 }, rng);
    state = forceDrawingWord(
      state,
      { word: 'Bánh mì', category: 'Đồ ăn Việt Nam', difficulty: 1 },
      getNow()
    );

    // First human guesser guesses at t=0 -> 250 pts, round stays in 'drawing'
    const r1 = applyDrawGuessAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'ly', text: 'banh mi' },
      rng
    );
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('drawing');
    expect(r1.state.players.find((p) => p.id === 'ly')!.score).toBe(250);
    expect(r1.state.players.find((p) => p.id === 'vinh')!.score).toBe(80);

    // Duplicate guess rejected
    const dup = applyDrawGuessAction(
      r1.state,
      { type: 'SUBMIT_GUESS', playerId: 'ly', text: 'banh mi' },
      rng
    );
    expect(dup.ok).toBe(false);

    // Second human guesser guesses after 50s -> 175 pts; bot excluded -> transitions to 'round_summary'
    advanceMs(50_000);
    const r2 = applyDrawGuessAction(
      r1.state,
      { type: 'SUBMIT_GUESS', playerId: 'an', text: 'Bánh mì' },
      rng
    );
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('round_summary');
    expect(r2.state.players.find((p) => p.id === 'an')!.score).toBe(175);
    expect(r2.state.players.find((p) => p.id === 'vinh')!.score).toBe(160);
  });

  it('handles stroke add, coordinate rounding/clamping, cap at 250, undo, and clear', () => {
    const { rng } = createDeterministicRng();
    let state = createInitialDrawGuessState(twoPlayers, undefined, rng);
    state = applyDrawGuessAction(state, { type: 'CHOOSE_WORD', playerId: 'vinh', wordIndex: 0 }, rng).state;

    // Non-drawer rejected
    const nonDrawer = applyDrawGuessAction(
      state,
      {
        type: 'ADD_STROKE',
        playerId: 'ly',
        stroke: { id: 's0', color: '#000', size: 5, isEraser: false, points: [[0.1, 0.2]] },
      },
      rng
    );
    expect(nonDrawer.ok).toBe(false);

    // Drawer adds stroke with out-of-range & high-precision coords
    const add1 = applyDrawGuessAction(
      state,
      {
        type: 'ADD_STROKE',
        playerId: 'vinh',
        stroke: {
          id: 's1',
          color: '#E11D48',
          size: 6,
          isEraser: false,
          points: [
            [-0.25, 0.123456],
            [1.4, 0.987654],
          ],
        },
      },
      rng
    );
    expect(add1.ok).toBe(true);
    expect(add1.state.strokes).toHaveLength(1);
    expect(add1.state.strokes[0].points).toEqual([
      [0, 0.123],
      [1, 0.988],
    ]);

    // Add second stroke then UNDO
    const add2 = applyDrawGuessAction(
      add1.state,
      {
        type: 'ADD_STROKE',
        playerId: 'vinh',
        stroke: { id: 's2', color: '#000', size: 4, isEraser: false, points: [[0.5, 0.5]] },
      },
      rng
    );
    expect(add2.state.strokes).toHaveLength(2);

    const undone = applyDrawGuessAction(add2.state, { type: 'UNDO_STROKE', playerId: 'vinh' }, rng);
    expect(undone.ok).toBe(true);
    expect(undone.state.strokes).toHaveLength(1);
    expect(undone.state.strokes[0].id).toBe('s1');

    // CLEAR_CANVAS removes all strokes
    const cleared = applyDrawGuessAction(undone.state, { type: 'CLEAR_CANVAS', playerId: 'vinh' }, rng);
    expect(cleared.ok).toBe(true);
    expect(cleared.state.strokes).toHaveLength(0);

    // Adding 260 strokes caps cleanly at 250
    let capped = cleared.state;
    for (let i = 0; i < 260; i++) {
      capped = applyDrawGuessAction(
        capped,
        {
          type: 'ADD_STROKE',
          playerId: 'vinh',
          stroke: { id: `cap_${i}`, color: '#000', size: 3, isEraser: false, points: [[0.1, 0.1]] },
        },
        rng
      ).state;
    }
    expect(capped.strokes).toHaveLength(MAX_DRAW_STROKES);
    expect(capped.strokes[capped.strokes.length - 1].id).toBe('cap_259');
  });

  it('reveals hints one non-space character at a time up to 40% of the word', () => {
    const { rng, getNow } = createDeterministicRng();
    let state = createInitialDrawGuessState(twoPlayers, undefined, rng);
    // "Phở bò" has 5 non-space chars -> floor(5 * 0.4) = 2 hints max
    state = forceDrawingWord(
      state,
      { word: 'Phở bò', category: 'Đồ ăn Việt Nam', difficulty: 1 },
      getNow()
    );

    const h1 = applyDrawGuessAction(state, { type: 'REVEAL_HINT', playerId: 'vinh' }, rng);
    expect(h1.ok).toBe(true);
    expect(h1.state.revealedIndices).toHaveLength(1);
    expect(state.currentWord!.word[h1.state.revealedIndices[0]]).not.toBe(' ');

    const h2 = applyDrawGuessAction(h1.state, { type: 'REVEAL_HINT', playerId: 'vinh' }, rng);
    expect(h2.ok).toBe(true);
    expect(h2.state.revealedIndices).toHaveLength(2);
    expect(new Set(h2.state.revealedIndices).size).toBe(2);

    const masked = getMaskedWord(state.currentWord!.word, h2.state.revealedIndices);
    expect(masked.split('_').length - 1).toBe(3); // 5 letters - 2 revealed = 3 blanks

    // 3rd hint exceeds 40% cap -> rejected
    const h3 = applyDrawGuessAction(h2.state, { type: 'REVEAL_HINT', playerId: 'vinh' }, rng);
    expect(h3.ok).toBe(false);
    expect(h3.state.revealedIndices).toHaveLength(2);
  });

  it('progresses turns across all rounds to game_over and supports REMATCH', () => {
    const { rng, advanceMs } = createDeterministicRng();
    let state = createInitialDrawGuessState(twoPlayers, { totalRounds: 2, drawSeconds: 60 }, rng);

    // 2 players * 2 rounds = 4 turns total
    for (let turn = 0; turn < 4; turn++) {
      expect(state.phase).toBe('choosing_word');
      const expectedDrawerIdx = turn % 2;
      const expectedRound = Math.floor(turn / 2) + 1;
      expect(state.drawerIndex).toBe(expectedDrawerIdx);
      expect(state.round).toBe(expectedRound);

      const drawer = state.players[state.drawerIndex];
      const guesser = state.players[(state.drawerIndex + 1) % 2];

      state = applyDrawGuessAction(
        state,
        { type: 'CHOOSE_WORD', playerId: drawer.id, wordIndex: 0 },
        rng
      ).state;
      expect(state.phase).toBe('drawing');

      if (turn === 0) {
        // Ly guesses Vinh's drawing fast
        advanceMs(5_000);
        state = applyDrawGuessAction(
          state,
          { type: 'SUBMIT_GUESS', playerId: guesser.id, text: state.currentWord!.word },
          rng
        ).state;
      } else {
        // End turn early
        state = applyDrawGuessAction(
          state,
          { type: 'END_DRAW_TURN', playerId: drawer.id },
          rng
        ).state;
      }

      expect(state.phase).toBe('round_summary');
      state = applyDrawGuessAction(
        state,
        { type: 'NEXT_DRAW_TURN', playerId: drawer.id },
        rng
      ).state;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('ly');
    expect(state.winReason).toContain('Ly');

    // Rematch resets everything cleanly
    const rematch = applyDrawGuessAction(state, { type: 'REMATCH', playerId: 'vinh' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('choosing_word');
    expect(rematch.state.round).toBe(1);
    expect(rematch.state.turnInRound).toBe(1);
    expect(rematch.state.drawerIndex).toBe(0);
    expect(rematch.state.players.every((p) => p.score === 0)).toBe(true);
    expect(rematch.state.winnerId).toBeNull();
  });

  it('bot helper cleanly advances choosing_word, drawing, and round_summary without stalling', () => {
    const { rng } = createDeterministicRng();
    const withBot = [
      { id: 'bot1', name: 'Bé Mèo', avatarId: 'cat', color: '#2563EB', isBot: true },
      { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
    ];

    let state = createInitialDrawGuessState(withBot, { totalRounds: 1 }, rng);

    // Bot chooses word
    const a1 = getNextDrawGuessBotAction(state);
    expect(a1).toEqual({ type: 'CHOOSE_WORD', playerId: 'bot1', wordIndex: 0 });
    state = applyDrawGuessAction(state, a1!, rng).state;
    expect(state.phase).toBe('drawing');

    // Bot skips drawing
    const a2 = getNextDrawGuessBotAction(state);
    expect(a2).toEqual({ type: 'END_DRAW_TURN', playerId: 'bot1' });
    state = applyDrawGuessAction(state, a2!, rng).state;
    expect(state.phase).toBe('round_summary');

    // Bot advances to human's turn
    const a3 = getNextDrawGuessBotAction(state);
    expect(a3).toEqual({ type: 'NEXT_DRAW_TURN', playerId: 'bot1' });
    state = applyDrawGuessAction(state, a3!, rng).state;
    expect(state.drawerIndex).toBe(1);

    // Human's turn -> bot returns null
    expect(getNextDrawGuessBotAction(state)).toBeNull();
  });
});
