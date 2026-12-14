import {
  YAHTZEE_ALL_CATEGORIES,
  YAHTZEE_LOWER_CATEGORIES,
  YAHTZEE_UPPER_BONUS_POINTS,
  YAHTZEE_UPPER_BONUS_THRESHOLD,
  YAHTZEE_UPPER_CATEGORIES,
  type YahtzeeCategory,
  type YahtzeeScorecard,
} from './types.js';

export function createEmptyYahtzeeScorecard(): YahtzeeScorecard {
  return {
    ones: null,
    twos: null,
    threes: null,
    fours: null,
    fives: null,
    sixes: null,
    three_of_kind: null,
    four_of_kind: null,
    full_house: null,
    small_straight: null,
    large_straight: null,
    yahtzee: null,
    chance: null,
  };
}

export function isValidYahtzeeCategory(value: unknown): value is YahtzeeCategory {
  return (
    typeof value === 'string' &&
    (YAHTZEE_ALL_CATEGORIES as readonly string[]).includes(value)
  );
}

/** Calculates exact official Yahtzee points for 5 dice in a given category. */
export function calculateYahtzeeCategoryScore(
  dice: readonly number[],
  category: YahtzeeCategory
): number {
  const counts = [0, 0, 0, 0, 0, 0, 0]; // index 1..6
  let sum = 0;
  for (const d of dice) {
    if (d >= 1 && d <= 6) {
      counts[d] += 1;
      sum += d;
    }
  }

  const freqValues = counts.slice(1);
  const maxFreq = Math.max(...freqValues);

  switch (category) {
    case 'ones':
      return counts[1] * 1;
    case 'twos':
      return counts[2] * 2;
    case 'threes':
      return counts[3] * 3;
    case 'fours':
      return counts[4] * 4;
    case 'fives':
      return counts[5] * 5;
    case 'sixes':
      return counts[6] * 6;
    case 'three_of_kind':
      return maxFreq >= 3 ? sum : 0;
    case 'four_of_kind':
      return maxFreq >= 4 ? sum : 0;
    case 'full_house': {
      const hasThree = freqValues.includes(3);
      const hasTwo = freqValues.includes(2);
      const isFiveKind = maxFreq === 5;
      return (hasThree && hasTwo) || isFiveKind ? 25 : 0;
    }
    case 'small_straight': {
      const has1234 = counts[1] > 0 && counts[2] > 0 && counts[3] > 0 && counts[4] > 0;
      const has2345 = counts[2] > 0 && counts[3] > 0 && counts[4] > 0 && counts[5] > 0;
      const has3456 = counts[3] > 0 && counts[4] > 0 && counts[5] > 0 && counts[6] > 0;
      return has1234 || has2345 || has3456 ? 30 : 0;
    }
    case 'large_straight': {
      const has12345 =
        counts[1] === 1 &&
        counts[2] === 1 &&
        counts[3] === 1 &&
        counts[4] === 1 &&
        counts[5] === 1;
      const has23456 =
        counts[2] === 1 &&
        counts[3] === 1 &&
        counts[4] === 1 &&
        counts[5] === 1 &&
        counts[6] === 1;
      return has12345 || has23456 ? 40 : 0;
    }
    case 'yahtzee':
      return maxFreq === 5 ? 50 : 0;
    case 'chance':
      return sum;
    default:
      return 0;
  }
}

export function computeYahtzeeTotals(scorecard: YahtzeeScorecard): {
  upperSubtotal: number;
  upperBonus: number;
  lowerSubtotal: number;
  totalScore: number;
  filledCount: number;
} {
  let upperSubtotal = 0;
  let lowerSubtotal = 0;
  let filledCount = 0;

  for (const cat of YAHTZEE_UPPER_CATEGORIES) {
    const val = scorecard[cat];
    if (val !== null) {
      upperSubtotal += val;
      filledCount += 1;
    }
  }
  for (const cat of YAHTZEE_LOWER_CATEGORIES) {
    const val = scorecard[cat];
    if (val !== null) {
      lowerSubtotal += val;
      filledCount += 1;
    }
  }

  const upperBonus =
    upperSubtotal >= YAHTZEE_UPPER_BONUS_THRESHOLD ? YAHTZEE_UPPER_BONUS_POINTS : 0;
  return {
    upperSubtotal,
    upperBonus,
    lowerSubtotal,
    totalScore: upperSubtotal + upperBonus + lowerSubtotal,
    filledCount,
  };
}
