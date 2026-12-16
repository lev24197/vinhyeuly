import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  STACK_BASE_WIDTH,
  STACK_RECOVERY_BONUS_PX,
  applyStackTowerAction,
  computeStackTowerBotDrop,
  createInitialStackTowerState,
  createStackTowerArena,
  dropStackTowerBlock,
  getNextStackTowerBotAction,
  getPendingStackTowerBotPlayerId,
  stepStackTowerArena,
} from '../stacktower/index.js';

function createSeededRng(seed: number): RngProvider {
  let state = seed >>> 0;
  let tick = 1700000000000;
  return {
    rollDie: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return (state % 6) + 1;
    },
    nextFloat: () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    },
    now: () => {
      tick += 1000;
      return tick;
    },
  };
}

describe('stacktower (Xếp Tháp Chọc Trời 60fps) engine', () => {
  it('preserves width on Perfect drops, builds combo streak, and recovers width at streak >= 3', () => {
    let arena = createStackTowerArena(320);
    const baseX = arena.blocks[0].x;

    // 1) First do a partial drop offset by +30px to trim width by 30px
    arena.active.x = baseX + 30;
    const partial = dropStackTowerBlock(arena);
    arena = partial.arena;
    expect(partial.result.outcome).toBe('partial');
    expect(partial.result.newWidth).toBe(STACK_BASE_WIDTH - 30);
    expect(arena.debris.length).toBe(1);
    expect(arena.perfectStreak).toBe(0);

    const trimmedWidth = partial.result.newWidth;
    const topX = arena.blocks[arena.blocks.length - 1].x;

    // 2) Perform 3 consecutive Perfect drops (within ±6px center tolerance!)
    for (let s = 1; s <= 3; s += 1) {
      const currentTop = arena.blocks[arena.blocks.length - 1];
      arena.active.x = currentTop.x + (s % 2 === 0 ? 4 : -4); // within ±6px!
      const drop = dropStackTowerBlock(arena);
      arena = drop.arena;
      expect(drop.result.outcome).toBe('perfect');
      expect(drop.result.perfectStreak).toBe(s);
      expect(arena.shockwaves.length).toBeGreaterThanOrEqual(1);

      if (s < 3) {
        expect(drop.result.recoveredWidth).toBe(false);
        expect(drop.result.newWidth).toBe(trimmedWidth);
      } else {
        // At streak >= 3, slab widens by +6px!
        expect(drop.result.recoveredWidth).toBe(true);
        expect(drop.result.newWidth).toBe(trimmedWidth + STACK_RECOVERY_BONUS_PX);
      }
    }

    expect(arena.floors).toBe(4);
    expect(arena.maxStreak).toBe(3);
    expect(arena.perfectCount).toBe(3);
    expect(arena.blocks[1].x).toBe(topX);
  });

  it('slices partial drops into animated debris and ends run cleanly on 0-overlap miss', () => {
    let arena = createStackTowerArena(200);
    const baseX = arena.blocks[0].x;

    // Left overhang slice (-45px)
    arena.active.x = baseX - 45;
    const cutRes = dropStackTowerBlock(arena);
    arena = cutRes.arena;
    expect(cutRes.result.outcome).toBe('partial');
    expect(cutRes.result.newWidth).toBe(STACK_BASE_WIDTH - 45);
    expect(arena.debris.length).toBe(1);
    expect(arena.debris[0].width).toBe(45);

    // Step arena forward -> debris falls under gravity & active slab oscillates
    const prevDebrisY = arena.debris[0].y;
    const prevActiveX = arena.active.x;
    arena = stepStackTowerArena(arena, 0.05);
    expect(arena.debris[0].y).toBeGreaterThan(prevDebrisY);
    expect(arena.active.x).not.toBe(prevActiveX);

    // Complete 0-overlap miss far right -> ends run!
    arena.active.x = 500;
    const missRes = dropStackTowerBlock(arena);
    arena = missRes.arena;
    expect(missRes.result.outcome).toBe('miss');
    expect(arena.finished).toBe(true);
  });

  it('supports live Rival Bot drop evaluation and exact O(1) Human-vs-Bot parity', () => {
    const rng = createSeededRng(77);
    let state = createInitialStackTowerState(
      [
        { id: 'human', name: 'Bạn', avatarId: 'fox', isBot: false },
        { id: 'bot', name: 'Bot', avatarId: 'cat', isBot: true },
      ],
      {},
      rng,
    );

    // While human hasn't finished, O(1) pending bot MUST be null (UI runs live Rival Bot!)
    expect(getPendingStackTowerBotPlayerId(state)).toBeNull();

    // Live progress reports update scoreboard cleanly
    const rep = applyStackTowerAction(
      state,
      { type: 'REPORT_SCORE', playerId: 'human', score: 150, floors: 9, bestStreak: 2, perfectCount: 3 },
      rng,
    );
    expect(rep.ok).toBe(true);
    state = rep.state;
    expect(state.scores.human).toBe(150);

    // Bot live drop helper triggers cleanly when aligned
    const testArena = createStackTowerArena();
    testArena.active.x = testArena.blocks[0].x + 2;
    let triggered = false;
    for (let i = 0; i < 12; i += 1) {
      if (computeStackTowerBotDrop(testArena, 'hard', rng)) {
        triggered = true;
        break;
      }
    }
    expect(triggered).toBe(true);

    // Once human finishes -> pending bot wakes up!
    state = applyStackTowerAction(
      state,
      { type: 'FINISH_RUN', playerId: 'human', score: 260, floors: 14, bestStreak: 4, perfectCount: 5 },
      rng,
    ).state;
    expect(state.phase).toBe('playing');
    expect(getPendingStackTowerBotPlayerId(state)).toBe('bot');

    // Bot submits its run -> game_over with winner crowned!
    const botAct = getNextStackTowerBotAction(state, rng);
    expect(botAct).not.toBeNull();
    expect(botAct!.type).toBe('FINISH_RUN');
    state = applyStackTowerAction(state, botAct!, rng).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();

    // Rematch resets cleanly
    const rem = applyStackTowerAction(state, { type: 'REMATCH', playerId: 'human' }, rng);
    expect(rem.ok).toBe(true);
    expect(rem.state.phase).toBe('playing');
    expect(rem.state.players[0].floors).toBe(0);
    expect(rem.state.players[1].finished).toBe(false);
  });

  it('completes Bot-vs-Bot simulations across 8 seeds with 0 stalls', () => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const rng = createSeededRng(seed * 3571);
      let state = createInitialStackTowerState(
        [
          { id: 'botA', name: 'Bot A', avatarId: 'fox', isBot: true },
          { id: 'botB', name: 'Bot B', avatarId: 'cat', isBot: true },
        ],
        {},
        rng,
      );

      let steps = 0;
      while (state.phase === 'playing' && steps < 10) {
        const pendingId = getPendingStackTowerBotPlayerId(state);
        expect(pendingId).not.toBeNull();
        const act = getNextStackTowerBotAction(state, rng);
        expect(act).not.toBeNull();
        expect(act!.playerId).toBe(pendingId);
        const res = applyStackTowerAction(state, act!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      expect(getPendingStackTowerBotPlayerId(state)).toBeNull();
      expect(getNextStackTowerBotAction(state, rng)).toBeNull();
    }
  });
});
