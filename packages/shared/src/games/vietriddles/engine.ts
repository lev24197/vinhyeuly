import {
  VIET_RIDDLES_BANK,
  VIET_RIDDLES_PACK_META,
  isValidVietRiddlesPack,
} from './riddles.js';
import {
  DEFAULT_VIET_RIDDLES_SETTINGS,
  type GameLogEntry,
  type RngProvider,
  type VietRiddleEntry,
  type VietRiddlesAction,
  type VietRiddlesActionResult,
  type VietRiddlesPack,
  type VietRiddlesPlayer,
  type VietRiddlesPlayerInput,
  type VietRiddlesRoundRecord,
  type VietRiddlesSettings,
  type VietRiddlesState,
} from './types.js';

export const VIET_RIDDLES_BASE_REWARD = 100;
export const VIET_RIDDLES_STREAK_STEP = 25;
export const VIET_RIDDLES_FIFTY_FIFTY_COST = 20;

const defaultVietRiddlesRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<VietRiddlesSettings>): VietRiddlesSettings {
  const totalRounds = Math.max(
    4,
    Math.min(20, Math.floor(partial?.totalRounds ?? DEFAULT_VIET_RIDDLES_SETTINGS.totalRounds))
  );
  const pack: VietRiddlesPack = isValidVietRiddlesPack(partial?.pack)
    ? partial.pack
    : DEFAULT_VIET_RIDDLES_SETTINGS.pack;
  return { totalRounds, pack };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🎋',
  playerId?: string
): GameLogEntry {
  return {
    id: `vr_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly VietRiddlesPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

/**
 * Picks a fresh riddle and deterministically shuffles the 4 option positions using `rng`
 * so the correct answer is evenly distributed across A/B/C/D!
 */
function pickNextRiddle(
  pack: VietRiddlesPack,
  usedRiddleIds: readonly string[],
  rng: RngProvider
): VietRiddleEntry {
  const pool =
    pack === 'mix'
      ? VIET_RIDDLES_BANK
      : VIET_RIDDLES_BANK.filter((r) => r.pack === pack);
  const safePool = pool.length > 0 ? pool : VIET_RIDDLES_BANK;
  const usedSet = new Set(usedRiddleIds);
  const fresh = safePool.filter((r) => !usedSet.has(r.id));
  const candidates = fresh.length > 0 ? fresh : safePool;
  const idx = Math.floor(rng.nextFloat() * candidates.length) % candidates.length;
  const base = candidates[idx];

  // Deterministic Fisher-Yates shuffle of the 4 choices while tracking exact answerIndex
  const tagged = base.options.map((label, optIdx) => ({
    label,
    isAnswer: optIdx === base.answerIndex,
  }));
  for (let i = tagged.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.nextFloat() * (i + 1)) % (i + 1);
    const tmp = tagged[i];
    tagged[i] = tagged[j];
    tagged[j] = tmp;
  }
  const newAnswerIdx = tagged.findIndex((t) => t.isAnswer);

  return {
    ...base,
    options: [
      tagged[0].label,
      tagged[1].label,
      tagged[2].label,
      tagged[3].label,
    ],
    answerIndex: (newAnswerIdx >= 0 ? newAnswerIdx : 0) as 0 | 1 | 2 | 3,
  };
}

function buildFreshMatch(
  inputs: readonly VietRiddlesPlayerInput[],
  settings: VietRiddlesSettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): VietRiddlesState {
  const clamped = inputs.slice(0, 4);
  const players: VietRiddlesPlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    bestStreak: 0,
  }));

  const normalizedRoundWins: Record<string, number> = { ...roundWins };
  for (const p of players) {
    if (typeof normalizedRoundWins[p.id] !== 'number') {
      normalizedRoundWins[p.id] = 0;
    }
  }

  const now = rng.now();
  const firstRiddle = pickNextRiddle(settings.pack, [], rng);
  const packMeta = VIET_RIDDLES_PACK_META[settings.pack];
  const starter = players[0];
  const startMsg = `Khai hội Đố Vui Dân Gian ${packMeta.emoji} ${packMeta.label} (${settings.totalRounds} câu)! Lượt ${starter?.name ?? 'P1'}!`;

  return {
    phase: 'playing',
    settings,
    pack: settings.pack,
    currentRound: 1,
    totalRounds: settings.totalRounds,
    currentTurnIndex: 0,
    currentRiddle: firstRiddle,
    eliminatedIndices: [],
    fiftyFiftyUsedThisRound: false,
    pendingLifelineDebt: 0,
    usedRiddleIds: [firstRiddle.id],
    lastOutcome: null,
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    winnerId: null,
    winReason: null,
    statusText: `Câu 1/${settings.totalRounds} — Lượt ${starter?.name ?? 'P1'} trổ tài giải đố!`,
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '🎋')],
    updatedAt: now,
  };
}

export function createInitialVietRiddlesState(
  playerInputs: readonly VietRiddlesPlayerInput[],
  settings?: Partial<VietRiddlesSettings>,
  rng: RngProvider = defaultVietRiddlesRng
): VietRiddlesState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyVietRiddlesAction(
  state: VietRiddlesState,
  action: VietRiddlesAction,
  rng: RngProvider = defaultVietRiddlesRng
): VietRiddlesActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'CHANGE_PACK') {
    if (!isValidVietRiddlesPack(action.pack)) {
      return { state, ok: false, error: 'Gói câu đố không hợp lệ.' };
    }
    const nextSettings: VietRiddlesSettings = {
      ...state.settings,
      pack: action.pack,
    };
    const nextState = buildFreshMatch(state.players, nextSettings, state.roundWins, rng);
    const meta = VIET_RIDDLES_PACK_META[action.pack];
    const msg = `Đổi sang gói ${meta.emoji} ${meta.label} — ván đố vui mới bắt đầu!`;
    return {
      state: {
        ...nextState,
        lastEvent: msg,
        logs: [createLog(msg, now, 0, meta.emoji, action.playerId)],
      },
      ok: true,
    };
  }

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    const nextPack =
      action.type === 'REMATCH' && isValidVietRiddlesPack(action.pack)
        ? action.pack
        : state.pack;
    return {
      state: buildFreshMatch(
        state.players,
        { ...state.settings, pack: nextPack },
        state.roundWins,
        rng
      ),
      ok: true,
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván đấu đã kết thúc.' };
  }

  const activePlayer = state.players[state.currentTurnIndex];
  if (!activePlayer) {
    return { state, ok: false, error: 'Không tìm thấy người chơi hiện tại.' };
  }
  if (action.playerId !== activePlayer.id) {
    return {
      state,
      ok: false,
      error: `Chưa đến lượt của bạn (đang là lượt ${activePlayer.name}).`,
    };
  }

  if (action.type === 'USE_FIFTY_FIFTY') {
    if (state.fiftyFiftyUsedThisRound) {
      return { state, ok: false, error: 'Bạn đã dùng trợ giúp 50/50 cho câu này rồi!' };
    }

    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== state.currentRiddle.answerIndex);
    // Shuffle the 3 wrong indices and remove 2 of them
    for (let i = wrongIndices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng.nextFloat() * (i + 1)) % (i + 1);
      const tmp = wrongIndices[i];
      wrongIndices[i] = wrongIndices[j];
      wrongIndices[j] = tmp;
    }
    const eliminated = wrongIndices.slice(0, 2).sort((a, b) => a - b);

    const immediateDeduct = Math.min(activePlayer.score, VIET_RIDDLES_FIFTY_FIFTY_COST);
    const deferredDebt = VIET_RIDDLES_FIFTY_FIFTY_COST - immediateDeduct;
    const nextPlayers = state.players.map((p, idx) =>
      idx === state.currentTurnIndex ? { ...p, score: p.score - immediateDeduct } : p
    );

    const msg = `💡 ${activePlayer.name} dùng 50/50 (-${VIET_RIDDLES_FIFTY_FIFTY_COST}đ) — loại bỏ 2 phương án sai!`;
    return {
      state: {
        ...state,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        eliminatedIndices: eliminated,
        fiftyFiftyUsedThisRound: true,
        pendingLifelineDebt: state.pendingLifelineDebt + deferredDebt,
        statusText: msg,
        lastEvent: msg,
        logs: [
          ...state.logs.slice(-24),
          createLog(msg, now, state.logs.length, '💡', activePlayer.id),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'SUBMIT_ANSWER') {
    const idx = action.optionIndex;
    if (idx !== 0 && idx !== 1 && idx !== 2 && idx !== 3) {
      return { state, ok: false, error: 'Phương án trả lời không hợp lệ.' };
    }
    if (state.eliminatedIndices.includes(idx)) {
      return { state, ok: false, error: 'Phương án này đã bị loại bởi 50/50!' };
    }

    const correct = idx === state.currentRiddle.answerIndex;
    let nextStreak = 0;
    let pointsAwarded = 0;

    if (correct) {
      nextStreak = activePlayer.streak + 1;
      const streakBonus = nextStreak >= 2 ? (nextStreak - 1) * VIET_RIDDLES_STREAK_STEP : 0;
      pointsAwarded = Math.max(
        50,
        VIET_RIDDLES_BASE_REWARD + streakBonus - state.pendingLifelineDebt
      );
    }

    const nextPlayers = state.players.map((p, pIdx) => {
      if (pIdx !== state.currentTurnIndex) return p;
      return {
        ...p,
        score: p.score + pointsAwarded,
        correctCount: p.correctCount + (correct ? 1 : 0),
        wrongCount: p.wrongCount + (correct ? 0 : 1),
        streak: nextStreak,
        bestStreak: Math.max(p.bestStreak, nextStreak),
      };
    });

    const answerLabel = state.currentRiddle.options[state.currentRiddle.answerIndex];
    const record: VietRiddlesRoundRecord = {
      roundNumber: state.currentRound,
      riddleId: state.currentRiddle.id,
      pack: state.currentRiddle.pack,
      question: state.currentRiddle.question,
      emoji: state.currentRiddle.emoji,
      answerLabel,
      explanation: state.currentRiddle.explanation,
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      chosenIndex: idx,
      correct,
      usedFiftyFifty: state.fiftyFiftyUsedThisRound,
      pointsAwarded,
    };

    const eventText = correct
      ? nextStreak >= 2
        ? `✅ ${activePlayer.name} giải chuẩn "${answerLabel}" (+${pointsAwarded}đ · 🔥 x${nextStreak})!`
        : `✅ ${activePlayer.name} giải chuẩn "${answerLabel}" (+${pointsAwarded}đ)!`
      : `❌ Tiếc quá! Đáp án câu ${state.currentRound} là "${answerLabel}"!`;

    const nextHistory = [...state.history, record];
    const nextLogs = [
      ...state.logs.slice(-24),
      createLog(eventText, now, state.logs.length, correct ? '✅' : '❌', activePlayer.id),
    ];

    if (state.currentRound >= state.totalRounds) {
      const sorted = [...nextPlayers].sort(
        (a, b) => b.score - a.score || b.correctCount - a.correctCount
      );
      const top = sorted[0];
      const isTie =
        sorted.length >= 2 &&
        sorted[0].score === sorted[1].score &&
        sorted[0].correctCount === sorted[1].correctCount;
      const winnerId = isTie ? null : (top?.id ?? null);
      const nextRoundWins = { ...state.roundWins };
      if (winnerId) {
        nextRoundWins[winnerId] = (nextRoundWins[winnerId] ?? 0) + 1;
      } else if (isTie) {
        for (const p of nextPlayers) {
          if (p.score === top?.score) {
            nextRoundWins[p.id] = (nextRoundWins[p.id] ?? 0) + 1;
          }
        }
      }

      const winReason = isTie
        ? `🤝 Hòa điểm uyên bác (${top?.score ?? 0}đ)! Hai trạng nguyên dân gian ngang tài!`
        : `🏆 ${top?.name ?? 'Người chơi'} đỗ Trạng Nguyên với ${top?.score ?? 0}đ (${top?.correctCount ?? 0} câu chuẩn)!`;

      return {
        state: {
          ...state,
          phase: 'game_over',
          lastOutcome: record,
          history: nextHistory,
          players: nextPlayers,
          scores: buildScoresMap(nextPlayers),
          roundWins: nextRoundWins,
          winnerId,
          winReason,
          statusText: winReason,
          lastEvent: eventText,
          logs: [...nextLogs.slice(-24), createLog(winReason, now, state.logs.length + 1, '🏆')],
          updatedAt: now,
        },
        ok: true,
      };
    }

    const nextRound = state.currentRound + 1;
    const nextTurnIndex =
      nextPlayers.length > 0 ? (state.currentTurnIndex + 1) % nextPlayers.length : 0;
    const nextRiddle = pickNextRiddle(state.pack, state.usedRiddleIds, rng);
    const nextActive = nextPlayers[nextTurnIndex];

    return {
      state: {
        ...state,
        phase: 'playing',
        currentRound: nextRound,
        currentTurnIndex: nextTurnIndex,
        currentRiddle: nextRiddle,
        eliminatedIndices: [],
        fiftyFiftyUsedThisRound: false,
        pendingLifelineDebt: 0,
        usedRiddleIds: [...state.usedRiddleIds, nextRiddle.id],
        lastOutcome: record,
        history: nextHistory,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: `Câu ${nextRound}/${state.totalRounds} — Lượt ${nextActive?.name ?? 'P1'} giải đố!`,
        lastEvent: eventText,
        logs: nextLogs,
        updatedAt: now,
      },
      ok: true,
    };
  }

  return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
}
