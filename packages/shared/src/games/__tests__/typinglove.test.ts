import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TYPING_LOVE_SETTINGS,
  TYPING_LOVE_BASE_REWARD,
  TYPING_LOVE_PACK_META,
  TYPING_LOVE_PROMPT_PACKS,
  TYPING_LOVE_QUOTES,
  applyTypingLoveAction,
  computeTypingLoveAccuracy,
  computeTypingLoveWpm,
  createInitialTypingLoveState,
  getNextTypingLoveBotAction,
  getPendingTypingLoveBotPlayerId,
  normalizeTypingToken,
  scrambleWordChips,
  type RngProvider,
  type TypingLovePlayerInput,
} from '../typinglove/index.js';

function createSeededRng(seed = 8080): RngProvider {
  let s = seed >>> 0;
  let nowTick = 1_730_000_000_000;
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

const HUMAN_COUPLE: TypingLovePlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Linh', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const HUMAN_VS_BOT: TypingLovePlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot1', name: 'Thi Sĩ Bot', avatarId: 'cat', color: '#2563EB', isBot: true },
];

const BOT_VS_BOT: TypingLovePlayerInput[] = [
  { id: 'bot1', name: 'Bot A', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Bot B', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

function findHighUnicodeTofu(text: string): string[] {
  const bad: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa70) {
      bad.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return bad;
}

describe('typinglove engine (Game #80 — Đua Gõ Thơ Tình)', () => {
  it('ships 120 unique curated Vietnamese quotes (30 per pack × 4, 5–10 words) with zero Unicode 12+/13+ tofu', () => {
    expect(TYPING_LOVE_QUOTES.length).toBe(120);

    const idSet = new Set<string>();
    const textSet = new Set<string>();
    const packCounts: Record<string, number> = {
      sweet: 0,
      funny: 0,
      poem: 0,
      wishes: 0,
    };
    const tofuHits: string[] = [];

    for (const q of TYPING_LOVE_QUOTES) {
      expect(idSet.has(q.id)).toBe(false);
      idSet.add(q.id);

      const normText = q.text.trim().toLowerCase();
      expect(textSet.has(normText)).toBe(false);
      textSet.add(normText);

      expect(q.words.length).toBeGreaterThanOrEqual(5);
      expect(q.words.length).toBeLessThanOrEqual(10);
      expect(new Set(q.words).size).toBeGreaterThanOrEqual(2);
      expect(q.emoji.trim().length).toBeGreaterThan(0);

      packCounts[q.pack] = (packCounts[q.pack] ?? 0) + 1;

      for (const hit of findHighUnicodeTofu(`${q.text} ${q.emoji}`)) {
        tofuHits.push(`${q.id}:${hit}`);
      }
    }

    for (const pack of TYPING_LOVE_PROMPT_PACKS) {
      expect(packCounts[pack]).toBe(30);
    }

    for (const meta of Object.values(TYPING_LOVE_PACK_META)) {
      for (const hit of findHighUnicodeTofu(`${meta.emoji} ${meta.label} ${meta.description}`)) {
        tofuHits.push(`meta_${meta.id}:${hit}`);
      }
    }

    expect(tofuHits).toEqual([]);
    expect(normalizeTypingToken('Đà Lạt!')).toBe('dalat');
  });

  it('guarantees scrambleWordChips order NEVER equals original while preserving the exact word multiset', () => {
    const rng = createSeededRng(42);
    for (const q of TYPING_LOVE_QUOTES) {
      const scrambled = scrambleWordChips(q.words, rng);
      expect(scrambled.length).toBe(q.words.length);
      expect(scrambled.join('|')).not.toBe(q.words.join('|'));
      expect([...scrambled].sort().join('|')).toBe([...q.words].sort().join('|'));
    }

    const constantRng: RngProvider = {
      rollDie: () => 1,
      nextFloat: () => 0,
      now: () => 1000,
    };
    const forced = scrambleWordChips(['Gặp', 'được', 'em', 'là', 'nhất'], constantRng);
    expect(forced.join('|')).not.toBe('Gặp|được|em|là|nhất');
  });

  it('scores COMPLETE_QUOTE (WPM speed bonus + streak bonus - mistake penalty), enforces wrong-turn guard, SKIP_QUOTE, and CHANGE_PACK', () => {
    const rng = createSeededRng(555);
    let state = createInitialTypingLoveState(
      HUMAN_COUPLE,
      { totalRounds: 5, pack: 'sweet' },
      rng
    );

    expect(state.phase).toBe('playing');
    expect(state.currentRound).toBe(1);
    expect(state.currentTurnIndex).toBe(0);
    expect(state.currentQuote.pack).toBe('sweet');
    expect(state.scrambledWords.join('|')).not.toBe(state.currentQuote.words.join('|'));

    // Wrong-turn guard
    const wrongTurn = applyTypingLoveAction(
      state,
      { type: 'COMPLETE_QUOTE', playerId: 'p2', elapsedMs: 5000, mistakes: 0 },
      rng
    );
    expect(wrongTurn.ok).toBe(false);

    // Round 1 (P1): fast clean completion -> base 120 + speed bonus > 120!
    const wordsR1 = state.currentQuote.words.length;
    const expectedWpm = computeTypingLoveWpm(wordsR1, 6000);
    const expectedAcc = computeTypingLoveAccuracy(wordsR1, 0);
    let res = applyTypingLoveAction(
      state,
      { type: 'COMPLETE_QUOTE', playerId: 'p1', elapsedMs: 6000, mistakes: 0 },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.scores.p1).toBeGreaterThan(TYPING_LOVE_BASE_REWARD);
    expect(state.players[0].avgWpm).toBe(expectedWpm);
    expect(state.players[0].accuracyPct).toBe(expectedAcc);
    expect(state.players[0].streak).toBe(1);
    expect(state.currentRound).toBe(2);
    expect(state.currentTurnIndex).toBe(1);

    // Round 2 (P2): skips -> 0đ, streak 0, advances to Round 3 (P1)
    res = applyTypingLoveAction(state, { type: 'SKIP_QUOTE', playerId: 'p2' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.scores.p2).toBe(0);
    expect(state.players[1].skippedCount).toBe(1);
    expect(state.currentRound).toBe(3);
    expect(state.currentTurnIndex).toBe(0);

    // Round 3 (P1): 2nd consecutive solve builds streak 2 + awards streak bonus
    const prevP1 = state.scores.p1;
    state = applyTypingLoveAction(
      state,
      { type: 'COMPLETE_QUOTE', playerId: 'p1', elapsedMs: 7000, mistakes: 1 },
      rng
    ).state;
    expect(state.scores.p1).toBeGreaterThan(prevP1);
    expect(state.players[0].streak).toBe(2);
    expect(state.players[0].bestStreak).toBe(2);

    // CHANGE_PACK switches to 'poem' cleanly
    const switched = applyTypingLoveAction(
      state,
      { type: 'CHANGE_PACK', playerId: 'p2', pack: 'poem' },
      rng
    );
    expect(switched.ok).toBe(true);
    expect(switched.state.pack).toBe('poem');
    expect(switched.state.currentQuote.pack).toBe('poem');
    expect(switched.state.currentRound).toBe(1);
    expect(switched.state.scores.p1).toBe(0);
  });

  it('maintains strict O(1) getPendingTypingLoveBotPlayerId parity across Human-vs-Bot and full 5-round Bot-vs-Bot matches + REMATCH', () => {
    const rng = createSeededRng(2026);

    // Human-vs-Bot: Round 1 is Human -> pending bot MUST be null
    let hvb = createInitialTypingLoveState(HUMAN_VS_BOT, DEFAULT_TYPING_LOVE_SETTINGS, rng);
    expect(hvb.totalRounds).toBe(5);
    expect(getPendingTypingLoveBotPlayerId(hvb)).toBeNull();
    expect(getNextTypingLoveBotAction(hvb, rng)).toBeNull();

    // Human completes Round 1 -> Round 2 is Bot -> pending bot is 'bot1'
    hvb = applyTypingLoveAction(
      hvb,
      { type: 'COMPLETE_QUOTE', playerId: 'p1', elapsedMs: 6500, mistakes: 0 },
      rng
    ).state;
    expect(getPendingTypingLoveBotPlayerId(hvb)).toBe('bot1');
    const botAct = getNextTypingLoveBotAction(hvb, rng);
    expect(botAct?.playerId).toBe('bot1');

    // Full 5-round Bot-vs-Bot match verifying strict O(1) parity every round
    let bvb = createInitialTypingLoveState(BOT_VS_BOT, DEFAULT_TYPING_LOVE_SETTINGS, rng);
    let ticks = 0;
    while (bvb.phase !== 'game_over' && ticks < 25) {
      const pendingId = getPendingTypingLoveBotPlayerId(bvb);
      const action = getNextTypingLoveBotAction(bvb, rng);
      expect(pendingId).toBeTruthy();
      expect(action).not.toBeNull();
      expect(action!.playerId).toBe(pendingId);

      const res = applyTypingLoveAction(bvb, action!, rng);
      expect(res.ok).toBe(true);
      bvb = res.state;
      ticks += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.history.length).toBe(5);
    expect(new Set(bvb.history.map((h) => h.quoteId)).size).toBe(5);
    expect(getPendingTypingLoveBotPlayerId(bvb)).toBeNull();
    expect(getNextTypingLoveBotAction(bvb, rng)).toBeNull();

    // REMATCH preserves roundWins and resets match
    const winsBefore = (bvb.roundWins.bot1 ?? 0) + (bvb.roundWins.bot2 ?? 0);
    expect(winsBefore).toBeGreaterThanOrEqual(1);

    const rematched = applyTypingLoveAction(
      bvb,
      { type: 'REMATCH', playerId: 'bot1', pack: 'wishes' },
      rng
    );
    expect(rematched.ok).toBe(true);
    expect(rematched.state.phase).toBe('playing');
    expect(rematched.state.pack).toBe('wishes');
    expect(rematched.state.currentQuote.pack).toBe('wishes');
    expect(rematched.state.currentRound).toBe(1);
    expect((rematched.state.roundWins.bot1 ?? 0) + (rematched.state.roundWins.bot2 ?? 0)).toBe(
      winsBefore
    );
  });
});
