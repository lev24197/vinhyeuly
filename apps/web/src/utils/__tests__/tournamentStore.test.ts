import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearTournament,
  createTournament,
  getNextTournamentGameId,
  getTournamentSummaryLabel,
  loadTournament,
  recordTournamentRoundResult,
} from '../tournamentStore';
import { loadCoupleProgress, resetCoupleProgress } from '../coupleProgress';

describe('tournamentStore — BO3 / BO5 Couple Tournament Cup', () => {
  beforeEach(() => {
    clearTournament();
    resetCoupleProgress();
  });

  it('creates a BO3 tournament cleanly and supports early 2-0 clinching', () => {
    const cup = createTournament({
      format: 'bo3',
      gameIds: ['caro', 'oanquan', 'crazy8'],
      player1Name: 'Vinh',
      player2Name: 'Ly',
      stakeDare: 'Khao trà sữa full topping 🍹',
    });

    expect(cup.format).toBe('bo3');
    expect(cup.targetWins).toBe(2);
    expect(cup.rounds).toHaveLength(3);
    expect(cup.status).toBe('active');
    expect(getNextTournamentGameId(cup)).toBe('caro');
    expect(getTournamentSummaryLabel(cup)).toBe('BO3 · 0-0');

    // Unrelated game must not overwrite Round 1
    const ignored = recordTournamentRoundResult('poker', 'p1');
    expect(ignored?.p1Wins).toBe(0);
    expect(getNextTournamentGameId(ignored)).toBe('caro');

    // Round 1 -> P1 wins (1-0)
    const afterR1 = recordTournamentRoundResult('caro', 'p1')!;
    expect(afterR1.p1Wins).toBe(1);
    expect(afterR1.p2Wins).toBe(0);
    expect(afterR1.status).toBe('active');
    expect(getNextTournamentGameId(afterR1)).toBe('oanquan');

    // Round 2 -> P1 wins (2-0) -> early clinch without needing Round 3!
    const afterR2 = recordTournamentRoundResult('oanquan', 'p1')!;
    expect(afterR2.p1Wins).toBe(2);
    expect(afterR2.p2Wins).toBe(0);
    expect(afterR2.status).toBe('finished');
    expect(afterR2.champion).toBe('p1');
    expect(getNextTournamentGameId(afterR2)).toBeNull();
    expect(loadCoupleProgress().totalTournamentsWon).toBe(1);
  });

  it('handles draws cleanly by extending with a tiebreaker round until a player clinches', () => {
    createTournament({
      format: 'bo3',
      gameIds: ['caro', 'chess', 'hangman'],
      player1Name: 'Vinh',
      player2Name: 'Ly',
    });

    const r1 = recordTournamentRoundResult('caro', 'draw')!;
    expect(r1.p1Wins).toBe(0);
    expect(r1.p2Wins).toBe(0);
    expect(r1.rounds[0].winner).toBe('draw');
    expect(r1.status).toBe('active');

    const r2 = recordTournamentRoundResult('chess', 'p1')!;
    expect(r2.p1Wins).toBe(1);

    // Round 3 ends 1-1 -> tiebreaker Round 4 auto-appended so Cup never stalls!
    const r3 = recordTournamentRoundResult('hangman', 'p2')!;
    expect(r3.p1Wins).toBe(1);
    expect(r3.p2Wins).toBe(1);
    expect(r3.status).toBe('active');
    expect(r3.rounds).toHaveLength(4);
    expect(getNextTournamentGameId(r3)).toBe('caro');

    // Decider Round 4 -> P2 clinches 2-1
    const r4 = recordTournamentRoundResult('caro', 'p2')!;
    expect(r4.status).toBe('finished');
    expect(r4.champion).toBe('p2');
    expect(r4.p2Wins).toBe(2);
  });

  it('creates a BO5 tournament (first to 3 wins), clinches 3-0, and clears cleanly', () => {
    const cup = createTournament({
      format: 'bo5',
      gameIds: ['tienlen', 'uno', 'oanquan', 'game2048', 'truthordare'],
      player1Name: 'Vinh',
      player2Name: 'Ly',
    });
    expect(cup.targetWins).toBe(3);
    expect(cup.rounds).toHaveLength(5);

    recordTournamentRoundResult('tienlen', 'p2');
    recordTournamentRoundResult('uno', 'p2');
    const finished = recordTournamentRoundResult('oanquan', 'p2')!;

    expect(finished.status).toBe('finished');
    expect(finished.champion).toBe('p2');
    expect(finished.p2Wins).toBe(3);
    expect(loadTournament()?.champion).toBe('p2');

    clearTournament();
    expect(loadTournament()).toBeNull();
  });
});
