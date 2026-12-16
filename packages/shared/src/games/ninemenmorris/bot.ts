import type { RngProvider } from '../monopoly/types.js';
import {
  MORRIS_ADJACENCY,
  MORRIS_MILLS,
  getLegalMorrisCaptureNodes,
  getLegalMorrisMovePairs,
  getMillsContainingNode,
  getMorrisNodeLabel,
  getMorrisOpponentSide,
  getNineMenMorrisCurrentPlayer,
  isSideFlying,
} from './engine.js';
import {
  MORRIS_NODE_COUNT,
  type NineMenMorrisAction,
  type NineMenMorrisSide,
  type NineMenMorrisState,
} from './types.js';

export interface NineMenMorrisMoveHint {
  readonly action: NineMenMorrisAction;
  readonly score: number;
  readonly reason: string;
  readonly targetNode: number;
  readonly fromNode?: number;
}

/**
 * Exact O(1) pending-bot detector for dispatch.ts parity.
 */
export function getPendingNineMenMorrisBotPlayerId(
  state: NineMenMorrisState,
): string | null {
  if (state.phase !== 'playing') return null;
  const active = getNineMenMorrisCurrentPlayer(state);
  return active.isBot ? active.id : null;
}

function countOpenTwoInRowLines(
  board: readonly (NineMenMorrisSide | null)[],
  side: NineMenMorrisSide,
): number {
  let threats = 0;
  for (let i = 0; i < MORRIS_MILLS.length; i += 1) {
    const [a, b, c] = MORRIS_MILLS[i];
    let mine = 0;
    let empty = 0;
    if (board[a] === side) mine += 1;
    else if (board[a] === null) empty += 1;
    if (board[b] === side) mine += 1;
    else if (board[b] === null) empty += 1;
    if (board[c] === side) mine += 1;
    else if (board[c] === null) empty += 1;
    if (mine === 2 && empty === 1) threats += 1;
  }
  return threats;
}

function countLinesWhereNodeCompletesTwo(
  board: readonly (NineMenMorrisSide | null)[],
  node: number,
  side: NineMenMorrisSide,
): number {
  let count = 0;
  for (let i = 0; i < MORRIS_MILLS.length; i += 1) {
    const line = MORRIS_MILLS[i];
    if (line[0] !== node && line[1] !== node && line[2] !== node) continue;
    let sideCount = 0;
    let emptyCount = 0;
    for (let k = 0; k < 3; k += 1) {
      const v = board[line[k]];
      if (v === side) sideCount += 1;
      else if (v === null) emptyCount += 1;
    }
    if (sideCount === 2 && emptyCount === 1) count += 1;
  }
  return count;
}

function countEmptyNeighbors(
  board: readonly (NineMenMorrisSide | null)[],
  node: number,
): number {
  const neighbors = MORRIS_ADJACENCY[node];
  let empty = 0;
  for (let i = 0; i < neighbors.length; i += 1) {
    if (board[neighbors[i]] === null) empty += 1;
  }
  return empty;
}

function canSideCloseEmptyNodeNextTurn(
  board: readonly (NineMenMorrisSide | null)[],
  emptyNode: number,
  side: NineMenMorrisSide,
  isPlacing: boolean,
  canFly: boolean,
): boolean {
  if (board[emptyNode] !== null) return false;
  // Check if emptyNode has 2 `side` pieces in any mill line
  for (let i = 0; i < MORRIS_MILLS.length; i += 1) {
    const line = MORRIS_MILLS[i];
    if (line[0] !== emptyNode && line[1] !== emptyNode && line[2] !== emptyNode) continue;
    const others = line.filter((n) => n !== emptyNode);
    if (board[others[0]] === side && board[others[1]] === side) {
      if (isPlacing || canFly) return true;
      // Moving phase: need a friendly piece adjacent to emptyNode NOT already in `others`
      const adj = MORRIS_ADJACENCY[emptyNode];
      for (let j = 0; j < adj.length; j += 1) {
        const candidate = adj[j];
        if (
          board[candidate] === side &&
          candidate !== others[0] &&
          candidate !== others[1]
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Fast (<2ms) tactical Nine Men's Morris move evaluator shared by Bot AI & On-Demand 💡 Hint.
 */
export function findBestMorrisMove(
  state: NineMenMorrisState,
  rng?: RngProvider,
): NineMenMorrisMoveHint | null {
  if (state.phase !== 'playing') return null;

  const current = getNineMenMorrisCurrentPlayer(state);
  const mySide = current.side;
  const oppSide = getMorrisOpponentSide(mySide);
  const opponent = state.players.find((p) => p.side === oppSide) ?? state.players[0];
  const jitter = () => (rng ? rng.nextFloat() * 4 : 0);

  // STAGE A: CAPTURING AN OPPONENT PIECE
  if (state.turnStage === 'capturing') {
    const candidates = getLegalMorrisCaptureNodes(state.board, oppSide);
    if (candidates.length === 0) return null;

    let best: NineMenMorrisMoveHint | null = null;
    for (let i = 0; i < candidates.length; i += 1) {
      const node = candidates[i];
      const nextBoard = [...state.board];
      nextBoard[node] = null;

      let score = 0;
      let reason = `Bắt quân địch tại ô ${getMorrisNodeLabel(node)}`;

      // Instant win by reducing opponent to 2 pieces
      if (opponent.piecesToPlace === 0 && opponent.piecesOnBoard - 1 <= 2) {
        score += 10000;
        reason = `Bắt quân tại ${getMorrisNodeLabel(node)} để CHIẾN THẮNG ngay!`;
      } else {
        // Check if removing breaks an opponent 2-in-a-row threat
        const oppThreatsBefore = countOpenTwoInRowLines(state.board, oppSide);
        const oppThreatsAfter = countOpenTwoInRowLines(nextBoard, oppSide);
        const brokenThreats = Math.max(0, oppThreatsBefore - oppThreatsAfter);
        if (brokenThreats > 0) {
          score += brokenThreats * 180;
          reason = `Phá ngay thế sắp lập Cối Xay của địch tại ${getMorrisNodeLabel(node)}!`;
        }

        // Check if removing frees one of our own blocked 2-in-a-row mill lines
        const myThreatsBefore = countOpenTwoInRowLines(state.board, mySide);
        const myThreatsAfter = countOpenTwoInRowLines(nextBoard, mySide);
        if (myThreatsAfter > myThreatsBefore) {
          score += (myThreatsAfter - myThreatsBefore) * 95;
        }

        // Prioritize removing pieces on degree-4 cross hubs
        const deg = MORRIS_ADJACENCY[node].length;
        score += deg * 18 + countEmptyNeighbors(state.board, node) * 9;

        // Bonus if removing traps opponent completely
        if (opponent.piecesToPlace === 0) {
          const oppFlyAfter =
            state.settings.allowFlying && opponent.piecesOnBoard - 1 === 3;
          const oppMob = getLegalMorrisMovePairs(nextBoard, oppSide, oppFlyAfter).length;
          if (oppMob === 0) {
            score += 9000;
            reason = `Bắt quân tại ${getMorrisNodeLabel(node)} để KHÓA CHẶT đối thủ!`;
          } else {
            score += Math.max(0, 12 - oppMob) * 4;
          }
        }
      }

      score += jitter();
      if (!best || score > best.score) {
        best = {
          action: { type: 'CAPTURE_PIECE', playerId: current.id, node },
          score,
          reason,
          targetNode: node,
        };
      }
    }
    return best;
  }

  // STAGE B: PLACING PHASE
  if (state.turnStage === 'placing') {
    let best: NineMenMorrisMoveHint | null = null;
    for (let node = 0; node < MORRIS_NODE_COUNT; node += 1) {
      if (state.board[node] !== null) continue;

      const nextBoard = [...state.board];
      nextBoard[node] = mySide;

      let score = 0;
      const label = getMorrisNodeLabel(node);
      let reason = `Đặt ngọc vào nút chiến lược ${label}`;

      // 1. Immediate mill formation
      const formedMills = getMillsContainingNode(nextBoard, node, mySide);
      if (formedMills.length > 0) {
        score += 950 * formedMills.length;
        reason = `Đặt vào ${label} để LẬP CỐI XAY & bắt quân địch!`;
      }

      // 2. Block opponent's immediate mill threat
      const blockedOppMills = countLinesWhereNodeCompletesTwo(state.board, node, oppSide);
      if (blockedOppMills > 0) {
        score += 560 * blockedOppMills;
        if (formedMills.length === 0) {
          reason = `Chặn đứng Cối Xay của đối thủ tại ô ${label}!`;
        }
      }

      // 3. Create 2-in-a-row threats (especially double forks!)
      const myNewThreats = countLinesWhereNodeCompletesTwo(nextBoard, node, mySide);
      if (myNewThreats > 0) {
        score += myNewThreats * 115 + (myNewThreats >= 2 ? 95 : 0);
        if (formedMills.length === 0 && blockedOppMills === 0) {
          reason =
            myNewThreats >= 2
              ? `Đặt tại ${label} tạo thế GỌNG KÌM 2 Cối Xay!`
              : `Đặt tại ${label} tạo thế 2 quân liên tiếp!`;
        }
      }

      // 4. Prefer high-connectivity cross intersections (deg 4 > deg 3 > deg 2)
      const deg = MORRIS_ADJACENCY[node].length;
      const openNeighbors = countEmptyNeighbors(nextBoard, node);
      score += deg * 24 + openNeighbors * 10;

      // 5. Small bonus for connecting adjacent to own existing piece
      let friendlyAdj = 0;
      const adj = MORRIS_ADJACENCY[node];
      for (let k = 0; k < adj.length; k += 1) {
        if (state.board[adj[k]] === mySide) friendlyAdj += 1;
      }
      score += friendlyAdj * 14;

      score += jitter();
      if (!best || score > best.score) {
        best = {
          action: { type: 'PLACE_PIECE', playerId: current.id, node },
          score,
          reason,
          targetNode: node,
        };
      }
    }
    return best;
  }

  // STAGE C: MOVING / FLYING PHASE
  const canFly = isSideFlying(current, state.settings.allowFlying);
  const legalMoves = getLegalMorrisMovePairs(state.board, mySide, canFly);
  if (legalMoves.length === 0) return null;

  const oppCanFly = isSideFlying(opponent, state.settings.allowFlying);
  let best: NineMenMorrisMoveHint | null = null;

  for (let i = 0; i < legalMoves.length; i += 1) {
    const mv = legalMoves[i];
    const nextBoard = [...state.board];
    nextBoard[mv.from] = null;
    nextBoard[mv.to] = mySide;

    const fromLabel = getMorrisNodeLabel(mv.from);
    const toLabel = getMorrisNodeLabel(mv.to);
    const verb = mv.isFly ? 'Bay' : 'Đi';
    let score = 0;
    let reason = `${verb} ${fromLabel} → ${toLabel} mở rộng thế trận`;

    // 1. Immediate mill formation!
    const formedMills = getMillsContainingNode(nextBoard, mv.to, mySide);
    if (formedMills.length > 0) {
      score += 920 * formedMills.length;
      reason = `${verb} ${fromLabel} → ${toLabel} LẬP CỐI XAY ngay!`;
      if (opponent.piecesToPlace === 0 && opponent.piecesOnBoard <= 3) {
        score += 9000;
        reason = `${verb} ${fromLabel} → ${toLabel} lập Cối Xay để KẾT LIỄU!`;
      }
    }

    // 2. Instant trap win (opponent has 0 legal moves!)
    if (opponent.piecesToPlace === 0) {
      const oppMovesAfter = getLegalMorrisMovePairs(nextBoard, oppSide, oppCanFly).length;
      if (oppMovesAfter === 0) {
        score += 8500;
        reason = `${verb} ${fromLabel} → ${toLabel} KHÓA CHẶT mọi đường đi đối thủ!`;
      } else {
        score += Math.max(0, 14 - oppMovesAfter) * 6;
      }
    }

    // 3. Block an opponent immediate mill threat at `mv.to`
    const blocksOppThreat = canSideCloseEmptyNodeNextTurn(
      state.board,
      mv.to,
      oppSide,
      opponent.piecesToPlace > 0,
      oppCanFly,
    );
    if (blocksOppThreat) {
      score += 480;
      if (formedMills.length === 0) {
        reason = `${verb} ${fromLabel} → ${toLabel} chặn Cối Xay đối thủ!`;
      }
    }

    // 4. Penalty if vacating `mv.from` hands opponent an immediate mill!
    if (
      formedMills.length === 0 &&
      canSideCloseEmptyNodeNextTurn(
        nextBoard,
        mv.from,
        oppSide,
        opponent.piecesToPlace > 0,
        oppCanFly,
      )
    ) {
      score -= 420;
    }

    // 5. Classic Double-Mill (Chốt Cối Xay): stepping out of a mill so we can close it again next turn
    const leftExistingMill =
      getMillsContainingNode(state.board, mv.from, mySide).length > 0;
    if (leftExistingMill && formedMills.length === 0) {
      // Stepping out of a mill is strong if opponent can't block mv.from
      const oppCanBlockReturn =
        oppCanFly || MORRIS_ADJACENCY[mv.from].some((n) => nextBoard[n] === oppSide);
      if (!oppCanBlockReturn) {
        score += 140;
        reason = `${verb} ${fromLabel} → ${toLabel} mở thế Cối Xay xoay vòng!`;
      } else {
        score -= 45;
      }
    }

    // 6. Create open 2-in-a-row threat & maximize degree/mobility
    const myThreatsAfter = countOpenTwoInRowLines(nextBoard, mySide);
    score += myThreatsAfter * 55;
    score +=
      (MORRIS_ADJACENCY[mv.to].length - MORRIS_ADJACENCY[mv.from].length) * 16 +
      countEmptyNeighbors(nextBoard, mv.to) * 8;

    // 7. Discourage pointless back-and-forth oscillation
    if (
      formedMills.length === 0 &&
      state.lastMove &&
      state.lastMove.playerId === current.id &&
      state.lastMove.from === mv.to &&
      state.lastMove.to === mv.from
    ) {
      score -= 60;
    }

    score += jitter();
    if (!best || score > best.score) {
      best = {
        action: { type: 'MOVE_PIECE', playerId: current.id, from: mv.from, to: mv.to },
        score,
        reason,
        targetNode: mv.to,
        fromNode: mv.from,
      };
    }
  }

  return best;
}

export function getNextNineMenMorrisBotAction(
  state: NineMenMorrisState,
  rng?: RngProvider,
): NineMenMorrisAction | null {
  const pendingBotId = getPendingNineMenMorrisBotPlayerId(state);
  if (!pendingBotId) return null;
  const best = findBestMorrisMove(state, rng);
  return best ? best.action : null;
}
