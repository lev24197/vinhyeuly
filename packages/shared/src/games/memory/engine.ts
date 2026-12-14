import type { GameLogEntry } from '../monopoly/types.js';
import {
  DEFAULT_MEMORY_SETTINGS,
  MEMORY_CARD_SYMBOLS,
  type MemoryAction,
  type MemoryActionResult,
  type MemoryCard,
  type MemoryDifficulty,
  type MemoryPlayer,
  type MemoryPlayerInput,
  type MemoryRngProvider,
  type MemorySeenEntry,
  type MemorySettings,
  type MemoryState,
} from './types.js';

const defaultMemoryRng: MemoryRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

const MAX_SEEN_HISTORY = 16;

let memoryLogCounter = 1;

function addLog(
  state: MemoryState,
  emoji: string,
  message: string,
  rng: MemoryRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `mem_log_${rng.now()}_${memoryLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

export function getMemoryGridDimensions(difficulty: MemoryDifficulty): {
  cols: number;
  rows: number;
  pairCount: number;
  totalCards: number;
} {
  if (difficulty === 'hard') {
    return { cols: 6, rows: 5, pairCount: 15, totalCards: 30 };
  }
  return { cols: 6, rows: 4, pairCount: 12, totalCards: 24 };
}

function buildShuffledCards(
  difficulty: MemoryDifficulty,
  rng: MemoryRngProvider
): MemoryCard[] {
  const { pairCount } = getMemoryGridDimensions(difficulty);
  const pool = MEMORY_CARD_SYMBOLS.slice(0, pairCount);
  const rawPairs = [...pool, ...pool];

  for (let i = rawPairs.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [rawPairs[i], rawPairs[j]] = [rawPairs[j], rawPairs[i]];
  }

  return rawPairs.map((sym, idx) => ({
    index: idx,
    pairId: sym.pairId,
    emoji: sym.emoji,
    label: sym.label,
    bgColor: sym.bgColor,
    matchedBy: null,
  }));
}

function cloneState(state: MemoryState): MemoryState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    cards: state.cards.map((c) => ({ ...c })),
    flippedIndices: [...state.flippedIndices],
    seenHistory: state.seenHistory.map((e) => ({ ...e })),
    lastMatchedIndices: [...state.lastMatchedIndices],
    roundWins: { ...state.roundWins },
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

function recordSeen(
  history: MemorySeenEntry[],
  cardIndex: number,
  pairId: number,
  turn: number
): MemorySeenEntry[] {
  const filtered = history.filter((e) => e.cardIndex !== cardIndex);
  filtered.push({ cardIndex, pairId, turn });
  if (filtered.length > MAX_SEEN_HISTORY) {
    return filtered.slice(filtered.length - MAX_SEEN_HISTORY);
  }
  return filtered;
}

export function getMemoryPlayer(
  state: MemoryState,
  playerId: string
): MemoryPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getMemoryCurrentPlayer(state: MemoryState): MemoryPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function getMemoryPairsRemaining(state: MemoryState): number {
  const unmatched = state.cards.filter((c) => c.matchedBy === null).length;
  return Math.floor(unmatched / 2);
}

function buildRoundState(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
  }>,
  settings: MemorySettings,
  round: number,
  startingPlayerIndex: number,
  roundWins: Record<string, number>,
  existingLogs: GameLogEntry[],
  rng: MemoryRngProvider
): MemoryState {
  const { cols, rows, pairCount } = getMemoryGridDimensions(settings.difficulty);
  const cards = buildShuffledCards(settings.difficulty, rng);

  const winsCopy: Record<string, number> = { ...roundWins };
  const scores: Record<string, number> = {};
  const players: MemoryPlayer[] = basePlayers.map((p) => {
    if (winsCopy[p.id] === undefined) winsCopy[p.id] = 0;
    scores[p.id] = 0;
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
      score: 0,
      pairsMatched: 0,
      combo: 0,
      maxCombo: 0,
    };
  });

  const startIdx = startingPlayerIndex % players.length;
  const state: MemoryState = {
    phase: 'picking_first',
    settings: { ...settings },
    cols,
    rows,
    players,
    currentPlayerIndex: startIdx,
    cards,
    flippedIndices: [],
    seenHistory: [],
    round,
    turnCount: 1,
    lastBanner: null,
    lastMatchedIndices: [],
    winnerId: null,
    winReason: null,
    isDraw: false,
    roundWins: winsCopy,
    scores,
    logs: [...existingLogs],
  };

  addLog(
    state,
    '🧠',
    `Ván ${round} (${cols}×${rows} — ${pairCount} cặp) bắt đầu! ${players[startIdx].name} lật thẻ trước.`,
    rng,
    players[startIdx].id
  );

  return state;
}

export function createInitialMemoryState(
  playerInputs: MemoryPlayerInput[],
  partialSettings?: Partial<MemorySettings>,
  rng: MemoryRngProvider = defaultMemoryRng
): MemoryState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Lật Thẻ Ký Ức hỗ trợ từ 2 đến 4 người chơi.');
  }

  const settings: MemorySettings = {
    ...DEFAULT_MEMORY_SETTINGS,
    ...partialSettings,
  };

  const basePlayers = playerInputs.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
  }));

  const roundWins: Record<string, number> = {};
  for (const p of basePlayers) {
    roundWins[p.id] = 0;
  }

  return buildRoundState(basePlayers, settings, 1, 0, roundWins, [], rng);
}

export function applyMemoryAction(
  prevState: MemoryState,
  action: MemoryAction,
  rng: MemoryRngProvider = defaultMemoryRng
): MemoryActionResult {
  if (action.type === 'REMATCH') {
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }

    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
    }));

    const nextRound = prevState.round + 1;
    const nextStartIdx = (nextRound - 1) % basePlayers.length;
    const nextState = buildRoundState(
      basePlayers,
      prevState.settings,
      nextRound,
      nextStartIdx,
      prevState.roundWins,
      prevState.logs,
      rng
    );
    return { state: nextState, ok: true };
  }

  if (prevState.phase === 'game_over') {
    return {
      state: prevState,
      ok: false,
      error: 'Ván chơi đã kết thúc — hãy bấm Chơi Ván Mới!',
    };
  }

  // RESOLVE_MISMATCH can be triggered by active player or any player in the room (auto-timer safe!)
  if (action.type === 'RESOLVE_MISMATCH') {
    if (prevState.phase !== 'resolving_mismatch') {
      return {
        state: prevState,
        ok: false,
        error: 'Không có cặp thẻ sai nào cần úp lại.',
      };
    }

    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }

    const state = cloneState(prevState);
    const actor = state.players[state.currentPlayerIndex];
    actor.combo = 0;
    state.flippedIndices = [];
    state.lastMatchedIndices = [];
    state.lastBanner = null;
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    state.phase = 'picking_first';
    state.turnCount += 1;

    return { state, ok: true };
  }

  // FLIP_CARD
  if (action.type === 'FLIP_CARD') {
    if (
      prevState.phase !== 'picking_first' &&
      prevState.phase !== 'picking_second'
    ) {
      return {
        state: prevState,
        ok: false,
        error: 'Đang chờ úp lại cặp thẻ vừa lật.',
      };
    }

    const currentPlayer = prevState.players[prevState.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.id !== action.playerId) {
      return { state: prevState, ok: false, error: 'Chưa tới lượt lật thẻ của bạn.' };
    }

    const { cardIndex } = action;
    if (
      !Number.isInteger(cardIndex) ||
      cardIndex < 0 ||
      cardIndex >= prevState.cards.length
    ) {
      return { state: prevState, ok: false, error: 'Vị trí thẻ không hợp lệ.' };
    }

    const targetCard = prevState.cards[cardIndex];
    if (targetCard.matchedBy !== null) {
      return { state: prevState, ok: false, error: 'Thẻ này đã được ghép đôi rồi.' };
    }
    if (prevState.flippedIndices.includes(cardIndex)) {
      return { state: prevState, ok: false, error: 'Thẻ này đang được lật mở.' };
    }

    const state = cloneState(prevState);
    const actor = state.players[state.currentPlayerIndex];
    const card = state.cards[cardIndex];
    state.turnCount += 1;
    state.seenHistory = recordSeen(
      state.seenHistory,
      cardIndex,
      card.pairId,
      state.turnCount
    );

    if (prevState.phase === 'picking_first') {
      state.flippedIndices = [cardIndex];
      state.lastMatchedIndices = [];
      state.lastBanner = null;
      state.phase = 'picking_second';
      return { state, ok: true };
    }

    // picking_second -> check match!
    const firstIdx = state.flippedIndices[0];
    const firstCard = state.cards[firstIdx];

    if (firstCard.pairId === card.pairId) {
      // MATCH!
      const gained = 100 + actor.combo * 25;
      actor.score += gained;
      actor.pairsMatched += 1;
      actor.combo += 1;
      if (actor.combo > actor.maxCombo) {
        actor.maxCombo = actor.combo;
      }
      state.scores[actor.id] = actor.score;

      firstCard.matchedBy = actor.id;
      card.matchedBy = actor.id;
      state.flippedIndices = [];
      state.lastMatchedIndices = [firstIdx, cardIndex];

      // Remove matched cards from seenHistory so memory stays crisp
      state.seenHistory = state.seenHistory.filter(
        (e) => e.cardIndex !== firstIdx && e.cardIndex !== cardIndex
      );

      if (actor.combo >= 2) {
        state.lastBanner = `🔥 COMBO x${actor.combo}! (+${gained})`;
      } else {
        state.lastBanner = `✨ KHỚP ĐÔI ${card.emoji} (+${gained})`;
      }

      addLog(
        state,
        actor.combo >= 2 ? '🔥' : '✨',
        `${actor.name} ghép đúng cặp ${card.emoji} ${card.label} (+${gained} điểm${
          actor.combo >= 2 ? `, Combo x${actor.combo}` : ''
        })!`,
        rng,
        actor.id
      );

      // Check game over
      const allMatched = state.cards.every((c) => c.matchedBy !== null);
      if (allMatched) {
        state.phase = 'game_over';
        const sorted = [...state.players].sort(
          (a, b) =>
            b.score - a.score ||
            b.pairsMatched - a.pairsMatched ||
            b.maxCombo - a.maxCombo
        );
        const top = sorted[0];
        const second = sorted[1];
        const isTie =
          second !== undefined &&
          top.score === second.score &&
          top.pairsMatched === second.pairsMatched;

        if (isTie) {
          state.isDraw = true;
          state.winnerId = null;
          state.winReason = `🤝 Hòa siêu đỉnh với ${top.score} điểm!`;
          state.lastBanner = '🤝 HÒA SIÊU ĐỈNH!';
          addLog(state, '🤝', `Ván ${state.round} kết thúc hòa (${top.score} điểm)!`, rng);
        } else {
          state.isDraw = false;
          state.winnerId = top.id;
          state.roundWins[top.id] = (state.roundWins[top.id] ?? 0) + 1;
          state.winReason = `🏆 ${top.name} chiến thắng với ${top.score} điểm (${top.pairsMatched} cặp)!`;
          state.lastBanner = `👑 ${top.name.toUpperCase()} THẮNG!`;
          addLog(
            state,
            '🏆',
            `${top.name} giành chiến thắng Ván ${state.round} với ${top.score} điểm!`,
            rng,
            top.id
          );
        }
      } else {
        // Keep turn on match!
        state.phase = 'picking_first';
      }

      return { state, ok: true };
    }

    // MISMATCH -> keep both flipped for preview until RESOLVE_MISMATCH
    state.flippedIndices = [firstIdx, cardIndex];
    state.lastMatchedIndices = [];
    state.lastBanner = null;
    state.phase = 'resolving_mismatch';
    addLog(
      state,
      '🙈',
      `${actor.name} lật ${firstCard.emoji} & ${card.emoji} — chưa khớp!`,
      rng,
      actor.id
    );
    return { state, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không được hỗ trợ.' };
}
