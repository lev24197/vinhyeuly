import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_HEARTS_SETTINGS,
  HEARTS_RANK_LABELS,
  HEARTS_SUIT_SYMBOLS,
  type HeartsAction,
  type HeartsActionResult,
  type HeartsCard,
  type HeartsCompletedTrick,
  type HeartsPlayer,
  type HeartsRank,
  type HeartsSettings,
  type HeartsState,
  type HeartsSuit,
} from './types.js';

const PLAYER_COLORS = ['#fb7185', '#38bdf8', '#fbbf24', '#a78bfa'];

const RANKS_2P: readonly HeartsRank[] = [9, 10, 11, 12, 13, 14] as const;
const RANKS_FULL: readonly HeartsRank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
const ALL_SUITS: readonly HeartsSuit[] = [0, 1, 2, 3] as const;

export function makeHeartsCardId(rank: HeartsRank, suit: HeartsSuit): string {
  return `${rank}_${suit}`;
}

export function formatHeartsCard(card: HeartsCard): string {
  return `${HEARTS_RANK_LABELS[card.rank]}${HEARTS_SUIT_SYMBOLS[card.suit]}`;
}

export function isHeartsQueenOfSpades(card: HeartsCard): boolean {
  return card.suit === 2 && card.rank === 12;
}

export function getHeartsCardPenalty(card: HeartsCard, playerCount: number): number {
  if (card.suit === 3) return 1;
  if (isHeartsQueenOfSpades(card)) return playerCount === 2 ? 10 : 13;
  return 0;
}

export function getHeartsTotalHandPenalty(playerCount: number): number {
  return playerCount === 2 ? 16 : 26;
}

export function sortHeartsHand(cards: readonly HeartsCard[]): HeartsCard[] {
  return [...cards].sort((a, b) => {
    if (a.suit !== b.suit) return a.suit - b.suit;
    return a.rank - b.rank;
  });
}

/**
 * Builds the balanced Hearts deck:
 * - 2P: 9..A × 4 suits = 24 cards (12 tricks, 6♥ + Q♠=10 -> 16 total penalty!)
 * - 3P: 52 cards minus 2♦ = 51 cards (17 tricks, 13♥ + Q♠=13 -> 26 total penalty!)
 * - 4P: Full 52 cards (13 tricks, 13♥ + Q♠=13 -> 26 total penalty!)
 */
export function buildHeartsDeck(playerCount: number): HeartsCard[] {
  const ranks = playerCount === 2 ? RANKS_2P : RANKS_FULL;
  const deck: HeartsCard[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of ranks) {
      if (playerCount === 3 && suit === 1 && rank === 2) continue; // drop 2♦ for 51-card 3P deal
      deck.push({ id: makeHeartsCardId(rank, suit), suit, rank });
    }
  }
  return deck;
}

function shuffleCards(cards: HeartsCard[], rng: RngProvider): HeartsCard[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.nextFloat() * (i + 1)) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function getOpeningClubCardId(playerCount: number): string {
  return makeHeartsCardId(playerCount === 2 ? 9 : 2, 0); // 9♣ in 2P, 2♣ in 3P/4P
}

export function getHeartsPlayer(
  state: HeartsState,
  playerId: string,
): HeartsPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getHeartsCurrentPlayer(state: HeartsState): HeartsPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

/**
 * Exact legal card validator enforcing:
 * 1. Opening trick lead must include opening lowest club (`9♣` in 2P, `2♣` in 3P/4P) if held.
 * 2. Follow lead suit strictly whenever holding cards of `leadSuit`.
 * 3. Cannot lead `♥` while `!heartsBroken` unless hand contains ONLY `♥`.
 * 4. On Trick 1 when void in lead suit, cannot dump penalty cards (`♥` or `Q♠`) if holding non-penalty cards.
 */
export function getLegalHeartsCardIds(state: HeartsState, playerId: string): string[] {
  if (state.phase !== 'playing') return [];
  const active = getHeartsCurrentPlayer(state);
  if (!active || active.id !== playerId || active.hand.length === 0) return [];

  const hand = active.hand;
  const playerCount = state.players.length;

  // Following an existing trick
  if (state.currentTrick.length > 0) {
    const leadSuit = state.currentTrick[0].card.suit;
    const matchingSuit = hand.filter((c) => c.suit === leadSuit);
    if (matchingSuit.length > 0) {
      return matchingSuit.map((c) => c.id);
    }

    // Void in lead suit: on Trick 1 avoid dumping penalty cards if any safe card exists
    if (state.tricksPlayed === 0) {
      const safeCards = hand.filter((c) => getHeartsCardPenalty(c, playerCount) === 0);
      if (safeCards.length > 0) {
        return safeCards.map((c) => c.id);
      }
    }
    return hand.map((c) => c.id);
  }

  // Leading a new trick
  if (state.tricksPlayed === 0) {
    const openingId = getOpeningClubCardId(playerCount);
    if (hand.some((c) => c.id === openingId)) {
      return [openingId];
    }
  }

  if (!state.heartsBroken) {
    const nonHearts = hand.filter((c) => c.suit !== 3);
    if (nonHearts.length > 0) {
      return nonHearts.map((c) => c.id);
    }
  }

  return hand.map((c) => c.id);
}

function makeScoresRecord(players: readonly HeartsPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.totalPenalty;
  }
  return scores;
}

function appendLog(
  logs: readonly GameLogEntry[],
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string,
): GameLogEntry[] {
  const now = rng.now();
  const entry: GameLogEntry = {
    id: `hearts-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [entry, ...logs].slice(0, 45);
}

function dealFreshHand(
  basePlayers: readonly HeartsPlayer[],
  rng: RngProvider,
): { players: HeartsPlayer[]; starterIndex: number; tricksPerHand: number } {
  const count = basePlayers.length;
  const deck = shuffleCards(buildHeartsDeck(count), rng);
  const perPlayer = Math.floor(deck.length / count);
  const openingId = getOpeningClubCardId(count);
  let starterIndex = 0;

  const dealtPlayers: HeartsPlayer[] = basePlayers.map((p, idx) => {
    const slice = sortHeartsHand(deck.slice(idx * perPlayer, (idx + 1) * perPlayer));
    if (slice.some((c) => c.id === openingId)) {
      starterIndex = idx;
    }
    return {
      ...p,
      hand: slice,
      handPenalty: 0,
      tricksWon: 0,
    };
  });

  return { players: dealtPlayers, starterIndex, tricksPerHand: perPlayer };
}

export function createInitialHeartsState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<HeartsSettings>,
  rng: RngProvider = defaultRng,
): HeartsState {
  const settings: HeartsSettings = { ...DEFAULT_HEARTS_SETTINGS, ...settingsInput };
  const clampedInputs = playersInput.slice(0, 4);
  const count = Math.max(2, clampedInputs.length);
  const targetPenalty = settings.targetPenalty ?? (count === 2 ? 24 : 50);
  const maxHands = settings.maxHands ?? 4;

  const seedPlayers: HeartsPlayer[] = clampedInputs.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    hand: [],
    handPenalty: 0,
    totalPenalty: 0,
    tricksWon: 0,
    shotMoonCount: 0,
    wins: 0,
  }));

  const { players, starterIndex, tricksPerHand } = dealFreshHand(seedPlayers, rng);
  const starter = players[starterIndex] ?? players[0];

  return {
    phase: 'playing',
    settings,
    targetPenalty,
    maxHands,
    handNumber: 1,
    tricksPerHand,
    tricksPlayed: 0,
    heartsBroken: false,
    queenOfSpadesPlayed: false,
    players,
    currentPlayerIndex: starterIndex,
    currentTrick: [],
    lastCompletedTrick: null,
    lastMoonShooterId: null,
    scores: makeScoresRecord(players),
    lastBanner: null,
    winnerId: null,
    statusText: starter
      ? `Ván 1: ${starter.name} mở bài (${count === 2 ? '9♣' : '2♣'}) — Tránh Cơ ♥ & Đầm Bích Q♠!`
      : 'Khai cuộc Bắt Tim Tránh Q♠!',
    logs: appendLog(
      [],
      '♥️',
      `Bắt đầu Bắt Tim Tránh Q♠ (${count} người · ${tricksPerHand} lượt · Mốc phạt ${targetPenalty}đ)!`,
      rng,
    ),
    updatedAt: rng.now(),
  };
}

export function applyHeartsAction(
  state: HeartsState,
  action: HeartsAction,
  rng: RngProvider = defaultRng,
): HeartsActionResult {
  const actor = getHeartsPlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'REMATCH') {
    const resetBase = state.players.map((p) => ({
      ...p,
      totalPenalty: 0,
      handPenalty: 0,
      tricksWon: 0,
      shotMoonCount: 0,
    }));
    const { players, starterIndex, tricksPerHand } = dealFreshHand(resetBase, rng);
    const starter = players[starterIndex] ?? players[0];
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        handNumber: 1,
        tricksPerHand,
        tricksPlayed: 0,
        heartsBroken: false,
        queenOfSpadesPlayed: false,
        players,
        currentPlayerIndex: starterIndex,
        currentTrick: [],
        lastCompletedTrick: null,
        lastMoonShooterId: null,
        scores: makeScoresRecord(players),
        lastBanner: '♥️ CHIA VÁN MỚI!',
        winnerId: null,
        statusText: starter ? `Ván mới! ${starter.name} mở bài!` : 'Ván mới bắt đầu!',
        logs: appendLog(state.logs, '🔥', `${actor.name} bắt đầu ván Bắt Tim mới!`, rng, actor.id),
        updatedAt: rng.now(),
      },
    };
  }

  if (action.type === 'NEXT_HAND') {
    if (state.phase !== 'hand_over') {
      return { state, ok: false, error: 'Chưa kết thúc ván hiện tại.' };
    }
    const { players, starterIndex, tricksPerHand } = dealFreshHand(state.players, rng);
    const starter = players[starterIndex] ?? players[0];
    const nextHandNum = state.handNumber + 1;
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        handNumber: nextHandNum,
        tricksPerHand,
        tricksPlayed: 0,
        heartsBroken: false,
        queenOfSpadesPlayed: false,
        players,
        currentPlayerIndex: starterIndex,
        currentTrick: [],
        lastCompletedTrick: null,
        lastMoonShooterId: null,
        scores: makeScoresRecord(players),
        lastBanner: `🃏 VÁN ${nextHandNum}!`,
        statusText: starter ? `Ván ${nextHandNum}: ${starter.name} mở bài!` : `Bắt đầu ván ${nextHandNum}!`,
        logs: appendLog(state.logs, '🃏', `Chia bài Ván ${nextHandNum}!`, rng),
        updatedAt: rng.now(),
      },
    };
  }

  // PLAY_CARD
  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván bài đang tạm dừng hoặc đã kết thúc.' };
  }

  const active = getHeartsCurrentPlayer(state);
  if (!active || active.id !== actor.id) {
    return { state, ok: false, error: 'Chưa tới lượt đánh của bạn.' };
  }

  const legalIds = getLegalHeartsCardIds(state, actor.id);
  if (!legalIds.includes(action.cardId)) {
    return { state, ok: false, error: 'Lá bài này không hợp lệ (cần theo chất hoặc Cơ chưa mở).' };
  }

  const playedCard = actor.hand.find((c) => c.id === action.cardId);
  if (!playedCard) {
    return { state, ok: false, error: 'Không tìm thấy lá bài trên tay.' };
  }

  const nextTrick = [...state.currentTrick, { playerId: actor.id, card: playedCard }];
  const heartsBroken = state.heartsBroken || playedCard.suit === 3;
  const queenOfSpadesPlayed = state.queenOfSpadesPlayed || isHeartsQueenOfSpades(playedCard);

  const playersAfterPlay = state.players.map((p) =>
    p.id === actor.id
      ? { ...p, hand: p.hand.filter((c) => c.id !== playedCard.id) }
      : p,
  );

  // If trick is still in progress, advance clockwise to next player
  if (nextTrick.length < state.players.length) {
    const nextIdx = (state.currentPlayerIndex + 1) % state.players.length;
    const nextPlayer = playersAfterPlay[nextIdx];
    const brokeNow = !state.heartsBroken && heartsBroken;

    return {
      ok: true,
      state: {
        ...state,
        heartsBroken,
        queenOfSpadesPlayed,
        players: playersAfterPlay,
        currentPlayerIndex: nextIdx,
        currentTrick: nextTrick,
        lastBanner: brokeNow ? '💔 CƠ ĐÃ MỞ!' : null,
        statusText: `${actor.name} đánh ${formatHeartsCard(playedCard)} · Lượt ${nextPlayer.name}`,
        updatedAt: rng.now(),
      },
    };
  }

  // Resolve completed trick!
  const leadSuit = nextTrick[0].card.suit;
  let winningPlay = nextTrick[0];
  let trickPenalty = 0;
  let hadQueenOfSpades = false;

  for (const play of nextTrick) {
    if (play.card.suit === leadSuit && play.card.rank > winningPlay.card.rank) {
      winningPlay = play;
    }
    trickPenalty += getHeartsCardPenalty(play.card, state.players.length);
    if (isHeartsQueenOfSpades(play.card)) hadQueenOfSpades = true;
  }

  const winnerIndex = playersAfterPlay.findIndex((p) => p.id === winningPlay.playerId);
  const trickWinner = playersAfterPlay[winnerIndex] ?? playersAfterPlay[0];
  const nextTricksPlayed = state.tricksPlayed + 1;

  const completedTrick: HeartsCompletedTrick = {
    trickNumber: nextTricksPlayed,
    plays: nextTrick,
    winnerId: trickWinner.id,
    penaltyPoints: trickPenalty,
    hadQueenOfSpades,
  };

  let playersAfterTrick = playersAfterPlay.map((p) =>
    p.id === trickWinner.id
      ? {
          ...p,
          handPenalty: p.handPenalty + trickPenalty,
          tricksWon: p.tricksWon + 1,
        }
      : p,
  );

  const handComplete = nextTricksPlayed >= state.tricksPerHand;
  let banner: string | null = null;
  if (hadQueenOfSpades) {
    banner = `👑 ${trickWinner.name.toUpperCase()} DÍNH ĐẦM BÍCH Q♠!`;
  } else if (trickPenalty >= 2) {
    banner = `💔 ${trickWinner.name} +${trickPenalty}đ phạt!`;
  }

  if (!handComplete) {
    return {
      ok: true,
      state: {
        ...state,
        heartsBroken,
        queenOfSpadesPlayed,
        tricksPlayed: nextTricksPlayed,
        players: playersAfterTrick,
        currentPlayerIndex: winnerIndex,
        currentTrick: [],
        lastCompletedTrick: completedTrick,
        lastBanner: banner,
        statusText: `${trickWinner.name} ăn vòng (${formatHeartsCard(winningPlay.card)})${trickPenalty > 0 ? ` +${trickPenalty}đ phạt` : ''} · Tiếp tục mở bài!`,
        logs: appendLog(
          state.logs,
          hadQueenOfSpades ? '👑' : trickPenalty > 0 ? '💔' : '🃏',
          `${trickWinner.name} ăn lượt ${nextTricksPlayed}${trickPenalty > 0 ? ` (+${trickPenalty}đ phạt)` : ''}.`,
          rng,
          trickWinner.id,
        ),
        updatedAt: rng.now(),
      },
    };
  }

  // Hand completed! Check 🌙 Shoot the Moon (Bắn Trăng!)
  const totalHandPenalty = getHeartsTotalHandPenalty(state.players.length);
  const moonShooter = playersAfterTrick.find((p) => p.handPenalty === totalHandPenalty) ?? null;

  playersAfterTrick = playersAfterTrick.map((p) => {
    if (moonShooter) {
      if (p.id === moonShooter.id) {
        return {
          ...p,
          shotMoonCount: p.shotMoonCount + 1,
        };
      }
      return {
        ...p,
        totalPenalty: p.totalPenalty + totalHandPenalty,
      };
    }
    return {
      ...p,
      totalPenalty: p.totalPenalty + p.handPenalty,
    };
  });

  if (moonShooter) {
    banner = '🌙 BẮN TRĂNG HUYỀN THOẠI!';
  }

  const someoneReachedTarget = playersAfterTrick.some(
    (p) => p.totalPenalty >= state.targetPenalty,
  );
  const reachedMaxHands = state.handNumber >= state.maxHands;
  const matchOver = someoneReachedTarget || reachedMaxHands;

  if (!matchOver) {
    return {
      ok: true,
      state: {
        ...state,
        phase: 'hand_over',
        heartsBroken,
        queenOfSpadesPlayed,
        tricksPlayed: nextTricksPlayed,
        players: playersAfterTrick,
        currentPlayerIndex: winnerIndex,
        currentTrick: [],
        lastCompletedTrick: completedTrick,
        lastMoonShooterId: moonShooter?.id ?? null,
        scores: makeScoresRecord(playersAfterTrick),
        lastBanner: banner ?? `✨ Hết Ván ${state.handNumber}!`,
        statusText: moonShooter
          ? `🌙 ${moonShooter.name} BẮN TRĂNG! Đối thủ nhận +${totalHandPenalty}đ phạt!`
          : `Hết Ván ${state.handNumber}! Nhấn Chia Ván Tiếp để tiếp tục!`,
        logs: appendLog(
          state.logs,
          moonShooter ? '🌙' : '✨',
          moonShooter
            ? `${moonShooter.name} BẮN TRĂNG thành công! Toàn bộ đối thủ +${totalHandPenalty}đ phạt!`
            : `Kết thúc Ván ${state.handNumber}.`,
          rng,
          moonShooter?.id,
        ),
        updatedAt: rng.now(),
      },
    };
  }

  // Match over: LOWEST totalPenalty wins in Hearts!
  const sortedByLowest = [...playersAfterTrick].sort((a, b) => {
    if (a.totalPenalty !== b.totalPenalty) return a.totalPenalty - b.totalPenalty;
    return b.shotMoonCount - a.shotMoonCount;
  });
  const matchWinner = sortedByLowest[0];
  const finalPlayers = playersAfterTrick.map((p) => ({
    ...p,
    wins: p.id === matchWinner.id ? p.wins + 1 : p.wins,
  }));

  return {
    ok: true,
    state: {
      ...state,
      phase: 'game_over',
      heartsBroken,
      queenOfSpadesPlayed,
      tricksPlayed: nextTricksPlayed,
      players: finalPlayers,
      currentPlayerIndex: winnerIndex,
      currentTrick: [],
      lastCompletedTrick: completedTrick,
      lastMoonShooterId: moonShooter?.id ?? null,
      scores: makeScoresRecord(finalPlayers),
      lastBanner: moonShooter
        ? '🌙 BẮN TRĂNG VÔ ĐỊCH!'
        : `👑 ${matchWinner.name.toUpperCase()} VÔ ĐỊCH!`,
      winnerId: matchWinner.id,
      statusText: `👑 ${matchWinner.name} thắng chung cuộc với ít điểm phạt nhất (${matchWinner.totalPenalty}đ)!`,
      logs: appendLog(
        state.logs,
        '👑',
        `${matchWinner.name} vô địch Bắt Tim Tránh Q♠ (${matchWinner.totalPenalty}đ phạt)!`,
        rng,
        matchWinner.id,
      ),
      updatedAt: rng.now(),
    },
  };
}
