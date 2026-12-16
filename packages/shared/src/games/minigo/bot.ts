import {
  computeMiniGoAreaScore,
  formatMiniGoCoord,
  getMiniGoGroup,
  getMiniGoNeighbors,
  simulateMiniGoPlacement,
} from './engine.js';
import {
  MINIGO_BOARD_SIZE,
  MINIGO_HOSHI_INDICES,
  type MiniGoAction,
  type MiniGoGroup,
  type MiniGoSide,
  type MiniGoState,
  type MiniGoStone,
} from './types.js';

export type MiniGoBotMove =
  | { type: 'PLACE_STONE'; index: number; reason: string }
  | { type: 'PASS'; reason: string };

const CORNER_HOSHI_SET = new Set<number>([20, 24, 56, 60]);
const TENGEN_INDEX = 40;

// Reusable stamp buffer for zero-allocation merged-liberty counting on non-capture moves
let libertyStampBuf = new Uint32Array(81);
let libertyStampSeq = 1;

function nextLibertyStamp(total: number): number {
  if (libertyStampBuf.length < total) {
    libertyStampBuf = new Uint32Array(total);
    libertyStampSeq = 1;
  } else if (libertyStampSeq >= 0xffff_fff0) {
    libertyStampBuf.fill(0);
    libertyStampSeq = 1;
  } else {
    libertyStampSeq += 1;
  }
  return libertyStampSeq;
}

/**
 * Exact O(1) pending bot helper for dispatch.ts (`getPendingBotPlayerId`).
 */
export function getPendingMiniGoBotPlayerId(state: MiniGoState): string | null {
  if (state.phase !== 'playing') return null;
  const active = state.players[state.currentPlayerIndex];
  return active && active.isBot ? active.id : null;
}

function isOwnTrueEye(
  board: readonly MiniGoStone[],
  index: number,
  side: MiniGoSide,
  size: number
): boolean {
  const nbs = getMiniGoNeighbors(index, size);
  for (let i = 0; i < nbs.length; i += 1) {
    if (board[nbs[i]] !== side) return false;
  }

  const row = Math.floor(index / size);
  const col = index % size;
  const opp: MiniGoSide = side === 0 ? 1 : 0;
  let diagEnemy = 0;
  let diagTotal = 0;
  const diagOffsets: ReadonlyArray<readonly [number, number]> = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];

  for (let i = 0; i < diagOffsets.length; i += 1) {
    const nr = row + diagOffsets[i][0];
    const nc = col + diagOffsets[i][1];
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      diagTotal += 1;
      if (board[nr * size + nc] === opp) {
        diagEnemy += 1;
      }
    }
  }

  // On edge/corner (diagTotal < 4), 0 enemy diagonals allowed; in center, at most 1
  return diagTotal < 4 ? diagEnemy === 0 : diagEnemy <= 1;
}

function buildGroupLookup(
  board: readonly MiniGoStone[],
  size: number
): Array<MiniGoGroup | null> {
  const total = board.length;
  const lookup = new Array<MiniGoGroup | null>(total).fill(null);

  for (let i = 0; i < total; i += 1) {
    if (board[i] === null || lookup[i] !== null) continue;
    const grp = getMiniGoGroup(board, i, size);
    if (!grp) continue;
    for (let k = 0; k < grp.stones.length; k += 1) {
      lookup[grp.stones[k]] = grp;
    }
  }
  return lookup;
}

/**
 * Fast (<2ms) tactical 9x9 Go evaluator shared by both Bot AI and On-Demand 💡 Gợi ý.
 * Prioritizes captures, saving own Atari groups, attacking 2-liberty enemy groups,
 * cutting/connecting, star points, and passes cleanly once territory is settled.
 */
export function findBestMiniGoMove(state: MiniGoState): MiniGoBotMove {
  const size = state.size || MINIGO_BOARD_SIZE;
  const side = state.currentPlayerIndex;
  const oppSide: MiniGoSide = side === 0 ? 1 : 0;
  const board = state.board;

  const scoring = computeMiniGoAreaScore(board, state.komi, size);
  const groupLookup = buildGroupLookup(board, size);

  let bestIdx: number | null = null;
  let bestScore = -999;
  let bestTag = '';

  const total = size * size;
  for (let idx = 0; idx < total; idx += 1) {
    if (board[idx] !== null) continue;

    // Never fill own true eye (preserves life & guarantees clean Bot-vs-Bot pass)
    if (isOwnTrueEye(board, idx, side, size)) continue;

    const nbs = getMiniGoNeighbors(idx, size);
    const ownGroupsAdj = new Set<MiniGoGroup>();
    const oppGroupsAdj = new Set<MiniGoGroup>();
    let savedAtariStones = 0;
    let attackedTwoLibStones = 0;
    let hasCaptureCandidate = false;
    let adjEmpty = 0;

    for (let k = 0; k < nbs.length; k += 1) {
      const nb = nbs[k];
      const v = board[nb];
      if (v === null) {
        adjEmpty += 1;
      } else if (v === side) {
        const g = groupLookup[nb];
        if (g && !ownGroupsAdj.has(g)) {
          ownGroupsAdj.add(g);
          if (g.liberties.length === 1) {
            savedAtariStones += g.stones.length;
          }
        }
      } else {
        const g = groupLookup[nb];
        if (g && !oppGroupsAdj.has(g)) {
          oppGroupsAdj.add(g);
          if (g.liberties.length === 1) {
            hasCaptureCandidate = true;
          } else if (g.liberties.length === 2) {
            attackedTwoLibStones += g.stones.length;
          }
        }
      }
    }

    let capturedCount = 0;
    let ownLiberties = 0;

    if (hasCaptureCandidate) {
      // Exact capture + post-capture liberty + Simple Ko verification
      const sim = simulateMiniGoPlacement(board, idx, side, state.previousBoardHash, size);
      if (!sim.ok) continue;
      capturedCount = sim.capturedIndices?.length ?? 0;
      ownLiberties = sim.ownLiberties ?? 0;
    } else if (ownGroupsAdj.size === 0) {
      // Isolated empty intersection with 0 captures: exact liberties = adjEmpty (cannot be Ko!)
      if (adjEmpty === 0) continue; // suicide
      ownLiberties = adjEmpty;
    } else {
      // Zero-allocation merged liberty count across empty neighbors + adjacent friendly groups
      const stamp = nextLibertyStamp(total);
      libertyStampBuf[idx] = stamp;
      for (let k = 0; k < nbs.length; k += 1) {
        const nb = nbs[k];
        if (board[nb] === null && libertyStampBuf[nb] !== stamp) {
          libertyStampBuf[nb] = stamp;
          ownLiberties += 1;
        }
      }
      for (const g of ownGroupsAdj) {
        const libs = g.liberties;
        for (let k = 0; k < libs.length; k += 1) {
          const libIdx = libs[k];
          if (libertyStampBuf[libIdx] !== stamp) {
            libertyStampBuf[libIdx] = stamp;
            ownLiberties += 1;
          }
        }
      }
      if (ownLiberties === 0) continue; // suicide
    }

    let score = 0;
    let tag = 'mở rộng thế trận';

    // 1. Immediate capture of enemy group(s)
    if (capturedCount > 0) {
      score += 55 * capturedCount + 22;
      tag = `bắt ngay ${capturedCount} quân địch`;
    }

    // 2. Save own group in Atari (1 liberty -> >= 2 liberties)
    if (savedAtariStones > 0 && ownLiberties >= 2) {
      score += 36 * savedAtariStones + 20;
      if (capturedCount === 0) {
        tag = `cứu nhóm ${savedAtariStones} quân sắp bị bắt`;
      }
    }

    // 3. Strictly penalize self-Atari (feeding free stones) unless capturing
    if (capturedCount === 0 && ownLiberties <= 1) {
      score -= 55;
    }

    // 4. Put enemy group into Atari (2 liberties -> 1 liberty)
    if (attackedTwoLibStones > 0 && ownLiberties >= 2) {
      score += 20 + attackedTwoLibStones * 5;
      if (capturedCount === 0 && savedAtariStones === 0) {
        tag = 'ép quân địch vào thế báo động (Atari)';
      }
    }

    // 5. Avoid wasting stones inside already-settled own territory
    const owner = scoring.territoryOwner[idx];
    if (owner === side && capturedCount === 0 && savedAtariStones === 0) {
      score -= 38;
    }

    // 6. Late-game invasion inside opponent's settled territory without solid liberties
    if (owner === oppSide && capturedCount === 0) {
      if (state.moveCount >= 42 || ownLiberties <= 2) {
        score -= 22;
      } else if (ownLiberties >= 3) {
        score += 5;
      }
    }

    // 7. Connect own groups / cut enemy groups / contest boundary
    if (ownGroupsAdj.size >= 2 && ownLiberties >= 2) {
      score += 13;
      if (capturedCount === 0 && savedAtariStones === 0 && attackedTwoLibStones === 0) {
        tag = 'nối liền hai nhóm quân';
      }
    }
    if (oppGroupsAdj.size >= 2 && ownLiberties >= 2) {
      score += 14;
      if (capturedCount === 0 && savedAtariStones === 0 && attackedTwoLibStones === 0) {
        tag = 'cắt đứt liên kết đối thủ';
      }
    }

    if (oppGroupsAdj.size > 0 && ownLiberties >= 2) {
      score += 8;
    }
    if (ownGroupsAdj.size > 0 && ownLiberties >= 3 && owner !== side) {
      score += 4;
    }

    // 8. Opening shape: 3-3/4-4 star points & 3rd-line territory framing
    const row = Math.floor(idx / size);
    const col = idx % size;
    const isEdge = row === 0 || row === size - 1 || col === 0 || col === size - 1;
    const isThirdOrFourthLine =
      row >= 2 && row <= size - 3 && col >= 2 && col <= size - 3;

    if (state.moveCount < 18) {
      if (CORNER_HOSHI_SET.has(idx)) {
        score += 16;
        if (capturedCount === 0 && savedAtariStones === 0) tag = 'chiếm điểm Sao chiến lược';
      } else if (idx === TENGEN_INDEX) {
        score += 13;
        if (capturedCount === 0 && savedAtariStones === 0) tag = 'chiếm Thiên Nguyên (trung tâm)';
      } else if (isThirdOrFourthLine) {
        score += 8;
      } else if (isEdge) {
        score -= 9;
      }
    } else {
      // Mid/late game: prefer contested boundary moves over dead isolated corners
      if (isEdge && oppGroupsAdj.size === 0 && ownGroupsAdj.size === 0) {
        score -= 10;
      } else if (oppGroupsAdj.size === 0 && ownGroupsAdj.size === 0 && adjEmpty >= 3) {
        score -= state.moveCount >= 34 ? 12 : 2;
      }
      // Slightly reward genuine contested dame/yose points with neutral owner
      if (owner === null && (oppGroupsAdj.size > 0 || ownGroupsAdj.size > 0) && ownLiberties >= 2) {
        score += 6;
      }
    }

    // Small deterministic tie-breaker so Bot-vs-Bot is 100% reproducible
    score += ((idx * 31 + state.moveCount * 17) % 19) * 0.01;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
      bestTag = tag;
    }
  }

  // If opponent already passed and we are ahead with no big tactical gain left -> pass cleanly!
  const amAhead =
    side === 0
      ? scoring.blackTotal > scoring.whiteTotal
      : scoring.whiteTotal > scoring.blackTotal;
  if (state.consecutivePasses === 1 && amAhead && bestScore < 22) {
    return {
      type: 'PASS',
      reason: 'Thế đất đã thắng — Bỏ lượt kết thúc ván!',
    };
  }

  // Clean pass when no beneficial move remains (guarantees Bot-vs-Bot finishes cleanly in <90 moves)
  const minThreshold = state.moveCount >= 68 ? 14 : 6;
  if (bestIdx === null || bestScore < minThreshold) {
    return {
      type: 'PASS',
      reason: 'Không còn nước lợi thế — Bỏ lượt tính đất!',
    };
  }

  return {
    type: 'PLACE_STONE',
    index: bestIdx,
    reason: `Đặt ${formatMiniGoCoord(bestIdx, size)} (${bestTag})`,
  };
}

export function getNextMiniGoBotAction(state: MiniGoState): MiniGoAction | null {
  const pendingBotId = getPendingMiniGoBotPlayerId(state);
  if (!pendingBotId) return null;

  const move = findBestMiniGoMove(state);
  if (move.type === 'PASS') {
    return {
      type: 'PASS',
      playerId: pendingBotId,
    };
  }

  return {
    type: 'PLACE_STONE',
    playerId: pendingBotId,
    index: move.index,
  };
}

export const MINIGO_BOT_HOSHI_REF = MINIGO_HOSHI_INDICES;
