import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import { SNAKES_LADDERS_BOARD_SIZE, getSnakesLaddersJumpAt } from './board.js';
import {
  DEFAULT_SNAKES_LADDERS_SETTINGS,
  type SnakesLaddersAction,
  type SnakesLaddersActionResult,
  type SnakesLaddersPlayer,
  type SnakesLaddersSettings,
  type SnakesLaddersState,
} from './types.js';

let slLogCounter = 1;

function addSnakesLaddersLog(
  state: SnakesLaddersState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `sl_log_${rng.now()}_${slLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneSnakesLaddersState(state: SnakesLaddersState): SnakesLaddersState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

function normalizeSnakesLaddersSettings(
  partial?: Partial<SnakesLaddersSettings>
): SnakesLaddersSettings {
  return {
    bounceOnOvershoot:
      typeof partial?.bounceOnOvershoot === 'boolean'
        ? partial.bounceOnOvershoot
        : DEFAULT_SNAKES_LADDERS_SETTINGS.bounceOnOvershoot,
  };
}

export function getCurrentSnakesLaddersPlayer(state: SnakesLaddersState): SnakesLaddersPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function getSnakesLaddersPlayer(
  state: SnakesLaddersState,
  playerId: string
): SnakesLaddersPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function createInitialSnakesLaddersState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<SnakesLaddersSettings>,
  rng: RngProvider = defaultRng
): SnakesLaddersState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Rắn Leo Thang Tình Yêu.');
  }

  const settings = normalizeSnakesLaddersSettings(partialSettings);
  const trimmed = playerInputs.slice(0, 4);

  const players: SnakesLaddersPlayer[] = trimmed.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    position: 0,
    laddersClimbed: 0,
    snakesBitten: 0,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const state: SnakesLaddersState = {
    phase: 'playing',
    settings,
    players,
    currentPlayerIndex: 0,
    roundNumber: 1,
    turnCount: 1,
    lastDice: null,
    consecutiveSixes: 0,
    mustRollAgain: false,
    lastMove: null,
    scores,
    winnerId: null,
    lastEvent: `Ván #1 Rắn Leo Thang Tình Yêu bắt đầu! ${players[0].name} tung xúc xắc trước.`,
    lastBanner: null,
    logs: [],
  };

  addSnakesLaddersLog(state, '🐍', state.lastEvent, rng, players[0].id);
  return state;
}

export function applySnakesLaddersAction(
  prevState: SnakesLaddersState,
  action: SnakesLaddersAction,
  rng: RngProvider = defaultRng
): SnakesLaddersActionResult {
  const actor = getSnakesLaddersPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'next_round':
    case 'reset_game': {
      const next = cloneSnakesLaddersState(prevState);
      const isReset = action.type === 'reset_game';
      next.phase = 'playing';
      next.roundNumber = isReset ? 1 : prevState.roundNumber + 1;
      next.currentPlayerIndex = isReset ? 0 : (next.roundNumber - 1) % next.players.length;
      next.turnCount = 1;
      next.lastDice = null;
      next.consecutiveSixes = 0;
      next.mustRollAgain = false;
      next.lastMove = null;
      next.winnerId = null;
      next.lastBanner = null;

      for (const p of next.players) {
        p.position = 0;
        p.laddersClimbed = 0;
        p.snakesBitten = 0;
        if (isReset) next.scores[p.id] = 0;
      }

      const starter = next.players[next.currentPlayerIndex];
      next.lastEvent = `Ván #${next.roundNumber} bắt đầu! ${starter.name} tung xúc xắc trước.`;
      addSnakesLaddersLog(next, '🔄', next.lastEvent, rng, starter.id);
      return { state: next, ok: true };
    }

    case 'roll_dice': {
      if (prevState.phase === 'game_over') {
        return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc!' };
      }

      const current = getCurrentSnakesLaddersPlayer(prevState);
      if (current.id !== action.playerId) {
        return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn!' };
      }

      const next = cloneSnakesLaddersState(prevState);
      const active = getCurrentSnakesLaddersPlayer(next);
      const dice = Math.min(6, Math.max(1, Math.floor(rng.rollDie())));
      next.lastDice = dice;

      const fromPos = active.position;
      let landedPos = fromPos + dice;

      if (landedPos > SNAKES_LADDERS_BOARD_SIZE) {
        if (next.settings.bounceOnOvershoot) {
          landedPos = 2 * SNAKES_LADDERS_BOARD_SIZE - landedPos;
        } else {
          landedPos = fromPos; // exact-100 rule: stay put on overshoot
        }
      }

      const jump = getSnakesLaddersJumpAt(landedPos);
      let finalPos = landedPos;
      let jumpKind: 'ladder' | 'snake' | null = null;
      let jumpMessage: string | null = null;

      if (jump) {
        finalPos = jump.to;
        jumpKind = jump.kind;
        jumpMessage = jump.message;
        if (jump.kind === 'ladder') active.laddersClimbed += 1;
        else active.snakesBitten += 1;
      }

      active.position = finalPos;
      next.lastMove = {
        playerId: active.id,
        dice,
        fromPos,
        landedPos,
        finalPos,
        jumpKind,
        jumpMessage,
      };

      // Check victory at tile 100!
      if (finalPos === SNAKES_LADDERS_BOARD_SIZE) {
        next.phase = 'game_over';
        next.winnerId = active.id;
        next.mustRollAgain = false;
        next.consecutiveSixes = 0;
        next.scores[active.id] = (next.scores[active.id] ?? 0) + 1;
        next.lastBanner = `👑 ${active.name} CHẠM ĐỈNH Ô 100 — CHIẾN THẮNG!`;
        next.lastEvent = `${active.name} tung ${dice} chạm đích ô 100 và giành chiến thắng!`;
        addSnakesLaddersLog(next, '🏆', next.lastEvent, rng, active.id);
        return { state: next, ok: true };
      }

      // Bonus roll on 6 (max 2 consecutive bonus rolls so nobody loops infinitely)
      let grantBonus = false;
      if (dice === 6 && next.consecutiveSixes < 2) {
        next.consecutiveSixes += 1;
        grantBonus = true;
      } else {
        next.consecutiveSixes = 0;
      }

      if (jump) {
        next.lastBanner =
          jump.kind === 'ladder'
            ? `${jump.emoji} LEO THANG ${jump.from} → ${jump.to}!`
            : `${jump.emoji} DÍNH RẮN ${jump.from} → ${jump.to}!`;
        next.lastEvent = `${active.name} tung ${dice} tới ô ${landedPos}: ${jump.message}`;
        addSnakesLaddersLog(next, jump.emoji, next.lastEvent, rng, active.id);
      } else if (landedPos === fromPos && !next.settings.bounceOnOvershoot) {
        next.lastBanner = null;
        next.lastEvent = `${active.name} tung ${dice} vượt quá ô 100 — giữ nguyên ở ô ${fromPos}.`;
        addSnakesLaddersLog(next, '🎲', next.lastEvent, rng, active.id);
      } else {
        next.lastBanner = grantBonus ? '🎲 TUNG 6! ĐƯỢC TUNG THÊM LƯỢT!' : null;
        next.lastEvent = `${active.name} tung ${dice}, tiến tới ô ${finalPos}${
          grantBonus ? ' (+1 lượt!)' : '.'
        }`;
        addSnakesLaddersLog(next, '🎲', next.lastEvent, rng, active.id);
      }

      if (grantBonus) {
        next.mustRollAgain = true;
      } else {
        next.mustRollAgain = false;
        next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
        next.turnCount += 1;
      }

      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
