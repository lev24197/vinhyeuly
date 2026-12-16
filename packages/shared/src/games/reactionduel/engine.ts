import {
  DEFAULT_REACTION_DUEL_SETTINGS,
  type GameLogEntry,
  type ReactionDuelAction,
  type ReactionDuelActionResult,
  type ReactionDuelPlayer,
  type ReactionDuelPlayerInput,
  type ReactionDuelRoundRecord,
  type ReactionDuelSettings,
  type ReactionDuelState,
  type RngProvider,
} from './types.js';

const defaultReactionRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<ReactionDuelSettings>): ReactionDuelSettings {
  const targetWins = Math.max(
    1,
    Math.min(7, Math.floor(partial?.targetWins ?? DEFAULT_REACTION_DUEL_SETTINGS.targetWins))
  );
  return { targetWins };
}

function sanitizeMs(ms: number | null | undefined): number | null {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return null;
  return Math.max(10, Math.min(9999, Math.round(ms)));
}

export function getReactionReflexRating(ms: number): { label: string; emoji: string } {
  if (ms <= 220) return { label: 'Siêu Nhân!', emoji: '⚡' };
  if (ms <= 290) return { label: 'Cực Nhạy!', emoji: '🔥' };
  if (ms <= 380) return { label: 'Rất Tốt!', emoji: '✨' };
  return { label: 'Khá Ổn!', emoji: '😊' };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '⚡',
  playerId?: string
): GameLogEntry {
  return {
    id: `rx_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly ReactionDuelPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.wins;
  }
  return scores;
}

function buildFreshPlayers(inputs: readonly ReactionDuelPlayerInput[]): ReactionDuelPlayer[] {
  return inputs.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    wins: 0,
    bestMs: null,
    lastMs: null,
    falseStarts: 0,
  }));
}

export function createInitialReactionDuelState(
  playerInputs: readonly ReactionDuelPlayerInput[],
  partialSettings?: Partial<ReactionDuelSettings>,
  rng: RngProvider = defaultReactionRng
): ReactionDuelState {
  const settings = normalizeSettings(partialSettings);
  const now = rng.now();

  const safeInputs: ReactionDuelPlayerInput[] =
    playerInputs.length >= 1
      ? [...playerInputs]
      : [
          { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48', isBot: false },
          { id: 'bot_1', name: 'Bé Thỏ AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
        ];

  const players = buildFreshPlayers(safeInputs);
  const msg = `⚡ Phản Xạ Tia Chớp BO${settings.targetWins * 2 - 1} — Ai chạm ${settings.targetWins} điểm trước sẽ thắng!`;

  return {
    phase: 'ready',
    settings,
    roundNumber: 1,
    roundWinnerId: null,
    players,
    scores: buildScoresMap(players),
    history: [],
    winnerId: null,
    winReason: null,
    statusText: msg,
    lastEvent: msg,
    logs: [createLog(msg, now, 0, '⚡')],
    updatedAt: now,
  };
}

export function applyReactionDuelAction(
  state: ReactionDuelState,
  action: ReactionDuelAction,
  rng: RngProvider = defaultReactionRng
): ReactionDuelActionResult {
  if (!action || typeof action !== 'object' || !('type' in action)) {
    return { ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const fresh = createInitialReactionDuelState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      state.settings,
      rng
    );
    return { ok: true, state: fresh };
  }

  if (action.type === 'NEXT_ROUND' || action.type === 'next_round') {
    if (state.phase !== 'round_over') {
      return { ok: false, error: 'Chưa thể chuyển sang hiệp tiếp theo.' };
    }
    const nextRound = state.roundNumber + 1;
    const msg = `⚡ Hiệp ${nextRound} sẵn sàng — Tập trung chờ đèn XANH lá nhé!`;
    return {
      ok: true,
      state: {
        ...state,
        phase: 'ready',
        roundNumber: nextRound,
        roundWinnerId: null,
        statusText: msg,
        lastEvent: msg,
        logs: [...state.logs, createLog(msg, now, state.logs.length, '⚡')].slice(-40),
        updatedAt: now,
      },
    };
  }

  if (action.type === 'SUBMIT_ROUND_RESULT') {
    if (state.phase !== 'ready') {
      return { ok: false, error: 'Hiệp đấu không ở trạng thái chờ kết quả.' };
    }

    const actor = state.players.find((p) => p.id === action.playerId);
    if (!actor) {
      return { ok: false, error: 'Không tìm thấy người chơi trong phòng.' };
    }
    const rival = state.players.find((p) => p.id !== actor.id) ?? null;

    const myMs = sanitizeMs(action.myMs);
    const rivalMs = sanitizeMs(action.rivalMs);
    const falseStarter = action.falseStartBy
      ? state.players.find((p) => p.id === action.falseStartBy) ?? null
      : null;

    let roundWinnerId: string | null = null;
    let summary = '';

    if (falseStarter) {
      const beneficiary = state.players.find((p) => p.id !== falseStarter.id) ?? null;
      roundWinnerId = beneficiary?.id ?? null;
      summary = beneficiary
        ? `💥 ${falseStarter.name} bấm sớm phạm quy! ${beneficiary.name} ghi 1 điểm!`
        : `💥 ${falseStarter.name} bấm sớm phạm quy!`;
    } else if (!rival) {
      roundWinnerId = actor.id;
      const rating = myMs !== null ? getReactionReflexRating(myMs) : { emoji: '⚡', label: '' };
      summary = `${rating.emoji} ${actor.name} đạt ${myMs ?? 0} ms — ${rating.label}`;
    } else {
      const effMy = myMs ?? 9999;
      const effRival = rivalMs ?? 9999;
      if (effMy < effRival) {
        roundWinnerId = actor.id;
        const rating = getReactionReflexRating(effMy);
        summary = `${rating.emoji} ${actor.name} (${effMy} ms) nhanh hơn ${rival.name} (${effRival} ms)!`;
      } else if (effRival < effMy) {
        roundWinnerId = rival.id;
        const rating = getReactionReflexRating(effRival);
        summary = `${rating.emoji} ${rival.name} (${effRival} ms) nhanh hơn ${actor.name} (${effMy} ms)!`;
      } else {
        roundWinnerId = null;
        summary = `🤝 Hai bạn phản xạ khớp nhau từng mili-giây (${effMy} ms) — Hòa hiệp!`;
      }
    }

    const nextPlayers = state.players.map((p) => {
      const isActor = p.id === actor.id;
      const isRival = rival ? p.id === rival.id : false;
      const measuredMs = falseStarter
        ? null
        : isActor
        ? myMs
        : isRival
        ? rivalMs
        : null;
      const nextBest =
        measuredMs === null
          ? p.bestMs
          : p.bestMs === null
          ? measuredMs
          : Math.min(p.bestMs, measuredMs);
      return {
        ...p,
        wins: roundWinnerId === p.id ? p.wins + 1 : p.wins,
        lastMs: measuredMs ?? p.lastMs,
        bestMs: nextBest,
        falseStarts: falseStarter?.id === p.id ? p.falseStarts + 1 : p.falseStarts,
      };
    });

    const winnerPlayer = roundWinnerId
      ? nextPlayers.find((p) => p.id === roundWinnerId) ?? null
      : null;
    const matchOver = Boolean(winnerPlayer && winnerPlayer.wins >= state.settings.targetWins);

    const record: ReactionDuelRoundRecord = {
      roundNumber: state.roundNumber,
      winnerId: roundWinnerId,
      actorId: actor.id,
      rivalId: rival?.id ?? null,
      myMs: falseStarter ? null : myMs,
      rivalMs: falseStarter ? null : rivalMs,
      falseStartBy: falseStarter?.id ?? null,
      summary,
    };

    const winReason = matchOver && winnerPlayer
      ? `👑 ${winnerPlayer.name} vô địch Phản Xạ Tia Chớp (${winnerPlayer.wins} thắng${
          winnerPlayer.bestMs ? `, kỷ lục ${winnerPlayer.bestMs} ms` : ''
        })!`
      : null;

    return {
      ok: true,
      state: {
        ...state,
        phase: matchOver ? 'game_over' : 'round_over',
        roundWinnerId,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        history: [...state.history, record].slice(-20),
        winnerId: matchOver ? winnerPlayer?.id ?? null : null,
        winReason,
        statusText: winReason ?? summary,
        lastEvent: summary,
        logs: [
          ...state.logs,
          createLog(summary, now, state.logs.length, falseStarter ? '💥' : '⚡', roundWinnerId ?? undefined),
        ].slice(-40),
        updatedAt: now,
      },
    };
  }

  return { ok: false, error: 'Loại hành động không được hỗ trợ.' };
}
