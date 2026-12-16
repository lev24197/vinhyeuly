import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  DEFAULT_SIMON_SAYS_SETTINGS,
  SIMON_PADS,
  type SimonPadColor,
  type SimonSaysAction,
  type SimonSaysActionResult,
  type SimonSaysPlayer,
  type SimonSaysSettings,
  type SimonSaysState,
} from './types.js';

let simonLogCounter = 1;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function addSimonLog(
  state: SimonSaysState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `simon_log_${rng.now()}_${simonLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 60);
}

function cloneSimonState(state: SimonSaysState): SimonSaysState {
  return {
    ...state,
    settings: { ...state.settings },
    sequence: [...state.sequence],
    completedThisRoundIds: [...state.completedThisRoundIds],
    players: state.players.map((p) => ({ ...p })),
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

/** Picks a lively musical note (avoids 3 identical pads in a row). */
function pickNextPad(existing: readonly SimonPadColor[], rng: RngProvider): SimonPadColor {
  const raw = Math.floor(rng.nextFloat() * 4) % 4;
  let pad = (raw < 0 ? 0 : raw) as SimonPadColor;
  const len = existing.length;
  if (len >= 2 && existing[len - 1] === pad && existing[len - 2] === pad) {
    pad = ((pad + 1 + (Math.floor(rng.nextFloat() * 3) % 3)) % 4) as SimonPadColor;
  }
  return pad;
}

function buildInitialSequence(length: number, rng: RngProvider): SimonPadColor[] {
  const seq: SimonPadColor[] = [];
  for (let i = 0; i < length; i++) {
    seq.push(pickNextPad(seq, rng));
  }
  return seq;
}

/** Returns playback tempo interval (ms per note) — escalates smoothly each round! */
export function getSimonTempoMs(round: number): number {
  const safeRound = Math.max(1, Math.floor(round));
  return Math.max(240, 560 - (safeRound - 1) * 28);
}

export function getSimonSaysPlayer(
  state: SimonSaysState,
  playerId: string
): SimonSaysPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getSimonSaysCurrentPlayer(state: SimonSaysState): SimonSaysPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

function findNextActivePendingIndex(state: SimonSaysState, startAfterIdx: number): number {
  const n = state.players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (startAfterIdx + offset) % n;
    const pl = state.players[idx];
    if (!pl.eliminated && !state.completedThisRoundIds.includes(pl.id)) {
      return idx;
    }
  }
  return -1;
}

function findFirstSurvivorIndex(state: SimonSaysState): number {
  const idx = state.players.findIndex((p) => !p.eliminated);
  return idx >= 0 ? idx : 0;
}

function finishGameWithTopWinner(
  state: SimonSaysState,
  reason: string,
  banner: string,
  rng: RngProvider
): void {
  const survivors = state.players.filter((p) => !p.eliminated);
  const pool = survivors.length > 0 ? survivors : state.players;
  const sorted = [...pool].sort(
    (a, b) =>
      b.score - a.score ||
      b.longestSequence - a.longestSequence ||
      b.roundsCleared - a.roundsCleared
  );
  const winner = sorted[0];
  winner.wins += 1;
  state.phase = 'game_over';
  state.winnerId = winner.id;
  state.lastBanner = banner;
  state.statusText = reason;
  addSimonLog(state, '👑', reason, rng, winner.id);
}

function advanceAfterRoundProgress(
  state: SimonSaysState,
  actorIdx: number,
  rng: RngProvider
): void {
  const survivors = state.players.filter((p) => !p.eliminated);
  if (survivors.length <= 1) {
    const champ = survivors[0] ?? state.players[0];
    finishGameWithTopWinner(
      state,
      `👑 ${champ.name} trụ vững cuối cùng (chuỗi ${champ.longestSequence} nốt, ${champ.score}đ)!`,
      '👑 CHIẾN THẮNG SẮC MÀU!',
      rng
    );
    return;
  }

  const nextIdx = findNextActivePendingIndex(state, actorIdx);
  if (nextIdx >= 0) {
    state.currentPlayerIndex = nextIdx;
    state.inputProgress = 0;
    const nextPl = state.players[nextIdx];
    state.statusText = `🎨 Lượt ${nextPl.name} lặp lại chuỗi ${state.sequence.length} nốt (Vòng ${state.round})!`;
    return;
  }

  // Every surviving player cleared this round!
  if (state.round >= state.settings.maxRound) {
    const sorted = [...survivors].sort(
      (a, b) => b.score - a.score || b.longestSequence - a.longestSequence
    );
    const champ = sorted[0];
    finishGameWithTopWinner(
      state,
      `👑 Đỉnh cao! Hoàn thành đủ ${state.settings.maxRound} vòng — ${champ.name} vô địch (${champ.score}đ)!`,
      '👑 CHINH PHỤC TỐI ĐA!',
      rng
    );
    return;
  }

  // Escalate round: append 1 fresh note & speed up tempo!
  state.round += 1;
  const nextNote = pickNextPad(state.sequence, rng);
  state.sequence.push(nextNote);
  state.completedThisRoundIds = [];
  state.inputProgress = 0;
  state.currentPlayerIndex = findFirstSurvivorIndex(state);
  const starter = state.players[state.currentPlayerIndex];
  state.lastBanner = `🔥 TĂNG TỐC! Vòng ${state.round} (${state.sequence.length} nốt)`;
  state.statusText = `🔥 Tăng tốc vòng ${state.round} (${state.sequence.length} nốt) · Lượt ${starter.name}!`;

  addSimonLog(
    state,
    '🔥',
    `Tất cả vượt qua! Vòng ${state.round} tăng tốc lên ${state.sequence.length} nốt (${getSimonTempoMs(state.round)}ms/nốt).`,
    rng
  );
}

function handleCompleteSequence(
  state: SimonSaysState,
  actorIdx: number,
  rng: RngProvider
): void {
  const player = state.players[actorIdx];
  const gained = state.sequence.length * 10 + state.round * 5;
  player.score += gained;
  player.longestSequence = Math.max(player.longestSequence, state.sequence.length);
  player.roundsCleared += 1;
  state.scores[player.id] = player.score;
  state.completedThisRoundIds.push(player.id);
  state.inputProgress = 0;
  state.lastBanner = '✨ CHUỖI HOÀN HẢO!';

  addSimonLog(
    state,
    '✨',
    `${player.name} nhớ chuẩn ${state.sequence.length} nốt (+${gained}đ)!`,
    rng,
    player.id
  );

  advanceAfterRoundProgress(state, actorIdx, rng);
}

function handleFailSequence(
  state: SimonSaysState,
  actorIdx: number,
  wrongPad: SimonPadColor | undefined,
  rng: RngProvider
): void {
  const player = state.players[actorIdx];
  player.eliminated = true;
  state.lastErrorBy = player.id;
  state.inputProgress = 0;
  state.lastBanner = '💥 NHẦM MÀU RỒI!';

  const padInfo = wrongPad !== undefined ? SIMON_PADS[wrongPad] : null;
  const detail = padInfo ? ` (nhấn nhầm ${padInfo.emoji} ${padInfo.name})` : '';
  addSimonLog(
    state,
    '💥',
    `${player.name} nhấn sai chuỗi vòng ${state.round}${detail}!`,
    rng,
    player.id
  );

  advanceAfterRoundProgress(state, actorIdx, rng);
}

export function createInitialSimonSaysState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<SimonSaysSettings>,
  rng: RngProvider = defaultRng
): SimonSaysState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Ghi Nhớ Sắc Màu hỗ trợ từ 2 đến 4 người chơi.');
  }

  const startLength = clamp(
    Math.floor(partialSettings?.startLength ?? DEFAULT_SIMON_SAYS_SETTINGS.startLength),
    2,
    6
  );
  const maxRound = clamp(
    Math.floor(partialSettings?.maxRound ?? DEFAULT_SIMON_SAYS_SETTINGS.maxRound),
    4,
    20
  );

  const settings: SimonSaysSettings = { startLength, maxRound };
  const sequence = buildInitialSequence(startLength, rng);

  const players: SimonSaysPlayer[] = playerInputs.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    score: 0,
    longestSequence: 0,
    roundsCleared: 0,
    eliminated: false,
    replaysLeft: 1,
    wins: 0,
  }));

  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;

  const first = players[0];
  const state: SimonSaysState = {
    phase: 'playing',
    settings,
    round: 1,
    sequence,
    currentPlayerIndex: 0,
    inputProgress: 0,
    completedThisRoundIds: [],
    turnCount: 0,
    players,
    scores,
    lastErrorBy: null,
    lastBanner: null,
    winnerId: null,
    statusText: `👀 Quan sát chuỗi ${startLength} nốt · Lượt ${first.name}!`,
    logs: [],
    updatedAt: rng.now(),
  };

  addSimonLog(
    state,
    '🎨',
    `Bắt đầu Ghi Nhớ Sắc Màu Âm Nhạc! Vòng 1 có ${startLength} nốt — nhớ chính xác để vượt đối thủ.`,
    rng
  );

  return state;
}

export function applySimonSaysAction(
  prevState: SimonSaysState,
  action: SimonSaysAction,
  rng: RngProvider = defaultRng
): SimonSaysActionResult {
  if (action.type === 'REMATCH') {
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }

    const state = cloneSimonState(prevState);
    state.phase = 'playing';
    state.round = 1;
    state.sequence = buildInitialSequence(state.settings.startLength, rng);
    state.currentPlayerIndex = 0;
    state.inputProgress = 0;
    state.completedThisRoundIds = [];
    state.turnCount = 0;
    state.lastErrorBy = null;
    state.lastBanner = null;
    state.winnerId = null;
    state.updatedAt = rng.now();

    for (const p of state.players) {
      p.score = 0;
      p.longestSequence = 0;
      p.roundsCleared = 0;
      p.eliminated = false;
      p.replaysLeft = 1;
      state.scores[p.id] = 0;
    }

    const first = state.players[0];
    state.statusText = `🔄 Ván mới! Chuỗi ${state.sequence.length} nốt · Lượt ${first.name}!`;
    addSimonLog(state, '🔄', `${requester.name} mở ván Ghi Nhớ Sắc Màu mới!`, rng, requester.id);
    return { state, ok: true };
  }

  if (prevState.phase !== 'playing') {
    return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc — bấm Chơi lại!' };
  }

  const actorIdx = prevState.currentPlayerIndex;
  const actor = prevState.players[actorIdx];
  if (!actor || actor.id !== action.playerId || actor.eliminated) {
    return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn!' };
  }

  const state = cloneSimonState(prevState);
  state.turnCount += 1;
  state.updatedAt = rng.now();

  if (action.type === 'USE_REPLAY') {
    const player = state.players[actorIdx];
    if (player.replaysLeft <= 0) {
      return { state: prevState, ok: false, error: 'Bạn đã dùng hết lượt xem lại chuỗi!' };
    }
    if (state.inputProgress > 0) {
      return { state: prevState, ok: false, error: 'Chỉ xem lại chuỗi trước khi bắt đầu gõ!' };
    }
    player.replaysLeft -= 1;
    state.lastBanner = '🔁 ĐANG PHÁT LẠI CHUỖI!';
    addSimonLog(state, '🔁', `${player.name} dùng quyền xem lại chuỗi!`, rng, player.id);
    return { state, ok: true };
  }

  if (action.type === 'COMPLETE_ROUND_SEQUENCE') {
    handleCompleteSequence(state, actorIdx, rng);
    return { state, ok: true };
  }

  if (action.type === 'FAIL_SEQUENCE') {
    handleFailSequence(state, actorIdx, action.wrongPad, rng);
    return { state, ok: true };
  }

  if (action.type === 'SUBMIT_SEQUENCE_STEP') {
    if (action.pad !== 0 && action.pad !== 1 && action.pad !== 2 && action.pad !== 3) {
      return { state: prevState, ok: false, error: 'Ô màu không hợp lệ.' };
    }
    const expected = state.sequence[state.inputProgress];
    if (action.pad !== expected) {
      handleFailSequence(state, actorIdx, action.pad, rng);
      return { state, ok: true };
    }

    state.inputProgress += 1;
    if (state.inputProgress >= state.sequence.length) {
      handleCompleteSequence(state, actorIdx, rng);
    } else {
      const player = state.players[actorIdx];
      state.lastBanner = null;
      state.statusText = `🎵 ${player.name}: đúng ${state.inputProgress}/${state.sequence.length} nốt...`;
    }
    return { state, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không được hỗ trợ.' };
}
