import {
  DEFAULT_SPADES_SETTINGS,
  SPADES_NIL_BONUS,
  SPADES_RANK_LABELS,
  SPADES_SUIT_SYMBOLS,
  type GameLogEntry,
  type RngProvider,
  type SpadesAction,
  type SpadesActionResult,
  type SpadesCard,
  type SpadesCompletedTrick,
  type SpadesCreatePlayerInput,
  type SpadesHandScoreEntry,
  type SpadesPhase,
  type SpadesPlayer,
  type SpadesRank,
  type SpadesSettings,
  type SpadesState,
  type SpadesSuit,
  type SpadesTrickPlay,
} from './types.js';

const MAX_LOGS = 40;
const PLAYER_COLORS: readonly string[] = ['#FBBF24', '#38BDF8', '#F472B6', '#34D399'];

export type SpadesRng = RngProvider | (() => number);

export const defaultSpadesRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function nextFloat(rng?: SpadesRng): number {
  if (typeof rng === 'function') return rng();
  if (rng && typeof rng.nextFloat === 'function') return rng.nextFloat();
  return Math.random();
}

export function makeSpadesCardId(suit: SpadesSuit, rank: SpadesRank): string {
  return `${suit}-${rank}`;
}

export function formatSpadesCard(card: SpadesCard): string {
  return `${SPADES_RANK_LABELS[card.rank]}${SPADES_SUIT_SYMBOLS[card.suit]}`;
}

export function sortSpadesHand(cards: readonly SpadesCard[]): SpadesCard[] {
  return [...cards].sort((a, b) => {
    if (a.suit !== b.suit) return a.suit - b.suit;
    return a.rank - b.rank;
  });
}

/**
 * Balanced deck builder for 2–4 players:
 * - 2P: 24-card high deck (9..A x 4 suits = 12 cards each, 12 tricks)
 * - 3P: 51-card deck (minus 2♣ = 17 cards each, 17 tricks)
 * - 4P: classic 52-card deck (2..A x 4 suits = 13 cards each, 13 tricks)
 */
export function buildSpadesDeck(playerCount: number): SpadesCard[] {
  const deck: SpadesCard[] = [];
  const minRank = playerCount === 2 ? 9 : 2;
  const suits: readonly SpadesSuit[] = [0, 1, 2, 3];

  for (let s = 0; s < suits.length; s += 1) {
    const suit = suits[s];
    for (let r = minRank; r <= 14; r += 1) {
      if (playerCount === 3 && suit === 0 && r === 2) continue;
      const rank = r as SpadesRank;
      deck.push({ id: makeSpadesCardId(suit, rank), suit, rank });
    }
  }
  return deck;
}

function shuffleCards(cards: SpadesCard[], rng: SpadesRng): SpadesCard[] {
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

/**
 * Computes exact legal card IDs enforcing:
 * 1. Strict follow-suit when following a lead card
 * 2. Cannot lead Spades (suit 3) until `spadesBroken` unless holding ONLY Spades
 */
export function getLegalSpadesCardIds(
  hand: readonly SpadesCard[],
  currentTrick: readonly SpadesTrickPlay[],
  spadesBroken: boolean
): string[] {
  if (hand.length === 0) return [];

  if (currentTrick.length === 0) {
    if (spadesBroken) return hand.map((c) => c.id);
    const nonSpades = hand.filter((c) => c.suit !== 3);
    return nonSpades.length > 0 ? nonSpades.map((c) => c.id) : hand.map((c) => c.id);
  }

  const leadSuit = currentTrick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);
  if (sameSuit.length > 0) {
    return sameSuit.map((c) => c.id);
  }
  return hand.map((c) => c.id);
}

/**
 * Resolves trick winner: Spades (suit 3) ALWAYS trump all other suits;
 * otherwise highest rank of `leadSuit` wins.
 */
export function resolveSpadesTrickWinner(
  trick: readonly SpadesTrickPlay[]
): { winnerId: string; winningCard: SpadesCard; wasTrumpCut: boolean } {
  const leadSuit = trick[0].card.suit;
  let winner = trick[0];

  for (let i = 1; i < trick.length; i += 1) {
    const play = trick[i];
    const wCard = winner.card;
    const pCard = play.card;

    if (pCard.suit === 3 && wCard.suit !== 3) {
      winner = play;
    } else if (pCard.suit === wCard.suit && pCard.rank > wCard.rank) {
      winner = play;
    }
  }

  const wasTrumpCut = leadSuit !== 3 && winner.card.suit === 3;
  return {
    winnerId: winner.playerId,
    winningCard: winner.card,
    wasTrumpCut,
  };
}

export function calculateSpadesHandDelta(
  bid: number,
  tricksWon: number
): { delta: number; outcome: SpadesHandScoreEntry['outcome'] } {
  if (bid === 0) {
    if (tricksWon === 0) {
      return { delta: SPADES_NIL_BONUS, outcome: 'nil_success' };
    }
    return { delta: -SPADES_NIL_BONUS, outcome: 'nil_fail' };
  }
  if (tricksWon >= bid) {
    return {
      delta: bid * 10 + (tricksWon - bid),
      outcome: 'bid_made',
    };
  }
  return {
    delta: -bid * 10,
    outcome: 'bid_set',
  };
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `spades-${timestamp}-${Math.floor(Math.random() * 100000)}`,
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

function syncScores(players: SpadesPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) out[p.id] = p.score;
  return out;
}

function dealHandsForPlayers(
  basePlayers: readonly SpadesPlayer[],
  rng: SpadesRng
): { players: SpadesPlayer[]; tricksPerHand: number } {
  const count = basePlayers.length;
  const deck = shuffleCards(buildSpadesDeck(count), rng);
  const perPlayer = Math.floor(deck.length / count);

  const players: SpadesPlayer[] = basePlayers.map((p, idx) => ({
    ...p,
    hand: sortSpadesHand(deck.slice(idx * perPlayer, (idx + 1) * perPlayer)),
    bid: null,
    tricksWon: 0,
  }));

  return { players, tricksPerHand: perPlayer };
}

function normalizePlayers(inputs: SpadesCreatePlayerInput[]): SpadesPlayer[] {
  const clamped = inputs.slice(0, 4);
  while (clamped.length < 2) {
    const idx = clamped.length;
    clamped.push({
      id: `spades-bot-${idx + 1}`,
      name: idx === 0 ? 'Bé Gấu' : 'Bot Đấu Bích',
      avatarId: idx === 0 ? 'peach' : 'bunny',
      isBot: idx === 1,
    });
  }

  return clamped.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    hand: [],
    bid: null,
    tricksWon: 0,
    totalTricksWon: 0,
    score: 0,
  }));
}

export function createInitialSpadesState(
  playerInputs: SpadesCreatePlayerInput[],
  settings?: Partial<SpadesSettings>,
  rng: SpadesRng = defaultSpadesRng
): SpadesState {
  const resolvedSettings: SpadesSettings = {
    targetScore:
      typeof settings?.targetScore === 'number' && settings.targetScore > 0
        ? settings.targetScore
        : DEFAULT_SPADES_SETTINGS.targetScore,
    maxHands:
      typeof settings?.maxHands === 'number' && settings.maxHands >= 1
        ? settings.maxHands
        : DEFAULT_SPADES_SETTINGS.maxHands,
  };

  const basePlayers = normalizePlayers(playerInputs);
  const { players, tricksPerHand } = dealHandsForPlayers(basePlayers, rng);
  const matchWins: Record<string, number> = {};
  for (const p of players) matchWins[p.id] = 0;

  const ts = Date.now();
  const statusText = `♠️ Ván 1 — ${players[0].name} chọn số vòng Đấu Thầu (0 = NIL +50đ)!`;

  return {
    phase: 'bidding',
    settings: resolvedSettings,
    players,
    scores: syncScores(players),
    matchWins,
    roundNumber: 1,
    handNumber: 1,
    handStarterIndex: 0,
    tricksPerHand,
    trickNumber: 1,
    currentPlayerIndex: 0,
    spadesBroken: false,
    currentTrick: [],
    lastCompletedTrick: null,
    lastHandSummary: null,
    lastCallout: null,
    lastActorId: null,
    lastEventSeq: 0,
    winnerId: null,
    winReason: null,
    statusText,
    logs: [makeLog(statusText, '♠️', ts, players[0].id)],
    updatedAt: ts,
  };
}

export function applySpadesAction(
  state: SpadesState,
  action: SpadesAction,
  rng: SpadesRng = defaultSpadesRng
): SpadesActionResult {
  const ts = Date.now();

  switch (action.type) {
    case 'SUBMIT_BID': {
      if (state.phase !== 'bidding') {
        return { ok: false, state, error: 'Hiện không ở giai đoạn Đấu Thầu!' };
      }
      const activeIdx = state.currentPlayerIndex;
      const active = state.players[activeIdx];
      if (!active || active.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt bạn đấu thầu!' };
      }
      if (
        !Number.isInteger(action.bid) ||
        action.bid < 0 ||
        action.bid > state.tricksPerHand
      ) {
        return {
          ok: false,
          state,
          error: `Số vòng thầu phải từ 0 (NIL) đến ${state.tricksPerHand}!`,
        };
      }

      const nextPlayers = state.players.map((p, idx) =>
        idx === activeIdx ? { ...p, bid: action.bid } : p
      );

      const allBid = nextPlayers.every((p) => p.bid !== null);
      const bidLabel = action.bid === 0 ? '🔥 NIL (0 vòng)' : `${action.bid} vòng`;

      if (allBid) {
        const leader = nextPlayers[state.handStarterIndex];
        const statusText = `♠️ ${active.name} thầu ${bidLabel} · Bắt đầu đánh! Lượt ${leader.name} ra bài!`;
        return {
          ok: true,
          state: {
            ...state,
            phase: 'playing',
            players: nextPlayers,
            currentPlayerIndex: state.handStarterIndex,
            trickNumber: 1,
            spadesBroken: false,
            currentTrick: [],
            lastCallout: null,
            lastActorId: active.id,
            lastEventSeq: state.lastEventSeq + 1,
            statusText,
            logs: appendLog(state.logs, makeLog(statusText, '♠️', ts, active.id)),
            updatedAt: ts,
          },
        };
      }

      const nextIdx = (activeIdx + 1) % nextPlayers.length;
      const nextP = nextPlayers[nextIdx];
      const statusText = `🎯 ${active.name} thầu ${bidLabel} · Tới lượt ${nextP.name} chọn thầu!`;

      return {
        ok: true,
        state: {
          ...state,
          players: nextPlayers,
          currentPlayerIndex: nextIdx,
          lastCallout: null,
          lastActorId: active.id,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '🎯', ts, active.id)),
          updatedAt: ts,
        },
      };
    }

    case 'PLAY_CARD': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Hiện không ở giai đoạn đánh bài!' };
      }
      const activeIdx = state.currentPlayerIndex;
      const active = state.players[activeIdx];
      if (!active || active.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      const legalIds = getLegalSpadesCardIds(
        active.hand,
        state.currentTrick,
        state.spadesBroken
      );
      if (!legalIds.includes(action.cardId)) {
        const isLeading = state.currentTrick.length === 0;
        return {
          ok: false,
          state,
          error: isLeading
            ? 'Chất Bích ♠ chưa được mở — hãy ra chất khác trước!'
            : `Phải đánh theo chất ${SPADES_SUIT_SYMBOLS[state.currentTrick[0].card.suit]} đang mở vòng!`,
        };
      }

      const card = active.hand.find((c) => c.id === action.cardId)!;
      const nextHand = active.hand.filter((c) => c.id !== action.cardId);
      const nextTrick: SpadesTrickPlay[] = [
        ...state.currentTrick,
        { playerId: active.id, card },
      ];
      const nextSpadesBroken = state.spadesBroken || card.suit === 3;

      let nextPlayers = state.players.map((p, idx) =>
        idx === activeIdx ? { ...p, hand: nextHand } : p
      );

      // Trick still in progress -> pass to next player
      if (nextTrick.length < nextPlayers.length) {
        const nextIdx = (activeIdx + 1) % nextPlayers.length;
        const nextP = nextPlayers[nextIdx];
        const statusText = `🃏 ${active.name} đánh ${formatSpadesCard(card)} · Lượt ${nextP.name}`;
        return {
          ok: true,
          state: {
            ...state,
            players: nextPlayers,
            currentPlayerIndex: nextIdx,
            spadesBroken: nextSpadesBroken,
            currentTrick: nextTrick,
            lastCallout: null,
            lastActorId: active.id,
            lastEventSeq: state.lastEventSeq + 1,
            statusText,
            logs: appendLog(state.logs, makeLog(statusText, '🃏', ts, active.id)),
            updatedAt: ts,
          },
        };
      }

      // Trick complete -> resolve winner!
      const resolved = resolveSpadesTrickWinner(nextTrick);
      const winnerIdx = nextPlayers.findIndex((p) => p.id === resolved.winnerId);
      nextPlayers = nextPlayers.map((p, idx) =>
        idx === winnerIdx
          ? { ...p, tricksWon: p.tricksWon + 1, totalTricksWon: p.totalTricksWon + 1 }
          : p
      );

      const completedTrick: SpadesCompletedTrick = {
        trickNumber: state.trickNumber,
        plays: nextTrick,
        winnerId: resolved.winnerId,
        winningCard: resolved.winningCard,
        wasTrumpCut: resolved.wasTrumpCut,
      };
      const trickWinner = nextPlayers[winnerIdx];
      const allHandsEmpty = nextPlayers.every((p) => p.hand.length === 0);

      if (!allHandsEmpty) {
        const statusText = resolved.wasTrumpCut
          ? `♠️ ${trickWinner.name} CHẶT BÍCH bằng ${formatSpadesCard(resolved.winningCard)} ăn vòng ${state.trickNumber}!`
          : `✨ ${trickWinner.name} ăn vòng ${state.trickNumber} (${formatSpadesCard(resolved.winningCard)})!`;
        return {
          ok: true,
          state: {
            ...state,
            players: nextPlayers,
            currentPlayerIndex: winnerIdx,
            trickNumber: state.trickNumber + 1,
            spadesBroken: nextSpadesBroken,
            currentTrick: [],
            lastCompletedTrick: completedTrick,
            lastCallout: resolved.wasTrumpCut ? 'trump_cut' : null,
            lastActorId: active.id,
            lastEventSeq: state.lastEventSeq + 1,
            statusText,
            logs: appendLog(
              state.logs,
              makeLog(statusText, resolved.wasTrumpCut ? '♠️' : '✨', ts, trickWinner.id)
            ),
            updatedAt: ts,
          },
        };
      }

      // Hand complete -> score all bids (including NIL ±50!)
      const summary: SpadesHandScoreEntry[] = [];
      let callout: SpadesState['lastCallout'] = resolved.wasTrumpCut ? 'trump_cut' : null;

      nextPlayers = nextPlayers.map((p) => {
        const bid = p.bid ?? 0;
        const { delta, outcome } = calculateSpadesHandDelta(bid, p.tricksWon);
        const newTotal = p.score + delta;
        if (outcome === 'nil_success') callout = 'nil_success';
        else if (outcome === 'nil_fail' && callout !== 'nil_success') callout = 'nil_fail';

        summary.push({
          playerId: p.id,
          bid,
          tricksWon: p.tricksWon,
          delta,
          newTotal,
          outcome,
        });
        return { ...p, score: newTotal };
      });

      const reachedTarget = nextPlayers.some((p) => p.score >= state.settings.targetScore);
      const reachedMaxHands = state.handNumber >= state.settings.maxHands;
      const isMatchOver = reachedTarget || reachedMaxHands;

      let nextPhase: SpadesPhase = isMatchOver ? 'game_over' : 'hand_over';
      let winnerId: string | null = null;
      let winReason: string | null = null;
      const nextMatchWins = { ...state.matchWins };
      let statusText = '';

      if (isMatchOver) {
        const ranked = [...nextPlayers].sort(
          (a, b) => b.score - a.score || b.totalTricksWon - a.totalTricksWon
        );
        const isTie =
          ranked.length >= 2 &&
          ranked[0].score === ranked[1].score &&
          ranked[0].totalTricksWon === ranked[1].totalTricksWon;

        if (isTie) {
          winnerId = null;
          winReason = `Kết thúc ${state.handNumber} ván — Hòa xuất sắc ${ranked[0].score}đ!`;
          statusText = `🤝 ${winReason}`;
        } else {
          winnerId = ranked[0].id;
          nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
          winReason = `${ranked[0].name} vô địch Đấu Thầu Bích với ${ranked[0].score}đ!`;
          statusText = `🏆 ${winReason}`;
        }
      } else {
        statusText = `📋 Hết ván ${state.handNumber}/${state.settings.maxHands} — Xem điểm thầu & chia ván tiếp!`;
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          matchWins: nextMatchWins,
          spadesBroken: nextSpadesBroken,
          currentTrick: [],
          lastCompletedTrick: completedTrick,
          lastHandSummary: summary,
          lastCallout: callout,
          lastActorId: active.id,
          lastEventSeq: state.lastEventSeq + 1,
          winnerId,
          winReason,
          statusText,
          logs: appendLog(
            state.logs,
            makeLog(statusText, isMatchOver ? '🏆' : '📋', ts, winnerId ?? undefined)
          ),
          updatedAt: ts,
        },
      };
    }

    case 'NEXT_HAND': {
      if (state.phase !== 'hand_over') {
        return { ok: false, state, error: 'Chưa kết thúc ván hiện tại!' };
      }
      const nextHandNum = state.handNumber + 1;
      const nextStarter = (state.handStarterIndex + 1) % state.players.length;
      const { players, tricksPerHand } = dealHandsForPlayers(state.players, rng);
      const statusText = `♠️ Ván ${nextHandNum}/${state.settings.maxHands} — ${players[nextStarter].name} đấu thầu trước!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'bidding',
          players,
          handNumber: nextHandNum,
          handStarterIndex: nextStarter,
          tricksPerHand,
          trickNumber: 1,
          currentPlayerIndex: nextStarter,
          spadesBroken: false,
          currentTrick: [],
          lastCompletedTrick: null,
          lastHandSummary: null,
          lastCallout: null,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '♠️', ts, players[nextStarter].id)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextRound = state.roundNumber + 1;
      const nextStarter = (nextRound - 1) % state.players.length;
      const resetPlayers = state.players.map((p) => ({
        ...p,
        score: 0,
        totalTricksWon: 0,
      }));
      const { players, tricksPerHand } = dealHandsForPlayers(resetPlayers, rng);
      const statusText = `♠️ Trận ${nextRound} — ${players[nextStarter].name} đấu thầu trước!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'bidding',
          players,
          scores: syncScores(players),
          roundNumber: nextRound,
          handNumber: 1,
          handStarterIndex: nextStarter,
          tricksPerHand,
          trickNumber: 1,
          currentPlayerIndex: nextStarter,
          spadesBroken: false,
          currentTrick: [],
          lastCompletedTrick: null,
          lastHandSummary: null,
          lastCallout: null,
          lastActorId: null,
          lastEventSeq: state.lastEventSeq + 1,
          winnerId: null,
          winReason: null,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '♠️', ts, players[nextStarter].id)),
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động Đấu Thầu Bích không hợp lệ.' };
  }
}
