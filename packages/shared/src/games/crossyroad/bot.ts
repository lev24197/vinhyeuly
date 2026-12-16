import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  colToCrossyX,
  getCrossyLane,
  wrapCrossyEntityX,
  xToCrossyCol,
} from './engine.js';
import {
  CROSSY_HOP_DURATION_SEC,
  CROSSY_POINTS_PER_ROW,
  CROSSY_STAR_BONUS,
  CROSSY_TILE_W,
  type CrossyBotDifficulty,
  type CrossyDirection,
  type CrossyFrame,
  type CrossyLane,
  type CrossyRoadAction,
  type CrossyRoadState,
} from './types.js';

function isRoadClearInWindow(
  lane: CrossyLane,
  targetX: number,
  arenaW: number,
  tStart: number,
  tEnd: number,
  clearancePad: number
): boolean {
  const samples = 5;
  for (let i = 0; i <= samples; i++) {
    const t = tStart + ((tEnd - tStart) * i) / samples;
    for (const veh of lane.vehicles) {
      const predX = wrapCrossyEntityX(veh.x + lane.speed * t, lane.loopSpan, arenaW);
      if (Math.abs(targetX - predX) < veh.width * 0.5 + clearancePad) {
        return false;
      }
    }
  }
  return true;
}

function isRiverLogSafeAtArrival(
  lane: CrossyLane,
  targetX: number,
  arenaW: number,
  tArrive: number
): boolean {
  const driftAfter = lane.speed * 0.28;
  for (const lg of lane.logs) {
    const arriveLogX = wrapCrossyEntityX(lg.x + lane.speed * tArrive, lane.loopSpan, arenaW);
    if (Math.abs(targetX - arriveLogX) <= lg.width * 0.5 - 12) {
      const futureX = targetX + driftAfter;
      if (futureX >= 44 && futureX <= arenaW - 44) {
        return true;
      }
    }
  }
  return false;
}

function isLandingSafe(
  frame: CrossyFrame,
  targetRow: number,
  targetX: number,
  clearancePad: number
): boolean {
  const lane = getCrossyLane(frame, targetRow);
  if (!lane) return false;
  if (lane.kind === 'grass') {
    const col = xToCrossyCol(targetX);
    return !lane.treeCols.includes(col);
  }
  if (lane.kind === 'road') {
    return isRoadClearInWindow(
      lane,
      targetX,
      frame.width,
      CROSSY_HOP_DURATION_SEC * 0.6,
      CROSSY_HOP_DURATION_SEC + 0.24,
      clearancePad
    );
  }
  return isRiverLogSafeAtArrival(lane, targetX, frame.width, CROSSY_HOP_DURATION_SEC);
}

/**
 * Smart 60fps Lookahead Bot AI for Crossy Road:
 * - Predicts oncoming traffic windows and drifting wooden river logs cleanly.
 * - Sidesteps around trees on grass lanes and avoids river edge drift.
 * - Crosses 15–40+ lanes reliably without instant crash!
 */
export function computeCrossyBotHop(
  frame: CrossyFrame,
  difficulty: CrossyBotDifficulty = 'normal'
): CrossyDirection | null {
  if (frame.finished || frame.hopping) return null;

  const curRow = Math.round(frame.playerRow);
  const curLane = getCrossyLane(frame, curRow);
  if (!curLane) return null;

  const clearancePad = difficulty === 'hard' ? 20 : difficulty === 'normal' ? 24 : 28;
  const hopCooldown = difficulty === 'hard' ? 0.05 : difficulty === 'normal' ? 0.13 : 0.25;

  const nextRow = curRow + 1;
  const nextLane = getCrossyLane(frame, nextRow);
  const curCol = xToCrossyCol(frame.playerX);

  // Target X if hopping straight forward
  const forwardX =
    nextLane?.kind === 'river' ? frame.playerX : colToCrossyX(curCol);

  // 1. Emergency evasion: car approaching on current road OR drifting near river edge!
  if (curLane.kind === 'road') {
    const dangerSoon = !isRoadClearInWindow(
      curLane,
      frame.playerX,
      frame.width,
      0.04,
      0.34,
      clearancePad - 4
    );
    if (dangerSoon) {
      if (isLandingSafe(frame, nextRow, forwardX, clearancePad - 4)) return 'up';
      if (curRow > 0 && isLandingSafe(frame, curRow - 1, colToCrossyX(curCol), clearancePad - 4)) {
        return 'down';
      }
    }
  }

  if (curLane.kind === 'river') {
    const nearLeft = frame.playerX < 74 && curLane.speed < 0;
    const nearRight = frame.playerX > frame.width - 74 && curLane.speed > 0;
    if (nearLeft || nearRight) {
      if (isLandingSafe(frame, nextRow, forwardX, clearancePad - 4)) return 'up';
      const rescueDir: CrossyDirection = nearLeft ? 'right' : 'left';
      const rescueX = frame.playerX + (rescueDir === 'right' ? CROSSY_TILE_W : -CROSSY_TILE_W);
      if (isRiverLogSafeAtArrival(curLane, rescueX, frame.width, CROSSY_HOP_DURATION_SEC)) {
        return rescueDir;
      }
      if (curRow > 0 && isLandingSafe(frame, curRow - 1, frame.playerX, clearancePad - 4)) {
        return 'down';
      }
    }
  }

  // Respect natural difficulty hop cadence outside emergencies
  if (frame.idleSec < hopCooldown) return null;

  // 2. Primary objective: hop FORWARD into nextRow as soon as it is safe!
  if (nextLane && isLandingSafe(frame, nextRow, forwardX, clearancePad)) {
    // On safe grass, if a Heart Star sits 1 tile sideways and is safe, grab it first on normal/hard!
    if (curLane.kind === 'grass' && difficulty !== 'easy') {
      const nearbyStar = frame.stars.find(
        (s) => !s.collected && s.row === curRow && Math.abs(s.col - curCol) === 1
      );
      if (nearbyStar && !curLane.treeCols.includes(nearbyStar.col)) {
        return nearbyStar.col > curCol ? 'right' : 'left';
      }
    }
    return 'up';
  }

  // 3. If nextRow is a grass lane blocked by a tree right ahead, sidestep toward open center!
  if (nextLane?.kind === 'grass' && nextLane.treeCols.includes(curCol)) {
    const openCandidates = [curCol - 1, curCol + 1, curCol - 2, curCol + 2].filter(
      (c) => c >= 1 && c <= frame.cols - 2 && !nextLane.treeCols.includes(c)
    );
    if (openCandidates.length > 0) {
      // Pick open column closest to center (col 5)
      openCandidates.sort((a, b) => Math.abs(a - 5) - Math.abs(b - 5));
      const targetCol = openCandidates[0];
      const stepDir: CrossyDirection = targetCol > curCol ? 'right' : 'left';
      const stepX =
        curLane.kind === 'river'
          ? frame.playerX + (stepDir === 'right' ? CROSSY_TILE_W : -CROSSY_TILE_W)
          : colToCrossyX(curCol + (stepDir === 'right' ? 1 : -1));
      if (isLandingSafe(frame, curRow, stepX, clearancePad)) {
        return stepDir;
      }
    }
  }

  // 4. Gently re-center on safe grass if near extreme edges (cols 0..1 or 9..10)
  if (curLane.kind === 'grass' && (curCol <= 1 || curCol >= frame.cols - 2)) {
    const centerDir: CrossyDirection = curCol <= 1 ? 'right' : 'left';
    const nextCol = curCol + (centerDir === 'right' ? 1 : -1);
    if (!curLane.treeCols.includes(nextCol)) {
      return centerDir;
    }
  }

  // Otherwise wait patiently for traffic gap or approaching river log!
  return null;
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('crossyroad', state)`.
 * - Returns an unfinished bot ONLY when all humans finished OR all players are bots.
 * - Returns `null` while humans are still crossing so the 60fps canvas drives the Rival Bot!
 */
export function getPendingCrossyRoadBotPlayerId(state: CrossyRoadState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextCrossyRoadBotAction(
  state: CrossyRoadState,
  rng: RngProvider = defaultRng
): CrossyRoadAction | null {
  const botId = getPendingCrossyRoadBotPlayerId(state);
  if (!botId) return null;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return null;

  const hasLiveScore = bot.score > 0 || bot.maxRow > 0;
  const fallbackRows = 16 + Math.floor(rng.nextFloat() * 18);
  const fallbackStars = 2 + Math.floor(rng.nextFloat() * 5);
  const fallbackScore =
    fallbackRows * CROSSY_POINTS_PER_ROW + fallbackStars * CROSSY_STAR_BONUS;

  return {
    type: 'FINISH_CROSSING',
    playerId: bot.id,
    score: hasLiveScore ? bot.score : fallbackScore,
    maxRow: hasLiveScore ? bot.maxRow : fallbackRows,
    starsCollected: hasLiveScore ? bot.starsCollected : fallbackStars,
    endReason: 'timeout',
  };
}
