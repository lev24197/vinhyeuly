import {
  LANTERN_COLORS,
  LANTERN_THEME_META,
  LANTERN_WISHES,
  isValidLanternColorId,
  isValidLanternTheme,
  sanitizeLanternCustomWish,
} from './wishes.js';
import {
  DEFAULT_LANTERN_SKY_SETTINGS,
  type GameLogEntry,
  type LanternRoundSummary,
  type LanternSkyAction,
  type LanternSkyActionResult,
  type LanternSkyPlayer,
  type LanternSkyPlayerInput,
  type LanternSkySettings,
  type LanternSkyState,
  type LanternSubmission,
  type LanternTheme,
  type LanternWishEntry,
  type LanternWishTheme,
  type RngProvider,
  type SkyLanternItem,
} from './types.js';

export const LANTERN_BASE_POINTS = 100;
export const LANTERN_COLOR_HARMONY_BONUS = 60;
export const LANTERN_THEME_HARMONY_BONUS = 80;
export const LANTERN_CENTENNIAL_FINALE_TITLE =
  '👑 Kỷ Niệm Trò Chơi Thứ 100 — Đêm Đèn Trời Đôi Ta';

const defaultLanternRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function normalizeSettings(partial?: Partial<LanternSkySettings>): LanternSkySettings {
  const totalRounds = Math.max(
    3,
    Math.min(10, Math.floor(partial?.totalRounds ?? DEFAULT_LANTERN_SKY_SETTINGS.totalRounds))
  );
  const theme: LanternTheme = isValidLanternTheme(partial?.theme)
    ? partial.theme
    : DEFAULT_LANTERN_SKY_SETTINGS.theme;
  return { totalRounds, theme };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🏮',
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

function buildScoresMap(players: readonly LanternSkyPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

function pickThreeWishChoices(
  theme: LanternTheme,
  usedWishIds: readonly string[],
  rng: RngProvider
): [LanternWishEntry, LanternWishEntry, LanternWishEntry] {
  const pool =
    theme === 'mix'
      ? LANTERN_WISHES
      : LANTERN_WISHES.filter((w) => w.theme === theme);
  const safePool = pool.length >= 3 ? pool : LANTERN_WISHES;
  const usedSet = new Set(usedWishIds);
  const fresh = safePool.filter((w) => !usedSet.has(w.id));
  const candidates = fresh.length >= 3 ? [...fresh] : [...safePool];

  const picked: LanternWishEntry[] = [];
  for (let i = 0; i < 3 && candidates.length > 0; i += 1) {
    const idx = Math.floor(rng.nextFloat() * candidates.length) % candidates.length;
    picked.push({ ...candidates[idx] });
    candidates.splice(idx, 1);
  }
  while (picked.length < 3) {
    picked.push({ ...LANTERN_WISHES[picked.length] });
  }
  return [picked[0], picked[1], picked[2]];
}

/**
 * Deterministic starry-sky placement slots so up to 12+ released lanterns spread
 * artistically across the Hội An twilight sky without overlapping.
 */
const SKY_SLOTS: readonly { xPct: number; yPct: number; scale: number; tiltDeg: number }[] = [
  { xPct: 24, yPct: 30, scale: 1.0, tiltDeg: -3 },
  { xPct: 74, yPct: 28, scale: 1.02, tiltDeg: 3 },
  { xPct: 48, yPct: 22, scale: 0.94, tiltDeg: -2 },
  { xPct: 14, yPct: 50, scale: 0.88, tiltDeg: 4 },
  { xPct: 86, yPct: 48, scale: 0.9, tiltDeg: -4 },
  { xPct: 36, yPct: 46, scale: 0.96, tiltDeg: 2 },
  { xPct: 62, yPct: 44, scale: 0.95, tiltDeg: -2 },
  { xPct: 26, yPct: 64, scale: 0.86, tiltDeg: 3 },
  { xPct: 74, yPct: 64, scale: 0.86, tiltDeg: -3 },
  { xPct: 50, yPct: 58, scale: 0.92, tiltDeg: 1 },
  { xPct: 16, yPct: 24, scale: 0.82, tiltDeg: -4 },
  { xPct: 84, yPct: 22, scale: 0.82, tiltDeg: 4 },
];

function buildFreshMatch(
  inputs: readonly LanternSkyPlayerInput[],
  settings: LanternSkySettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): LanternSkyState {
  const clamped = inputs.slice(0, 4);
  const players: LanternSkyPlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#0284C7'),
    isBot: Boolean(p.isBot),
    score: 0,
    lanternsReleased: 0,
    harmonyCount: 0,
  }));

  const normalizedRoundWins: Record<string, number> = { ...roundWins };
  for (const p of players) {
    if (typeof normalizedRoundWins[p.id] !== 'number') {
      normalizedRoundWins[p.id] = 0;
    }
  }

  const now = rng.now();
  const choices = pickThreeWishChoices(settings.theme, [], rng);
  const themeMeta = LANTERN_THEME_META[settings.theme];
  const startMsg = `Khai hội Đèn Trời #100 (${themeMeta.emoji} ${themeMeta.label} · ${settings.totalRounds} vòng)! Chọn sắc đèn & lời ước nguyện!`;

  return {
    phase: 'crafting',
    settings,
    theme: settings.theme,
    currentRound: 1,
    totalRounds: settings.totalRounds,
    wishChoices: choices,
    roundSubmissions: {},
    skyLanterns: [],
    harmonyPointsEarned: 0,
    harmonyPct: 100,
    lastRoundSummary: null,
    usedWishIds: choices.map((c) => c.id),
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    finaleTitle: null,
    winnerId: null,
    winReason: null,
    statusText: 'Vòng 1 — Chọn sắc đèn & viết điều ước rồi thả lên trời sao!',
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '🏮')],
    updatedAt: now,
  };
}

export function createInitialLanternSkyState(
  playerInputs: readonly LanternSkyPlayerInput[],
  settings?: Partial<LanternSkySettings>,
  rng: RngProvider = defaultLanternRng
): LanternSkyState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyLanternSkyAction(
  state: LanternSkyState,
  action: LanternSkyAction,
  rng: RngProvider = defaultLanternRng
): LanternSkyActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const now = rng.now();

  if (action.type === 'CHANGE_THEME') {
    if (!isValidLanternTheme(action.theme)) {
      return { state, ok: false, error: 'Chủ đề lễ hội không hợp lệ.' };
    }
    const nextSettings: LanternSkySettings = {
      ...state.settings,
      theme: action.theme,
    };
    const nextState = buildFreshMatch(state.players, nextSettings, state.roundWins, rng);
    const meta = LANTERN_THEME_META[action.theme];
    const msg = `Đổi sang chủ đề ${meta.emoji} ${meta.label} — đêm đèn trời mới bắt đầu!`;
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
    const requestedTheme =
      action.type === 'REMATCH' && isValidLanternTheme(action.theme)
        ? action.theme
        : state.theme;
    return {
      state: buildFreshMatch(
        state.players,
        { ...state.settings, theme: requestedTheme },
        state.roundWins,
        rng
      ),
      ok: true,
    };
  }

  if (action.type === 'RELEASE_LANTERN') {
    if (state.phase !== 'crafting') {
      return { state, ok: false, error: 'Đôi đèn vòng này đã bay lên trời rồi!' };
    }
    const player = state.players.find((p) => p.id === action.playerId);
    if (!player) {
      return { state, ok: false, error: 'Không tìm thấy người chơi.' };
    }
    if (state.roundSubmissions[player.id] !== undefined) {
      return { state, ok: false, error: 'Bạn đã thả đèn vòng này rồi!' };
    }
    if (!isValidLanternColorId(action.colorId)) {
      return { state, ok: false, error: 'Màu sắc đèn trời không hợp lệ.' };
    }

    const customText =
      typeof action.customWish === 'string'
        ? sanitizeLanternCustomWish(action.customWish)
        : '';

    let wishId: string | null = null;
    let wishTheme: LanternWishTheme = state.theme === 'mix' ? 'love' : state.theme;
    let wishText = '';
    let wishEmoji = '🏮';

    if (customText.length > 0) {
      wishText = customText;
      wishEmoji = LANTERN_COLORS[action.colorId].emoji;
    } else {
      const matchedChoice =
        state.wishChoices.find((w) => w.id === action.wishId) ?? state.wishChoices[0];
      wishId = matchedChoice.id;
      wishTheme = matchedChoice.theme;
      wishText = matchedChoice.text;
      wishEmoji = matchedChoice.emoji;
    }

    const submission: LanternSubmission = {
      playerId: player.id,
      colorId: action.colorId,
      wishId,
      wishTheme,
      wishText,
      wishEmoji,
    };

    const nextSubmissions: Record<string, LanternSubmission> = {
      ...state.roundSubmissions,
      [player.id]: submission,
    };

    const allReleased =
      state.players.length > 0 &&
      state.players.every((p) => nextSubmissions[p.id] !== undefined);

    if (!allReleased) {
      const waiting = state.players
        .filter((p) => nextSubmissions[p.id] === undefined)
        .map((p) => p.name);
      const lockMsg = `🏮 ${player.name} đã thắp đèn trời! Chờ ${waiting.join(', ')} thả cùng...`;
      return {
        state: {
          ...state,
          roundSubmissions: nextSubmissions,
          statusText: lockMsg,
          lastEvent: lockMsg,
          logs: [
            ...state.logs.slice(-24),
            createLog(lockMsg, now, state.logs.length, '🏮', player.id),
          ],
          updatedAt: now,
        },
        ok: true,
      };
    }

    // All players released -> SOAR INTO THE STARRY NIGHT SKY!
    const subs = state.players.map((p) => nextSubmissions[p.id]);
    const colorMatched =
      state.players.length >= 2 && new Set(subs.map((s) => s.colorId)).size === 1;
    const themeMatched =
      state.players.length >= 2 && new Set(subs.map((s) => s.wishTheme)).size === 1;

    const harmonyBonus =
      (colorMatched ? LANTERN_COLOR_HARMONY_BONUS : 0) +
      (themeMatched ? LANTERN_THEME_HARMONY_BONUS : 0);
    const pointsPerPlayer = LANTERN_BASE_POINTS + harmonyBonus;

    const existingCount = state.skyLanterns.length;
    const newSkyLanterns: SkyLanternItem[] = state.players.map((p, pIdx) => {
      const sub = nextSubmissions[p.id];
      const slot = SKY_SLOTS[(existingCount + pIdx) % SKY_SLOTS.length];
      return {
        id: `lantern_r${state.currentRound}_${p.id}`,
        roundNumber: state.currentRound,
        playerId: p.id,
        playerName: p.name,
        avatarId: p.avatarId,
        colorId: sub.colorId,
        wishTheme: sub.wishTheme,
        wishText: sub.wishText,
        wishEmoji: sub.wishEmoji,
        xPct: slot.xPct,
        yPct: slot.yPct,
        scale: slot.scale,
        tiltDeg: slot.tiltDeg,
      };
    });

    const nextSkyLanterns = [...state.skyLanterns, ...newSkyLanterns];
    const nextPlayers = state.players.map((p) => ({
      ...p,
      score: p.score + pointsPerPlayer,
      lanternsReleased: p.lanternsReleased + 1,
      harmonyCount: p.harmonyCount + (colorMatched || themeMatched ? 1 : 0),
    }));

    const completedRounds = state.history.length + 1;
    const maxHarmonyPerRound = LANTERN_COLOR_HARMONY_BONUS + LANTERN_THEME_HARMONY_BONUS;
    const nextHarmonyPoints = state.harmonyPointsEarned + harmonyBonus;
    const nextHarmonyPct = Math.min(
      100,
      Math.round(
        ((completedRounds * 50 + nextHarmonyPoints) /
          (completedRounds * (50 + maxHarmonyPerRound))) *
          100
      )
    );

    let callout = `🏮 Đôi đèn trời bay cao (+${pointsPerPlayer}đ)!`;
    if (colorMatched && themeMatched) {
      callout = `💖 ĐÈN ĐÔI TÂM GIAO & ĐỒNG ĐIỆU SẮC MÀU! (+${pointsPerPlayer}đ)`;
    } else if (themeMatched) {
      callout = `💖 ĐÈN ĐÔI TÂM GIAO! (+${pointsPerPlayer}đ)`;
    } else if (colorMatched) {
      callout = `✨ ĐỒNG ĐIỆU SẮC MÀU! (+${pointsPerPlayer}đ)`;
    }

    const summary: LanternRoundSummary = {
      roundNumber: state.currentRound,
      lanterns: newSkyLanterns,
      colorMatched,
      themeMatched,
      pointsPerPlayer,
      callout,
    };

    return {
      state: {
        ...state,
        phase: 'sky_glow',
        roundSubmissions: nextSubmissions,
        skyLanterns: nextSkyLanterns,
        harmonyPointsEarned: nextHarmonyPoints,
        harmonyPct: nextHarmonyPct,
        lastRoundSummary: summary,
        history: [...state.history, summary],
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: callout,
        lastEvent: callout,
        logs: [
          ...state.logs.slice(-24),
          createLog(callout, now, state.logs.length, colorMatched || themeMatched ? '✨' : '🏮'),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'NEXT_ROUND' || action.type === 'next_round') {
    if (state.phase !== 'sky_glow') {
      return { state, ok: false, error: 'Hãy thả đèn vòng hiện tại trước!' };
    }

    if (state.currentRound >= state.totalRounds) {
      const winner = state.players[0] ?? null;
      const nextRoundWins = { ...state.roundWins };
      for (const p of state.players) {
        nextRoundWins[p.id] = (nextRoundWins[p.id] ?? 0) + 1;
      }

      const winReason = `${LANTERN_CENTENNIAL_FINALE_TITLE} — ${state.skyLanterns.length} ngọn đèn ước nguyện tỏa sáng (${state.harmonyPct}% hòa hợp)!`;

      return {
        state: {
          ...state,
          phase: 'game_over',
          finaleTitle: LANTERN_CENTENNIAL_FINALE_TITLE,
          winnerId: winner?.id ?? null,
          winReason,
          roundWins: nextRoundWins,
          statusText: LANTERN_CENTENNIAL_FINALE_TITLE,
          lastEvent: winReason,
          logs: [
            ...state.logs.slice(-24),
            createLog(winReason, now, state.logs.length, '👑'),
          ],
          updatedAt: now,
        },
        ok: true,
      };
    }

    const nextRound = state.currentRound + 1;
    const nextChoices = pickThreeWishChoices(state.theme, state.usedWishIds, rng);
    const nextMsg = `Vòng ${nextRound}/${state.totalRounds} — Chọn màu đèn & lời ước nguyện mới!`;

    return {
      state: {
        ...state,
        phase: 'crafting',
        currentRound: nextRound,
        wishChoices: nextChoices,
        roundSubmissions: {},
        usedWishIds: [...state.usedWishIds, ...nextChoices.map((c) => c.id)],
        statusText: nextMsg,
        lastEvent: nextMsg,
        logs: [...state.logs.slice(-24), createLog(nextMsg, now, state.logs.length, '🏮')],
        updatedAt: now,
      },
      ok: true,
    };
  }

  return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
}
