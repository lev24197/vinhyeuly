import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import { PONG_CENTER_Y, clampPongPaddleY } from './physics.js';
import {
  DEFAULT_PONG_SETTINGS,
  type PongAction,
  type PongActionResult,
  type PongBotLevel,
  type PongPlayer,
  type PongSettings,
  type PongState,
  type PongTargetScore,
} from './types.js';

let pongLogCounter = 1;

function addPongLog(
  state: PongState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `pong_log_${rng.now()}_${pongLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 60);
}

function clonePongState(state: PongState): PongState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    roundWins: { ...state.roundWins },
    paddleY: { ...state.paddleY },
    logs: [...state.logs],
  };
}

function normalizePongSettings(partial?: Partial<PongSettings>): PongSettings {
  const targetScore: PongTargetScore =
    partial?.targetScore === 5 || partial?.targetScore === 7 || partial?.targetScore === 10
      ? partial.targetScore
      : DEFAULT_PONG_SETTINGS.targetScore;
  const botLevel: PongBotLevel =
    partial?.botLevel === 'chill' || partial?.botLevel === 'normal' || partial?.botLevel === 'pro'
      ? partial.botLevel
      : DEFAULT_PONG_SETTINGS.botLevel;
  return { targetScore, botLevel };
}

export function getPongPlayer(state: PongState, playerId: string): PongPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function createInitialPongState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<PongSettings>,
  rng: RngProvider = defaultRng
): PongState {
  if (playerInputs.length < 2) {
    throw new Error('Cần 2 người chơi để bắt đầu trận Bóng Bàn Neon.');
  }

  const settings = normalizePongSettings(partialSettings);
  const two = playerInputs.slice(0, 2);

  const players: PongPlayer[] = [
    {
      id: two[0].id,
      name: two[0].name,
      avatarId: two[0].avatarId,
      color: two[0].color || '#F43F5E',
      isBot: Boolean(two[0].isBot),
      side: 'left',
    },
    {
      id: two[1].id,
      name: two[1].name,
      avatarId: two[1].avatarId,
      color: two[1].color || '#38BDF8',
      isBot: Boolean(two[1].isBot),
      side: 'right',
    },
  ];

  const scores: Record<string, number> = {
    [players[0].id]: 0,
    [players[1].id]: 0,
  };
  const roundWins: Record<string, number> = {
    [players[0].id]: 0,
    [players[1].id]: 0,
  };

  const state: PongState = {
    phase: 'ready',
    settings,
    players,
    scores,
    roundWins,
    roundNumber: 1,
    paddleY: { left: PONG_CENTER_Y, right: PONG_CENTER_Y },
    bestRally: 0,
    lastRally: 0,
    lastScorerId: null,
    serveToSide: 'right',
    winnerId: null,
    lastEvent: `Sẵn sàng thi đấu Bóng Bàn Neon! Chạm ${settings.targetScore} điểm để chiến thắng.`,
    lastBanner: null,
    logs: [],
  };

  addPongLog(state, '🏓', state.lastEvent, rng);
  return state;
}

export function applyPongAction(
  prevState: PongState,
  action: PongAction,
  rng: RngProvider = defaultRng
): PongActionResult {
  const actor = getPongPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  switch (action.type) {
    case 'start_match': {
      if (prevState.phase === 'playing') return { state: prevState, ok: true };
      if (prevState.phase === 'game_over') {
        return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc — hãy chọn Ván mới.' };
      }
      const next = clonePongState(prevState);
      next.phase = 'playing';
      next.lastBanner = '🏓 GIAO BÓNG — BẮT ĐẦU!';
      next.lastEvent = `${actor.name} phát bóng mở màn trận Bóng Bàn Neon!`;
      addPongLog(next, '🏓', next.lastEvent, rng, actor.id);
      return { state: next, ok: true };
    }

    case 'sync_paddle': {
      if (!Number.isFinite(action.y)) {
        return { state: prevState, ok: false, error: 'Tọa độ vợt không hợp lệ!' };
      }
      const next = clonePongState(prevState);
      next.paddleY[actor.side] = clampPongPaddleY(action.y);
      return { state: next, ok: true };
    }

    case 'set_bot_level': {
      if (
        action.botLevel !== 'chill' &&
        action.botLevel !== 'normal' &&
        action.botLevel !== 'pro'
      ) {
        return { state: prevState, ok: false, error: 'Cấp độ Bot không hợp lệ!' };
      }
      const next = clonePongState(prevState);
      next.settings.botLevel = action.botLevel;
      next.lastEvent = `${actor.name} đổi cấp độ Bot sang ${action.botLevel.toUpperCase()}.`;
      addPongLog(next, '🤖', next.lastEvent, rng, actor.id);
      return { state: next, ok: true };
    }

    case 'score_goal': {
      if (prevState.phase === 'game_over') {
        return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc!' };
      }
      const scorer = getPongPlayer(prevState, action.scorerId);
      if (!scorer) {
        return { state: prevState, ok: false, error: 'Người ghi điểm không hợp lệ!' };
      }

      const next = clonePongState(prevState);
      next.phase = 'playing';
      next.scores[scorer.id] = (next.scores[scorer.id] ?? 0) + 1;
      next.lastScorerId = scorer.id;
      next.serveToSide = scorer.side === 'left' ? 'right' : 'left';

      const rally =
        typeof action.rallyCount === 'number' && Number.isFinite(action.rallyCount) && action.rallyCount >= 0
          ? Math.floor(action.rallyCount)
          : 0;
      next.lastRally = rally;
      if (rally > next.bestRally) next.bestRally = rally;

      const leftP = next.players[0];
      const rightP = next.players[1];
      const leftScore = next.scores[leftP.id] ?? 0;
      const rightScore = next.scores[rightP.id] ?? 0;

      if (next.scores[scorer.id] >= next.settings.targetScore) {
        next.phase = 'game_over';
        next.winnerId = scorer.id;
        next.roundWins[scorer.id] = (next.roundWins[scorer.id] ?? 0) + 1;
        next.lastBanner = `🏆 ${scorer.name} CHIẾN THẮNG (${leftScore} – ${rightScore})!`;
        next.lastEvent = `${scorer.name} thắng chung cuộc ${leftScore} – ${rightScore}${
          next.bestRally > 0 ? ` (Rally dài nhất: ${next.bestRally})` : ''
        }!`;
        addPongLog(next, '🏆', next.lastEvent, rng, scorer.id);
        return { state: next, ok: true };
      }

      next.lastBanner = `⚡ ${scorer.name} GHI ĐIỂM! (${leftScore} – ${rightScore})`;
      next.lastEvent = `${scorer.name} ghi điểm (${leftScore} – ${rightScore})${
        rally >= 4 ? ` sau pha đôi công ${rally} chạm!` : '.'
      }`;
      addPongLog(next, '🏓', next.lastEvent, rng, scorer.id);
      return { state: next, ok: true };
    }

    case 'next_round':
    case 'reset_game': {
      const next = clonePongState(prevState);
      const isReset = action.type === 'reset_game';
      next.phase = 'playing';
      next.roundNumber = isReset ? 1 : prevState.roundNumber + 1;
      for (const p of next.players) {
        next.scores[p.id] = 0;
        if (isReset) next.roundWins[p.id] = 0;
      }
      next.paddleY = { left: PONG_CENTER_Y, right: PONG_CENTER_Y };
      next.bestRally = 0;
      next.lastRally = 0;
      next.lastScorerId = null;
      next.serveToSide = next.roundNumber % 2 === 0 ? 'left' : 'right';
      next.winnerId = null;
      next.lastBanner = `🔄 VÁN ${next.roundNumber} BẮT ĐẦU!`;
      next.lastEvent = `${actor.name} bắt đầu ván #${next.roundNumber} Bóng Bàn Neon!`;
      addPongLog(next, '🔄', next.lastEvent, rng, actor.id);
      return { state: next, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}

/**
 * Live 60fps Human-vs-Bot matches are driven by the Canvas `stepPongFrame` loop (returns null so server doesn't interfere).
 * In pure Bot-vs-Bot stress simulations (every player is a Bot), cleanly starts & simulates points to `game_over` with 0 stalls!
 */
export function getNextPongBotAction(state: PongState): PongAction | null {
  if (state.phase === 'game_over') {
    return null;
  }
  if (!state.players.every((p) => p.isBot)) {
    return null;
  }

  if (state.phase === 'ready') {
    return { type: 'start_match', playerId: state.players[0].id };
  }

  const totalPoints =
    (state.scores[state.players[0].id] ?? 0) + (state.scores[state.players[1].id] ?? 0);
  const scorerIdx = (totalPoints + state.roundNumber) % 3 === 0 ? 1 : 0;
  return {
    type: 'score_goal',
    playerId: state.players[0].id,
    scorerId: state.players[scorerIdx].id,
    rallyCount: 3 + (totalPoints % 7),
  };
}
