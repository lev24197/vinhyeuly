import { describe, expect, it } from 'vitest';
import {
  RHYTHM_SONGS,
  applyRhythmTapAction,
  computeRhythmGrade,
  computeRhythmHitPoints,
  createInitialRhythmTapState,
  generateSongNotes,
  getNextRhythmTapBotAction,
  getPendingRhythmTapBotPlayerId,
  type RhythmSongId,
  type RngProvider,
} from '../rhythmtap/index.js';

function createSeededRng(seedStart: number): RngProvider {
  let seed = seedStart >>> 0;
  let nowMs = 1_710_000_000_000;
  const nextU32 = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };
  return {
    rollDie: () => (nextU32() % 6) + 1,
    nextFloat: () => nextU32() / 4294967296,
    now: () => {
      nowMs += 300;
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

describe('Giai Điệu Đôi Ta (rhythmtap) engine', () => {
  it('generates 3 deterministic musical charts (28, 38, 48 notes) with zero tofu emojis', () => {
    expect(RHYTHM_SONGS.length).toBe(3);

    const expectedCounts: Record<RhythmSongId, number> = {
      sakura_waltz: 28,
      starlight_dream: 38,
      heartbeat_rush: 48,
    };

    for (const song of RHYTHM_SONGS) {
      const notes = generateSongNotes(song.id);
      expect(notes.length).toBe(expectedCounts[song.id]);
      expect(song.noteCount).toBe(expectedCounts[song.id]);
      expect(song.durationMs).toBeGreaterThan(notes[notes.length - 1].timeMs);

      let prevTime = 0;
      for (const note of notes) {
        expect(note.lane).toBeGreaterThanOrEqual(0);
        expect(note.lane).toBeLessThanOrEqual(3);
        expect(note.timeMs).toBeGreaterThan(prevTime);
        expect(note.freqHz).toBeGreaterThan(400);
        prevTime = note.timeMs;
      }

      // Guard against Unicode 12+/13+ tofu emojis
      const allText = `${song.emoji} ${song.title} ${song.subtitle} ${song.difficultyLabel}`;
      for (const ch of allText) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp >= 0x1f9c0 && cp <= 0x1f9ff).toBe(false);
        expect(cp >= 0x1fa70).toBe(false);
      }
    }
  });

  it('tracks live progress, resolves winner on finish, and supports song change & rematch', () => {
    const rng = createSeededRng(42);
    let state = createInitialRhythmTapState(HUMAN_VS_BOT, { songId: 'sakura_waltz' }, rng);

    expect(state.phase).toBe('playing');
    expect(state.totalNotes).toBe(28);
    expect(getPendingRhythmTapBotPlayerId(state)).toBeNull();

    // Human reports progress mid-song
    const progRes = applyRhythmTapAction(
      state,
      {
        type: 'REPORT_PROGRESS',
        playerId: 'p1',
        score: 1450,
        combo: 12,
        maxCombo: 12,
        perfects: 10,
        greats: 2,
        misses: 0,
      },
      rng
    );
    expect(progRes.ok).toBe(true);
    if (!progRes.ok) return;
    state = progRes.state;
    expect(state.players[0].score).toBe(1450);
    expect(state.scores['p1']).toBe(1450);
    expect(getPendingRhythmTapBotPlayerId(state)).toBeNull();

    // Human finishes song -> now Bot becomes pending!
    const finHuman = applyRhythmTapAction(
      state,
      {
        type: 'FINISH_SONG',
        playerId: 'p1',
        score: 3600,
        combo: 28,
        maxCombo: 28,
        perfects: 26,
        greats: 2,
        misses: 0,
      },
      rng
    );
    expect(finHuman.ok).toBe(true);
    if (!finHuman.ok) return;
    state = finHuman.state;
    expect(state.phase).toBe('playing');
    expect(getPendingRhythmTapBotPlayerId(state)).toBe('bot_1');

    // Bot finishes via getNextRhythmTapBotAction
    const botAction = getNextRhythmTapBotAction(state, rng);
    expect(botAction?.type).toBe('FINISH_SONG');
    const finBot = applyRhythmTapAction(state, botAction!, rng);
    expect(finBot.ok).toBe(true);
    if (!finBot.ok) return;
    state = finBot.state;

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(getPendingRhythmTapBotPlayerId(state)).toBeNull();

    // Change song / Rematch
    const rematchRes = applyRhythmTapAction(
      state,
      { type: 'REMATCH', playerId: 'p1', songId: 'heartbeat_rush' },
      rng
    );
    expect(rematchRes.ok).toBe(true);
    if (!rematchRes.ok) return;
    expect(rematchRes.state.phase).toBe('playing');
    expect(rematchRes.state.songId).toBe('heartbeat_rush');
    expect(rematchRes.state.totalNotes).toBe(48);
    expect(rematchRes.state.players.every((p) => p.score === 0 && !p.finished)).toBe(true);
  });

  it('completes Bot-vs-Bot playthrough cleanly and computes accurate S/A/B/C grades', () => {
    const rng = createSeededRng(2026);
    let state = createInitialRhythmTapState(BOT_VS_BOT, { songId: 'starlight_dream' }, rng);

    let steps = 0;
    while (state.phase === 'playing' && steps < 10) {
      const botId = getPendingRhythmTapBotPlayerId(state);
      expect(botId).not.toBeNull();
      const action = getNextRhythmTapBotAction(state, rng);
      expect(action).not.toBeNull();
      const res = applyRhythmTapAction(state, action!, rng);
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
      steps += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(steps).toBe(2);
    expect(state.players.every((p) => p.finished && p.score > 0)).toBe(true);

    // Grade & hit points verification
    expect(computeRhythmHitPoints('perfect', 10)).toBe(150);
    expect(computeRhythmHitPoints('great', 10)).toBe(90);
    expect(computeRhythmGrade(27, 1, 0).grade).toBe('S');
    expect(computeRhythmGrade(20, 6, 2).grade).toBe('A');
    expect(computeRhythmGrade(12, 10, 6).grade).toBe('B');
    expect(computeRhythmGrade(4, 5, 19).grade).toBe('C');

    // Reject unknown player
    const badRes = applyRhythmTapAction(
      createInitialRhythmTapState(HUMAN_VS_BOT, undefined, rng),
      {
        type: 'FINISH_SONG',
        playerId: 'ghost_999',
        score: 100,
        combo: 1,
        maxCombo: 1,
        perfects: 1,
        greats: 0,
        misses: 0,
      },
      rng
    );
    expect(badRes.ok).toBe(false);
  });
});
