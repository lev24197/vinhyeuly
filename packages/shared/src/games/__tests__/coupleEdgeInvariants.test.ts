import { describe, expect, it } from 'vitest';
import {
  COUPLE_GAMES,
  NOITU_DICTIONARY,
  NOITU_DICTIONARY_SET,
  NOITU_SEED_WORDS,
  applyGameAction,
  createGameState,
  findNextValidWords,
  getGameBotAction,
  getPendingBotPlayerId,
  getSyllables,
  isGameOver,
  normalizeNoiTuWord,
  resolveNoiTuSubmission,
  type CreatePlayerInput,
  type GameId,
  type RngProvider,
} from '../../index.js';

const COUPLE_CATEGORY_GAMES = COUPLE_GAMES.filter((g) => g.category === 'couple');

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  let tick = 1_700_000_000_000 + seed * 1000;
  const nextFloat = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    nextFloat,
    rollDie(): number {
      return 1 + Math.floor(nextFloat() * 6);
    },
    now(): number {
      tick += 500;
      return tick;
    },
  };
}

const TWO_HUMANS: CreatePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', color: '#0EA5E9', isBot: false },
];

const TWO_BOTS: CreatePlayerInput[] = [
  { id: 'bot_1', name: 'Bot Gấu', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot_2', name: 'Bot Mèo', avatarId: 'cat', color: '#8B5CF6', isBot: true },
];

const OVERSIZED_500 = 'Yêu thương hai đứa '.repeat(30).slice(0, 500);

function findStrictTofuCodepoints(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x1f000 && cp <= 0x1f0ce) ||
      (cp >= 0x1f9c0 && cp <= 0x1f9ff) ||
      cp >= 0x1fa00
    ) {
      hits.push(`U+${cp.toString(16).toUpperCase()}`);
    }
  }
  return hits;
}

function findStateViolations(
  value: unknown,
  path: string,
  ancestors = new Set<object>(),
  out: string[] = [],
): string[] {
  if (value === null || value === undefined) return out;

  const t = typeof value;
  if (t === 'number') {
    if (!Number.isFinite(value)) {
      out.push(`${path}: non-finite number (${String(value)})`);
    }
    return out;
  }
  if (t === 'string') {
    const tofu = findStrictTofuCodepoints(value);
    if (tofu.length > 0) {
      out.push(`${path}: strict-tofu codepoint (${tofu[0]})`);
    }
    return out;
  }
  if (t === 'function' || t === 'symbol' || t === 'bigint') {
    out.push(`${path}: non-serializable type (${t})`);
    return out;
  }
  if (t !== 'object') return out;

  const obj = value as object;
  if (obj instanceof Set || obj instanceof Map || obj instanceof Date || obj instanceof RegExp) {
    out.push(`${path}: non-JSON object instance`);
    return out;
  }
  if (ancestors.has(obj)) {
    out.push(`${path}: circular reference`);
    return out;
  }

  ancestors.add(obj);
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      findStateViolations(obj[i], `${path}[${i}]`, ancestors, out);
      if (out.length >= 20) break;
    }
  } else {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      findStateViolations(v, `${path}.${k}`, ancestors, out);
      if (out.length >= 20) break;
    }
  }
  ancestors.delete(obj);
  return out;
}

function buildAdversarialPayloads(gameId: GameId): unknown[] {
  const common: unknown[] = [
    {},
    { type: 'UNKNOWN_BOGUS_ACTION', playerId: 'p1' },
    { type: 'REMATCH', playerId: 'ghost_unknown_player' },
  ];

  const badStrings = ['', '   ', '\n\t  ', OVERSIZED_500];
  const badIndices = [-1, 999, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  const actors = ['p1', 'p2', 'ghost_player', ''];

  switch (gameId) {
    case 'drawguess':
      return [
        ...common,
        ...badIndices.map((wordIndex) => ({ type: 'CHOOSE_WORD', playerId: 'p1', wordIndex })),
        { type: 'CHOOSE_WORD', playerId: 'p2', wordIndex: 0 }, // out-of-turn
        { type: 'CHOOSE_WORD', playerId: 'ghost_player', wordIndex: 0 },
        { type: 'CHOOSE_WORD', playerId: 'p1', wordIndex: 0 }, // enter drawing phase to fuzz drawing actions!
        ...badStrings.map((text) => ({ type: 'SUBMIT_GUESS', playerId: 'p2', text })),
        {
          type: 'ADD_STROKE',
          playerId: 'p1',
          stroke: {
            id: 'bad_stroke',
            color: '#000',
            size: Number.NaN,
            isEraser: false,
            points: [
              [Number.NaN, Number.POSITIVE_INFINITY],
              [-999, 999],
            ],
          },
        },
        { type: 'UNDO_STROKE', playerId: 'p2' },
        { type: 'CLEAR_CANVAS', playerId: 'ghost_player' },
        { type: 'REVEAL_HINT', playerId: 'p2' },
      ];

    case 'couplequiz':
      return [
        ...common,
        ...badIndices.map((optionIndex) => ({ type: 'SUBMIT_ANSWER', playerId: 'p1', optionIndex })),
        ...actors.map((playerId) => ({ type: 'SUBMIT_ANSWER', playerId, optionIndex: 0 })),
        ...badStrings.map((prompt) => ({
          type: 'ADD_CUSTOM_QUESTION',
          playerId: 'p1',
          prompt,
          options: ['', '   ', OVERSIZED_500],
          category: 'sweet',
        })),
        { type: 'NEXT_QUESTION', playerId: 'ghost_player' },
      ];

    case 'memory':
      return [
        ...common,
        ...badIndices.map((cardIndex) => ({ type: 'FLIP_CARD', playerId: 'p1', cardIndex })),
        { type: 'FLIP_CARD', playerId: 'p2', cardIndex: 0 }, // out-of-turn
        { type: 'FLIP_CARD', playerId: 'ghost_player', cardIndex: 0 },
        { type: 'RESOLVE_MISMATCH', playerId: 'ghost_player' },
      ];

    case 'noitu':
      return [
        ...common,
        ...badStrings.map((word) => ({ type: 'SUBMIT_WORD', playerId: 'p1', word })),
        { type: 'SUBMIT_WORD', playerId: 'p2', word: 'hạnh phúc' }, // out-of-turn
        { type: 'SUBMIT_WORD', playerId: 'ghost_player', word: 'hạnh phúc' },
        { type: 'USE_HINT', playerId: 'p2' },
        { type: 'TIMEOUT_OR_SKIP', playerId: 'ghost_player' },
      ];

    case 'hangman':
      return [
        ...common,
        ...badStrings.map((letter) => ({ type: 'guess_letter', playerId: 'p1', letter })),
        ...badStrings.map((word) => ({ type: 'guess_word', playerId: 'p1', word })),
        ...badStrings.map((word) => ({
          type: 'set_custom_word',
          playerId: 'p1',
          word,
          hint: OVERSIZED_500,
        })),
        { type: 'guess_letter', playerId: 'p2', letter: 'A' },
        { type: 'guess_letter', playerId: 'ghost_player', letter: 'A' },
      ];

    case 'game2048':
      return [
        ...common,
        { type: 'slide', playerId: 'p1', direction: '' },
        { type: 'slide', playerId: 'p1', direction: 'diagonal' },
        { type: 'slide', playerId: 'p2', direction: 'left' },
        { type: 'slide', playerId: 'ghost_player', direction: 'up' },
      ];

    case 'truthordare':
      return [
        ...common,
        { type: 'spin_bottle', playerId: 'ghost_player' },
        { type: 'choose_mode', playerId: 'p1', choice: 'invalid_mode' },
        { type: 'choose_mode', playerId: 'p2', choice: 'truth' },
        { type: 'rate_turn', playerId: 'p1', outcome: 'bogus_rating' },
        ...badStrings.map((text) => ({
          type: 'add_custom_prompt',
          playerId: 'p1',
          kind: 'truth',
          mood: 'sweet',
          text,
        })),
      ];

    case 'lovematch':
      return [
        ...common,
        ...badIndices.map((optionIndex) => ({ type: 'SUBMIT_CHOICE', playerId: 'p1', optionIndex })),
        { type: 'SUBMIT_CHOICE', playerId: 'ghost_player', optionIndex: 0 },
        { type: 'NEXT_ROUND', playerId: 'ghost_player' },
      ];

    case 'rhythmtap':
      return [
        ...common,
        {
          type: 'REPORT_PROGRESS',
          playerId: 'p1',
          score: Number.NaN,
          combo: Number.POSITIVE_INFINITY,
          hits: -99,
          misses: Number.NaN,
          accuracy: Number.NaN,
        },
        {
          type: 'FINISH_SONG',
          playerId: 'p1',
          score: Number.NaN,
          maxCombo: Number.POSITIVE_INFINITY,
          perfects: Number.NaN,
          goods: -5,
          misses: Number.NaN,
          accuracy: Number.POSITIVE_INFINITY,
        },
        { type: 'FINISH_SONG', playerId: 'ghost_player', score: 9999 },
        { type: 'CHANGE_SONG', playerId: 'p1', songId: '' },
        { type: 'CHANGE_SONG', playerId: 'p1', songId: 'nonexistent_song' },
      ];

    case 'wordle':
      return [
        ...common,
        ...badStrings.map((guess) => ({ type: 'SUBMIT_GUESS', playerId: 'p1', guess })),
        { type: 'SUBMIT_GUESS', playerId: 'ghost_player', guess: 'TRAIM' },
        { type: 'USE_HINT', playerId: 'ghost_player' },
      ];

    case 'mathduel':
      return [
        ...common,
        ...badIndices.map((answer) => ({ type: 'SUBMIT_ANSWER', playerId: 'p1', answer })),
        ...badIndices.map((choiceIndex) => ({ type: 'SUBMIT_ANSWER', playerId: 'p1', choiceIndex })),
        { type: 'SUBMIT_ANSWER', playerId: 'ghost_player', answer: 42 },
        { type: 'CHANGE_DIFFICULTY', playerId: 'p1', difficulty: 'impossible_999' },
        { type: 'FINISH_SPRINT', playerId: 'ghost_player' },
      ];

    case 'lovestory':
      return [
        ...common,
        ...badStrings.map((optionId) => ({ type: 'SUBMIT_TWIST', playerId: 'p1', optionId })),
        { type: 'SUBMIT_TWIST', playerId: 'ghost_player', optionId: 'a' },
        { type: 'CHANGE_STORY', playerId: 'p1', storyId: '' },
        { type: 'CHANGE_STORY', playerId: 'p1', storyId: 'missing_story' },
      ];

    case 'thisorthat':
      return [
        ...common,
        { type: 'SUBMIT_SIDE', playerId: 'p1', side: '' },
        { type: 'SUBMIT_SIDE', playerId: 'p1', side: 'Z' },
        { type: 'SUBMIT_SIDE', playerId: 'ghost_player', side: 'A' },
        { type: 'CHANGE_PACK', playerId: 'p1', packId: 'bogus_pack' },
      ];

    case 'wordscramble':
      return [
        ...common,
        ...badStrings.map((guess) => ({ type: 'SUBMIT_GUESS', playerId: 'p1', guess })),
        { type: 'SUBMIT_GUESS', playerId: 'ghost_player', guess: 'PHOBO' },
        { type: 'USE_HINT', playerId: 'ghost_player' },
        { type: 'SKIP_WORD', playerId: 'ghost_player' },
        { type: 'CHANGE_PACK', playerId: 'p1', packId: 'missing_pack' },
      ];

    case 'colormatch':
      return [
        ...common,
        ...badStrings.map((colorId) => ({ type: 'SUBMIT_COLOR', playerId: 'p1', colorId })),
        ...badIndices.map((colorId) => ({ type: 'SUBMIT_COLOR', playerId: 'p1', colorId })),
        { type: 'SUBMIT_COLOR', playerId: 'ghost_player', colorId: 'red' },
      ];

    case 'typinglove':
      return [
        ...common,
        {
          type: 'COMPLETE_QUOTE',
          playerId: 'p1',
          elapsedMs: Number.NaN,
          wpm: Number.POSITIVE_INFINITY,
          accuracy: Number.NaN,
          mistakes: -10,
        },
        {
          type: 'COMPLETE_QUOTE',
          playerId: 'ghost_player',
          elapsedMs: 1200,
          wpm: 60,
          accuracy: 100,
        },
        { type: 'SKIP_QUOTE', playerId: 'ghost_player' },
        { type: 'CHANGE_PACK', playerId: 'p1', packId: 'missing_pack' },
      ];

    case 'lanternsky':
      return [
        ...common,
        ...badStrings.map((wishText) => ({
          type: 'RELEASE_LANTERN',
          playerId: 'p1',
          wishText,
          colorId: 'invalid_color',
        })),
        ...badIndices.map((wishIndex) => ({
          type: 'RELEASE_LANTERN',
          playerId: 'p1',
          wishIndex,
          colorIndex: wishIndex,
        })),
        { type: 'RELEASE_LANTERN', playerId: 'ghost_player', wishText: 'Ước mãi bên nhau' },
        { type: 'CHANGE_THEME', playerId: 'p1', themeId: 'nonexistent_theme' },
      ];

    default:
      return common;
  }
}

describe('17-Couple Engine Edge-Case & Instance-Isolation CI Suite', () => {
  it('discovers all 17 couple games dynamically from COUPLE_GAMES', () => {
    expect(COUPLE_CATEGORY_GAMES).toHaveLength(17);
  });

  it('survives adversarial/malformed/oversized/out-of-turn payloads with 0 crashes, 0 NaN/Infinity, and 0 strict-tofu across all 17 couple games', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < COUPLE_CATEGORY_GAMES.length; idx++) {
      const gameId = COUPLE_CATEGORY_GAMES[idx].id;
      const rng = createSeededRng(7100 + idx * 31);
      let state = createGameState(gameId, TWO_HUMANS, undefined, rng);

      const initialViolations = findStateViolations(state, `${gameId}:initial`);
      if (initialViolations.length > 0) {
        failures.push(...initialViolations);
      }

      const payloads = buildAdversarialPayloads(gameId);
      for (let pIdx = 0; pIdx < payloads.length; pIdx++) {
        const action = payloads[pIdx];
        try {
          const res = applyGameAction(gameId, state, action, rng);
          const nextViolations = findStateViolations(
            res.state,
            `${gameId}:payload#${pIdx}(${JSON.stringify(action).slice(0, 80)})`,
          );
          if (nextViolations.length > 0) {
            failures.push(...nextViolations);
          }
          // Must remain JSON-serializable without throwing
          JSON.stringify(res.state);
          state = res.state;
        } catch (err) {
          failures.push(
            `${gameId}:payload#${pIdx} THREW ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    }

    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('progresses multi-step bot gameplay cleanly with finite state and strict instance isolation across all 17 couple games', () => {
    const failures: string[] = [];

    for (let idx = 0; idx < COUPLE_CATEGORY_GAMES.length; idx++) {
      const gameId = COUPLE_CATEGORY_GAMES[idx].id;
      const seed = 8200 + idx * 43;
      const rngA = createSeededRng(seed);
      const rngB = createSeededRng(seed);

      let stateA = createGameState(gameId, TWO_BOTS, undefined, rngA);
      const stateB = createGameState(gameId, TWO_BOTS, undefined, rngB);
      const snapshotBBefore = JSON.stringify(stateB);

      let steps = 0;
      const MAX_STEPS = 25;
      while (steps < MAX_STEPS && !isGameOver(gameId, stateA)) {
        const pendingBot = getPendingBotPlayerId(gameId, stateA);
        if (!pendingBot) break;

        const botAction = getGameBotAction(gameId, stateA, pendingBot, rngA);
        if (!botAction) {
          failures.push(`${gameId}: getPendingBotPlayerId="${pendingBot}" but getGameBotAction returned null at step ${steps}`);
          break;
        }

        const res = applyGameAction(gameId, stateA, botAction, rngA);
        if (!res.ok) {
          failures.push(`${gameId}: bot action rejected at step ${steps}: ${res.error ?? 'unknown'}`);
          break;
        }
        stateA = res.state;

        const violations = findStateViolations(stateA, `${gameId}:botStep#${steps}`);
        if (violations.length > 0) {
          failures.push(...violations);
          break;
        }
        steps++;
      }

      if (steps === 0) {
        failures.push(`${gameId}: expected >= 1 bot step on 2-bot roster, got 0`);
      }

      // Instance B must remain completely isolated from mutations/steps on instance A
      if (JSON.stringify(stateB) !== snapshotBBefore) {
        failures.push(`${gameId}: shared mutable reference leaked from stateA into stateB`);
      }
    }

    expect(failures, failures.join('\n')).toEqual([]);
  });
});

describe('Nối Từ Vietnamese 2-Syllable Dictionary Expansion (v5.6)', () => {
  it('maintains >= 6,950 unique 2-syllable Vietnamese words with >= 70% connectivity and zero strict-tofu', () => {
    expect(NOITU_DICTIONARY.length).toBeGreaterThanOrEqual(6950);
    expect(NOITU_DICTIONARY_SET.size).toBe(NOITU_DICTIONARY.length);
    expect(NOITU_SEED_WORDS.length).toBeGreaterThanOrEqual(500);

    const seen = new Set<string>();
    const emptyUsed = new Set<string>();
    let connected = 0;

    for (const word of NOITU_DICTIONARY) {
      expect(word).toBe(normalizeNoiTuWord(word));
      expect(seen.has(word), `Duplicate word "${word}" in NOITU_DICTIONARY`).toBe(false);
      seen.add(word);

      const syl = getSyllables(word);
      expect(syl, `Invalid 2-syllable word "${word}"`).not.toBeNull();
      expect(findStrictTofuCodepoints(word)).toEqual([]);

      if (findNextValidWords(syl![1], emptyUsed).length > 0) {
        connected++;
      }
    }

    expect(connected / NOITU_DICTIONARY.length).toBeGreaterThanOrEqual(0.7);
  });

  it('includes curated v5.6 food, travel, couple, game, and emotion words that chain smoothly', () => {
    const featuredNewWords = [
      'trà đào',
      'bạc xỉu',
      'bánh căn',
      'sài gòn',
      'đà lạt',
      'hội an',
      'hồ tây',
      'thả thính',
      'sánh đôi',
      'chung đôi',
      'ván cờ',
      'lật kèo',
      'ghép đôi',
      'đố vui',
      'bồi hồi',
      'mộng mơ',
    ];

    for (const word of featuredNewWords) {
      expect(NOITU_DICTIONARY_SET.has(word), `Missing featured word "${word}"`).toBe(true);
    }

    // Verify smooth real chaining through newly added words (exact + toneless mobile input)
    const used = new Set<string>();
    const step1 = resolveNoiTuSubmission('trà đào', 'trà', used, true);
    expect(step1.ok).toBe(true);
    expect(step1.canonicalWord).toBe('trà đào');
    used.add(step1.canonicalWord!);

    const nextFromDao = findNextValidWords(step1.secondSyllable!, used);
    expect(nextFromDao.length).toBeGreaterThan(0);

    const step1b = resolveNoiTuSubmission('banh can', 'bánh', used, true);
    expect(step1b.ok).toBe(true);
    expect(step1b.canonicalWord).toBe('bánh căn');
    used.add(step1b.canonicalWord!);
    expect(findNextValidWords(step1b.secondSyllable!, used).length).toBeGreaterThan(0);

    const step2 = resolveNoiTuSubmission('sánh đôi', 'sánh', used, true);
    expect(step2.ok).toBe(true);
    expect(findNextValidWords(step2.secondSyllable!, used).length).toBeGreaterThan(0);

    const step3 = resolveNoiTuSubmission('van co', 'ván', used, true);
    expect(step3.ok).toBe(true);
    expect(step3.canonicalWord).toBe('ván cờ');
    expect(findNextValidWords(step3.secondSyllable!, used).length).toBeGreaterThan(0);
  });
});
