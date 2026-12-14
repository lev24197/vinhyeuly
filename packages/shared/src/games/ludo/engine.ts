import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  LUDO_FINISH_PROGRESS,
  LUDO_HOME_ENTRY_PROGRESS,
  LUDO_TOKENS_PER_PLAYER,
  getLudoSlotsForPlayerCount,
  getTrackIndexForToken,
  isSafeTrackIndex,
} from './board.js';
import {
  DEFAULT_LUDO_SETTINGS,
  type LudoAction,
  type LudoActionResult,
  type LudoKickedToken,
  type LudoPlayer,
  type LudoSettings,
  type LudoState,
} from './types.js';

let ludoLogCounter = 1;

function addLudoLog(
  state: LudoState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `ludo_log_${rng.now()}_${ludoLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneLudoState(state: LudoState): LudoState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      tokens: p.tokens.map((t) => ({ ...t })),
    })),
    validTokenIndices: [...state.validTokenIndices],
    lastMove: state.lastMove
      ? {
          ...state.lastMove,
          kicked: state.lastMove.kicked.map((k) => ({ ...k })),
        }
      : null,
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

function normalizeLudoSettings(partial?: Partial<LudoSettings>): LudoSettings {
  const tokensToWin: 4 | 2 = partial?.tokensToWin === 2 ? 2 : DEFAULT_LUDO_SETTINGS.tokensToWin;
  const spawnOnOneAndSix =
    typeof partial?.spawnOnOneAndSix === 'boolean'
      ? partial.spawnOnOneAndSix
      : DEFAULT_LUDO_SETTINGS.spawnOnOneAndSix;
  return { tokensToWin, spawnOnOneAndSix };
}

export function getCurrentLudoPlayer(state: LudoState): LudoPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function getLudoPlayer(state: LudoState, playerId: string): LudoPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

/**
 * Returns indices (0..3) of tokens belonging to `player` that can legally move
 * given `dice` (1..6) and `settings`.
 */
export function getValidLudoTokenIndices(
  player: LudoPlayer,
  dice: number,
  settings: LudoSettings
): number[] {
  const canSpawn = dice === 6 || (settings.spawnOnOneAndSix && dice === 1);
  const valid: number[] = [];

  for (let i = 0; i < player.tokens.length; i++) {
    const token = player.tokens[i];
    if (token.progress === LUDO_FINISH_PROGRESS) {
      continue;
    }
    if (token.progress === -1) {
      if (canSpawn) {
        valid.push(i);
      }
      continue;
    }
    if (token.progress + dice <= LUDO_FINISH_PROGRESS) {
      valid.push(i);
    }
  }

  return valid;
}

export function createInitialLudoState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<LudoSettings>,
  rng: RngProvider = defaultRng
): LudoState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Cờ Cá Ngựa.');
  }

  const trimmedInputs = playerInputs.slice(0, 4);
  const settings = normalizeLudoSettings(partialSettings);
  const slots = getLudoSlotsForPlayerCount(trimmedInputs.length);

  const players: LudoPlayer[] = trimmedInputs.map((input, idx) => ({
    id: input.id,
    name: input.name,
    avatarId: input.avatarId,
    color: input.color,
    isBot: Boolean(input.isBot),
    slot: slots[idx],
    tokens: Array.from({ length: LUDO_TOKENS_PER_PLAYER }, (_, id) => ({
      id,
      progress: -1,
    })),
    finishedCount: 0,
    kicks: 0,
  }));

  const scores: Record<string, number> = {};
  for (const player of players) {
    scores[player.id] = 0;
  }

  const state: LudoState = {
    phase: 'rolling',
    settings,
    players,
    currentPlayerIndex: 0,
    round: 1,
    turnCount: 1,
    lastDice: null,
    consecutiveSixes: 0,
    mustRollAgain: false,
    validTokenIndices: [],
    lastMove: null,
    lastBanner: null,
    scores,
    logs: [],
    winnerId: null,
    winReason: null,
  };

  addLudoLog(
    state,
    '🦄',
    `Ván Cờ Cá Ngựa Hẹn Hò bắt đầu! ${players[0].name} tung xúc xắc trước.`,
    rng,
    players[0].id
  );

  return state;
}

function advanceToNextPlayer(state: LudoState): void {
  state.phase = 'rolling';
  state.mustRollAgain = false;
  state.consecutiveSixes = 0;
  state.validTokenIndices = [];
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.turnCount += 1;
}

export function applyLudoAction(
  prevState: LudoState,
  action: LudoAction,
  rng: RngProvider = defaultRng
): LudoActionResult {
  if (action.type === 'REMATCH') {
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong phòng.' };
    }

    const next = cloneLudoState(prevState);
    next.phase = 'rolling';
    next.round += 1;
    next.turnCount = 1;
    next.currentPlayerIndex = 0;
    next.lastDice = null;
    next.consecutiveSixes = 0;
    next.mustRollAgain = false;
    next.validTokenIndices = [];
    next.lastMove = null;
    next.lastBanner = null;
    next.winnerId = null;
    next.winReason = null;

    for (const player of next.players) {
      player.tokens = Array.from({ length: LUDO_TOKENS_PER_PLAYER }, (_, id) => ({
        id,
        progress: -1,
      }));
      player.finishedCount = 0;
      player.kicks = 0;
    }

    addLudoLog(
      next,
      '🔄',
      `Ván ${next.round} bắt đầu! ${next.players[0].name} tung xúc xắc trước.`,
      rng,
      requester.id
    );

    return { state: next, ok: true };
  }

  if (prevState.phase === 'game_over') {
    return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc.' };
  }

  const current = getCurrentLudoPlayer(prevState);
  if (current.id !== action.playerId) {
    return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn!' };
  }

  if (action.type === 'ROLL_DICE') {
    if (prevState.phase !== 'rolling') {
      return { state: prevState, ok: false, error: 'Bạn cần chọn chú ngựa để di chuyển trước!' };
    }

    const next = cloneLudoState(prevState);
    const activePlayer = getCurrentLudoPlayer(next);
    const rawRoll = rng.rollDie();
    const dice = Math.min(6, Math.max(1, Math.floor(rawRoll)));

    next.lastDice = dice;
    next.lastBanner = null;

    if (dice === 6) {
      next.consecutiveSixes += 1;
      if (next.consecutiveSixes >= 3) {
        addLudoLog(
          next,
          '😱',
          `${activePlayer.name} tung 3 lần số 6 liên tiếp — bị mất lượt!`,
          rng,
          activePlayer.id
        );
        next.lastBanner = '😱 BA LẦN SỐ 6 — MẤT LƯỢT!';
        advanceToNextPlayer(next);
        return { state: next, ok: true };
      }
      next.mustRollAgain = true;
    } else {
      next.consecutiveSixes = 0;
      next.mustRollAgain = false;
    }

    const validIndices = getValidLudoTokenIndices(activePlayer, dice, next.settings);
    if (validIndices.length === 0) {
      addLudoLog(
        next,
        '🎲',
        `${activePlayer.name} tung được ${dice} nhưng chưa có ngựa đi được. Chuyển lượt!`,
        rng,
        activePlayer.id
      );
      advanceToNextPlayer(next);
      return { state: next, ok: true };
    }

    next.validTokenIndices = validIndices;
    next.phase = 'choosing_move';

    addLudoLog(
      next,
      '🎲',
      dice === 6
        ? `${activePlayer.name} tung được 6 (được thêm lượt)! Chọn ngựa di chuyển.`
        : `${activePlayer.name} tung được ${dice}! Chọn ngựa di chuyển.`,
      rng,
      activePlayer.id
    );

    return { state: next, ok: true };
  }

  if (action.type === 'MOVE_TOKEN') {
    if (prevState.phase !== 'choosing_move' || prevState.lastDice === null) {
      return { state: prevState, ok: false, error: 'Hãy tung xúc xắc trước khi đi ngựa!' };
    }

    if (!prevState.validTokenIndices.includes(action.tokenIndex)) {
      return { state: prevState, ok: false, error: 'Chú ngựa này không thể đi nước hiện tại!' };
    }

    const next = cloneLudoState(prevState);
    const activePlayer = getCurrentLudoPlayer(next);
    const dice = next.lastDice!;
    const token = activePlayer.tokens[action.tokenIndex];

    const fromProgress = token.progress;
    const toProgress = fromProgress === -1 ? 0 : fromProgress + dice;
    token.progress = toProgress;

    const kicked: LudoKickedToken[] = [];
    let finished = false;
    let grantedBonusRoll = next.mustRollAgain; // true when rolled a 6

    // Check kicks on shared outer track (0..50) outside safe stars
    if (toProgress >= 0 && toProgress <= LUDO_HOME_ENTRY_PROGRESS) {
      const landingTrack = getTrackIndexForToken(activePlayer.slot, toProgress);
      if (landingTrack !== null && !isSafeTrackIndex(landingTrack)) {
        const victimNames = new Set<string>();
        for (const opponent of next.players) {
          if (opponent.id === activePlayer.id) continue;
          for (const oppToken of opponent.tokens) {
            if (oppToken.progress < 0 || oppToken.progress > LUDO_HOME_ENTRY_PROGRESS) continue;
            const oppTrack = getTrackIndexForToken(opponent.slot, oppToken.progress);
            if (oppTrack === landingTrack) {
              oppToken.progress = -1;
              kicked.push({ playerId: opponent.id, tokenIndex: oppToken.id });
              victimNames.add(opponent.name);
            }
          }
        }
        if (kicked.length > 0) {
          activePlayer.kicks += kicked.length;
          grantedBonusRoll = true;
          next.lastBanner = '💥 ĐÁ NGỰA VỀ CHUỒNG!';
          addLudoLog(
            next,
            '💥',
            `${activePlayer.name} đá ${kicked.length} ngựa của ${Array.from(victimNames).join(', ')} về chuồng! (+1 lượt)`,
            rng,
            activePlayer.id
          );
        }
      }
    }

    // Check exact finish (progress === 56)
    if (toProgress === LUDO_FINISH_PROGRESS) {
      finished = true;
      activePlayer.finishedCount = activePlayer.tokens.filter(
        (t) => t.progress === LUDO_FINISH_PROGRESS
      ).length;
      grantedBonusRoll = true;
      if (!next.lastBanner) {
        next.lastBanner = '🏁 NGỰA VỀ ĐÍCH! +1 LƯỢT!';
      }
      addLudoLog(
        next,
        '🏁',
        `Ngựa #${action.tokenIndex + 1} của ${activePlayer.name} đã về đích! (${activePlayer.finishedCount}/${next.settings.tokensToWin})`,
        rng,
        activePlayer.id
      );
    }

    // Log regular movement when no kick or finish banner was logged
    if (kicked.length === 0 && !finished) {
      if (fromProgress === -1) {
        addLudoLog(
          next,
          '🦄',
          `${activePlayer.name} xuất chuồng Ngựa #${action.tokenIndex + 1}!`,
          rng,
          activePlayer.id
        );
      } else if (toProgress > LUDO_HOME_ENTRY_PROGRESS && fromProgress <= LUDO_HOME_ENTRY_PROGRESS) {
        addLudoLog(
          next,
          '🌈',
          `Ngựa #${action.tokenIndex + 1} của ${activePlayer.name} tiến vào đường về đích!`,
          rng,
          activePlayer.id
        );
      } else {
        addLudoLog(
          next,
          '🐎',
          `${activePlayer.name} đi Ngựa #${action.tokenIndex + 1} tiến ${dice} bước.`,
          rng,
          activePlayer.id
        );
      }
    }

    next.lastMove = {
      playerId: activePlayer.id,
      tokenIndex: action.tokenIndex,
      fromProgress,
      toProgress,
      kicked,
      finished,
      timestamp: rng.now(),
    };
    next.validTokenIndices = [];

    // Check match victory
    if (activePlayer.finishedCount >= next.settings.tokensToWin) {
      next.phase = 'game_over';
      next.winnerId = activePlayer.id;
      next.winReason = `${activePlayer.name} đã đưa đủ ${next.settings.tokensToWin} chú ngựa về đích!`;
      next.mustRollAgain = false;
      next.consecutiveSixes = 0;
      next.lastBanner = '👑 CHIẾN THẮNG RỰC RỠ!';
      next.scores[activePlayer.id] = (next.scores[activePlayer.id] ?? 0) + 1;
      addLudoLog(
        next,
        '🏆',
        `${activePlayer.name} giành chiến thắng ván Cờ Cá Ngựa!`,
        rng,
        activePlayer.id
      );
      return { state: next, ok: true };
    }

    // Bonus roll vs advance turn
    if (grantedBonusRoll) {
      next.phase = 'rolling';
      next.mustRollAgain = true;
      if (dice === 6 && !next.lastBanner) {
        next.lastBanner = '🎲 TUNG 6! +1 LƯỢT!';
      }
    } else {
      advanceToNextPlayer(next);
    }

    return { state: next, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
}
