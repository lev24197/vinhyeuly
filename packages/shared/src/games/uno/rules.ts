import type { UnoCard, UnoCardValue, UnoColor } from './types.js';

export const UNO_COLORS: readonly UnoColor[] = ['red', 'yellow', 'green', 'blue'] as const;

export const UNO_COLOR_META: Record<
  UnoColor,
  { name: string; hex: string; darkHex: string; lightBg: string; emoji: string }
> = {
  red: {
    name: 'Đỏ',
    hex: '#EF4444',
    darkHex: '#B91C1C',
    lightBg: '#FEE2E2',
    emoji: '❤️',
  },
  yellow: {
    name: 'Vàng',
    hex: '#F59E0B',
    darkHex: '#B45309',
    lightBg: '#FEF3C7',
    emoji: '💛',
  },
  green: {
    name: 'Xanh Lá',
    hex: '#10B981',
    darkHex: '#047857',
    lightBg: '#D1FAE5',
    emoji: '💚',
  },
  blue: {
    name: 'Xanh Dương',
    hex: '#3B82F6',
    darkHex: '#1D4ED8',
    lightBg: '#DBEAFE',
    emoji: '💙',
  },
};

export function isValidUnoColor(value: unknown): value is UnoColor {
  return value === 'red' || value === 'yellow' || value === 'green' || value === 'blue';
}

/**
 * Generates the official 108-card UNO deck:
 * - For each of 4 colors: one '0', two each of '1'..'9', two 'skip', two 'reverse', two 'draw2' (25 × 4 = 100)
 * - Four 'wild' and four 'wild4' (8)
 * Total = 108 cards.
 */
export function createUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  const doubledValues: UnoCardValue[] = [
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    'skip',
    'reverse',
    'draw2',
  ];

  for (const color of UNO_COLORS) {
    deck.push({ id: `${color}_0_a`, color, value: '0' });
    for (const value of doubledValues) {
      deck.push({ id: `${color}_${value}_a`, color, value });
      deck.push({ id: `${color}_${value}_b`, color, value });
    }
  }

  for (let i = 1; i <= 4; i++) {
    deck.push({ id: `wild_${i}`, color: 'wild', value: 'wild' });
    deck.push({ id: `wild4_${i}`, color: 'wild', value: 'wild4' });
  }

  return deck;
}

/** Official UNO scoring value per card left in opponents' hands. */
export function getUnoCardPoints(card: UnoCard): number {
  if (card.value === 'wild' || card.value === 'wild4') return 50;
  if (card.value === 'skip' || card.value === 'reverse' || card.value === 'draw2') return 20;
  return Number(card.value) || 0;
}

/** Formats concise display symbol for UNO card face. */
export function formatUnoCardSymbol(value: UnoCardValue): string {
  switch (value) {
    case 'skip':
      return '🚫';
    case 'reverse':
      return '🔄';
    case 'draw2':
      return '+2';
    case 'wild':
      return '🌈';
    case 'wild4':
      return '+4';
    default:
      return value;
  }
}

/** Formats Vietnamese label for UNO card logs & hints. */
export function formatUnoCardLabel(card: UnoCard): string {
  if (card.value === 'wild') return 'Đổi Màu 🌈';
  if (card.value === 'wild4') return 'Đổi Màu +4 💣';
  const colorName = card.color !== 'wild' ? UNO_COLOR_META[card.color].name : '';
  const valName =
    card.value === 'skip'
      ? 'Cấm Lượt'
      : card.value === 'reverse'
      ? 'Đổi Chiều'
      : card.value === 'draw2'
      ? '+2'
      : card.value;
  return `${valName} ${colorName}`.trim();
}

/**
 * Checks whether `card` can legally be played on `topCard` given `activeColor`,
 * any active `+2` stack (`pendingDrawCount`), and `stackDrawTwo` setting.
 */
export function canPlayUnoCard(
  card: UnoCard,
  topCard: UnoCard | undefined,
  activeColor: UnoColor,
  pendingDrawCount: number,
  stackDrawTwo: boolean
): boolean {
  if (pendingDrawCount > 0) {
    return stackDrawTwo && card.value === 'draw2';
  }
  if (card.color === 'wild') {
    return true;
  }
  if (card.color === activeColor) {
    return true;
  }
  if (topCard && card.value === topCard.value) {
    return true;
  }
  return false;
}

const COLOR_SORT_ORDER: Record<string, number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  wild: 4,
};

const VALUE_SORT_ORDER: Record<UnoCardValue, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  skip: 10,
  reverse: 11,
  draw2: 12,
  wild: 13,
  wild4: 14,
};

/** Sorts a player's UNO hand cleanly by color then value. */
export function sortUnoHand(hand: UnoCard[]): UnoCard[] {
  return [...hand].sort((a, b) => {
    const cDiff = (COLOR_SORT_ORDER[a.color] ?? 9) - (COLOR_SORT_ORDER[b.color] ?? 9);
    if (cDiff !== 0) return cDiff;
    return (VALUE_SORT_ORDER[a.value] ?? 99) - (VALUE_SORT_ORDER[b.value] ?? 99);
  });
}
