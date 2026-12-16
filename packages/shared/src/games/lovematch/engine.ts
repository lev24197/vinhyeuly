import { LOVE_MATCH_PROMPTS } from './questions.js';
import {
  DEFAULT_LOVE_MATCH_SETTINGS,
  type LoveMatchAction,
  type LoveMatchActionResult,
  type LoveMatchPack,
  type LoveMatchPlayer,
  type LoveMatchPlayerInput,
  type LoveMatchPrompt,
  type LoveMatchRankInfo,
  type LoveMatchRng,
  type LoveMatchRoundRecord,
  type LoveMatchSettings,
  type LoveMatchState,
} from './types.js';

const defaultLoveMatchRng: LoveMatchRng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function isValidPack(pack: unknown): pack is LoveMatchPack {
  return pack === 'mix' || pack === 'romantic' || pack === 'funny' || pack === 'deep';
}

function normalizeSettings(partial?: Partial<LoveMatchSettings>): LoveMatchSettings {
  const totalRounds = Math.max(
    3,
    Math.min(20, Math.floor(partial?.totalRounds ?? DEFAULT_LOVE_MATCH_SETTINGS.totalRounds))
  );
  const pack: LoveMatchPack = isValidPack(partial?.pack)
    ? partial.pack
    : DEFAULT_LOVE_MATCH_SETTINGS.pack;
  return { totalRounds, pack };
}

export function getLoveMatchCompatibilityRank(pct: number): LoveMatchRankInfo {
  const safe = Math.max(0, Math.min(100, Math.round(pct)));
  if (safe >= 90) {
    return {
      title: 'Tâm Linh Tương Thông 100%',
      emoji: '💘',
      description: 'Hai bạn đọc vị nhau chuẩn không cần chỉnh — đúng chuẩn tri kỷ định mệnh!',
    };
  }
  if (safe >= 75) {
    return {
      title: 'Cặp Đôi Siêu Ăn Ý',
      emoji: '💕',
      description: 'Độ thấu hiểu cực đỉnh — chỉ cần nhìn ánh mắt là biết đối phương muốn gì!',
    };
  }
  if (safe >= 55) {
    return {
      title: 'Đồng Điệu Ngọt Ngào',
      emoji: '🌸',
      description: 'Hai đứa rất hợp nhau và vẫn còn nhiều bất ngờ thú vị để khám phá thêm!',
    };
  }
  if (safe >= 35) {
    return {
      title: 'Trái Dấu Hút Nhau',
      emoji: '✨',
      description: 'Mỗi người một cá tính cực đáng yêu — bù trừ hoàn hảo cho nhau!',
    };
  }
  return {
    title: 'Đôi Bạn Tấu Hài Vô Đối',
    emoji: '😄',
    description: 'Khác biệt mới tạo nên tiếng cười — tối nay nhớ hẹn hò tâm sự thêm nha!',
  };
}

function resolvePromptForPlayers(
  base: LoveMatchPrompt,
  players: readonly LoveMatchPlayer[]
): LoveMatchPrompt {
  if (base.mode !== 'who_more') {
    return { ...base, options: [...base.options] };
  }

  // Personalize "Ai là người hay... hơn?" with real player names!
  const playerOptions = players.slice(0, 4).map((p) => p.name);
  if (playerOptions.length < 2) {
    return { ...base, options: [...base.options] };
  }
  return {
    ...base,
    options: [...playerOptions, 'Cả hai giống nhau! 💕'],
  };
}

function pickNextPrompt(
  pack: LoveMatchPack,
  usedPromptIds: readonly string[],
  players: readonly LoveMatchPlayer[],
  rng: LoveMatchRng
): LoveMatchPrompt {
  const pool =
    pack === 'mix'
      ? LOVE_MATCH_PROMPTS
      : LOVE_MATCH_PROMPTS.filter((p) => p.pack === pack);
  const safePool = pool.length > 0 ? pool : LOVE_MATCH_PROMPTS;
  const usedSet = new Set(usedPromptIds);
  const fresh = safePool.filter((p) => !usedSet.has(p.id));
  const candidates = fresh.length > 0 ? fresh : safePool;
  const idx = Math.floor(rng.nextFloat() * candidates.length) % candidates.length;
  return resolvePromptForPlayers(candidates[idx], players);
}

function buildFreshMatch(
  inputs: readonly LoveMatchPlayerInput[],
  settings: LoveMatchSettings,
  roundWins: Record<string, number>,
  rng: LoveMatchRng
): LoveMatchState {
  const clamped = inputs.slice(0, 4);
  const players: LoveMatchPlayer[] = clamped.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: 0,
    matchedCount: 0,
  }));

  const firstPrompt = pickNextPrompt(settings.pack, [], players, rng);
  const statusText = `Câu 1/${settings.totalRounds}: Hãy chọn bí mật câu trả lời của bạn!`;

  return {
    phase: 'answering',
    settings,
    players,
    currentRound: 1,
    roundNumber: 1,
    totalRounds: settings.totalRounds,
    currentPrompt: firstPrompt,
    submissions: {},
    matchedRounds: 0,
    compatibilityPct: 0,
    streak: 0,
    bestStreak: 0,
    lastMatched: null,
    lastPointsAwarded: 0,
    usedPromptIds: [firstPrompt.id],
    history: [],
    winnerId: null,
    statusText,
    lastEvent: statusText,
    compatibilityRank: null,
    roundWins: { ...roundWins },
  };
}

export function createInitialLoveMatchState(
  players: LoveMatchPlayerInput[],
  settings?: Partial<LoveMatchSettings>,
  rng: LoveMatchRng = defaultLoveMatchRng
): LoveMatchState {
  const resolved = normalizeSettings(settings);
  const roundWins: Record<string, number> = {};
  for (const p of players.slice(0, 4)) {
    roundWins[p.id] = 0;
  }
  return buildFreshMatch(players, resolved, roundWins, rng);
}

function evaluateRoundMatch(
  players: readonly LoveMatchPlayer[],
  submissions: Record<string, number>
): { matched: boolean; matchingPlayerIds: string[] } {
  const counts = new Map<number, string[]>();
  for (const p of players) {
    const pick = submissions[p.id];
    if (typeof pick !== 'number') continue;
    const arr = counts.get(pick) ?? [];
    arr.push(p.id);
    counts.set(pick, arr);
  }

  let bestGroup: string[] = [];
  for (const group of counts.values()) {
    if (group.length > bestGroup.length) {
      bestGroup = group;
    }
  }

  // Matched when at least 2 players agree (for 2P this means exact unanimous agreement!)
  const matched = bestGroup.length >= 2;
  return {
    matched,
    matchingPlayerIds: matched ? bestGroup : [],
  };
}

export function applyLoveMatchAction(
  state: LoveMatchState,
  action: LoveMatchAction,
  rng: LoveMatchRng = defaultLoveMatchRng
): LoveMatchActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const actor = state.players.find((p) => p.id === action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'REMATCH':
    case 'reset_game': {
      const inputs: LoveMatchPlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      const freshWins =
        action.type === 'reset_game'
          ? Object.fromEntries(inputs.map((p) => [p.id, 0]))
          : state.roundWins;
      return { state: buildFreshMatch(inputs, state.settings, freshWins, rng), ok: true };
    }

    case 'SUBMIT_CHOICE': {
      if (state.phase !== 'answering') {
        return { state, ok: false, error: 'Không ở giai đoạn chọn đáp án.' };
      }
      if (state.submissions[actor.id] !== undefined) {
        return { state, ok: false, error: 'Bạn đã chốt đáp án cho câu hỏi này rồi.' };
      }
      const optIdx = Math.floor(Number(action.optionIndex));
      if (
        !Number.isFinite(optIdx) ||
        optIdx < 0 ||
        optIdx >= state.currentPrompt.options.length
      ) {
        return { state, ok: false, error: 'Lựa chọn không hợp lệ.' };
      }

      const nextSubmissions: Record<string, number> = {
        ...state.submissions,
        [actor.id]: optIdx,
      };

      const allSubmitted = state.players.every((p) => nextSubmissions[p.id] !== undefined);
      if (!allSubmitted) {
        const msg = `${actor.name} đã chốt đáp án bí mật 🔒! Đang chờ nửa kia...`;
        return {
          state: {
            ...state,
            submissions: nextSubmissions,
            statusText: msg,
            lastEvent: msg,
          },
          ok: true,
        };
      }

      // All players submitted -> transition to 'reveal'!
      const { matched, matchingPlayerIds } = evaluateRoundMatch(state.players, nextSubmissions);
      const nextStreak = matched ? state.streak + 1 : 0;
      const nextBestStreak = Math.max(state.bestStreak, nextStreak);
      const streakBonus = matched && nextStreak >= 2 ? (nextStreak - 1) * 20 : 0;
      const pointsAwarded = matched ? 100 + streakBonus : 0;

      const nextPlayers = state.players.map((p) => {
        const hit = matchingPlayerIds.includes(p.id);
        return {
          ...p,
          score: p.score + (hit ? pointsAwarded : 0),
          matchedCount: p.matchedCount + (hit ? 1 : 0),
        };
      });

      const nextMatchedRounds = state.matchedRounds + (matched ? 1 : 0);
      const completedRounds = state.history.length + 1;
      const compatibilityPct = Math.round((nextMatchedRounds / completedRounds) * 100);

      const record: LoveMatchRoundRecord = {
        roundNumber: state.currentRound,
        promptId: state.currentPrompt.id,
        mode: state.currentPrompt.mode,
        pack: state.currentPrompt.pack,
        question: state.currentPrompt.question,
        options: [...state.currentPrompt.options],
        submissions: nextSubmissions,
        matched,
        pointsAwarded,
      };

      const revealMsg = matched
        ? nextStreak >= 2
          ? `💘 ĐỒNG ĐIỆU x${nextStreak}! Cả hai trùng khớp hoàn hảo (+${pointsAwarded}đ)!`
          : `💕 TRÙNG KHỚP TUYỆT ĐỐI! Độ ăn ý hiện tại: ${compatibilityPct}% (+${pointsAwarded}đ)!`
        : `😄 Chọn khác nhau rồi — cùng nghe lý do của nhau nhé! (Độ ăn ý: ${compatibilityPct}%)`;

      return {
        state: {
          ...state,
          phase: 'reveal',
          players: nextPlayers,
          submissions: nextSubmissions,
          matchedRounds: nextMatchedRounds,
          compatibilityPct,
          streak: nextStreak,
          bestStreak: nextBestStreak,
          lastMatched: matched,
          lastPointsAwarded: pointsAwarded,
          history: [...state.history, record],
          statusText: revealMsg,
          lastEvent: revealMsg,
        },
        ok: true,
      };
    }

    case 'NEXT_ROUND':
    case 'next_round': {
      if (state.phase === 'game_over') {
        const inputs: LoveMatchPlayerInput[] = state.players.map((p) => ({
          id: p.id,
          name: p.name,
          avatarId: p.avatarId,
          color: p.color,
          isBot: p.isBot,
        }));
        return { state: buildFreshMatch(inputs, state.settings, state.roundWins, rng), ok: true };
      }

      if (state.phase !== 'reveal') {
        return { state, ok: false, error: 'Cả hai cần chốt đáp án trước khi sang câu tiếp theo.' };
      }

      if (state.currentRound >= state.totalRounds) {
        const rank = getLoveMatchCompatibilityRank(state.compatibilityPct);
        const sorted = [...state.players].sort((a, b) => b.score - a.score);
        const top = sorted[0] ?? null;
        const second = sorted[1] ?? null;
        // Cooperative high compatibility (>= 50%) celebrates p1/both; in multi-player tie-break by score
        const winnerId =
          top && second && top.score > second.score
            ? top.id
            : state.compatibilityPct >= 50
              ? state.players[0]?.id ?? null
              : null;

        const updatedWins = { ...state.roundWins };
        if (winnerId) {
          updatedWins[winnerId] = (updatedWins[winnerId] ?? 0) + 1;
        }

        const finalMsg = `${rank.emoji} Hoàn thành! Độ đồng điệu: ${state.compatibilityPct}% — ${rank.title}!`;
        return {
          state: {
            ...state,
            phase: 'game_over',
            winnerId,
            compatibilityRank: rank,
            statusText: finalMsg,
            lastEvent: finalMsg,
            roundWins: updatedWins,
          },
          ok: true,
        };
      }

      const nextRound = state.currentRound + 1;
      const nextPrompt = pickNextPrompt(
        state.settings.pack,
        state.usedPromptIds,
        state.players,
        rng
      );
      const nextMsg = `Câu ${nextRound}/${state.totalRounds}: Hãy chọn bí mật đáp án của bạn!`;

      return {
        state: {
          ...state,
          phase: 'answering',
          currentRound: nextRound,
          roundNumber: nextRound,
          currentPrompt: nextPrompt,
          submissions: {},
          lastMatched: null,
          lastPointsAwarded: 0,
          usedPromptIds: [...state.usedPromptIds, nextPrompt.id],
          statusText: nextMsg,
          lastEvent: nextMsg,
        },
        ok: true,
      };
    }

    default:
      return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
