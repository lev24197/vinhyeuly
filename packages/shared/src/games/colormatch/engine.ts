import {
  DEFAULT_COLOR_MATCH_SETTINGS,
  type ColorMatchAction,
  type ColorMatchActionResult,
  type ColorMatchCard,
  type ColorMatchColorId,
  type ColorMatchPaletteItem,
  type ColorMatchPlayer,
  type ColorMatchPlayerInput,
  type ColorMatchRoundRecord,
  type ColorMatchRule,
  type ColorMatchSettings,
  type ColorMatchState,
  type GameLogEntry,
  type RngProvider,
} from './types.js';

export const COLOR_MATCH_BASE_REWARD = 100;
export const COLOR_MATCH_STREAK_STEP = 20;
export const COLOR_MATCH_TRAP_PENALTY = 20;

export const COLOR_MATCH_PALETTE: readonly ColorMatchPaletteItem[] = [
  {
    id: 'red',
    label: 'ĐỎ',
    shortLabel: 'ĐỎ',
    inkHex: '#DC2626',
    swatchHex: '#EF4444',
    symbol: '●',
    hotkey: '1',
  },
  {
    id: 'blue',
    label: 'XANH DƯƠNG',
    shortLabel: 'X.DƯƠNG',
    inkHex: '#2563EB',
    swatchHex: '#3B82F6',
    symbol: '▲',
    hotkey: '2',
  },
  {
    id: 'green',
    label: 'XANH LÁ',
    shortLabel: 'X.LÁ',
    inkHex: '#15803D',
    swatchHex: '#22C55E',
    symbol: '■',
    hotkey: '3',
  },
  {
    id: 'yellow',
    label: 'VÀNG',
    shortLabel: 'VÀNG',
    inkHex: '#CA8A04',
    swatchHex: '#EAB308',
    symbol: '★',
    hotkey: '4',
  },
  {
    id: 'purple',
    label: 'TÍM',
    shortLabel: 'TÍM',
    inkHex: '#9333EA',
    swatchHex: '#A855F7',
    symbol: '◆',
    hotkey: '5',
  },
  {
    id: 'orange',
    label: 'CAM',
    shortLabel: 'CAM',
    inkHex: '#EA580C',
    swatchHex: '#F97316',
    symbol: '✚',
    hotkey: '6',
  },
];

export const COLOR_MATCH_COLOR_IDS: readonly ColorMatchColorId[] = COLOR_MATCH_PALETTE.map(
  (c) => c.id
);

const PALETTE_BY_ID: Record<ColorMatchColorId, ColorMatchPaletteItem> = COLOR_MATCH_PALETTE.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ColorMatchColorId, ColorMatchPaletteItem>
);

const defaultColorMatchRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export function getColorMatchPaletteItem(colorId: ColorMatchColorId): ColorMatchPaletteItem {
  return PALETTE_BY_ID[colorId] ?? COLOR_MATCH_PALETTE[0];
}

export function isValidColorMatchColorId(val: unknown): val is ColorMatchColorId {
  return (
    val === 'red' ||
    val === 'blue' ||
    val === 'green' ||
    val === 'yellow' ||
    val === 'purple' ||
    val === 'orange'
  );
}

export function getExpectedColorId(card: ColorMatchCard): ColorMatchColorId {
  return card.rule === 'ink' ? card.inkColorId : card.wordColorId;
}

export function getDecoyColorId(card: ColorMatchCard): ColorMatchColorId {
  return card.rule === 'ink' ? card.wordColorId : card.inkColorId;
}

function normalizeSettings(partial?: Partial<ColorMatchSettings>): ColorMatchSettings {
  const totalRounds = Math.max(
    4,
    Math.min(30, Math.floor(partial?.totalRounds ?? DEFAULT_COLOR_MATCH_SETTINGS.totalRounds))
  );
  return { totalRounds };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🎨',
  playerId?: string
): GameLogEntry {
  return {
    id: `cm_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly ColorMatchPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

/**
 * Generates a vibrant Stroop card with ~75% incongruent (tricky mismatch) probability
 * and a balanced `ink` vs `word` rule.
 */
export function generateStroopCard(
  rng: RngProvider = defaultColorMatchRng,
  previousCard?: ColorMatchCard
): ColorMatchCard {
  const n = COLOR_MATCH_COLOR_IDS.length;
  let wordIdx = Math.floor(rng.nextFloat() * n) % n;
  if (previousCard && COLOR_MATCH_COLOR_IDS[wordIdx] === previousCard.wordColorId) {
    wordIdx = (wordIdx + 1) % n;
  }
  const wordColorId = COLOR_MATCH_COLOR_IDS[wordIdx];

  const makeTricky = rng.nextFloat() < 0.75;
  let inkColorId: ColorMatchColorId;
  if (makeTricky) {
    const others = COLOR_MATCH_COLOR_IDS.filter((id) => id !== wordColorId);
    const otherIdx = Math.floor(rng.nextFloat() * others.length) % others.length;
    inkColorId = others[otherIdx];
  } else {
    inkColorId = wordColorId;
  }

  const rule: ColorMatchRule = rng.nextFloat() < 0.5 ? 'ink' : 'word';
  return {
    wordColorId,
    inkColorId,
    rule,
    isTricky: wordColorId !== inkColorId,
  };
}

function buildFreshMatch(
  inputs: readonly ColorMatchPlayerInput[],
  settings: ColorMatchSettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): ColorMatchState {
  const clamped = inputs.slice(0, 4);
  const players: ColorMatchPlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    attemptsCount: 0,
    accuracyPct: 100,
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
  const firstCard = generateStroopCard(rng);
  const activePlayer = players[0];
  const ruleLabel = firstCard.rule === 'ink' ? 'CHỌN MÀU MỰC' : 'CHỌN NGHĨA CHỮ';
  const startMsg = `Bắt đầu ${settings.totalRounds} vòng Phản Xạ Sắc Màu! Lượt ${activePlayer?.name ?? 'P1'} — ${ruleLabel}!`;

  return {
    phase: 'playing',
    settings,
    currentRound: 1,
    totalRounds: settings.totalRounds,
    currentTurnIndex: 0,
    currentCard: firstCard,
    overallAccuracyPct: 100,
    lastOutcome: null,
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    winnerId: null,
    winReason: null,
    statusText: `Vòng 1/${settings.totalRounds} — Lượt ${activePlayer?.name ?? 'P1'} (${ruleLabel})`,
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '🎨')],
    updatedAt: now,
  };
}

export function createInitialColorMatchState(
  playerInputs: readonly ColorMatchPlayerInput[],
  settings?: Partial<ColorMatchSettings>,
  rng: RngProvider = defaultColorMatchRng
): ColorMatchState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyColorMatchAction(
  state: ColorMatchState,
  action: ColorMatchAction,
  rng: RngProvider = defaultColorMatchRng
): ColorMatchActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'REMATCH' || action.type === 'reset_game') {
    return {
      state: buildFreshMatch(state.players, state.settings, state.roundWins, rng),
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

  if (action.type !== 'SUBMIT_COLOR') {
    return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
  }

  if (!isValidColorMatchColorId(action.colorId)) {
    return { state, ok: false, error: 'Màu sắc lựa chọn không hợp lệ.' };
  }

  const expectedColorId = getExpectedColorId(state.currentCard);
  const decoyColorId = getDecoyColorId(state.currentCard);
  const correct = action.colorId === expectedColorId;
  const fellForTrap = !correct && state.currentCard.isTricky && action.colorId === decoyColorId;

  let pointsDelta = 0;
  let nextStreak = 0;

  if (correct) {
    nextStreak = activePlayer.streak + 1;
    const streakBonus = nextStreak >= 2 ? (nextStreak - 1) * COLOR_MATCH_STREAK_STEP : 0;
    pointsDelta = COLOR_MATCH_BASE_REWARD + streakBonus;
  } else {
    nextStreak = 0;
    pointsDelta = -Math.min(activePlayer.score, COLOR_MATCH_TRAP_PENALTY);
  }

  const nextPlayers = state.players.map((p, idx) => {
    if (idx !== state.currentTurnIndex) return p;
    const nextCorrect = p.correctCount + (correct ? 1 : 0);
    const nextWrong = p.wrongCount + (correct ? 0 : 1);
    const nextAttempts = p.attemptsCount + 1;
    return {
      ...p,
      score: Math.max(0, p.score + pointsDelta),
      correctCount: nextCorrect,
      wrongCount: nextWrong,
      attemptsCount: nextAttempts,
      accuracyPct: Math.round((nextCorrect / nextAttempts) * 100),
      streak: nextStreak,
      bestStreak: Math.max(p.bestStreak, nextStreak),
    };
  });

  const record: ColorMatchRoundRecord = {
    roundNumber: state.currentRound,
    playerId: activePlayer.id,
    playerName: activePlayer.name,
    card: { ...state.currentCard },
    expectedColorId,
    chosenColorId: action.colorId,
    correct,
    fellForTrap,
    pointsDelta,
  };

  const nextHistory = [...state.history, record];
  const totalCorrect = nextHistory.filter((h) => h.correct).length;
  const overallAccuracyPct = Math.round((totalCorrect / nextHistory.length) * 100);

  const expectedMeta = getColorMatchPaletteItem(expectedColorId);
  const eventText = correct
    ? nextStreak >= 2
      ? `✅ ${activePlayer.name} phản xạ cực gắt: ${expectedMeta.label} (+${pointsDelta}đ · 🔥 x${nextStreak})!`
      : `✅ ${activePlayer.name} chọn chuẩn ${expectedMeta.label} (+${pointsDelta}đ)!`
    : fellForTrap
      ? `😵 ${activePlayer.name} dính bẫy Stroop! Đáp án là ${expectedMeta.label} (${pointsDelta}đ)!`
      : `❌ ${activePlayer.name} chọn nhầm! Đáp án là ${expectedMeta.label} (${pointsDelta}đ)!`;

  const lastOutcome = {
    roundNumber: state.currentRound,
    playerName: activePlayer.name,
    correct,
    fellForTrap,
    pointsDelta,
    expectedColorId,
  };

  const nextLogs = [
    ...state.logs.slice(-24),
    createLog(eventText, now, state.logs.length, correct ? '✅' : '😵', activePlayer.id),
  ];

  if (state.currentRound >= state.totalRounds) {
    const sorted = [...nextPlayers].sort(
      (a, b) => b.score - a.score || b.accuracyPct - a.accuracyPct || b.correctCount - a.correctCount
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
      ? `🤝 Hòa điểm siêu đỉnh (${top?.score ?? 0}đ)! Mắt thần ngang tài ngang sức!`
      : `🏆 ${top?.name ?? 'Người chơi'} vô địch với ${top?.score ?? 0}đ (${top?.accuracyPct ?? 0}% chuẩn xác)!`;

    return {
      state: {
        ...state,
        phase: 'game_over',
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        roundWins: nextRoundWins,
        history: nextHistory,
        overallAccuracyPct,
        lastOutcome,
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
  const nextCard = generateStroopCard(rng, state.currentCard);
  const nextActive = nextPlayers[nextTurnIndex];
  const nextRuleText = nextCard.rule === 'ink' ? 'CHỌN MÀU MỰC' : 'CHỌN NGHĨA CHỮ';

  return {
    state: {
      ...state,
      phase: 'playing',
      currentRound: nextRound,
      currentTurnIndex: nextTurnIndex,
      currentCard: nextCard,
      overallAccuracyPct,
      lastOutcome,
      history: nextHistory,
      players: nextPlayers,
      scores: buildScoresMap(nextPlayers),
      statusText: `Vòng ${nextRound}/${state.totalRounds} — Lượt ${nextActive?.name ?? 'P1'} (${nextRuleText})`,
      lastEvent: eventText,
      logs: nextLogs,
      updatedAt: now,
    },
    ok: true,
  };
}
