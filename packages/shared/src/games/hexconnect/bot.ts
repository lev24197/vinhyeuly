import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  HEX_NEIGHBOR_OFFSETS,
  findHexWinningPath,
  getHexConnectCurrentPlayer,
  getLegalHexIndices,
} from './engine.js';
import type {
  HexCellOwner,
  HexConnectAction,
  HexConnectState,
  HexSide,
} from './types.js';

/** Virtual 2-bridge offsets in Hex: [dr, dc, shared1Dr, shared1Dc, shared2Dr, shared2Dc]. */
const VIRTUAL_BRIDGE_PATTERNS: readonly [number, number, number, number, number, number][] = [
  [-1, 2, -1, 1, 0, 1],
  [1, 1, 0, 1, 1, 0],
  [2, -1, 1, 0, 1, -1],
  [1, -2, 1, -1, 0, -1],
  [-1, -1, 0, -1, -1, 0],
  [-2, 1, -1, 0, -1, 1],
] as const;

const INF = 9999;

// Reusable 0-1 BFS scratch buffers (eliminates ~196 TypedArray allocations per move!)
let hexDistBuf = new Int16Array(64);
let hexDequeBuf = new Int16Array(256);

/**
 * Exact O(1) turn-based bot detector for `dispatch.ts` parity.
 */
export function getPendingHexConnectBotPlayerId(state: HexConnectState): string | null {
  if (state.phase !== 'playing' || state.players.length === 0) {
    return null;
  }
  const active = getHexConnectCurrentPlayer(state);
  return active && active.isBot ? active.id : null;
}

/**
 * 0-1 BFS minimum empty cells needed for `side` to connect its two opposite borders.
 * Runs in O(V + E) (~50 cells = <0.01ms) with zero per-call heap allocations.
 */
export function computeHexShortestDistance(
  board: readonly HexCellOwner[],
  size: number,
  side: HexSide,
): number {
  const total = size * size;
  if (hexDistBuf.length < total) {
    hexDistBuf = new Int16Array(total);
  }
  if (hexDequeBuf.length < total * 4) {
    hexDequeBuf = new Int16Array(total * 4);
  }
  const dist = hexDistBuf;
  dist.fill(INF, 0, total);
  const deque = hexDequeBuf;
  let head = total * 2;
  let tail = total * 2;

  for (let i = 0; i < size; i += 1) {
    const startIdx = side === 0 ? i : i * size;
    const owner = board[startIdx];
    if (owner === side) {
      dist[startIdx] = 0;
      deque[--head] = startIdx;
    } else if (owner === null) {
      dist[startIdx] = 1;
      deque[tail++] = startIdx;
    }
  }

  let best = INF;

  while (head < tail) {
    const cur = deque[head++];
    const curDist = dist[cur];
    if (curDist >= best) continue;

    const row = Math.floor(cur / size);
    const col = cur % size;
    if ((side === 0 && row === size - 1) || (side === 1 && col === size - 1)) {
      if (curDist < best) best = curDist;
      continue;
    }

    for (const [dr, dc] of HEX_NEIGHBOR_OFFSETS) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const ni = nr * size + nc;
      const occ = board[ni];
      if (occ !== null && occ !== side) continue;

      const stepCost = occ === side ? 0 : 1;
      const nd = curDist + stepCost;
      if (nd < dist[ni]) {
        dist[ni] = nd;
        if (stepCost === 0) {
          deque[--head] = ni;
        } else {
          deque[tail++] = ni;
        }
      }
    }
  }

  return best;
}

function countVirtualBridgesAt(
  board: readonly HexCellOwner[],
  size: number,
  index: number,
  side: HexSide,
): number {
  const row = Math.floor(index / size);
  const col = index % size;
  let bridges = 0;

  for (const [dr, dc, s1r, s1c, s2r, s2c] of VIRTUAL_BRIDGE_PATTERNS) {
    const tr = row + dr;
    const tc = col + dc;
    if (tr < 0 || tr >= size || tc < 0 || tc >= size) continue;
    if (board[tr * size + tc] !== side) continue;

    const c1r = row + s1r;
    const c1c = col + s1c;
    const c2r = row + s2r;
    const c2c = col + s2c;
    if (
      c1r >= 0 &&
      c1r < size &&
      c1c >= 0 &&
      c1c < size &&
      c2r >= 0 &&
      c2r < size &&
      c2c >= 0 &&
      c2c < size &&
      board[c1r * size + c1c] === null &&
      board[c2r * size + c2c] === null
    ) {
      bridges += 1;
    }
  }
  return bridges;
}

/**
 * Fast (<2ms) shortest-path 0-1 BFS + virtual-bridge + threat-blocking AI.
 * Exported for both Bot AI and the On-Demand Hint button!
 */
export function findBestHexMove(
  state: HexConnectState,
  rng: RngProvider = defaultRng,
): number | null {
  if (state.phase !== 'playing') return null;

  const legal = getLegalHexIndices(state.board);
  if (legal.length === 0) return null;

  const active = getHexConnectCurrentPlayer(state);
  const mySide: HexSide = active.side;
  const oppSide: HexSide = mySide === 0 ? 1 : 0;
  const size = state.size;
  const scratch = [...state.board];

  // 1. Instant Win check!
  for (const idx of legal) {
    scratch[idx] = mySide;
    if (findHexWinningPath(scratch, size, mySide).length > 0) {
      return idx;
    }
    scratch[idx] = null;
  }

  // 2. Instant Threat-Block check (opponent would win next move)!
  for (const idx of legal) {
    scratch[idx] = oppSide;
    if (findHexWinningPath(scratch, size, oppSide).length > 0) {
      return idx;
    }
    scratch[idx] = null;
  }

  // 3. Shortest-path 0-1 BFS + virtual-bridge & center dominance heuristic
  const myBefore = computeHexShortestDistance(state.board, size, mySide);
  const oppBefore = computeHexShortestDistance(state.board, size, oppSide);
  const center = (size - 1) / 2;

  let bestIdx = legal[0];
  let bestScore = -Infinity;

  for (const idx of legal) {
    scratch[idx] = mySide;
    const myAfter = computeHexShortestDistance(scratch, size, mySide);
    const oppAfter = computeHexShortestDistance(scratch, size, oppSide);
    scratch[idx] = null;

    const myGain = myBefore - myAfter;
    const oppBlock = oppAfter - oppBefore;

    const row = Math.floor(idx / size);
    const col = idx % size;
    const centerBias = (size - (Math.abs(row - center) + Math.abs(col - center))) * 2.4;
    const myBridges = countVirtualBridgesAt(state.board, size, idx, mySide);
    const oppBridgesCut = countVirtualBridgesAt(state.board, size, idx, oppSide);

    // Bonus for maintaining connection pressure on already-neighboring friendly stones
    let adjFriendly = 0;
    let adjEnemy = 0;
    for (const [dr, dc] of HEX_NEIGHBOR_OFFSETS) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const occ = state.board[nr * size + nc];
      if (occ === mySide) adjFriendly += 1;
      else if (occ === oppSide) adjEnemy += 1;
    }

    const score =
      myGain * 42 +
      oppBlock * 46 +
      (oppAfter - myAfter) * 14 +
      myBridges * 14 +
      oppBridgesCut * 10 +
      adjFriendly * 2.5 +
      adjEnemy * 3 +
      centerBias +
      rng.nextFloat() * 1.6;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestIdx;
}

export function getNextHexConnectBotAction(
  state: HexConnectState,
  rng: RngProvider = defaultRng,
): HexConnectAction | null {
  const botId = getPendingHexConnectBotPlayerId(state);
  if (!botId) return null;

  const index = findBestHexMove(state, rng);
  if (index === null) return null;

  return {
    type: 'PLACE_HEX',
    playerId: botId,
    index,
  };
}
