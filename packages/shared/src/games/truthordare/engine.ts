import { TRUTH_OR_DARE_MOODS, TRUTH_OR_DARE_PROMPTS } from './prompts.js';
import {
  DEFAULT_TRUTHORDARE_SETTINGS,
  type TruthOrDareAction,
  type TruthOrDareActionResult,
  type TruthOrDareKind,
  type TruthOrDareMood,
  type TruthOrDarePlayer,
  type TruthOrDarePlayerInput,
  type TruthOrDarePrompt,
  type TruthOrDareRng,
  type TruthOrDareSettings,
  type TruthOrDareState,
} from './types.js';

const TWO_PI = Math.PI * 2;

const defaultTruthOrDareRng: TruthOrDareRng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function isValidMood(mood: unknown): mood is TruthOrDareMood {
  return (TRUTH_OR_DARE_MOODS as readonly unknown[]).includes(mood);
}

function isValidKind(kind: unknown): kind is TruthOrDareKind {
  return kind === 'truth' || kind === 'dare';
}

function normalizeSettings(partial?: Partial<TruthOrDareSettings>): TruthOrDareSettings {
  const mood =
    partial?.mood === 'all' || isValidMood(partial?.mood)
      ? partial.mood
      : DEFAULT_TRUTHORDARE_SETTINGS.mood;
  return {
    totalRounds: Math.max(
      2,
      Math.min(30, Math.floor(partial?.totalRounds ?? DEFAULT_TRUTHORDARE_SETTINGS.totalRounds))
    ),
    mood,
    completedPoints: Math.max(
      1,
      Math.min(50, Math.floor(partial?.completedPoints ?? DEFAULT_TRUTHORDARE_SETTINGS.completedPoints))
    ),
    skipPenalty: Math.max(
      -20,
      Math.min(0, Math.floor(partial?.skipPenalty ?? DEFAULT_TRUTHORDARE_SETTINGS.skipPenalty))
    ),
  };
}

function createFreshPlayers(inputs: readonly TruthOrDarePlayerInput[]): TruthOrDarePlayer[] {
  return inputs.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: 0,
    completedCount: 0,
    skippedCount: 0,
    truthCount: 0,
    dareCount: 0,
  }));
}

export function createInitialTruthOrDareState(
  players: TruthOrDarePlayerInput[],
  settings?: Partial<TruthOrDareSettings>,
  _rng: TruthOrDareRng = defaultTruthOrDareRng
): TruthOrDareState {
  const resolved = normalizeSettings(settings);
  const roster = createFreshPlayers(players);
  const roundWins: Record<string, number> = {};
  for (const p of roster) {
    roundWins[p.id] = 0;
  }

  const starter = roster[0];
  return {
    phase: 'spinning',
    settings: resolved,
    players: roster,
    currentPlayerIndex: 0,
    targetPlayerId: null,
    raterPlayerId: null,
    bottleAngleRad: 0,
    spinCount: 0,
    currentChoice: null,
    currentPrompt: null,
    lastOutcome: null,
    customPrompts: [],
    usedPromptIds: [],
    history: [],
    roundNumber: 1,
    lastEvent: starter
      ? `Vòng 1/${resolved.totalRounds}: ${starter.name} hãy xoay chai nào!`
      : `Vòng 1/${resolved.totalRounds} bắt đầu!`,
    winnerId: null,
    winReason: null,
    roundWins,
  };
}

function drawPromptForChoice(
  kind: TruthOrDareKind,
  mood: TruthOrDareMood | 'all',
  customPrompts: readonly TruthOrDarePrompt[],
  usedPromptIds: readonly string[],
  rng: TruthOrDareRng
): TruthOrDarePrompt {
  const usedSet = new Set(usedPromptIds);

  // 1. Prioritize unseen custom couple prompts matching choice (& mood if filtered)
  const unseenCustom = customPrompts.filter(
    (p) => p.kind === kind && (mood === 'all' || p.mood === mood) && !usedSet.has(p.id)
  );
  if (unseenCustom.length > 0) {
    const idx = Math.floor(rng.nextFloat() * unseenCustom.length) % unseenCustom.length;
    return unseenCustom[idx];
  }

  // 2. Built-in prompts matching choice & mood
  const moodBuiltIn = TRUTH_OR_DARE_PROMPTS.filter(
    (p) => p.kind === kind && (mood === 'all' || p.mood === mood)
  );
  const unseenBuiltIn = moodBuiltIn.filter((p) => !usedSet.has(p.id));
  if (unseenBuiltIn.length > 0) {
    const idx = Math.floor(rng.nextFloat() * unseenBuiltIn.length) % unseenBuiltIn.length;
    return unseenBuiltIn[idx];
  }

  // 3. Fallback pool (recycle matching prompts)
  const fallbackPool =
    moodBuiltIn.length > 0
      ? moodBuiltIn
      : TRUTH_OR_DARE_PROMPTS.filter((p) => p.kind === kind);
  const idx = Math.floor(rng.nextFloat() * fallbackPool.length) % fallbackPool.length;
  return fallbackPool[idx];
}

function resolveTruthOrDareWinner(
  players: readonly TruthOrDarePlayer[],
  roundWins: Record<string, number>
): { winnerId: string | null; winReason: string; updatedWins: Record<string, number> } {
  const ranked = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.completedCount - a.completedCount;
  });

  const updatedWins = { ...roundWins };
  const top = ranked[0];
  const second = ranked[1];

  if (!top) {
    return { winnerId: null, winReason: 'Kết thúc trò chơi Thật Lòng Hay Thử Thách!', updatedWins };
  }

  if (second && top.score === second.score && top.completedCount === second.completedCount) {
    return {
      winnerId: null,
      winReason: `Hòa nhau cực ngọt với ${top.score} điểm!`,
      updatedWins,
    };
  }

  updatedWins[top.id] = (updatedWins[top.id] ?? 0) + 1;
  return {
    winnerId: top.id,
    winReason: `${top.name} thắng lớn với ${top.score} điểm (${top.completedCount} thử thách hoàn thành)!`,
    updatedWins,
  };
}

export function applyTruthOrDareAction(
  state: TruthOrDareState,
  action: TruthOrDareAction,
  rng: TruthOrDareRng = defaultTruthOrDareRng
): TruthOrDareActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (actorIdx === -1) {
    return { state, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'reset_game': {
      const inputs: TruthOrDarePlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      return { state: createInitialTruthOrDareState(inputs, state.settings, rng), ok: true };
    }

    case 'add_custom_prompt': {
      if (state.phase === 'game_over') {
        return { state, ok: false, error: 'Ván chơi đã kết thúc.' };
      }
      if (!isValidKind(action.kind)) {
        return { state, ok: false, error: 'Loại câu hỏi phải là truth hoặc dare.' };
      }
      if (!isValidMood(action.mood)) {
        return { state, ok: false, error: 'Chủ đề tâm trạng không hợp lệ.' };
      }
      const trimmed = typeof action.text === 'string' ? action.text.trim() : '';
      if (trimmed.length < 4 || trimmed.length > 200) {
        return { state, ok: false, error: 'Nội dung câu hỏi/thử thách cần dài từ 4 đến 200 ký tự.' };
      }

      const actor = state.players[actorIdx];
      const newPrompt: TruthOrDarePrompt = {
        id: `custom_${state.customPrompts.length + 1}_${Math.floor(rng.nextFloat() * 100000)}`,
        kind: action.kind,
        mood: action.mood,
        text: trimmed,
        isCustom: true,
        authorName: actor.name,
      };

      const kindLabel = action.kind === 'truth' ? 'Thật Lòng' : 'Thử Thách';
      return {
        state: {
          ...state,
          customPrompts: [...state.customPrompts, newPrompt],
          lastEvent: `${actor.name} vừa thêm một thẻ ${kindLabel} tự chế (${action.mood})!`,
        },
        ok: true,
      };
    }

    case 'spin_bottle': {
      if (state.phase !== 'spinning') {
        return { state, ok: false, error: 'Không ở lượt xoay chai.' };
      }
      if (actorIdx !== state.currentPlayerIndex) {
        return { state, ok: false, error: 'Chưa đến lượt bạn xoay chai.' };
      }

      const count = Math.max(1, state.players.length);
      const targetIdx = Math.floor(rng.nextFloat() * count) % count;
      const target = state.players[targetIdx];
      const raterIdx = count > 1 ? (targetIdx + 1) % count : targetIdx;
      const rater = state.players[raterIdx];

      // Compute deterministic monotonic forward 3D spin angle landing squarely on target's seat
      const fullSpins = 3 + Math.floor(rng.nextFloat() * 4); // 3..6 full revolutions
      const seatAngle = (targetIdx / count) * TWO_PI;
      const microJitter = (rng.nextFloat() - 0.5) * 0.16;
      const currentRevs = Math.floor(state.bottleAngleRad / TWO_PI);
      const rawAngle = (currentRevs + fullSpins) * TWO_PI + seatAngle + microJitter;
      const bottleAngleRad = Math.round(rawAngle * 1000) / 1000;

      const spinner = state.players[actorIdx];
      return {
        state: {
          ...state,
          phase: 'choosing',
          targetPlayerId: target.id,
          raterPlayerId: rater.id,
          bottleAngleRad,
          spinCount: state.spinCount + 1,
          currentChoice: null,
          currentPrompt: null,
          lastOutcome: null,
          lastEvent: `${spinner.name} xoay chai — mũi chai chỉ đúng vào ${target.name}! Chọn Thật Lòng hay Thử Thách nào?`,
        },
        ok: true,
      };
    }

    case 'choose_mode': {
      if (state.phase !== 'choosing') {
        return { state, ok: false, error: 'Không ở bước chọn Thật Lòng hay Thử Thách.' };
      }
      if (action.playerId !== state.targetPlayerId) {
        return { state, ok: false, error: 'Chỉ người bị chai chỉ vào mới được chọn.' };
      }
      if (!isValidKind(action.choice)) {
        return { state, ok: false, error: 'Lựa chọn không hợp lệ (chỉ nhận truth hoặc dare).' };
      }

      const prompt = drawPromptForChoice(
        action.choice,
        state.settings.mood,
        state.customPrompts,
        state.usedPromptIds,
        rng
      );

      const players = state.players.map((p) =>
        p.id === state.targetPlayerId
          ? {
              ...p,
              truthCount: p.truthCount + (action.choice === 'truth' ? 1 : 0),
              dareCount: p.dareCount + (action.choice === 'dare' ? 1 : 0),
            }
          : { ...p }
      );

      const target = players.find((p) => p.id === state.targetPlayerId);
      const rater = players.find((p) => p.id === state.raterPlayerId);
      const label = action.choice === 'truth' ? 'Thật Lòng 💬' : 'Thử Thách 🔥';

      return {
        state: {
          ...state,
          phase: 'performing',
          players,
          currentChoice: action.choice,
          currentPrompt: prompt,
          usedPromptIds: [...state.usedPromptIds, prompt.id],
          lastEvent: `${target?.name ?? 'Người chơi'} chọn ${label}! ${rater?.name ?? 'Đối phương'} sẽ chấm điểm sau khi hoàn thành.`,
        },
        ok: true,
      };
    }

    case 'rate_turn': {
      if (state.phase !== 'performing') {
        return { state, ok: false, error: 'Chưa đến bước chấm điểm.' };
      }
      if (action.playerId !== state.raterPlayerId) {
        return { state, ok: false, error: 'Chỉ người chấm điểm mới được đánh giá lượt này.' };
      }
      if (action.outcome !== 'completed' && action.outcome !== 'skip') {
        return { state, ok: false, error: 'Kết quả đánh giá phải là completed hoặc skip.' };
      }
      if (!state.targetPlayerId || !state.currentChoice || !state.currentPrompt) {
        return { state, ok: false, error: 'Thiếu dữ liệu lượt chơi hiện tại.' };
      }

      const delta =
        action.outcome === 'completed'
          ? state.settings.completedPoints
          : state.settings.skipPenalty;

      const players = state.players.map((p) =>
        p.id === state.targetPlayerId
          ? {
              ...p,
              score: p.score + delta,
              completedCount: p.completedCount + (action.outcome === 'completed' ? 1 : 0),
              skippedCount: p.skippedCount + (action.outcome === 'skip' ? 1 : 0),
            }
          : { ...p }
      );

      const target = players.find((p) => p.id === state.targetPlayerId)!;
      const historyEntry = {
        roundNumber: state.roundNumber,
        targetPlayerId: target.id,
        targetPlayerName: target.name,
        raterPlayerId: action.playerId,
        kind: state.currentChoice,
        promptText: state.currentPrompt.text,
        outcome: action.outcome,
        pointsDelta: delta,
      };
      const history = [...state.history, historyEntry];

      const outcomeMsg =
        action.outcome === 'completed'
          ? `${target.name} hoàn thành xuất sắc (+${delta} điểm)!`
          : `${target.name} chọn bỏ qua (${delta} điểm — nhận hình phạt nhẹ từ đối phương)!`;

      if (state.roundNumber >= state.settings.totalRounds) {
        const fin = resolveTruthOrDareWinner(players, state.roundWins);
        return {
          state: {
            ...state,
            phase: 'game_over',
            players,
            lastOutcome: action.outcome,
            history,
            winnerId: fin.winnerId,
            winReason: fin.winReason,
            lastEvent: `${outcomeMsg} ${fin.winReason}`,
            roundWins: fin.updatedWins,
          },
          ok: true,
        };
      }

      return {
        state: {
          ...state,
          phase: 'round_over',
          players,
          lastOutcome: action.outcome,
          history,
          lastEvent: `${outcomeMsg} Sẵn sàng xoay chai vòng tiếp theo!`,
        },
        ok: true,
      };
    }

    case 'next_round': {
      if (state.phase === 'round_over') {
        const nextRoundNum = state.roundNumber + 1;
        const nextSpinnerIdx = (state.currentPlayerIndex + 1) % Math.max(1, state.players.length);
        const nextSpinner = state.players[nextSpinnerIdx];
        return {
          state: {
            ...state,
            phase: 'spinning',
            currentPlayerIndex: nextSpinnerIdx,
            targetPlayerId: null,
            raterPlayerId: null,
            currentChoice: null,
            currentPrompt: null,
            lastOutcome: null,
            roundNumber: nextRoundNum,
            lastEvent: `Vòng ${nextRoundNum}/${state.settings.totalRounds}: Đến lượt ${nextSpinner?.name ?? 'người chơi'} xoay chai!`,
          },
          ok: true,
        };
      }

      if (state.phase === 'game_over') {
        const inputs: TruthOrDarePlayerInput[] = state.players.map((p) => ({
          id: p.id,
          name: p.name,
          avatarId: p.avatarId,
          color: p.color,
          isBot: p.isBot,
        }));
        const fresh = createInitialTruthOrDareState(inputs, state.settings, rng);
        return {
          state: {
            ...fresh,
            customPrompts: [...state.customPrompts],
            roundWins: { ...state.roundWins },
          },
          ok: true,
        };
      }

      return { state, ok: false, error: 'Lượt hiện tại chưa kết thúc.' };
    }

    default:
      return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
