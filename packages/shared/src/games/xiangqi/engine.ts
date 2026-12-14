import {
  XIANGQI_COLS,
  XIANGQI_PIECE_LABELS,
  applyXiangqiMoveOnBoard,
  createInitialXiangqiBoard,
  getLegalXiangqiMoves,
  isGeneralInCheck,
  oppositeXiangqiSide,
} from './rules.js';
import {
  DEFAULT_XIANGQI_SETTINGS,
  type GameLogEntry,
  type RngProvider,
  type XiangqiAction,
  type XiangqiActionResult,
  type XiangqiPlayer,
  type XiangqiPlayerInput,
  type XiangqiSettings,
  type XiangqiState,
} from './types.js';

export const defaultXiangqiRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let xqLogCounter = 1;

function addLog(
  state: XiangqiState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `xq_log_${rng.now()}_${xqLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneXiangqiState(state: XiangqiState): XiangqiState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      captured: [...p.captured],
    })),
    board: state.board.map((p) => (p ? { ...p } : null)),
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    moveHistory: state.moveHistory.map((m) => ({ ...m })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

function normalizeSettings(partial?: Partial<XiangqiSettings>): XiangqiSettings {
  const merged = { ...DEFAULT_XIANGQI_SETTINGS, ...partial };
  return {
    turnSeconds: Number.isFinite(merged.turnSeconds) ? Math.max(0, Math.floor(merged.turnSeconds)) : 0,
    botDepth: Number.isFinite(merged.botDepth)
      ? Math.max(1, Math.min(3, Math.floor(merged.botDepth)))
      : DEFAULT_XIANGQI_SETTINGS.botDepth,
  };
}

export function createInitialXiangqiState(
  playerInputs: XiangqiPlayerInput[],
  partialSettings?: Partial<XiangqiSettings>,
  rng: RngProvider = defaultXiangqiRng
): XiangqiState {
  if (playerInputs.length < 2) {
    throw new Error('Cần đúng 2 người chơi để bắt đầu ván Cờ Tướng.');
  }
  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 2);

  const players: XiangqiPlayer[] = selected.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    side: idx === 0 ? 'r' : 'b',
    captured: [],
  }));

  const state: XiangqiState = {
    phase: 'playing',
    settings,
    players,
    board: createInitialXiangqiBoard(),
    currentPlayerIndex: 0,
    inCheck: false,
    halfMoveClock: 0,
    lastMove: null,
    moveHistory: [],
    scores: { [players[0].id]: 0, [players[1].id]: 0 },
    draws: 0,
    roundNumber: 1,
    winnerId: null,
    winReason: null,
    lastEvent: `🏮 Ván 1 Cờ Tướng bắt đầu! ${players[0].name} (Quân Đỏ) đi tiên.`,
    logs: [],
  };

  addLog(state, '🏮', state.lastEvent, rng, players[0].id);
  return state;
}

function resetBoardForRound(state: XiangqiState, swapSides: boolean, rng: RngProvider): void {
  if (swapSides) {
    for (const p of state.players) {
      p.side = p.side === 'r' ? 'b' : 'r';
    }
  }
  for (const p of state.players) {
    p.captured = [];
  }
  const redIdx = state.players.findIndex((p) => p.side === 'r');
  state.phase = 'playing';
  state.board = createInitialXiangqiBoard();
  state.currentPlayerIndex = redIdx >= 0 ? redIdx : 0;
  state.inCheck = false;
  state.halfMoveClock = 0;
  state.lastMove = null;
  state.moveHistory = [];
  state.winnerId = null;
  state.winReason = null;
  const starter = state.players[state.currentPlayerIndex];
  state.lastEvent = `🏮 Ván ${state.roundNumber} bắt đầu! ${starter.name} (Quân Đỏ) đi tiên.`;
  addLog(state, '🔄', state.lastEvent, rng, starter.id);
}

export function applyXiangqiAction(
  prevState: XiangqiState,
  action: XiangqiAction,
  rng: RngProvider = defaultXiangqiRng
): XiangqiActionResult {
  const actorIndex = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIndex === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc ván Cờ Tướng này.' };
  }

  const state = cloneXiangqiState(prevState);
  const actor = state.players[actorIndex];
  const opponent = state.players[1 - actorIndex];

  switch (action.type) {
    case 'move': {
      if (state.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván cờ đã kết thúc!' };
      }
      if (state.currentPlayerIndex !== actorIndex) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
      }

      const legalMoves = getLegalXiangqiMoves(state.board, actor.side);
      const matched = legalMoves.find(
        (m) =>
          m.fromRow === action.fromRow &&
          m.fromCol === action.fromCol &&
          m.toRow === action.toRow &&
          m.toCol === action.toCol
      );

      if (!matched) {
        return { state: prevState, ok: false, error: 'Nước đi không hợp lệ theo luật Cờ Tướng!' };
      }

      const moving = state.board[matched.fromRow * XIANGQI_COLS + matched.fromCol]!;
      state.board = applyXiangqiMoveOnBoard(state.board, matched);

      if (matched.captured) {
        actor.captured.push(matched.captured);
        state.halfMoveClock = 0;
      } else {
        state.halfMoveClock += 1;
      }

      const record = {
        ...matched,
        playerId: actor.id,
        piece: moving.type,
        side: actor.side,
      };
      state.lastMove = record;
      state.moveHistory.push(record);

      const oppSide = oppositeXiangqiSide(actor.side);
      const oppInCheck = isGeneralInCheck(state.board, oppSide);
      const oppMoves = getLegalXiangqiMoves(state.board, oppSide);

      state.currentPlayerIndex = 1 - actorIndex;
      state.inCheck = oppInCheck;

      const pieceLabel = XIANGQI_PIECE_LABELS[actor.side][moving.type].viet;

      // In Xiangqi, BOTH checkmate (Chiếu bí) AND stalemate (Khốn bí) win for the mover!
      if (oppMoves.length === 0) {
        state.phase = 'game_over';
        state.winnerId = actor.id;
        state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
        state.winReason = oppInCheck
          ? `👑 Chiếu bí! ${actor.name} hạ gục ${opponent.name}!`
          : `👑 Khốn bí! ${opponent.name} hết nước đi hợp lệ — ${actor.name} chiến thắng!`;
        state.lastEvent = state.winReason;
        addLog(state, '🏆', state.winReason, rng, actor.id);
        return { state, ok: true };
      }

      if (state.halfMoveClock >= 120) {
        state.phase = 'game_over';
        state.winnerId = null;
        state.draws += 1;
        state.winReason = '🤝 Hòa cờ theo luật 60 hiệp không ăn quân!';
        state.lastEvent = state.winReason;
        addLog(state, '🤝', state.winReason, rng);
        return { state, ok: true };
      }

      state.lastEvent = oppInCheck
        ? `⚡ Chiếu Tướng! ${actor.name} điều ${pieceLabel}`
        : matched.captured
          ? `⚔️ ${actor.name} dùng ${pieceLabel} ăn ${XIANGQI_PIECE_LABELS[oppSide][matched.captured].viet}!`
          : `${actor.name} đi ${pieceLabel}`;

      return { state, ok: true };
    }

    case 'resign': {
      if (state.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván cờ đã kết thúc!' };
      }
      state.phase = 'game_over';
      state.winnerId = opponent.id;
      state.scores[opponent.id] = (state.scores[opponent.id] ?? 0) + 1;
      state.winReason = `${actor.name} nhận thua — ${opponent.name} giành chiến thắng!`;
      state.lastEvent = state.winReason;
      addLog(state, '🏳️', state.winReason, rng, actor.id);
      return { state, ok: true };
    }

    case 'next_round': {
      state.roundNumber += 1;
      resetBoardForRound(state, true, rng);
      return { state, ok: true };
    }

    case 'reset_game': {
      state.scores = { [state.players[0].id]: 0, [state.players[1].id]: 0 };
      state.draws = 0;
      state.roundNumber = 1;
      state.players[0].side = 'r';
      state.players[1].side = 'b';
      state.logs = [];
      resetBoardForRound(state, false, rng);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
