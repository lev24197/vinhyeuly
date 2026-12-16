import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WORD_SCRAMBLE_SETTINGS,
  WORD_SCRAMBLE_BASE_REWARD,
  WORD_SCRAMBLE_HINT_COST,
  WORD_SCRAMBLE_PACK_META,
  WORD_SCRAMBLE_PROMPT_PACKS,
  WORD_SCRAMBLE_WORDS,
  applyWordScrambleAction,
  createInitialWordScrambleState,
  getNextWordScrambleBotAction,
  getPendingWordScrambleBotPlayerId,
  normalizeVietnameseWord,
  scrambleLetters,
  type RngProvider,
  type WordScramblePlayerInput,
} from '../wordscramble/index.js';

function createSeededRng(seed = 1337): RngProvider {
  let s = seed >>> 0;
  let nowTick = 1_710_000_000_000;
  const nextFloat = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    nextFloat,
    now: () => {
      nowTick += 1000;
      return nowTick;
    },
  };
}

const HUMAN_COUPLE: WordScramblePlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Linh', avatarId: 'bunny', color: '#0284C7', isBot: false },
];

const HUMAN_VS_BOT: WordScramblePlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot1', name: 'Bot Mèo', avatarId: 'cat', color: '#0284C7', isBot: true },
];

const BOT_VS_BOT: WordScramblePlayerInput[] = [
  { id: 'bot1', name: 'Bot A', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Bot B', avatarId: 'bunny', color: '#0284C7', isBot: true },
];

function findHighUnicodeTofu(text: string): string[] {
  const bad: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f000 && cp <= 0x1f09f) || (cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa00) {
      bad.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return bad;
}

describe('wordscramble engine (Game #72 — Đảo Chữ Tiếng Việt)', () => {
  it('ships 140 unique Vietnamese words (35 per pack × 4) with clean lengths and strict zero tofu', () => {
    expect(WORD_SCRAMBLE_WORDS.length).toBe(140);

    const idSet = new Set<string>();
    const displaySet = new Set<string>();
    const packCounts: Record<string, number> = {
      love: 0,
      food: 0,
      travel: 0,
      daily: 0,
    };
    const tofuHits: string[] = [];

    for (const w of WORD_SCRAMBLE_WORDS) {
      expect(idSet.has(w.id)).toBe(false);
      idSet.add(w.id);

      const norm = normalizeVietnameseWord(w.display);
      expect(displaySet.has(norm)).toBe(false);
      displaySet.add(norm);

      expect(w.letters.length).toBeGreaterThanOrEqual(4);
      expect(w.letters.length).toBeLessThanOrEqual(10);
      expect(w.syllableLengths.reduce((acc, n) => acc + n, 0)).toBe(w.letters.length);
      expect(new Set(w.letters).size).toBeGreaterThanOrEqual(2);
      expect(w.hint.trim().length).toBeGreaterThan(8);
      expect(w.emoji.trim().length).toBeGreaterThan(0);

      packCounts[w.pack] = (packCounts[w.pack] ?? 0) + 1;

      for (const hit of findHighUnicodeTofu(`${w.display} ${w.hint} ${w.emoji}`)) {
        tofuHits.push(`${w.id}:${hit}`);
      }
    }

    for (const pack of WORD_SCRAMBLE_PROMPT_PACKS) {
      expect(packCounts[pack]).toBe(35);
    }

    for (const meta of Object.values(WORD_SCRAMBLE_PACK_META)) {
      for (const hit of findHighUnicodeTofu(`${meta.emoji} ${meta.label} ${meta.description}`)) {
        tofuHits.push(`meta_${meta.id}:${hit}`);
      }
    }

    expect(tofuHits).toEqual([]);
  });

  it('guarantees scrambleLetters never equals original while preserving the exact letter multiset', () => {
    const rng = createSeededRng(99);
    for (const w of WORD_SCRAMBLE_WORDS) {
      const scrambled = scrambleLetters(w.letters, rng);
      expect(scrambled.length).toBe(w.letters.length);
      expect(scrambled.join('')).not.toBe(w.letters.join(''));
      expect([...scrambled].sort().join('')).toBe([...w.letters].sort().join(''));
    }

    // Even with a degenerate constant-zero RNG, deterministic swap guarantees !== original
    const constantRng: RngProvider = {
      rollDie: () => 1,
      nextFloat: () => 0,
      now: () => 1000,
    };
    const forced = scrambleLetters(['P', 'H', 'Ở', 'B', 'Ò'], constantRng);
    expect(forced.join('')).not.toBe('PHỞBÒ');
  });

  it('scores SUBMIT_GUESS (+100đ + streak bonus), USE_HINT (-15đ), SKIP_WORD, wrong-turn guard, and CHANGE_PACK', () => {
    const rng = createSeededRng(505);
    let state = createInitialWordScrambleState(
      HUMAN_COUPLE,
      { totalRounds: 4, pack: 'food' },
      rng
    );

    expect(state.phase).toBe('playing');
    expect(state.currentRound).toBe(1);
    expect(state.currentTurnIndex).toBe(0);
    expect(state.currentWord.pack).toBe('food');
    expect(state.scrambledLetters.join('')).not.toBe(state.currentWord.letters.join(''));

    // Wrong-turn player rejected
    const wrongTurn = applyWordScrambleAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'p2', guess: state.currentWord.display },
      rng
    );
    expect(wrongTurn.ok).toBe(false);

    // Wrong guess keeps turn on P1 and increments wrongAttemptsThisRound
    let res = applyWordScrambleAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'p1', guess: 'ZZZZZ' },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.currentRound).toBe(1);
    expect(state.wrongAttemptsThisRound).toBe(1);

    // P1 uses 1 hint (score is 0, so pendingHintDebt becomes 15 and reveals index 0)
    res = applyWordScrambleAction(state, { type: 'USE_HINT', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.revealedIndices).toEqual([0]);
    expect(state.hintsUsedThisRound).toBe(1);
    expect(state.pendingHintDebt).toBe(WORD_SCRAMBLE_HINT_COST);

    // P1 submits accent-insensitive correct guess -> +85đ (100 - 15), advances to round 2 (P2)
    const accentFree = normalizeVietnameseWord(state.currentWord.display);
    res = applyWordScrambleAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'p1', guess: accentFree },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.scores.p1).toBe(WORD_SCRAMBLE_BASE_REWARD - WORD_SCRAMBLE_HINT_COST);
    expect(state.currentRound).toBe(2);
    expect(state.currentTurnIndex).toBe(1);

    // Round 2: P2 skips -> 0đ, advances to round 3 (P1)
    res = applyWordScrambleAction(state, { type: 'SKIP_WORD', playerId: 'p2' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.scores.p2).toBe(0);
    expect(state.players[1].skippedCount).toBe(1);
    expect(state.currentRound).toBe(3);
    expect(state.currentTurnIndex).toBe(0);

    // Round 3: P1 uses hint (score 85 -> 70 immediately!), then solves -> streak 2 (+120đ -> 190đ)
    state = applyWordScrambleAction(state, { type: 'USE_HINT', playerId: 'p1' }, rng).state;
    expect(state.scores.p1).toBe(70);
    state = applyWordScrambleAction(
      state,
      { type: 'SUBMIT_GUESS', playerId: 'p1', guess: state.currentWord.display },
      rng
    ).state;
    expect(state.scores.p1).toBe(70 + 120);
    expect(state.players[0].streak).toBe(2);
    expect(state.currentRound).toBe(4);

    // CHANGE_PACK switches to 'travel' cleanly
    const switched = applyWordScrambleAction(
      state,
      { type: 'CHANGE_PACK', playerId: 'p2', pack: 'travel' },
      rng
    );
    expect(switched.ok).toBe(true);
    expect(switched.state.pack).toBe('travel');
    expect(switched.state.currentWord.pack).toBe('travel');
    expect(switched.state.currentRound).toBe(1);
    expect(switched.state.scores.p1).toBe(0);
  });

  it('maintains strict O(1) getPendingWordScrambleBotPlayerId parity across Human-vs-Bot and full Bot-vs-Bot matches + REMATCH', () => {
    const rng = createSeededRng(2026);

    // Human-vs-Bot: Round 1 is Human's turn -> Bot MUST NOT steal turn!
    let hvb = createInitialWordScrambleState(
      HUMAN_VS_BOT,
      DEFAULT_WORD_SCRAMBLE_SETTINGS,
      rng
    );
    expect(getPendingWordScrambleBotPlayerId(hvb)).toBeNull();
    expect(getNextWordScrambleBotAction(hvb, rng)).toBeNull();

    // Human solves Round 1 -> Round 2 is Bot's turn -> pending bot is 'bot1'
    hvb = applyWordScrambleAction(
      hvb,
      { type: 'SUBMIT_GUESS', playerId: 'p1', guess: hvb.currentWord.display },
      rng
    ).state;
    expect(getPendingWordScrambleBotPlayerId(hvb)).toBe('bot1');
    const botAct = getNextWordScrambleBotAction(hvb, rng);
    expect(botAct?.playerId).toBe('bot1');

    // Full Bot-vs-Bot 8-round playthrough to game_over with exact O(1) parity every tick
    let bvb = createInitialWordScrambleState(
      BOT_VS_BOT,
      DEFAULT_WORD_SCRAMBLE_SETTINGS,
      rng
    );
    let steps = 0;
    while (bvb.phase !== 'game_over' && steps < 60) {
      const pendingId = getPendingWordScrambleBotPlayerId(bvb);
      const action = getNextWordScrambleBotAction(bvb, rng);
      expect(pendingId).toBeTruthy();
      expect(action).not.toBeNull();
      expect(action!.playerId).toBe(pendingId);

      const res = applyWordScrambleAction(bvb, action!, rng);
      expect(res.ok).toBe(true);
      bvb = res.state;
      steps += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.history.length).toBe(8);
    expect(new Set(bvb.history.map((h) => h.wordId)).size).toBe(8);
    expect(getPendingWordScrambleBotPlayerId(bvb)).toBeNull();
    expect(getNextWordScrambleBotAction(bvb, rng)).toBeNull();

    // REMATCH starts clean 8-round game preserving roundWins
    const totalWinsBefore = (bvb.roundWins.bot1 ?? 0) + (bvb.roundWins.bot2 ?? 0);
    expect(totalWinsBefore).toBeGreaterThanOrEqual(1);

    const rematched = applyWordScrambleAction(
      bvb,
      { type: 'REMATCH', playerId: 'bot1', pack: 'love' },
      rng
    );
    expect(rematched.ok).toBe(true);
    expect(rematched.state.phase).toBe('playing');
    expect(rematched.state.pack).toBe('love');
    expect(rematched.state.currentWord.pack).toBe('love');
    expect(rematched.state.currentRound).toBe(1);
    expect((rematched.state.roundWins.bot1 ?? 0) + (rematched.state.roundWins.bot2 ?? 0)).toBe(
      totalWinsBefore
    );
  });
});
