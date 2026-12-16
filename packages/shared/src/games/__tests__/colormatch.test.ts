import { describe, expect, it } from 'vitest';
import {
  COLOR_MATCH_BASE_REWARD,
  COLOR_MATCH_PALETTE,
  COLOR_MATCH_STREAK_STEP,
  COLOR_MATCH_TRAP_PENALTY,
  DEFAULT_COLOR_MATCH_SETTINGS,
  applyColorMatchAction,
  createInitialColorMatchState,
  generateStroopCard,
  getDecoyColorId,
  getExpectedColorId,
  getNextColorMatchBotAction,
  getPendingColorMatchBotPlayerId,
  type ColorMatchPlayerInput,
  type RngProvider,
} from '../colormatch/index.js';

function createSeededRng(seed = 2026): RngProvider {
  let s = seed >>> 0;
  let nowTick = 1_720_000_000_000;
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

const HUMAN_COUPLE: ColorMatchPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Linh', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const HUMAN_VS_BOT: ColorMatchPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot1', name: 'Bot Sắc Màu', avatarId: 'cat', color: '#2563EB', isBot: true },
];

const BOT_VS_BOT: ColorMatchPlayerInput[] = [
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

describe('colormatch engine (Game #76 — Phản Xạ Sắc Màu Stroop)', () => {
  it('generates balanced ink & word Stroop cards with ~75% tricky mismatch rate and zero Unicode 12+/13+ tofu', () => {
    expect(COLOR_MATCH_PALETTE.length).toBe(6);

    const tofuHits: string[] = [];
    for (const item of COLOR_MATCH_PALETTE) {
      for (const hit of findHighUnicodeTofu(`${item.label} ${item.shortLabel} ${item.symbol}`)) {
        tofuHits.push(`${item.id}:${hit}`);
      }
    }
    expect(tofuHits).toEqual([]);

    const rng = createSeededRng(42);
    let trickyCount = 0;
    let inkRuleCount = 0;
    let wordRuleCount = 0;
    let prev = undefined;

    for (let i = 0; i < 200; i += 1) {
      const card = generateStroopCard(rng, prev);
      expect(card.isTricky).toBe(card.wordColorId !== card.inkColorId);
      if (card.isTricky) trickyCount += 1;
      if (card.rule === 'ink') {
        inkRuleCount += 1;
        expect(getExpectedColorId(card)).toBe(card.inkColorId);
        expect(getDecoyColorId(card)).toBe(card.wordColorId);
      } else {
        wordRuleCount += 1;
        expect(getExpectedColorId(card)).toBe(card.wordColorId);
        expect(getDecoyColorId(card)).toBe(card.inkColorId);
      }
      prev = card;
    }

    // ~75% incongruent mismatch & both ink/word rules well-represented
    expect(trickyCount).toBeGreaterThan(120);
    expect(trickyCount).toBeLessThan(180);
    expect(inkRuleCount).toBeGreaterThan(60);
    expect(wordRuleCount).toBeGreaterThan(60);
  });

  it('awards +100đ + streak bonus on right answer, applies -20đ trap penalty floored at 0, and enforces wrong-turn guard', () => {
    const rng = createSeededRng(77);
    let state = createInitialColorMatchState(HUMAN_COUPLE, { totalRounds: 6 }, rng);

    expect(state.phase).toBe('playing');
    expect(state.currentRound).toBe(1);
    expect(state.currentTurnIndex).toBe(0);

    // Wrong-turn player rejected
    const wrongTurn = applyColorMatchAction(
      state,
      { type: 'SUBMIT_COLOR', playerId: 'p2', colorId: 'red' },
      rng
    );
    expect(wrongTurn.ok).toBe(false);

    // Round 1 (P1): correct answer -> +100đ, streak 1, advances to Round 2 (P2)
    let expected = getExpectedColorId(state.currentCard);
    let res = applyColorMatchAction(
      state,
      { type: 'SUBMIT_COLOR', playerId: 'p1', colorId: expected },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.scores.p1).toBe(COLOR_MATCH_BASE_REWARD);
    expect(state.players[0].streak).toBe(1);
    expect(state.players[0].accuracyPct).toBe(100);
    expect(state.currentRound).toBe(2);
    expect(state.currentTurnIndex).toBe(1);

    // Round 2 (P2): wrong answer at 0đ -> floored cleanly at 0đ!
    expected = getExpectedColorId(state.currentCard);
    const wrongColor = expected === 'red' ? 'blue' : 'red';
    res = applyColorMatchAction(
      state,
      { type: 'SUBMIT_COLOR', playerId: 'p2', colorId: wrongColor },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.scores.p2).toBe(0);
    expect(state.players[1].wrongCount).toBe(1);
    expect(state.players[1].accuracyPct).toBe(0);
    expect(state.overallAccuracyPct).toBe(50);

    // Round 3 (P1): 2nd consecutive right answer -> +120đ (streak bonus +20đ) -> 220đ!
    expected = getExpectedColorId(state.currentCard);
    state = applyColorMatchAction(
      state,
      { type: 'SUBMIT_COLOR', playerId: 'p1', colorId: expected },
      rng
    ).state;
    expect(state.scores.p1).toBe(
      COLOR_MATCH_BASE_REWARD + COLOR_MATCH_BASE_REWARD + COLOR_MATCH_STREAK_STEP
    );
    expect(state.players[0].streak).toBe(2);

    // Round 4 (P2): correct -> +100đ (accuracy 50%)
    expected = getExpectedColorId(state.currentCard);
    state = applyColorMatchAction(
      state,
      { type: 'SUBMIT_COLOR', playerId: 'p2', colorId: expected },
      rng
    ).state;
    expect(state.scores.p2).toBe(100);
    expect(state.players[1].accuracyPct).toBe(50);

    // Round 5 (P1): wrong answer at 220đ -> drops by exact -20đ -> 200đ, streak resets!
    expected = getExpectedColorId(state.currentCard);
    const wrongForP1 = expected === 'green' ? 'purple' : 'green';
    state = applyColorMatchAction(
      state,
      { type: 'SUBMIT_COLOR', playerId: 'p1', colorId: wrongForP1 },
      rng
    ).state;
    expect(state.scores.p1).toBe(220 - COLOR_MATCH_TRAP_PENALTY);
    expect(state.players[0].streak).toBe(0);
    expect(state.players[0].bestStreak).toBe(2);
  });

  it('maintains strict O(1) getPendingColorMatchBotPlayerId parity across Human-vs-Bot and full 12-round Bot-vs-Bot matches + REMATCH', () => {
    const rng = createSeededRng(9001);

    // Human-vs-Bot: Round 1 is Human -> pending bot MUST be null!
    let hvb = createInitialColorMatchState(HUMAN_VS_BOT, DEFAULT_COLOR_MATCH_SETTINGS, rng);
    expect(hvb.totalRounds).toBe(12);
    expect(getPendingColorMatchBotPlayerId(hvb)).toBeNull();
    expect(getNextColorMatchBotAction(hvb, rng)).toBeNull();

    // Human acts -> Round 2 is Bot -> pending bot is 'bot1'
    hvb = applyColorMatchAction(
      hvb,
      { type: 'SUBMIT_COLOR', playerId: 'p1', colorId: getExpectedColorId(hvb.currentCard) },
      rng
    ).state;
    expect(getPendingColorMatchBotPlayerId(hvb)).toBe('bot1');
    const botAct = getNextColorMatchBotAction(hvb, rng);
    expect(botAct?.playerId).toBe('bot1');

    // Full 12-round Bot-vs-Bot match verifying exact O(1) parity every single round
    let bvb = createInitialColorMatchState(BOT_VS_BOT, DEFAULT_COLOR_MATCH_SETTINGS, rng);
    let ticks = 0;
    while (bvb.phase !== 'game_over' && ticks < 40) {
      const pendingId = getPendingColorMatchBotPlayerId(bvb);
      const action = getNextColorMatchBotAction(bvb, rng);
      expect(pendingId).toBeTruthy();
      expect(action).not.toBeNull();
      expect(action!.playerId).toBe(pendingId);

      const res = applyColorMatchAction(bvb, action!, rng);
      expect(res.ok).toBe(true);
      bvb = res.state;
      ticks += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.history.length).toBe(12);
    expect(getPendingColorMatchBotPlayerId(bvb)).toBeNull();
    expect(getNextColorMatchBotAction(bvb, rng)).toBeNull();

    // Verify all logs & winReason contain zero tofu emojis
    const allLogs = [bvb.statusText, bvb.lastEvent, bvb.winReason ?? '', ...bvb.logs.map((l) => `${l.emoji} ${l.message}`)].join(' ');
    expect(findHighUnicodeTofu(allLogs)).toEqual([]);

    // REMATCH preserves roundWins and restarts cleanly
    const prevTotalWins = (bvb.roundWins.bot1 ?? 0) + (bvb.roundWins.bot2 ?? 0);
    expect(prevTotalWins).toBeGreaterThanOrEqual(1);

    const rematched = applyColorMatchAction(
      bvb,
      { type: 'REMATCH', playerId: 'bot1' },
      rng
    );
    expect(rematched.ok).toBe(true);
    expect(rematched.state.phase).toBe('playing');
    expect(rematched.state.currentRound).toBe(1);
    expect(rematched.state.history.length).toBe(0);
    expect((rematched.state.roundWins.bot1 ?? 0) + (rematched.state.roundWins.bot2 ?? 0)).toBe(
      prevTotalWins
    );
  });

  it('rejects invalid colorId and post-game_over actions cleanly', () => {
    const rng = createSeededRng(321);
    let state = createInitialColorMatchState(BOT_VS_BOT, { totalRounds: 4 }, rng);

    const badColor = applyColorMatchAction(
      state,
      { type: 'SUBMIT_COLOR', playerId: 'bot1', colorId: 'magenta' as never },
      rng
    );
    expect(badColor.ok).toBe(false);

    while (state.phase !== 'game_over') {
      const act = getNextColorMatchBotAction(state, rng)!;
      state = applyColorMatchAction(state, act, rng).state;
    }

    const postEnd = applyColorMatchAction(
      state,
      { type: 'SUBMIT_COLOR', playerId: 'bot1', colorId: 'red' },
      rng
    );
    expect(postEnd.ok).toBe(false);
  });
});
