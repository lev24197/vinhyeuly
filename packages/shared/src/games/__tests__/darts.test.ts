import { describe, expect, it } from 'vitest';
import {
  DARTS_SECTOR_ORDER,
  DEFAULT_DARTS_SETTINGS,
  applyDartsAction,
  createInitialDartsState,
  getCheckoutSuggestion,
  getCheckoutTargets,
  getDartTargetCoordinates,
  getNextDartsBotAction,
  scoreDartCoordinates,
} from '../darts/index.js';

const PLAYERS = [
  { id: 'p1', name: 'Anh', avatarId: 'cat', color: '#FF6B8B', isBot: false },
  { id: 'p2', name: 'Em', avatarId: 'bunny', color: '#38BDF8', isBot: true },
];

describe('Darts 301/501 shared engine', () => {
  it('scores Bullseye 50, Outer Bull 25, Triple 20, Double ring, Single bed, and Miss accurately', () => {
    expect(scoreDartCoordinates(0, 0)).toMatchObject({
      sector: 25,
      multiplier: 2,
      points: 50,
      label: 'BULL 50',
      isBullseye: true,
    });

    expect(scoreDartCoordinates(0.05, 0.03)).toMatchObject({
      points: 50,
      label: 'BULL 50',
      isBullseye: true,
    });

    expect(scoreDartCoordinates(0, -0.1)).toMatchObject({
      sector: 25,
      multiplier: 1,
      points: 25,
      label: 'BULL 25',
      isBullseye: true,
    });

    // 12 o'clock Triple 20 = 60
    expect(scoreDartCoordinates(0, -0.6)).toMatchObject({
      sector: 20,
      multiplier: 3,
      points: 60,
      label: 'T20',
      isBullseye: false,
    });

    // Cardinal compass sectors: 12=20, 3=6, 6=3, 9=11
    expect(scoreDartCoordinates(0, -0.8)).toMatchObject({ sector: 20, multiplier: 1, points: 20, label: 'S20' });
    expect(scoreDartCoordinates(0.8, 0)).toMatchObject({ sector: 6, multiplier: 1, points: 6, label: 'S6' });
    expect(scoreDartCoordinates(0, 0.8)).toMatchObject({ sector: 3, multiplier: 1, points: 3, label: 'S3' });
    expect(scoreDartCoordinates(-0.8, 0)).toMatchObject({ sector: 11, multiplier: 1, points: 11, label: 'S11' });

    // Double ring at 12 o'clock (D20 = 40)
    expect(scoreDartCoordinates(0, -0.95)).toMatchObject({
      sector: 20,
      multiplier: 2,
      points: 40,
      label: 'D20',
    });

    // Outside outer double ring (> 1.00) -> MISS
    expect(scoreDartCoordinates(1.05, 0)).toMatchObject({
      sector: 0,
      multiplier: 0,
      points: 0,
      label: 'MISS',
      isBullseye: false,
    });
  });

  it('round-trips every official dartboard sector across Single, Double, and Triple rings', () => {
    expect(DARTS_SECTOR_ORDER).toHaveLength(20);
    for (const sector of DARTS_SECTOR_ORDER) {
      for (const mult of [1, 2, 3] as const) {
        const pos = getDartTargetCoordinates(sector, mult);
        const res = scoreDartCoordinates(pos.x, pos.y);
        expect(res.sector).toBe(sector);
        expect(res.multiplier).toBe(mult);
        expect(res.points).toBe(sector * mult);
      }
    }
  });

  it('generates valid checkout suggestions including T20 -> T20 -> BULL 50 for 170', () => {
    expect(getCheckoutSuggestion(170, 3)).toBe('T20 → T20 → BULL 50');
    const targets170 = getCheckoutTargets(170, 3);
    expect(targets170.reduce((sum, t) => sum + t.points, 0)).toBe(170);

    expect(getCheckoutSuggestion(50, 1)).toBe('BULL 50');
    expect(getCheckoutSuggestion(20, 1)).toBe('S20');
    expect(getCheckoutSuggestion(32, 1)).toBe('D16');

    const setup301 = getCheckoutTargets(301, 3);
    expect(setup301).toHaveLength(3);
    expect(setup301[0].label).toBe('T20');
  });

  it('tracks 3-dart visits, 180 callout, turn rotation, and rejects out-of-turn throws', () => {
    let state = createInitialDartsState(PLAYERS);
    expect(state.settings).toEqual(DEFAULT_DARTS_SETTINGS);
    expect(state.players[0].score).toBe(301);

    // Out-of-turn throw by p2 rejected
    const bad = applyDartsAction(state, { type: 'THROW_DART', playerId: 'p2', x: 0, y: 0 });
    expect(bad.ok).toBe(false);

    // Three T20 darts = 180!
    const t20 = getDartTargetCoordinates(20, 3);
    for (let i = 0; i < 3; i++) {
      const res = applyDartsAction(state, { type: 'THROW_DART', playerId: 'p1', x: t20.x, y: t20.y });
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.players[0].score).toBe(121);
    expect(state.players[0].highTurn).toBe(180);
    expect(state.players[0].dartsThrown).toBe(3);
    expect(state.lastBanner).toContain('180');
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.dartsLeftInTurn).toBe(3);
  });

  it('restores turnStartScore and passes turn immediately on BUST (< 0)', () => {
    let state = createInitialDartsState(PLAYERS, { startScore: 101 });
    const t20 = getDartTargetCoordinates(20, 3); // 60 pts

    // Dart 1: 101 - 60 = 41
    let res = applyDartsAction(state, { type: 'THROW_DART', playerId: 'p1', x: t20.x, y: t20.y });
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.players[0].score).toBe(41);
    expect(state.dartsLeftInTurn).toBe(2);

    // Dart 2: 41 - 60 = -19 -> BUST! Restores to 101 and passes turn to p2
    res = applyDartsAction(state, { type: 'THROW_DART', playerId: 'p1', x: t20.x, y: t20.y });
    expect(res.ok).toBe(true);
    state = res.state;

    expect(state.players[0].score).toBe(101);
    expect(state.lastThrow?.busted).toBe(true);
    expect(state.lastBanner).toContain('BUST');
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.dartsLeftInTurn).toBe(3);
  });

  it('triggers immediate win on exact 0 and supports 301/501 REMATCH preserving cumulative wins', () => {
    let state = createInitialDartsState(PLAYERS, { startScore: 101 });
    const bull = getDartTargetCoordinates(25, 2); // 50
    const s1 = getDartTargetCoordinates(1, 1); // 1

    state = applyDartsAction(state, { type: 'THROW_DART', playerId: 'p1', x: bull.x, y: bull.y }).state;
    state = applyDartsAction(state, { type: 'THROW_DART', playerId: 'p1', x: bull.x, y: bull.y }).state;
    const winRes = applyDartsAction(state, { type: 'THROW_DART', playerId: 'p1', x: s1.x, y: s1.y });
    expect(winRes.ok).toBe(true);
    state = winRes.state;

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.players[0].score).toBe(0);
    expect(state.players[0].bullseyes).toBe(2);
    expect(state.players[0].wins).toBe(1);
    expect(state.scores.p1).toBe(1);
    expect(getNextDartsBotAction(state)).toBeNull();

    // Rematch into 501 mode
    const rematch = applyDartsAction(state, { type: 'REMATCH', playerId: 'p1', startScore: 501 });
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.settings.startScore).toBe(501);
    expect(rematch.state.players[0].score).toBe(501);
    expect(rematch.state.players[0].wins).toBe(1);
    expect(rematch.state.scores.p1).toBe(1);
  });

  it('completes full Bot-vs-Bot 301 and 501 games cleanly with 0 stalls', () => {
    const bots = [
      { id: 'b1', name: 'Bot A', avatarId: 'fox', color: '#FF6B8B', isBot: true },
      { id: 'b2', name: 'Bot B', avatarId: 'panda', color: '#38BDF8', isBot: true },
    ];

    for (const startScore of [301, 501] as const) {
      let state = createInitialDartsState(bots, { startScore });
      let steps = 0;
      while (state.phase === 'playing' && steps < 250) {
        const action = getNextDartsBotAction(state);
        expect(action).not.toBeNull();
        const res = applyDartsAction(state, action!);
        expect(res.ok).toBe(true);
        state = res.state;
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      const winner = state.players.find((p) => p.id === state.winnerId);
      expect(winner?.score).toBe(0);
      expect(getNextDartsBotAction(state)).toBeNull();
    }
  });
});
