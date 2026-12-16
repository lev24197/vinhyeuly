import {
  generateSongNotes,
  getRhythmSongMeta,
  isValidRhythmSongId,
} from './songs.js';
import {
  DEFAULT_RHYTHM_TAP_SETTINGS,
  type GameLogEntry,
  type RhythmSongId,
  type RhythmTapAction,
  type RhythmTapActionResult,
  type RhythmTapPlayer,
  type RhythmTapPlayerInput,
  type RhythmTapSettings,
  type RhythmTapState,
  type RngProvider,
} from './types.js';

const defaultRhythmRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<RhythmTapSettings>): RhythmTapSettings {
  const songId: RhythmSongId = isValidRhythmSongId(partial?.songId)
    ? partial.songId
    : DEFAULT_RHYTHM_TAP_SETTINGS.songId;
  return { songId };
}

function clampNonNegInt(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.floor(value)));
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🎵',
  playerId?: string
): GameLogEntry {
  return {
    id: `rt_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildFreshPlayers(inputs: readonly RhythmTapPlayerInput[]): RhythmTapPlayer[] {
  return inputs.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    greats: 0,
    misses: 0,
    notesProcessed: 0,
    finished: false,
  }));
}

function buildScoresMap(players: readonly RhythmTapPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

export function createInitialRhythmTapState(
  playerInputs: readonly RhythmTapPlayerInput[],
  partialSettings?: Partial<RhythmTapSettings>,
  rng: RngProvider = defaultRhythmRng
): RhythmTapState {
  const settings = normalizeSettings(partialSettings);
  const songMeta = getRhythmSongMeta(settings.songId);
  const notes = generateSongNotes(settings.songId);
  const now = rng.now();

  const safeInputs: RhythmTapPlayerInput[] =
    playerInputs.length >= 1
      ? [...playerInputs]
      : [
          { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48', isBot: false },
          { id: 'bot_1', name: 'Bé Thỏ AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
        ];

  const players = buildFreshPlayers(safeInputs);
  const startMsg = `🎵 Bắt đầu bản nhạc ${songMeta.emoji} ${songMeta.title} (${notes.length} nốt)!`;

  return {
    phase: 'playing',
    settings,
    songId: songMeta.id,
    totalNotes: notes.length,
    durationMs: songMeta.durationMs,
    players,
    scores: buildScoresMap(players),
    winnerId: null,
    winReason: null,
    statusText: startMsg,
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0)],
    updatedAt: now,
  };
}

function resolveWinner(players: readonly RhythmTapPlayer[]): {
  winnerId: string | null;
  winReason: string;
} {
  if (players.length === 0) {
    return { winnerId: null, winReason: 'Hoàn thành bản nhạc!' };
  }
  if (players.length === 1) {
    const solo = players[0];
    return {
      winnerId: solo.id,
      winReason: `🎵 ${solo.name} hoàn thành bản nhạc với ${solo.score} điểm (Max Combo ×${solo.maxCombo})!`,
    };
  }

  const ranked = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.perfects !== a.perfects) return b.perfects - a.perfects;
    return b.maxCombo - a.maxCombo;
  });

  const top = ranked[0];
  const second = ranked[1];
  const isExactTie =
    top.score === second.score &&
    top.perfects === second.perfects &&
    top.maxCombo === second.maxCombo;

  if (isExactTie) {
    return {
      winnerId: null,
      winReason: `🤝 Hai bạn hoà nhau siêu ăn ý cùng ${top.score} điểm!`,
    };
  }

  return {
    winnerId: top.id,
    winReason: `🏆 ${top.name} chiến thắng bản nhạc với ${top.score} điểm (${top.perfects} Perfect, Combo ×${top.maxCombo})!`,
  };
}

export function applyRhythmTapAction(
  state: RhythmTapState,
  action: RhythmTapAction,
  rng: RngProvider = defaultRhythmRng
): RhythmTapActionResult {
  if (!action || typeof action !== 'object' || !('type' in action)) {
    return { ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const nextSongId: RhythmSongId =
      action.type === 'REMATCH' && isValidRhythmSongId(action.songId)
        ? action.songId
        : state.songId;
    const resetState = createInitialRhythmTapState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      { songId: nextSongId },
      rng
    );
    return { ok: true, state: resetState };
  }

  if (action.type === 'CHANGE_SONG') {
    if (!isValidRhythmSongId(action.songId)) {
      return { ok: false, error: 'Bản nhạc không tồn tại.' };
    }
    const switched = createInitialRhythmTapState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      { songId: action.songId },
      rng
    );
    return { ok: true, state: switched };
  }

  const playerIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (playerIdx === -1) {
    return { ok: false, error: 'Không tìm thấy người chơi trong phòng.' };
  }

  if (state.phase === 'game_over') {
    return { ok: false, error: 'Bản nhạc đã kết thúc — hãy bấm Chơi Lại!' };
  }

  const maxScoreCap = state.totalNotes * 500;
  const maxNotes = state.totalNotes;

  if (action.type === 'REPORT_PROGRESS') {
    const prev = state.players[playerIdx];
    if (prev.finished) {
      return { ok: true, state };
    }
    const perfects = clampNonNegInt(action.perfects, maxNotes);
    const greats = clampNonNegInt(action.greats, Math.max(0, maxNotes - perfects));
    const misses = clampNonNegInt(action.misses, Math.max(0, maxNotes - perfects - greats));
    const notesProcessed = clampNonNegInt(
      action.notesProcessed ?? perfects + greats + misses,
      maxNotes
    );
    const score = Math.max(prev.score, clampNonNegInt(action.score, maxScoreCap));
    const combo = clampNonNegInt(action.combo, maxNotes);
    const maxCombo = Math.max(prev.maxCombo, clampNonNegInt(action.maxCombo, maxNotes), combo);

    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIdx
        ? {
            ...p,
            score,
            combo,
            maxCombo,
            perfects,
            greats,
            misses,
            notesProcessed,
          }
        : p
    );

    return {
      ok: true,
      state: {
        ...state,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        updatedAt: now,
      },
    };
  }

  if (action.type === 'FINISH_SONG') {
    const prev = state.players[playerIdx];
    if (prev.finished) {
      return { ok: true, state };
    }

    const perfects = clampNonNegInt(action.perfects, maxNotes);
    const greats = clampNonNegInt(action.greats, Math.max(0, maxNotes - perfects));
    const misses = clampNonNegInt(action.misses, Math.max(0, maxNotes - perfects - greats));
    const score = Math.max(prev.score, clampNonNegInt(action.score, maxScoreCap));
    const combo = clampNonNegInt(action.combo, maxNotes);
    const maxCombo = Math.max(prev.maxCombo, clampNonNegInt(action.maxCombo, maxNotes), combo);

    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIdx
        ? {
            ...p,
            score,
            combo,
            maxCombo,
            perfects,
            greats,
            misses,
            notesProcessed: maxNotes,
            finished: true,
          }
        : p
    );

    const finishMsg = `✨ ${prev.name} hoàn thành bản nhạc với ${score} điểm!`;
    const allFinished = nextPlayers.every((p) => p.finished);

    if (allFinished) {
      const { winnerId, winReason } = resolveWinner(nextPlayers);
      const nextLogs = [
        ...state.logs,
        createLog(finishMsg, now, state.logs.length, '✨', prev.id),
        createLog(winReason, now, state.logs.length + 1, '🏆', winnerId ?? undefined),
      ].slice(-40);

      return {
        ok: true,
        state: {
          ...state,
          phase: 'game_over',
          players: nextPlayers,
          scores: buildScoresMap(nextPlayers),
          winnerId,
          winReason,
          statusText: winReason,
          lastEvent: winReason,
          logs: nextLogs,
          updatedAt: now,
        },
      };
    }

    const waitingMsg = `🎵 ${prev.name} đã về đích (${score}đ) — đang chờ người thương hoàn thành!`;
    const nextLogs = [
      ...state.logs,
      createLog(finishMsg, now, state.logs.length, '🎵', prev.id),
    ].slice(-40);

    return {
      ok: true,
      state: {
        ...state,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: waitingMsg,
        lastEvent: finishMsg,
        logs: nextLogs,
        updatedAt: now,
      },
    };
  }

  return { ok: false, error: 'Loại hành động không được hỗ trợ.' };
}
