import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MATH_DUEL_SETTINGS,
  MATH_DUEL_QUESTION_COUNT,
  MATH_DUEL_SPEED_FINISH_BONUS,
  applyMathDuelAction,
  createInitialMathDuelState,
  generateMathQuestions,
  getNextMathDuelBotAction,
  getPendingMathDuelBotPlayerId,
  type MathDuelDifficulty,
} from '../mathduel/index.js';

function makeSeededRng(seed = 2026) {
  let s = seed >>> 0;
  let now = 1700000000000;
  return {
    nextFloat: () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    rollDie: () => 4,
    now: () => {
      now += 100;
      return now;
    },
  };
}

describe('Math Duel Engine & Bot AI', () => {
  it('generates 40 clean integer +, -, x, / questions with 4 strictly unique choices across all difficulties', () => {
    expect(DEFAULT_MATH_DUEL_SETTINGS).toEqual({ durationSec: 45, difficulty: 'normal' });

    const difficulties: MathDuelDifficulty[] = ['easy', 'normal', 'hard'];
    for (const diff of difficulties) {
      const qs = generateMathQuestions(diff, MATH_DUEL_QUESTION_COUNT, makeSeededRng(101));
      expect(qs).toHaveLength(40);

      for (const q of qs) {
        expect(Number.isInteger(q.answer)).toBe(true);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
        expect(q.expression.endsWith('= ?')).toBe(true);
      }

      // Deterministic check with same seed
      const qs2 = generateMathQuestions(diff, MATH_DUEL_QUESTION_COUNT, makeSeededRng(101));
      expect(qs2).toEqual(qs);
    }
  });

  it('awards +10 x combo for streaks, resets streak on wrong answer, and awards speed finish bonus', () => {
    const rng = makeSeededRng(7);
    let state = createInitialMathDuelState(
      [
        { id: 'p1', name: 'Ly', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'p2', name: 'Vinh', avatarId: 'bunny', color: '#0EA5E9', isBot: false },
      ],
      { durationSec: 45, difficulty: 'normal' },
      rng
    );

    // 3 consecutive correct answers -> +10, +20, +30 = 60
    for (let i = 0; i < 3; i += 1) {
      const q = state.questions[i];
      const res = applyMathDuelAction(
        state,
        { type: 'SUBMIT_ANSWER', playerId: 'p1', choice: q.answer, questionIndex: i },
        rng
      );
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.players[0].score).toBe(60);
    expect(state.players[0].correctCount).toBe(3);
    expect(state.players[0].streak).toBe(3);
    expect(state.players[0].maxStreak).toBe(3);

    // Wrong answer resets streak and keeps score
    const q3 = state.questions[3];
    const wrongChoice = q3.choices.find((c) => c !== q3.answer)!;
    let res = applyMathDuelAction(
      state,
      { type: 'SUBMIT_ANSWER', playerId: 'p1', choice: wrongChoice, questionIndex: 3 },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.players[0].streak).toBe(0);
    expect(state.players[0].wrongCount).toBe(1);
    expect(state.players[0].score).toBe(60);

    // Clear remaining 36 questions to verify speed finish bonus
    for (let i = 4; i < state.questions.length; i += 1) {
      const q = state.questions[i];
      res = applyMathDuelAction(
        state,
        { type: 'SUBMIT_ANSWER', playerId: 'p1', choice: q.answer },
        rng
      );
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.players[0].finished).toBe(true);
    expect(state.players[0].score).toBeGreaterThan(60 + MATH_DUEL_SPEED_FINISH_BONUS);
    expect(state.phase).toBe('playing'); // Waiting for P2

    // P2 finishes sprint -> game_over with P1 winning
    res = applyMathDuelAction(state, { type: 'FINISH_SPRINT', playerId: 'p2' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
  });

  it('handles CHANGE_DIFFICULTY and REMATCH cleanly', () => {
    const rng = makeSeededRng(33);
    let state = createInitialMathDuelState(
      [
        { id: 'p1', name: 'An', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'bot1', name: 'Bot', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { difficulty: 'easy' },
      rng
    );

    const firstExpr = state.questions[0].expression;
    let res = applyMathDuelAction(
      state,
      { type: 'CHANGE_DIFFICULTY', playerId: 'p1', difficulty: 'hard' },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.difficulty).toBe('hard');
    expect(state.questions[0].expression).not.toBe(firstExpr);
    expect(state.players[0].score).toBe(0);

    res = applyMathDuelAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.roundNumber).toBe(2);
    expect(res.state.phase).toBe('playing');
  });

  it('satisfies O(1) getPendingMathDuelBotPlayerId and completes a Bot-vs-Bot match cleanly', () => {
    const rng = makeSeededRng(88);
    // Human-vs-Bot while human is playing -> pending bot is null
    let hvb = createInitialMathDuelState(
      [
        { id: 'human', name: 'Ly', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'bot1', name: 'Bot', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { difficulty: 'normal' },
      rng
    );
    expect(getPendingMathDuelBotPlayerId(hvb)).toBeNull();
    expect(getNextMathDuelBotAction(hvb, rng)).toBeNull();

    // Once human finishes sprint -> pending bot becomes bot1 and finishes cleanly
    hvb = applyMathDuelAction(hvb, { type: 'FINISH_SPRINT', playerId: 'human' }, rng).state;
    expect(getPendingMathDuelBotPlayerId(hvb)).toBe('bot1');
    const finishAct = getNextMathDuelBotAction(hvb, rng);
    expect(finishAct?.type).toBe('FINISH_SPRINT');
    hvb = applyMathDuelAction(hvb, finishAct!, rng).state;
    expect(hvb.phase).toBe('game_over');

    // Pure Bot-vs-Bot match completes cleanly
    let bvb = createInitialMathDuelState(
      [
        { id: 'bot-a', name: 'Bot Hồng', avatarId: 'peach', color: '#F43F5E', isBot: true },
        { id: 'bot-b', name: 'Bot Xanh', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { difficulty: 'normal' },
      rng
    );
    let guard = 0;
    while (bvb.phase !== 'game_over' && guard < 100) {
      const act = getNextMathDuelBotAction(bvb, rng);
      expect(act).not.toBeNull();
      const applied = applyMathDuelAction(bvb, act!, rng);
      expect(applied.ok).toBe(true);
      bvb = applied.state;
      guard += 1;
    }
    expect(bvb.phase).toBe('game_over');
    expect(getPendingMathDuelBotPlayerId(bvb)).toBeNull();
  });
});
