import type { RngProvider } from '../monopoly/types.js';
import { clampSuikaTier } from './engine.js';
import {
  SUIKA_FRUIT_TIERS,
  type SuikaBoxFrame,
  type SuikaDuelAction,
  type SuikaDuelState,
  type SuikaFruitBody,
  type SuikaFruitTier,
} from './types.js';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function chooseSuikaBotDropX(
  frame: SuikaBoxFrame,
  nextTier: SuikaFruitTier
): number {
  const safeTier = clampSuikaTier(nextTier);
  const def = SUIKA_FRUIT_TIERS[safeTier];
  const r = def.radius;
  const minX = r + 5;
  const maxX = Math.max(minX, frame.width - r - 5);

  if (frame.bodies.length === 0) {
    const offset = ((frame.nextBodyId % 5) - 2) * 14;
    return clamp(frame.width * 0.5 + offset, minX, maxX);
  }

  // Build candidate drop X positions: uniform grid + aligned above relevant fruits
  const candidates: number[] = [];
  const sampleCount = 17;
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i / (sampleCount - 1);
    candidates.push(minX + t * (maxX - minX));
  }

  for (let i = 0; i < frame.bodies.length; i += 1) {
    const b = frame.bodies[i];
    if (Math.abs(b.tier - safeTier) <= 1) {
      candidates.push(clamp(b.x, minX, maxX));
      // Slight left/right offset helps slide beside high stacks
      if (b.tier === safeTier) {
        candidates.push(clamp(b.x - r * 0.35, minX, maxX));
        candidates.push(clamp(b.x + r * 0.35, minX, maxX));
      }
    }
  }

  let bestX = frame.width * 0.5;
  let bestScore = -Infinity;

  for (let c = 0; c < candidates.length; c += 1) {
    const cx = candidates[c];
    let landY = frame.height - r;
    let supportBody: SuikaFruitBody | null = null;

    for (let i = 0; i < frame.bodies.length; i += 1) {
      const b = frame.bodies[i];
      const sumR = r + b.radius;
      const dx = Math.abs(b.x - cx);
      if (dx < sumR - 0.5) {
        const dy = Math.sqrt(Math.max(0, sumR * sumR - dx * dx));
        const contactY = b.y - dy;
        if (contactY < landY) {
          landY = contactY;
          supportBody = b;
        }
      }
    }

    let score = 0;

    // 1. Prefer lower stack positions to keep box safe from overflow
    const normalizedHeight = clamp((landY - frame.dangerY) / Math.max(1, frame.height - frame.dangerY), 0, 1);
    score += normalizedHeight * 140;

    // 2. Heavy danger penalty near or above danger line
    const topEdge = landY - r;
    if (topEdge < frame.dangerY + 12) {
      score -= 850;
    } else if (topEdge < frame.dangerY + 52) {
      score -= (frame.dangerY + 52 - topEdge) * 6.5;
    }

    // 3. Direct contact / nearby fruit synergy
    let hasDirectSameTier = false;
    for (let i = 0; i < frame.bodies.length; i += 1) {
      const b = frame.bodies[i];
      const dx = b.x - cx;
      const dy = b.y - landY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const touchSpan = r + b.radius;

      if (dist <= touchSpan * 1.02) {
        if (b.tier === safeTier) {
          hasDirectSameTier = true;
          score += 320 + safeTier * 34;
        } else if (b.tier === safeTier + 1) {
          score += 90 + safeTier * 10;
        } else if (b.tier === safeTier - 1) {
          score += 28;
        } else if (b.tier <= safeTier - 2 && b.y > landY) {
          // Penalize burying much smaller fruits under a big fruit
          score -= 115;
        }
      } else if (dist <= touchSpan * 1.25) {
        if (b.tier === safeTier) {
          score += 55 + safeTier * 8;
        } else if (b.tier === safeTier + 1) {
          score += 24;
        }
      }
    }

    if (supportBody && supportBody.tier === safeTier) {
      // Landing directly on top of a matching fruit guarantees an immediate merge;
      // reward cleaner horizontal alignment so the drop doesn't glance sideways.
      const align = clamp(1 - Math.abs(cx - supportBody.x) / Math.max(1, r + supportBody.radius), 0, 1);
      score += (hasDirectSameTier ? 60 : 320) + align * 45;
    }

    // 4. Gentle ordering bias: keep larger fruits slightly toward edges so small fruits collect cleanly
    const distFromCenter = Math.abs(cx - frame.width * 0.5) / (frame.width * 0.5);
    if (safeTier >= 3) {
      score += distFromCenter * 18;
    } else {
      score -= distFromCenter * 6;
    }

    if (score > bestScore) {
      bestScore = score;
      bestX = cx;
    }
  }

  return clamp(bestX, minX, maxX);
}

/**
 * O(1) bot turn selector for shared dispatch.ts wiring.
 * - During human-vs-bot live play, the 60fps canvas drives the rival bot box directly -> returns null.
 * - On round_over, returns the bot player so it can advance rounds cleanly.
 * - In pure Bot-vs-Bot stress simulations (all players are bots), returns players[0] on playing.
 */
export function getPendingSuikaDuelBotPlayerId(state: SuikaDuelState): string | null {
  if (state.phase === 'round_over') {
    return state.players.find((p) => p.isBot)?.id ?? null;
  }
  if (
    state.phase === 'playing' &&
    state.players.length > 0 &&
    state.players.every((p) => p.isBot)
  ) {
    return state.players[0].id;
  }
  return null;
}

export function getNextSuikaDuelBotAction(
  state: SuikaDuelState,
  rng?: RngProvider
): SuikaDuelAction | null {
  if (state.phase === 'game_over') {
    return null;
  }

  if (state.phase === 'round_over') {
    const bot = state.players.find((p) => p.isBot);
    return bot ? { type: 'NEXT_ROUND', playerId: bot.id } : null;
  }

  if (state.phase !== 'playing') {
    return null;
  }

  // Live human-vs-bot gameplay is driven by the 60fps Canvas physics loop
  if (state.players.length === 0 || !state.players.every((p) => p.isBot)) {
    return null;
  }

  // Pure Bot-vs-Bot deterministic simulation for stress tests
  const totalMerges = state.players.reduce((acc, p) => acc + p.merges, 0);
  const actor = state.players[totalMerges % state.players.length];
  if (!actor || !actor.alive) {
    return null;
  }

  const r = rng ? rng.nextFloat() : ((totalMerges * 37 + state.roundNumber * 13) % 100) / 100;
  let mergedTier: SuikaFruitTier = 2;
  if (actor.score >= state.settings.targetScore * 0.65 && r > 0.65) {
    mergedTier = 8;
  } else if (r > 0.8) {
    mergedTier = 7;
  } else if (r > 0.55) {
    mergedTier = 6;
  } else if (r > 0.3) {
    mergedTier = 5;
  } else {
    mergedTier = 4;
  }

  const chainCount = r > 0.72 ? 2 : 1;
  return {
    type: 'REPORT_MERGE',
    playerId: actor.id,
    mergedTier,
    chainCount,
    createdWatermelon: mergedTier === 8,
  };
}
