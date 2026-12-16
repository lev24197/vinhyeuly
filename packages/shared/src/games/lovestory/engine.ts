import {
  getLoveStoryRating,
  getLoveStoryScenario,
  isValidLoveStoryId,
} from './stories.js';
import {
  DEFAULT_LOVE_STORY_SETTINGS,
  type CompiledStoryParagraph,
  type GameLogEntry,
  type LoveStoryAction,
  type LoveStoryActionResult,
  type LoveStoryChapter,
  type LoveStoryPlayer,
  type LoveStoryPlayerInput,
  type LoveStoryScenarioId,
  type LoveStorySettings,
  type LoveStoryState,
  type RngProvider,
} from './types.js';

const defaultStoryRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<LoveStorySettings>): LoveStorySettings {
  const storyId: LoveStoryScenarioId = isValidLoveStoryId(partial?.storyId)
    ? partial.storyId
    : DEFAULT_LOVE_STORY_SETTINGS.storyId;
  return { storyId };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '📖',
  playerId?: string
): GameLogEntry {
  return {
    id: `ls_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly LoveStoryPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

function buildFreshPlayers(inputs: readonly LoveStoryPlayerInput[]): LoveStoryPlayer[] {
  return inputs.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    score: 0,
    matchedChapters: 0,
  }));
}

function weaveChapterParagraph(
  chapter: LoveStoryChapter,
  players: readonly LoveStoryPlayer[],
  submissions: Record<string, string>
): CompiledStoryParagraph {
  const chosenEntries = players
    .map((p) => {
      const optId = submissions[p.id];
      const opt = chapter.options.find((o) => o.id === optId) ?? chapter.options[0];
      return { player: p, option: opt };
    });

  const uniqueOptIds = new Set(chosenEntries.map((c) => c.option.id));
  const matchedTwists = chosenEntries.length >= 2 && uniqueOptIds.size === 1;

  let romanceGain = 0;
  let comedyGain = 0;
  for (const entry of chosenEntries) {
    romanceGain += entry.option.romancePts;
    comedyGain += entry.option.comedyPts;
  }
  if (matchedTwists) {
    romanceGain += 15;
  }

  let text = '';
  if (chosenEntries.length === 1) {
    const only = chosenEntries[0];
    text = `${only.player.name} ${only.option.snippet}.`;
  } else if (matchedTwists) {
    const names = chosenEntries.map((c) => c.player.name).join(' và ');
    text = `✨ Thần giao cách cảm! Cả ${names} không hẹn mà cùng ${chosenEntries[0].option.snippet}!`;
  } else {
    const first = chosenEntries[0];
    const second = chosenEntries[1];
    text = `${first.player.name} vừa ${first.option.snippet}, chưa kịp hoàn hồn thì ${second.player.name} đã ${second.option.snippet} — tạo nên khoảnh khắc vừa ngọt vừa cười bể bụng!`;
  }

  return {
    chapterIndex: chapter.chapterIndex,
    chapterTitle: chapter.title,
    text,
    chosenByNames: chosenEntries.map((c) => `${c.player.name} (${c.option.emoji})`),
    matchedTwists,
    romanceGain,
    comedyGain,
  };
}

export function createInitialLoveStoryState(
  playerInputs: readonly LoveStoryPlayerInput[],
  partialSettings?: Partial<LoveStorySettings>,
  rng: RngProvider = defaultStoryRng
): LoveStoryState {
  const settings = normalizeSettings(partialSettings);
  const scenario = getLoveStoryScenario(settings.storyId);
  const now = rng.now();

  const safeInputs: LoveStoryPlayerInput[] =
    playerInputs.length >= 1
      ? [...playerInputs]
      : [
          { id: 'p1', name: 'Bé Gấu', avatarId: 'bear', color: '#E11D48', isBot: false },
          { id: 'bot_1', name: 'Bé Thỏ AI', avatarId: 'bunny', color: '#2563EB', isBot: true },
        ];

  const players = buildFreshPlayers(safeInputs);
  const firstChapter = scenario.chapters[0];
  const msg = `📖 Bắt đầu "${scenario.emoji} ${scenario.title}" — Chọn tình tiết bí mật cho Chương 1!`;

  return {
    phase: 'choosing',
    settings,
    storyId: scenario.id,
    storyTitle: scenario.title,
    storyEmoji: scenario.emoji,
    chapterIndex: 0,
    totalChapters: scenario.chapters.length,
    currentChapter: firstChapter,
    submissions: {},
    compiledParagraphs: [],
    romanceScore: 0,
    comedyScore: 0,
    players,
    scores: buildScoresMap(players),
    winnerId: null,
    winReason: null,
    statusText: msg,
    lastEvent: msg,
    logs: [createLog(msg, now, 0, '📖')],
    updatedAt: now,
  };
}

export function applyLoveStoryAction(
  state: LoveStoryState,
  action: LoveStoryAction,
  rng: RngProvider = defaultStoryRng
): LoveStoryActionResult {
  if (!action || typeof action !== 'object' || !('type' in action)) {
    return { ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const nextStoryId: LoveStoryScenarioId =
      action.type === 'REMATCH' && isValidLoveStoryId(action.storyId)
        ? action.storyId
        : state.storyId;
    const fresh = createInitialLoveStoryState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      { storyId: nextStoryId },
      rng
    );
    return { ok: true, state: fresh };
  }

  if (action.type === 'CHANGE_STORY') {
    if (!isValidLoveStoryId(action.storyId)) {
      return { ok: false, error: 'Kịch bản truyện không tồn tại.' };
    }
    const switched = createInitialLoveStoryState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      { storyId: action.storyId },
      rng
    );
    return { ok: true, state: switched };
  }

  const playerIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (playerIdx === -1) {
    return { ok: false, error: 'Không tìm thấy người chơi trong phòng.' };
  }

  if (action.type === 'SUBMIT_TWIST') {
    if (state.phase !== 'choosing') {
      return { ok: false, error: 'Hiện không phải lúc chọn tình tiết.' };
    }
    if (state.submissions[action.playerId] !== undefined) {
      return { ok: false, error: 'Bạn đã khóa tình tiết cho chương này rồi.' };
    }
    const validOpt = state.currentChapter.options.find((o) => o.id === action.optionId);
    if (!validOpt) {
      return { ok: false, error: 'Tình tiết không hợp lệ cho chương hiện tại.' };
    }

    const nextSubmissions = { ...state.submissions, [action.playerId]: validOpt.id };
    const allSubmitted = state.players.every((p) => nextSubmissions[p.id] !== undefined);

    if (!allSubmitted) {
      const actor = state.players[playerIdx];
      const waitMsg = `🔒 ${actor.name} đã khóa tình tiết bí mật — đang chờ người thương!`;
      return {
        ok: true,
        state: {
          ...state,
          submissions: nextSubmissions,
          statusText: waitMsg,
          lastEvent: waitMsg,
          updatedAt: now,
        },
      };
    }

    // All players submitted -> weave chapter paragraph & transition to 'reveal'!
    const compiled = weaveChapterParagraph(state.currentChapter, state.players, nextSubmissions);
    const nextRomance = state.romanceScore + compiled.romanceGain;
    const nextComedy = state.comedyScore + compiled.comedyGain;

    const nextPlayers = state.players.map((p) => {
      const chosen = state.currentChapter.options.find((o) => o.id === nextSubmissions[p.id]);
      const basePts = chosen ? chosen.romancePts + chosen.comedyPts : 20;
      const syncBonus = compiled.matchedTwists ? 20 : 0;
      return {
        ...p,
        score: p.score + basePts + syncBonus,
        matchedChapters: compiled.matchedTwists ? p.matchedChapters + 1 : p.matchedChapters,
      };
    });

    const revealMsg = compiled.matchedTwists
      ? `💕 Đồng điệu 100%! Cả hai cùng viết nên ${state.currentChapter.title}!`
      : `📖 ${state.currentChapter.title} đã hoàn thành đầy bất ngờ!`;

    return {
      ok: true,
      state: {
        ...state,
        phase: 'reveal',
        submissions: nextSubmissions,
        compiledParagraphs: [...state.compiledParagraphs, compiled],
        romanceScore: nextRomance,
        comedyScore: nextComedy,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: revealMsg,
        lastEvent: revealMsg,
        logs: [...state.logs, createLog(revealMsg, now, state.logs.length, '📖')].slice(-40),
        updatedAt: now,
      },
    };
  }

  if (action.type === 'NEXT_CHAPTER') {
    if (state.phase !== 'reveal') {
      return { ok: false, error: 'Chưa thể chuyển sang chương tiếp theo.' };
    }

    const scenario = getLoveStoryScenario(state.storyId);
    const nextIndex = state.chapterIndex + 1;

    if (nextIndex >= scenario.chapters.length) {
      const rating = getLoveStoryRating(state.romanceScore, state.comedyScore);
      const ranked = [...state.players].sort((a, b) => b.score - a.score);
      const top = ranked[0];
      const second = ranked[1];
      const isTie = Boolean(second && top.score === second.score);
      const winnerId = isTie ? null : top?.id ?? null;
      const winReason = `${rating.emoji} Hoàn thành "${scenario.title}" — Danh hiệu: ${rating.badge}!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'game_over',
          winnerId,
          winReason,
          statusText: winReason,
          lastEvent: winReason,
          logs: [...state.logs, createLog(winReason, now, state.logs.length, rating.emoji)].slice(-40),
          updatedAt: now,
        },
      };
    }

    const nextChapter = scenario.chapters[nextIndex];
    const nextMsg = `📖 ${nextChapter.title} — Chọn tình tiết bí mật của bạn!`;

    return {
      ok: true,
      state: {
        ...state,
        phase: 'choosing',
        chapterIndex: nextIndex,
        currentChapter: nextChapter,
        submissions: {},
        statusText: nextMsg,
        lastEvent: nextMsg,
        updatedAt: now,
      },
    };
  }

  return { ok: false, error: 'Loại hành động không được hỗ trợ.' };
}
