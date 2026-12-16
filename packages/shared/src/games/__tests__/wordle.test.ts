import { describe, expect, it } from 'vitest';
import {
  WORDLE_CATEGORIES,
  WORDLE_WORD_BANK,
  applyWordleAction,
  createInitialWordleState,
  evaluateWordleGuess,
  filterWordleCandidates,
  getNextWordleBotAction,
  getPendingWordleBotPlayerId,
  normalizeWordleInput,
  type RngProvider,
} from '../wordle/index.js';

function createSeededRng(seedStart: number): RngProvider {
  let seed = seedStart >>> 0;
  let nowMs = 1_720_000_000_000;
  const nextU32 = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };
  return {
    rollDie: () => (nextU32() % 6) + 1,
    nextFloat: () => nextU32() / 4294967296,
    now: () => {
      nowMs += 250;
      return nowMs;
    },
  };
}

const HUMAN_VS_BOT = [
  { id: 'p1', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot_1', name: 'Ly AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

const BOT_VS_BOT = [
  { id: 'bot_a', name: 'Gấu AI', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot_b', name: 'Thỏ AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

describe('Đoán Từ 5 Chữ Wordle Đôi (wordle) engine', () => {
  it('provides 160+ unique exact-5-letter Vietnamese words matching accented displays with zero tofu emojis', () => {
    expect(WORDLE_CATEGORIES).toHaveLength(4);
    expect(WORDLE_WORD_BANK.length).toBeGreaterThanOrEqual(160);

    const seen = new Set<string>();
    const perCategory: Record<string, number> = {};

    for (const entry of WORDLE_WORD_BANK) {
      expect(entry.word).toMatch(/^[A-Z]{5}$/);
      expect(normalizeWordleInput(entry.display)).toBe(entry.word);
      expect(entry.hint.trim().length).toBeGreaterThanOrEqual(10);
      expect(seen.has(entry.word)).toBe(false);
      seen.add(entry.word);
      perCategory[entry.category] = (perCategory[entry.category] ?? 0) + 1;

      const allText = `${entry.display} ${entry.hint} ${entry.category}`;
      for (const ch of allText) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa70).toBe(false);
      }
    }

    for (const cat of WORDLE_CATEGORIES) {
      expect(perCategory[cat]).toBeGreaterThanOrEqual(38);
    }
  });

  it('evaluates Wordle guesses with exact duplicate-letter greens-first semantics', () => {
    // Exact match
    expect(evaluateWordleGuess('TRANG', 'TRANG')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);

    // Accented Vietnamese input normalized smoothly
    expect(evaluateWordleGuess('Trăng', 'TRANG')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);

    // Duplicate letter in guess when secret only has 1 'N' (at index 3 of TRANG):
    // N at index 3 is green ('correct'), so extra N at index 0 MUST be 'absent' (NOT yellow)!
    expect(evaluateWordleGuess('NXXNX', 'TRANG')).toEqual([
      'absent',
      'absent',
      'absent',
      'correct',
      'absent',
    ]);

    // Duplicate letter in guess when secret has 1 'A' (at index 2 of TRANG):
    // First 'A' at index 0 -> 'present', second 'A' at index 1 -> 'absent'
    expect(evaluateWordleGuess('AAXXX', 'TRANG')).toEqual([
      'present',
      'absent',
      'absent',
      'absent',
      'absent',
    ]);

    // Secret 'NHANH' has two 'N's (0, 3) and two 'H's (1, 4):
    // Guess 'NNNXX' -> index 0 correct, index 1 present (matches index 3), index 2 absent!
    expect(evaluateWordleGuess('NNNXX', 'NHANH')).toEqual([
      'correct',
      'present',
      'absent',
      'absent',
      'absent',
    ]);
  });

  it('supports USE_HINT, BO3 round_over -> NEXT_ROUND -> game_over, and REMATCH', () => {
    const rng = createSeededRng(101);
    let state = createInitialWordleState(HUMAN_VS_BOT, { targetWins: 2, maxGuesses: 6 }, rng);

    // Initial Human-vs-Bot: bot waits for human's first guess
    expect(getPendingWordleBotPlayerId(state)).toBeNull();
    expect(getNextWordleBotAction(state, rng)).toBeNull();

    // Reject 4-letter guess
    const shortRes = applyWordleAction(state, { type: 'SUBMIT_GUESS', playerId: 'p1', guess: 'ABCD' }, rng);
    expect(shortRes.ok).toBe(false);

    // Unlock hint
    const hintRes = applyWordleAction(state, { type: 'USE_HINT', playerId: 'p1' }, rng);
    expect(hintRes.ok).toBe(true);
    if (!hintRes.ok) return;
    state = hintRes.state;
    expect(state.players[0].usedHint).toBe(true);

    // Human guesses a wrong word -> now Bot becomes pending for move-for-move race!
    const wrongWord = state.secretEntry.word === 'TRANG' ? 'CHUOI' : 'TRANG';
    const g1 = applyWordleAction(state, { type: 'SUBMIT_GUESS', playerId: 'p1', guess: wrongWord }, rng);
    expect(g1.ok).toBe(true);
    if (!g1.ok) return;
    state = g1.state;
    expect(getPendingWordleBotPlayerId(state)).toBe('bot_1');

    // Human solves Round 1 directly -> round_over (wins=1)
    const solve1 = applyWordleAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'p1', guess: state.secretEntry.display },
      rng
    );
    expect(solve1.ok).toBe(true);
    if (!solve1.ok) return;
    state = solve1.state;
    expect(state.phase).toBe('round_over');
    expect(state.roundWinnerId).toBe('p1');
    expect(state.players[0].wins).toBe(1);
    expect(state.players[0].score).toBeGreaterThan(0);
    // Human in room -> Bot does not auto-skip round_over
    expect(getPendingWordleBotPlayerId(state)).toBeNull();

    // Advance to Round 2
    const nextRes = applyWordleAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(nextRes.ok).toBe(true);
    if (!nextRes.ok) return;
    state = nextRes.state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);
    expect(state.usedWords.length).toBe(2);
    expect(state.usedWords[0]).not.toBe(state.usedWords[1]);

    // Human solves Round 2 -> BO3 game_over!
    const solve2 = applyWordleAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'p1', guess: state.secretEntry.word },
      rng
    );
    expect(solve2.ok).toBe(true);
    if (!solve2.ok) return;
    state = solve2.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');

    // Rematch resets everything cleanly
    const rem = applyWordleAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rem.ok).toBe(true);
    if (!rem.ok) return;
    expect(rem.state.phase).toBe('playing');
    expect(rem.state.roundNumber).toBe(1);
    expect(rem.state.players.every((p) => p.wins === 0 && p.score === 0)).toBe(true);
  });

  it('filters candidates cleanly and completes full Bot-vs-Bot BO3 match without stalling', () => {
    const rng = createSeededRng(2026);
    let state = createInitialWordleState(BOT_VS_BOT, { targetWins: 2, maxGuesses: 6 }, rng);

    // Quick sanity on filterWordleCandidates
    const sampleStates = evaluateWordleGuess('TRANG', 'CHUOI');
    const filtered = filterWordleCandidates([
      { guess: 'TRANG', states: sampleStates, timestamp: 0 },
    ]);
    expect(filtered.some((w) => w.word === 'CHUOI')).toBe(true);
    expect(filtered.every((w) => !w.word.includes('T') && !w.word.includes('R'))).toBe(true);

    let steps = 0;
    while (state.phase !== 'game_over' && steps < 80) {
      const pending = getPendingWordleBotPlayerId(state);
      const action = getNextWordleBotAction(state, rng);
      expect(pending).toBe(action?.playerId ?? null);
      expect(action).not.toBeNull();
      const res = applyWordleAction(state, action!, rng);
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
      steps += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
    expect(getPendingWordleBotPlayerId(state)).toBeNull();
  });
});
