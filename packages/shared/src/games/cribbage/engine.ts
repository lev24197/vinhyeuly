import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  CRIBBAGE_DISCARD_COUNT,
  CRIBBAGE_HAND_SIZE_DEALT,
  CRIBBAGE_PEG_LIMIT,
  CRIBBAGE_TARGET_SCORE,
  DEFAULT_CRIBBAGE_SETTINGS,
  type CribbageAction,
  type CribbageActionResult,
  type CribbageCard,
  type CribbageHandBreakdown,
  type CribbagePegPlay,
  type CribbagePlayer,
  type CribbagePlayerInput,
  type CribbageRank,
  type CribbageScoreItem,
  type CribbageSettings,
  type CribbageShowSection,
  type CribbageShowSummary,
  type CribbageState,
  type CribbageSuit,
} from './types.js';

export const CRIBBAGE_SUITS: readonly CribbageSuit[] = ['S', 'C', 'D', 'H'];

export const CRIBBAGE_SUIT_SYMBOLS: Record<CribbageSuit, string> = {
  S: '♠',
  C: '♣',
  D: '♦',
  H: '♥',
};

export const CRIBBAGE_RANK_LABELS: Record<CribbageRank, string> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
};

const DEFAULT_RNG: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function makeLog(
  rng: RngProvider,
  emoji: string,
  message: string,
  playerId?: string,
): GameLogEntry {
  return {
    id: `crib-${rng.now()}-${Math.floor(rng.nextFloat() * 1_000_000)}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
}

function appendLogs(
  logs: readonly GameLogEntry[],
  entry: GameLogEntry,
): readonly GameLogEntry[] {
  const next = [...logs, entry];
  return next.length > 36 ? next.slice(next.length - 36) : next;
}

export function getCribbageCardValue(rank: CribbageRank): number {
  return rank >= 10 ? 10 : rank;
}

export function makeCribbageCard(rank: CribbageRank, suit: CribbageSuit): CribbageCard {
  return {
    id: `${CRIBBAGE_RANK_LABELS[rank]}${suit}`,
    rank,
    suit,
  };
}

export function formatCribbageCard(card: CribbageCard): string {
  return `${CRIBBAGE_RANK_LABELS[card.rank]}${CRIBBAGE_SUIT_SYMBOLS[card.suit]}`;
}

export function isCribbageRedSuit(suit: CribbageSuit): boolean {
  return suit === 'H' || suit === 'D';
}

export function sortCribbageCards(cards: readonly CribbageCard[]): CribbageCard[] {
  const suitOrder: Record<CribbageSuit, number> = { S: 0, C: 1, D: 2, H: 3 };
  return [...cards].sort((a, b) =>
    a.rank !== b.rank ? a.rank - b.rank : suitOrder[a.suit] - suitOrder[b.suit],
  );
}

export function buildCribbageDeck(rng: RngProvider = DEFAULT_RNG): CribbageCard[] {
  const deck: CribbageCard[] = [];
  for (let s = 0; s < CRIBBAGE_SUITS.length; s += 1) {
    const suit = CRIBBAGE_SUITS[s];
    for (let r = 1; r <= 13; r += 1) {
      deck.push(makeCribbageCard(r as CribbageRank, suit));
    }
  }
  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function getCribbagePlayer(
  state: CribbageState,
  playerId: string,
): CribbagePlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getCribbageCurrentPlayer(state: CribbageState): CribbagePlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function getLegalCribbagePegCards(
  pegHand: readonly CribbageCard[],
  pegCount: number,
): CribbageCard[] {
  return pegHand.filter((c) => pegCount + getCribbageCardValue(c.rank) <= CRIBBAGE_PEG_LIMIT);
}

/**
 * Exact official Cribbage 5-card hand scorer (4-card hand + cut starter):
 * - Fifteens: every non-empty subset summing to 15 (+2 each)
 * - Pairs: every matching rank pair (+2 each; triple = +6, quad = +12)
 * - Runs: every maximal consecutive rank sequence of length 3..5 multiplied by rank frequencies
 * - Flush: all 4 hand cards same suit (+4 in hand, +5 if starter also matches; Crib requires all 5!)
 * - Nobs: Jack in hand4 matching starter's suit (+1)
 */
export function scoreCribbageHand(
  hand4: readonly CribbageCard[],
  starter: CribbageCard,
  isCrib = false,
): CribbageHandBreakdown {
  const cards: readonly CribbageCard[] = [...hand4, starter];
  const n = cards.length;
  const items: CribbageScoreItem[] = [];

  // 1. Fifteens (all 2^n - 1 subsets)
  let fifteensCount = 0;
  const totalMasks = 1 << n;
  for (let mask = 1; mask < totalMasks; mask += 1) {
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      if ((mask & (1 << i)) !== 0) {
        sum += getCribbageCardValue(cards[i].rank);
      }
    }
    if (sum === 15) fifteensCount += 1;
  }
  const fifteenPoints = fifteensCount * 2;
  if (fifteenPoints > 0) {
    items.push({
      label: fifteensCount > 1 ? `Tổng 15 (×${fifteensCount})` : 'Tổng 15',
      points: fifteenPoints,
    });
  }

  // 2. Pairs / Trips / Quads
  let pairsCount = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (cards[i].rank === cards[j].rank) pairsCount += 1;
    }
  }
  const pairPoints = pairsCount * 2;
  if (pairPoints > 0) {
    items.push({
      label:
        pairsCount === 1
          ? 'Đôi cùng số'
          : pairsCount === 3
            ? 'Bộ ba (3 đôi)'
            : pairsCount === 6
              ? 'Tứ quý (6 đôi)'
              : `Các đôi (×${pairsCount})`,
      points: pairPoints,
    });
  }

  // 3. Maximal Runs of length >= 3 with multiplicity
  const freq = new Array<number>(14).fill(0);
  for (let i = 0; i < n; i += 1) {
    freq[cards[i].rank] += 1;
  }
  let runPoints = 0;
  let r = 1;
  while (r <= 13) {
    if (freq[r] === 0) {
      r += 1;
      continue;
    }
    const start = r;
    let mult = 1;
    while (r <= 13 && freq[r] > 0) {
      mult *= freq[r];
      r += 1;
    }
    const len = r - start;
    if (len >= 3) {
      const pts = len * mult;
      runPoints += pts;
      items.push({
        label: mult > 1 ? `Sảnh ${len} lá (×${mult})` : `Sảnh ${len} lá`,
        points: pts,
      });
    }
  }

  // 4. Flush (4-card in hand, 5-card with starter; Crib strictly requires 5-card flush)
  let flushPoints = 0;
  if (hand4.length === 4) {
    const firstSuit = hand4[0].suit;
    const allHandSameSuit = hand4.every((c) => c.suit === firstSuit);
    if (allHandSameSuit) {
      if (starter.suit === firstSuit) {
        flushPoints = 5;
        items.push({ label: 'Đồng chất 5 lá', points: 5 });
      } else if (!isCrib) {
        flushPoints = 4;
        items.push({ label: 'Đồng chất 4 lá', points: 4 });
      }
    }
  }

  // 5. Nobs (Jack in hand4 matching starter suit)
  let nobsPoints = 0;
  if (hand4.some((c) => c.rank === 11 && c.suit === starter.suit)) {
    nobsPoints = 1;
    items.push({ label: 'Nobs (J cùng chất lá cắt)', points: 1 });
  }

  const total = fifteenPoints + pairPoints + runPoints + flushPoints + nobsPoints;
  return {
    total,
    fifteensCount,
    pairsCount,
    runPoints,
    flushPoints,
    nobsPoints,
    items,
  };
}

/**
 * Scores a newly played card during Pegging given the running sequence & new count (<= 31):
 * - 15 -> +2
 * - 31 -> +2
 * - Trailing identical ranks: pair (+2), triple (+6), quad (+12)
 * - Longest trailing run of length >= 3 (in any played order!) -> +L
 */
export function scoreCribbagePegPlay(
  sequenceWithNewCard: readonly CribbageCard[],
  countAfter: number,
): { readonly points: number; readonly reasons: readonly string[] } {
  let points = 0;
  const reasons: string[] = [];

  if (countAfter === 15) {
    points += 2;
    reasons.push('15 (+2)');
  } else if (countAfter === CRIBBAGE_PEG_LIMIT) {
    points += 2;
    reasons.push('31 (+2)');
  }

  const len = sequenceWithNewCard.length;

  // Trailing identical rank streak
  if (len >= 2) {
    const lastRank = sequenceWithNewCard[len - 1].rank;
    let streak = 1;
    for (let i = len - 2; i >= 0; i -= 1) {
      if (sequenceWithNewCard[i].rank === lastRank) streak += 1;
      else break;
    }
    if (streak === 2) {
      points += 2;
      reasons.push('Đôi (+2)');
    } else if (streak === 3) {
      points += 6;
      reasons.push('Bộ ba (+6)');
    } else if (streak >= 4) {
      points += 12;
      reasons.push('Tứ quý (+12)');
    }
  }

  // Longest trailing run (length >= 3, any order of distinct contiguous ranks)
  if (len >= 3) {
    for (let runLen = len; runLen >= 3; runLen -= 1) {
      const slice = sequenceWithNewCard.slice(len - runLen);
      const seen = new Set<number>();
      let minRank = 99;
      let maxRank = 0;
      let distinct = true;
      for (let i = 0; i < slice.length; i += 1) {
        const rk = slice[i].rank;
        if (seen.has(rk)) {
          distinct = false;
          break;
        }
        seen.add(rk);
        if (rk < minRank) minRank = rk;
        if (rk > maxRank) maxRank = rk;
      }
      if (distinct && maxRank - minRank === runLen - 1) {
        points += runLen;
        reasons.push(`Sảnh ${runLen} (+${runLen})`);
        break;
      }
    }
  }

  return { points, reasons };
}

function awardPoints(
  players: readonly CribbagePlayer[],
  playerIndex: number,
  pts: number,
  targetScore: number,
): CribbagePlayer[] {
  if (pts <= 0) return [...players];
  return players.map((p, idx) =>
    idx === playerIndex
      ? {
          ...p,
          prevScore: p.score,
          score: Math.min(targetScore, p.score + pts),
        }
      : p,
  );
}

function dealRoundState(
  prevPlayers: readonly CribbagePlayer[],
  round: number,
  dealerIndex: number,
  targetScore: number,
  turnCount: number,
  logs: readonly GameLogEntry[],
  rng: RngProvider,
): CribbageState {
  const deck = buildCribbageDeck(rng);
  const hand0 = sortCribbageCards(deck.slice(0, CRIBBAGE_HAND_SIZE_DEALT));
  const hand1 = sortCribbageCards(
    deck.slice(CRIBBAGE_HAND_SIZE_DEALT, CRIBBAGE_HAND_SIZE_DEALT * 2),
  );
  const remainingDeck = deck.slice(CRIBBAGE_HAND_SIZE_DEALT * 2);

  const players: CribbagePlayer[] = prevPlayers.map((p, idx) => ({
    ...p,
    hand: idx === 0 ? hand0 : hand1,
    pegHand: [],
  }));

  const dealer = players[dealerIndex];
  const nonDealerIndex = dealerIndex === 0 ? 1 : 0;

  return {
    phase: 'playing',
    stage: 'discard',
    round,
    targetScore,
    players,
    dealerIndex,
    currentPlayerIndex: nonDealerIndex,
    deck: remainingDeck,
    starter: null,
    crib: [],
    discardedPlayerIds: [],
    pegCount: 0,
    pegSequence: [],
    pegHistory: [],
    goPassed: [false, false],
    lastPegPlayerIndex: null,
    showSummary: null,
    turnCount,
    lastBanner: round > 1 ? `🎴 VÁN ${round} — ${dealer.name.toUpperCase()} CHIA BÀI!` : null,
    statusText: `Ván ${round}: Mỗi người chọn 2 lá bỏ vào Crib của ${dealer.name}!`,
    winnerId: null,
    logs: appendLogs(
      logs,
      makeLog(
        rng,
        '🎴',
        `Ván ${round} bắt đầu! ${dealer.name} giữ Crib. Chọn 2 lá gửi vào Crib.`,
        dealer.id,
      ),
    ),
  };
}

export function createInitialCribbageState(
  playerInputs: readonly CribbagePlayerInput[],
  settings?: Partial<CribbageSettings>,
  rng: RngProvider = DEFAULT_RNG,
): CribbageState {
  const safeInputs: CribbagePlayerInput[] =
    playerInputs.length >= 2
      ? [playerInputs[0], playerInputs[1]]
      : [
          playerInputs[0] ?? {
            id: 'p1',
            name: 'Người chơi 1',
            avatarId: 'bear',
            isBot: false,
          },
          {
            id: 'bot-cribbage',
            name: 'Bot Cribbage',
            avatarId: 'cat',
            isBot: true,
          },
        ];

  const targetScore =
    settings?.targetScore ?? DEFAULT_CRIBBAGE_SETTINGS.targetScore ?? CRIBBAGE_TARGET_SCORE;

  const basePlayers: CribbagePlayer[] = safeInputs.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    isBot: p.isBot,
    side: (idx === 0 ? 0 : 1) as 0 | 1,
    score: 0,
    prevScore: 0,
    hand: [],
    pegHand: [],
  }));

  return dealRoundState(basePlayers, 1, 0, targetScore, 0, [], rng);
}

function enterShowStage(
  state: CribbageState,
  playersAfterPeg: readonly CribbagePlayer[],
  pegHistory: readonly CribbagePegPlay[],
  turnCount: number,
  logs: readonly GameLogEntry[],
  rng: RngProvider,
): CribbageState {
  const starter = state.starter!;
  const dealerIndex = state.dealerIndex;
  const nonDealerIndex = dealerIndex === 0 ? 1 : 0;

  let nextPlayers = playersAfterPeg;
  let winnerId: string | null = null;
  let nextLogs = logs;

  // 1. Non-Dealer counts FIRST
  const nonDealer = nextPlayers[nonDealerIndex];
  const nonDealerBreakdown = scoreCribbageHand(nonDealer.hand, starter, false);
  nextPlayers = awardPoints(nextPlayers, nonDealerIndex, nonDealerBreakdown.total, state.targetScore);
  const nonDealerSection: CribbageShowSection = {
    title: 'Bài Tay (Đi Trước)',
    ownerId: nonDealer.id,
    ownerName: nonDealer.name,
    cards: nonDealer.hand,
    breakdown: nonDealerBreakdown,
    applied: true,
  };
  if (nextPlayers[nonDealerIndex].score >= state.targetScore) {
    winnerId = nonDealer.id;
  }

  // 2. Dealer Hand counts SECOND (only if Non-Dealer hasn't pegged out!)
  const dealer = nextPlayers[dealerIndex];
  const dealerBreakdown = scoreCribbageHand(dealer.hand, starter, false);
  const dealerApplied = winnerId === null;
  if (dealerApplied) {
    nextPlayers = awardPoints(nextPlayers, dealerIndex, dealerBreakdown.total, state.targetScore);
    if (nextPlayers[dealerIndex].score >= state.targetScore) {
      winnerId = dealer.id;
    }
  }
  const dealerSection: CribbageShowSection = {
    title: 'Bài Tay (Chia Bài)',
    ownerId: dealer.id,
    ownerName: dealer.name,
    cards: dealer.hand,
    breakdown: dealerBreakdown,
    applied: dealerApplied,
  };

  // 3. Dealer Crib counts THIRD (only if nobody pegged out yet!)
  const cribBreakdown = scoreCribbageHand(state.crib, starter, true);
  const cribApplied = winnerId === null;
  if (cribApplied) {
    nextPlayers = awardPoints(nextPlayers, dealerIndex, cribBreakdown.total, state.targetScore);
    if (nextPlayers[dealerIndex].score >= state.targetScore) {
      winnerId = dealer.id;
    }
  }
  const cribSection: CribbageShowSection = {
    title: `Crib của ${dealer.name}`,
    ownerId: dealer.id,
    ownerName: dealer.name,
    cards: sortCribbageCards(state.crib),
    breakdown: cribBreakdown,
    applied: cribApplied,
  };

  const showSummary: CribbageShowSummary = {
    round: state.round,
    starter,
    nonDealer: nonDealerSection,
    dealer: dealerSection,
    crib: cribSection,
  };

  nextLogs = appendLogs(
    nextLogs,
    makeLog(
      rng,
      '🏆',
      `Chấm điểm Ván ${state.round}: ${nonDealer.name} +${nonDealerBreakdown.total}đ · ${dealer.name} +${dealerApplied ? dealerBreakdown.total : 0}đ (Crib +${cribApplied ? cribBreakdown.total : 0}đ).`,
    ),
  );

  if (winnerId) {
    const winner = nextPlayers.find((p) => p.id === winnerId) ?? nextPlayers[0];
    const winMsg = `👑 ${winner.name} cán mốc ${state.targetScore} điểm và VÔ ĐỊCH Cribbage!`;
    return {
      ...state,
      phase: 'game_over',
      stage: 'show',
      players: nextPlayers,
      pegCount: 0,
      pegSequence: [],
      pegHistory,
      goPassed: [false, false],
      lastPegPlayerIndex: null,
      showSummary,
      turnCount,
      lastBanner: `👑 THẮNG ${state.targetScore} ĐIỂM!`,
      statusText: winMsg,
      winnerId,
      logs: appendLogs(nextLogs, makeLog(rng, '👑', winMsg, winner.id)),
    };
  }

  return {
    ...state,
    phase: 'playing',
    stage: 'show',
    players: nextPlayers,
    currentPlayerIndex: dealerIndex,
    pegCount: 0,
    pegSequence: [],
    pegHistory,
    goPassed: [false, false],
    lastPegPlayerIndex: null,
    showSummary,
    turnCount,
    lastBanner: `🏆 CHẤM ĐIỂM VÁN ${state.round}!`,
    statusText: `Ván ${state.round} hoàn tất! Xem chi tiết điểm Show và bấm Ván Sau.`,
    winnerId: null,
    logs: nextLogs,
  };
}

function makeWinDuringPegging(
  state: CribbageState,
  players: readonly CribbagePlayer[],
  winnerIndex: number,
  pegCount: number,
  pegSequence: readonly CribbagePegPlay[],
  pegHistory: readonly CribbagePegPlay[],
  turnCount: number,
  logs: readonly GameLogEntry[],
  rng: RngProvider,
): CribbageState {
  const winner = players[winnerIndex];
  const winMsg = `👑 ${winner.name} chạm mốc ${state.targetScore} điểm ngay trong lượt Đếm 31!`;
  return {
    ...state,
    phase: 'game_over',
    players,
    currentPlayerIndex: winnerIndex,
    pegCount,
    pegSequence,
    pegHistory,
    turnCount,
    lastBanner: `👑 THẮNG ${state.targetScore} ĐIỂM!`,
    statusText: winMsg,
    winnerId: winner.id,
    logs: appendLogs(logs, makeLog(rng, '👑', winMsg, winner.id)),
  };
}

export function applyCribbageAction(
  state: CribbageState,
  action: CribbageAction,
  rng: RngProvider = DEFAULT_RNG,
): CribbageActionResult {
  if (action.type === 'REMATCH') {
    const fresh = createInitialCribbageState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        isBot: p.isBot,
      })),
      { targetScore: state.targetScore },
      rng,
    );
    return { state: fresh };
  }

  if (state.phase !== 'playing') {
    return { state, error: 'Trận đấu đã kết thúc.' };
  }

  const actorIndex = state.players.findIndex((p) => p.id === action.playerId);
  if (actorIndex === -1) {
    return { state, error: 'Người chơi không hợp lệ.' };
  }

  // 1. STAGE 1: DISCARD_TO_CRIB
  if (action.type === 'DISCARD_TO_CRIB') {
    if (state.stage !== 'discard') {
      return { state, error: 'Hiện không ở giai đoạn chọn lá gửi Crib.' };
    }
    if (state.discardedPlayerIds.includes(action.playerId)) {
      return { state, error: 'Bạn đã gửi 2 lá vào Crib rồi.' };
    }
    const uniqueIds = Array.from(new Set(action.cardIds));
    if (uniqueIds.length !== CRIBBAGE_DISCARD_COUNT) {
      return { state, error: 'Phải chọn đúng 2 lá bài khác nhau gửi vào Crib.' };
    }

    const actor = state.players[actorIndex];
    const selectedCards: CribbageCard[] = [];
    for (const cid of uniqueIds) {
      const found = actor.hand.find((c) => c.id === cid);
      if (!found) {
        return { state, error: 'Lá bài không có trên tay bạn.' };
      }
      selectedCards.push(found);
    }

    const keptHand = sortCribbageCards(
      actor.hand.filter((c) => !uniqueIds.includes(c.id)),
    );
    const nextCrib = [...state.crib, ...selectedCards];
    const nextDiscarded = [...state.discardedPlayerIds, action.playerId];
    let nextPlayers = state.players.map((p, idx) =>
      idx === actorIndex ? { ...p, hand: keptHand, pegHand: keptHand } : p,
    );

    const nextTurnCount = state.turnCount + 1;
    let nextLogs = appendLogs(
      state.logs,
      makeLog(rng, '📥', `${actor.name} đã gửi 2 lá vào Crib.`, actor.id),
    );

    // Waiting for other player to discard
    if (nextDiscarded.length < 2) {
      const otherIndex = actorIndex === 0 ? 1 : 0;
      const other = nextPlayers[otherIndex];
      return {
        state: {
          ...state,
          players: nextPlayers,
          crib: nextCrib,
          discardedPlayerIds: nextDiscarded,
          currentPlayerIndex: otherIndex,
          turnCount: nextTurnCount,
          lastBanner: null,
          statusText: `Đang chờ ${other.name} chọn 2 lá gửi vào Crib...`,
          logs: nextLogs,
        },
      };
    }

    // Both players discarded -> Flip Cut Starter card!
    const starter = state.deck[0];
    const restDeck = state.deck.slice(1);
    const dealerIndex = state.dealerIndex;
    const nonDealerIndex = dealerIndex === 0 ? 1 : 0;
    const dealer = nextPlayers[dealerIndex];
    const nonDealer = nextPlayers[nonDealerIndex];

    let banner: string | null = `✂️ LÁ CẮT: ${formatCribbageCard(starter)}`;
    let status = `Lá cắt ${formatCribbageCard(starter)}! ${nonDealer.name} ra lá đầu tiên (Đếm 31).`;

    // His Heels: Starter is a Jack -> Dealer gets +2 immediately!
    if (starter.rank === 11) {
      nextPlayers = awardPoints(nextPlayers, dealerIndex, 2, state.targetScore);
      banner = `✨ LÁ CẮT BỒI ${formatCribbageCard(starter)} (+2đ)!`;
      status = `✨ Lá cắt là Bồi (J)! ${dealer.name} nhận ngay +2đ! Lượt ${nonDealer.name} ra lá.`;
      nextLogs = appendLogs(
        nextLogs,
        makeLog(
          rng,
          '✨',
          `Lá cắt ${formatCribbageCard(starter)} — His Heels! ${dealer.name} +2đ!`,
          dealer.id,
        ),
      );
      if (nextPlayers[dealerIndex].score >= state.targetScore) {
        return {
          state: makeWinDuringPegging(
            { ...state, starter, deck: restDeck, crib: nextCrib, discardedPlayerIds: nextDiscarded },
            nextPlayers,
            dealerIndex,
            0,
            [],
            [],
            nextTurnCount,
            nextLogs,
            rng,
          ),
        };
      }
    } else {
      nextLogs = appendLogs(
        nextLogs,
        makeLog(rng, '✂️', `Lật lá cắt ${formatCribbageCard(starter)}! Bắt đầu vòng Đếm 31.`),
      );
    }

    return {
      state: {
        ...state,
        stage: 'pegging',
        players: nextPlayers,
        currentPlayerIndex: nonDealerIndex,
        deck: restDeck,
        starter,
        crib: nextCrib,
        discardedPlayerIds: nextDiscarded,
        pegCount: 0,
        pegSequence: [],
        pegHistory: [],
        goPassed: [false, false],
        lastPegPlayerIndex: null,
        turnCount: nextTurnCount,
        lastBanner: banner,
        statusText: status,
        logs: nextLogs,
      },
    };
  }

  // 2. STAGE 2A: PLAY_PEG_CARD
  if (action.type === 'PLAY_PEG_CARD') {
    if (state.stage !== 'pegging') {
      return { state, error: 'Hiện không ở giai đoạn Đếm 31.' };
    }
    if (actorIndex !== state.currentPlayerIndex) {
      return { state, error: 'Chưa tới lượt của bạn.' };
    }

    const actor = state.players[actorIndex];
    const card = actor.pegHand.find((c) => c.id === action.cardId);
    if (!card) {
      return { state, error: 'Lá bài không hợp lệ hoặc đã đánh.' };
    }

    const val = getCribbageCardValue(card.rank);
    const nextPegCount = state.pegCount + val;
    if (nextPegCount > CRIBBAGE_PEG_LIMIT) {
      return { state, error: `Tổng sẽ vượt quá 31 (${nextPegCount}). Hãy chọn lá nhỏ hơn hoặc bấm Go!` };
    }

    const seqCards = [...state.pegSequence.map((p) => p.card), card];
    const { points: pegPts, reasons } = scoreCribbagePegPlay(seqCards, nextPegCount);

    let nextPlayers = state.players.map((p, idx) =>
      idx === actorIndex
        ? { ...p, pegHand: p.pegHand.filter((c) => c.id !== card.id) }
        : p,
    );
    nextPlayers = awardPoints(nextPlayers, actorIndex, pegPts, state.targetScore);

    const reasonText = reasons.length > 0 ? reasons.join(' · ') : null;
    const playEntry: CribbagePegPlay = {
      playerId: actor.id,
      side: actor.side,
      card,
      countAfter: nextPegCount,
      pointsScored: pegPts,
      reason: reasonText,
    };

    const nextSeq = [...state.pegSequence, playEntry];
    const nextHistory = [...state.pegHistory, playEntry];
    const nextTurnCount = state.turnCount + 1;

    let nextLogs = appendLogs(
      state.logs,
      makeLog(
        rng,
        pegPts > 0 ? '🔥' : '🃏',
        pegPts > 0
          ? `${actor.name} đánh ${formatCribbageCard(card)} (Tổng ${nextPegCount}) — ${reasonText}!`
          : `${actor.name} đánh ${formatCribbageCard(card)} (Tổng ${nextPegCount}).`,
        actor.id,
      ),
    );

    // Check instant 61-point win right after pegging points!
    if (nextPlayers[actorIndex].score >= state.targetScore) {
      return {
        state: makeWinDuringPegging(
          state,
          nextPlayers,
          actorIndex,
          nextPegCount,
          nextSeq,
          nextHistory,
          nextTurnCount,
          nextLogs,
          rng,
        ),
      };
    }

    const otherIndex = actorIndex === 0 ? 1 : 0;
    const myRemaining = nextPlayers[actorIndex].pegHand.length;
    const otherRemaining = nextPlayers[otherIndex].pegHand.length;
    const allCardsPlayed = myRemaining === 0 && otherRemaining === 0;

    let banner: string | null = null;
    if (nextPegCount === CRIBBAGE_PEG_LIMIT) {
      banner = '⚡ ĐÚNG 31 (+2)!';
    } else if (nextPegCount === 15) {
      banner = '🔥 15 ĐIỂM (+2)!';
    } else if (pegPts > 0 && reasonText) {
      banner = `🔥 ${reasonText.toUpperCase()}!`;
    }

    // Case 1: Hit EXACT 31 -> reset sequence (31 already gave +2, no extra Last Card +1)
    if (nextPegCount === CRIBBAGE_PEG_LIMIT) {
      if (allCardsPlayed) {
        return {
          state: enterShowStage(state, nextPlayers, nextHistory, nextTurnCount, nextLogs, rng),
        };
      }
      const nextIdx = otherRemaining > 0 ? otherIndex : actorIndex;
      const nextP = nextPlayers[nextIdx];
      return {
        state: {
          ...state,
          players: nextPlayers,
          currentPlayerIndex: nextIdx,
          pegCount: 0,
          pegSequence: [],
          pegHistory: nextHistory,
          goPassed: [false, false],
          lastPegPlayerIndex: null,
          turnCount: nextTurnCount,
          lastBanner: banner,
          statusText: `⚡ Đúng 31! Reset về 0 — lượt ${nextP.name} ra lá mới.`,
          logs: nextLogs,
        },
      };
    }

    // Case 2: All 8 cards played (and count < 31) -> Last Card (+1)!
    if (allCardsPlayed) {
      nextPlayers = awardPoints(nextPlayers, actorIndex, 1, state.targetScore);
      nextLogs = appendLogs(
        nextLogs,
        makeLog(rng, '✨', `Lá cuối cùng! ${actor.name} nhận +1đ!`, actor.id),
      );
      if (nextPlayers[actorIndex].score >= state.targetScore) {
        return {
          state: makeWinDuringPegging(
            state,
            nextPlayers,
            actorIndex,
            nextPegCount,
            nextSeq,
            nextHistory,
            nextTurnCount,
            nextLogs,
            rng,
          ),
        };
      }
      return {
        state: enterShowStage(state, nextPlayers, nextHistory, nextTurnCount, nextLogs, rng),
      };
    }

    // Case 3: Normal continuation (< 31, cards remain)
    // If opponent still has cards and hasn't passed Go yet -> turn passes to opponent
    if (!state.goPassed[otherIndex] && otherRemaining > 0) {
      const opp = nextPlayers[otherIndex];
      const oppLegal = getLegalCribbagePegCards(opp.pegHand, nextPegCount);
      return {
        state: {
          ...state,
          players: nextPlayers,
          currentPlayerIndex: otherIndex,
          pegCount: nextPegCount,
          pegSequence: nextSeq,
          pegHistory: nextHistory,
          lastPegPlayerIndex: actorIndex,
          turnCount: nextTurnCount,
          lastBanner: banner,
          statusText:
            oppLegal.length > 0
              ? `Tổng ${nextPegCount}/31 — lượt ${opp.name} đánh lá tiếp!`
              : `Tổng ${nextPegCount}/31 — ${opp.name} không còn lá ≤ ${31 - nextPegCount}, hãy bấm Tiếp (Go)!`,
          logs: nextLogs,
        },
      };
    }

    // Opponent already passed Go or has 0 cards left: check if actor can keep playing!
    const myLegal = getLegalCribbagePegCards(nextPlayers[actorIndex].pegHand, nextPegCount);
    if (myLegal.length > 0) {
      return {
        state: {
          ...state,
          players: nextPlayers,
          currentPlayerIndex: actorIndex,
          pegCount: nextPegCount,
          pegSequence: nextSeq,
          pegHistory: nextHistory,
          lastPegPlayerIndex: actorIndex,
          turnCount: nextTurnCount,
          lastBanner: banner,
          statusText: `Tổng ${nextPegCount}/31 — ${actor.name} tiếp tục đánh thêm lá!`,
          logs: nextLogs,
        },
      };
    }

    // Neither player can play further -> Actor gets Go (+1), reset count to 0!
    nextPlayers = awardPoints(nextPlayers, actorIndex, 1, state.targetScore);
    nextLogs = appendLogs(
      nextLogs,
      makeLog(rng, '➡️', `Go! ${actor.name} đánh lá cuối chuỗi nhận +1đ! Reset về 0.`, actor.id),
    );
    if (nextPlayers[actorIndex].score >= state.targetScore) {
      return {
        state: makeWinDuringPegging(
          state,
          nextPlayers,
          actorIndex,
          nextPegCount,
          nextSeq,
          nextHistory,
          nextTurnCount,
          nextLogs,
          rng,
        ),
      };
    }

    const nextStarterIdx = otherRemaining > 0 ? otherIndex : actorIndex;
    const nextStarter = nextPlayers[nextStarterIdx];
    return {
      state: {
        ...state,
        players: nextPlayers,
        currentPlayerIndex: nextStarterIdx,
        pegCount: 0,
        pegSequence: [],
        pegHistory: nextHistory,
        goPassed: [false, false],
        lastPegPlayerIndex: null,
        turnCount: nextTurnCount,
        lastBanner: banner ?? '➡️ GO (+1đ)! RESET 0',
        statusText: `Go! ${actor.name} +1đ. Reset về 0 — lượt ${nextStarter.name} mở chuỗi mới.`,
        logs: nextLogs,
      },
    };
  }

  // 2B. CALL_GO
  if (action.type === 'CALL_GO') {
    if (state.stage !== 'pegging') {
      return { state, error: 'Hiện không ở giai đoạn Đếm 31.' };
    }
    if (actorIndex !== state.currentPlayerIndex) {
      return { state, error: 'Chưa tới lượt của bạn.' };
    }
    const actor = state.players[actorIndex];
    const legal = getLegalCribbagePegCards(actor.pegHand, state.pegCount);
    if (legal.length > 0) {
      return { state, error: 'Bạn vẫn còn lá hợp lệ (≤ 31), không thể báo Go!' };
    }

    const otherIndex = actorIndex === 0 ? 1 : 0;
    const other = state.players[otherIndex];
    const nextGoPassed: [boolean, boolean] = [state.goPassed[0], state.goPassed[1]];
    nextGoPassed[actorIndex] = true;
    const nextTurnCount = state.turnCount + 1;

    // Can opponent still play another card before resetting?
    const otherLegal = !nextGoPassed[otherIndex]
      ? getLegalCribbagePegCards(other.pegHand, state.pegCount)
      : [];

    if (otherLegal.length > 0) {
      const nextLogs = appendLogs(
        state.logs,
        makeLog(rng, '➡️', `${actor.name} báo "Go" — ${other.name} được đánh tiếp!`, actor.id),
      );
      return {
        state: {
          ...state,
          currentPlayerIndex: otherIndex,
          goPassed: nextGoPassed,
          turnCount: nextTurnCount,
          lastBanner: '➡️ TIẾP (GO)!',
          statusText: `${actor.name} báo Go! ${other.name} đánh thêm lá nếu muốn.`,
          logs: nextLogs,
        },
      };
    }

    // Neither can play -> Award +1 Go to lastPegPlayerIndex & reset count to 0!
    const lastIdx = state.lastPegPlayerIndex ?? otherIndex;
    const lastPlayer = state.players[lastIdx];
    const nextPlayers = awardPoints(state.players, lastIdx, 1, state.targetScore);
    const nextLogs = appendLogs(
      state.logs,
      makeLog(
        rng,
        '➡️',
        `${actor.name} báo Go! ${lastPlayer.name} nhận +1đ (Go) — reset tổng về 0.`,
        lastPlayer.id,
      ),
    );

    if (nextPlayers[lastIdx].score >= state.targetScore) {
      return {
        state: makeWinDuringPegging(
          state,
          nextPlayers,
          lastIdx,
          state.pegCount,
          state.pegSequence,
          state.pegHistory,
          nextTurnCount,
          nextLogs,
          rng,
        ),
      };
    }

    // Next lead goes to the player who did NOT play the last card (if they have cards)
    const afterLastIdx = lastIdx === 0 ? 1 : 0;
    const nextLeadIdx =
      nextPlayers[afterLastIdx].pegHand.length > 0 ? afterLastIdx : lastIdx;
    const nextLead = nextPlayers[nextLeadIdx];

    return {
      state: {
        ...state,
        players: nextPlayers,
        currentPlayerIndex: nextLeadIdx,
        pegCount: 0,
        pegSequence: [],
        goPassed: [false, false],
        lastPegPlayerIndex: null,
        turnCount: nextTurnCount,
        lastBanner: `➡️ GO! ${lastPlayer.name.toUpperCase()} +1đ`,
        statusText: `Go! ${lastPlayer.name} +1đ. Reset về 0 — lượt ${nextLead.name} mở chuỗi mới.`,
        logs: nextLogs,
      },
    };
  }

  // 3. STAGE 3: NEXT_ROUND (after inspecting Show summary)
  if (action.type === 'NEXT_ROUND') {
    if (state.stage !== 'show') {
      return { state, error: 'Chưa kết thúc vòng chấm điểm.' };
    }
    const nextDealerIndex = state.dealerIndex === 0 ? 1 : 0;
    const freshRound = dealRoundState(
      state.players,
      state.round + 1,
      nextDealerIndex,
      state.targetScore,
      state.turnCount + 1,
      state.logs,
      rng,
    );
    return { state: freshRound };
  }

  return { state, error: 'Hành động không hợp lệ.' };
}
