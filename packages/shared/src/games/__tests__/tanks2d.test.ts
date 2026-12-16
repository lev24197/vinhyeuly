import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  TANKS_ARENA_H,
  TANKS_ARENA_W,
  TANKS_MAX_HP,
  TANKS_TERRAIN_COLS,
  TANK_WEAPONS,
  applyTanks2DAction,
  carveTerrainCrater,
  computeBestTankShot,
  createInitialTanks2DState,
  generateTankTerrain,
  getNextTanks2DBotAction,
  getPendingTanks2DBotPlayerId,
  sampleTerrainY,
  simulateTankProjectile,
} from '../tanks2d/index.js';

function createSeededRng(seed = 7501): RngProvider {
  let state = seed >>> 0;
  let nowTs = 1_765_000_000_000;
  const nextFloat = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return {
    nextFloat,
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    now: () => {
      nowTs += 1000;
      return nowTs;
    },
  };
}

describe('Tanks 2D Wind Artillery Engine (#75 tanks2d)', () => {
  it('generates a 128-column rolling terrain and carves craters cleanly', () => {
    const rng = createSeededRng(7502);
    const terrain = generateTankTerrain(rng);
    expect(terrain).toHaveLength(TANKS_TERRAIN_COLS);
    for (const h of terrain) {
      expect(h).toBeGreaterThanOrEqual(170);
      expect(h).toBeLessThanOrEqual(TANKS_ARENA_H - 18);
    }

    const impactX = TANKS_ARENA_W * 0.5;
    const beforeCenterY = sampleTerrainY(terrain, impactX);
    const beforeFarY = sampleTerrainY(terrain, 40);

    const cratered = carveTerrainCrater(terrain, impactX, beforeCenterY, 34);
    const afterCenterY = sampleTerrainY(cratered, impactX);
    const afterFarY = sampleTerrainY(cratered, 40);

    // Canvas Y grows downward -> crater center moves deeper (larger Y)
    expect(afterCenterY).toBeGreaterThan(beforeCenterY + 20);
    // Far away terrain remains untouched
    expect(afterFarY).toBe(beforeFarY);
  });

  it('simulates wind + gravity ballistics, double shells, and direct/splash HP damage', () => {
    const flatTerrain = Array.from({ length: TANKS_TERRAIN_COLS }, () => 330);
    const tanks = [
      { id: 'p1', x: 110, y: 330, side: 0 as const, hp: 100 },
      { id: 'p2', x: 560, y: 330, side: 1 as const, hp: 100 },
    ];

    // Tailwind (+10) carries projectile significantly farther right than headwind (-10)
    const tailwind = simulateTankProjectile({
      terrain: flatTerrain,
      shooter: tanks[0],
      tanks,
      angle: 48,
      power: 56,
      wind: 10,
      weaponId: 'standard',
    });
    const headwind = simulateTankProjectile({
      terrain: flatTerrain,
      shooter: tanks[0],
      tanks,
      angle: 48,
      power: 56,
      wind: -10,
      weaponId: 'standard',
    });

    expect(tailwind.shells).toHaveLength(1);
    expect(tailwind.shells[0].path.length).toBeGreaterThan(8);
    expect(tailwind.shells[0].impactX).toBeGreaterThan(headwind.shells[0].impactX + 75);

    // Double weapon fires 2 spread shells
    const doubleShot = simulateTankProjectile({
      terrain: flatTerrain,
      shooter: tanks[0],
      tanks,
      angle: 45,
      power: 68,
      wind: 0,
      weaponId: 'double',
    });
    expect(doubleShot.shells).toHaveLength(2);

    // Ballistic solver computes a damaging shot on p2 cleanly
    const rng = createSeededRng(7503);
    const st = createInitialTanks2DState(
      [
        { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'p2', name: 'Bé Mèo', avatarId: 'cat', isBot: false },
      ],
      undefined,
      rng
    );
    const solved = computeBestTankShot(st, 'p1', 'heart_nuke');
    expect(solved.expectedDamage).toBeGreaterThanOrEqual(TANK_WEAPONS.heart_nuke.damage * 0.5);
    expect(solved.previewPath.length).toBeGreaterThan(5);
  });

  it('enforces wrong-turn guard, special weapon ammo depletion, and crater updates', () => {
    const rng = createSeededRng(7504);
    let state = createInitialTanks2DState(
      [
        { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'p2', name: 'Bot Mèo', avatarId: 'cat', isBot: true },
      ],
      undefined,
      rng
    );

    // Wrong-turn player rejected for both SELECT_WEAPON and FIRE_SHOT
    expect(getPendingTanks2DBotPlayerId(state)).toBeNull();
    expect(
      applyTanks2DAction(state, { type: 'SELECT_WEAPON', playerId: 'p2', weaponId: 'double' }, rng).ok
    ).toBe(false);
    expect(
      applyTanks2DAction(state, { type: 'FIRE_SHOT', playerId: 'p2', angle: 45, power: 60 }, rng).ok
    ).toBe(false);

    // p1 selects & fires 1x heart_nuke -> ammo drops 1 -> 0 and auto-reverts to standard
    const sel = applyTanks2DAction(
      state,
      { type: 'SELECT_WEAPON', playerId: 'p1', weaponId: 'heart_nuke' },
      rng
    );
    expect(sel.ok).toBe(true);
    state = sel.state;
    expect(state.players[0].selectedWeapon).toBe('heart_nuke');

    const solved = computeBestTankShot(state, 'p1', 'heart_nuke');
    const fire = applyTanks2DAction(
      state,
      {
        type: 'FIRE_SHOT',
        playerId: 'p1',
        angle: solved.angle,
        power: solved.power,
        weaponId: 'heart_nuke',
      },
      rng
    );
    expect(fire.ok).toBe(true);
    state = fire.state;
    expect(state.players[0].ammo.heart_nuke).toBe(0);
    expect(state.players[0].selectedWeapon).toBe('standard');
    expect(state.players[1].hp).toBeLessThan(TANKS_MAX_HP);
    expect(state.lastShot).not.toBeNull();

    // Now it's Bot's turn -> exact O(1) pending bot triggers
    expect(getPendingTanks2DBotPlayerId(state)).toBe('p2');

    // Bot fires back -> returns turn to p1
    const botAct = getNextTanks2DBotAction(state, rng);
    expect(botAct).not.toBeNull();
    const botRes = applyTanks2DAction(state, botAct!, rng);
    expect(botRes.ok).toBe(true);
    state = botRes.state;

    // p1 cannot re-select depleted heart_nuke
    if (state.phase === 'playing') {
      expect(
        applyTanks2DAction(
          state,
          { type: 'SELECT_WEAPON', playerId: 'p1', weaponId: 'heart_nuke' },
          rng
        ).ok
      ).toBe(false);
    }
  });

  it('completes 4 full Bot-vs-Bot artillery matches cleanly to 0 HP KO with O(1) parity & REMATCH', () => {
    for (let m = 0; m < 4; m++) {
      const rng = createSeededRng(7510 + m * 37);
      let state = createInitialTanks2DState(
        [
          { id: 'b1', name: 'Pháo Hồng', avatarId: 'bear', isBot: true },
          { id: 'b2', name: 'Pháo Xanh', avatarId: 'cat', isBot: true },
        ],
        undefined,
        rng
      );

      let turns = 0;
      while (state.phase === 'playing' && turns < 30) {
        const pendingId = getPendingTanks2DBotPlayerId(state);
        const action = getNextTanks2DBotAction(state, rng);
        expect(pendingId).not.toBeNull();
        expect(action).not.toBeNull();
        expect(action!.playerId).toBe(pendingId);

        const res = applyTanks2DAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        turns += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      expect(getPendingTanks2DBotPlayerId(state)).toBeNull();
      // Decisive KO (loser hit 0 HP)
      expect(state.players.some((p) => p.hp === 0)).toBe(true);

      // REMATCH cleanly restores 100 HP, fresh ammo, alternates starting player
      const rematch = applyTanks2DAction(state, { type: 'REMATCH', playerId: 'b1' }, rng);
      expect(rematch.ok).toBe(true);
      expect(rematch.state.phase).toBe('playing');
      expect(rematch.state.roundNumber).toBe(2);
      expect(rematch.state.currentTurnIndex).toBe(1);
      expect(rematch.state.players.every((p) => p.hp === TANKS_MAX_HP && p.ammo.heart_nuke === 1)).toBe(
        true
      );
    }
  });
});
