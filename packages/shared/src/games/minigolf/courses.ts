import type { GolfHoleSpec, GolfMovingGate } from './types.js';

/**
 * 6 handcrafted, geometrically verified 680x440 Mini-Golf holes (Par 2–4, Total Par 18).
 * Playable emerald turf interior: x in [26, 654], y in [26, 414].
 */
export const GOLF_COURSES: readonly GolfHoleSpec[] = [
  {
    index: 0,
    name: 'Thảo Nguyên Khởi Đầu',
    subtitle: 'Đường thẳng thoáng rộng — căn chuẩn lực để ăn Hole-in-One!',
    par: 2,
    tee: { x: 112, y: 220 },
    cup: { x: 568, y: 220 },
    hintWaypoints: [{ x: 568, y: 220 }],
    obstacles: [
      { x: 290, y: 26, w: 100, h: 92, kind: 'wood' },
      { x: 290, y: 322, w: 100, h: 92, kind: 'wood' },
    ],
    movingGates: [],
    sandTraps: [],
    boostPads: [],
  },
  {
    index: 1,
    name: 'Khúc Cua Gỗ Sồi',
    subtitle: 'Vòng qua vách gỗ sồi trung tâm hoặc đánh bật thành trên cực nghệ!',
    par: 3,
    tee: { x: 108, y: 332 },
    cup: { x: 564, y: 332 },
    hintWaypoints: [
      { x: 196, y: 92 },
      { x: 472, y: 92 },
      { x: 564, y: 332 },
    ],
    obstacles: [
      { x: 288, y: 158, w: 104, h: 256, kind: 'wood' },
      { x: 26, y: 26, w: 54, h: 54, kind: 'wood' },
    ],
    movingGates: [],
    sandTraps: [],
    boostPads: [],
  },
  {
    index: 2,
    name: 'Hố Cát Hoàng Hôn',
    subtitle: 'Luồn qua hành lang cỏ xanh giữa trụ đá và hai bẫy cát vàng!',
    par: 3,
    tee: { x: 104, y: 220 },
    cup: { x: 576, y: 220 },
    hintWaypoints: [
      { x: 340, y: 162 },
      { x: 576, y: 220 },
    ],
    obstacles: [{ x: 322, y: 186, w: 36, h: 68, kind: 'stone' }],
    movingGates: [],
    sandTraps: [
      { x: 340, y: 96, rx: 86, ry: 36 },
      { x: 340, y: 344, rx: 86, ry: 36 },
    ],
    boostPads: [],
  },
  {
    index: 3,
    name: 'Cối Xay Gió Đôi',
    subtitle: 'Canh nhịp hai cánh cổng chuyển động ngược chiều để xuyên thẳng vào hố!',
    par: 3,
    tee: { x: 104, y: 220 },
    cup: { x: 574, y: 220 },
    hintWaypoints: [{ x: 574, y: 220 }],
    obstacles: [
      { x: 224, y: 26, w: 26, h: 72, kind: 'wood' },
      { x: 224, y: 342, w: 26, h: 72, kind: 'wood' },
      { x: 430, y: 26, w: 26, h: 72, kind: 'wood' },
      { x: 430, y: 342, w: 26, h: 72, kind: 'wood' },
    ],
    movingGates: [
      { x: 224, y: 174, w: 26, h: 92, axis: 'y', range: 72, speed: 2.0, phase: 0 },
      { x: 430, y: 174, w: 26, h: 92, axis: 'y', range: 72, speed: 2.0, phase: Math.PI },
    ],
    sandTraps: [],
    boostPads: [],
  },
  {
    index: 4,
    name: 'Cầu Vồng Tăng Tốc',
    subtitle: 'Cưỡi thảm tăng tốc trên tầng cao rồi rẽ xuống hạ cánh cạnh cờ!',
    par: 3,
    tee: { x: 106, y: 112 },
    cup: { x: 562, y: 326 },
    hintWaypoints: [
      { x: 536, y: 112 },
      { x: 562, y: 326 },
    ],
    obstacles: [
      { x: 26, y: 196, w: 430, h: 30, kind: 'wood' },
      { x: 604, y: 26, w: 50, h: 50, kind: 'stone' },
    ],
    movingGates: [],
    sandTraps: [{ x: 278, y: 326, rx: 72, ry: 40 }],
    boostPads: [{ x: 190, y: 78, w: 195, h: 68, vx: 420, vy: 0 }],
  },
  {
    index: 5,
    name: 'Đảo Kim Cương',
    subtitle: 'Chặng chung kết vượt mê cung kim cương, thảm tăng tốc & cổng gác!',
    par: 4,
    tee: { x: 96, y: 330 },
    cup: { x: 582, y: 112 },
    hintWaypoints: [
      { x: 146, y: 112 },
      { x: 274, y: 152 },
      { x: 274, y: 344 },
      { x: 556, y: 334 },
      { x: 582, y: 112 },
    ],
    obstacles: [
      { x: 204, y: 176, w: 32, h: 238, kind: 'stone' },
      { x: 438, y: 26, w: 32, h: 238, kind: 'stone' },
      { x: 316, y: 194, w: 48, h: 52, kind: 'stone' },
    ],
    movingGates: [
      { x: 518, y: 214, w: 72, h: 20, axis: 'x', range: 40, speed: 2.15, phase: 0.7 },
    ],
    sandTraps: [{ x: 326, y: 88, rx: 52, ry: 30 }],
    boostPads: [{ x: 286, y: 318, w: 120, h: 56, vx: 320, vy: -24 }],
  },
];

export const GOLF_TOTAL_PAR = GOLF_COURSES.reduce((sum, hole) => sum + hole.par, 0);

export function getGolfHoleSpec(holeIndex: number): GolfHoleSpec {
  const safeIdx = Math.max(0, Math.min(GOLF_COURSES.length - 1, Math.floor(holeIndex)));
  return GOLF_COURSES[safeIdx];
}

export function getMovingGateRect(
  gate: GolfMovingGate,
  elapsedSec: number
): { x: number; y: number; w: number; h: number; vx: number; vy: number } {
  const angle = elapsedSec * gate.speed + gate.phase;
  const offset = Math.sin(angle) * gate.range;
  const vel = Math.cos(angle) * gate.range * gate.speed;
  if (gate.axis === 'x') {
    return { x: gate.x + offset, y: gate.y, w: gate.w, h: gate.h, vx: vel, vy: 0 };
  }
  return { x: gate.x, y: gate.y + offset, w: gate.w, h: gate.h, vx: 0, vy: vel };
}
