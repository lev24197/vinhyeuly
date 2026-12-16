import {
  THIS_OR_THAT_PACK_META,
  THIS_OR_THAT_PROMPTS,
  getThisOrThatSyncRank,
  isValidThisOrThatPack,
} from './prompts.js';
import {
  DEFAULT_THIS_OR_THAT_SETTINGS,
  type GameLogEntry,
  type RngProvider,
  type ThisOrThatAction,
  type ThisOrThatActionResult,
  type ThisOrThatPack,
  type ThisOrThatPlayer,
  type ThisOrThatPlayerInput,
  type ThisOrThatPrompt,
  type ThisOrThatRoundRecord,
  type ThisOrThatSettings,
  type ThisOrThatSide,
  type ThisOrThatState,
} from './types.js';

const defaultThisOrThatRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<ThisOrThatSettings>): ThisOrThatSettings {
  const totalRounds = Math.max(
    3,
    Math.min(20, Math.floor(partial?.totalRounds ?? DEFAULT_THIS_OR_THAT_SETTINGS.totalRounds))
  );
  const pack: ThisOrThatPack = isValidThisOrThatPack(partial?.pack)
    ? partial.pack
    : DEFAULT_THIS_OR_THAT_SETTINGS.pack;
  return { totalRounds, pack };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '⚖️',
  playerId?: string
): GameLogEntry {
  return {
    id: `tot_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly ThisOrThatPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

function pickNextPrompt(
  pack: ThisOrThatPack,
  usedPromptIds: readonly string[],
  rng: RngProvider
): ThisOrThatPrompt {
  const pool =
    pack === 'mix'
      ? THIS_OR_THAT_PROMPTS
      : THIS_OR_THAT_PROMPTS.filter((p) => p.pack === pack);
  const safePool = pool.length > 0 ? pool : THIS_OR_THAT_PROMPTS;
  const usedSet = new Set(usedPromptIds);
  const fresh = safePool.filter((p) => !usedSet.has(p.id));
  const candidates = fresh.length > 0 ? fresh : safePool;
  const idx = Math.floor(rng.nextFloat() * candidates.length) % candidates.length;
  const picked = candidates[idx];
  return {
    ...picked,
    optionA: { ...picked.optionA },
    optionB: { ...picked.optionB },
  };
}

function buildFreshMatch(
  inputs: readonly ThisOrThatPlayerInput[],
  settings: ThisOrThatSettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): ThisOrThatState {
  const clamped = inputs.slice(0, 4);
  const players: ThisOrThatPlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#0284C7'),
    isBot: Boolean(p.isBot),
    score: 0,
    matchedCount: 0,
  }));

  const normalizedRoundWins: Record<string, number> = { ...roundWins };
  for (const p of players) {
    if (typeof normalizedRoundWins[p.id] !== 'number') {
      normalizedRoundWins[p.id] = 0;
    }
  }

  const now = rng.now();
  const firstPrompt = pickNextPrompt(settings.pack, [], rng);
  const packMeta = THIS_OR_THAT_PACK_META[settings.pack];
  const startMsg = `Bắt đầu gói ${packMeta.emoji} ${packMeta.label} (${settings.totalRounds} vòng)! Bí mật chọn A hoặc B!`;

  return {
    phase: 'choosing',
    settings,
    pack: settings.pack,
    currentRound: 1,
    totalRounds: settings.totalRounds,
    currentPrompt: firstPrompt,
    submissions: {},
    sameChoicesCount: 0,
    syncPct: 0,
    streak: 0,
    bestStreak: 0,
    lastMatched: null,
    lastPointsAwarded: 0,
    usedPromptIds: [firstPrompt.id],
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    syncRank: null,
    winnerId: null,
    winReason: null,
    statusText: 'Vòng 1 — Bí mật chọn A hoặc B nhé!',
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '⚖️')],
    updatedAt: now,
  };
}

export function createInitialThisOrThatState(
  playerInputs: readonly ThisOrThatPlayerInput[],
  settings?: Partial<ThisOrThatSettings>,
  rng: RngProvider = defaultThisOrThatRng
): ThisOrThatState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyThisOrThatAction(
  state: ThisOrThatState,
  action: ThisOrThatAction,
  rng: RngProvider = defaultThisOrThatRng
): ThisOrThatActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'CHANGE_PACK') {
    if (!isValidThisOrThatPack(action.pack)) {
      return { state, ok: false, error: 'Gói câu hỏi không hợp lệ.' };
    }
    const nextSettings: ThisOrThatSettings = {
      ...state.settings,
      pack: action.pack,
    };
    const nextState = buildFreshMatch(
      state.players,
      nextSettings,
      state.roundWins,
      rng
    );
    const packMeta = THIS_OR_THAT_PACK_META[action.pack];
    const changeMsg = `Đổi sang gói ${packMeta.emoji} ${packMeta.label} — kèo mới bắt đầu!`;
    return {
      state: {
        ...nextState,
        lastEvent: changeMsg,
        logs: [createLog(changeMsg, now, 0, packMeta.emoji, action.playerId)],
      },
      ok: true,
    };
  }

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const requestedPack =
      action.type === 'REMATCH' && isValidThisOrThatPack(action.pack)
        ? action.pack
        : state.pack;
    const nextSettings: ThisOrThatSettings = {
      ...state.settings,
      pack: requestedPack,
    };
    return {
      state: buildFreshMatch(state.players, nextSettings, state.roundWins, rng),
      ok: true,
    };
  }

  if (action.type === 'SUBMIT_SIDE') {
    if (state.phase !== 'choosing') {
      return { state, ok: false, error: 'Vòng này đã mở kết quả rồi.' };
    }
    const player = state.players.find((p) => p.id === action.playerId);
    if (!player) {
      return { state, ok: false, error: 'Không tìm thấy người chơi.' };
    }
    if (action.side !== 'A' && action.side !== 'B') {
      return { state, ok: false, error: 'Lựa chọn phải là A hoặc B.' };
    }
    if (state.submissions[player.id] !== undefined) {
      return { state, ok: false, error: 'Bạn đã chốt lựa chọn vòng này rồi!' };
    }

    const nextSubmissions: Record<string, ThisOrThatSide> = {
      ...state.submissions,
      [player.id]: action.side,
    };

    const allSubmitted =
      state.players.length > 0 &&
      state.players.every((p) => nextSubmissions[p.id] !== undefined);

    if (!allSubmitted) {
      const remaining = state.players.filter((p) => nextSubmissions[p.id] === undefined);
      const lockMsg = `${player.name} đã chốt bí mật! 🔒`;
      return {
        state: {
          ...state,
          submissions: nextSubmissions,
          statusText: `Đang chờ ${remaining.map((p) => p.name).join(', ')} chọn...`,
          lastEvent: lockMsg,
          logs: [
            ...state.logs.slice(-24),
            createLog(lockMsg, now, state.logs.length, '🔒', player.id),
          ],
          updatedAt: now,
        },
        ok: true,
      };
    }

    // All players submitted -> Reveal!
    const chosenSides = state.players.map((p) => nextSubmissions[p.id]);
    const uniqueSides = new Set(chosenSides);
    const matched = state.players.length >= 2 && uniqueSides.size === 1;

    const nextSameChoicesCount = state.sameChoicesCount + (matched ? 1 : 0);
    const nextStreak = matched ? state.streak + 1 : 0;
    const nextBestStreak = Math.max(state.bestStreak, nextStreak);
    const streakBonus = matched && nextStreak >= 2 ? (nextStreak - 1) * 20 : 0;
    const pointsAwarded = matched ? 100 + streakBonus : 20;

    const nextPlayers = state.players.map((p) => ({
      ...p,
      score: p.score + pointsAwarded,
      matchedCount: p.matchedCount + (matched ? 1 : 0),
    }));

    const completedRounds = state.history.length + 1;
    const nextSyncPct = Math.round((nextSameChoicesCount / completedRounds) * 100);

    const record: ThisOrThatRoundRecord = {
      roundNumber: state.currentRound,
      promptId: state.currentPrompt.id,
      pack: state.currentPrompt.pack,
      title: state.currentPrompt.title,
      optionA: { ...state.currentPrompt.optionA },
      optionB: { ...state.currentPrompt.optionB },
      submissions: nextSubmissions,
      matched,
      pointsAwarded,
    };

    const chosenOption =
      chosenSides[0] === 'A' ? state.currentPrompt.optionA : state.currentPrompt.optionB;

    const eventText = matched
      ? `💕 CÙNG GU 100%! (+${pointsAwarded}đ) Cả hai đều mê ${chosenOption.emoji} ${chosenOption.label}!`
      : `😄 TRÁI NGƯỢC DỄ THƯƠNG! (+${pointsAwarded}đ) Mỗi người một gu siêu thú vị!`;

    const statusText = matched
      ? nextStreak >= 2
        ? `💕 CÙNG GU 100%! Chuỗi ${nextStreak} vòng liên tiếp (+${pointsAwarded}đ)!`
        : `💕 CÙNG GU 100%! (+${pointsAwarded}đ)`
      : '😄 TRÁI NGƯỢC DỄ THƯƠNG! Bấm Vòng tiếp theo để đấu kèo mới!';

    return {
      state: {
        ...state,
        phase: 'reveal',
        submissions: nextSubmissions,
        sameChoicesCount: nextSameChoicesCount,
        syncPct: nextSyncPct,
        streak: nextStreak,
        bestStreak: nextBestStreak,
        lastMatched: matched,
        lastPointsAwarded: pointsAwarded,
        history: [...state.history, record],
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText,
        lastEvent: eventText,
        logs: [
          ...state.logs.slice(-24),
          createLog(eventText, now, state.logs.length, matched ? '💕' : '😄'),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'NEXT_ROUND' || action.type === 'next_round') {
    if (state.phase !== 'reveal') {
      return { state, ok: false, error: 'Chưa mở kết quả vòng hiện tại.' };
    }

    if (state.currentRound >= state.totalRounds) {
      const rank = getThisOrThatSyncRank(state.syncPct);
      const topScore = Math.max(...state.players.map((p) => p.score), 0);
      const topPlayers = state.players.filter((p) => p.score === topScore);
      const winnerId = topPlayers[0]?.id ?? null;
      const nextRoundWins: Record<string, number> = { ...state.roundWins };
      if (state.syncPct >= 50) {
        for (const p of state.players) {
          nextRoundWins[p.id] = (nextRoundWins[p.id] ?? 0) + 1;
        }
      } else if (winnerId) {
        nextRoundWins[winnerId] = (nextRoundWins[winnerId] ?? 0) + 1;
      }

      const winReason = `${rank.emoji} ${rank.title} — Hợp gu ${state.syncPct}% (${state.sameChoicesCount}/${state.totalRounds} kèo cùng chọn)!`;

      return {
        state: {
          ...state,
          phase: 'game_over',
          syncRank: rank,
          winnerId,
          winReason,
          roundWins: nextRoundWins,
          statusText: `${rank.emoji} ${rank.title} (${state.syncPct}%)`,
          lastEvent: winReason,
          logs: [
            ...state.logs.slice(-24),
            createLog(winReason, now, state.logs.length, rank.emoji),
          ],
          updatedAt: now,
        },
        ok: true,
      };
    }

    const nextRound = state.currentRound + 1;
    const nextPrompt = pickNextPrompt(state.pack, state.usedPromptIds, rng);
    const nextEvent = `Vòng ${nextRound}/${state.totalRounds}: ${nextPrompt.title}`;

    return {
      state: {
        ...state,
        phase: 'choosing',
        currentRound: nextRound,
        currentPrompt: nextPrompt,
        submissions: {},
        lastMatched: null,
        lastPointsAwarded: 0,
        usedPromptIds: [...state.usedPromptIds, nextPrompt.id],
        statusText: `Vòng ${nextRound}/${state.totalRounds} — Bí mật chọn A hoặc B!`,
        lastEvent: nextEvent,
        logs: [
          ...state.logs.slice(-24),
          createLog(nextEvent, now, state.logs.length, '⚖️'),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
}
