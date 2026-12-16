import {
  DEFAULT_LIARS_DICE_SETTINGS,
  type GameLogEntry,
  type LiarsDiceAction,
  type LiarsDiceActionResult,
  type LiarsDiceBid,
  type LiarsDiceFace,
  type LiarsDicePlayer,
  type LiarsDicePlayerInput,
  type LiarsDiceRevealSummary,
  type LiarsDiceSettings,
  type LiarsDiceState,
  type RngProvider,
} from './types.js';

export const LIARS_DICE_BID_FACES: readonly LiarsDiceFace[] = [2, 3, 4, 5, 6];

const defaultLiarsDiceRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export function isValidLiarsDiceFace(face: unknown): face is LiarsDiceFace {
  return face === 2 || face === 3 || face === 4 || face === 5 || face === 6;
}

export function rollLiarsDiceCup(count: number, rng: RngProvider): number[] {
  const safeCount = Math.max(0, Math.floor(count));
  const dice: number[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    const val = Math.floor(rng.nextFloat() * 6) + 1;
    dice.push(Math.max(1, Math.min(6, val)));
  }
  return dice.sort((a, b) => a - b);
}

/**
 * Counts how many dice in `dice` match `face`, treating `1`s as Wild (`Đa Năng`).
 */
export function countLiarsDiceMatches(
  dice: readonly number[],
  face: LiarsDiceFace
): { total: number; wilds: number } {
  let total = 0;
  let wilds = 0;
  for (const d of dice) {
    if (d === 1) {
      total += 1;
      wilds += 1;
    } else if (d === face) {
      total += 1;
    }
  }
  return { total, wilds };
}

export function isValidLiarsBid(
  quantity: number,
  face: LiarsDiceFace,
  currentBid: LiarsDiceBid | null,
  totalDiceOnTable: number
): boolean {
  if (!Number.isInteger(quantity) || !isValidLiarsDiceFace(face)) {
    return false;
  }
  if (quantity < 1 || quantity > Math.max(1, totalDiceOnTable)) {
    return false;
  }
  if (!currentBid) {
    return true;
  }
  if (quantity > currentBid.quantity) {
    return true;
  }
  if (quantity === currentBid.quantity && face > currentBid.face) {
    return true;
  }
  return false;
}

export function getMinimumNextLiarsBid(
  currentBid: LiarsDiceBid | null,
  totalDiceOnTable: number
): { quantity: number; face: LiarsDiceFace } | null {
  if (!currentBid) {
    return { quantity: 1, face: 2 };
  }
  if (currentBid.face < 6) {
    return {
      quantity: currentBid.quantity,
      face: (currentBid.face + 1) as LiarsDiceFace,
    };
  }
  if (currentBid.quantity < totalDiceOnTable) {
    return {
      quantity: currentBid.quantity + 1,
      face: 2,
    };
  }
  return null;
}

function normalizeSettings(partial?: Partial<LiarsDiceSettings>): LiarsDiceSettings {
  const startingDice = Math.max(
    2,
    Math.min(6, Math.floor(partial?.startingDice ?? DEFAULT_LIARS_DICE_SETTINGS.startingDice))
  );
  return { startingDice };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🎲',
  playerId?: string
): GameLogEntry {
  return {
    id: `ld_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly LiarsDicePlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.diceCount;
  }
  return scores;
}

function findNextAliveIndex(players: readonly LiarsDicePlayer[], fromIndex: number): number {
  const n = players.length;
  if (n === 0) return 0;
  for (let offset = 1; offset <= n; offset += 1) {
    const idx = (fromIndex + offset) % n;
    if (!players[idx].eliminated && players[idx].diceCount > 0) {
      return idx;
    }
  }
  return fromIndex;
}

function sumTableDice(players: readonly LiarsDicePlayer[]): number {
  let total = 0;
  for (const p of players) {
    total += p.diceCount;
  }
  return total;
}

function buildFreshMatch(
  inputs: readonly LiarsDicePlayerInput[],
  settings: LiarsDiceSettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): LiarsDiceState {
  const clamped = inputs.slice(0, 4);
  const players: LiarsDicePlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    diceCount: settings.startingDice,
    dice: rollLiarsDiceCup(settings.startingDice, rng),
    eliminated: false,
    bluffsCaught: 0,
    score: settings.startingDice,
  }));

  const normalizedRoundWins: Record<string, number> = { ...roundWins };
  for (const p of players) {
    if (typeof normalizedRoundWins[p.id] !== 'number') {
      normalizedRoundWins[p.id] = 0;
    }
  }

  const now = rng.now();
  const totalDiceOnTable = sumTableDice(players);
  const starter = players[0];
  const startMsg = `Lắc cốc! Tổng ${totalDiceOnTable} viên trên bàn (⭐ mặt 1 là Đa Năng). Lượt ${starter?.name ?? 'P1'} khai giá!`;

  return {
    phase: 'bidding',
    settings,
    roundNumber: 1,
    totalDiceOnTable,
    currentTurnIndex: 0,
    currentBid: null,
    bidHistory: [],
    lastReveal: null,
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    winnerId: null,
    winReason: null,
    statusText: `Vòng 1 — Lượt ${starter?.name ?? 'P1'} khai giá mở màn!`,
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '🎲')],
    updatedAt: now,
  };
}

export function createInitialLiarsDiceState(
  playerInputs: readonly LiarsDicePlayerInput[],
  settings?: Partial<LiarsDiceSettings>,
  rng: RngProvider = defaultLiarsDiceRng
): LiarsDiceState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyLiarsDiceAction(
  state: LiarsDiceState,
  action: LiarsDiceAction,
  rng: RngProvider = defaultLiarsDiceRng
): LiarsDiceActionResult {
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

  if (action.type === 'NEXT_ROUND' || action.type === 'next_round') {
    if (state.phase !== 'reveal') {
      return { state, ok: false, error: 'Chưa mở cốc kết thúc vòng hiện tại.' };
    }

    const aliveCount = state.players.filter((p) => !p.eliminated && p.diceCount > 0).length;
    if (aliveCount <= 1) {
      const winner = state.players.find((p) => !p.eliminated && p.diceCount > 0) ?? state.players[0];
      const nextRoundWins = { ...state.roundWins };
      if (winner) {
        nextRoundWins[winner.id] = (nextRoundWins[winner.id] ?? 0) + 1;
      }
      const winReason = `🏆 ${winner?.name ?? 'Người chơi'} trụ vững cuối cùng với ${winner?.diceCount ?? 0} viên xúc xắc!`;
      return {
        state: {
          ...state,
          phase: 'game_over',
          winnerId: winner?.id ?? null,
          winReason,
          roundWins: nextRoundWins,
          statusText: winReason,
          lastEvent: winReason,
          updatedAt: now,
        },
        ok: true,
      };
    }

    const nextPlayers = state.players.map((p) => ({
      ...p,
      dice: p.eliminated || p.diceCount <= 0 ? [] : rollLiarsDiceCup(p.diceCount, rng),
      score: p.diceCount,
    }));

    // Classic Perudo rule: the player who lost a die starts the next round (or next alive if eliminated)
    const loserIdx = state.lastReveal
      ? nextPlayers.findIndex((p) => p.id === state.lastReveal!.loserId)
      : -1;
    let nextTurnIndex = 0;
    if (loserIdx >= 0 && !nextPlayers[loserIdx].eliminated) {
      nextTurnIndex = loserIdx;
    } else if (loserIdx >= 0) {
      nextTurnIndex = findNextAliveIndex(nextPlayers, loserIdx);
    } else {
      nextTurnIndex = findNextAliveIndex(nextPlayers, state.currentTurnIndex);
    }

    const nextRound = state.roundNumber + 1;
    const totalDice = sumTableDice(nextPlayers);
    const starter = nextPlayers[nextTurnIndex];
    const msg = `🎲 Vòng ${nextRound} — Lắc lại ${totalDice} viên! Lượt ${starter?.name ?? 'P1'} khai giá!`;

    return {
      state: {
        ...state,
        phase: 'bidding',
        roundNumber: nextRound,
        totalDiceOnTable: totalDice,
        currentTurnIndex: nextTurnIndex,
        currentBid: null,
        bidHistory: [],
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: msg,
        lastEvent: msg,
        logs: [...state.logs.slice(-24), createLog(msg, now, state.logs.length, '🎲')],
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (state.phase !== 'bidding') {
    return { state, ok: false, error: 'Đang không ở giai đoạn khai giá.' };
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

  if (action.type === 'PLACE_BID') {
    if (!isValidLiarsBid(action.quantity, action.face, state.currentBid, state.totalDiceOnTable)) {
      return {
        state,
        ok: false,
        error: 'Giá khai phải cao hơn giá trước (nhiều viên hơn hoặc mặt lớn hơn)!',
      };
    }

    const bid: LiarsDiceBid = {
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      quantity: action.quantity,
      face: action.face,
    };
    const nextTurnIndex = findNextAliveIndex(state.players, state.currentTurnIndex);
    const nextPlayer = state.players[nextTurnIndex];
    const bidMsg = `📢 ${activePlayer.name} khai: Ít nhất ${bid.quantity} viên mặt ${bid.face}!`;

    return {
      state: {
        ...state,
        currentTurnIndex: nextTurnIndex,
        currentBid: bid,
        bidHistory: [...state.bidHistory, bid],
        statusText: `Lượt ${nextPlayer?.name ?? 'đối thủ'}: Khai cao hơn ${bid.quantity}×[${bid.face}] hoặc 🚨 Lật Tẩy!`,
        lastEvent: bidMsg,
        logs: [
          ...state.logs.slice(-24),
          createLog(bidMsg, now, state.logs.length, '📢', activePlayer.id),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'CALL_LIAR') {
    if (!state.currentBid) {
      return { state, ok: false, error: 'Chưa có ai khai giá để lật tẩy!' };
    }

    const bid = state.currentBid;
    let actualCount = 0;
    let wildCount = 0;
    const diceByPlayerId: Record<string, number[]> = {};
    for (const p of state.players) {
      diceByPlayerId[p.id] = [...p.dice];
      if (!p.eliminated && p.dice.length > 0) {
        const res = countLiarsDiceMatches(p.dice, bid.face);
        actualCount += res.total;
        wildCount += res.wilds;
      }
    }

    const liarCaught = actualCount < bid.quantity;
    const loserId = liarCaught ? bid.playerId : activePlayer.id;
    const loserObj = state.players.find((p) => p.id === loserId) ?? activePlayer;
    const loserEliminated = loserObj.diceCount - 1 <= 0;

    const nextPlayers = state.players.map((p) => {
      let nextDiceCount = p.diceCount;
      let nextElim = p.eliminated;
      let nextBluffsCaught = p.bluffsCaught;
      if (p.id === loserId) {
        nextDiceCount = Math.max(0, p.diceCount - 1);
        nextElim = nextDiceCount <= 0;
      }
      if (liarCaught && p.id === activePlayer.id) {
        nextBluffsCaught += 1;
      }
      return {
        ...p,
        diceCount: nextDiceCount,
        eliminated: nextElim,
        bluffsCaught: nextBluffsCaught,
        score: nextDiceCount,
      };
    });

    const reveal: LiarsDiceRevealSummary = {
      roundNumber: state.roundNumber,
      bid,
      callerId: activePlayer.id,
      callerName: activePlayer.name,
      bidderId: bid.playerId,
      bidderName: bid.playerName,
      actualCount,
      wildCount,
      liarCaught,
      loserId,
      loserName: loserObj.name,
      loserEliminated,
      diceByPlayerId,
    };

    const revealMsg = liarCaught
      ? `🚨 BẮT QUẢ TANG NÓI DỐI! Chỉ có ${actualCount} viên mặt ${bid.face} (< ${bid.quantity}) — ${loserObj.name} mất 1 viên!`
      : `✅ KHAI THẬT 100%! Có tận ${actualCount} viên mặt ${bid.face} (>= ${bid.quantity}) — ${loserObj.name} mất 1 viên!`;

    const survivors = nextPlayers.filter((p) => !p.eliminated && p.diceCount > 0);
    const nextLogs = [
      ...state.logs.slice(-24),
      createLog(revealMsg, now, state.logs.length, liarCaught ? '🚨' : '✅', activePlayer.id),
    ];

    if (survivors.length <= 1) {
      const winner = survivors[0] ?? nextPlayers[0];
      const nextRoundWins = { ...state.roundWins };
      if (winner) {
        nextRoundWins[winner.id] = (nextRoundWins[winner.id] ?? 0) + 1;
      }
      const winReason = `🏆 ${winner?.name ?? 'Người chơi'} chiến thắng bàn xúc xắc (còn ${winner?.diceCount ?? 0} viên)!`;
      return {
        state: {
          ...state,
          phase: 'game_over',
          totalDiceOnTable: sumTableDice(nextPlayers),
          lastReveal: reveal,
          history: [...state.history, reveal],
          players: nextPlayers,
          scores: buildScoresMap(nextPlayers),
          roundWins: nextRoundWins,
          winnerId: winner?.id ?? null,
          winReason,
          statusText: winReason,
          lastEvent: revealMsg,
          logs: [...nextLogs.slice(-24), createLog(winReason, now, state.logs.length + 1, '🏆')],
          updatedAt: now,
        },
        ok: true,
      };
    }

    return {
      state: {
        ...state,
        phase: 'reveal',
        totalDiceOnTable: sumTableDice(nextPlayers),
        lastReveal: reveal,
        history: [...state.history, reveal],
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: revealMsg,
        lastEvent: revealMsg,
        logs: nextLogs,
        updatedAt: now,
      },
      ok: true,
    };
  }

  return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
}
