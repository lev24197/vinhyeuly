import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_RPSLS_SETTINGS,
  RPSLS_ELEMENTS_CHOICES,
  applyRpslsAction,
  createInitialRpslsState,
  getNextRpslsBotAction,
  getPendingRpslsBotPlayerId,
  resolveRpslsPair,
  type RpslsChoice,
} from '../rpsls/index.js';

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

describe('rpsls (Kéo Búa Bao Siêu Cấp) engine', () => {
  it('resolves all 25 5-element matchups accurately with Vietnamese flavor text', () => {
    const expectedWins = new Set<string>([
      'scissors:paper',
      'scissors:lizard',
      'paper:rock',
      'paper:spock',
      'rock:scissors',
      'rock:lizard',
      'lizard:spock',
      'lizard:paper',
      'spock:scissors',
      'spock:rock',
    ]);

    let drawCount = 0;
    let aWinCount = 0;
    let bWinCount = 0;

    for (const a of RPSLS_ELEMENTS_CHOICES) {
      for (const b of RPSLS_ELEMENTS_CHOICES) {
        const res = resolveRpslsPair(a, b);
        expect(res.flavorText.length).toBeGreaterThan(5);

        if (a === b) {
          drawCount += 1;
          expect(res.outcome).toBe('draw');
          expect(res.winningChoice).toBeNull();
          expect(res.losingChoice).toBeNull();
        } else if (expectedWins.has(`${a}:${b}`)) {
          aWinCount += 1;
          expect(res.outcome).toBe('a');
          expect(res.winningChoice).toBe(a);
          expect(res.losingChoice).toBe(b);
        } else {
          bWinCount += 1;
          expect(expectedWins.has(`${b}:${a}`)).toBe(true);
          expect(res.outcome).toBe('b');
          expect(res.winningChoice).toBe(b);
          expect(res.losingChoice).toBe(a);
        }
      }
    }

    expect(drawCount).toBe(5);
    expect(aWinCount).toBe(10);
    expect(bWinCount).toBe(10);
    expect(drawCount + aWinCount + bWinCount).toBe(25);

    expect(resolveRpslsPair('rock', 'scissors').flavorText).toBe('Búa đập nát Kéo!');
    expect(resolveRpslsPair('paper', 'rock').flavorText).toBe('Bao bọc kín Búa!');
    expect(resolveRpslsPair('spock', 'rock').flavorText).toBe('Spock làm bốc hơi Búa!');
    expect(resolveRpslsPair('lizard', 'paper').flavorText).toBe('Thằn Lằn ăn gọn Bao!');
    expect(resolveRpslsPair('rock', 'spock').flavorText).toBe('Spock làm bốc hơi Búa!');
  });

  it('enforces simultaneous secret lock-in, classic3 choice guard, and bluffs', () => {
    const rng = createSeededRng(42);
    let state = createInitialRpslsState(
      [
        { id: 'p1', name: 'Anh', avatarId: 'fox', isBot: false },
        { id: 'p2', name: 'Em', avatarId: 'bunny', isBot: false },
      ],
      DEFAULT_RPSLS_SETTINGS,
      rng,
    );

    expect(state.mode).toBe('classic3');
    expect(state.targetWins).toBe(3);
    expect(state.phase).toBe('choosing');

    // Lizard/Spock rejected in classic3 mode
    const invalidSpock = applyRpslsAction(
      state,
      { type: 'SUBMIT_CHOICE', playerId: 'p1', choice: 'spock' },
      rng,
    );
    expect(invalidSpock.ok).toBe(false);

    // Mind-game bluff works during choosing
    const bluffRes = applyRpslsAction(
      state,
      { type: 'SEND_BLUFF', playerId: 'p1', text: 'Anh ra Búa đó 😏' },
      rng,
    );
    expect(bluffRes.ok).toBe(true);
    state = bluffRes.state;
    expect(state.players[0].bluffText).toBe('Anh ra Búa đó 😏');

    // Player 1 locks in secretly -> phase stays 'choosing'
    const lock1 = applyRpslsAction(
      state,
      { type: 'SUBMIT_CHOICE', playerId: 'p1', choice: 'paper' },
      rng,
    );
    expect(lock1.ok).toBe(true);
    state = lock1.state;
    expect(state.phase).toBe('choosing');
    expect(state.submissions.p1).toBe('paper');
    expect(state.lastOutcome).toBeNull();

    // Double submission rejected
    const doubleLock = applyRpslsAction(
      state,
      { type: 'SUBMIT_CHOICE', playerId: 'p1', choice: 'rock' },
      rng,
    );
    expect(doubleLock.ok).toBe(false);

    // Player 2 locks in -> immediately transitions to 'reveal'
    const lock2 = applyRpslsAction(
      state,
      { type: 'SUBMIT_CHOICE', playerId: 'p2', choice: 'rock' },
      rng,
    );
    expect(lock2.ok).toBe(true);
    state = lock2.state;
    expect(state.phase).toBe('reveal');
    expect(state.lastOutcome?.winnerId).toBe('p1');
    expect(state.lastOutcome?.flavorText).toBe('Bao bọc kín Búa!');
    expect(state.players[0].wins).toBe(1);
    expect(state.players[0].streak).toBe(1);
    expect(state.scores.p1).toBe(1);

    // Bluff rejected outside choosing
    const lateBluff = applyRpslsAction(
      state,
      { type: 'SEND_BLUFF', playerId: 'p2', text: 'Muộn rồi' },
      rng,
    );
    expect(lateBluff.ok).toBe(false);

    // NEXT_ROUND resets submissions and bluffs
    const nextRes = applyRpslsAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng);
    expect(nextRes.ok).toBe(true);
    state = nextRes.state;
    expect(state.phase).toBe('choosing');
    expect(state.roundNumber).toBe(2);
    expect(state.submissions).toEqual({});
    expect(state.players[0].bluffText).toBeNull();
  });

  it('completes a BO5 match with win streaks, mode switch, and rematch cleanly', () => {
    const rng = createSeededRng(77);
    let state = createInitialRpslsState(
      [
        { id: 'p1', name: 'Minh', avatarId: 'fox', isBot: false },
        { id: 'p2', name: 'Linh', avatarId: 'bunny', isBot: false },
      ],
      { mode: 'classic3', targetWins: 3 },
      rng,
    );

    // Switch to elements5 mode
    const switchRes = applyRpslsAction(
      state,
      { type: 'SWITCH_MODE', playerId: 'p1', mode: 'elements5' },
      rng,
    );
    expect(switchRes.ok).toBe(true);
    state = switchRes.state;
    expect(state.mode).toBe('elements5');
    expect(state.roundNumber).toBe(1);

    const scriptedRounds: Array<[RpslsChoice, RpslsChoice]> = [
      ['spock', 'rock'],     // p1 wins (1-0, streak 1)
      ['lizard', 'lizard'],  // draw (1-0, streak preserved)
      ['lizard', 'spock'],   // p1 wins (2-0, streak 2)
      ['scissors', 'lizard'], // p1 wins (3-0, streak 3 -> targetWins reached)
    ];

    for (const [c1, c2] of scriptedRounds) {
      state = applyRpslsAction(state, { type: 'SUBMIT_CHOICE', playerId: 'p1', choice: c1 }, rng).state;
      state = applyRpslsAction(state, { type: 'SUBMIT_CHOICE', playerId: 'p2', choice: c2 }, rng).state;
      expect(state.phase).toBe('reveal');
      state = applyRpslsAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng).state;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('p1');
    expect(state.players[0].wins).toBe(3);
    expect(state.players[0].streak).toBe(3);
    expect(state.players[0].bestStreak).toBe(3);
    expect(state.history.length).toBe(4);

    // Rematch resets scores while keeping elements5 mode
    const rematchRes = applyRpslsAction(state, { type: 'REMATCH', playerId: 'p2' }, rng);
    expect(rematchRes.ok).toBe(true);
    expect(rematchRes.state.mode).toBe('elements5');
    expect(rematchRes.state.phase).toBe('choosing');
    expect(rematchRes.state.winnerId).toBeNull();
    expect(rematchRes.state.players[0].wins).toBe(0);
    expect(rematchRes.state.history).toEqual([]);
  });

  it('exposes exact O(1) getPendingRpslsBotPlayerId parity for Human vs Bot', () => {
    const rng = createSeededRng(101);
    let state = createInitialRpslsState(
      [
        { id: 'human', name: 'Bạn', avatarId: 'fox', isBot: false },
        { id: 'bot', name: 'Bot', avatarId: 'cat', isBot: true },
      ],
      { mode: 'elements5', targetWins: 3 },
      rng,
    );

    // Choosing phase: bot is pending immediately
    expect(getPendingRpslsBotPlayerId(state)).toBe('bot');

    // Run bot until bot submits its choice (may optionally bluff once first)
    let botSteps = 0;
    while (getPendingRpslsBotPlayerId(state) === 'bot' && botSteps < 5) {
      const act = getNextRpslsBotAction(state, rng);
      expect(act).not.toBeNull();
      const res = applyRpslsAction(state, act!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      botSteps += 1;
    }
    expect(state.submissions.bot).toBeDefined();
    expect(getPendingRpslsBotPlayerId(state)).toBeNull();

    // Human locks in -> transitions to 'reveal' -> bot MUST stay idle so human sees reveal!
    state = applyRpslsAction(
      state,
      { type: 'SUBMIT_CHOICE', playerId: 'human', choice: 'spock' },
      rng,
    ).state;
    expect(state.phase).toBe('reveal');
    expect(getPendingRpslsBotPlayerId(state)).toBeNull();
    expect(getNextRpslsBotAction(state, rng)).toBeNull();
  });

  it('completes Bot-vs-Bot simulations cleanly in both classic3 and elements5 with 0 stalls', () => {
    const modes: Array<'classic3' | 'elements5'> = ['classic3', 'elements5'];

    for (const mode of modes) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const rng = createSeededRng(seed * 997 + (mode === 'elements5' ? 50 : 0));
        let state = createInitialRpslsState(
          [
            { id: 'bot1', name: 'Bot Đỏ', avatarId: 'fox', isBot: true },
            { id: 'bot2', name: 'Bot Xanh', avatarId: 'cat', isBot: true },
          ],
          { mode, targetWins: 3 },
          rng,
        );

        let steps = 0;
        while (state.phase !== 'game_over' && steps < 240) {
          const pendingBotId = getPendingRpslsBotPlayerId(state);
          expect(pendingBotId).not.toBeNull();
          const action = getNextRpslsBotAction(state, rng);
          expect(action).not.toBeNull();
          expect(action!.playerId).toBe(pendingBotId);
          const res = applyRpslsAction(state, action!, rng);
          expect(res.ok).toBe(true);
          state = res.state;
          steps += 1;
        }

        expect(state.phase).toBe('game_over');
        expect(state.winnerId).not.toBeNull();
        expect(getPendingRpslsBotPlayerId(state)).toBeNull();
        expect(getNextRpslsBotAction(state, rng)).toBeNull();
      }
    }
  });
});
