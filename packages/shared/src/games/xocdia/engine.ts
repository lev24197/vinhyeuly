import {
  DEFAULT_XOCDIA_SETTINGS,
  XOCDIA_RESCUE_BONUS,
  type GameLogEntry,
  type RngProvider,
  type XocDiaAction,
  type XocDiaActionResult,
  type XocDiaParity,
  type XocDiaPlayer,
  type XocDiaPlayerInput,
  type XocDiaRoundRecord,
  type XocDiaSettings,
  type XocDiaSpotId,
  type XocDiaSpotMeta,
  type XocDiaState,
  type XocDiaToken,
} from './types.js';

export const XOCDIA_SPOT_ORDER: readonly XocDiaSpotId[] = [
  'chan',
  'le',
  'four_red',
  'three_red',
  'three_white',
  'four_white',
];

export const XOCDIA_SPOT_META: Record<XocDiaSpotId, XocDiaSpotMeta> = {
  chan: {
    id: 'chan',
    label: 'Chẵn',
    shortLabel: 'Chẵn',
    payoutMultiplier: 1,
    payoutLabel: '1:1',
    dots: [],
  },
  le: {
    id: 'le',
    label: 'Lẻ',
    shortLabel: 'Lẻ',
    payoutMultiplier: 1,
    payoutLabel: '1:1',
    dots: [],
  },
  four_red: {
    id: 'four_red',
    label: '4 Đỏ',
    shortLabel: '4 Đỏ',
    payoutMultiplier: 12,
    payoutLabel: '×12',
    dots: ['red', 'red', 'red', 'red'],
  },
  three_red: {
    id: 'three_red',
    label: '3 Đỏ',
    shortLabel: '3 Đỏ',
    payoutMultiplier: 3,
    payoutLabel: '×3',
    dots: ['red', 'red', 'red', 'white'],
  },
  three_white: {
    id: 'three_white',
    label: '3 Trắng',
    shortLabel: '3 Trắng',
    payoutMultiplier: 3,
    payoutLabel: '×3',
    dots: ['white', 'white', 'white', 'red'],
  },
  four_white: {
    id: 'four_white',
    label: '4 Trắng',
    shortLabel: '4 Trắng',
    payoutMultiplier: 12,
    payoutLabel: '×12',
    dots: ['white', 'white', 'white', 'white'],
  },
};

const defaultXocDiaRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export function createEmptyXocDiaBets(): Record<XocDiaSpotId, number> {
  return {
    chan: 0,
    le: 0,
    four_red: 0,
    three_red: 0,
    three_white: 0,
    four_white: 0,
  };
}

export function isValidXocDiaSpot(spot: unknown): spot is XocDiaSpotId {
  return (
    spot === 'chan' ||
    spot === 'le' ||
    spot === 'four_red' ||
    spot === 'four_white' ||
    spot === 'three_red' ||
    spot === 'three_white'
  );
}

export function sumXocDiaBets(bets: Readonly<Record<XocDiaSpotId, number>>): number {
  let total = 0;
  for (const spot of XOCDIA_SPOT_ORDER) {
    total += bets[spot] ?? 0;
  }
  return total;
}

export function evaluateXocDiaTokens(
  tokens: readonly [XocDiaToken, XocDiaToken, XocDiaToken, XocDiaToken]
): {
  redCount: number;
  whiteCount: number;
  parity: XocDiaParity;
  winningSpots: XocDiaSpotId[];
  label: string;
} {
  let redCount = 0;
  for (const t of tokens) {
    if (t === 'red') redCount += 1;
  }
  const whiteCount = 4 - redCount;
  const parity: XocDiaParity = redCount % 2 === 0 ? 'chan' : 'le';
  const winningSpots: XocDiaSpotId[] = [parity];

  let label = '';
  if (redCount === 4) {
    winningSpots.push('four_red');
    label = 'Chẵn · Tứ Tử 4 Đỏ (×12)!';
  } else if (redCount === 0) {
    winningSpots.push('four_white');
    label = 'Chẵn · Tứ Tử 4 Trắng (×12)!';
  } else if (redCount === 3) {
    winningSpots.push('three_red');
    label = 'Lẻ · 3 Đỏ 1 Trắng (×3)!';
  } else if (redCount === 1) {
    winningSpots.push('three_white');
    label = 'Lẻ · 3 Trắng 1 Đỏ (×3)!';
  } else {
    label = 'Chẵn · 2 Đỏ 2 Trắng (1:1)!';
  }

  return { redCount, whiteCount, parity, winningSpots, label };
}

export function calculateXocDiaReturn(
  bets: Readonly<Record<XocDiaSpotId, number>>,
  winningSpots: readonly XocDiaSpotId[]
): number {
  const winSet = new Set(winningSpots);
  let totalReturn = 0;
  for (const spot of XOCDIA_SPOT_ORDER) {
    const stake = bets[spot] ?? 0;
    if (stake > 0 && winSet.has(spot)) {
      const mult = XOCDIA_SPOT_META[spot].payoutMultiplier;
      totalReturn += stake + stake * mult;
    }
  }
  return totalReturn;
}

function rollFourTokens(
  rng: RngProvider
): [XocDiaToken, XocDiaToken, XocDiaToken, XocDiaToken] {
  return [
    rng.nextFloat() < 0.5 ? 'red' : 'white',
    rng.nextFloat() < 0.5 ? 'red' : 'white',
    rng.nextFloat() < 0.5 ? 'red' : 'white',
    rng.nextFloat() < 0.5 ? 'red' : 'white',
  ];
}

function normalizeSettings(partial?: Partial<XocDiaSettings>): XocDiaSettings {
  const totalRounds = Math.max(
    3,
    Math.min(20, Math.floor(partial?.totalRounds ?? DEFAULT_XOCDIA_SETTINGS.totalRounds))
  );
  const startingBalance = Math.max(
    200,
    Math.min(10_000, Math.floor(partial?.startingBalance ?? DEFAULT_XOCDIA_SETTINGS.startingBalance))
  );
  return { totalRounds, startingBalance };
}

function createLog(
  message: string,
  timestamp: number,
  idx: number,
  emoji = '🥣',
  playerId?: string
): GameLogEntry {
  return {
    id: `xd_${timestamp}_${idx}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function buildScoresMap(players: readonly XocDiaPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.balance;
  }
  return scores;
}

function buildFreshMatch(
  inputs: readonly XocDiaPlayerInput[],
  settings: XocDiaSettings,
  roundWins: Record<string, number>,
  rng: RngProvider
): XocDiaState {
  const clamped = inputs.slice(0, 4);
  const players: XocDiaPlayer[] = clamped.map((p, idx) => ({
    id: p.id,
    name: p.name?.trim() || `Người chơi ${idx + 1}`,
    avatarId: p.avatarId || 'bear',
    color: p.color || (idx === 0 ? '#E11D48' : '#2563EB'),
    isBot: Boolean(p.isBot),
    balance: settings.startingBalance,
    score: settings.startingBalance,
    bets: createEmptyXocDiaBets(),
    lastBets: createEmptyXocDiaBets(),
    confirmed: false,
    lastWagered: 0,
    lastPayout: 0,
    lastNetDelta: 0,
    winsCount: 0,
  }));

  const normalizedRoundWins: Record<string, number> = { ...roundWins };
  for (const p of players) {
    if (typeof normalizedRoundWins[p.id] !== 'number') {
      normalizedRoundWins[p.id] = 0;
    }
  }

  const now = rng.now();
  const startMsg = `Khai xuân Xóc Đĩa 4 Vị (${settings.totalRounds} ván · ${settings.startingBalance} Xu)! Đặt cửa rồi bấm Mở Bát!`;

  return {
    phase: 'betting',
    settings,
    currentRound: 1,
    totalRounds: settings.totalRounds,
    currentTokens: null,
    lastWinningSpots: [],
    lastResultLabel: null,
    history: [],
    players,
    scores: buildScoresMap(players),
    roundWins: normalizedRoundWins,
    winnerId: null,
    winReason: null,
    statusText: `Ván 1/${settings.totalRounds} — Chọn Xu đặt cửa Chẵn/Lẻ rồi Mở Bát!`,
    lastEvent: startMsg,
    logs: [createLog(startMsg, now, 0, '🥣')],
    updatedAt: now,
  };
}

export function createInitialXocDiaState(
  playerInputs: readonly XocDiaPlayerInput[],
  settings?: Partial<XocDiaSettings>,
  rng: RngProvider = defaultXocDiaRng
): XocDiaState {
  const normalized = normalizeSettings(settings);
  return buildFreshMatch(playerInputs, normalized, {}, rng);
}

export function applyXocDiaAction(
  state: XocDiaState,
  action: XocDiaAction,
  rng: RngProvider = defaultXocDiaRng
): XocDiaActionResult {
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

  if (action.type === 'PLACE_BET') {
    if (state.phase !== 'betting') {
      return { state, ok: false, error: 'Đã mở bát rồi — chờ sang ván mới nhé!' };
    }
    const pIdx = state.players.findIndex((p) => p.id === action.playerId);
    if (pIdx < 0) {
      return { state, ok: false, error: 'Không tìm thấy người chơi.' };
    }
    const player = state.players[pIdx];
    if (player.confirmed) {
      return { state, ok: false, error: 'Bạn đã chốt cược ván này rồi!' };
    }
    if (!isValidXocDiaSpot(action.spot)) {
      return { state, ok: false, error: 'Cửa đặt cược không hợp lệ.' };
    }
    const amount = Math.floor(action.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { state, ok: false, error: 'Số Xu đặt phải lớn hơn 0.' };
    }
    if (amount > player.balance) {
      return { state, ok: false, error: 'Không đủ Xu để đặt mức này!' };
    }

    const nextPlayers = state.players.map((p, idx) =>
      idx === pIdx
        ? {
            ...p,
            balance: p.balance - amount,
            score: p.balance - amount,
            bets: {
              ...p.bets,
              [action.spot]: (p.bets[action.spot] ?? 0) + amount,
            },
          }
        : p
    );

    const spotMeta = XOCDIA_SPOT_META[action.spot];
    return {
      state: {
        ...state,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: `${player.name} đặt ${amount} Xu vào cửa ${spotMeta.label}!`,
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'CLEAR_BETS') {
    if (state.phase !== 'betting') {
      return { state, ok: false, error: 'Chỉ có thể xóa cược khi đang đặt cửa.' };
    }
    const pIdx = state.players.findIndex((p) => p.id === action.playerId);
    if (pIdx < 0) {
      return { state, ok: false, error: 'Không tìm thấy người chơi.' };
    }
    const player = state.players[pIdx];
    if (player.confirmed) {
      return { state, ok: false, error: 'Bạn đã chốt cược rồi!' };
    }
    const refund = sumXocDiaBets(player.bets);
    if (refund === 0) {
      return { state, ok: true };
    }
    const nextPlayers = state.players.map((p, idx) =>
      idx === pIdx
        ? {
            ...p,
            balance: p.balance + refund,
            score: p.balance + refund,
            bets: createEmptyXocDiaBets(),
          }
        : p
    );
    return {
      state: {
        ...state,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: `${player.name} đã thu hồi ${refund} Xu cược.`,
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'REBET_LAST') {
    if (state.phase !== 'betting') {
      return { state, ok: false, error: 'Chỉ có thể cược lại khi đang đặt cửa.' };
    }
    const pIdx = state.players.findIndex((p) => p.id === action.playerId);
    if (pIdx < 0) {
      return { state, ok: false, error: 'Không tìm thấy người chơi.' };
    }
    const player = state.players[pIdx];
    if (player.confirmed) {
      return { state, ok: false, error: 'Bạn đã chốt cược rồi!' };
    }
    const lastTotal = sumXocDiaBets(player.lastBets);
    if (lastTotal <= 0) {
      return { state, ok: false, error: 'Chưa có cược ván trước để đặt lại!' };
    }

    const currentRefund = sumXocDiaBets(player.bets);
    const availableBalance = player.balance + currentRefund;
    if (lastTotal > availableBalance) {
      return { state, ok: false, error: 'Không đủ Xu để cược lại y như ván trước!' };
    }

    const nextBalance = availableBalance - lastTotal;
    const nextPlayers = state.players.map((p, idx) =>
      idx === pIdx
        ? {
            ...p,
            balance: nextBalance,
            score: nextBalance,
            bets: { ...p.lastBets },
          }
        : p
    );

    return {
      state: {
        ...state,
        players: nextPlayers,
        scores: buildScoresMap(nextPlayers),
        statusText: `⚡ ${player.name} cược lại nhanh ${lastTotal} Xu!`,
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'CONFIRM_AND_SHAKE') {
    if (state.phase !== 'betting') {
      return { state, ok: false, error: 'Ván này đã mở bát rồi.' };
    }
    const pIdx = state.players.findIndex((p) => p.id === action.playerId);
    if (pIdx < 0) {
      return { state, ok: false, error: 'Không tìm thấy người chơi.' };
    }
    const player = state.players[pIdx];
    if (player.confirmed) {
      return { state, ok: false, error: 'Bạn đã chốt mở bát rồi!' };
    }

    const playersConfirmed = state.players.map((p, idx) =>
      idx === pIdx ? { ...p, confirmed: true } : p
    );

    const allConfirmed =
      playersConfirmed.length > 0 && playersConfirmed.every((p) => p.confirmed);

    if (!allConfirmed) {
      const waiting = playersConfirmed.filter((p) => !p.confirmed).map((p) => p.name);
      return {
        state: {
          ...state,
          players: playersConfirmed,
          statusText: `${player.name} đã chốt cửa! Chờ ${waiting.join(', ')} mở bát...`,
          updatedAt: now,
        },
        ok: true,
      };
    }

    // All players confirmed -> SHAKE & REVEAL 4 TOKENS!
    const tokens = rollFourTokens(rng);
    const evalRes = evaluateXocDiaTokens(tokens);

    const settledPlayers = playersConfirmed.map((p) => {
      const wagered = sumXocDiaBets(p.bets);
      const payout = calculateXocDiaReturn(p.bets, evalRes.winningSpots);
      const netDelta = payout - wagered;
      const nextBalance = p.balance + payout;
      return {
        ...p,
        balance: nextBalance,
        score: nextBalance,
        lastBets: wagered > 0 ? { ...p.bets } : p.lastBets,
        lastWagered: wagered,
        lastPayout: payout,
        lastNetDelta: netDelta,
        winsCount: p.winsCount + (netDelta > 0 ? 1 : 0),
      };
    });

    const record: XocDiaRoundRecord = {
      roundNumber: state.currentRound,
      tokens,
      redCount: evalRes.redCount,
      whiteCount: evalRes.whiteCount,
      parity: evalRes.parity,
      label: evalRes.label,
      winningSpots: evalRes.winningSpots,
    };

    const revealMsg = `🥣 Mở bát ván ${state.currentRound}: ${evalRes.label}`;

    return {
      state: {
        ...state,
        phase: 'result',
        currentTokens: tokens,
        lastWinningSpots: evalRes.winningSpots,
        lastResultLabel: evalRes.label,
        history: [...state.history, record],
        players: settledPlayers,
        scores: buildScoresMap(settledPlayers),
        statusText: revealMsg,
        lastEvent: revealMsg,
        logs: [
          ...state.logs.slice(-24),
          createLog(revealMsg, now, state.logs.length, '🥣'),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  if (action.type === 'NEXT_ROUND' || action.type === 'next_round') {
    if (state.phase !== 'result') {
      return { state, ok: false, error: 'Chưa mở bát ván hiện tại.' };
    }

    if (state.currentRound >= state.totalRounds) {
      const sorted = [...state.players].sort(
        (a, b) => b.balance - a.balance || b.winsCount - a.winsCount
      );
      const top = sorted[0];
      const isTie =
        sorted.length >= 2 &&
        sorted[0].balance === sorted[1].balance &&
        sorted[0].winsCount === sorted[1].winsCount;
      const winnerId = isTie ? null : (top?.id ?? null);
      const nextRoundWins = { ...state.roundWins };
      if (winnerId) {
        nextRoundWins[winnerId] = (nextRoundWins[winnerId] ?? 0) + 1;
      } else if (isTie) {
        for (const p of state.players) {
          if (p.balance === top?.balance) {
            nextRoundWins[p.id] = (nextRoundWins[p.id] ?? 0) + 1;
          }
        }
      }

      const winReason = isTie
        ? `🤝 Hòa Xu lộc xuân (${top?.balance ?? 0} Xu)! Cả hai cùng phát tài!`
        : `🏆 ${top?.name ?? 'Người chơi'} đại thắng với ${top?.balance ?? 0} Xu lộc xuân!`;

      return {
        state: {
          ...state,
          phase: 'game_over',
          roundWins: nextRoundWins,
          winnerId,
          winReason,
          statusText: winReason,
          lastEvent: winReason,
          logs: [
            ...state.logs.slice(-24),
            createLog(winReason, now, state.logs.length, '🏆'),
          ],
          updatedAt: now,
        },
        ok: true,
      };
    }

    const nextRound = state.currentRound + 1;
    let rescueNotice = '';
    const resetPlayers = state.players.map((p) => {
      const needsRescue = p.balance < 50;
      const nextBal = needsRescue ? p.balance + XOCDIA_RESCUE_BONUS : p.balance;
      if (needsRescue) {
        rescueNotice = ` 🏮 Tặng ${p.name} +${XOCDIA_RESCUE_BONUS} Xu lì xì!`;
      }
      return {
        ...p,
        balance: nextBal,
        score: nextBal,
        bets: createEmptyXocDiaBets(),
        confirmed: false,
      };
    });

    const nextMsg = `Ván ${nextRound}/${state.totalRounds} — Đặt cửa Chẵn/Lẻ rồi Mở Bát!${rescueNotice}`;
    return {
      state: {
        ...state,
        phase: 'betting',
        currentRound: nextRound,
        currentTokens: null,
        lastWinningSpots: [],
        lastResultLabel: null,
        players: resetPlayers,
        scores: buildScoresMap(resetPlayers),
        statusText: nextMsg,
        lastEvent: nextMsg,
        logs: [
          ...state.logs.slice(-24),
          createLog(nextMsg, now, state.logs.length, '🥣'),
        ],
        updatedAt: now,
      },
      ok: true,
    };
  }

  return { state, ok: false, error: 'Hành động không được hỗ trợ.' };
}
