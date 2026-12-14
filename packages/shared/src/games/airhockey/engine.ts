import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_AIR_HOCKEY_SETTINGS,
  type AirHockeyAction,
  type AirHockeyActionResult,
  type AirHockeyBotLevel,
  type AirHockeyPlayer,
  type AirHockeySettings,
  type AirHockeySide,
  type AirHockeyState,
  type AirHockeyTargetScore,
} from './types.js';

let airHockeyLogCounter = 1;

function addAirHockeyLog(
  state: AirHockeyState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `ah_log_${rng.now()}_${airHockeyLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 60);
}

function cloneAirHockeyState(state: AirHockeyState): AirHockeyState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    roundWins: { ...state.roundWins },
    logs: [...state.logs],
  };
}

function normalizeAirHockeySettings(partial?: Partial<AirHockeySettings>): AirHockeySettings {
  const targetScore: AirHockeyTargetScore =
    partial?.targetScore === 5 || partial?.targetScore === 7 || partial?.targetScore === 10
      ? partial.targetScore
      : DEFAULT_AIR_HOCKEY_SETTINGS.targetScore;
  const botLevel: AirHockeyBotLevel =
    partial?.botLevel === 'chill' || partial?.botLevel === 'normal' || partial?.botLevel === 'pro'
      ? partial.botLevel
      : DEFAULT_AIR_HOCKEY_SETTINGS.botLevel;
  return { targetScore, botLevel };
}

export function getAirHockeyPlayer(
  state: AirHockeyState,
  playerId: string
): AirHockeyPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getAirHockeyPlayerBySide(
  state: AirHockeyState,
  side: AirHockeySide
): AirHockeyPlayer {
  return state.players.find((p) => p.side === side) ?? state.players[0];
}

export function createInitialAirHockeyState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<AirHockeySettings>,
  rng: RngProvider = defaultRng
): AirHockeyState {
  if (playerInputs.length < 2) {
    throw new Error('Cần 2 người chơi để bắt đầu trận Khúc Côn Cầu Bàn.');
  }

  const settings = normalizeAirHockeySettings(partialSettings);
  const twoInputs = playerInputs.slice(0, 2);
  const players: AirHockeyPlayer[] = [
    {
      id: twoInputs[0].id,
      name: twoInputs[0].name,
      avatarId: twoInputs[0].avatarId,
      color: twoInputs[0].color || '#F43F5E',
      isBot: Boolean(twoInputs[0].isBot),
      side: 'left',
    },
    {
      id: twoInputs[1].id,
      name: twoInputs[1].name,
      avatarId: twoInputs[1].avatarId,
      color: twoInputs[1].color || '#0EA5E9',
      isBot: Boolean(twoInputs[1].isBot),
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

  const state: AirHockeyState = {
    phase: 'ready',
    settings,
    players,
    scores,
    roundWins,
    round: 1,
    lastScorerId: null,
    lastScoredSide: null,
    serveToSide: null,
    lastBanner: null,
    winnerId: null,
    winReason: null,
    logs: [],
  };

  addAirHockeyLog(
    state,
    '🏒',
    `Sẵn sàng thi đấu Khúc Côn Cầu Bàn! Chạm ${settings.targetScore} bàn để chiến thắng.`,
    rng
  );

  return state;
}

export function applyAirHockeyAction(
  prevState: AirHockeyState,
  action: AirHockeyAction,
  rng: RngProvider = defaultRng
): AirHockeyActionResult {
  const actor = getAirHockeyPlayer(prevState, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong trận đấu.' };
  }

  if (action.type === 'START_MATCH') {
    if (prevState.phase === 'playing') {
      return { state: prevState, ok: true };
    }
    if (prevState.phase === 'game_over') {
      return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc — hãy chọn Đấu Ván Mới.' };
    }

    const next = cloneAirHockeyState(prevState);
    next.phase = 'playing';
    next.lastBanner = '🏒 BẮT ĐẦU TRẬN ĐẤU!';
    addAirHockeyLog(next, '🏒', `${actor.name} phát bóng mở màn trận đấu!`, rng, actor.id);
    return { state: next, ok: true };
  }

  if (action.type === 'SCORE_GOAL') {
    if (prevState.phase === 'game_over') {
      return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc.' };
    }

    const scorer = getAirHockeyPlayer(prevState, action.scorerId);
    if (!scorer) {
      return { state: prevState, ok: false, error: 'Người ghi bàn không hợp lệ.' };
    }

    const next = cloneAirHockeyState(prevState);
    next.phase = 'playing';
    next.scores[scorer.id] = (next.scores[scorer.id] ?? 0) + 1;
    next.lastScorerId = scorer.id;
    next.lastScoredSide = scorer.side;
    // Give serve to the side that conceded the goal
    next.serveToSide = scorer.side === 'left' ? 'right' : 'left';

    const leftPlayer = next.players[0];
    const rightPlayer = next.players[1];
    const leftScore = next.scores[leftPlayer.id] ?? 0;
    const rightScore = next.scores[rightPlayer.id] ?? 0;

    if (next.scores[scorer.id] >= next.settings.targetScore) {
      next.phase = 'game_over';
      next.winnerId = scorer.id;
      next.roundWins[scorer.id] = (next.roundWins[scorer.id] ?? 0) + 1;
      next.winReason = `${scorer.name} thắng chung cuộc ${leftScore} – ${rightScore}!`;
      next.lastBanner = `🏆 ${scorer.name} CHIẾN THẮNG!`;
      addAirHockeyLog(
        next,
        '🏆',
        `${scorer.name} ghi bàn quyết định (${leftScore}–${rightScore}) và giành chiến thắng!`,
        rng,
        scorer.id
      );
      return { state: next, ok: true };
    }

    next.lastBanner = `🚨 VÀO!! ${scorer.name} (${leftScore} – ${rightScore})`;
    addAirHockeyLog(
      next,
      '🚨',
      `${scorer.name} ghi bàn! Tỷ số hiện tại: ${leftScore} – ${rightScore}.`,
      rng,
      scorer.id
    );
    return { state: next, ok: true };
  }

  if (action.type === 'REMATCH') {
    const next = cloneAirHockeyState(prevState);
    next.phase = 'playing';
    next.round += 1;
    for (const p of next.players) {
      next.scores[p.id] = 0;
    }
    next.lastScorerId = null;
    next.lastScoredSide = null;
    next.serveToSide = null;
    next.winnerId = null;
    next.winReason = null;
    next.lastBanner = `🔄 VÁN ${next.round} BẮT ĐẦU!`;
    addAirHockeyLog(next, '🔄', `${actor.name} bắt đầu ván ${next.round}!`, rng, actor.id);
    return { state: next, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
}

/**
 * Air Hockey physics run locally at 60fps in the canvas;
 * this bot hook cleanly auto-starts pure bot-only rooms if needed and never stalls.
 */
export function getNextAirHockeyBotAction(state: AirHockeyState): AirHockeyAction | null {
  if (state.phase === 'ready' && state.players.every((p) => p.isBot)) {
    return { type: 'START_MATCH', playerId: state.players[0].id };
  }
  return null;
}
