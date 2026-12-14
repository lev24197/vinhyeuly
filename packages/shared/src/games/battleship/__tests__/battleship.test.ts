import { describe, expect, it } from 'vitest';
import {
  BATTLESHIP_FLEET,
  DEFAULT_BATTLESHIP_SETTINGS,
  applyBattleshipAction,
  createInitialBattleshipState,
  getNextBattleshipBotAction,
  type BattleshipPlayerInput,
  type BattleshipState,
  type RngProvider,
} from '../index.js';

function createSeededRng(seed = 101): RngProvider {
  let s = seed >>> 0;
  let now = 1_700_000_000_000;
  return {
    rollDie: () => 3,
    nextFloat: () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    now: () => {
      now += 1000;
      return now;
    },
  };
}

const P1: BattleshipPlayerInput = { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48' };
const P2: BattleshipPlayerInput = { id: 'p2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#2563EB' };
const BOT1: BattleshipPlayerInput = {
  id: 'bot1',
  name: 'Hải Quân Mèo',
  avatarId: 'cat',
  color: '#E11D48',
  isBot: true,
};
const BOT2: BattleshipPlayerInput = {
  id: 'bot2',
  name: 'Hải Quân Cáo',
  avatarId: 'fox',
  color: '#2563EB',
  isBot: true,
};

function placeStandardFleet(state: BattleshipState, playerId: string, rng: RngProvider): BattleshipState {
  const placements = [
    { shipId: 'carrier' as const, row: 0, col: 0, orientation: 'H' as const },
    { shipId: 'battleship' as const, row: 2, col: 0, orientation: 'H' as const },
    { shipId: 'cruiser' as const, row: 4, col: 0, orientation: 'H' as const },
    { shipId: 'submarine' as const, row: 6, col: 0, orientation: 'H' as const },
    { shipId: 'destroyer' as const, row: 8, col: 0, orientation: 'H' as const },
  ];
  let curr = state;
  for (const p of placements) {
    const res = applyBattleshipAction(curr, { type: 'PLACE_SHIP', playerId, ...p }, rng);
    expect(res.ok, res.error).toBe(true);
    curr = res.state;
  }
  return curr;
}

describe('Battleship engine — setup placement & validation', () => {
  it('validates bounds, overlap, repositioning, randomize fleet, and setup -> battle transition', () => {
    const rng = createSeededRng(7);
    let state = createInitialBattleshipState([P1, P2], undefined, rng);
    expect(state.phase).toBe('setup');
    expect(state.settings).toEqual(DEFAULT_BATTLESHIP_SETTINGS);
    expect(BATTLESHIP_FLEET).toHaveLength(5);

    // Out-of-bounds horizontal placement (carrier len 5 at col 7 -> cols 7..11 invalid)
    const oobH = applyBattleshipAction(
      state,
      { type: 'PLACE_SHIP', playerId: 'p1', shipId: 'carrier', row: 0, col: 7, orientation: 'H' },
      rng
    );
    expect(oobH.ok).toBe(false);

    // Out-of-bounds vertical placement (battleship len 4 at row 8 -> rows 8..11 invalid)
    const oobV = applyBattleshipAction(
      state,
      { type: 'PLACE_SHIP', playerId: 'p1', shipId: 'battleship', row: 8, col: 0, orientation: 'V' },
      rng
    );
    expect(oobV.ok).toBe(false);

    // Valid carrier placement
    const okCarrier = applyBattleshipAction(
      state,
      { type: 'PLACE_SHIP', playerId: 'p1', shipId: 'carrier', row: 0, col: 0, orientation: 'H' },
      rng
    );
    expect(okCarrier.ok).toBe(true);
    state = okCarrier.state;

    // Overlapping battleship placement at (0,2) vertically -> rejected!
    const overlap = applyBattleshipAction(
      state,
      { type: 'PLACE_SHIP', playerId: 'p1', shipId: 'battleship', row: 0, col: 2, orientation: 'V' },
      rng
    );
    expect(overlap.ok).toBe(false);

    // Repositioning the same ship (carrier) cleanly succeeds
    const moved = applyBattleshipAction(
      state,
      { type: 'PLACE_SHIP', playerId: 'p1', shipId: 'carrier', row: 1, col: 1, orientation: 'H' },
      rng
    );
    expect(moved.ok).toBe(true);
    state = moved.state;

    // Cannot confirm ready before all 5 ships placed
    expect(applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'p1' }, rng).ok).toBe(false);

    // Randomize fleet produces 5 ships totaling 17 unique in-bounds cells
    const rand1 = applyBattleshipAction(state, { type: 'RANDOMIZE_FLEET', playerId: 'p1' }, rng);
    expect(rand1.ok).toBe(true);
    state = rand1.state;
    expect(state.players[0].ships).toHaveLength(5);
    const cellSet = new Set(
      state.players[0].ships.flatMap((s) => s.cells.map(([r, c]) => `${r},${c}`))
    );
    expect(cellSet.size).toBe(17);

    // P1 readies -> stays in setup until P2 also readies
    state = applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('setup');
    expect(state.players[0].ready).toBe(true);

    // P2 randomizes & readies -> enters battle!
    state = applyBattleshipAction(state, { type: 'RANDOMIZE_FLEET', playerId: 'p2' }, rng).state;
    const ready2 = applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'p2' }, rng);
    expect(ready2.ok).toBe(true);
    expect(ready2.state.phase).toBe('battle');
    expect(ready2.state.currentPlayerIndex).toBe(0);
  });
});

describe('Battleship engine — battle firing, bonus turn, sinking, win & rematch', () => {
  it('grants bonus turn on hit, switches turn on miss, detects ship sink & full win, and preserves scores on rematch', () => {
    const rng = createSeededRng(21);
    let state = createInitialBattleshipState([P1, P2], { bonusTurnOnHit: true }, rng);
    state = placeStandardFleet(state, 'p1', rng);
    state = placeStandardFleet(state, 'p2', rng);
    state = applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'p1' }, rng).state;
    state = applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'p2' }, rng).state;
    expect(state.phase).toBe('battle');

    // P1 hits P2's destroyer at (8,0) -> bonus turn keeps currentPlayerIndex === 0
    const hit1 = applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'p1', row: 8, col: 0 }, rng);
    expect(hit1.ok).toBe(true);
    state = hit1.state;
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.lastShot?.result).toBe('hit');
    expect(state.lastShot?.sunkShipId).toBeNull();

    // Cannot shoot same cell twice
    expect(
      applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'p1', row: 8, col: 0 }, rng).ok
    ).toBe(false);

    // P1 sinks P2's destroyer at (8,1) -> banner announces sink, still P1's turn!
    const sink1 = applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'p1', row: 8, col: 1 }, rng);
    expect(sink1.ok).toBe(true);
    state = sink1.state;
    expect(state.lastShot?.sunkShipId).toBe('destroyer');
    expect(state.lastBanner).toContain('ĐÁNH CHÌM');
    expect(state.players[1].ships.find((s) => s.shipId === 'destroyer')!.sunk).toBe(true);
    expect(state.currentPlayerIndex).toBe(0);

    // P1 misses at (9,9) -> turn switches to P2!
    const miss1 = applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'p1', row: 9, col: 9 }, rng);
    expect(miss1.ok).toBe(true);
    state = miss1.state;
    expect(state.lastShot?.result).toBe('miss');
    expect(state.currentPlayerIndex).toBe(1);

    // P2 misses at (9,9) -> back to P1
    state = applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'p2', row: 9, col: 9 }, rng).state;
    expect(state.currentPlayerIndex).toBe(0);

    // P1 sinks all remaining 4 ships of P2 to win the game!
    const remainingCells = state.players[1].ships
      .filter((s) => !s.sunk)
      .flatMap((s) => s.cells);
    for (const [r, c] of remainingCells) {
      const res = applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'p1', row: r, col: c }, rng);
      expect(res.ok, res.error).toBe(true);
      state = res.state;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.scores).toEqual({ p1: 1, p2: 0 });

    // Rematch resets to setup, keeps scores, alternates starting player to P2
    const rematch = applyBattleshipAction(state, { type: 'REMATCH', playerId: 'p1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('setup');
    expect(rematch.state.round).toBe(2);
    expect(rematch.state.startingPlayerIndex).toBe(1);
    expect(rematch.state.scores).toEqual({ p1: 1, p2: 0 });
    expect(rematch.state.players[0].ships).toHaveLength(0);
    expect(rematch.state.players[1].incomingShots.every((c) => c === 0)).toBe(true);
  });

  it('switches turn on hit when bonusTurnOnHit is false', () => {
    const rng = createSeededRng(33);
    let state = createInitialBattleshipState([P1, P2], { bonusTurnOnHit: false }, rng);
    state = placeStandardFleet(state, 'p1', rng);
    state = placeStandardFleet(state, 'p2', rng);
    state = applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'p1' }, rng).state;
    state = applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'p2' }, rng).state;

    const hit = applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'p1', row: 0, col: 0 }, rng);
    expect(hit.ok).toBe(true);
    expect(hit.state.lastShot?.result).toBe('hit');
    expect(hit.state.currentPlayerIndex).toBe(1);
  });
});

describe('Battleship Bot AI — Hunt/Target precision & 20-game stress simulation', () => {
  it('uses Target mode to continue along aligned hits and sink a damaged ship', () => {
    const rng = createSeededRng(99);
    let state = createInitialBattleshipState([BOT1, P2], undefined, rng);
    state = placeStandardFleet(state, 'bot1', rng);
    state = placeStandardFleet(state, 'p2', rng);
    state = applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'bot1' }, rng).state;
    state = applyBattleshipAction(state, { type: 'CONFIRM_READY', playerId: 'p2' }, rng).state;

    // Bot hits P2's carrier (row 0, cols 0..4) at (0,1) and (0,2)
    state = applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'bot1', row: 0, col: 1 }, rng).state;
    state = applyBattleshipAction(state, { type: 'FIRE_SHOT', playerId: 'bot1', row: 0, col: 2 }, rng).state;

    // Next bot shot MUST extend the horizontal line at (0,0) or (0,3)!
    const nextAction = getNextBattleshipBotAction(state);
    expect(nextAction?.type).toBe('FIRE_SHOT');
    if (nextAction?.type === 'FIRE_SHOT') {
      expect(nextAction.row).toBe(0);
      expect([0, 3]).toContain(nextAction.col);
    }

    // Let Bot keep shooting until carrier is sunk — should take at most 3 more shots (zero misses!)
    let shotsTaken = 0;
    while (!state.players[1].ships.find((s) => s.shipId === 'carrier')!.sunk && shotsTaken < 5) {
      const a = getNextBattleshipBotAction(state)!;
      const res = applyBattleshipAction(state, a, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      shotsTaken++;
    }
    expect(state.players[1].ships.find((s) => s.shipId === 'carrier')!.sunk).toBe(true);
    expect(shotsTaken).toBe(3);
  });

  it('completes a 20-game Bot-vs-Bot simulation 100% cleanly with 0 crashes or duplicate shots', () => {
    const rng = createSeededRng(2026);
    let state = createInitialBattleshipState([BOT1, BOT2], undefined, rng);

    for (let game = 1; game <= 20; game++) {
      if (game > 1) {
        const rematchRes = applyBattleshipAction(state, { type: 'REMATCH', playerId: 'bot1' }, rng);
        expect(rematchRes.ok).toBe(true);
        state = rematchRes.state;
      }

      let steps = 0;
      while (state.phase !== 'game_over' && steps < 220) {
        const action = getNextBattleshipBotAction(state);
        expect(action, `Bot stalled in game ${game} phase ${state.phase}`).not.toBeNull();
        const res = applyBattleshipAction(state, action!, rng);
        expect(res.ok, `Game ${game} step ${steps} failed: ${res.error}`).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
    }

    expect((state.scores.bot1 ?? 0) + (state.scores.bot2 ?? 0)).toBe(20);
  });
});
