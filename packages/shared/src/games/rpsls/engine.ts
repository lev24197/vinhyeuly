import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_RPSLS_SETTINGS,
  RPSLS_CHOICES,
  RPSLS_CLASSIC_CHOICES,
  RPSLS_ELEMENTS_CHOICES,
  type RpslsAction,
  type RpslsActionResult,
  type RpslsChoice,
  type RpslsChoiceMeta,
  type RpslsMode,
  type RpslsPlayer,
  type RpslsRoundOutcome,
  type RpslsSettings,
  type RpslsState,
} from './types.js';

const PLAYER_COLORS = ['#fb7185', '#38bdf8', '#fbbf24', '#a78bfa'];

const CHOICE_META_BY_ID: Record<RpslsChoice, RpslsChoiceMeta> = {
  scissors: RPSLS_CHOICES[0],
  rock: RPSLS_CHOICES[1],
  paper: RPSLS_CHOICES[2],
  lizard: RPSLS_CHOICES[3],
  spock: RPSLS_CHOICES[4],
};

/**
 * Exact 10 winning matchups of Rock-Paper-Scissors-Lizard-Spock.
 * Key format: `${winner}:${loser}` -> vivid Vietnamese flavor text.
 */
const WIN_FLAVOR_TABLE: Record<string, string> = {
  'scissors:paper': 'Kéo cắt đứt Bao!',
  'scissors:lizard': 'Kéo hạ gục Thằn Lằn!',
  'paper:rock': 'Bao bọc kín Búa!',
  'paper:spock': 'Bao bác bỏ Spock!',
  'rock:scissors': 'Búa đập nát Kéo!',
  'rock:lizard': 'Búa đè bẹp Thằn Lằn!',
  'lizard:spock': 'Thằn Lằn hạ độc Spock!',
  'lizard:paper': 'Thằn Lằn ăn gọn Bao!',
  'spock:scissors': 'Spock bẻ gãy Kéo!',
  'spock:rock': 'Spock làm bốc hơi Búa!',
};

export interface RpslsPairResolution {
  outcome: 'a' | 'b' | 'draw';
  winningChoice: RpslsChoice | null;
  losingChoice: RpslsChoice | null;
  flavorText: string;
}

export function getAllowedRpslsChoices(mode: RpslsMode): readonly RpslsChoice[] {
  return mode === 'elements5' ? RPSLS_ELEMENTS_CHOICES : RPSLS_CLASSIC_CHOICES;
}

export function getRpslsChoiceMeta(choice: RpslsChoice): RpslsChoiceMeta {
  return CHOICE_META_BY_ID[choice];
}

export function resolveRpslsPair(a: RpslsChoice, b: RpslsChoice): RpslsPairResolution {
  if (a === b) {
    const meta = getRpslsChoiceMeta(a);
    return {
      outcome: 'draw',
      winningChoice: null,
      losingChoice: null,
      flavorText: `Cùng ra ${meta.name} — Hòa cân não!`,
    };
  }

  const aWinsText = WIN_FLAVOR_TABLE[`${a}:${b}`];
  if (aWinsText) {
    return {
      outcome: 'a',
      winningChoice: a,
      losingChoice: b,
      flavorText: aWinsText,
    };
  }

  const bWinsText = WIN_FLAVOR_TABLE[`${b}:${a}`];
  return {
    outcome: 'b',
    winningChoice: b,
    losingChoice: a,
    flavorText: bWinsText ?? `${getRpslsChoiceMeta(b).name} thắng ${getRpslsChoiceMeta(a).name}!`,
  };
}

export function getRpslsPlayer(
  state: RpslsState,
  playerId: string,
): RpslsPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function makeScoresRecord(players: readonly RpslsPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const player of players) {
    scores[player.id] = player.wins;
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
  const next: GameLogEntry = {
    id: `rpsls-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [next, ...logs].slice(0, 40);
}

function normalizeSettings(partial?: Partial<RpslsSettings>): RpslsSettings {
  const mode: RpslsMode = partial?.mode === 'elements5' ? 'elements5' : 'classic3';
  const rawTarget = partial?.targetWins ?? DEFAULT_RPSLS_SETTINGS.targetWins;
  const targetWins = Math.max(1, Math.min(9, Math.floor(rawTarget)));
  return { mode, targetWins };
}

function buildFreshPlayers(players: readonly CreatePlayerInput[]): RpslsPlayer[] {
  return players.slice(0, 2).map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    wins: 0,
    streak: 0,
    bestStreak: 0,
    bluffText: null,
  }));
}

export function createInitialRpslsState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<RpslsSettings>,
  rng: RngProvider = defaultRng,
): RpslsState {
  const settings = normalizeSettings(settingsInput);
  const players = buildFreshPlayers(playersInput);
  const modeLabel = settings.mode === 'elements5' ? '5 Nguyên Tố' : '3 Cửa Cổ Điển';
  const now = rng.now();

  return {
    phase: 'choosing',
    mode: settings.mode,
    targetWins: settings.targetWins,
    settings,
    roundNumber: 1,
    players,
    submissions: {},
    scores: makeScoresRecord(players),
    lastOutcome: null,
    history: [],
    lastBanner: null,
    winnerId: null,
    statusText: `Hiệp 1 (${modeLabel} · Chạm ${settings.targetWins}): Chọn chiêu bí mật!`,
    logs: appendLog(
      [],
      '✌️',
      `Bắt đầu Kéo Búa Bao Siêu Cấp (${modeLabel}, chạm ${settings.targetWins} điểm thắng).`,
      rng,
    ),
    updatedAt: now,
  };
}

function resetMatchState(
  state: RpslsState,
  nextMode: RpslsMode,
  banner: string,
  logText: string,
  rng: RngProvider,
): RpslsState {
  const settings: RpslsSettings = {
    mode: nextMode,
    targetWins: state.targetWins,
  };
  const resetPlayers: RpslsPlayer[] = state.players.map((p) => ({
    ...p,
    wins: 0,
    streak: 0,
    bestStreak: 0,
    bluffText: null,
  }));
  const modeLabel = nextMode === 'elements5' ? '5 Nguyên Tố' : '3 Cửa Cổ Điển';

  return {
    phase: 'choosing',
    mode: nextMode,
    targetWins: state.targetWins,
    settings,
    roundNumber: 1,
    players: resetPlayers,
    submissions: {},
    scores: makeScoresRecord(resetPlayers),
    lastOutcome: null,
    history: [],
    lastBanner: banner,
    winnerId: null,
    statusText: `Hiệp 1 (${modeLabel} · Chạm ${state.targetWins}): Chọn chiêu bí mật!`,
    logs: appendLog(state.logs, '⚡', logText, rng),
    updatedAt: rng.now(),
  };
}

export function applyRpslsAction(
  state: RpslsState,
  action: RpslsAction,
  rng: RngProvider = defaultRng,
): RpslsActionResult {
  const actor = getRpslsPlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  switch (action.type) {
    case 'SEND_BLUFF': {
      if (state.phase !== 'choosing') {
        return { state, ok: false, error: 'Chỉ tung đòn tâm lý khi đang chọn chiêu.' };
      }
      const cleaned = action.text.trim().slice(0, 60);
      if (!cleaned) {
        return { state, ok: false, error: 'Nội dung đòn tâm lý trống.' };
      }
      const nextPlayers = state.players.map((p) =>
        p.id === actor.id ? { ...p, bluffText: cleaned } : p,
      );
      return {
        ok: true,
        state: {
          ...state,
          players: nextPlayers,
          logs: appendLog(state.logs, '😏', `${actor.name} tung hỏa mù: "${cleaned}"`, rng, actor.id),
          updatedAt: rng.now(),
        },
      };
    }

    case 'SUBMIT_CHOICE': {
      if (state.phase !== 'choosing') {
        return { state, ok: false, error: 'Hiệp này đã khóa xong chiêu rồi.' };
      }
      const allowed = getAllowedRpslsChoices(state.mode);
      if (!allowed.includes(action.choice)) {
        return {
          state,
          ok: false,
          error: 'Chiêu này chỉ mở trong chế độ 5 Nguyên Tố.',
        };
      }
      if (state.submissions[actor.id]) {
        return { state, ok: false, error: 'Bạn đã khóa chiêu bí mật hiệp này rồi.' };
      }

      const nextSubmissions: Record<string, RpslsChoice> = {
        ...state.submissions,
        [actor.id]: action.choice,
      };

      const allLocked =
        state.players.length >= 2 &&
        state.players.every((p) => Boolean(nextSubmissions[p.id]));

      if (!allLocked) {
        return {
          ok: true,
          state: {
            ...state,
            submissions: nextSubmissions,
            statusText: `${actor.name} đã khóa chiêu bí mật! Chờ đối thủ...`,
            logs: appendLog(
              state.logs,
              '🔒',
              `${actor.name} đã khóa chiêu bí mật.`,
              rng,
              actor.id,
            ),
            updatedAt: rng.now(),
          },
        };
      }

      const p0 = state.players[0];
      const p1 = state.players[1];
      const c0 = nextSubmissions[p0.id];
      const c1 = nextSubmissions[p1.id];
      const resolution = resolveRpslsPair(c0, c1);

      let roundWinnerId: string | null = null;
      let roundLoserId: string | null = null;
      if (resolution.outcome === 'a') {
        roundWinnerId = p0.id;
        roundLoserId = p1.id;
      } else if (resolution.outcome === 'b') {
        roundWinnerId = p1.id;
        roundLoserId = p0.id;
      }

      const nextPlayers = state.players.map((p) => {
        if (roundWinnerId === null) {
          return p;
        }
        if (p.id === roundWinnerId) {
          const nextStreak = p.streak + 1;
          return {
            ...p,
            wins: p.wins + 1,
            streak: nextStreak,
            bestStreak: Math.max(p.bestStreak, nextStreak),
          };
        }
        return {
          ...p,
          streak: 0,
        };
      });

      const roundWinner = roundWinnerId
        ? nextPlayers.find((p) => p.id === roundWinnerId) ?? null
        : null;

      let calloutText = '🤝 HÒA CÂN NÃO!';
      if (roundWinner) {
        if (roundWinner.wins >= state.targetWins) {
          calloutText = `👑 ${roundWinner.name.toUpperCase()} CHẠM ĐỈNH!`;
        } else if (roundWinner.streak >= 3) {
          calloutText = `🔥 CHUỖI THẮNG ×${roundWinner.streak}!`;
        } else if (roundWinner.streak === 2) {
          calloutText = '⚡ CÚ ĐÚP LIÊN TIẾP!';
        } else {
          calloutText = '💥 ĐẬP TAN!';
        }
      }

      const outcome: RpslsRoundOutcome = {
        roundNumber: state.roundNumber,
        choices: { ...nextSubmissions },
        winnerId: roundWinnerId,
        loserId: roundLoserId,
        isDraw: roundWinnerId === null,
        winningChoice: resolution.winningChoice,
        losingChoice: resolution.losingChoice,
        flavorText: resolution.flavorText,
        calloutText,
      };

      const statusText = roundWinner
        ? `${resolution.flavorText} ${roundWinner.name} thắng hiệp ${state.roundNumber}!`
        : `${resolution.flavorText}`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'reveal',
          players: nextPlayers,
          submissions: nextSubmissions,
          scores: makeScoresRecord(nextPlayers),
          lastOutcome: outcome,
          history: [...state.history.slice(-19), outcome],
          lastBanner: calloutText,
          statusText,
          logs: appendLog(
            state.logs,
            roundWinnerId ? '💥' : '🤝',
            `Hiệp ${state.roundNumber}: ${p0.name} (${getRpslsChoiceMeta(c0).name}) vs ${p1.name} (${getRpslsChoiceMeta(c1).name}) — ${resolution.flavorText}`,
            rng,
            roundWinnerId ?? undefined,
          ),
          updatedAt: rng.now(),
        },
      };
    }

    case 'NEXT_ROUND': {
      if (state.phase !== 'reveal') {
        return { state, ok: false, error: 'Chưa đến lúc sang hiệp mới.' };
      }

      const matchWinner = state.players.find((p) => p.wins >= state.targetWins);
      if (matchWinner) {
        const banner = `👑 ${matchWinner.name} VÔ ĐỊCH!`;
        return {
          ok: true,
          state: {
            ...state,
            phase: 'game_over',
            winnerId: matchWinner.id,
            lastBanner: banner,
            statusText: `${matchWinner.name} thắng chung cuộc ${matchWinner.wins} điểm!`,
            logs: appendLog(
              state.logs,
              '👑',
              `${matchWinner.name} vô địch Kéo Búa Bao Siêu Cấp!`,
              rng,
              matchWinner.id,
            ),
            updatedAt: rng.now(),
          },
        };
      }

      const nextRound = state.roundNumber + 1;
      const clearedPlayers = state.players.map((p) => ({ ...p, bluffText: null }));
      return {
        ok: true,
        state: {
          ...state,
          phase: 'choosing',
          roundNumber: nextRound,
          players: clearedPlayers,
          submissions: {},
          lastBanner: null,
          statusText: `Hiệp ${nextRound}: Chọn chiêu bí mật!`,
          logs: appendLog(state.logs, '🎯', `Bước vào hiệp ${nextRound}.`, rng),
          updatedAt: rng.now(),
        },
      };
    }

    case 'SWITCH_MODE': {
      const targetMode: RpslsMode = action.mode === 'elements5' ? 'elements5' : 'classic3';
      const label = targetMode === 'elements5' ? '5 Nguyên Tố' : '3 Cửa Cổ Điển';
      const banner =
        targetMode === 'elements5' ? '⚡ CHẾ ĐỘ 5 NGUYÊN TỐ!' : '✌️ CHẾ ĐỘ 3 CỬA CỔ ĐIỂN!';
      return {
        ok: true,
        state: resetMatchState(
          state,
          targetMode,
          banner,
          `${actor.name} chuyển sang chế độ ${label} — bắt đầu ván mới.`,
          rng,
        ),
      };
    }

    case 'REMATCH': {
      const label = state.mode === 'elements5' ? '5 Nguyên Tố' : '3 Cửa Cổ Điển';
      return {
        ok: true,
        state: resetMatchState(
          state,
          state.mode,
          '🔥 TÁI ĐẤU!',
          `${actor.name} bắt đầu ván tái đấu (${label}).`,
          rng,
        ),
      };
    }
  }
}
