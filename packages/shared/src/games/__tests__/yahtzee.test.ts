import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_YAHTZEE_SETTINGS,
  YAHTZEE_ALL_CATEGORIES,
  applyYahtzeeAction,
  calculateYahtzeeCategoryScore,
  computeYahtzeeTotals,
  createEmptyYahtzeeScorecard,
  createInitialYahtzeeState,
  getNextYahtzeeBotAction,
  type YahtzeeAction,
} from '../yahtzee/index.js';

function createSeededRng(diceQueue: number[], seed = 99): RngProvider {
  let idx = 0;
  let s = seed >>> 0;
  let nowMs = 1_700_000_000_000;
  const nextU32 = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s;
  };
  return {
    rollDie: () => (idx < diceQueue.length ? diceQueue[idx++] : (nextU32() % 6) + 1),
    nextFloat: () => nextU32() / 4294967296,
    now: () => {
      nowMs += 100;
      return nowMs;
    },
  };
}

const twoPlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#F43F5E', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#10B981', isBot: false },
];

const fourBots = [
  { id: 'b1', name: 'Gấu', avatarId: 'bear', color: '#F43F5E', isBot: true },
  { id: 'b2', name: 'Thỏ', avatarId: 'bunny', color: '#F97316', isBot: true },
  { id: 'b3', name: 'Mèo', avatarId: 'cat', color: '#10B981', isBot: true },
  { id: 'b4', name: 'Cáo', avatarId: 'fox', color: '#3B82F6', isBot: true },
];

describe('Yahtzee 5 Viên Engine', () => {
  it('scores all 13 categories and triggers +35 Upper Bonus at >= 63 accurately', () => {
    expect(YAHTZEE_ALL_CATEGORIES).toHaveLength(13);
    expect(DEFAULT_YAHTZEE_SETTINGS.maxRollsPerTurn).toBe(3);

    expect(calculateYahtzeeCategoryScore([6, 6, 6, 2, 1], 'sixes')).toBe(18);
    expect(calculateYahtzeeCategoryScore([4, 4, 4, 2, 5], 'three_of_kind')).toBe(19);
    expect(calculateYahtzeeCategoryScore([5, 5, 5, 5, 2], 'four_of_kind')).toBe(22);
    expect(calculateYahtzeeCategoryScore([3, 3, 3, 6, 6], 'full_house')).toBe(25);
    expect(calculateYahtzeeCategoryScore([1, 2, 3, 4, 6], 'small_straight')).toBe(30);
    expect(calculateYahtzeeCategoryScore([2, 3, 4, 5, 6], 'large_straight')).toBe(40);
    expect(calculateYahtzeeCategoryScore([6, 6, 6, 6, 6], 'yahtzee')).toBe(50);
    expect(calculateYahtzeeCategoryScore([1, 3, 4, 5, 6], 'chance')).toBe(19);

    const card = createEmptyYahtzeeScorecard();
    card.ones = 3;
    card.twos = 6;
    card.threes = 9;
    card.fours = 12;
    card.fives = 15;
    card.sixes = 18; // sum = 63 -> +35 bonus!
    const totals = computeYahtzeeTotals(card);
    expect(totals.upperSubtotal).toBe(63);
    expect(totals.upperBonus).toBe(35);
    expect(totals.totalScore).toBe(98);
  });

  it('supports up to 3 rolls, toggle_hold preservation, category scoring, and unknown action guard', () => {
    // 1st roll: [6, 6, 2, 3, 4], hold indices 0 & 1, 2nd roll replaces 2,3,4 with [6, 6, 6] -> YAHTZEE!
    const rng = createSeededRng([6, 6, 2, 3, 4, 6, 6, 6]);
    let state = createInitialYahtzeeState(twoPlayers, undefined, rng);

    // Cannot score before rolling
    expect(
      applyYahtzeeAction(state, { type: 'score_category', playerId: 'vinh', category: 'chance' }, rng)
        .ok
    ).toBe(false);

    state = applyYahtzeeAction(state, { type: 'roll_dice', playerId: 'vinh' }, rng).state;
    expect(state.dice).toEqual([6, 6, 2, 3, 4]);
    expect(state.rollsLeft).toBe(2);

    state = applyYahtzeeAction(state, { type: 'toggle_hold', playerId: 'vinh', dieIndex: 0 }, rng).state;
    state = applyYahtzeeAction(state, { type: 'toggle_hold', playerId: 'vinh', dieIndex: 1 }, rng).state;
    expect(state.held).toEqual([true, true, false, false, false]);

    state = applyYahtzeeAction(state, { type: 'roll_dice', playerId: 'vinh' }, rng).state;
    expect(state.dice).toEqual([6, 6, 6, 6, 6]);
    expect(state.rollsLeft).toBe(1);

    state = applyYahtzeeAction(
      state,
      { type: 'score_category', playerId: 'vinh', category: 'yahtzee' },
      rng
    ).state;
    expect(state.players[0].scorecard.yahtzee).toBe(50);
    expect(state.players[0].totalScore).toBe(50);
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.rollsLeft).toBe(3);

    // Unknown action rejected safely
    expect(
      applyYahtzeeAction(
        state,
        { type: 'bad_action', playerId: 'ly' } as unknown as YahtzeeAction,
        rng
      ).ok
    ).toBe(false);
  });

  it('completes 6 full 4-Bot matches (52 turns each) cleanly with 0 stalls', () => {
    for (let g = 0; g < 6; g++) {
      const rng = createSeededRng([], 700 + g * 43);
      let state = createInitialYahtzeeState(fourBots, undefined, rng);

      let steps = 0;
      while (state.phase !== 'game_over' && steps < 900) {
        const action = getNextYahtzeeBotAction(state);
        expect(action).not.toBeNull();
        const res = applyYahtzeeAction(state, action!, rng);
        expect(res.ok).toBe(true);
        state = res.state;
        steps++;
      }

      expect(state.phase).toBe('game_over');
      expect(state.winnerId).toBeTruthy();
      expect(state.players.every((p) => p.filledCount === 13)).toBe(true);
      expect(state.players.every((p) => p.totalScore > 0)).toBe(true);
    }
  });
});
