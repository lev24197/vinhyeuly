import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SUIKA_DUEL_SETTINGS,
  SUIKA_DANGER_Y,
  SUIKA_FRUIT_TIERS,
  SUIKA_MAX_TIER,
  SUIKA_OVERFLOW_GRACE_AGE,
  SUIKA_OVERFLOW_LIMIT_SECONDS,
  applySuikaDuelAction,
  chooseSuikaBotDropX,
  createInitialSuikaDuelState,
  createSuikaBoxFrame,
  dropFruitInBox,
  getNextSuikaDuelBotAction,
  getPendingSuikaDuelBotPlayerId,
  stepSuikaBoxPhysics,
  type SuikaFruitTier,
} from '../suikaduel/index.js';

function makeDeterministicRng(seed = 42) {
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

describe('Suika Duel Engine & Physics', () => {
  it('defines 9 ascending fruit tiers with exact merge points and universal emojis', () => {
    expect(SUIKA_FRUIT_TIERS).toHaveLength(9);
    expect(SUIKA_FRUIT_TIERS.map((t) => t.points)).toEqual([4, 10, 20, 36, 60, 96, 145, 220, 400]);

    for (let i = 1; i < SUIKA_FRUIT_TIERS.length; i += 1) {
      expect(SUIKA_FRUIT_TIERS[i].radius).toBeGreaterThan(SUIKA_FRUIT_TIERS[i - 1].radius);
    }

    // Ensure no Unicode 13+ tofu emojis (>= U+1FA70)
    for (const tier of SUIKA_FRUIT_TIERS) {
      const cp = tier.emoji.codePointAt(0) ?? 0;
      expect(cp).toBeLessThan(0x1fa70);
    }

    expect(DEFAULT_SUIKA_DUEL_SETTINGS).toEqual({ targetScore: 1500, targetWins: 2 });
  });

  it('applies gravity and settles a dropped fruit cleanly onto the box floor', () => {
    let frame = createSuikaBoxFrame();
    const dropped = dropFruitInBox(frame, 0, 150);
    frame = dropped.frame;
    const startY = dropped.body.y;

    for (let i = 0; i < 120; i += 1) {
      frame = stepSuikaBoxPhysics(frame, 1 / 60).frame;
    }

    expect(frame.bodies).toHaveLength(1);
    const settled = frame.bodies[0];
    expect(settled.y).toBeGreaterThan(startY + 200);
    expect(settled.y + settled.radius).toBeCloseTo(frame.height, 0);
    expect(settled.x).toBeGreaterThanOrEqual(settled.radius);
    expect(settled.x).toBeLessThanOrEqual(frame.width - settled.radius);
    expect(frame.overflowed).toBe(false);
  });

  it('fuses same-tier fruits sequentially all the way up to Watermelon and handles Double Watermelon burst', () => {
    let frame = createSuikaBoxFrame();

    // Test full tier ladder: 0+0 -> 1, 1+1 -> 2, ..., 7+7 -> 8 (Watermelon!)
    for (let t = 0; t < SUIKA_MAX_TIER; t += 1) {
      const tier = t as SuikaFruitTier;
      const r = SUIKA_FRUIT_TIERS[tier].radius;
      frame = createSuikaBoxFrame();
      frame = dropFruitInBox(frame, tier, 150 - r * 0.5, frame.height - r - 2).frame;
      frame = dropFruitInBox(frame, tier, 150 + r * 0.5, frame.height - r - 2).frame;

      let mergedResultTier: SuikaFruitTier | null = null;
      let totalScore = 0;
      for (let step = 0; step < 30; step += 1) {
        const res = stepSuikaBoxPhysics(frame, 1 / 60);
        frame = res.frame;
        totalScore += res.scoreGained;
        if (res.merges.length > 0) {
          mergedResultTier = res.merges[0].resultTier;
          break;
        }
      }

      const expectedNext = (t + 1) as SuikaFruitTier;
      expect(mergedResultTier).toBe(expectedNext);
      expect(totalScore).toBe(SUIKA_FRUIT_TIERS[expectedNext].points);
      expect(frame.bodies).toHaveLength(1);
      expect(frame.bodies[0].tier).toBe(expectedNext);
      expect(frame.highestTier).toBe(expectedNext);
      if (expectedNext === SUIKA_MAX_TIER) {
        expect(frame.watermelons).toBe(1);
      }
    }

    // Double Watermelon (8 + 8) celebratory burst
    const r8 = SUIKA_FRUIT_TIERS[8].radius;
    let wmFrame = createSuikaBoxFrame();
    wmFrame = dropFruitInBox(wmFrame, 8, 150 - r8 * 0.6, wmFrame.height - r8 - 2).frame;
    wmFrame = dropFruitInBox(wmFrame, 8, 150 + r8 * 0.6, wmFrame.height - r8 - 2).frame;
    const burst = stepSuikaBoxPhysics(wmFrame, 1 / 60);
    expect(burst.merges).toHaveLength(1);
    expect(burst.merges[0].isDoubleWatermelon).toBe(true);
    expect(burst.scoreGained).toBe(400);
    expect(burst.frame.bodies).toHaveLength(0);
    expect(burst.frame.watermelons).toBe(1);
  });

  it('detects top danger-line overflow only after grace period and sustained breach', () => {
    let frame = createSuikaBoxFrame();
    // Build a dense non-merging fruit stack whose packed area exceeds the space below dangerY
    const stackLayout: Array<{ tier: SuikaFruitTier; x: number; y: number }> = [
      { tier: 8, x: 76, y: 304 },
      { tier: 7, x: 234, y: 315 },
      { tier: 6, x: 58, y: 174 },
      { tier: 5, x: 248, y: 204 },
      { tier: 4, x: 155, y: 220 },
      { tier: 7, x: 68, y: 58 },
      { tier: 6, x: 238, y: 102 },
      { tier: 5, x: 158, y: 132 },
      { tier: 3, x: 155, y: 42 },
    ];
    for (const item of stackLayout) {
      frame = dropFruitInBox(frame, item.tier, item.x, item.y).frame;
    }

    // Immediately after placing, fruits are within grace age so must NOT overflow on tick 1
    const firstTick = stepSuikaBoxPhysics(frame, 1 / 60);
    expect(firstTick.frame.overflowed).toBe(false);
    frame = firstTick.frame;

    const totalTicks = Math.ceil((SUIKA_OVERFLOW_GRACE_AGE + SUIKA_OVERFLOW_LIMIT_SECONDS + 2) * 60);
    let sawDanger = false;
    let sawOverflow = false;
    for (let s = 0; s < totalTicks; s += 1) {
      const res = stepSuikaBoxPhysics(frame, 1 / 60);
      frame = res.frame;
      if (frame.overflowDanger) sawDanger = true;
      if (res.newlyOverflowed || frame.overflowed) {
        sawOverflow = true;
        break;
      }
    }

    expect(SUIKA_DANGER_Y).toBeGreaterThan(20);
    expect(sawDanger).toBe(true);
    expect(sawOverflow).toBe(true);
    expect(frame.overflowed).toBe(true);
  });

  it('handles REPORT_MERGE targetScore win, PLAYER_OVERFLOW KO, BO3 NEXT_ROUND, and REMATCH', () => {
    const rng = makeDeterministicRng(99);
    let state = createInitialSuikaDuelState(
      [
        { id: 'p1', name: 'An', avatarId: 'peach', color: '#F43F5E', isBot: false },
        { id: 'p2', name: 'Bình', avatarId: 'bunny', color: '#0EA5E9', isBot: false },
      ],
      { targetScore: 500, targetWins: 2 },
      rng
    );

    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(1);

    // P1 scores 220 (Pineapple)
    let res = applySuikaDuelAction(
      state,
      { type: 'REPORT_MERGE', playerId: 'p1', mergedTier: 7, chainCount: 1 },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.players[0].score).toBe(220);
    expect(state.players[0].highestTier).toBe(7);
    expect(state.phase).toBe('playing');

    // P1 creates Watermelon (+400 -> 620 >= 500) -> wins Round 1!
    res = applySuikaDuelAction(
      state,
      { type: 'REPORT_MERGE', playerId: 'p1', mergedTier: 8, chainCount: 1, createdWatermelon: true },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('round_over');
    expect(state.roundWinnerId).toBe('p1');
    expect(state.players[0].wins).toBe(1);
    expect(state.players[0].watermelons).toBe(1);

    // Next round resets scores but preserves wins
    res = applySuikaDuelAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(2);
    expect(state.players[0].score).toBe(0);
    expect(state.players[0].wins).toBe(1);

    // P2 overflows -> P1 wins Round 2 -> Match over (2 wins)!
    res = applySuikaDuelAction(state, { type: 'PLAYER_OVERFLOW', playerId: 'p2' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.players[0].wins).toBe(2);
    expect(state.players[1].alive).toBe(false);

    // Invalid merge after game_over fails safely
    const invalid = applySuikaDuelAction(
      state,
      { type: 'REPORT_MERGE', playerId: 'p1', mergedTier: 2 },
      rng
    );
    expect(invalid.ok).toBe(false);

    // Rematch resets match cleanly
    res = applySuikaDuelAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.phase).toBe('playing');
    expect(state.roundNumber).toBe(1);
    expect(state.winnerId).toBeNull();
    expect(state.players[0].wins).toBe(0);
    expect(state.players[1].alive).toBe(true);
  });

  it('aims smartly above matching tiers in chooseSuikaBotDropX and completes a Bot-vs-Bot match cleanly', () => {
    // Place a single Orange (tier 3) at x = 220 on the floor; bot holding an Orange should aim right over x ~ 220!
    let frame = createSuikaBoxFrame();
    frame = dropFruitInBox(frame, 3, 220, frame.height - SUIKA_FRUIT_TIERS[3].radius).frame;
    const dropX = chooseSuikaBotDropX(frame, 3);
    expect(Math.abs(dropX - 220)).toBeLessThan(28);
    expect(dropX).toBeGreaterThanOrEqual(SUIKA_FRUIT_TIERS[3].radius);
    expect(dropX).toBeLessThanOrEqual(frame.width - SUIKA_FRUIT_TIERS[3].radius);

    // Human-vs-Bot playing -> getPendingSuikaDuelBotPlayerId returns null (canvas runs live bot)
    const hvb = createInitialSuikaDuelState([
      { id: 'human', name: 'An', avatarId: 'peach', color: '#F43F5E', isBot: false },
      { id: 'bot1', name: 'Bot', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
    ]);
    expect(getPendingSuikaDuelBotPlayerId(hvb)).toBeNull();
    expect(getNextSuikaDuelBotAction(hvb)).toBeNull();

    // Pure Bot-vs-Bot simulation reaches game_over cleanly
    const rng = makeDeterministicRng(7);
    let bvb = createInitialSuikaDuelState(
      [
        { id: 'bot-a', name: 'Bot Hồng', avatarId: 'peach', color: '#F43F5E', isBot: true },
        { id: 'bot-b', name: 'Bot Xanh', avatarId: 'bunny', color: '#0EA5E9', isBot: true },
      ],
      { targetScore: 900, targetWins: 2 },
      rng
    );
    expect(getPendingSuikaDuelBotPlayerId(bvb)).toBe('bot-a');

    let guard = 0;
    while (bvb.phase !== 'game_over' && guard < 120) {
      const act = getNextSuikaDuelBotAction(bvb, rng);
      expect(act).not.toBeNull();
      const applied = applySuikaDuelAction(bvb, act!, rng);
      expect(applied.ok).toBe(true);
      bvb = applied.state;
      guard += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.winnerId).toBeTruthy();
    expect(getPendingSuikaDuelBotPlayerId(bvb)).toBeNull();
  });
});
