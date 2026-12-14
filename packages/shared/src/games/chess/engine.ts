import {
  applyChessMoveOnBoard,
  createInitialChessBoard,
  formatChessNotation,
  getLegalChessMoves,
  isInsufficientMaterial,
  isKingInCheck,
  oppositeChessColor,
} from './rules.js';
import {
  DEFAULT_CHESS_SETTINGS,
  type ChessAction,
  type ChessActionResult,
  type ChessPlayer,
  type ChessPlayerInput,
  type ChessSettings,
  type ChessState,
  type GameLogEntry,
  type RngProvider,
} from './types.js';

export const defaultChessRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let chessLogCounter = 1;

function addLog(
  state: ChessState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `chess_log_${rng.now()}_${chessLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneChessState(state: ChessState): ChessState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      captured: [...p.captured],
    })),
    board: state.board.map((p) => (p ? { ...p } : null)),
    castling: { ...state.castling },
    enPassantTarget: state.enPassantTarget ? { ...state.enPassantTarget } : null,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    moveHistory: state.moveHistory.map((m) => ({ ...m })),
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

function normalizeSettings(partial?: Partial<ChessSettings>): ChessSettings {
  const merged = { ...DEFAULT_CHESS_SETTINGS, ...partial };
  return {
    turnSeconds: Number.isFinite(merged.turnSeconds) ? Math.max(0, Math.floor(merged.turnSeconds)) : 0,
    botDepth: Number.isFinite(merged.botDepth)
      ? Math.max(1, Math.min(3, Math.floor(merged.botDepth)))
      : DEFAULT_CHESS_SETTINGS.botDepth,
  };
}

export function createInitialChessState(
  playerInputs: ChessPlayerInput[],
  partialSettings?: Partial<ChessSettings>,
  rng: RngProvider = defaultChessRng
): ChessState {
  if (playerInputs.length < 2) {
    throw new Error('Cần đúng 2 người chơi để bắt đầu ván Cờ Vua.');
  }
  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 2);

  const players: ChessPlayer[] = selected.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    side: idx === 0 ? 'w' : 'b',
    captured: [],
  }));

  const state: ChessState = {
    phase: 'playing',
    settings,
    players,
    board: createInitialChessBoard(),
    currentPlayerIndex: 0,
    startingSide: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassantTarget: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    inCheck: false,
    lastMove: null,
    moveHistory: [],
    drawReason: null,
    scores: { [players[0].id]: 0, [players[1].id]: 0 },
    draws: 0,
    roundNumber: 1,
    winnerId: null,
    winReason: null,
    lastEvent: `♟️ Ván 1 bắt đầu! ${players[0].name} (Trắng) đi trước.`,
    logs: [],
  };

  addLog(state, '♟️', state.lastEvent, rng, players[0].id);
  return state;
}

function resetBoardForRound(state: ChessState, swapSides: boolean, rng: RngProvider): void {
  if (swapSides) {
    for (const p of state.players) {
      p.side = p.side === 'w' ? 'b' : 'w';
    }
  }
  for (const p of state.players) {
    p.captured = [];
  }
  const whiteIdx = state.players.findIndex((p) => p.side === 'w');
  state.phase = 'playing';
  state.board = createInitialChessBoard();
  state.currentPlayerIndex = whiteIdx >= 0 ? whiteIdx : 0;
  state.castling = { wK: true, wQ: true, bK: true, bQ: true };
  state.enPassantTarget = null;
  state.halfMoveClock = 0;
  state.fullMoveNumber = 1;
  state.inCheck = false;
  state.lastMove = null;
  state.moveHistory = [];
  state.drawReason = null;
  state.winnerId = null;
  state.winReason = null;
  const starter = state.players[state.currentPlayerIndex];
  state.lastEvent = `♟️ Ván ${state.roundNumber} bắt đầu! ${starter.name} (Trắng) đi trước.`;
  addLog(state, '🔄', state.lastEvent, rng, starter.id);
}

export function applyChessAction(
  prevState: ChessState,
  action: ChessAction,
  rng: RngProvider = defaultChessRng
): ChessActionResult {
  const actorIndex = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIndex === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc ván Cờ Vua này.' };
  }

  const state = cloneChessState(prevState);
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

      const legalMoves = getLegalChessMoves(
        state.board,
        actor.side,
        state.castling,
        state.enPassantTarget
      );

      const requestedPromo = action.promotion;
      const matched = legalMoves.find(
        (m) =>
          m.fromRow === action.fromRow &&
          m.fromCol === action.fromCol &&
          m.toRow === action.toRow &&
          m.toCol === action.toCol &&
          (!m.promotion || m.promotion === (requestedPromo ?? 'q'))
      );

      if (!matched) {
        return { state: prevState, ok: false, error: 'Nước đi không hợp lệ theo luật Cờ Vua!' };
      }

      const movingPiece = state.board[matched.fromRow * 8 + matched.fromCol]!;
      const applied = applyChessMoveOnBoard(state.board, state.castling, matched);

      state.board = applied.board;
      state.castling = applied.castling;
      state.enPassantTarget = applied.enPassantTarget;

      if (applied.captured) {
        actor.captured.push(applied.captured);
      }

      if (movingPiece.type === 'p' || applied.captured) {
        state.halfMoveClock = 0;
      } else {
        state.halfMoveClock += 1;
      }
      if (actor.side === 'b') {
        state.fullMoveNumber += 1;
      }

      const notation = formatChessNotation(movingPiece.type, matched);
      const record = {
        ...matched,
        captured: applied.captured,
        playerId: actor.id,
        piece: movingPiece.type,
        color: actor.side,
        notation,
      };
      state.lastMove = record;
      state.moveHistory.push(record);

      const oppColor = oppositeChessColor(actor.side);
      const oppInCheck = isKingInCheck(state.board, oppColor);
      const oppLegalMoves = getLegalChessMoves(
        state.board,
        oppColor,
        state.castling,
        state.enPassantTarget
      );

      state.currentPlayerIndex = 1 - actorIndex;
      state.inCheck = oppInCheck;

      if (oppLegalMoves.length === 0) {
        state.phase = 'game_over';
        if (oppInCheck) {
          state.winnerId = actor.id;
          state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
          state.winReason = `👑 Chiếu bí! ${actor.name} chiến thắng với nước ${notation}!`;
          state.lastEvent = state.winReason;
          addLog(state, '🏆', state.winReason, rng, actor.id);
        } else {
          state.winnerId = null;
          state.drawReason = 'stalemate';
          state.draws += 1;
          state.winReason = '🤝 Hòa Pat (Stalemate) — đối phương không còn nước đi hợp lệ!';
          state.lastEvent = state.winReason;
          addLog(state, '🤝', state.winReason, rng);
        }
        return { state, ok: true };
      }

      if (state.halfMoveClock >= 100) {
        state.phase = 'game_over';
        state.winnerId = null;
        state.drawReason = 'fifty_move';
        state.draws += 1;
        state.winReason = '🤝 Hòa cờ theo luật 50 nước không ăn quân hoặc đi Tốt!';
        state.lastEvent = state.winReason;
        addLog(state, '🤝', state.winReason, rng);
        return { state, ok: true };
      }

      if (isInsufficientMaterial(state.board)) {
        state.phase = 'game_over';
        state.winnerId = null;
        state.drawReason = 'insufficient_material';
        state.draws += 1;
        state.winReason = '🤝 Hòa cờ — không đủ lực lượng để chiếu bí!';
        state.lastEvent = state.winReason;
        addLog(state, '🤝', state.winReason, rng);
        return { state, ok: true };
      }

      if (oppInCheck) {
        state.lastEvent = `⚡ Chiếu Tướng! ${actor.name} đi ${notation}`;
      } else if (matched.isCastle) {
        state.lastEvent = `🏰 ${actor.name} nhập thành (${notation})!`;
      } else if (matched.promotion) {
        state.lastEvent = `👑 ${actor.name} phong cấp (${notation})!`;
      } else {
        state.lastEvent = `${actor.name} đi ${notation}`;
      }

      return { state, ok: true };
    }

    case 'resign': {
      if (state.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván cờ đã kết thúc!' };
      }
      state.phase = 'game_over';
      state.winnerId = opponent.id;
      state.scores[opponent.id] = (state.scores[opponent.id] ?? 0) + 1;
      state.winReason = `${actor.name} đã đầu hàng — ${opponent.name} giành chiến thắng!`;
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
      state.players[0].side = 'w';
      state.players[1].side = 'b';
      state.logs = [];
      resetBoardForRound(state, false, rng);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
