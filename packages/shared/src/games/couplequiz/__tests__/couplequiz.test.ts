import { describe, expect, it } from 'vitest';
import {
  COUPLE_QUIZ_CATEGORIES,
  COUPLE_QUIZ_QUESTIONS,
  DEFAULT_COUPLE_QUIZ_SETTINGS,
  applyCoupleQuizAction,
  createInitialCoupleQuizState,
  getCoupleSyncRank,
  getNextCoupleQuizBotAction,
  type CoupleQuizRng,
} from '../index.js';

function createDeterministicRng(initialSeed = 424242): CoupleQuizRng {
  let seed = initialSeed >>> 0;
  let now = 1_700_000_000_000;
  return {
    nextFloat: () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    now: () => {
      now += 100;
      return now;
    },
  };
}

const couplePlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

describe('Couple Sync Quiz — Question Bank & Ranks', () => {
  it('has 140 unique Vietnamese couple questions across all 4 categories (35 each) with strict zero tofu emojis', () => {
    expect(COUPLE_QUIZ_CATEGORIES).toEqual([
      'Ăn uống & Hẹn hò',
      'Thói quen & Tính cách',
      'Du lịch & Ước mơ',
      'Tình huống vui nhộn',
    ]);
    expect(COUPLE_QUIZ_QUESTIONS.length).toBe(140);

    const idSet = new Set<string>();
    const promptSet = new Set<string>();
    const perCategory = new Map<string, number>();

    for (const q of COUPLE_QUIZ_QUESTIONS) {
      expect(q.prompt.trim().length).toBeGreaterThan(5);
      expect(q.options).toHaveLength(4);
      q.options.forEach((opt) => expect(opt.trim().length).toBeGreaterThan(0));
      const allText = `${q.emoji} ${q.prompt} ${q.options.join(' ')}`;
      for (const ch of allText) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f000 && cp <= 0x1f09f).toBe(false);
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa00).toBe(false);
      }
      idSet.add(q.id);
      promptSet.add(q.prompt.trim().toLowerCase());
      perCategory.set(q.category, (perCategory.get(q.category) ?? 0) + 1);
    }

    expect(idSet.size).toBe(COUPLE_QUIZ_QUESTIONS.length);
    expect(promptSet.size).toBe(COUPLE_QUIZ_QUESTIONS.length);
    for (const cat of COUPLE_QUIZ_CATEGORIES) {
      expect(perCategory.get(cat) ?? 0).toBe(35);
    }
  });

  it('assigns romantic sync rank titles across all percentage bands', () => {
    expect(getCoupleSyncRank(100).title).toContain('Trời Sinh Một Cặp');
    expect(getCoupleSyncRank(90).title).toContain('Trời Sinh Một Cặp');
    expect(getCoupleSyncRank(80).title).toContain('Tâm Đầu Ý Hợp');
    expect(getCoupleSyncRank(70).title).toContain('Tâm Đầu Ý Hợp');
    expect(getCoupleSyncRank(60).title).toContain('Càng Cãi Càng Thương');
    expect(getCoupleSyncRank(50).title).toContain('Càng Cãi Càng Thương');
    expect(getCoupleSyncRank(40).title).toContain('Trái Dấu Hút Nhau');
    expect(getCoupleSyncRank(0).title).toContain('Trái Dấu Hút Nhau');
  });
});

describe('Couple Sync Quiz — Engine, Scoring, Custom Questions & Bot AI', () => {
  it('locks in answers secretly before revealing once all players submit', () => {
    const rng = createDeterministicRng();
    const initial = createInitialCoupleQuizState(couplePlayers, undefined, rng);

    expect(initial.phase).toBe('answering');
    expect(initial.settings).toEqual(DEFAULT_COUPLE_QUIZ_SETTINGS);
    expect(initial.questions).toHaveLength(10);

    // Vinh submits -> stays in 'answering', lockedPlayerIds = ['vinh']
    const r1 = applyCoupleQuizAction(
      initial,
      { type: 'SUBMIT_ANSWER', playerId: 'vinh', optionIndex: 2 },
      rng
    );
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('answering');
    expect(r1.state.lockedPlayerIds).toEqual(['vinh']);

    // Duplicate submission by Vinh rejected
    const dup = applyCoupleQuizAction(
      r1.state,
      { type: 'SUBMIT_ANSWER', playerId: 'vinh', optionIndex: 1 },
      rng
    );
    expect(dup.ok).toBe(false);

    // Ly submits same option -> auto transitions to 'reveal' with match!
    const r2 = applyCoupleQuizAction(
      r1.state,
      { type: 'SUBMIT_ANSWER', playerId: 'ly', optionIndex: 2 },
      rng
    );
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('reveal');
    expect(r2.state.lastMatched).toBe(true);
    expect(r2.state.matchedCount).toBe(1);
    expect(r2.state.syncStreak).toBe(1);
    expect(r2.state.lastPointsEarned).toBe(100);
    expect(r2.state.lastVerdict).toContain('TÂM ĐẦU Ý HỢP');
    expect(r2.state.syncPercent).toBe(100);
  });

  it('tracks streak bonus on consecutive matches and resets streak on mismatch', () => {
    const rng = createDeterministicRng();
    let state = createInitialCoupleQuizState(couplePlayers, { totalQuestions: 4 }, rng);

    // Q1: Match -> streak 1, +100
    state = applyCoupleQuizAction(state, { type: 'SUBMIT_ANSWER', playerId: 'vinh', optionIndex: 0 }, rng).state;
    state = applyCoupleQuizAction(state, { type: 'SUBMIT_ANSWER', playerId: 'ly', optionIndex: 0 }, rng).state;
    expect(state.syncStreak).toBe(1);
    expect(state.lastPointsEarned).toBe(100);

    state = applyCoupleQuizAction(state, { type: 'NEXT_QUESTION', playerId: 'vinh' }, rng).state;

    // Q2: Match -> streak 2, +125
    state = applyCoupleQuizAction(state, { type: 'SUBMIT_ANSWER', playerId: 'vinh', optionIndex: 1 }, rng).state;
    state = applyCoupleQuizAction(state, { type: 'SUBMIT_ANSWER', playerId: 'ly', optionIndex: 1 }, rng).state;
    expect(state.syncStreak).toBe(2);
    expect(state.lastPointsEarned).toBe(125);
    expect(state.teamSyncScore).toBe(225);

    state = applyCoupleQuizAction(state, { type: 'NEXT_QUESTION', playerId: 'ly' }, rng).state;

    // Q3: Mismatch -> streak 0, +0, verdict LỆCH PHA
    state = applyCoupleQuizAction(state, { type: 'SUBMIT_ANSWER', playerId: 'vinh', optionIndex: 0 }, rng).state;
    state = applyCoupleQuizAction(state, { type: 'SUBMIT_ANSWER', playerId: 'ly', optionIndex: 3 }, rng).state;
    expect(state.lastMatched).toBe(false);
    expect(state.syncStreak).toBe(0);
    expect(state.bestStreak).toBe(2);
    expect(state.lastPointsEarned).toBe(0);
    expect(state.lastVerdict).toContain('LỆCH PHA');
    expect(state.syncPercent).toBe(67); // 2/3
  });

  it('allows inserting a custom inside-joke question right after the current question', () => {
    const rng = createDeterministicRng();
    let state = createInitialCoupleQuizState(couplePlayers, { totalQuestions: 5 }, rng);

    // Invalid empty option rejected
    const bad = applyCoupleQuizAction(
      state,
      {
        type: 'ADD_CUSTOM_QUESTION',
        playerId: 'vinh',
        prompt: 'Quán ruột của hai đứa?',
        options: ['A', 'B', '', 'D'],
      },
      rng
    );
    expect(bad.ok).toBe(false);

    // Valid custom question inserted at index 1
    const added = applyCoupleQuizAction(
      state,
      {
        type: 'ADD_CUSTOM_QUESTION',
        playerId: 'vinh',
        prompt: 'Lần đầu gặp nhau Vinh mặc áo màu gì?',
        options: ['Trắng', 'Đen', 'Xanh dương', 'Be'],
      },
      rng
    );
    expect(added.ok).toBe(true);
    expect(added.state.questions).toHaveLength(6);
    expect(added.state.questions[1].prompt).toBe('Lần đầu gặp nhau Vinh mặc áo màu gì?');
    expect(added.state.questions[1].category).toBe('Câu hỏi tự tạo');
    expect(added.state.questions[1].customBy).toBe('Vinh');
  });

  it('plays a full 10-question game to game_over with exact syncPercent and deals fresh questions on REMATCH', () => {
    const rng = createDeterministicRng(777);
    let state = createInitialCoupleQuizState(couplePlayers, { totalQuestions: 10 }, rng);
    const firstRoundIds = new Set(state.questions.map((q) => q.id));

    // Match 8 out of 10 questions -> 80% ("💕 Tâm Đầu Ý Hợp")
    for (let i = 0; i < 10; i++) {
      const vinhChoice = (i % 4) as 0 | 1 | 2 | 3;
      const lyChoice = i < 8 ? vinhChoice : (((vinhChoice + 1) % 4) as 0 | 1 | 2 | 3);

      state = applyCoupleQuizAction(
        state,
        { type: 'SUBMIT_ANSWER', playerId: 'vinh', optionIndex: vinhChoice },
        rng
      ).state;
      state = applyCoupleQuizAction(
        state,
        { type: 'SUBMIT_ANSWER', playerId: 'ly', optionIndex: lyChoice },
        rng
      ).state;
      expect(state.phase).toBe('reveal');

      state = applyCoupleQuizAction(state, { type: 'NEXT_QUESTION', playerId: 'vinh' }, rng).state;
    }

    expect(state.phase).toBe('game_over');
    expect(state.matchedCount).toBe(8);
    expect(state.syncPercent).toBe(80);
    expect(state.rankTitle).toContain('Tâm Đầu Ý Hợp');
    expect(state.history).toHaveLength(10);

    // Rematch deals 10 completely fresh unplayed questions and resets counters
    const rematch = applyCoupleQuizAction(state, { type: 'REMATCH', playerId: 'ly' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('answering');
    expect(rematch.state.currentIndex).toBe(0);
    expect(rematch.state.matchedCount).toBe(0);
    expect(rematch.state.teamSyncScore).toBe(0);
    expect(rematch.state.questions).toHaveLength(10);

    // Zero overlap with first round's 10 questions (since 68 questions exist!)
    const overlap = rematch.state.questions.filter((q) => firstRoundIds.has(q.id));
    expect(overlap).toHaveLength(0);
  });

  it('Bot AI automatically answers during answering phase without stalling', () => {
    const rng = createDeterministicRng(999);
    const withBot = [
      { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
      { id: 'bot1', name: 'Bé Mèo', avatarId: 'cat', color: '#2563EB', isBot: true },
    ];
    let state = createInitialCoupleQuizState(withBot, { totalQuestions: 6 }, rng);

    let matches = 0;
    let mismatches = 0;

    for (let i = 0; i < 6; i++) {
      // Human submits
      state = applyCoupleQuizAction(
        state,
        { type: 'SUBMIT_ANSWER', playerId: 'vinh', optionIndex: (i % 4) as 0 | 1 | 2 | 3 },
        rng
      ).state;
      expect(state.phase).toBe('answering');

      // Bot auto-answers
      const botAction = getNextCoupleQuizBotAction(state);
      expect(botAction).not.toBeNull();
      expect(botAction?.type).toBe('SUBMIT_ANSWER');
      expect(botAction?.playerId).toBe('bot1');

      state = applyCoupleQuizAction(state, botAction!, rng).state;
      expect(state.phase).toBe('reveal');
      if (state.lastMatched) matches++;
      else mismatches++;

      // Bot returns null in 'reveal'
      expect(getNextCoupleQuizBotAction(state)).toBeNull();

      state = applyCoupleQuizAction(state, { type: 'NEXT_QUESTION', playerId: 'vinh' }, rng).state;
    }

    expect(state.phase).toBe('game_over');
    expect(matches + mismatches).toBe(6);
    expect(getNextCoupleQuizBotAction(state)).toBeNull();
  });
});
