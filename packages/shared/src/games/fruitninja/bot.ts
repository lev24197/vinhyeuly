import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import { segmentIntersectsCircle } from './engine.js';
import type {
  FruitArenaFrame,
  FruitBladeSegment,
  FruitBotDifficulty,
  FruitNinjaAction,
  FruitNinjaState,
} from './types.js';

/**
 * Computes a bomb-safe katana slash segment across high-value active fruits!
 * Shared by the live Rival Bot AND the 1-tap `⚔️ Chém Nhanh` mobile helper!
 */
export function computeFruitBotSlash(
  frame: FruitArenaFrame,
  difficulty: FruitBotDifficulty = 'normal',
  rng: RngProvider = defaultRng
): FruitBladeSegment | null {
  if (frame.finished) return null;

  const bombs = frame.fruits.filter((f) => !f.sliced && f.kind === 'bomb');
  const edibles = frame.fruits.filter(
    (f) => !f.sliced && f.kind !== 'bomb' && f.y > 32 && f.y < frame.height - 28
  );
  if (edibles.length === 0) return null;

  const isSafeSegment = (x1: number, y1: number, x2: number, y2: number): boolean => {
    for (const b of bombs) {
      if (segmentIntersectsCircle(x1, y1, x2, y2, b.x, b.y, b.radius + 18)) {
        return false;
      }
    }
    return true;
  };

  // Prefer multi-fruit safe combo lines first (especially on normal/hard!)
  let bestSeg: FruitBladeSegment | null = null;
  let bestVal = -Infinity;

  if (edibles.length >= 2 && difficulty !== 'easy') {
    for (let i = 0; i < edibles.length; i++) {
      for (let j = i + 1; j < edibles.length; j++) {
        const a = edibles[i];
        const b = edibles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10 || dist > 320) continue;
        const ux = dx / dist;
        const uy = dy / dist;
        const x1 = a.x - ux * 28;
        const y1 = a.y - uy * 28;
        const x2 = b.x + ux * 28;
        const y2 = b.y + uy * 28;
        if (!isSafeSegment(x1, y1, x2, y2)) continue;

        let value = 0;
        for (const f of edibles) {
          if (segmentIntersectsCircle(x1, y1, x2, y2, f.x, f.y, f.radius + 4)) {
            value += f.points;
          }
        }
        if (value > bestVal) {
          bestVal = value;
          bestSeg = { x1, y1, x2, y2 };
        }
      }
    }
  }

  if (bestSeg) return bestSeg;

  // Fallback: single-fruit safe diagonal slash prioritizing golden_star & highest arc fruits
  const sorted = [...edibles].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return a.y - b.y;
  });

  const angles = [-0.65, 0.65, 0.0, Math.PI * 0.5];
  for (const target of sorted) {
    for (const ang of angles) {
      const jitter = (rng.nextFloat() * 2 - 1) * 0.12;
      const dx = Math.cos(ang + jitter) * 44;
      const dy = Math.sin(ang + jitter) * 44;
      const x1 = target.x - dx;
      const y1 = target.y - dy;
      const x2 = target.x + dx;
      const y2 = target.y + dy;
      if (isSafeSegment(x1, y1, x2, y2)) {
        return { x1, y1, x2, y2 };
      }
    }
  }

  return null;
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('fruitninja', state)`.
 * - Returns an unfinished bot ONLY when all human players finished OR all players are bots.
 * - Returns `null` while humans are still slicing so the 60fps canvas drives the Rival Bot!
 */
export function getPendingFruitNinjaBotPlayerId(state: FruitNinjaState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextFruitNinjaBotAction(
  state: FruitNinjaState,
  rng: RngProvider = defaultRng
): FruitNinjaAction | null {
  const botId = getPendingFruitNinjaBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const hasLiveScore = bot.score > 0 || bot.slicedCount > 0;
  const fallbackSliced = 24 + Math.floor(rng.nextFloat() * 14);
  const fallbackGolden = 1 + Math.floor(rng.nextFloat() * 3);
  const fallbackScore = fallbackSliced * 10 + fallbackGolden * 20 + 60;

  return {
    type: 'FINISH_RUN',
    playerId: bot.id,
    score: hasLiveScore ? bot.score : fallbackScore,
    slicedCount: hasLiveScore ? bot.slicedCount : fallbackSliced,
    goldenCount: hasLiveScore ? bot.goldenCount : fallbackGolden,
    maxCombo: hasLiveScore ? bot.maxCombo : 3,
    bombsHit: hasLiveScore ? bot.bombsHit : 0,
    lives: hasLiveScore ? bot.lives : 3,
  };
}
