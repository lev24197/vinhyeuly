import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  calculateYahtzeeCategoryScore,
  computeYahtzeeTotals,
  createEmptyYahtzeeScorecard,
  isValidYahtzeeCategory,
} from './rules.js';
import {
  DEFAULT_YAHTZEE_SETTINGS,
  YAHTZEE_ALL_CATEGORIES,
  YAHTZEE_CATEGORY_META,
  type YahtzeeAction,
  type YahtzeeActionResult,
  type YahtzeePlayer,
  type YahtzeeSettings,
  type YahtzeeState,
} from './types.js';

let yahtzeeLogCounter = 1;

function addYahtzeeLog(
  state: YahtzeeState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `yahtzee_log_${rng.now()}_${yahtzeeLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneYahtzeeState(state: YahtzeeState): YahtzeeState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      scorecard: { ...p.scorecard },
    })),
    dice: [...state.dice] as [number, number, number, number, number],
    held: [...state.held] as [boolean, boolean, boolean, boolean, boolean],
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

function normalizeYahtzeeSettings(partial?: Partial<YahtzeeSettings>): YahtzeeSettings {
  const maxRollsPerTurn =
    typeof partial?.maxRollsPerTurn === 'number' &&
    partial.maxRollsPerTurn >= 1 &&
    partial.maxRollsPerTurn <= 5
      ? Math.floor(partial.maxRollsPerTurn)
      : DEFAULT_YAHTZEE_SETTINGS.maxRollsPerTurn;
  return { maxRollsPerTurn };
}

export function getCurrentYahtzeePlayer(state: YahtzeeState): YahtzeePlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function getYahtzeePlayer(
  state: YahtzeeState,
  playerId: string
): YahtzeePlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function rollDieClamped(rng: RngProvider): number {
  return Math.min(6, Math.max(1, Math.floor(rng.rollDie())));
}

export function createInitialYahtzeeState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<YahtzeeSettings>,
  rng: RngProvider = defaultRng
): YahtzeeState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Yahtzee 5 Viên.');
  }

  const settings = normalizeYahtzeeSettings(partialSettings);
  const trimmed = playerInputs.slice(0, 4);

  const players: YahtzeePlayer[] = trimmed.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    scorecard: createEmptyYahtzeeScorecard(),
    upperSubtotal: 0,
    upperBonus: 0,
    lowerSubtotal: 0,
    totalScore: 0,
    filledCount: 0,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const state: YahtzeeState = {
    phase: 'playing',
    settings,
    players,
    currentPlayerIndex: 0,
    roundNumber: 1,
    turnNumber: 1,
    dice: [1, 2, 3, 4, 5],
    held: [false, false, false, false, false],
    rollsLeft: settings.maxRollsPerTurn,
    hasRolledThisTurn: false,
    scores,
    winnerId: null,
    lastEvent: `Ván #1 Yahtzee 5 Viên bắt đầu! ${players[0].name} tung 5 viên xúc xắc trước.`,
    lastBanner: null,
    logs: [],
  };

  addYahtzeeLog(state, '🎯', state.lastEvent, rng, players[0].id);
  return state;
}

export function applyYahtzeeAction(
  prevState: YahtzeeState,
  action: YahtzeeAction,
  rng: RngProvider = defaultRng
): YahtzeeActionResult {
  const actor = getYahtzeePlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'next_round':
    case 'reset_game': {
      const next = cloneYahtzeeState(prevState);
      const isReset = action.type === 'reset_game';
      next.phase = 'playing';
      next.roundNumber = isReset ? 1 : prevState.roundNumber + 1;
      next.currentPlayerIndex = isReset ? 0 : (next.roundNumber - 1) % next.players.length;
      next.turnNumber = 1;
      next.dice = [1, 2, 3, 4, 5];
      next.held = [false, false, false, false, false];
      next.rollsLeft = next.settings.maxRollsPerTurn;
      next.hasRolledThisTurn = false;
      next.winnerId = null;
      next.lastBanner = null;

      for (const p of next.players) {
        p.scorecard = createEmptyYahtzeeScorecard();
        p.upperSubtotal = 0;
        p.upperBonus = 0;
        p.lowerSubtotal = 0;
        p.totalScore = 0;
        p.filledCount = 0;
        if (isReset) next.scores[p.id] = 0;
      }

      const starter = next.players[next.currentPlayerIndex];
      next.lastEvent = `Ván #${next.roundNumber} Yahtzee bắt đầu! ${starter.name} tung trước.`;
      addYahtzeeLog(next, '🔄', next.lastEvent, rng, starter.id);
      return { state: next, ok: true };
    }

    case 'roll_dice': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc!' };
      }
      const current = getCurrentYahtzeePlayer(prevState);
      if (current.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn!' };
      }
      if (prevState.rollsLeft <= 0) {
        return { state: prevState, ok: false, error: 'Hết lượt tung — hãy chọn 1 ô để ghi điểm!' };
      }

      const next = cloneYahtzeeState(prevState);
      const rollAll = !next.hasRolledThisTurn;
      for (let i = 0; i < 5; i++) {
        if (rollAll || !next.held[i]) {
          next.dice[i] = rollDieClamped(rng);
        }
      }
      if (rollAll) {
        next.held = [false, false, false, false, false];
      }
      next.hasRolledThisTurn = true;
      next.rollsLeft -= 1;

      const isYahtzee = next.dice.every((d) => d === next.dice[0]);
      next.lastBanner = isYahtzee ? '🔥 YAHTZEE!! 5 VIÊN GIỐNG NHAU (50đ)!' : null;
      next.lastEvent = `${current.name} tung [${next.dice.join('-')}], còn ${next.rollsLeft} lần tung.`;
      addYahtzeeLog(next, '🎲', next.lastEvent, rng, current.id);
      return { state: next, ok: true };
    }

    case 'toggle_hold': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc!' };
      }
      const current = getCurrentYahtzeePlayer(prevState);
      if (current.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn!' };
      }
      if (!prevState.hasRolledThisTurn) {
        return { state: prevState, ok: false, error: 'Hãy tung xúc xắc lần đầu trước khi giữ!' };
      }
      if (prevState.rollsLeft <= 0) {
        return { state: prevState, ok: false, error: 'Hết lượt tung — hãy chọn 1 ô để ghi điểm!' };
      }
      if (!Number.isInteger(action.dieIndex) || action.dieIndex < 0 || action.dieIndex > 4) {
        return { state: prevState, ok: false, error: 'Chỉ số xúc xắc không hợp lệ!' };
      }

      const next = cloneYahtzeeState(prevState);
      next.held[action.dieIndex] = !next.held[action.dieIndex];
      return { state: next, ok: true };
    }

    case 'score_category': {
      if (prevState.phase !== 'playing') {
        return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc!' };
      }
      const current = getCurrentYahtzeePlayer(prevState);
      if (current.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn!' };
      }
      if (!prevState.hasRolledThisTurn) {
        return { state: prevState, ok: false, error: 'Hãy tung xúc xắc trước khi ghi điểm!' };
      }
      if (!isValidYahtzeeCategory(action.category)) {
        return { state: prevState, ok: false, error: 'Ô điểm không hợp lệ!' };
      }
      if (current.scorecard[action.category] !== null) {
        return { state: prevState, ok: false, error: 'Ô điểm này đã được ghi rồi!' };
      }

      const next = cloneYahtzeeState(prevState);
      const active = getCurrentYahtzeePlayer(next);
      const pts = calculateYahtzeeCategoryScore(next.dice, action.category);
      const prevBonus = active.upperBonus;

      active.scorecard[action.category] = pts;
      const totals = computeYahtzeeTotals(active.scorecard);
      active.upperSubtotal = totals.upperSubtotal;
      active.upperBonus = totals.upperBonus;
      active.lowerSubtotal = totals.lowerSubtotal;
      active.totalScore = totals.totalScore;
      active.filledCount = totals.filledCount;

      const meta = YAHTZEE_CATEGORY_META.find((m) => m.id === action.category);
      const unlockedBonus = prevBonus === 0 && active.upperBonus > 0;

      // Reset turn dice controls
      next.held = [false, false, false, false, false];
      next.rollsLeft = next.settings.maxRollsPerTurn;
      next.hasRolledThisTurn = false;

      // Check if all players completed all 13 categories
      const allDone = next.players.every(
        (p) => p.filledCount >= YAHTZEE_ALL_CATEGORIES.length
      );

      if (allDone) {
        const ranked = [...next.players].sort((a, b) => b.totalScore - a.totalScore);
        const champ = ranked[0];
        next.phase = 'game_over';
        next.winnerId = champ.id;
        next.scores[champ.id] = (next.scores[champ.id] ?? 0) + 1;
        next.lastBanner = `👑 ${champ.name} THẮNG YAHTZEE (${champ.totalScore} điểm)!`;
        next.lastEvent = `${active.name} ghi ${pts}đ ô ${meta?.name ?? action.category}. Chung cuộc: ${champ.name} thắng ${champ.totalScore}đ!`;
        addYahtzeeLog(next, '🏆', next.lastEvent, rng, champ.id);
        return { state: next, ok: true };
      }

      next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
      if (next.currentPlayerIndex === 0) {
        next.turnNumber += 1;
      }

      next.lastBanner =
        action.category === 'yahtzee' && pts === 50
          ? `🔥 ${active.name} GHI YAHTZEE 50 ĐIỂM!`
          : unlockedBonus
          ? `🌟 ${active.name} MỞ KHÓA THƯỞNG TRÊN +35Đ!`
          : null;
      next.lastEvent = `${active.name} ghi ${pts}đ vào ô ${meta?.name ?? action.category} (Tổng: ${active.totalScore}đ).`;
      addYahtzeeLog(next, '🎯', next.lastEvent, rng, active.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
