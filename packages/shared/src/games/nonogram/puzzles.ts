import {
  NONOGRAM_GRID_SIZE,
  type NonogramCellState,
  type NonogramPuzzleDef,
} from './types.js';

/**
 * Computes classic Picross / Nonogram numeric run-length clues for a single row or column.
 * Returns `[0]` if the line has zero filled cells.
 */
export function computeLineClues(line: readonly (0 | 1 | NonogramCellState)[]): number[] {
  const clues: number[] = [];
  let run = 0;
  for (const cell of line) {
    if (cell === 1) {
      run += 1;
    } else if (run > 0) {
      clues.push(run);
      run = 0;
    }
  }
  if (run > 0) {
    clues.push(run);
  }
  return clues.length > 0 ? clues : [0];
}

export function computeGridRowClues(
  grid: readonly (0 | 1 | NonogramCellState)[],
  size = NONOGRAM_GRID_SIZE
): number[][] {
  const rows: number[][] = [];
  for (let r = 0; r < size; r += 1) {
    rows.push(computeLineClues(grid.slice(r * size, (r + 1) * size)));
  }
  return rows;
}

export function computeGridColClues(
  grid: readonly (0 | 1 | NonogramCellState)[],
  size = NONOGRAM_GRID_SIZE
): number[][] {
  const cols: number[][] = [];
  for (let c = 0; c < size; c += 1) {
    const colLine: (0 | 1 | NonogramCellState)[] = [];
    for (let r = 0; r < size; r += 1) {
      colLine.push(grid[r * size + c] ?? 0);
    }
    cols.push(computeLineClues(colLine));
  }
  return cols;
}

interface RawPuzzleSeed {
  id: string;
  title: string;
  emoji: string;
  accentHex: string;
  rows: [string, string, string, string, string];
}

const RAW_PUZZLE_SEEDS: readonly RawPuzzleSeed[] = [
  {
    id: 'ng_heart',
    title: 'Trái Tim',
    emoji: '💖',
    accentHex: '#E11D48',
    rows: ['01010', '11111', '11111', '01110', '00100'],
  },
  {
    id: 'ng_star',
    title: 'Ngôi Sao',
    emoji: '⭐',
    accentHex: '#EAB308',
    rows: ['00100', '01110', '11111', '01110', '10001'],
  },
  {
    id: 'ng_house',
    title: 'Ngôi Nhà',
    emoji: '🏠',
    accentHex: '#EA580C',
    rows: ['00100', '01110', '11111', '11011', '11011'],
  },
  {
    id: 'ng_cat',
    title: 'Mặt Mèo',
    emoji: '🐱',
    accentHex: '#F59E0B',
    rows: ['10001', '11111', '10101', '11111', '01110'],
  },
  {
    id: 'ng_crown',
    title: 'Vương Miện',
    emoji: '👑',
    accentHex: '#D97706',
    rows: ['10101', '10101', '11111', '11111', '01110'],
  },
  {
    id: 'ng_flower',
    title: 'Hoa Bốn Cánh',
    emoji: '🌸',
    accentHex: '#EC4899',
    rows: ['00100', '01110', '11011', '01110', '00100'],
  },
  {
    id: 'ng_coffee',
    title: 'Ly Cà Phê',
    emoji: '☕',
    accentHex: '#92400E',
    rows: ['01010', '11110', '11111', '11110', '01100'],
  },
  {
    id: 'ng_rocket',
    title: 'Tên Lửa',
    emoji: '🚀',
    accentHex: '#2563EB',
    rows: ['00100', '01110', '01110', '11111', '10101'],
  },
  {
    id: 'ng_cake',
    title: 'Bánh Kem',
    emoji: '🎂',
    accentHex: '#F43F5E',
    rows: ['00100', '01110', '11111', '10101', '11111'],
  },
  {
    id: 'ng_anchor',
    title: 'Mỏ Neo',
    emoji: '⚓',
    accentHex: '#0284C7',
    rows: ['00100', '01110', '00100', '10101', '01110'],
  },
  {
    id: 'ng_diamond',
    title: 'Kim Cương',
    emoji: '💎',
    accentHex: '#06B6D4',
    rows: ['00100', '01110', '11111', '01110', '00100'],
  },
  {
    id: 'ng_bell',
    title: 'Chuông Vàng',
    emoji: '🔔',
    accentHex: '#CA8A04',
    rows: ['00100', '01110', '01110', '11111', '00100'],
  },
  {
    id: 'ng_butterfly',
    title: 'Bướm Xinh',
    emoji: '🦋',
    accentHex: '#9333EA',
    rows: ['11011', '11111', '01110', '11111', '10001'],
  },
  {
    id: 'ng_music',
    title: 'Nốt Nhạc',
    emoji: '🎵',
    accentHex: '#7C3AED',
    rows: ['00111', '00101', '00100', '11100', '11000'],
  },
  {
    id: 'ng_umbrella',
    title: 'Chiếc Ô',
    emoji: '☂️',
    accentHex: '#0EA5E9',
    rows: ['01110', '11111', '00100', '00100', '01100'],
  },
  {
    id: 'ng_gift',
    title: 'Hộp Quà',
    emoji: '🎁',
    accentHex: '#E11D48',
    rows: ['01010', '11111', '10101', '11111', '10101'],
  },
  {
    id: 'ng_moon',
    title: 'Trăng Khuyết',
    emoji: '🌙',
    accentHex: '#4F46E5',
    rows: ['01110', '11000', '11000', '11000', '01110'],
  },
  {
    id: 'ng_cherry',
    title: 'Chùm Cherry',
    emoji: '🍒',
    accentHex: '#DC2626',
    rows: ['00100', '01010', '11011', '11011', '01010'],
  },
  {
    id: 'ng_tree',
    title: 'Cây Thông',
    emoji: '🌲',
    accentHex: '#16A34A',
    rows: ['00100', '01110', '11111', '11111', '00100'],
  },
  {
    id: 'ng_boat',
    title: 'Thuyền Buồm',
    emoji: '⛵',
    accentHex: '#0369A1',
    rows: ['00100', '01100', '11100', '11111', '01110'],
  },
];

export const NONOGRAM_PUZZLES: readonly NonogramPuzzleDef[] = RAW_PUZZLE_SEEDS.map((seed) => {
  const solution: (0 | 1)[] = [];
  for (const row of seed.rows) {
    for (const ch of row) {
      solution.push(ch === '1' ? 1 : 0);
    }
  }
  return {
    id: seed.id,
    title: seed.title,
    emoji: seed.emoji,
    accentHex: seed.accentHex,
    solution,
    rowClues: computeGridRowClues(solution, NONOGRAM_GRID_SIZE),
    colClues: computeGridColClues(solution, NONOGRAM_GRID_SIZE),
  };
});
