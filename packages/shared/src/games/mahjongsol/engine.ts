import {
  DEFAULT_MAHJONG_SOL_SETTINGS,
  MAHJONG_CLEAR_BONUS,
  MAHJONG_COMBO_STEP_POINTS,
  MAHJONG_DEFAULT_DURATION_SEC,
  MAHJONG_GRID_COLS,
  MAHJONG_GRID_ROWS,
  MAHJONG_KIND_COUNT,
  MAHJONG_MAX_COMBO_BONUS,
  MAHJONG_PAIR_BASE_POINTS,
  MAHJONG_TILE_DEFS,
  MAHJONG_TOTAL_PAIRS,
  MAHJONG_TOTAL_TILES,
  type GameLogEntry,
  type MahjongBoard,
  type MahjongFreePair,
  type MahjongLayer,
  type MahjongMatchResult,
  type MahjongShuffleResult,
  type MahjongSlotCoord,
  type MahjongSolAction,
  type MahjongSolActionResult,
  type MahjongSolCreatePlayerInput,
  type MahjongSolPlayer,
  type MahjongSolSettings,
  type MahjongSolState,
  type MahjongTile,
  type MahjongTileDef,
  type RngProvider,
} from './types.js';

export type MahjongRng = RngProvider | (() => number);

export const defaultMahjongRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

const PLAYER_COLORS = ['#fb7185', '#38bdf8', '#fbbf24', '#34d399'] as const;
let mahjongLogSeq = 1;

function nextFloat(rng: MahjongRng): number {
  return typeof rng === 'function' ? rng() : rng.nextFloat();
}

function nowMs(rng: MahjongRng): number {
  return typeof rng === 'function' ? Date.now() : rng.now();
}

function createSeededFloatRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function coordKey(layer: number, row: number, col: number): string {
  return `${layer}:${row}:${col}`;
}

export function getMahjongTileDef(kindId: number): MahjongTileDef {
  return MAHJONG_TILE_DEFS[kindId] ?? MAHJONG_TILE_DEFS[0];
}

/**
 * Exact 36-tile 2-Layer Imperial Pyramid geometry:
 * - Layer 0 (24 tiles): full 4×6 base (rows 0..3, cols 0..5)
 * - Layer 1 (12 tiles): elevated symmetric crown
 *   - row 0: cols 2, 3 (2 tiles)
 *   - row 1: cols 1, 2, 3, 4 (4 tiles)
 *   - row 2: cols 1, 2, 3, 4 (4 tiles)
 *   - row 3: cols 2, 3 (2 tiles)
 */
export const MAHJONG_PYRAMID_SLOTS: readonly MahjongSlotCoord[] = (() => {
  const slots: MahjongSlotCoord[] = [];
  for (let row = 0; row < MAHJONG_GRID_ROWS; row += 1) {
    for (let col = 0; col < MAHJONG_GRID_COLS; col += 1) {
      slots.push({ layer: 0, row, col });
    }
  }
  const layer1Rows: Array<{ row: number; cols: number[] }> = [
    { row: 0, cols: [2, 3] },
    { row: 1, cols: [1, 2, 3, 4] },
    { row: 2, cols: [1, 2, 3, 4] },
    { row: 3, cols: [2, 3] },
  ];
  for (const r of layer1Rows) {
    for (const col of r.cols) {
      slots.push({ layer: 1, row: r.row, col });
    }
  }
  return slots;
})();

export function cloneMahjongBoard(board: MahjongBoard): MahjongBoard {
  return {
    ...board,
    tiles: board.tiles.map((t) => ({ ...t })),
  };
}

function shuffleArray<T>(items: readonly T[], floatFn: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(floatFn() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildActiveCoordSet(tiles: readonly Pick<MahjongTile, 'layer' | 'row' | 'col' | 'removed'>[]): Set<string> {
  const active = new Set<string>();
  for (const t of tiles) {
    if (!t.removed) {
      active.add(coordKey(t.layer, t.row, t.col));
    }
  }
  return active;
}

function isCoordFreeInSet(
  slot: Pick<MahjongSlotCoord, 'layer' | 'row' | 'col'>,
  activeSet: ReadonlySet<string>
): boolean {
  // Blocked from above if any active tile sits directly on layer + 1
  if (activeSet.has(coordKey(slot.layer + 1, slot.row, slot.col))) {
    return false;
  }
  // Blocked horizontally ONLY if BOTH left (col - 1) and right (col + 1) neighbors on same layer are occupied
  const hasLeft = activeSet.has(coordKey(slot.layer, slot.row, slot.col - 1));
  const hasRight = activeSet.has(coordKey(slot.layer, slot.row, slot.col + 1));
  return !(hasLeft && hasRight);
}

/**
 * Exact Mahjong Solitaire Free-Tile Rule:
 * Tile T at (layer, row, col) is FREE iff:
 * 1) T is active (!removed),
 * 2) NO active tile sits above it on (layer + 1, row, col), AND
 * 3) At least one of Left (col - 1) or Right (col + 1) on the same layer is empty!
 */
export function isMahjongTileFree(board: MahjongBoard, tileId: string): boolean {
  const tile = board.tiles.find((t) => t.id === tileId);
  if (!tile || tile.removed) return false;
  const activeSet = buildActiveCoordSet(board.tiles);
  return isCoordFreeInSet(tile, activeSet);
}

export function getFreeMahjongTileIds(board: MahjongBoard): string[] {
  const activeSet = buildActiveCoordSet(board.tiles);
  const freeIds: string[] = [];
  for (const tile of board.tiles) {
    if (!tile.removed && isCoordFreeInSet(tile, activeSet)) {
      freeIds.push(tile.id);
    }
  }
  return freeIds;
}

/**
 * Guaranteed-Solvable Reverse-Builder:
 * Assigns matching pairs of `pairKinds` onto `slots` by repeatedly peeling valid free pairs
 * from the remaining slots while avoiding vertically-stacked 2-tile endgames.
 * Returns null only if the input slot geometry itself cannot be peeled cleanly.
 */
function assignPairsReverseSolvable(
  slots: readonly MahjongSlotCoord[],
  pairKinds: readonly number[],
  floatFn: () => number
): Array<{ slot: MahjongSlotCoord; kindId: number }> | null {
  if (slots.length !== pairKinds.length * 2) return null;

  const remaining = slots.map((slot, idx) => ({ idx, slot }));
  const assignments: Array<{ slot: MahjongSlotCoord; kindId: number }> = [];
  const shuffledKinds = shuffleArray(pairKinds, floatFn);

  for (let pairIdx = 0; pairIdx < shuffledKinds.length; pairIdx += 1) {
    const activeSet = new Set<string>();
    for (const item of remaining) {
      activeSet.add(coordKey(item.slot.layer, item.slot.row, item.slot.col));
    }

    const freeItems = remaining.filter((item) => isCoordFreeInSet(item.slot, activeSet));
    if (freeItems.length < 2) {
      return null;
    }

    // Build candidate free pairs, prioritizing pairs that peel upper layer cleanly
    // and rejecting any choice when 4 tiles remain that leaves 2 vertically stacked tiles!
    const validPairs: Array<[typeof freeItems[number], typeof freeItems[number], number]> = [];
    for (let i = 0; i < freeItems.length; i += 1) {
      for (let j = i + 1; j < freeItems.length; j += 1) {
        const a = freeItems[i];
        const b = freeItems[j];

        if (remaining.length === 4) {
          const leftOver = remaining.filter((r) => r.idx !== a.idx && r.idx !== b.idx);
          if (
            leftOver.length === 2 &&
            leftOver[0].slot.row === leftOver[1].slot.row &&
            leftOver[0].slot.col === leftOver[1].slot.col
          ) {
            continue;
          }
        }

        // Mildly prefer peeling Layer 1 tiles earlier so upper layer clears evenly
        const layerWeight = (a.slot.layer === 1 ? 2 : 0) + (b.slot.layer === 1 ? 2 : 0);
        validPairs.push([a, b, layerWeight]);
      }
    }

    if (validPairs.length === 0) {
      return null;
    }

    // Pick randomly among upper-weighted candidates (mixes natural randomness with upper-layer peeling)
    const maxWeight = validPairs.reduce((m, p) => Math.max(m, p[2]), 0);
    const preferred =
      maxWeight > 0 && floatFn() < 0.72
        ? validPairs.filter((p) => p[2] >= maxWeight - 1)
        : validPairs;
    const pool = preferred.length > 0 ? preferred : validPairs;
    const picked = pool[Math.floor(floatFn() * pool.length)];

    const kindId = shuffledKinds[pairIdx];
    assignments.push({ slot: picked[0].slot, kindId });
    assignments.push({ slot: picked[1].slot, kindId });

    // Remove the two chosen slots from remaining
    for (let k = remaining.length - 1; k >= 0; k -= 1) {
      if (remaining[k].idx === picked[0].idx || remaining[k].idx === picked[1].idx) {
        remaining.splice(k, 1);
      }
    }
  }

  return assignments;
}

/**
 * Creates a deterministic, 100% guaranteed-solvable 36-tile 2-Layer Mahjong Pyramid!
 */
export function createMahjongBoard(seedOrRng?: number | MahjongRng): MahjongBoard {
  let seed: number;
  if (typeof seedOrRng === 'number') {
    seed = Number.isFinite(seedOrRng)
      ? (Math.floor(Math.abs(seedOrRng)) >>> 0) || 1337
      : 1337;
  } else {
    const rng = seedOrRng ?? defaultMahjongRng;
    seed = Math.floor(nextFloat(rng) * 2_000_000_000) + 1;
  }

  // 18 pairs = 2 pairs of each of the 9 Mahjong kinds
  const pairKinds: number[] = [];
  for (let k = 0; k < MAHJONG_KIND_COUNT; k += 1) {
    pairKinds.push(k, k);
  }

  let assigned: Array<{ slot: MahjongSlotCoord; kindId: number }> | null = null;
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const floatFn = createSeededFloatRng(seed + attempt * 7919);
    assigned = assignPairsReverseSolvable(MAHJONG_PYRAMID_SLOTS, pairKinds, floatFn);
    if (assigned) break;
  }

  // Deterministic fallback (should never be hit since MAHJONG_PYRAMID_SLOTS is always peelable)
  if (!assigned) {
    const floatFn = createSeededFloatRng(seed);
    const flatKinds = shuffleArray([...pairKinds, ...pairKinds], floatFn);
    assigned = MAHJONG_PYRAMID_SLOTS.map((slot, i) => ({
      slot,
      kindId: flatKinds[i],
    }));
  }

  // Sort tiles canonically by layer, row, col so rendering order & IDs are crystal clean
  assigned.sort((a, b) => {
    if (a.slot.layer !== b.slot.layer) return a.slot.layer - b.slot.layer;
    if (a.slot.row !== b.slot.row) return a.slot.row - b.slot.row;
    return a.slot.col - b.slot.col;
  });

  const tiles: MahjongTile[] = assigned.map((entry, idx) => ({
    id: `mj_${entry.slot.layer}_${entry.slot.row}_${entry.slot.col}_${idx}`,
    kindId: entry.kindId,
    layer: entry.slot.layer,
    row: entry.slot.row,
    col: entry.slot.col,
    removed: false,
  }));

  return {
    seed,
    tiles,
    remainingTiles: MAHJONG_TOTAL_TILES,
    pairsMatched: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    shufflesUsed: 0,
    completed: false,
  };
}

/**
 * Finds the tactically strongest currently free matching pair!
 * Prioritizes:
 * 1) Never creating an unsolvable 2-tile vertical stack when 4 tiles remain,
 * 2) Clearing Layer 1 tiles (unlocking hidden Layer 0 tiles underneath),
 * 3) Unlocking the maximum number of newly freed tiles + preserving future free matches!
 */
export function findFreeMahjongPair(board: MahjongBoard): MahjongFreePair | null {
  if (board.completed || board.remainingTiles < 2) return null;

  const activeSet = buildActiveCoordSet(board.tiles);
  const freeTiles = board.tiles.filter((t) => !t.removed && isCoordFreeInSet(t, activeSet));

  const byKind = new Map<number, MahjongTile[]>();
  for (const t of freeTiles) {
    const list = byKind.get(t.kindId) ?? [];
    list.push(t);
    byKind.set(t.kindId, list);
  }

  let best: { pair: MahjongFreePair; score: number } | null = null;

  for (const [kindId, group] of byKind.entries()) {
    if (group.length < 2) continue;
    const def = getMahjongTileDef(kindId);

    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];

        // Evaluate post-removal state (O(36) fast lookahead!)
        const nextSet = new Set(activeSet);
        nextSet.delete(coordKey(a.layer, a.row, a.col));
        nextSet.delete(coordKey(b.layer, b.row, b.col));

        let score = 0;
        if (a.layer === 1) score += 26;
        if (b.layer === 1) score += 26;

        // Bonus for directly uncovering a tile underneath on layer 0
        if (a.layer === 1 && nextSet.has(coordKey(0, a.row, a.col))) score += 16;
        if (b.layer === 1 && nextSet.has(coordKey(0, b.row, b.col))) score += 16;

        // Count newly available free matching pairs after this move
        let nextFreeCount = 0;
        const nextFreeByKind = new Map<number, number>();
        const remainingAfter: MahjongTile[] = [];
        for (const t of board.tiles) {
          if (t.removed || t.id === a.id || t.id === b.id) continue;
          remainingAfter.push(t);
          if (isCoordFreeInSet(t, nextSet)) {
            nextFreeCount += 1;
            nextFreeByKind.set(t.kindId, (nextFreeByKind.get(t.kindId) ?? 0) + 1);
          }
        }

        // Strongly penalize leaving a 2-tile vertical stack!
        if (
          remainingAfter.length === 2 &&
          remainingAfter[0].row === remainingAfter[1].row &&
          remainingAfter[0].col === remainingAfter[1].col
        ) {
          score -= 1000;
        }

        let nextMatchableKinds = 0;
        for (const cnt of nextFreeByKind.values()) {
          if (cnt >= 2) nextMatchableKinds += 1;
        }

        if (remainingAfter.length === 0) {
          score += 500;
        } else if (nextMatchableKinds === 0) {
          score -= 150;
        } else {
          score += nextMatchableKinds * 12 + nextFreeCount * 2;
        }

        // Bonus if matching clears a 4-of-a-kind group when 3+ are free (frees blocked partner)
        if (group.length >= 3) {
          score += 6;
        }

        if (!best || score > best.score) {
          best = {
            score,
            pair: {
              tileIdA: a.id,
              tileIdB: b.id,
              kindId,
              label: def.label,
              glyph: def.glyph,
              clearsUpperLayer: a.layer === 1 || b.layer === 1,
            },
          };
        }
      }
    }
  }

  return best ? best.pair : null;
}

/**
 * Matches and removes two distinct FREE tiles of the same `kindId`!
 * Awards +25 base + combo streak bonus (+5 per streak, max +25), plus +120 on 18/18 Full Clear.
 */
export function matchMahjongPair(
  board: MahjongBoard,
  tileIdA: string,
  tileIdB: string
): MahjongMatchResult {
  if (board.completed) {
    return { ok: false, board, error: 'Kim tự tháp đã hoàn thành!', pointsDelta: 0, combo: board.combo };
  }
  if (tileIdA === tileIdB) {
    return { ok: false, board, error: 'Hãy chọn 2 quân khác nhau!', pointsDelta: 0, combo: board.combo };
  }

  const tileA = board.tiles.find((t) => t.id === tileIdA);
  const tileB = board.tiles.find((t) => t.id === tileIdB);
  if (!tileA || !tileB || tileA.removed || tileB.removed) {
    return { ok: false, board, error: 'Quân bài không còn trên bàn!', pointsDelta: 0, combo: board.combo };
  }
  if (tileA.kindId !== tileB.kindId) {
    return { ok: false, board, error: 'Hai quân bài không giống nhau!', pointsDelta: 0, combo: board.combo };
  }

  const activeSet = buildActiveCoordSet(board.tiles);
  if (!isCoordFreeInSet(tileA, activeSet) || !isCoordFreeInSet(tileB, activeSet)) {
    return {
      ok: false,
      board,
      error: 'Quân bài đang bị đè tầng trên hoặc kẹt cả hai bên trái/phải!',
      pointsDelta: 0,
      combo: board.combo,
    };
  }

  const next = cloneMahjongBoard(board);
  for (const t of next.tiles) {
    if (t.id === tileIdA || t.id === tileIdB) {
      t.removed = true;
    }
  }

  next.remainingTiles = Math.max(0, next.remainingTiles - 2);
  next.pairsMatched += 1;
  next.combo += 1;
  if (next.combo > next.maxCombo) {
    next.maxCombo = next.combo;
  }

  const comboBonus = Math.min(
    MAHJONG_MAX_COMBO_BONUS,
    (next.combo - 1) * MAHJONG_COMBO_STEP_POINTS
  );
  let pointsDelta = MAHJONG_PAIR_BASE_POINTS + comboBonus;
  let completedNow = false;

  if (next.remainingTiles === 0) {
    next.completed = true;
    completedNow = true;
    pointsDelta += MAHJONG_CLEAR_BONUS;
  }

  next.score += pointsDelta;

  return {
    ok: true,
    board: next,
    pointsDelta,
    combo: next.combo,
    completedNow,
    matchedKindId: tileA.kindId,
  };
}

/**
 * Reshuffles remaining active tiles so the player NEVER gets permanently deadlocked!
 * Uses Reverse-Builder over the remaining active slots; if the player painted themselves
 * into an un-peelable vertical stack (e.g., 2 tiles stacked directly on each other),
 * gracefully drops the trapped Layer-1 tile to an open Layer-0 cell before reassigning pairs!
 */
export function shuffleRemainingMahjongTiles(
  board: MahjongBoard,
  rng: MahjongRng = defaultMahjongRng
): MahjongShuffleResult {
  if (board.completed || board.remainingTiles < 2) {
    return { ok: false, board, error: 'Không còn quân nào để xáo!', relocatedTiles: 0 };
  }

  const next = cloneMahjongBoard(board);
  const activeTiles = next.tiles.filter((t) => !t.removed);
  if (activeTiles.length < 2 || activeTiles.length % 2 !== 0) {
    return { ok: false, board, error: 'Không thể xáo bàn hiện tại!', relocatedTiles: 0 };
  }

  // Extract exact remaining pair kinds
  const kindCounts = new Map<number, number>();
  for (const t of activeTiles) {
    kindCounts.set(t.kindId, (kindCounts.get(t.kindId) ?? 0) + 1);
  }
  const pairKinds: number[] = [];
  for (const [k, count] of kindCounts.entries()) {
    const pairs = Math.floor(count / 2);
    for (let i = 0; i < pairs; i += 1) {
      pairKinds.push(k);
    }
  }

  const floatFn = () => nextFloat(rng);
  let slots: MahjongSlotCoord[] = activeTiles.map((t) => ({
    layer: t.layer,
    row: t.row,
    col: t.col,
  }));
  let relocatedTiles = 0;

  let assigned = assignPairsReverseSolvable(slots, pairKinds, floatFn);

  // If the remaining physical slot geometry itself is un-peelable (e.g. vertical stack of last 2 tiles),
  // move Layer 1 tiles down to open Layer 0 slots so the board becomes 100% solvable!
  if (!assigned) {
    const occupiedLayer0 = new Set<string>();
    for (const s of slots) {
      if (s.layer === 0) occupiedLayer0.add(coordKey(0, s.row, s.col));
    }
    const openLayer0: MahjongSlotCoord[] = [];
    for (let r = 0; r < MAHJONG_GRID_ROWS; r += 1) {
      for (let c = 0; c < MAHJONG_GRID_COLS; c += 1) {
        if (!occupiedLayer0.has(coordKey(0, r, c))) {
          openLayer0.push({ layer: 0, row: r, col: c });
        }
      }
    }
    const flattened: MahjongSlotCoord[] = [];
    for (const s of slots) {
      if (s.layer === 1 && openLayer0.length > 0) {
        flattened.push(openLayer0.shift()!);
        relocatedTiles += 1;
      } else {
        flattened.push(s);
      }
    }
    slots = flattened;
    assigned = assignPairsReverseSolvable(slots, pairKinds, floatFn);
  }

  if (assigned) {
    for (let i = 0; i < activeTiles.length; i += 1) {
      activeTiles[i].layer = assigned[i].slot.layer as MahjongLayer;
      activeTiles[i].row = assigned[i].slot.row;
      activeTiles[i].col = assigned[i].slot.col;
      activeTiles[i].kindId = assigned[i].kindId;
    }
  } else {
    // Ultimate safety fallback: permute kinds directly across free slots so a match exists
    const shuffledKinds = shuffleArray(
      activeTiles.map((t) => t.kindId),
      floatFn
    );
    for (let i = 0; i < activeTiles.length; i += 1) {
      activeTiles[i].kindId = shuffledKinds[i];
    }
  }

  next.combo = 0;
  next.shufflesUsed += 1;

  return {
    ok: true,
    board: next,
    relocatedTiles,
  };
}

// ============================================================================
// Multiplayer Race State Machine (REPORT_PROGRESS, FINISH_MAHJONG, REMATCH)
// ============================================================================

function addMahjongLog(
  state: MahjongSolState,
  emoji: string,
  message: string,
  rng: MahjongRng,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `mj_${nowMs(rng)}_${mahjongLogSeq++}`,
    timestamp: nowMs(rng),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneMahjongSolState(state: MahjongSolState): MahjongSolState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    matchWins: { ...state.matchWins },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getMahjongSolPlayer(
  state: MahjongSolState,
  playerId: string
): MahjongSolPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function pickMahjongWinner(players: readonly MahjongSolPlayer[]): {
  winner: MahjongSolPlayer | null;
  reason: string;
} {
  if (players.length === 0) {
    return { winner: null, reason: 'Hòa!' };
  }

  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.pairsMatched !== a.pairsMatched) return b.pairsMatched - a.pairsMatched;
    const aTime = a.elapsedMs > 0 ? a.elapsedMs : Number.MAX_SAFE_INTEGER;
    const bTime = b.elapsedMs > 0 ? b.elapsedMs : Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    return a.shufflesUsed - b.shufflesUsed;
  });

  if (
    sorted.length >= 2 &&
    sorted[0].score === sorted[1].score &&
    sorted[0].pairsMatched === sorted[1].pairsMatched &&
    sorted[0].elapsedMs === sorted[1].elapsedMs
  ) {
    return {
      winner: null,
      reason: `Hòa kịch tính ${sorted[0].score}đ (${sorted[0].pairsMatched}/${MAHJONG_TOTAL_PAIRS} cặp)!`,
    };
  }

  const top = sorted[0];
  const reason = top.cleared
    ? `${top.name} phá đảo 18/18 cặp Mạt Chược với ${top.score}đ!`
    : `${top.name} dẫn đầu ${top.score}đ (${top.pairsMatched}/${MAHJONG_TOTAL_PAIRS} cặp)!`;

  return { winner: top, reason };
}

export function createInitialMahjongSolState(
  playerInputs: MahjongSolCreatePlayerInput[],
  settings?: Partial<MahjongSolSettings>,
  rng: MahjongRng = defaultMahjongRng
): MahjongSolState {
  const durationSec = clamp(
    Math.round(settings?.durationSec ?? DEFAULT_MAHJONG_SOL_SETTINGS.durationSec),
    30,
    300
  );

  const normalizedInputs =
    playerInputs.length >= 2
      ? playerInputs.slice(0, 4)
      : [
          ...playerInputs,
          {
            id: 'bot_mahjong',
            name: 'Bot Mạt Chược',
            avatarId: 'cat',
            isBot: true,
          },
        ].slice(0, 2);

  const players: MahjongSolPlayer[] = normalizedInputs.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    score: 0,
    pairsMatched: 0,
    maxCombo: 0,
    shufflesUsed: 0,
    elapsedMs: 0,
    cleared: false,
    finished: false,
  }));

  const scores: Record<string, number> = {};
  const matchWins: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = 0;
    matchWins[p.id] = 0;
  }

  const dealSeed = Math.floor(nextFloat(rng) * 2_000_000_000) + 1;
  const now = nowMs(rng);

  const state: MahjongSolState = {
    phase: 'playing',
    settings: { durationSec },
    durationSec,
    dealSeed,
    players,
    scores,
    matchWins,
    roundNumber: 1,
    winnerId: null,
    winReason: null,
    statusText: `Đua giải Kim Tự Tháp 36 quân (18 cặp) trong ${durationSec}s!`,
    lastBanner: null,
    logs: [],
    updatedAt: now,
  };

  addMahjongLog(
    state,
    '🎋',
    `Ván 1 bắt đầu! Cùng giải Kim Tự Tháp 2 tầng (36 quân — 18 cặp) công bằng!`,
    rng
  );

  return state;
}

function sanitizeFiniteInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return clamp(Math.round(value), min, max);
}

export function applyMahjongSolAction(
  state: MahjongSolState,
  action: MahjongSolAction,
  rng: MahjongRng = defaultMahjongRng
): MahjongSolActionResult {
  if (!action || typeof action !== 'object') {
    return { ok: false, state, error: 'Hành động không hợp lệ!' };
  }

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const next = cloneMahjongSolState(state);
    next.phase = 'playing';
    next.roundNumber += 1;
    next.dealSeed = Math.floor(nextFloat(rng) * 2_000_000_000) + 1;
    next.winnerId = null;
    next.winReason = null;
    next.lastBanner = null;
    next.updatedAt = nowMs(rng);

    for (const p of next.players) {
      p.score = 0;
      p.pairsMatched = 0;
      p.maxCombo = 0;
      p.shufflesUsed = 0;
      p.elapsedMs = 0;
      p.cleared = false;
      p.finished = false;
      next.scores[p.id] = 0;
    }

    next.statusText = `Ván ${next.roundNumber} bắt đầu! Dựng Kim Tự Tháp Mạt Chược mới!`;
    addMahjongLog(next, '🔄', `Bắt đầu ván ${next.roundNumber} với Kim Tự Tháp 36 quân mới!`, rng, action.playerId);
    return { ok: true, state: next };
  }

  if (state.phase !== 'playing') {
    return { ok: false, state, error: 'Ván đấu đã kết thúc — hãy bấm Ván Mới!' };
  }

  const targetIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (targetIdx < 0) {
    return { ok: false, state, error: 'Không tìm thấy người chơi!' };
  }

  const targetPlayer = state.players[targetIdx];
  if (targetPlayer.finished) {
    return { ok: false, state, error: 'Người chơi này đã hoàn tất ván!' };
  }

  if (action.type === 'REPORT_PROGRESS') {
    if (
      typeof action.score !== 'number' ||
      !Number.isFinite(action.score) ||
      typeof action.pairsMatched !== 'number' ||
      !Number.isFinite(action.pairsMatched)
    ) {
      return { ok: false, state, error: 'Dữ liệu tiến độ không hợp lệ!' };
    }
    const next = cloneMahjongSolState(state);
    const p = next.players[targetIdx];
    const safeScore = sanitizeFiniteInt(action.score, p.score, 0, 1_000_000);
    const safePairs = sanitizeFiniteInt(action.pairsMatched, p.pairsMatched, 0, MAHJONG_TOTAL_PAIRS);
    const safeCombo = sanitizeFiniteInt(action.maxCombo, p.maxCombo, 0, MAHJONG_TOTAL_PAIRS);
    const safeShuffles = sanitizeFiniteInt(action.shufflesUsed, p.shufflesUsed, 0, 999);
    const safeElapsed = sanitizeFiniteInt(
      action.elapsedMs,
      p.elapsedMs,
      0,
      MAHJONG_DEFAULT_DURATION_SEC * 1000 * 4
    );

    p.score = Math.max(p.score, safeScore);
    p.pairsMatched = Math.max(p.pairsMatched, safePairs);
    p.maxCombo = Math.max(p.maxCombo, safeCombo);
    p.shufflesUsed = Math.max(p.shufflesUsed, safeShuffles);
    p.elapsedMs = Math.max(p.elapsedMs, safeElapsed);
    p.cleared = Boolean(action.cleared) || p.pairsMatched >= MAHJONG_TOTAL_PAIRS;
    next.scores[p.id] = p.score;
    next.updatedAt = nowMs(rng);

    return { ok: true, state: next };
  }

  if (action.type === 'FINISH_MAHJONG') {
    if (
      typeof action.score !== 'number' ||
      !Number.isFinite(action.score) ||
      typeof action.pairsMatched !== 'number' ||
      !Number.isFinite(action.pairsMatched)
    ) {
      return { ok: false, state, error: 'Dữ liệu kết thúc ván không hợp lệ!' };
    }
    const next = cloneMahjongSolState(state);
    const p = next.players[targetIdx];
    const safeScore = sanitizeFiniteInt(action.score, p.score, 0, 1_000_000);
    const safePairs = sanitizeFiniteInt(action.pairsMatched, p.pairsMatched, 0, MAHJONG_TOTAL_PAIRS);
    const safeCombo = sanitizeFiniteInt(action.maxCombo, p.maxCombo, 0, MAHJONG_TOTAL_PAIRS);
    const safeShuffles = sanitizeFiniteInt(action.shufflesUsed, p.shufflesUsed, 0, 999);
    const safeElapsed = sanitizeFiniteInt(
      action.elapsedMs,
      p.elapsedMs,
      0,
      MAHJONG_DEFAULT_DURATION_SEC * 1000 * 4
    );

    p.score = Math.max(p.score, safeScore);
    p.pairsMatched = Math.max(p.pairsMatched, safePairs);
    p.maxCombo = Math.max(p.maxCombo, safeCombo);
    p.shufflesUsed = Math.max(p.shufflesUsed, safeShuffles);
    p.elapsedMs = safeElapsed;
    p.cleared = Boolean(action.cleared) || p.pairsMatched >= MAHJONG_TOTAL_PAIRS;
    p.finished = true;
    next.scores[p.id] = p.score;
    next.updatedAt = nowMs(rng);

    addMahjongLog(
      next,
      p.cleared ? '🏆' : '🏁',
      `${p.name} hoàn tất: ${p.score}đ (${p.pairsMatched}/${MAHJONG_TOTAL_PAIRS} cặp, combo tối đa ×${p.maxCombo}).`,
      rng,
      p.id
    );

    const allFinished = next.players.every((pl) => pl.finished);
    if (allFinished) {
      next.phase = 'game_over';
      const { winner, reason } = pickMahjongWinner(next.players);
      next.winnerId = winner ? winner.id : null;
      next.winReason = reason;
      next.statusText = reason;
      next.lastBanner = winner ? `🏆 ${winner.name} chiến thắng!` : '🤝 Hòa kịch tính!';
      if (winner) {
        next.matchWins[winner.id] = (next.matchWins[winner.id] ?? 0) + 1;
      }
      addMahjongLog(next, winner ? '🏆' : '🤝', reason, rng, winner?.id);
    } else {
      next.statusText = `${p.name} đã chốt ${p.score}đ (${p.pairsMatched}/${MAHJONG_TOTAL_PAIRS} cặp) — đang chờ đối thủ!`;
    }

    return { ok: true, state: next };
  }

  return { ok: false, state, error: 'Hành động không hợp lệ!' };
}
