import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOITU_SETTINGS,
  NOITU_DEAD_END_BONUS,
  NOITU_DICTIONARY,
  NOITU_SEED_WORDS,
  applyNoiTuAction,
  createInitialNoiTuState,
  findNextValidWords,
  getNextNoiTuBotAction,
  getSyllables,
  normalizeNoiTuWord,
  stripVietnameseTones,
  type NoiTuRng,
  type NoiTuState,
} from '../index.js';

function createDeterministicRng(initialSeed = 202608): NoiTuRng {
  let seed = initialSeed >>> 0;
  let now = 1_700_000_000_000;
  return {
    nextFloat: () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    now: () => {
      now += 250;
      return now;
    },
  };
}

const twoHumans = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

const fourBots = [
  { id: 'b1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
  { id: 'b3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
  { id: 'b4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
];

function forceSeedWord(state: NoiTuState, seedWord: string): NoiTuState {
  const norm = normalizeNoiTuWord(seedWord);
  const [first, second] = getSyllables(norm)!;
  return {
    ...state,
    chain: [
      {
        id: 'seed_forced',
        word: norm[0].toUpperCase() + norm.slice(1),
        firstSyllable: first,
        secondSyllable: second,
        playerId: null,
        playerName: 'Khởi đầu',
        isSeed: true,
        timestamp: state.turnStartedAt,
      },
    ],
    usedWords: [norm],
    requiredStart: second,
    currentHint: null,
  };
}

describe('Nối Từ Tiếng Việt — Dictionary & Graph Connectivity', () => {
  it('contains >= 700 unique 2-syllable Vietnamese words with strong syllable connectivity', () => {
    expect(NOITU_DICTIONARY.length).toBeGreaterThanOrEqual(700);
    expect(NOITU_SEED_WORDS.length).toBeGreaterThanOrEqual(200);

    const uniqueSet = new Set<string>();
    const emptyUsed = new Set<string>();
    let connectedCount = 0;

    for (const word of NOITU_DICTIONARY) {
      const syl = getSyllables(word);
      expect(syl, `Expected 2 syllables for "${word}"`).not.toBeNull();
      uniqueSet.add(word);

      if (findNextValidWords(syl![1], emptyUsed).length >= 1) {
        connectedCount++;
      }
    }

    expect(uniqueSet.size).toBe(NOITU_DICTIONARY.length);
    const connectivityRatio = connectedCount / NOITU_DICTIONARY.length;
    expect(connectivityRatio).toBeGreaterThanOrEqual(0.7);
  });

  it('normalizes Vietnamese words and strips tones accurately', () => {
    expect(normalizeNoiTuWord('  Hạnh   Phúc!! ')).toBe('hạnh phúc');
    expect(stripVietnameseTones('Đậu xanh')).toBe('dau xanh');
    expect(stripVietnameseTones('Hạnh phúc')).toBe('hanh phuc');
    expect(getSyllables('Hạnh phúc')).toEqual(['hạnh', 'phúc']);
    expect(getSyllables('Một')).toBeNull();
    expect(getSyllables('Ba tiếng lận')).toBeNull();
  });
});

describe('Nối Từ Tiếng Việt — Engine Gameplay, Hints, Dead-Ends & Elimination', () => {
  it('supports exact and accent-tolerant chaining ("Hạnh phúc" -> "phuc hau" -> "Hậu đậu" -> "dau xanh" -> "Xanh biếc")', () => {
    const rng = createDeterministicRng(111);
    let state = createInitialNoiTuState(twoHumans, undefined, rng);
    expect(state.settings).toEqual(DEFAULT_NOITU_SETTINGS);
    state = forceSeedWord(state, 'hạnh phúc');

    // Vinh submits toneless "phuc hau" -> resolves to canonical "Phúc hậu"
    const r1 = applyNoiTuAction(state, { type: 'SUBMIT_WORD', playerId: 'vinh', word: 'phuc hau' }, rng);
    expect(r1.ok).toBe(true);
    expect(r1.state.chain[r1.state.chain.length - 1].word).toBe('Phúc hậu');
    expect(r1.state.requiredStart).toBe('hậu');
    expect(r1.state.players[0].score).toBe(11); // 10 + min(20, 1)

    // Ly submits accented "Hậu đậu"
    const r2 = applyNoiTuAction(r1.state, { type: 'SUBMIT_WORD', playerId: 'ly', word: 'Hậu đậu' }, rng);
    expect(r2.ok).toBe(true);
    expect(r2.state.requiredStart).toBe('đậu');

    // Vinh submits toneless "dau xanh" -> resolves to canonical "Đậu xanh"
    const r3 = applyNoiTuAction(r2.state, { type: 'SUBMIT_WORD', playerId: 'vinh', word: 'dau xanh' }, rng);
    expect(r3.ok).toBe(true);
    expect(r3.state.chain[r3.state.chain.length - 1].word).toBe('Đậu xanh');
    expect(r3.state.requiredStart).toBe('xanh');

    // Ly submits "Xanh biếc"
    const r4 = applyNoiTuAction(r3.state, { type: 'SUBMIT_WORD', playerId: 'ly', word: 'Xanh biếc' }, rng);
    expect(r4.ok).toBe(true);
    expect(r4.state.chain.some((item) => item.word === 'Xanh biếc')).toBe(true);
  });

  it('rejects duplicate words, wrong start syllables, single-syllable inputs, and out-of-dictionary words in strict mode', () => {
    const rng = createDeterministicRng(222);
    let state = forceSeedWord(createInitialNoiTuState(twoHumans, undefined, rng), 'hạnh phúc');

    // Wrong start syllable
    const wrongStart = applyNoiTuAction(state, { type: 'SUBMIT_WORD', playerId: 'vinh', word: 'hoa hồng' }, rng);
    expect(wrongStart.ok).toBe(false);

    // 1-syllable input
    const oneSyl = applyNoiTuAction(state, { type: 'SUBMIT_WORD', playerId: 'vinh', word: 'phúc' }, rng);
    expect(oneSyl.ok).toBe(false);

    // Non-existent word in strict mode
    const bogus = applyNoiTuAction(state, { type: 'SUBMIT_WORD', playerId: 'vinh', word: 'phúc zzz' }, rng);
    expect(bogus.ok).toBe(false);

    // Play valid "phúc hậu", then try to replay "hạnh phúc" or duplicate "phúc hậu"
    state = applyNoiTuAction(state, { type: 'SUBMIT_WORD', playerId: 'vinh', word: 'phúc hậu' }, rng).state;
    const dup = applyNoiTuAction(
      { ...state, requiredStart: 'phúc' },
      { type: 'SUBMIT_WORD', playerId: 'ly', word: 'phúc hậu' },
      rng
    );
    expect(dup.ok).toBe(false);

    // Relaxed mode (strictDictionary: false) allows creative 2-syllable phrases
    const freeState = forceSeedWord(
      createInitialNoiTuState(twoHumans, { strictDictionary: false }, rng),
      'hạnh phúc'
    );
    const creative = applyNoiTuAction(
      freeState,
      { type: 'SUBMIT_WORD', playerId: 'vinh', word: 'phúc xịn' },
      rng
    );
    expect(creative.ok).toBe(true);
    expect(creative.state.requiredStart).toBe('xịn');
  });

  it('provides playable hints via USE_HINT and respects hint budget', () => {
    const rng = createDeterministicRng(333);
    let state = forceSeedWord(
      createInitialNoiTuState(twoHumans, { hintsPerPlayer: 1 }, rng),
      'hạnh phúc'
    );

    const hintRes = applyNoiTuAction(state, { type: 'USE_HINT', playerId: 'vinh' }, rng);
    expect(hintRes.ok).toBe(true);
    expect(hintRes.state.currentHint).not.toBeNull();
    expect(hintRes.state.players[0].hintsLeft).toBe(0);

    // Second hint rejected (0 hints left)
    const noHints = applyNoiTuAction(hintRes.state, { type: 'USE_HINT', playerId: 'vinh' }, rng);
    expect(noHints.ok).toBe(false);

    // Submitting the hinted word succeeds!
    const playHint = applyNoiTuAction(
      hintRes.state,
      { type: 'SUBMIT_WORD', playerId: 'vinh', word: hintRes.state.currentHint! },
      rng
    );
    expect(playHint.ok).toBe(true);
    expect(playHint.state.currentHint).toBeNull();
  });

  it('awards +50 dead-end bonus ("TỪ ĐỘC!") and auto-restarts a fresh chainable seed word', () => {
    const rng = createDeterministicRng(444);
    // Find a dictionary word whose 2nd syllable has 0 outgoing words (a genuine dead-end word!)
    const emptyUsed = new Set<string>();
    const deadEndWord = NOITU_DICTIONARY.find((w) => {
      const syl = getSyllables(w)!;
      return findNextValidWords(syl[1], emptyUsed).length === 0;
    });
    expect(deadEndWord).toBeDefined();

    const [deadFirst] = getSyllables(deadEndWord!)!;
    let state = createInitialNoiTuState(twoHumans, undefined, rng);
    state = {
      ...state,
      requiredStart: deadFirst,
      usedWords: [],
      chain: [],
    };

    const res = applyNoiTuAction(
      state,
      { type: 'SUBMIT_WORD', playerId: 'vinh', word: deadEndWord! },
      rng
    );
    expect(res.ok).toBe(true);
    expect(res.state.players[0].score).toBe(10 + NOITU_DEAD_END_BONUS);
    expect(res.state.lastBanner).toContain('TỪ ĐỘC');
    // Fresh seed word injected at end of chain with guaranteed follow-ups
    const tail = res.state.chain[res.state.chain.length - 1];
    expect(tail.isSeed).toBe(true);
    expect(findNextValidWords(res.state.requiredStart, new Set(res.state.usedWords)).length).toBeGreaterThan(0);
  });

  it('eliminates players via TIMEOUT_OR_SKIP lives deduction to game_over and preserves roundWins on REMATCH', () => {
    const rng = createDeterministicRng(555);
    let state = createInitialNoiTuState(twoHumans, { maxLives: 2 }, rng);

    // Vinh skips (lives 2 -> 1)
    state = applyNoiTuAction(state, { type: 'TIMEOUT_OR_SKIP', playerId: 'vinh' }, rng).state;
    expect(state.players[0].lives).toBe(1);
    expect(state.phase).toBe('playing');

    // Ly plays a valid word
    const lyWord = findNextValidWords(state.requiredStart, new Set(state.usedWords))[0];
    state = applyNoiTuAction(state, { type: 'SUBMIT_WORD', playerId: 'ly', word: lyWord }, rng).state;

    // Vinh skips again (lives 1 -> 0 -> eliminated -> Ly wins!)
    state = applyNoiTuAction(state, { type: 'TIMEOUT_OR_SKIP', playerId: 'vinh' }, rng).state;
    expect(state.players[0].eliminated).toBe(true);
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('ly');
    expect(state.roundWins.ly).toBe(1);

    // REMATCH resets lives & score while keeping roundWins
    const rematch = applyNoiTuAction(state, { type: 'REMATCH', playerId: 'vinh' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.players[0].lives).toBe(2);
    expect(rematch.state.players[0].eliminated).toBe(false);
    expect(rematch.state.roundWins.ly).toBe(1);
  });

  it('completes 15 full Bot-vs-Bot simulations cleanly across 2p/3p/4p with 0 stalls', () => {
    for (let g = 0; g < 15; g++) {
      const rng = createDeterministicRng(9000 + g * 131);
      const count = 2 + (g % 3); // 2, 3, 4 bots
      let state = createInitialNoiTuState(fourBots.slice(0, count), { maxLives: 3 }, rng);

      let steps = 0;
      while (state.phase !== 'game_over') {
        expect(steps).toBeLessThan(350);
        const action = getNextNoiTuBotAction(state);
        expect(action).not.toBeNull();

        const res = applyNoiTuAction(state, action!, rng);
        expect(res.ok, `Game #${g} step ${steps} failed: ${res.error}`).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.winnerId).not.toBeNull();
      expect(state.chain.length).toBeGreaterThanOrEqual(5);
    }
  });
});
