import type { SnakesLaddersJump } from './types.js';

export const SNAKES_LADDERS_BOARD_SIZE = 100;

/** 8 Romantic Couple Ladders (Thang Tình Yêu) */
export const SNAKES_LADDERS_LADDERS: readonly SnakesLaddersJump[] = [
  { from: 4, to: 25, kind: 'ladder', emoji: '💐', message: 'Tặng bó hoa bất ngờ! Leo thẳng lên ô 25!' },
  { from: 13, to: 46, kind: 'ladder', emoji: '☕', message: 'Hẹn hò cà phê Đà Lạt! Bay vút lên ô 46!' },
  { from: 33, to: 49, kind: 'ladder', emoji: '💌', message: 'Tin nhắn chúc ngủ ngon ngọt lịm! Lên ô 49!' },
  { from: 42, to: 63, kind: 'ladder', emoji: '🏖️', message: 'Chuyến biển Phú Quốc lãng mạn! Phóng lên ô 63!' },
  { from: 50, to: 69, kind: 'ladder', emoji: '🍰', message: 'Bữa tối tự tay nấu siêu ngon! Lên ô 69!' },
  { from: 62, to: 81, kind: 'ladder', emoji: '🎶', message: 'Cùng nghe bài hát kỷ niệm! Vọt lên ô 81!' },
  { from: 74, to: 92, kind: 'ladder', emoji: '💍', message: 'Lời hứa bên nhau trăm năm! Sát đích ô 92!' },
  { from: 80, to: 96, kind: 'ladder', emoji: '✨', message: 'Tâm đầu ý hợp cực đỉnh! Tiến sát ô 96!' },
] as const;

/** 8 Playful Couple Snakes (Rắn Dỗi Hờn) */
export const SNAKES_LADDERS_SNAKES: readonly SnakesLaddersJump[] = [
  { from: 27, to: 7, kind: 'snake', emoji: '😤', message: 'Quên rep tin nhắn 5 phút! Trượt xuống ô 7!' },
  { from: 40, to: 3, kind: 'snake', emoji: '🌧️', message: 'Đi hẹn hò quên mang áo mưa! Tụt về ô 3!' },
  { from: 43, to: 18, kind: 'snake', emoji: '🍔', message: 'Lỡ ăn hết miếng ngon nhất! Trượt về ô 18!' },
  { from: 54, to: 31, kind: 'snake', emoji: '📱', message: 'Mải bấm điện thoại lúc ăn tối! Rơi xuống ô 31!' },
  { from: 66, to: 45, kind: 'snake', emoji: '🙈', message: 'Quên mất ngày kỷ niệm tháng! Lùi về ô 45!' },
  { from: 76, to: 58, kind: 'snake', emoji: '😅', message: 'Lỡ lời trêu hơi quá tay! Trượt xuống ô 58!' },
  { from: 89, to: 53, kind: 'snake', emoji: '🎭', message: 'Giận dỗi vu vơ không chịu dỗ! Tụt về ô 53!' },
  { from: 99, to: 78, kind: 'snake', emoji: '😱', message: 'Sát đích 99 còn vấp chân! Rắn kéo về ô 78!' },
] as const;

export const SNAKES_LADDERS_ALL_JUMPS: readonly SnakesLaddersJump[] = [
  ...SNAKES_LADDERS_LADDERS,
  ...SNAKES_LADDERS_SNAKES,
];

const JUMP_BY_START = new Map<number, SnakesLaddersJump>(
  SNAKES_LADDERS_ALL_JUMPS.map((j) => [j.from, j])
);

export function getSnakesLaddersJumpAt(tile: number): SnakesLaddersJump | undefined {
  return JUMP_BY_START.get(tile);
}

/**
 * Converts a board tile (1..100) into boustrophedon 10×10 grid coordinates [row, col] (0..9),
 * where tile 1 is bottom-left [9, 0] and tile 100 is top-left [0, 0].
 */
export function getSnakesLaddersTileCoord(tile: number): readonly [number, number] {
  const clamped = Math.min(100, Math.max(1, Math.floor(tile)));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / 10);
  const posInRow = zeroBased % 10;
  const row = 9 - rowFromBottom;
  const col = rowFromBottom % 2 === 0 ? posInRow : 9 - posInRow;
  return [row, col];
}
