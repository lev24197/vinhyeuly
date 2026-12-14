import type { LudoSlot, LudoSlotMeta } from './types.js';

export const LUDO_TRACK_LENGTH = 52;
export const LUDO_HOME_ENTRY_PROGRESS = 50;
export const LUDO_FINISH_PROGRESS = 56;
export const LUDO_TOKENS_PER_PLAYER = 4;

/** Start index on the 52-tile outer track for each clockwise board corner slot. */
export const LUDO_SLOT_START_INDEX: Record<LudoSlot, number> = {
  0: 0,
  1: 13,
  2: 26,
  3: 39,
};

/** 8 Safe Star squares on the outer track (4 start tiles + 4 mid-arm stars). */
export const LUDO_SAFE_TRACK_INDICES = [0, 8, 13, 21, 26, 34, 39, 47] as const;

const SAFE_TRACK_SET = new Set<number>(LUDO_SAFE_TRACK_INDICES);

export function isSafeTrackIndex(trackIndex: number): boolean {
  return SAFE_TRACK_SET.has(trackIndex);
}

/** Romantic pastel corner palette for the 4 board slots. */
export const LUDO_SLOT_META: Record<LudoSlot, LudoSlotMeta> = {
  0: {
    slot: 0,
    name: 'Hồng San Hô',
    accentHex: '#F43F5E',
    pastelBg: '#FFE4E6',
    borderHex: '#FDA4AF',
    startTrackIndex: 0,
    emoji: '🌸',
  },
  1: {
    slot: 1,
    name: 'Cam Đào',
    accentHex: '#F97316',
    pastelBg: '#FFEDD5',
    borderHex: '#FDBA74',
    startTrackIndex: 13,
    emoji: '🍑',
  },
  2: {
    slot: 2,
    name: 'Xanh Ngọc',
    accentHex: '#10B981',
    pastelBg: '#D1FAE5',
    borderHex: '#6EE7B7',
    startTrackIndex: 26,
    emoji: '🍀',
  },
  3: {
    slot: 3,
    name: 'Xanh Biển',
    accentHex: '#3B82F6',
    pastelBg: '#DBEAFE',
    borderHex: '#93C5FD',
    startTrackIndex: 39,
    emoji: '🌊',
  },
};

/**
 * 2 players use opposite corners (slot 0 = Top-Left, slot 2 = Bottom-Right)
 * for balanced symmetry; 3–4 players fill clockwise slots 0, 1, 2, (3).
 */
export function getLudoSlotsForPlayerCount(count: number): LudoSlot[] {
  if (count === 2) return [0, 2];
  if (count === 3) return [0, 1, 2];
  return [0, 1, 2, 3];
}

/**
 * 52-tile circular outer track coordinates [row, col] on the 15x15 grid (0..14),
 * ordered clockwise starting from Slot 0's start square [6, 1].
 */
export const LUDO_TRACK_COORDS: ReadonlyArray<readonly [number, number]> = [
  // 0..4: Left arm top row, moving right (0 = Slot 0 start ★)
  [6, 1],
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 5],
  // 5..10: Top arm left col, moving up (8 = Star ★)
  [5, 6],
  [4, 6],
  [3, 6],
  [2, 6],
  [1, 6],
  [0, 6],
  // 11..12: Top edge, moving right (11 = Slot 1 home entry)
  [0, 7],
  [0, 8],
  // 13..17: Top arm right col, moving down (13 = Slot 1 start ★)
  [1, 8],
  [2, 8],
  [3, 8],
  [4, 8],
  [5, 8],
  // 18..23: Right arm top row, moving right (21 = Star ★)
  [6, 9],
  [6, 10],
  [6, 11],
  [6, 12],
  [6, 13],
  [6, 14],
  // 24..25: Right edge, moving down (24 = Slot 2 home entry)
  [7, 14],
  [8, 14],
  // 26..30: Right arm bottom row, moving left (26 = Slot 2 start ★)
  [8, 13],
  [8, 12],
  [8, 11],
  [8, 10],
  [8, 9],
  // 31..36: Bottom arm right col, moving down (34 = Star ★)
  [9, 8],
  [10, 8],
  [11, 8],
  [12, 8],
  [13, 8],
  [14, 8],
  // 37..38: Bottom edge, moving left (37 = Slot 3 home entry)
  [14, 7],
  [14, 6],
  // 39..43: Bottom arm left col, moving up (39 = Slot 3 start ★)
  [13, 6],
  [12, 6],
  [11, 6],
  [10, 6],
  [9, 6],
  // 44..49: Left arm bottom row, moving left (47 = Star ★)
  [8, 5],
  [8, 4],
  [8, 3],
  [8, 2],
  [8, 1],
  [8, 0],
  // 50..51: Left edge, moving up (50 = Slot 0 home entry)
  [7, 0],
  [6, 0],
];

/**
 * 6-step colored home stretch [row, col] per slot for progress 51..56.
 * Index 0..4 correspond to progress 51..55; index 5 is progress 56 (finished triangle).
 */
export const LUDO_HOME_COORDS: Record<LudoSlot, ReadonlyArray<readonly [number, number]>> = {
  0: [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
    [7, 6],
  ],
  1: [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
    [6, 7],
  ],
  2: [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
    [7, 8],
  ],
  3: [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
    [8, 7],
  ],
};

/**
 * 4 yard stable coordinates [row, col] per slot for progress === -1.
 */
export const LUDO_YARD_COORDS: Record<LudoSlot, ReadonlyArray<readonly [number, number]>> = {
  0: [
    [1, 1],
    [1, 4],
    [4, 1],
    [4, 4],
  ],
  1: [
    [1, 10],
    [1, 13],
    [4, 10],
    [4, 13],
  ],
  2: [
    [10, 10],
    [10, 13],
    [13, 10],
    [13, 13],
  ],
  3: [
    [10, 1],
    [10, 4],
    [13, 1],
    [13, 4],
  ],
};

/**
 * Maps a token's (slot, progress) to its shared outer-track index (0..51),
 * or returns null if the token is in yard (-1) or in its private home stretch (51..56).
 */
export function getTrackIndexForToken(slot: LudoSlot, progress: number): number | null {
  if (progress < 0 || progress > LUDO_HOME_ENTRY_PROGRESS) {
    return null;
  }
  return (LUDO_SLOT_START_INDEX[slot] + progress) % LUDO_TRACK_LENGTH;
}

/**
 * Maps any token's (slot, tokenIndex, progress) to its 15x15 grid coordinate [row, col].
 */
export function getTokenBoardCoord(
  slot: LudoSlot,
  tokenIndex: number,
  progress: number
): readonly [number, number] {
  if (progress < 0) {
    const yard = LUDO_YARD_COORDS[slot];
    return yard[tokenIndex] ?? yard[0];
  }
  if (progress <= LUDO_HOME_ENTRY_PROGRESS) {
    const trackIdx = getTrackIndexForToken(slot, progress)!;
    return LUDO_TRACK_COORDS[trackIdx];
  }
  const homeIdx = Math.min(progress - (LUDO_HOME_ENTRY_PROGRESS + 1), 5);
  return LUDO_HOME_COORDS[slot][homeIdx];
}
