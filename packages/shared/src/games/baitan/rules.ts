import {
  BAITAN_MAX_ATTACKS_PER_BOUT,
  type BaiTanBoutPair,
  type BaiTanCardInfo,
  type BaiTanRankLabel,
  type BaiTanSuitSymbol,
} from './types.js';

export const BAITAN_RANK_LABELS: readonly BaiTanRankLabel[] = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A',
] as const;

export const BAITAN_SUIT_SYMBOLS: readonly BaiTanSuitSymbol[] = [
  '♠',
  '♣',
  '♦',
  '♥',
] as const;

export function isValidBaiTanCardId(cardId: number): boolean {
  return Number.isInteger(cardId) && cardId >= 0 && cardId <= 51;
}

export function makeBaiTanCardId(rank: number, suit: number): number {
  return rank * 4 + suit;
}

/**
 * Returns rank index: 0 = '2', 1 = '3', ..., 11 = 'K', 12 = 'A'.
 */
export function getBaiTanCardRank(cardId: number): number {
  return Math.floor(cardId / 4);
}

/**
 * Returns suit index: 0 = '♠', 1 = '♣', 2 = '♦', 3 = '♥'.
 */
export function getBaiTanCardSuit(cardId: number): number {
  return cardId % 4;
}

export function formatBaiTanCardLabel(cardId: number): string {
  if (!isValidBaiTanCardId(cardId)) return '?';
  return `${BAITAN_RANK_LABELS[getBaiTanCardRank(cardId)]}${BAITAN_SUIT_SYMBOLS[getBaiTanCardSuit(cardId)]}`;
}

export function getBaiTanCardInfo(cardId: number): BaiTanCardInfo {
  const rank = getBaiTanCardRank(cardId);
  const suit = getBaiTanCardSuit(cardId);
  const rankLabel = BAITAN_RANK_LABELS[rank] ?? '2';
  const suitSymbol = BAITAN_SUIT_SYMBOLS[suit] ?? '♠';
  return {
    id: cardId,
    rank,
    suit,
    rankLabel,
    suitSymbol,
    label: `${rankLabel}${suitSymbol}`,
    isRed: suit === 2 || suit === 3,
  };
}

/**
 * Sorts a Bài Tấn hand with non-trump cards ascending first, then Trump cards (Chất Chưởng) ascending on the right.
 */
export function sortBaiTanHand(
  hand: readonly number[],
  trumpSuit: number
): number[] {
  return [...hand].sort((a, b) => {
    const aTrump = getBaiTanCardSuit(a) === trumpSuit ? 1 : 0;
    const bTrump = getBaiTanCardSuit(b) === trumpSuit ? 1 : 0;
    if (aTrump !== bTrump) return aTrump - bTrump;
    const rankDiff = getBaiTanCardRank(a) - getBaiTanCardRank(b);
    if (rankDiff !== 0) return rankDiff;
    return getBaiTanCardSuit(a) - getBaiTanCardSuit(b);
  });
}

/**
 * Returns the set of all ranks currently present on the battle table (both attack & defense cards).
 */
export function getBaiTanTableRanks(tablePairs: readonly BaiTanBoutPair[]): Set<number> {
  const ranks = new Set<number>();
  for (const pair of tablePairs) {
    ranks.add(getBaiTanCardRank(pair.attackCard));
    if (pair.defenseCard !== null) {
      ranks.add(getBaiTanCardRank(pair.defenseCard));
    }
  }
  return ranks;
}

/**
 * Checks whether `defenseCardId` legally defends against `attackCardId` given `trumpSuit`:
 * - Same suit with strictly higher rank, OR
 * - Trump suit beating a non-trump attack card!
 */
export function canDefendBaiTanCard(
  defenseCardId: number,
  attackCardId: number,
  trumpSuit: number
): boolean {
  if (!isValidBaiTanCardId(defenseCardId) || !isValidBaiTanCardId(attackCardId)) {
    return false;
  }
  const defSuit = getBaiTanCardSuit(defenseCardId);
  const attSuit = getBaiTanCardSuit(attackCardId);

  if (defSuit === attSuit) {
    return getBaiTanCardRank(defenseCardId) > getBaiTanCardRank(attackCardId);
  }
  if (defSuit === trumpSuit && attSuit !== trumpSuit) {
    return true;
  }
  return false;
}

/**
 * Checks whether `cardId` can legally be played as an attack card onto `tablePairs`.
 */
export function canAttackBaiTanWithCard(
  cardId: number,
  tablePairs: readonly BaiTanBoutPair[],
  defenderHandSize: number,
  maxAttacks = BAITAN_MAX_ATTACKS_PER_BOUT
): boolean {
  if (!isValidBaiTanCardId(cardId)) return false;
  if (defenderHandSize <= 0) return false;
  if (tablePairs.length >= maxAttacks) return false;
  // Cannot stack another attack if an existing attack is still undefended
  if (tablePairs.some((p) => p.defenseCard === null)) return false;

  if (tablePairs.length === 0) return true;
  const tableRanks = getBaiTanTableRanks(tablePairs);
  return tableRanks.has(getBaiTanCardRank(cardId));
}
