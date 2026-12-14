import { getCurrentYahtzeePlayer } from './engine.js';
import { calculateYahtzeeCategoryScore } from './rules.js';
import {
  YAHTZEE_ALL_CATEGORIES,
  YAHTZEE_UPPER_CATEGORIES,
  type YahtzeeAction,
  type YahtzeeCategory,
  type YahtzeePlayer,
  type YahtzeeState,
} from './types.js';

const ZERO_SACRIFICE_ORDER: readonly YahtzeeCategory[] = [
  'ones',
  'yahtzee',
  'twos',
  'large_straight',
  'four_of_kind',
  'threes',
  'small_straight',
  'full_house',
  'fours',
  'three_of_kind',
  'fives',
  'sixes',
  'chance',
];

function pickBestCategoryToScore(
  dice: readonly number[],
  player: YahtzeePlayer
): YahtzeeCategory {
  const open = YAHTZEE_ALL_CATEGORIES.filter((c) => player.scorecard[c] === null);
  let bestCat = open[0];
  let bestScoreVal = -Infinity;

  for (const cat of open) {
    const rawPts = calculateYahtzeeCategoryScore(dice, cat);
    let weighted = rawPts;

    // Prioritize high-value fixed hands & upper-bonus efficiency
    if (cat === 'yahtzee' && rawPts === 50) weighted += 40;
    else if (cat === 'large_straight' && rawPts === 40) weighted += 25;
    else if (cat === 'small_straight' && rawPts === 30) weighted += 14;
    else if (cat === 'full_house' && rawPts === 25) weighted += 12;
    else if (cat === 'chance') weighted -= 6; // save Chance as safety net when other categories score well
    else if ((YAHTZEE_UPPER_CATEGORIES as readonly string[]).includes(cat)) {
      const face = YAHTZEE_UPPER_CATEGORIES.indexOf(cat as typeof YAHTZEE_UPPER_CATEGORIES[number]) + 1;
      // 3+ matching upper dice strongly advance toward +35 upper bonus!
      if (rawPts >= face * 3) weighted += 10;
    }

    if (rawPts === 0) {
      // If forced to take 0, sacrifice least painful open category
      const sacrificeIdx = ZERO_SACRIFICE_ORDER.indexOf(cat);
      weighted = -100 - (sacrificeIdx >= 0 ? sacrificeIdx : 20);
    }

    if (weighted > bestScoreVal) {
      bestScoreVal = weighted;
      bestCat = cat;
    }
  }

  return bestCat;
}

function computeDesiredHoldMask(
  dice: readonly number[],
  player: YahtzeePlayer
): [boolean, boolean, boolean, boolean, boolean] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) counts[d] += 1;

  // 1. Check 4-card straight chase if Large Straight is still open
  if (player.scorecard.large_straight === null) {
    for (const seq of [
      [1, 2, 3, 4],
      [2, 3, 4, 5],
      [3, 4, 5, 6],
    ]) {
      if (seq.every((v) => counts[v] > 0)) {
        const used = new Set<number>();
        return dice.map((d) => {
          if (seq.includes(d) && !used.has(d)) {
            used.add(d);
            return true;
          }
          return false;
        }) as [boolean, boolean, boolean, boolean, boolean];
      }
    }
  }

  // 2. Hold most frequent face (tie-break higher face for better point EV)
  let bestFace = 6;
  let bestCount = 0;
  for (let face = 1; face <= 6; face++) {
    if (counts[face] > bestCount || (counts[face] === bestCount && face > bestFace)) {
      bestCount = counts[face];
      bestFace = face;
    }
  }

  if (bestCount >= 2) {
    // Also hold a second pair if Full House is open and we have 2 pairs
    let secondPairFace = 0;
    if (bestCount === 2 && player.scorecard.full_house === null) {
      for (let face = 6; face >= 1; face--) {
        if (face !== bestFace && counts[face] === 2) {
          secondPairFace = face;
          break;
        }
      }
    }
    return dice.map((d) => d === bestFace || d === secondPairFace) as [
      boolean,
      boolean,
      boolean,
      boolean,
      boolean,
    ];
  }

  // 3. No pairs -> hold 5s and 6s (or 4-5-6 partial straight)
  return dice.map((d) => d >= 5) as [boolean, boolean, boolean, boolean, boolean];
}

/**
 * Smart expected-value Bot AI for Yahtzee 5-Dice:
 * - Rolls on turn start.
 * - Immediately banks elite hands (Yahtzee 50, Large Straight 40, Full House 25, 4-of-a-kind >= 20).
 * - Otherwise toggles dice holds toward best EV hand (straight chase / pair / trips) and rerolls.
 */
export function getNextYahtzeeBotAction(state: YahtzeeState): YahtzeeAction | null {
  if (state.phase !== 'playing') {
    return null;
  }

  const current = getCurrentYahtzeePlayer(state);
  if (!current || !current.isBot) {
    return null;
  }

  if (!state.hasRolledThisTurn) {
    return { type: 'roll_dice', playerId: current.id };
  }

  // Check if we already hold an elite scoreable hand or are out of rolls
  const yahtzeeOpen =
    current.scorecard.yahtzee === null &&
    calculateYahtzeeCategoryScore(state.dice, 'yahtzee') === 50;
  const largeStrOpen =
    current.scorecard.large_straight === null &&
    calculateYahtzeeCategoryScore(state.dice, 'large_straight') === 40;
  const fullHouseOpen =
    current.scorecard.full_house === null &&
    calculateYahtzeeCategoryScore(state.dice, 'full_house') === 25;

  if (state.rollsLeft <= 0 || yahtzeeOpen || largeStrOpen || fullHouseOpen) {
    const category = pickBestCategoryToScore(state.dice, current);
    return {
      type: 'score_category',
      playerId: current.id,
      category,
    };
  }

  const desiredMask = computeDesiredHoldMask(state.dice, current);
  for (let i = 0; i < 5; i++) {
    if (state.held[i] !== desiredMask[i]) {
      return {
        type: 'toggle_hold',
        playerId: current.id,
        dieIndex: i,
      };
    }
  }

  // If Bot wants to hold all 5 dice, score immediately rather than wasting a roll
  if (desiredMask.every(Boolean)) {
    return {
      type: 'score_category',
      playerId: current.id,
      category: pickBestCategoryToScore(state.dice, current),
    };
  }

  return { type: 'roll_dice', playerId: current.id };
}
