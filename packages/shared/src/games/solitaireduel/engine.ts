import {
  DEFAULT_SOLITAIRE_DUEL_SETTINGS,
  SOLITAIRE_CLEAR_BONUS,
  SOLITAIRE_DECK_SIZE,
  SOLITAIRE_DEFAULT_DURATION_SEC,
  SOLITAIRE_FLIP_POINTS,
  SOLITAIRE_FOUNDATION_POINTS,
  SOLITAIRE_MAX_RANK,
  SOLITAIRE_RANK_LABELS,
  SOLITAIRE_SUIT_SYMBOLS,
  SOLITAIRE_TABLEAU_COLS,
  type GameLogEntry,
  type RngProvider,
  type SolitaireBoard,
  type SolitaireBoardMoveResult,
  type SolitaireCard,
  type SolitaireColor,
  type SolitaireDuelAction,
  type SolitaireDuelActionResult,
  type SolitaireDuelCreatePlayerInput,
  type SolitaireDuelPlayer,
  type SolitaireDuelSettings,
  type SolitaireDuelState,
  type SolitaireFoundationSource,
  type SolitaireHint,
  type SolitaireRank,
  type SolitaireSuit,
  type SolitaireTableauSource,
} from './types.js';

export type SolitaireRng = RngProvider | (() => number);

export const defaultSolitaireRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

const PLAYER_COLORS = ['#fb7185', '#38bdf8', '#fbbf24', '#34d399'] as const;
let solitaireLogSeq = 1;

function nextFloat(rng: SolitaireRng): number {
  return typeof rng === 'function' ? rng() : rng.nextFloat();
}

function nowMs(rng: SolitaireRng): number {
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

export function makeSolitaireCardId(suit: SolitaireSuit, rank: SolitaireRank): string {
  return `${suit}-${rank}`;
}

export function getSolitaireSuitColor(suit: SolitaireSuit): SolitaireColor {
  return suit === 1 || suit === 2 ? 'red' : 'black';
}

export function isSolitaireRedSuit(suit: SolitaireSuit): boolean {
  return suit === 1 || suit === 2;
}

export function formatSolitaireCard(card: Pick<SolitaireCard, 'suit' | 'rank'>): string {
  return `${SOLITAIRE_RANK_LABELS[card.rank]}${SOLITAIRE_SUIT_SYMBOLS[card.suit]}`;
}

export function cloneSolitaireBoard(board: SolitaireBoard): SolitaireBoard {
  return {
    ...board,
    tableau: board.tableau.map((col) => col.map((c) => ({ ...c }))),
    stock: board.stock.map((c) => ({ ...c })),
    waste: board.waste.map((c) => ({ ...c })),
    foundations: [
      board.foundations[0].map((c) => ({ ...c })),
      board.foundations[1].map((c) => ({ ...c })),
      board.foundations[2].map((c) => ({ ...c })),
      board.foundations[3].map((c) => ({ ...c })),
    ],
  };
}

export function buildSolitaireDeck(): SolitaireCard[] {
  const deck: SolitaireCard[] = [];
  const suits: SolitaireSuit[] = [0, 1, 2, 3];
  const ranks: SolitaireRank[] = [1, 2, 3, 4, 5, 6, 7];
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({
        id: makeSolitaireCardId(suit, rank),
        suit,
        rank,
        faceUp: false,
      });
    }
  }
  return deck;
}

function shuffleCards(cards: SolitaireCard[], floatFn: () => number): SolitaireCard[] {
  const arr = cards.map((c) => ({ ...c }));
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(floatFn() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Deals a fresh 28-card Mini-Klondike board:
 * - 5 tableau columns of sizes 1, 2, 3, 4, 5 (= 15 cards; top card of each column face-up)
 * - 13 face-down stock cards
 * - 4 empty suit foundations (clubs, diamonds, hearts, spades)
 */
export function createSolitaireBoard(seedOrRng?: number | SolitaireRng): SolitaireBoard {
  let seed: number;
  let floatFn: () => number;

  if (typeof seedOrRng === 'number') {
    seed = Number.isFinite(seedOrRng)
      ? (Math.floor(Math.abs(seedOrRng)) >>> 0) || 1337
      : 1337;
    floatFn = createSeededFloatRng(seed);
  } else {
    const rng = seedOrRng ?? defaultSolitaireRng;
    seed = Math.floor(nextFloat(rng) * 2_000_000_000) + 1;
    floatFn = createSeededFloatRng(seed);
  }

  const deck = shuffleCards(buildSolitaireDeck(), floatFn);
  const tableau: SolitaireCard[][] = [];
  let cursor = 0;

  for (let col = 0; col < SOLITAIRE_TABLEAU_COLS; col += 1) {
    const count = col + 1;
    const column: SolitaireCard[] = [];
    for (let i = 0; i < count; i += 1) {
      const card = { ...deck[cursor++], faceUp: i === count - 1 };
      column.push(card);
    }
    tableau.push(column);
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  return {
    seed,
    tableau,
    stock,
    waste: [],
    foundations: [[], [], [], []],
    score: 0,
    foundationCount: 0,
    moves: 0,
    stockRecycles: 0,
    passesSinceProgress: 0,
    completed: false,
  };
}

export function canMoveCardToFoundation(
  card: SolitaireCard,
  foundationPile: readonly SolitaireCard[],
  expectedSuit?: SolitaireSuit
): boolean {
  if (!card.faceUp) return false;
  if (expectedSuit !== undefined && card.suit !== expectedSuit) return false;
  return card.rank === foundationPile.length + 1;
}

export function canStackOnTableau(
  movingCard: SolitaireCard,
  targetColumn: readonly SolitaireCard[]
): boolean {
  if (!movingCard.faceUp) return false;
  if (targetColumn.length === 0) {
    // Authentic Mini-Klondike: highest rank (7 in A..7 deck) anchors an empty column!
    return movingCard.rank === SOLITAIRE_MAX_RANK;
  }
  const top = targetColumn[targetColumn.length - 1];
  if (!top.faceUp) return false;
  return (
    getSolitaireSuitColor(movingCard.suit) !== getSolitaireSuitColor(top.suit) &&
    movingCard.rank === top.rank - 1
  );
}

function isValidFaceUpSequence(cards: readonly SolitaireCard[]): boolean {
  if (cards.length === 0) return false;
  for (let i = 0; i < cards.length; i += 1) {
    if (!cards[i].faceUp) return false;
    if (i > 0) {
      const prev = cards[i - 1];
      const curr = cards[i];
      if (
        getSolitaireSuitColor(prev.suit) === getSolitaireSuitColor(curr.suit) ||
        curr.rank !== prev.rank - 1
      ) {
        return false;
      }
    }
  }
  return true;
}

function countFoundationCards(board: SolitaireBoard): number {
  return (
    board.foundations[0].length +
    board.foundations[1].length +
    board.foundations[2].length +
    board.foundations[3].length
  );
}

/**
 * Draws 1 card from Stock to Waste, or recycles Waste back into Stock when Stock is empty.
 */
export function drawSolitaireStock(board: SolitaireBoard): SolitaireBoardMoveResult {
  if (board.completed) {
    return { ok: false, board, error: 'Bàn bài đã hoàn thành!', pointsDelta: 0 };
  }

  const next = cloneSolitaireBoard(board);

  if (next.stock.length > 0) {
    const drawn = next.stock.pop()!;
    drawn.faceUp = true;
    next.waste.push(drawn);
    next.moves += 1;
    return {
      ok: true,
      board: next,
      pointsDelta: 0,
      movedCard: drawn,
    };
  }

  if (next.waste.length > 0) {
    // Reverse waste back into stock so original top-of-waste becomes bottom of stock, preserving order
    next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
    next.waste = [];
    next.stockRecycles += 1;
    next.passesSinceProgress += 1;
    next.moves += 1;
    return {
      ok: true,
      board: next,
      pointsDelta: 0,
    };
  }

  return { ok: false, board, error: 'Bộ rút đã hết bài!', pointsDelta: 0 };
}

/**
 * Moves top card of Waste or a Tableau column onto its matching Suit Foundation (A -> 7).
 */
export function moveSolitaireToFoundation(
  board: SolitaireBoard,
  source: SolitaireFoundationSource
): SolitaireBoardMoveResult {
  if (board.completed) {
    return { ok: false, board, error: 'Bàn bài đã hoàn thành!', pointsDelta: 0 };
  }

  let candidate: SolitaireCard | undefined;
  if (source.kind === 'waste') {
    candidate = board.waste[board.waste.length - 1];
  } else {
    if (source.col < 0 || source.col >= SOLITAIRE_TABLEAU_COLS) {
      return { ok: false, board, error: 'Cột không hợp lệ!', pointsDelta: 0 };
    }
    const col = board.tableau[source.col];
    candidate = col[col.length - 1];
  }

  if (!candidate || !candidate.faceUp) {
    return { ok: false, board, error: 'Không có lá bài mở để đưa lên Quỹ!', pointsDelta: 0 };
  }

  const targetFoundation = board.foundations[candidate.suit];
  if (!canMoveCardToFoundation(candidate, targetFoundation, candidate.suit)) {
    return {
      ok: false,
      board,
      error: `Cần lá ${SOLITAIRE_RANK_LABELS[(targetFoundation.length + 1) as SolitaireRank] ?? ''}${SOLITAIRE_SUIT_SYMBOLS[candidate.suit]} trước!`,
      pointsDelta: 0,
    };
  }

  const next = cloneSolitaireBoard(board);
  let moved: SolitaireCard;
  let flippedCard = false;

  if (source.kind === 'waste') {
    moved = next.waste.pop()!;
  } else {
    const col = next.tableau[source.col];
    moved = col.pop()!;
    if (col.length > 0 && !col[col.length - 1].faceUp) {
      col[col.length - 1].faceUp = true;
      flippedCard = true;
    }
  }

  moved.faceUp = true;
  next.foundations[moved.suit].push(moved);
  next.foundationCount = countFoundationCards(next);
  next.moves += 1;
  next.passesSinceProgress = 0;

  let pointsDelta = SOLITAIRE_FOUNDATION_POINTS;
  if (flippedCard) {
    pointsDelta += SOLITAIRE_FLIP_POINTS;
  }

  let completedNow = false;
  if (next.foundationCount >= SOLITAIRE_DECK_SIZE) {
    next.completed = true;
    completedNow = true;
    pointsDelta += SOLITAIRE_CLEAR_BONUS;
  }

  next.score += pointsDelta;

  return {
    ok: true,
    board: next,
    pointsDelta,
    flippedCard,
    movedToFoundation: true,
    completedNow,
    movedCard: moved,
  };
}

/**
 * Moves top Waste card OR a face-up Tableau sub-stack onto `targetCol` (0..4).
 */
export function moveSolitaireStack(
  board: SolitaireBoard,
  source: SolitaireTableauSource,
  targetCol: number
): SolitaireBoardMoveResult {
  if (board.completed) {
    return { ok: false, board, error: 'Bàn bài đã hoàn thành!', pointsDelta: 0 };
  }
  if (targetCol < 0 || targetCol >= SOLITAIRE_TABLEAU_COLS) {
    return { ok: false, board, error: 'Cột đích không hợp lệ!', pointsDelta: 0 };
  }

  const destCol = board.tableau[targetCol];
  let movingStack: SolitaireCard[] = [];

  if (source.kind === 'waste') {
    const top = board.waste[board.waste.length - 1];
    if (!top) {
      return { ok: false, board, error: 'Chưa có lá bài mở ở Lá Mở!', pointsDelta: 0 };
    }
    movingStack = [top];
  } else {
    if (source.col < 0 || source.col >= SOLITAIRE_TABLEAU_COLS) {
      return { ok: false, board, error: 'Cột nguồn không hợp lệ!', pointsDelta: 0 };
    }
    if (source.col === targetCol) {
      return { ok: false, board, error: 'Không thể chuyển vào cùng cột!', pointsDelta: 0 };
    }
    const srcCol = board.tableau[source.col];
    if (source.cardIndex < 0 || source.cardIndex >= srcCol.length) {
      return { ok: false, board, error: 'Vị trí lá bài không hợp lệ!', pointsDelta: 0 };
    }
    movingStack = srcCol.slice(source.cardIndex);
    if (!isValidFaceUpSequence(movingStack)) {
      return { ok: false, board, error: 'Chỉ di chuyển được chuỗi bài mở xen kẽ màu!', pointsDelta: 0 };
    }
  }

  const leadCard = movingStack[0];
  if (!canStackOnTableau(leadCard, destCol)) {
    return {
      ok: false,
      board,
      error:
        destCol.length === 0
          ? 'Cột trống chỉ nhận lá 7!'
          : 'Phải xếp giảm dần và khác màu đỏ/đen!',
      pointsDelta: 0,
    };
  }

  const next = cloneSolitaireBoard(board);
  let flippedCard = false;
  let movedCards: SolitaireCard[];

  if (source.kind === 'waste') {
    movedCards = [next.waste.pop()!];
  } else {
    const srcCol = next.tableau[source.col];
    movedCards = srcCol.splice(source.cardIndex);
    if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
      srcCol[srcCol.length - 1].faceUp = true;
      flippedCard = true;
    }
  }

  next.tableau[targetCol].push(...movedCards);
  next.moves += 1;
  next.passesSinceProgress = 0;

  const pointsDelta = flippedCard ? SOLITAIRE_FLIP_POINTS : 0;
  next.score += pointsDelta;

  return {
    ok: true,
    board: next,
    pointsDelta,
    flippedCard,
    movedToFoundation: false,
    movedCard: movedCards[0],
  };
}

function isSafeAutoFoundationCard(board: SolitaireBoard, card: SolitaireCard): boolean {
  if (card.rank <= 2) return true;
  // Safe if all tableau cards are face-up and no stock/waste cards remain
  const allTableauOpen = board.tableau.every((col) => col.every((c) => c.faceUp));
  if (allTableauOpen && board.stock.length === 0 && board.waste.length === 0) {
    return true;
  }
  const oppSuits: [SolitaireSuit, SolitaireSuit] = isSolitaireRedSuit(card.suit) ? [0, 3] : [1, 2];
  const minOppFoundation = Math.min(
    board.foundations[oppSuits[0]].length,
    board.foundations[oppSuits[1]].length
  );
  return card.rank <= minOppFoundation + 1;
}

/**
 * Automatically executes ONE legal Foundation move (preferring lowest rank & cards revealing face-down tableau cards).
 * Pass `safeOnly = true` to move only Klondike-safe cards (A, 2, or cards whose opposite-color prerequisites are already up).
 */
export function autoCompleteSolitaireStep(
  board: SolitaireBoard,
  safeOnly = false
): SolitaireBoardMoveResult {
  if (board.completed) {
    return { ok: false, board, error: 'Đã hoàn thành toàn bộ 28 lá!', pointsDelta: 0 };
  }

  let bestSource: SolitaireFoundationSource | null = null;
  let bestScore = -1;

  for (let col = 0; col < SOLITAIRE_TABLEAU_COLS; col += 1) {
    const column = board.tableau[col];
    if (column.length === 0) continue;
    const top = column[column.length - 1];
    if (!canMoveCardToFoundation(top, board.foundations[top.suit], top.suit)) continue;
    if (safeOnly && !isSafeAutoFoundationCard(board, top)) continue;

    const revealsFaceDown = column.length >= 2 && !column[column.length - 2].faceUp;
    const priority = (SOLITAIRE_MAX_RANK + 1 - top.rank) * 10 + (revealsFaceDown ? 6 : 2);
    if (priority > bestScore) {
      bestScore = priority;
      bestSource = { kind: 'tableau', col };
    }
  }

  const wasteTop = board.waste[board.waste.length - 1];
  if (
    wasteTop &&
    canMoveCardToFoundation(wasteTop, board.foundations[wasteTop.suit], wasteTop.suit) &&
    (!safeOnly || isSafeAutoFoundationCard(board, wasteTop))
  ) {
    const priority = (SOLITAIRE_MAX_RANK + 1 - wasteTop.rank) * 10 + 1;
    if (priority > bestScore) {
      bestScore = priority;
      bestSource = { kind: 'waste' };
    }
  }

  if (!bestSource) {
    return { ok: false, board, error: 'Chưa có lá nào đưa lên Quỹ được!', pointsDelta: 0 };
  }

  return moveSolitaireToFoundation(board, bestSource);
}

export function countLegalFoundationMoves(board: SolitaireBoard): number {
  if (board.completed) return 0;
  let count = 0;
  for (let col = 0; col < SOLITAIRE_TABLEAU_COLS; col += 1) {
    const column = board.tableau[col];
    const top = column[column.length - 1];
    if (top && canMoveCardToFoundation(top, board.foundations[top.suit], top.suit)) {
      count += 1;
    }
  }
  const wasteTop = board.waste[board.waste.length - 1];
  if (wasteTop && canMoveCardToFoundation(wasteTop, board.foundations[wasteTop.suit], wasteTop.suit)) {
    count += 1;
  }
  return count;
}

function hasWaitingSevenForEmptyColumn(board: SolitaireBoard, ignoreCol?: number): boolean {
  const wasteTop = board.waste[board.waste.length - 1];
  if (wasteTop && wasteTop.rank === SOLITAIRE_MAX_RANK) return true;
  for (let c = 0; c < SOLITAIRE_TABLEAU_COLS; c += 1) {
    if (c === ignoreCol) continue;
    const col = board.tableau[c];
    const firstUp = col.findIndex((card) => card.faceUp);
    if (firstUp > 0 && col[firstUp].rank === SOLITAIRE_MAX_RANK) {
      return true;
    }
  }
  return false;
}

/**
 * Pure, loop-free tactical hint solver for BOTH On-Demand `💡 Gợi ý` and live Rival Bot!
 * Returns `null` when board is completed or truly deadlocked.
 */
export function findBestSolitaireHint(board: SolitaireBoard): SolitaireHint | null {
  if (board.completed) return null;

  // 1. Best Tableau top -> Foundation (highest priority, especially revealing face-down or A/2)
  let bestFoundHint: { hint: SolitaireHint; weight: number } | null = null;
  for (let col = 0; col < SOLITAIRE_TABLEAU_COLS; col += 1) {
    const column = board.tableau[col];
    const top = column[column.length - 1];
    if (!top || !canMoveCardToFoundation(top, board.foundations[top.suit], top.suit)) continue;
    const reveals = column.length >= 2 && !column[column.length - 2].faceUp;
    const weight = 100 + (reveals ? 15 : 0) + (top.rank <= 2 ? 12 : 0) - top.rank;
    if (!bestFoundHint || weight > bestFoundHint.weight) {
      bestFoundHint = {
        weight,
        hint: {
          kind: 'to_foundation',
          source: { kind: 'tableau', col },
          targetSuit: top.suit,
          card: top,
          reason: reveals
            ? `Đưa ${formatSolitaireCard(top)} lên Quỹ & mở lá úp (+${SOLITAIRE_FOUNDATION_POINTS + SOLITAIRE_FLIP_POINTS}đ)!`
            : `Đưa ${formatSolitaireCard(top)} lên Quỹ (+${SOLITAIRE_FOUNDATION_POINTS}đ)!`,
        },
      };
    }
  }

  const wasteTop = board.waste[board.waste.length - 1];
  if (
    wasteTop &&
    canMoveCardToFoundation(wasteTop, board.foundations[wasteTop.suit], wasteTop.suit)
  ) {
    const weight = 96 + (wasteTop.rank <= 2 ? 12 : 0) - wasteTop.rank;
    if (!bestFoundHint || weight > bestFoundHint.weight) {
      bestFoundHint = {
        weight,
        hint: {
          kind: 'to_foundation',
          source: { kind: 'waste' },
          targetSuit: wasteTop.suit,
          card: wasteTop,
          reason: `Đưa ${formatSolitaireCard(wasteTop)} từ Lá Mở lên Quỹ (+${SOLITAIRE_FOUNDATION_POINTS}đ)!`,
        },
      };
    }
  }

  if (bestFoundHint) return bestFoundHint.hint;

  // 2. Tableau stack move that directly REVEALS a face-down card!
  for (let col = 0; col < SOLITAIRE_TABLEAU_COLS; col += 1) {
    const column = board.tableau[col];
    const firstUpIdx = column.findIndex((c) => c.faceUp);
    if (firstUpIdx <= 0) continue; // no face-down card under the face-up run

    const lead = column[firstUpIdx];
    for (let targetCol = 0; targetCol < SOLITAIRE_TABLEAU_COLS; targetCol += 1) {
      if (targetCol === col) continue;
      if (canStackOnTableau(lead, board.tableau[targetCol])) {
        return {
          kind: 'to_tableau',
          source: { kind: 'tableau', col, cardIndex: firstUpIdx },
          targetCol,
          card: lead,
          reason: `Chuyển ${formatSolitaireCard(lead)} sang cột ${targetCol + 1} để mở lá úp (+${SOLITAIRE_FLIP_POINTS}đ)!`,
        };
      }
    }
  }

  // 3. Partial tableau split ONLY when it immediately uncovers a card playable to Foundation!
  for (let col = 0; col < SOLITAIRE_TABLEAU_COLS; col += 1) {
    const column = board.tableau[col];
    for (let idx = 0; idx < column.length - 1; idx += 1) {
      const buried = column[idx];
      if (!buried.faceUp) continue;
      if (!canMoveCardToFoundation(buried, board.foundations[buried.suit], buried.suit)) continue;
      const blocker = column[idx + 1];
      for (let targetCol = 0; targetCol < SOLITAIRE_TABLEAU_COLS; targetCol += 1) {
        if (targetCol === col) continue;
        if (canStackOnTableau(blocker, board.tableau[targetCol])) {
          return {
            kind: 'to_tableau',
            source: { kind: 'tableau', col, cardIndex: idx + 1 },
            targetCol,
            card: blocker,
            reason: `Tách ${formatSolitaireCard(blocker)} sang cột ${targetCol + 1} để mở đường cho ${formatSolitaireCard(buried)} lên Quỹ!`,
          };
        }
      }
    }
  }

  // 4. Move an entire non-7 face-up column onto a non-empty column to free an empty slot for a waiting 7!
  for (let col = 0; col < SOLITAIRE_TABLEAU_COLS; col += 1) {
    const column = board.tableau[col];
    if (column.length === 0 || !column[0].faceUp) continue;
    const lead = column[0];
    if (lead.rank === SOLITAIRE_MAX_RANK) continue; // moving 7 from empty-bottom to empty column is a no-op
    if (!hasWaitingSevenForEmptyColumn(board, col)) continue;

    for (let targetCol = 0; targetCol < SOLITAIRE_TABLEAU_COLS; targetCol += 1) {
      if (targetCol === col || board.tableau[targetCol].length === 0) continue;
      if (canStackOnTableau(lead, board.tableau[targetCol])) {
        return {
          kind: 'to_tableau',
          source: { kind: 'tableau', col, cardIndex: 0 },
          targetCol,
          card: lead,
          reason: `Gộp ${formatSolitaireCard(lead)} sang cột ${targetCol + 1} để mở cột trống cho lá 7!`,
        };
      }
    }
  }

  // 5. Move Waste top card onto Tableau
  if (wasteTop) {
    for (let targetCol = 0; targetCol < SOLITAIRE_TABLEAU_COLS; targetCol += 1) {
      if (canStackOnTableau(wasteTop, board.tableau[targetCol])) {
        return {
          kind: 'to_tableau',
          source: { kind: 'waste' },
          targetCol,
          card: wasteTop,
          reason: `Xếp ${formatSolitaireCard(wasteTop)} từ Lá Mở vào cột ${targetCol + 1}!`,
        };
      }
    }
  }

  // 6. Draw or Recycle Stock (bounded by passesSinceProgress < 2 to avoid infinite deadlock loops!)
  if (board.passesSinceProgress < 2) {
    if (board.stock.length > 0) {
      return {
        kind: 'draw_stock',
        isRecycle: false,
        reason: `Rút bài từ Bộ Rút (còn ${board.stock.length} lá)!`,
      };
    }
    if (board.waste.length > 0) {
      return {
        kind: 'draw_stock',
        isRecycle: true,
        reason: `Lật lại Bộ Rút (${board.waste.length} lá)!`,
      };
    }
  }

  return null;
}

// ============================================================================
// Multiplayer Race State Machine (REPORT_PROGRESS, FINISH_SOLITAIRE, REMATCH)
// ============================================================================

function addSolitaireLog(
  state: SolitaireDuelState,
  emoji: string,
  message: string,
  rng: SolitaireRng,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `sol_${nowMs(rng)}_${solitaireLogSeq++}`,
    timestamp: nowMs(rng),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 40);
}

function cloneSolitaireDuelState(state: SolitaireDuelState): SolitaireDuelState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    matchWins: { ...state.matchWins },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getSolitaireDuelPlayer(
  state: SolitaireDuelState,
  playerId: string
): SolitaireDuelPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function pickSolitaireWinner(players: readonly SolitaireDuelPlayer[]): {
  winner: SolitaireDuelPlayer | null;
  reason: string;
} {
  if (players.length === 0) {
    return { winner: null, reason: 'Hòa!' };
  }

  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.foundationCount !== a.foundationCount) return b.foundationCount - a.foundationCount;
    const aTime = a.elapsedMs > 0 ? a.elapsedMs : Number.MAX_SAFE_INTEGER;
    const bTime = b.elapsedMs > 0 ? b.elapsedMs : Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    return a.moves - b.moves;
  });

  if (
    sorted.length >= 2 &&
    sorted[0].score === sorted[1].score &&
    sorted[0].foundationCount === sorted[1].foundationCount &&
    sorted[0].elapsedMs === sorted[1].elapsedMs
  ) {
    return {
      winner: null,
      reason: `Hòa kịch tính ${sorted[0].score}đ (${sorted[0].foundationCount}/${SOLITAIRE_DECK_SIZE} lá)!`,
    };
  }

  const top = sorted[0];
  const reason = top.cleared
    ? `${top.name} phá đảo 28/28 lá với ${top.score}đ!`
    : `${top.name} dẫn đầu ${top.score}đ (${top.foundationCount}/${SOLITAIRE_DECK_SIZE} lá lên Quỹ)!`;

  return { winner: top, reason };
}

export function createInitialSolitaireDuelState(
  playerInputs: SolitaireDuelCreatePlayerInput[],
  settings?: Partial<SolitaireDuelSettings>,
  rng: SolitaireRng = defaultSolitaireRng
): SolitaireDuelState {
  const durationSec = clamp(
    Math.round(settings?.durationSec ?? DEFAULT_SOLITAIRE_DUEL_SETTINGS.durationSec),
    30,
    300
  );

  const normalizedInputs =
    playerInputs.length >= 2
      ? playerInputs.slice(0, 4)
      : [
          ...playerInputs,
          {
            id: 'bot_solitaire',
            name: 'Bot Klondike',
            avatarId: 'cat',
            isBot: true,
          },
        ].slice(0, 2);

  const players: SolitaireDuelPlayer[] = normalizedInputs.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    score: 0,
    foundationCount: 0,
    moves: 0,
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

  const state: SolitaireDuelState = {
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
    statusText: `Đua xếp 28 lá Klondike trong ${durationSec}s — ai lên Quỹ nhiều điểm hơn sẽ thắng!`,
    lastBanner: null,
    logs: [],
    updatedAt: now,
  };

  addSolitaireLog(
    state,
    '🃏',
    `Ván 1 bắt đầu! Cùng chia bộ bài 28 lá (A–7) — đua tốc độ lên 4 Quỹ ♠ ♥ ♦ ♣!`,
    rng
  );

  return state;
}

export function applySolitaireDuelAction(
  state: SolitaireDuelState,
  action: SolitaireDuelAction,
  rng: SolitaireRng = defaultSolitaireRng
): SolitaireDuelActionResult {
  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const next = cloneSolitaireDuelState(state);
    next.phase = 'playing';
    next.roundNumber += 1;
    next.dealSeed = Math.floor(nextFloat(rng) * 2_000_000_000) + 1;
    next.winnerId = null;
    next.winReason = null;
    next.lastBanner = null;
    next.updatedAt = nowMs(rng);

    for (const p of next.players) {
      p.score = 0;
      p.foundationCount = 0;
      p.moves = 0;
      p.elapsedMs = 0;
      p.cleared = false;
      p.finished = false;
      next.scores[p.id] = 0;
    }

    next.statusText = `Ván ${next.roundNumber} bắt đầu! Chia bộ bài 28 lá mới!`;
    addSolitaireLog(next, '🔄', `Bắt đầu ván ${next.roundNumber} với bộ bài 28 lá mới!`, rng, action.playerId);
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
      !Number.isFinite(action.score) ||
      !Number.isFinite(action.foundationCount) ||
      !Number.isFinite(action.moves) ||
      action.score < 0 ||
      action.foundationCount < 0 ||
      action.moves < 0 ||
      (action.elapsedMs !== undefined &&
        (!Number.isFinite(action.elapsedMs) || action.elapsedMs < 0))
    ) {
      return { ok: false, state, error: 'Dữ liệu tiến độ không hợp lệ!' };
    }
    const next = cloneSolitaireDuelState(state);
    const p = next.players[targetIdx];
    const safeScore = Math.max(0, Math.round(action.score));
    const safeFoundation = clamp(Math.round(action.foundationCount), 0, SOLITAIRE_DECK_SIZE);
    const safeMoves = Math.max(0, Math.round(action.moves));
    const safeElapsed = Math.max(0, Math.round(action.elapsedMs ?? p.elapsedMs));

    p.score = Math.max(p.score, safeScore);
    p.foundationCount = Math.max(p.foundationCount, safeFoundation);
    p.moves = Math.max(p.moves, safeMoves);
    p.elapsedMs = Math.max(p.elapsedMs, safeElapsed);
    p.cleared = Boolean(action.cleared) || p.foundationCount >= SOLITAIRE_DECK_SIZE;
    next.scores[p.id] = p.score;
    next.updatedAt = nowMs(rng);

    return { ok: true, state: next };
  }

  if (action.type === 'FINISH_SOLITAIRE') {
    if (
      !Number.isFinite(action.score) ||
      !Number.isFinite(action.foundationCount) ||
      !Number.isFinite(action.moves) ||
      action.score < 0 ||
      action.foundationCount < 0 ||
      action.moves < 0 ||
      (action.elapsedMs !== undefined &&
        (!Number.isFinite(action.elapsedMs) || action.elapsedMs < 0))
    ) {
      return { ok: false, state, error: 'Dữ liệu kết thúc không hợp lệ!' };
    }
    const next = cloneSolitaireDuelState(state);
    const p = next.players[targetIdx];
    const safeScore = Math.max(0, Math.round(action.score));
    const safeFoundation = clamp(Math.round(action.foundationCount), 0, SOLITAIRE_DECK_SIZE);
    const safeMoves = Math.max(0, Math.round(action.moves));
    const safeElapsed = clamp(
      Math.round(action.elapsedMs ?? p.elapsedMs),
      0,
      SOLITAIRE_DEFAULT_DURATION_SEC * 1000 * 4
    );

    p.score = Math.max(p.score, safeScore);
    p.foundationCount = Math.max(p.foundationCount, safeFoundation);
    p.moves = Math.max(p.moves, safeMoves);
    p.elapsedMs = safeElapsed;
    p.cleared = Boolean(action.cleared) || p.foundationCount >= SOLITAIRE_DECK_SIZE;
    p.finished = true;
    next.scores[p.id] = p.score;
    next.updatedAt = nowMs(rng);

    addSolitaireLog(
      next,
      p.cleared ? '🏆' : '🏁',
      `${p.name} chốt bàn: ${p.score}đ (${p.foundationCount}/${SOLITAIRE_DECK_SIZE} lá lên Quỹ, ${p.moves} bước).`,
      rng,
      p.id
    );

    const allFinished = next.players.every((pl) => pl.finished);
    if (allFinished) {
      next.phase = 'game_over';
      const { winner, reason } = pickSolitaireWinner(next.players);
      next.winnerId = winner ? winner.id : null;
      next.winReason = reason;
      next.statusText = reason;
      next.lastBanner = winner ? `🏆 ${winner.name} chiến thắng!` : '🤝 Hòa kịch tính!';
      if (winner) {
        next.matchWins[winner.id] = (next.matchWins[winner.id] ?? 0) + 1;
      }
      addSolitaireLog(next, winner ? '🏆' : '🤝', reason, rng, winner?.id);
    } else {
      next.statusText = `${p.name} đã chốt ${p.score}đ (${p.foundationCount}/${SOLITAIRE_DECK_SIZE}) — đang chờ đối thủ!`;
    }

    return { ok: true, state: next };
  }

  return { ok: false, state, error: 'Hành động không hợp lệ!' };
}
