import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DOMINO_SETTINGS,
  DOMINO_TOTAL_TILES,
  applyDominoAction,
  countAllDominoTiles,
  createDominoSet,
  createInitialDominoState,
  findBestDominoMove,
  getNextDominoBotAction,
  getPendingDominoBotPlayerId,
  type DominoCreatePlayerInput,
} from '../domino/index.js';

const TWO_HUMANS: DominoCreatePlayerInput[] = [
  { id: 'p1', name: 'Bé Gấu', avatarId: 'peach', isBot: false },
  { id: 'p2', name: 'Bé Mèo', avatarId: 'bunny', isBot: false },
];

const TWO_BOTS: DominoCreatePlayerInput[] = [
  { id: 'bot-a', name: 'Bot Domino A', avatarId: 'peach', isBot: true },
  { id: 'bot-b', name: 'Bot Domino B', avatarId: 'bunny', isBot: true },
];

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Domino Double-Six Engine & Tactical Bot', () => {
  it('generates 28 unique Double-Six tiles and deals exact 7-7-14 split preserving conservation', () => {
    const set = createDominoSet();
    expect(set).toHaveLength(DOMINO_TOTAL_TILES);
    const uniqueIds = new Set(set.map((t) => t.id));
    expect(uniqueIds.size).toBe(28);

    const state = createInitialDominoState(TWO_HUMANS, undefined, createSeededRng(101));
    expect(state.settings).toEqual(DEFAULT_DOMINO_SETTINGS);
    expect(state.players[0].hand).toHaveLength(7);
    expect(state.players[1].hand).toHaveLength(7);
    expect(state.boneyard).toHaveLength(14);
    expect(countAllDominoTiles(state)).toBe(28);
  });

  it('enforces wrong-turn guard, automatic orientation flip on Left/Right play, and rejects mismatched tiles', () => {
    const base = createInitialDominoState(TWO_HUMANS, undefined, createSeededRng(202));

    // Craft controlled hands to test exact Left & Right orientation flipping
    const staged = {
      ...base,
      players: [
        {
          ...base.players[0],
          hand: [
            { id: '2-5', a: 2, b: 5 },
            { id: '0-2', a: 0, b: 2 },
          ],
        },
        {
          ...base.players[1],
          hand: [
            { id: '3-5', a: 3, b: 5 }, // Must flip to [5|3] on rightEnd=5!
            { id: '1-6', a: 1, b: 6 }, // Non-matching
          ],
        },
      ],
    };

    // Wrong-turn actor guard
    const wrongTurn = applyDominoAction(staged, {
      type: 'PLAY_TILE',
      playerId: 'p2',
      tileId: '3-5',
      side: 'right',
    });
    expect(wrongTurn.ok).toBe(false);

    // P1 opens with [2|5]
    const openRes = applyDominoAction(staged, {
      type: 'PLAY_TILE',
      playerId: 'p1',
      tileId: '2-5',
      side: 'right',
    });
    expect(openRes.ok).toBe(true);
    expect(openRes.state.leftEnd).toBe(2);
    expect(openRes.state.rightEnd).toBe(5);

    // P2 tries mismatched [1|6] -> rejected!
    const badMatch = applyDominoAction(openRes.state, {
      type: 'PLAY_TILE',
      playerId: 'p2',
      tileId: '1-6',
      side: 'right',
    });
    expect(badMatch.ok).toBe(false);

    // P2 plays [3|5] on rightEnd=5 -> auto-flips to [5|3] so new rightEnd=3!
    const flipRes = applyDominoAction(openRes.state, {
      type: 'PLAY_TILE',
      playerId: 'p2',
      tileId: '3-5',
      side: 'right',
    });
    expect(flipRes.ok).toBe(true);
    expect(flipRes.state.chain[1].left).toBe(5);
    expect(flipRes.state.chain[1].right).toBe(3);
    expect(flipRes.state.leftEnd).toBe(2);
    expect(flipRes.state.rightEnd).toBe(3);

    // P1 plays [0|2] on leftEnd=2 -> oriented [0|2], hand becomes empty -> instant victory!
    const winRes = applyDominoAction(flipRes.state, {
      type: 'PLAY_TILE',
      playerId: 'p1',
      tileId: '0-2',
      side: 'left',
    });
    expect(winRes.ok).toBe(true);
    expect(winRes.state.phase).toBe('game_over');
    expect(winRes.state.winnerId).toBe('p1');
    expect(winRes.state.leftEnd).toBe(0);
    expect(winRes.state.matchWins.p1).toBe(1);
  });

  it('handles boneyard DRAW_TILE when stuck and Blocked-Board lowest-pip tiebreak on consecutive PASS_TURN', () => {
    const base = createInitialDominoState(TWO_HUMANS, undefined, createSeededRng(303));
    const stuckState = {
      ...base,
      chain: [{ id: '6-6', left: 6, right: 6, isDouble: true, playedBy: 'p2' }],
      leftEnd: 6,
      rightEnd: 6,
      boneyard: [{ id: '0-0', a: 0, b: 0 }],
      currentPlayerIndex: 0 as const,
      players: [
        { ...base.players[0], hand: [{ id: '1-2', a: 1, b: 2 }] }, // 3 pips (no 6)
        { ...base.players[1], hand: [{ id: '4-5', a: 4, b: 5 }] }, // 9 pips (no 6)
      ],
    };

    // Cannot pass while boneyard still has tiles
    const earlyPass = applyDominoAction(stuckState, { type: 'PASS_TURN', playerId: 'p1' });
    expect(earlyPass.ok).toBe(false);

    // Hint recommends DRAW_TILE
    expect(findBestDominoMove(stuckState).type).toBe('DRAW_TILE');

    // Draw last boneyard tile [0|0] -> still no match, boneyard now empty!
    const drawRes = applyDominoAction(stuckState, { type: 'DRAW_TILE', playerId: 'p1' });
    expect(drawRes.ok).toBe(true);
    expect(drawRes.state.boneyard).toHaveLength(0);
    expect(drawRes.state.players[0].hand).toHaveLength(2);
    expect(drawRes.state.currentPlayerIndex).toBe(0);

    // Now P1 passes -> P2 passes -> Blocked Board! P1 (3 pips) beats P2 (9 pips)!
    const pass1 = applyDominoAction(drawRes.state, { type: 'PASS_TURN', playerId: 'p1' });
    expect(pass1.ok).toBe(true);
    expect(pass1.state.phase).toBe('playing');
    expect(pass1.state.currentPlayerIndex).toBe(1);

    const pass2 = applyDominoAction(pass1.state, { type: 'PASS_TURN', playerId: 'p2' });
    expect(pass2.ok).toBe(true);
    expect(pass2.state.phase).toBe('game_over');
    expect(pass2.state.winnerId).toBe('p1');
  });

  it('completes 6 full Bot-vs-Bot Dominoes matches cleanly with exact O(1) parity & REMATCH', () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const rng = createSeededRng(seed * 997);
      let state = createInitialDominoState(TWO_BOTS, undefined, rng);
      let steps = 0;

      while (state.phase === 'playing' && steps < 90) {
        const pending = getPendingDominoBotPlayerId(state);
        expect(pending).toBe(state.players[state.currentPlayerIndex].id);

        const action = getNextDominoBotAction(state);
        expect(action).not.toBeNull();
        const res = applyDominoAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        expect(countAllDominoTiles(state)).toBe(28);
        steps += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(getPendingDominoBotPlayerId(state)).toBeNull();
      expect(steps).toBeLessThan(90);

      // Verify rematch alternates starter & deals fresh 28 tiles
      const rematch = applyDominoAction(state, { type: 'REMATCH', playerId: 'bot-a' }, rng);
      expect(rematch.ok).toBe(true);
      expect(rematch.state.phase).toBe('playing');
      expect(rematch.state.roundNumber).toBe(2);
      expect(rematch.state.currentPlayerIndex).toBe(1);
      expect(countAllDominoTiles(rematch.state)).toBe(28);
    }
  });
});
