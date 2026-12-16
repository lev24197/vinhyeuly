import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_FARKLE_SETTINGS,
  FARKLE_DEFAULT_TARGET_SCORE,
  FARKLE_DICE_COUNT,
  type FarkleAction,
  type FarkleActionResult,
  type FarkleBestSelection,
  type FarkleDie,
  type FarkleEvalResult,
  type FarklePlayer,
  type FarkleSettings,
  type FarkleState,
} from './types.js';

const PLAYER_COLORS = ['#fb7185', '#38bdf8', '#fbbf24', '#a78bfa'];

function rollSingleDie(rng: RngProvider): number {
  const v = Math.floor(rng.nextFloat() * 6) + 1;
  return Math.max(1, Math.min(6, v));
}

function createFreshDice(): FarkleDie[] {
  return Array.from({ length: FARKLE_DICE_COUNT }, (_, id) => ({
    id,
    value: (id % 6) + 1,
    status: 'active',
  }));
}

/**
 * Evaluates a set of rolled/selected Farkle dice values strictly:
 * - Six of a kind = 3000
 * - Two Triplets = 2500
 * - Straight (1-2-3-4-5-6) = 1500
 * - Three Pairs (including 4+2) = 1500
 * - Five of a kind = 2000; Four of a kind = 1000
 * - Three of a kind: 1-1-1 = 1000, N-N-N = N * 100
 * - Single 1 = 100, Single 5 = 50
 * `valid` is true ONLY when `points > 0` and ZERO non-scoring dead dice are included!
 */
export function evaluateFarkleSelection(values: readonly number[]): FarkleEvalResult {
  if (values.length === 0) {
    return { valid: false, points: 0, label: '', deadCount: 0 };
  }

  const counts = [0, 0, 0, 0, 0, 0, 0]; // 1..6
  for (const v of values) {
    if (v >= 1 && v <= 6) counts[v] += 1;
  }

  // 6-die full-set special combinations
  if (values.length === 6) {
    for (let f = 1; f <= 6; f += 1) {
      if (counts[f] === 6) {
        return { valid: true, points: 3000, label: `Lục Quý ${f}! (+3000)`, deadCount: 0 };
      }
    }

    const isStraight =
      counts[1] === 1 &&
      counts[2] === 1 &&
      counts[3] === 1 &&
      counts[4] === 1 &&
      counts[5] === 1 &&
      counts[6] === 1;
    if (isStraight) {
      return { valid: true, points: 1500, label: 'Sảnh 1–6! (+1500)', deadCount: 0 };
    }

    const triplets = counts.filter((c) => c === 3).length;
    if (triplets === 2) {
      return { valid: true, points: 2500, label: '2 Bộ Ba! (+2500)', deadCount: 0 };
    }

    const pairs = counts.filter((c) => c === 2).length;
    const quads = counts.filter((c) => c === 4).length;
    if (pairs === 3 || (quads === 1 && pairs === 1)) {
      return { valid: true, points: 1500, label: '3 Đôi! (+1500)', deadCount: 0 };
    }
  }

  let points = 0;
  let deadCount = 0;
  const parts: string[] = [];

  for (let f = 1; f <= 6; f += 1) {
    const c = counts[f];
    if (c === 0) continue;

    if (c === 6) {
      points += 3000;
      parts.push(`Lục Quý ${f}`);
    } else if (c === 5) {
      points += 2000;
      parts.push(`Ngũ Quý ${f}`);
    } else if (c === 4) {
      points += 1000;
      parts.push(`Tứ Quý ${f}`);
    } else if (c === 3) {
      const triplePts = f === 1 ? 1000 : f * 100;
      points += triplePts;
      parts.push(`Bộ 3 số ${f}`);
    } else {
      if (f === 1) {
        points += c * 100;
        parts.push(c === 2 ? 'Đôi 1' : 'Số 1');
      } else if (f === 5) {
        points += c * 50;
        parts.push(c === 2 ? 'Đôi 5' : 'Số 5');
      } else {
        deadCount += c;
      }
    }
  }

  return {
    valid: points > 0 && deadCount === 0,
    points,
    label: parts.join(' + '),
    deadCount,
  };
}

/**
 * Finds the maximum-scoring valid subset among all currently unlocked (`'active'` or `'selected'`) dice.
 * Shared by Farkle detection, On-Demand `💡 Chọn đẹp`, and Bot AI!
 */
export function findBestFarkleSelection(dice: readonly FarkleDie[]): FarkleBestSelection {
  const unlocked = dice
    .map((d, index) => ({ d, index }))
    .filter((entry) => entry.d.status !== 'locked');

  if (unlocked.length === 0) {
    return { indices: [], points: 0, label: '' };
  }

  // Check if all 6 unlocked dice form a full 6-die special combo!
  if (unlocked.length === 6) {
    const fullEval = evaluateFarkleSelection(unlocked.map((u) => u.d.value));
    if (fullEval.valid) {
      return {
        indices: unlocked.map((u) => u.index),
        points: fullEval.points,
        label: fullEval.label,
      };
    }
  }

  const byFace = new Map<number, number[]>();
  for (const u of unlocked) {
    const list = byFace.get(u.d.value) ?? [];
    list.push(u.index);
    byFace.set(u.d.value, list);
  }

  const pickedIndices: number[] = [];
  for (let f = 1; f <= 6; f += 1) {
    const idxs = byFace.get(f) ?? [];
    if (idxs.length >= 3 || f === 1 || f === 5) {
      pickedIndices.push(...idxs);
    }
  }

  if (pickedIndices.length === 0) {
    return { indices: [], points: 0, label: '' };
  }

  pickedIndices.sort((a, b) => a - b);
  const pickedValues = pickedIndices.map((idx) => dice[idx].value);
  const res = evaluateFarkleSelection(pickedValues);
  return {
    indices: pickedIndices,
    points: res.points,
    label: res.label,
  };
}

/** Returns indices of unlocked dice that can contribute to at least one scoring combo. */
export function getScoringDieIndices(dice: readonly FarkleDie[]): number[] {
  return findBestFarkleSelection(dice).indices;
}

function recomputeSelectionFields(dice: readonly FarkleDie[]): {
  selectedScore: number;
  selectedValid: boolean;
  selectedLabel: string;
} {
  const selectedValues = dice.filter((d) => d.status === 'selected').map((d) => d.value);
  const res = evaluateFarkleSelection(selectedValues);
  return {
    selectedScore: res.valid ? res.points : 0,
    selectedValid: res.valid,
    selectedLabel: res.valid ? res.label : '',
  };
}

function makeScoresRecord(players: readonly FarklePlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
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
  const entry: GameLogEntry = {
    id: `farkle-${now}-${logs.length}`,
    timestamp: now,
    emoji,
    message,
    playerId,
  };
  return [entry, ...logs].slice(0, 45);
}

export function getFarklePlayer(
  state: FarkleState,
  playerId: string,
): FarklePlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getFarkleCurrentPlayer(state: FarkleState): FarklePlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function createInitialFarkleState(
  playersInput: CreatePlayerInput[],
  settingsInput?: Partial<FarkleSettings>,
  rng: RngProvider = defaultRng,
): FarkleState {
  const targetScore = Math.max(
    1000,
    Math.min(10000, Math.floor(settingsInput?.targetScore ?? DEFAULT_FARKLE_SETTINGS.targetScore)),
  );
  const settings: FarkleSettings = { targetScore };

  const players: FarklePlayer[] = playersInput.slice(0, 2).map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isBot: Boolean(p.isBot),
    score: 0,
    bestTurn: 0,
    farkles: 0,
    hotDiceHits: 0,
    wins: 0,
  }));

  const first = players[0];

  return {
    phase: 'playing',
    settings,
    targetScore,
    players,
    currentPlayerIndex: 0,
    turnStage: 'ready_to_roll',
    dice: createFreshDice(),
    turnScore: 0,
    selectedScore: 0,
    selectedValid: false,
    selectedLabel: '',
    hotDiceCount: 0,
    rollNumber: 0,
    turnCount: 0,
    lastFarkleDice: null,
    scores: makeScoresRecord(players),
    lastBanner: null,
    winnerId: null,
    statusText: first
      ? `Lượt ${first.name} — Đổ 6 xí ngầu chạm mốc ${targetScore}đ!`
      : `Bắt đầu Đổ Xí Ngầu Tham Lam ${FARKLE_DEFAULT_TARGET_SCORE}!`,
    logs: appendLog([], '🎲', `Khai cuộc Đổ Xí Ngầu Tham Lam (Mục tiêu ${targetScore}đ)!`, rng),
    updatedAt: rng.now(),
  };
}

function executeRoll(
  state: FarkleState,
  actor: FarklePlayer,
  diceToRoll: FarkleDie[],
  carryTurnScore: number,
  triggeredHotDice: boolean,
  rng: RngProvider,
): FarkleActionResult {
  const rolledDice: FarkleDie[] = diceToRoll.map((d) =>
    d.status === 'active' ? { ...d, value: rollSingleDie(rng) } : { ...d },
  );

  const best = findBestFarkleSelection(rolledDice);
  const nextRollNumber = state.rollNumber + 1;

  if (best.points === 0) {
    // 💥 FARKLE! Zero scoring dice in this roll -> lose turnScore and pass turn cleanly
    const nextIdx =
      state.players.length > 1 ? (state.currentPlayerIndex + 1) % state.players.length : 0;
    const nextPlayer = state.players[nextIdx] ?? actor;
    const nextPlayers = state.players.map((p) =>
      p.id === actor.id
        ? {
            ...p,
            farkles: p.farkles + 1,
            hotDiceHits: triggeredHotDice ? p.hotDiceHits + 1 : p.hotDiceHits,
          }
        : p,
    );

    const farkleValues = rolledDice.filter((d) => d.status === 'active').map((d) => d.value);

    return {
      ok: true,
      state: {
        ...state,
        players: nextPlayers,
        currentPlayerIndex: nextIdx,
        turnStage: 'ready_to_roll',
        dice: createFreshDice(),
        turnScore: 0,
        selectedScore: 0,
        selectedValid: false,
        selectedLabel: '',
        hotDiceCount: 0,
        rollNumber: nextRollNumber,
        turnCount: state.turnCount + 1,
        lastFarkleDice: farkleValues,
        scores: makeScoresRecord(nextPlayers),
        lastBanner: '💥 FARKLE! MẤT LƯỢT!',
        statusText: `${actor.name} bị FARKLE (${farkleValues.join('-')})! Đến lượt ${nextPlayer.name}!`,
        logs: appendLog(
          state.logs,
          '💥',
          `${actor.name} bị FARKLE mất ${carryTurnScore}đ lượt này!`,
          rng,
          actor.id,
        ),
        updatedAt: rng.now(),
      },
    };
  }

  const nextPlayers = triggeredHotDice
    ? state.players.map((p) =>
        p.id === actor.id ? { ...p, hotDiceHits: p.hotDiceHits + 1 } : p,
      )
    : state.players;

  return {
    ok: true,
    state: {
      ...state,
      players: nextPlayers,
      turnStage: 'selecting',
      dice: rolledDice,
      turnScore: carryTurnScore,
      selectedScore: 0,
      selectedValid: false,
      selectedLabel: '',
      hotDiceCount: triggeredHotDice ? state.hotDiceCount + 1 : state.hotDiceCount,
      rollNumber: nextRollNumber,
      lastFarkleDice: null,
      lastBanner: triggeredHotDice ? '🔥 HOT DICE! ĐỔ LẠI CẢ 6 VIÊN!' : null,
      statusText: triggeredHotDice
        ? `🔥 HOT DICE! ${actor.name} đang có +${carryTurnScore}đ — chọn xí ngầu ăn điểm!`
        : `${actor.name} chọn xí ngầu tính điểm rồi Lưu Điểm hoặc Đổ Tiếp!`,
      logs: triggeredHotDice
        ? appendLog(
            state.logs,
            '🔥',
            `${actor.name} kích hoạt HOT DICE! (đang giữ +${carryTurnScore}đ)`,
            rng,
            actor.id,
          )
        : state.logs,
      updatedAt: rng.now(),
    },
  };
}

export function applyFarkleAction(
  state: FarkleState,
  action: FarkleAction,
  rng: RngProvider = defaultRng,
): FarkleActionResult {
  const actor = getFarklePlayer(state, action.playerId);
  if (!actor) {
    return { state, ok: false, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'REMATCH') {
    const resetPlayers = state.players.map((p) => ({
      ...p,
      score: 0,
      bestTurn: 0,
      farkles: 0,
      hotDiceHits: 0,
    }));
    const first = resetPlayers[0];
    return {
      ok: true,
      state: {
        ...state,
        phase: 'playing',
        players: resetPlayers,
        currentPlayerIndex: 0,
        turnStage: 'ready_to_roll',
        dice: createFreshDice(),
        turnScore: 0,
        selectedScore: 0,
        selectedValid: false,
        selectedLabel: '',
        hotDiceCount: 0,
        rollNumber: 0,
        turnCount: 0,
        lastFarkleDice: null,
        scores: makeScoresRecord(resetPlayers),
        lastBanner: '🎲 VÁN MỚI!',
        winnerId: null,
        statusText: first
          ? `Ván mới! Lượt ${first.name} đổ 6 xí ngầu!`
          : 'Ván mới bắt đầu!',
        logs: appendLog(state.logs, '🔥', `${actor.name} bắt đầu ván Farkle mới!`, rng, actor.id),
        updatedAt: rng.now(),
      },
    };
  }

  if (state.phase !== 'playing') {
    return { state, ok: false, error: 'Ván chơi đã kết thúc.' };
  }

  const active = getFarkleCurrentPlayer(state);
  if (!active || active.id !== actor.id) {
    return { state, ok: false, error: 'Chưa tới lượt của bạn.' };
  }

  switch (action.type) {
    case 'ROLL_DICE': {
      if (state.turnStage === 'ready_to_roll') {
        return executeRoll(state, actor, createFreshDice(), 0, false, rng);
      }
      // If called during `'selecting'` with valid selected dice, gracefully act as `ROLL_AGAIN`
      if (state.selectedValid) {
        return applyFarkleAction(state, { type: 'ROLL_AGAIN', playerId: actor.id }, rng);
      }
      return {
        state,
        ok: false,
        error: 'Hãy chọn ít nhất 1 xí ngầu tính điểm trước khi đổ tiếp.',
      };
    }

    case 'TOGGLE_DIE': {
      if (state.turnStage !== 'selecting') {
        return { state, ok: false, error: 'Hãy đổ xí ngầu trước.' };
      }
      const idx = action.dieIndex;
      if (!Number.isInteger(idx) || idx < 0 || idx >= state.dice.length) {
        return { state, ok: false, error: 'Viên xí ngầu không hợp lệ.' };
      }
      const target = state.dice[idx];
      if (target.status === 'locked') {
        return { state, ok: false, error: 'Viên xí ngầu này đã khóa ở lượt đổ trước.' };
      }
      const nextDice: FarkleDie[] = state.dice.map((d, i) =>
        i === idx
          ? { ...d, status: d.status === 'selected' ? 'active' : 'selected' }
          : d,
      );
      const sel = recomputeSelectionFields(nextDice);
      return {
        ok: true,
        state: {
          ...state,
          dice: nextDice,
          ...sel,
          updatedAt: rng.now(),
        },
      };
    }

    case 'SELECT_BEST_SCORING': {
      if (state.turnStage !== 'selecting') {
        return { state, ok: false, error: 'Hãy đổ xí ngầu trước.' };
      }
      const best = findBestFarkleSelection(state.dice);
      const bestSet = new Set(best.indices);
      const nextDice: FarkleDie[] = state.dice.map((d, i) => {
        if (d.status === 'locked') return d;
        return { ...d, status: bestSet.has(i) ? 'selected' : 'active' };
      });
      const sel = recomputeSelectionFields(nextDice);
      return {
        ok: true,
        state: {
          ...state,
          dice: nextDice,
          ...sel,
          updatedAt: rng.now(),
        },
      };
    }

    case 'ROLL_AGAIN': {
      if (state.turnStage !== 'selecting') {
        return { state, ok: false, error: 'Hãy đổ xí ngầu mở lượt trước.' };
      }
      const selCount = state.dice.filter((d) => d.status === 'selected').length;
      if (selCount === 0 || !state.selectedValid) {
        return {
          state,
          ok: false,
          error: 'Hãy chọn tổ hợp xí ngầu tính điểm hợp lệ trước khi đổ tiếp.',
        };
      }

      const carryTurnScore = state.turnScore + state.selectedScore;
      const lockedDice: FarkleDie[] = state.dice.map((d) =>
        d.status === 'selected' ? { ...d, status: 'locked' } : { ...d },
      );

      const remainingActive = lockedDice.filter((d) => d.status === 'active').length;
      if (remainingActive === 0) {
        // 🔥 HOT DICE! All 6 dice scored -> refresh all 6 dice to active keeping carryTurnScore!
        return executeRoll(state, actor, createFreshDice(), carryTurnScore, true, rng);
      }

      return executeRoll(state, actor, lockedDice, carryTurnScore, false, rng);
    }

    case 'BANK_TURN': {
      if (state.turnStage !== 'selecting') {
        return { state, ok: false, error: 'Chưa có điểm lượt để lưu.' };
      }

      let addPoints = state.selectedScore;
      const selCount = state.dice.filter((d) => d.status === 'selected').length;
      if (selCount > 0) {
        if (!state.selectedValid) {
          return {
            state,
            ok: false,
            error: 'Vui lòng bỏ chọn các viên xí ngầu không tính điểm trước khi lưu.',
          };
        }
      } else {
        // 1-tap banking convenience: if 0 dice manually toggled, auto-score all scoring dice from this roll
        const best = findBestFarkleSelection(state.dice);
        if (best.points <= 0) {
          return { state, ok: false, error: 'Không có xí ngầu tính điểm để lưu.' };
        }
        addPoints = best.points;
      }

      const totalBanked = state.turnScore + addPoints;
      const nextScore = actor.score + totalBanked;
      const won = nextScore >= state.targetScore;
      const nextIdx =
        state.players.length > 1 ? (state.currentPlayerIndex + 1) % state.players.length : 0;
      const nextPlayer = state.players[nextIdx] ?? actor;

      const nextPlayers: FarklePlayer[] = state.players.map((p) =>
        p.id === actor.id
          ? {
              ...p,
              score: nextScore,
              bestTurn: Math.max(p.bestTurn, totalBanked),
              wins: won ? p.wins + 1 : p.wins,
            }
          : p,
      );

      const banner = won
        ? `👑 ${actor.name.toUpperCase()} VÔ ĐỊCH ${nextScore}Đ!`
        : `💰 LƯU +${totalBanked}Đ!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: won ? 'game_over' : 'playing',
          players: nextPlayers,
          currentPlayerIndex: won ? state.currentPlayerIndex : nextIdx,
          turnStage: 'ready_to_roll',
          dice: createFreshDice(),
          turnScore: 0,
          selectedScore: 0,
          selectedValid: false,
          selectedLabel: '',
          hotDiceCount: 0,
          turnCount: state.turnCount + 1,
          lastFarkleDice: null,
          scores: makeScoresRecord(nextPlayers),
          lastBanner: banner,
          winnerId: won ? actor.id : null,
          statusText: won
            ? `👑 ${actor.name} vượt mốc ${state.targetScore}đ và vô địch!`
            : `${actor.name} lưu +${totalBanked}đ! Lượt ${nextPlayer.name}!`,
          logs: appendLog(
            state.logs,
            won ? '👑' : '💰',
            won
              ? `${actor.name} lưu +${totalBanked}đ đạt ${nextScore}đ — Vô địch!`
              : `${actor.name} lưu an toàn +${totalBanked}đ (tổng ${nextScore}đ).`,
            rng,
            actor.id,
          ),
          updatedAt: rng.now(),
        },
      };
    }
  }
}
