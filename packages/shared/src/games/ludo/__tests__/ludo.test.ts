import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../../monopoly/types.js';
import {
  DEFAULT_LUDO_SETTINGS,
  LUDO_HOME_COORDS,
  LUDO_SAFE_TRACK_INDICES,
  LUDO_TRACK_COORDS,
  LUDO_YARD_COORDS,
  applyLudoAction,
  createInitialLudoState,
  getNextLudoBotAction,
  getTrackIndexForToken,
  type LudoSlot,
} from '../index.js';

function createSeededRng(diceQueue: number[], seed = 42, startTime = 1700000000000): RngProvider {
  let idx = 0;
  let state = seed >>> 0;
  let tick = startTime;
  const nextRand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
  return {
    rollDie: () => {
      if (idx < diceQueue.length) {
        return diceQueue[idx++];
      }
      return (nextRand() % 6) + 1;
    },
    nextFloat: () => nextRand() / 4294967296,
    now: () => {
      tick += 50;
      return tick;
    },
  };
}

const twoPlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#10B981', isBot: false },
];

const fourBots = [
  { id: 'bot1', name: 'Gấu Hồng', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'bot2', name: 'Cáo Cam', avatarId: 'fox', color: '#F97316', isBot: true },
  { id: 'bot3', name: 'Trúc Xanh', avatarId: 'panda', color: '#10B981', isBot: true },
  { id: 'bot4', name: 'Mèo Biển', avatarId: 'cat', color: '#3B82F6', isBot: true },
];

describe('Ludo / Cờ Cá Ngựa Hẹn Hò Engine', () => {
  it('defines a valid 52-tile outer track, 8 safe stars, symmetric 2p corners, and non-overlapping coords', () => {
    expect(LUDO_TRACK_COORDS).toHaveLength(52);
    expect([...LUDO_SAFE_TRACK_INDICES]).toEqual([0, 8, 13, 21, 26, 34, 39, 47]);

    const seenTrack = new Set<string>();
    for (const [r, c] of LUDO_TRACK_COORDS) {
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(14);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(14);
      const key = `${r},${c}`;
      expect(seenTrack.has(key)).toBe(false);
      seenTrack.add(key);
    }

    for (const slot of [0, 1, 2, 3] as LudoSlot[]) {
      expect(LUDO_HOME_COORDS[slot]).toHaveLength(6);
      expect(LUDO_YARD_COORDS[slot]).toHaveLength(4);
      for (const [r, c] of LUDO_HOME_COORDS[slot]) {
        expect(seenTrack.has(`${r},${c}`)).toBe(false);
      }
      for (const [r, c] of LUDO_YARD_COORDS[slot]) {
        expect(seenTrack.has(`${r},${c}`)).toBe(false);
      }
    }

    // Opposite corners for 2 players: slot 0 (start 0) and slot 2 (start 26)
    const state2p = createInitialLudoState(twoPlayers);
    expect(state2p.players.map((p) => p.slot)).toEqual([0, 2]);
    expect(getTrackIndexForToken(0, 0)).toBe(0);
    expect(getTrackIndexForToken(2, 0)).toBe(26);
    expect(getTrackIndexForToken(2, 30)).toBe(4);
    expect(getTrackIndexForToken(0, -1)).toBeNull();
    expect(getTrackIndexForToken(0, 51)).toBeNull();

    // 4 players use slots 0, 1, 2, 3
    const state4p = createInitialLudoState(fourBots);
    expect(state4p.players.map((p) => p.slot)).toEqual([0, 1, 2, 3]);
    expect(state4p.settings).toEqual(DEFAULT_LUDO_SETTINGS);
  });

  it('spawns on 6 (with bonus roll) and on 1 when spawnOnOneAndSix is enabled, but rejects 1 when disabled', () => {
    // 1. Default (spawnOnOneAndSix = true): roll 1 spawns without bonus roll; roll 6 spawns WITH bonus roll
    const rng1 = createSeededRng([1, 6, 3]);
    let state = createInitialLudoState(twoPlayers, { spawnOnOneAndSix: true }, rng1);

    const roll1 = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng1);
    expect(roll1.ok).toBe(true);
    state = roll1.state;
    expect(state.phase).toBe('choosing_move');
    expect(state.validTokenIndices).toEqual([0, 1, 2, 3]);
    expect(state.mustRollAgain).toBe(false);

    state = applyLudoAction(state, { type: 'MOVE_TOKEN', playerId: 'vinh', tokenIndex: 0 }, rng1).state;
    expect(state.players[0].tokens[0].progress).toBe(0);
    // Turn advances to Ly because 1 does not grant bonus roll
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.phase).toBe('rolling');

    // Ly rolls 6 -> spawns token 0 AND gets bonus roll!
    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'ly' }, rng1).state;
    expect(state.phase).toBe('choosing_move');
    expect(state.mustRollAgain).toBe(true);
    state = applyLudoAction(state, { type: 'MOVE_TOKEN', playerId: 'ly', tokenIndex: 0 }, rng1).state;
    expect(state.players[1].tokens[0].progress).toBe(0);
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.phase).toBe('rolling');
    expect(state.mustRollAgain).toBe(true);

    // 2. spawnOnOneAndSix = false: roll 1 advances turn when all horses are in yard
    const rng2 = createSeededRng([1]);
    let stateClassic = createInitialLudoState(twoPlayers, { spawnOnOneAndSix: false }, rng2);
    stateClassic = applyLudoAction(stateClassic, { type: 'ROLL_DICE', playerId: 'vinh' }, rng2).state;
    expect(stateClassic.phase).toBe('rolling');
    expect(stateClassic.currentPlayerIndex).toBe(1);
    expect(stateClassic.validTokenIndices).toEqual([]);
  });

  it('forfeits turn on 3 consecutive 6s cleanly', () => {
    const rng = createSeededRng([6, 6, 6]);
    let state = createInitialLudoState(twoPlayers, undefined, rng);

    // 1st six -> spawn horse 0
    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.consecutiveSixes).toBe(1);
    state = applyLudoAction(state, { type: 'MOVE_TOKEN', playerId: 'vinh', tokenIndex: 0 }, rng).state;
    expect(state.currentPlayerIndex).toBe(0);

    // 2nd six -> advance horse 0 to progress 6
    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.consecutiveSixes).toBe(2);
    state = applyLudoAction(state, { type: 'MOVE_TOKEN', playerId: 'vinh', tokenIndex: 0 }, rng).state;
    expect(state.players[0].tokens[0].progress).toBe(6);
    expect(state.currentPlayerIndex).toBe(0);

    // 3rd consecutive six -> forfeited immediately!
    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.phase).toBe('rolling');
    expect(state.consecutiveSixes).toBe(0);
    expect(state.mustRollAgain).toBe(false);
    expect(state.validTokenIndices).toEqual([]);
    expect(state.lastBanner).toContain('MẤT LƯỢT');
  });

  it('kicks opponent token outside safe star, sets kick banner, and grants bonus roll', () => {
    const rng = createSeededRng([4]);
    let state = createInitialLudoState(twoPlayers, undefined, rng);

    // Put Vinh (slot 0, start 0) at progress 6 (track 6). Roll 4 -> progress 10 (track 10, NOT safe star!)
    // Put Ly (slot 2, start 26) at progress 36 -> track (26 + 36) % 52 = 10!
    state.players[0].tokens[0].progress = 6;
    state.players[1].tokens[0].progress = 36;
    expect(getTrackIndexForToken(2, 36)).toBe(10);

    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.validTokenIndices).toEqual([0]);

    const moveRes = applyLudoAction(state, { type: 'MOVE_TOKEN', playerId: 'vinh', tokenIndex: 0 }, rng);
    expect(moveRes.ok).toBe(true);
    state = moveRes.state;

    expect(state.players[0].tokens[0].progress).toBe(10);
    expect(state.players[1].tokens[0].progress).toBe(-1); // Kicked back to yard!
    expect(state.players[0].kicks).toBe(1);
    expect(state.lastBanner).toBe('💥 ĐÁ NGỰA VỀ CHUỒNG!');
    expect(state.lastMove?.kicked).toEqual([{ playerId: 'ly', tokenIndex: 0 }]);
    // Bonus roll granted! Still Vinh's turn
    expect(state.currentPlayerIndex).toBe(0);
    expect(state.phase).toBe('rolling');
    expect(state.mustRollAgain).toBe(true);
  });

  it('protects opponent tokens standing on a safe star square', () => {
    const rng = createSeededRng([3]);
    let state = createInitialLudoState(twoPlayers, undefined, rng);

    // Safe star at track 8:
    // Vinh (slot 0) at progress 5 + roll 3 -> progress 8 (track 8, safe star!)
    // Ly (slot 2) at progress 34 -> track (26 + 34) % 52 = 8!
    state.players[0].tokens[0].progress = 5;
    state.players[1].tokens[0].progress = 34;
    expect(getTrackIndexForToken(2, 34)).toBe(8);

    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    state = applyLudoAction(state, { type: 'MOVE_TOKEN', playerId: 'vinh', tokenIndex: 0 }, rng).state;

    expect(state.players[0].tokens[0].progress).toBe(8);
    expect(state.players[1].tokens[0].progress).toBe(34); // Safe! NOT kicked
    expect(state.players[0].kicks).toBe(0);
    expect(state.lastMove?.kicked).toEqual([]);
    // No kick and roll was 3 -> turn advances to Ly
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.mustRollAgain).toBe(false);
  });

  it('requires exact roll to finish at 56, grants bonus roll on finish, detects win, and preserves scores on rematch', () => {
    const rng = createSeededRng([4, 3, 2]);
    let state = createInitialLudoState(twoPlayers, { tokensToWin: 2 }, rng);

    // Vinh has token 0 at progress 53, token 1 at progress 54
    state.players[0].tokens[0].progress = 53;
    state.players[0].tokens[1].progress = 54;

    // 1. Roll 4: 53+4=57 > 56 and 54+4=58 > 56 -> NO valid moves, turn cleanly advances to Ly!
    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.phase).toBe('rolling');

    // Give turn back to Vinh for exact finish checks
    state.currentPlayerIndex = 0;

    // 2. Roll 3: token 0 (53+3=56) is valid, token 1 (54+3=57) is NOT valid!
    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.validTokenIndices).toEqual([0]);

    state = applyLudoAction(state, { type: 'MOVE_TOKEN', playerId: 'vinh', tokenIndex: 0 }, rng).state;
    expect(state.players[0].tokens[0].progress).toBe(56);
    expect(state.players[0].finishedCount).toBe(1);
    expect(state.phase).toBe('rolling');
    expect(state.currentPlayerIndex).toBe(0); // Bonus roll for finishing!
    expect(state.mustRollAgain).toBe(true);

    // 3. Roll 2: token 1 (54+2=56) finishes -> tokensToWin = 2 -> GAME OVER!
    state = applyLudoAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.validTokenIndices).toEqual([1]);
    state = applyLudoAction(state, { type: 'MOVE_TOKEN', playerId: 'vinh', tokenIndex: 1 }, rng).state;

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('vinh');
    expect(state.players[0].finishedCount).toBe(2);
    expect(state.scores.vinh).toBe(1);
    expect(state.scores.ly).toBe(0);

    // 4. REMATCH keeps cumulative scores and resets tokens cleanly
    const rematchRes = applyLudoAction(state, { type: 'REMATCH', playerId: 'vinh' }, rng);
    expect(rematchRes.ok).toBe(true);
    const nextMatch = rematchRes.state;
    expect(nextMatch.phase).toBe('rolling');
    expect(nextMatch.round).toBe(2);
    expect(nextMatch.winnerId).toBeNull();
    expect(nextMatch.scores).toEqual({ vinh: 1, ly: 0 });
    expect(nextMatch.players[0].finishedCount).toBe(0);
    expect(nextMatch.players[0].tokens.every((t) => t.progress === -1)).toBe(true);
  });

  it('Bot AI prioritizes finish > kick > home entry > spawn > safe star', () => {
    const state = createInitialLudoState(fourBots);
    state.phase = 'choosing_move';
    state.lastDice = 3;

    // Token 0 can finish (53 -> 56), Token 1 can kick bot3 (track 10), Token 2 enters home (49 -> 52)
    state.players[0].tokens[0].progress = 53;
    state.players[0].tokens[1].progress = 7;
    state.players[0].tokens[2].progress = 49;
    state.players[2].tokens[0].progress = 36; // slot 2 start 26 + 36 = track 10
    state.validTokenIndices = [0, 1, 2];

    // Should pick token 0 (exact finish)
    expect(getNextLudoBotAction(state)).toEqual({
      type: 'MOVE_TOKEN',
      playerId: 'bot1',
      tokenIndex: 0,
    });

    // Without finish option, should pick token 1 (kick!) over token 2 (enter home)
    state.validTokenIndices = [1, 2];
    expect(getNextLudoBotAction(state)).toEqual({
      type: 'MOVE_TOKEN',
      playerId: 'bot1',
      tokenIndex: 1,
    });

    // Without kick option, should prefer entering home (token 2) over advancing token 3 on track
    state.players[0].tokens[3].progress = 12;
    state.validTokenIndices = [2, 3];
    expect(getNextLudoBotAction(state)).toEqual({
      type: 'MOVE_TOKEN',
      playerId: 'bot1',
      tokenIndex: 2,
    });
  });

  it('completes 25 full 4-Bot games to 100% game_over with zero stalls or invalid actions', () => {
    const TOTAL_GAMES = 25;
    const MAX_ACTIONS_PER_GAME = 4000;
    let totalKicksAcrossGames = 0;

    for (let g = 0; g < TOTAL_GAMES; g++) {
      const rng = createSeededRng([], 1000 + g * 97);
      const spawnOnOneAndSix = g % 5 !== 0; // Test both VN (1 & 6) and classic (6 only) modes!
      let state = createInitialLudoState(
        fourBots,
        { tokensToWin: 4, spawnOnOneAndSix },
        rng
      );

      let steps = 0;
      while (state.phase !== 'game_over' && steps < MAX_ACTIONS_PER_GAME) {
        const action = getNextLudoBotAction(state);
        expect(action).not.toBeNull();
        const res = applyLudoAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).toBeTruthy();
      const winner = state.players.find((p) => p.id === state.winnerId);
      expect(winner).toBeDefined();
      expect(winner!.finishedCount).toBe(4);
      totalKicksAcrossGames += state.players.reduce((sum, p) => sum + p.kicks, 0);
    }

    // Sanity check: kicks actively happen across 25 4-player games
    expect(totalKicksAcrossGames).toBeGreaterThan(20);
  });
});
