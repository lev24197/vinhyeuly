import {
  DEFAULT_GIN_RUMMY_SETTINGS,
  GIN_HAND_SIZE,
  GIN_KNOCK_THRESHOLD,
  GIN_MIN_STOCK_CARDS,
  type GameLogEntry,
  type GinCard,
  type GinCreatePlayerInput,
  type GinHandEvaluation,
  type GinMeld,
  type GinPhase,
  type GinRank,
  type GinRummyAction,
  type GinRummyActionResult,
  type GinRummyPlayer,
  type GinRummySettings,
  type GinRummyState,
  type GinShowdownOutcome,
  type GinShowdownSummary,
  type GinSide,
  type GinSuit,
  type RngProvider,
} from './types.js';

const MAX_LOGS = 40;
const PLAYER_COLORS: readonly [string, string] = ['#FBBF24', '#38BDF8'];
const SUITS: readonly GinSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const SUIT_CODE: Readonly<Record<GinSuit, string>> = {
  spades: 'S',
  hearts: 'H',
  diamonds: 'D',
  clubs: 'C',
};
const SUIT_ORDER: Readonly<Record<GinSuit, number>> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3,
};

export type GinRng = RngProvider | (() => number);

export const defaultGinRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function nextFloat(rng?: GinRng): number {
  if (typeof rng === 'function') return rng();
  if (rng && typeof rng.nextFloat === 'function') return rng.nextFloat();
  return Math.random();
}

export function getGinDeadwoodValue(rank: GinRank): number {
  if (rank === 1) return 1;
  return rank >= 10 ? 10 : rank;
}

export function formatGinRank(rank: GinRank): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export function getGinSuitSymbol(suit: GinSuit): string {
  if (suit === 'spades') return '♠';
  if (suit === 'hearts') return '♥';
  if (suit === 'diamonds') return '♦';
  return '♣';
}

export function formatGinCardLabel(card: GinCard): string {
  return `${formatGinRank(card.rank)}${getGinSuitSymbol(card.suit)}`;
}

export function createGinDeck(): GinCard[] {
  const deck: GinCard[] = [];
  for (let s = 0; s < SUITS.length; s += 1) {
    const suit = SUITS[s];
    for (let r = 1; r <= 13; r += 1) {
      const rank = r as GinRank;
      deck.push({
        id: `${SUIT_CODE[suit]}-${rank}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}

export function sortGinCards(cards: readonly GinCard[]): GinCard[] {
  return [...cards].sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
  });
}

interface CandidateMeld {
  mask: number;
  kind: 'set' | 'run';
  indices: number[];
  savedPoints: number;
}

/**
 * Exact Optimal Meld Partition Solver for a 10- or 11-card Gin Rummy hand.
 * Enumerates all valid Sets (3–4 same rank) and Runs (3+ consecutive same suit)
 * and searches non-overlapping subsets via bitmask backtracking to strictly
 * minimize remaining deadwood points in <0.15ms.
 */
export function evaluateGinHand(
  cards: readonly GinCard[],
  knockThreshold = GIN_KNOCK_THRESHOLD
): GinHandEvaluation {
  const n = cards.length;
  let totalPoints = 0;
  for (let i = 0; i < n; i += 1) {
    totalPoints += getGinDeadwoodValue(cards[i].rank);
  }

  const candidates: CandidateMeld[] = [];

  // 1. Candidate Sets (3 or 4 cards of identical rank)
  const byRank = new Map<GinRank, number[]>();
  for (let i = 0; i < n; i += 1) {
    const r = cards[i].rank;
    const list = byRank.get(r);
    if (list) list.push(i);
    else byRank.set(r, [i]);
  }

  for (const [rank, idxs] of byRank.entries()) {
    const val = getGinDeadwoodValue(rank);
    if (idxs.length === 3) {
      const mask = (1 << idxs[0]) | (1 << idxs[1]) | (1 << idxs[2]);
      candidates.push({ mask, kind: 'set', indices: [...idxs], savedPoints: val * 3 });
    } else if (idxs.length === 4) {
      const fullMask =
        (1 << idxs[0]) | (1 << idxs[1]) | (1 << idxs[2]) | (1 << idxs[3]);
      candidates.push({ mask: fullMask, kind: 'set', indices: [...idxs], savedPoints: val * 4 });
      // Also include all 4 size-3 subsets so a 4th card can combine into a higher-value Run!
      for (let skip = 0; skip < 4; skip += 1) {
        const sub = idxs.filter((_, k) => k !== skip);
        const subMask = (1 << sub[0]) | (1 << sub[1]) | (1 << sub[2]);
        candidates.push({ mask: subMask, kind: 'set', indices: sub, savedPoints: val * 3 });
      }
    }
  }

  // 2. Candidate Runs (3+ consecutive ranks of the exact same suit)
  const bySuit = new Map<GinSuit, number[]>();
  for (let i = 0; i < n; i += 1) {
    const s = cards[i].suit;
    const list = bySuit.get(s);
    if (list) list.push(i);
    else bySuit.set(s, [i]);
  }

  for (const idxs of bySuit.values()) {
    if (idxs.length < 3) continue;
    const sorted = [...idxs].sort((a, b) => cards[a].rank - cards[b].rank);
    let start = 0;
    while (start < sorted.length) {
      let end = start;
      while (
        end + 1 < sorted.length &&
        cards[sorted[end + 1]].rank === cards[sorted[end]].rank + 1
      ) {
        end += 1;
      }
      const seqLen = end - start + 1;
      if (seqLen >= 3) {
        for (let i = start; i <= end; i += 1) {
          for (let j = i + 2; j <= end; j += 1) {
            let mask = 0;
            let savedPoints = 0;
            const sub: number[] = [];
            for (let k = i; k <= j; k += 1) {
              const cIdx = sorted[k];
              mask |= 1 << cIdx;
              savedPoints += getGinDeadwoodValue(cards[cIdx].rank);
              sub.push(cIdx);
            }
            candidates.push({ mask, kind: 'run', indices: sub, savedPoints });
          }
        }
      }
      start = end + 1;
    }
  }

  // Sort candidates descending by savedPoints for fast branch-and-bound pruning
  candidates.sort((a, b) => b.savedPoints - a.savedPoints || b.indices.length - a.indices.length);

  // Precompute suffix upper bound for pruning
  const suffixMax = new Int32Array(candidates.length + 1);
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    suffixMax[i] = suffixMax[i + 1] + candidates[i].savedPoints;
  }

  let bestSaved = 0;
  let bestUsedCount = 0;
  let bestChosen: CandidateMeld[] = [];
  const currentChosen: CandidateMeld[] = [];

  function dfs(pos: number, usedMask: number, saved: number, usedCount: number): void {
    if (
      saved > bestSaved ||
      (saved === bestSaved && usedCount > bestUsedCount)
    ) {
      bestSaved = saved;
      bestUsedCount = usedCount;
      bestChosen = [...currentChosen];
    }

    if (pos >= candidates.length) return;
    if (saved + suffixMax[pos] < bestSaved) return;

    for (let i = pos; i < candidates.length; i += 1) {
      const cand = candidates[i];
      if ((usedMask & cand.mask) !== 0) continue;
      if (saved + suffixMax[i] < bestSaved) break;
      currentChosen.push(cand);
      dfs(i + 1, usedMask | cand.mask, saved + cand.savedPoints, usedCount + cand.indices.length);
      currentChosen.pop();
    }
  }

  dfs(0, 0, 0, 0);

  const usedSet = new Set<number>();
  const melds: GinMeld[] = bestChosen.map((cand, idx) => {
    const meldCards = cand.indices
      .map((ci) => {
        usedSet.add(ci);
        return cards[ci];
      })
      .sort((a, b) => a.rank - b.rank || SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit]);
    return {
      id: `meld-${idx}-${cand.kind}-${meldCards[0]?.id ?? idx}`,
      kind: cand.kind,
      cards: meldCards,
    };
  });

  const deadwood = sortGinCards(cards.filter((_, idx) => !usedSet.has(idx)));
  const meldCardIds = melds.flatMap((m) => m.cards.map((c) => c.id));
  const deadwoodPoints = totalPoints - bestSaved;

  return {
    melds,
    deadwood,
    deadwoodPoints,
    meldCardIds,
    isGin: cards.length === GIN_HAND_SIZE && deadwoodPoints === 0,
    canKnock: cards.length === GIN_HAND_SIZE && deadwoodPoints <= knockThreshold,
  };
}

/**
 * Finds the best legal discard card from an 11-card hand that minimizes 10-card deadwood.
 */
export function findBestKnockDiscard(
  hand11: readonly GinCard[],
  forbiddenCardId: string | null,
  knockThreshold = GIN_KNOCK_THRESHOLD
): { discardCard: GinCard; evaluation: GinHandEvaluation } | null {
  if (hand11.length !== GIN_HAND_SIZE + 1) return null;

  let best: { discardCard: GinCard; evaluation: GinHandEvaluation } | null = null;
  for (let i = 0; i < hand11.length; i += 1) {
    const candidateDiscard = hand11[i];
    if (forbiddenCardId && candidateDiscard.id === forbiddenCardId) continue;
    const remaining = hand11.filter((_, idx) => idx !== i);
    const ev = evaluateGinHand(remaining, knockThreshold);
    if (
      !best ||
      ev.deadwoodPoints < best.evaluation.deadwoodPoints ||
      (ev.deadwoodPoints === best.evaluation.deadwoodPoints &&
        ev.melds.length > best.evaluation.melds.length)
    ) {
      best = { discardCard: candidateDiscard, evaluation: ev };
    }
  }

  return best && best.evaluation.canKnock ? best : null;
}

function shuffleCards(cards: GinCard[], rng: GinRng): GinCard[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const r = Math.min(0.999999, Math.max(0, nextFloat(rng)));
    const j = Math.floor(r * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `gin-${timestamp}-${Math.floor(Math.random() * 100000)}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function appendLog(logs: GameLogEntry[], entry: GameLogEntry): GameLogEntry[] {
  const next = [...logs, entry];
  return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
}

function syncScores(players: GinRummyPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) out[p.id] = p.score;
  return out;
}

export function countAllGinCards(state: GinRummyState): number {
  return (
    state.stock.length +
    state.discardPile.length +
    state.players.reduce((acc, p) => acc + p.hand.length, 0)
  );
}

function dealRound(
  inputs: GinCreatePlayerInput[],
  settings: GinRummySettings,
  rng: GinRng
): { players: GinRummyPlayer[]; stock: GinCard[]; discardPile: GinCard[] } {
  const trimmed = inputs.slice(0, 2);
  while (trimmed.length < 2) {
    const idx = trimmed.length;
    trimmed.push({
      id: `gin-bot-${idx + 1}`,
      name: idx === 0 ? 'Bé Gấu' : 'Bot Gin Rummy',
      avatarId: idx === 0 ? 'peach' : 'bunny',
      isBot: idx === 1,
    });
  }

  const deck = shuffleCards(createGinDeck(), rng);
  const hand0 = sortGinCards(deck.slice(0, GIN_HAND_SIZE));
  const hand1 = sortGinCards(deck.slice(GIN_HAND_SIZE, GIN_HAND_SIZE * 2));
  const discardPile = [deck[GIN_HAND_SIZE * 2]];
  const stock = deck.slice(GIN_HAND_SIZE * 2 + 1);

  const players: GinRummyPlayer[] = trimmed.map((p, idx) => {
    const hand = idx === 0 ? hand0 : hand1;
    const ev = evaluateGinHand(hand, settings.knockThreshold);
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color ?? PLAYER_COLORS[idx],
      isBot: Boolean(p.isBot),
      side: (idx === 0 ? 0 : 1) as GinSide,
      hand,
      deadwoodPoints: ev.deadwoodPoints,
      meldCount: ev.melds.length,
      score: 0,
    };
  });

  return { players, stock, discardPile };
}

export function createInitialGinRummyState(
  playerInputs: GinCreatePlayerInput[],
  settings?: Partial<GinRummySettings>,
  rng: GinRng = defaultGinRng
): GinRummyState {
  const resolvedSettings: GinRummySettings = {
    knockThreshold:
      typeof settings?.knockThreshold === 'number'
        ? settings.knockThreshold
        : DEFAULT_GIN_RUMMY_SETTINGS.knockThreshold,
    ginBonus:
      typeof settings?.ginBonus === 'number'
        ? settings.ginBonus
        : DEFAULT_GIN_RUMMY_SETTINGS.ginBonus,
    undercutBonus:
      typeof settings?.undercutBonus === 'number'
        ? settings.undercutBonus
        : DEFAULT_GIN_RUMMY_SETTINGS.undercutBonus,
  };

  const { players, stock, discardPile } = dealRound(playerInputs, resolvedSettings, rng);
  const matchWins: Record<string, number> = {};
  for (const p of players) matchWins[p.id] = 0;

  const ts = Date.now();
  const statusText = `🃏 Lượt ${players[0].name} — Bốc từ Bộ Bài hoặc Bài Đánh!`;

  return {
    phase: 'playing',
    settings: resolvedSettings,
    stock,
    discardPile,
    currentPlayerIndex: 0,
    turnStage: 'draw',
    drewFromDiscardId: null,
    lastDrawnCardId: null,
    lastDiscardedCard: null,
    lastActorId: null,
    players,
    scores: syncScores(players),
    matchWins,
    roundNumber: 1,
    turnCount: 0,
    lastEventSeq: 0,
    showdown: null,
    winnerId: null,
    winReason: null,
    statusText,
    logs: [makeLog(statusText, '🃏', ts, players[0].id)],
    updatedAt: ts,
  };
}

export function applyGinRummyAction(
  state: GinRummyState,
  action: GinRummyAction,
  rng: GinRng = defaultGinRng
): GinRummyActionResult {
  const ts = Date.now();

  switch (action.type) {
    case 'DRAW_STOCK': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Gin Rummy đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const active = state.players[activeSide];
      if (!active || active.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }
      if (state.turnStage !== 'draw') {
        return { ok: false, state, error: 'Bạn đã bốc rồi — hãy chọn 1 lá để bỏ hoặc Gõ Bài!' };
      }
      if (state.stock.length === 0) {
        return { ok: false, state, error: 'Bộ bài bốc đã hết!' };
      }

      const drawn = state.stock[0];
      const nextStock = state.stock.slice(1);
      const nextHand = sortGinCards([...active.hand, drawn]);
      const ev = evaluateGinHand(nextHand, state.settings.knockThreshold);

      const nextPlayers = state.players.map((p, idx) =>
        idx === activeSide
          ? {
              ...p,
              hand: nextHand,
              deadwoodPoints: ev.deadwoodPoints,
              meldCount: ev.melds.length,
            }
          : p
      );

      const statusText = `📥 ${active.name} bốc 1 lá từ Bộ Bài — Chọn 1 lá bỏ hoặc Gõ Bài!`;

      return {
        ok: true,
        state: {
          ...state,
          stock: nextStock,
          turnStage: 'discard',
          drewFromDiscardId: null,
          lastDrawnCardId: drawn.id,
          lastActorId: active.id,
          players: nextPlayers,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '📥', ts, active.id)),
          updatedAt: ts,
        },
      };
    }

    case 'DRAW_DISCARD': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Gin Rummy đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const active = state.players[activeSide];
      if (!active || active.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }
      if (state.turnStage !== 'draw') {
        return { ok: false, state, error: 'Bạn đã bốc rồi — hãy chọn 1 lá để bỏ hoặc Gõ Bài!' };
      }
      if (state.discardPile.length === 0) {
        return { ok: false, state, error: 'Chưa có lá bài nào ở tụ Bài Đánh!' };
      }

      const drawn = state.discardPile[state.discardPile.length - 1];
      const nextDiscard = state.discardPile.slice(0, -1);
      const nextHand = sortGinCards([...active.hand, drawn]);
      const ev = evaluateGinHand(nextHand, state.settings.knockThreshold);

      const nextPlayers = state.players.map((p, idx) =>
        idx === activeSide
          ? {
              ...p,
              hand: nextHand,
              deadwoodPoints: ev.deadwoodPoints,
              meldCount: ev.melds.length,
            }
          : p
      );

      const statusText = `✨ ${active.name} nhặt lá ${formatGinCardLabel(drawn)} từ Bài Đánh!`;

      return {
        ok: true,
        state: {
          ...state,
          discardPile: nextDiscard,
          turnStage: 'discard',
          drewFromDiscardId: drawn.id,
          lastDrawnCardId: drawn.id,
          lastActorId: active.id,
          players: nextPlayers,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '✨', ts, active.id)),
          updatedAt: ts,
        },
      };
    }

    case 'DISCARD_CARD': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Gin Rummy đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const active = state.players[activeSide];
      if (!active || active.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }
      if (state.turnStage !== 'discard') {
        return { ok: false, state, error: 'Hãy bốc 1 lá bài trước khi đánh bỏ!' };
      }
      if (state.drewFromDiscardId && action.cardId === state.drewFromDiscardId) {
        return {
          ok: false,
          state,
          error: 'Không được bỏ lại đúng lá vừa nhặt từ tụ Bài Đánh trong cùng lượt!',
        };
      }

      const idxInHand = active.hand.findIndex((c) => c.id === action.cardId);
      if (idxInHand < 0) {
        return { ok: false, state, error: 'Lá bài không có trên tay bạn!' };
      }

      const discarded = active.hand[idxInHand];
      const nextHand = active.hand.filter((_, i) => i !== idxInHand);
      const nextDiscardPile = [...state.discardPile, discarded];
      const ev = evaluateGinHand(nextHand, state.settings.knockThreshold);

      let nextPlayers = state.players.map((p, idx) =>
        idx === activeSide
          ? {
              ...p,
              hand: nextHand,
              deadwoodPoints: ev.deadwoodPoints,
              meldCount: ev.melds.length,
            }
          : p
      );

      // Stock exhaustion check (<= 2 cards left in stock) -> settle gracefully by lowest deadwood!
      if (state.stock.length <= GIN_MIN_STOCK_CARDS) {
        const [p0, p1] = nextPlayers;
        const ev0 = evaluateGinHand(p0.hand, state.settings.knockThreshold);
        const ev1 = evaluateGinHand(p1.hand, state.settings.knockThreshold);
        const evaluations: Record<string, GinHandEvaluation> = {
          [p0.id]: ev0,
          [p1.id]: ev1,
        };

        let winnerId: string | null = null;
        let pointsAwarded = 0;
        let winReason = '';
        const nextMatchWins = { ...state.matchWins };

        if (ev0.deadwoodPoints < ev1.deadwoodPoints) {
          winnerId = p0.id;
          pointsAwarded = ev1.deadwoodPoints - ev0.deadwoodPoints;
          nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
          nextPlayers = nextPlayers.map((p, i) =>
            i === 0 ? { ...p, score: p.score + pointsAwarded } : p
          );
          winReason = `Hết bộ bài bốc! ${p0.name} thắng ít điểm rác hơn (${ev0.deadwoodPoints}đ vs ${ev1.deadwoodPoints}đ · +${pointsAwarded}đ)!`;
        } else if (ev1.deadwoodPoints < ev0.deadwoodPoints) {
          winnerId = p1.id;
          pointsAwarded = ev0.deadwoodPoints - ev1.deadwoodPoints;
          nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
          nextPlayers = nextPlayers.map((p, i) =>
            i === 1 ? { ...p, score: p.score + pointsAwarded } : p
          );
          winReason = `Hết bộ bài bốc! ${p1.name} thắng ít điểm rác hơn (${ev1.deadwoodPoints}đ vs ${ev0.deadwoodPoints}đ · +${pointsAwarded}đ)!`;
        } else {
          winReason = `Hết bộ bài bốc — Hai kỳ thủ hòa hoàn hảo cùng ${ev0.deadwoodPoints}đ rác!`;
        }

        const showdown: GinShowdownSummary = {
          outcome: 'stock_empty',
          knockerId: null,
          winnerId,
          pointsAwarded,
          evaluations,
        };
        const statusText = winnerId ? `🏆 ${winReason}` : `🤝 ${winReason}`;

        return {
          ok: true,
          state: {
            ...state,
            phase: 'game_over',
            discardPile: nextDiscardPile,
            turnStage: 'draw',
            drewFromDiscardId: null,
            lastDrawnCardId: null,
            lastDiscardedCard: discarded,
            lastActorId: active.id,
            players: nextPlayers,
            scores: syncScores(nextPlayers),
            matchWins: nextMatchWins,
            turnCount: state.turnCount + 1,
            lastEventSeq: state.lastEventSeq + 1,
            showdown,
            winnerId,
            winReason,
            statusText,
            logs: appendLog(state.logs, makeLog(statusText, winnerId ? '🏆' : '🤝', ts, active.id)),
            updatedAt: ts,
          },
        };
      }

      const nextSide: GinSide = activeSide === 0 ? 1 : 0;
      const nextP = nextPlayers[nextSide];
      const statusText = `🃏 ${active.name} bỏ ${formatGinCardLabel(discarded)} · Lượt ${nextP.name} bốc bài!`;
      const nextPhase: GinPhase = 'playing';

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          discardPile: nextDiscardPile,
          currentPlayerIndex: nextSide,
          turnStage: 'draw',
          drewFromDiscardId: null,
          lastDrawnCardId: null,
          lastDiscardedCard: discarded,
          lastActorId: active.id,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          turnCount: state.turnCount + 1,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '🃏', ts, active.id)),
          updatedAt: ts,
        },
      };
    }

    case 'KNOCK': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Gin Rummy đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const knocker = state.players[activeSide];
      const defenderSide: GinSide = activeSide === 0 ? 1 : 0;
      const defender = state.players[defenderSide];
      if (!knocker || knocker.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }
      if (state.turnStage !== 'discard') {
        return { ok: false, state, error: 'Hãy bốc 1 lá trước khi Gõ Bài / Ù Gin!' };
      }

      // Resolve discard card (explicit or optimal knock discard)
      let discardCard: GinCard | undefined;
      if (action.discardCardId) {
        if (state.drewFromDiscardId && action.discardCardId === state.drewFromDiscardId) {
          return {
            ok: false,
            state,
            error: 'Không được bỏ lại đúng lá vừa nhặt từ Bài Đánh khi Gõ Bài!',
          };
        }
        discardCard = knocker.hand.find((c) => c.id === action.discardCardId);
        if (!discardCard) {
          return { ok: false, state, error: 'Lá bài bỏ không nằm trên tay bạn!' };
        }
      } else {
        const auto = findBestKnockDiscard(
          knocker.hand,
          state.drewFromDiscardId,
          state.settings.knockThreshold
        );
        discardCard = auto?.discardCard;
      }

      if (!discardCard) {
        return {
          ok: false,
          state,
          error: `Điểm rác phải ≤ ${state.settings.knockThreshold} mới được Gõ Bài!`,
        };
      }

      const knockerFinalHand = knocker.hand.filter((c) => c.id !== discardCard!.id);
      const knockerEval = evaluateGinHand(knockerFinalHand, state.settings.knockThreshold);
      if (knockerEval.deadwoodPoints > state.settings.knockThreshold) {
        return {
          ok: false,
          state,
          error: `Điểm rác còn ${knockerEval.deadwoodPoints}đ (> ${state.settings.knockThreshold}đ) — chưa đủ điều kiện Gõ Bài!`,
        };
      }

      const defenderEval = evaluateGinHand(defender.hand, state.settings.knockThreshold);
      const nextDiscardPile = [...state.discardPile, discardCard];

      let outcome: GinShowdownOutcome;
      let winnerId: string;
      let pointsAwarded: number;
      let winReason: string;
      let emoji: string;

      if (knockerEval.deadwoodPoints === 0) {
        // GIN! Zero deadwood -> +25 Gin bonus!
        outcome = 'gin';
        winnerId = knocker.id;
        pointsAwarded = defenderEval.deadwoodPoints + state.settings.ginBonus;
        winReason = `🏆 Ù GIN! ${knocker.name} 0đ rác thắng ${defender.name} (${defenderEval.deadwoodPoints}đ rác) +${pointsAwarded}đ (+${state.settings.ginBonus} thưởng Gin)!`;
        emoji = '🏆';
      } else if (defenderEval.deadwoodPoints <= knockerEval.deadwoodPoints) {
        // UNDERCUT! Defender <= Knocker -> Defender wins difference + 25 bonus!
        outcome = 'undercut';
        winnerId = defender.id;
        pointsAwarded =
          knockerEval.deadwoodPoints -
          defenderEval.deadwoodPoints +
          state.settings.undercutBonus;
        winReason = `⚡ PHẢN CÔNG UNDERCUT! ${defender.name} (${defenderEval.deadwoodPoints}đ ≤ ${knockerEval.deadwoodPoints}đ) thắng ngược +${pointsAwarded}đ!`;
        emoji = '⚡';
      } else {
        // Normal Knock victory!
        outcome = 'knock';
        winnerId = knocker.id;
        pointsAwarded = defenderEval.deadwoodPoints - knockerEval.deadwoodPoints;
        winReason = `🔔 ${knocker.name} Gõ Bài thắng ${knockerEval.deadwoodPoints}đ vs ${defenderEval.deadwoodPoints}đ (+${pointsAwarded}đ)!`;
        emoji = '🔔';
      }

      const nextMatchWins = { ...state.matchWins };
      nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;

      const nextPlayers: GinRummyPlayer[] = state.players.map((p, idx) => {
        const isKnocker = idx === activeSide;
        const ev = isKnocker ? knockerEval : defenderEval;
        const hand = isKnocker ? knockerFinalHand : p.hand;
        return {
          ...p,
          hand,
          deadwoodPoints: ev.deadwoodPoints,
          meldCount: ev.melds.length,
          score: p.id === winnerId ? p.score + pointsAwarded : p.score,
        };
      });

      const showdown: GinShowdownSummary = {
        outcome,
        knockerId: knocker.id,
        winnerId,
        pointsAwarded,
        evaluations: {
          [knocker.id]: knockerEval,
          [defender.id]: defenderEval,
        },
      };

      return {
        ok: true,
        state: {
          ...state,
          phase: 'game_over',
          discardPile: nextDiscardPile,
          turnStage: 'draw',
          drewFromDiscardId: null,
          lastDrawnCardId: null,
          lastDiscardedCard: discardCard,
          lastActorId: knocker.id,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          matchWins: nextMatchWins,
          turnCount: state.turnCount + 1,
          lastEventSeq: state.lastEventSeq + 1,
          showdown,
          winnerId,
          winReason,
          statusText: winReason,
          logs: appendLog(state.logs, makeLog(winReason, emoji, ts, winnerId)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextRound = state.roundNumber + 1;
      const starter: GinSide = (nextRound % 2 === 1 ? 0 : 1) as GinSide;
      const { players: dealt, stock, discardPile } = dealRound(
        state.players.map((p) => ({
          id: p.id,
          name: p.name,
          avatarId: p.avatarId,
          color: p.color,
          isBot: p.isBot,
        })),
        state.settings,
        rng
      );
      const nextPlayers = dealt.map((p, idx) => ({
        ...p,
        score: state.players[idx]?.score ?? 0,
      }));
      const starterP = nextPlayers[starter];
      const statusText = `🃏 Ván ${nextRound} — Lượt ${starterP.name} bốc bài trước!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          stock,
          discardPile,
          currentPlayerIndex: starter,
          turnStage: 'draw',
          drewFromDiscardId: null,
          lastDrawnCardId: null,
          lastDiscardedCard: null,
          lastActorId: null,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          turnCount: 0,
          lastEventSeq: state.lastEventSeq + 1,
          showdown: null,
          winnerId: null,
          winReason: null,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '🃏', ts, starterP.id)),
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động Gin Rummy không hợp lệ.' };
  }
}
