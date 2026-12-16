import {
  DEFAULT_MANCALA_SETTINGS,
  MANCALA_P0_STORE,
  MANCALA_P1_STORE,
  MANCALA_PITS_PER_SIDE,
  MANCALA_TOTAL_SLOTS,
  type GameLogEntry,
  type MancalaAction,
  type MancalaActionResult,
  type MancalaCreatePlayerInput,
  type MancalaLastEvent,
  type MancalaMovePreview,
  type MancalaPhase,
  type MancalaPlayer,
  type MancalaSettings,
  type MancalaSide,
  type MancalaState,
} from './types.js';

const MAX_LOGS = 40;
const PLAYER_COLORS: readonly [string, string] = ['#F59E0B', '#38BDF8'];

export function getMancalaStoreIndex(side: MancalaSide): number {
  return side === 0 ? MANCALA_P0_STORE : MANCALA_P1_STORE;
}

export function getOpponentStoreIndex(side: MancalaSide): number {
  return side === 0 ? MANCALA_P1_STORE : MANCALA_P0_STORE;
}

export function isOwnPlayingPit(pitIndex: number, side: MancalaSide): boolean {
  if (!Number.isInteger(pitIndex)) return false;
  return side === 0
    ? pitIndex >= 0 && pitIndex < MANCALA_P0_STORE
    : pitIndex > MANCALA_P0_STORE && pitIndex < MANCALA_P1_STORE;
}

export function getOppositePitIndex(pitIndex: number): number | null {
  if (pitIndex >= 0 && pitIndex < MANCALA_P0_STORE) {
    return 12 - pitIndex;
  }
  if (pitIndex > MANCALA_P0_STORE && pitIndex < MANCALA_P1_STORE) {
    return 12 - pitIndex;
  }
  return null;
}

export function getSidePitIndices(side: MancalaSide): readonly number[] {
  return side === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
}

export function sumSideGems(pits: readonly number[], side: MancalaSide): number {
  const start = side === 0 ? 0 : 7;
  let total = 0;
  for (let i = start; i < start + MANCALA_PITS_PER_SIDE; i += 1) {
    total += pits[i] ?? 0;
  }
  return total;
}

export function countTotalGems(pits: readonly number[]): number {
  let total = 0;
  for (let i = 0; i < pits.length; i += 1) {
    total += pits[i] ?? 0;
  }
  return total;
}

export function getLegalMancalaPits(
  pits: readonly number[],
  playerIndex: MancalaSide
): number[] {
  const start = playerIndex === 0 ? 0 : 7;
  const legal: number[] = [];
  for (let i = start; i < start + MANCALA_PITS_PER_SIDE; i += 1) {
    if ((pits[i] ?? 0) > 0) {
      legal.push(i);
    }
  }
  return legal;
}

export function createInitialMancalaPits(seedsPerPit = DEFAULT_MANCALA_SETTINGS.seedsPerPit): number[] {
  const safeSeeds = Number.isInteger(seedsPerPit) && seedsPerPit >= 1 && seedsPerPit <= 12
    ? seedsPerPit
    : DEFAULT_MANCALA_SETTINGS.seedsPerPit;
  const pits = new Array<number>(MANCALA_TOTAL_SLOTS).fill(safeSeeds);
  pits[MANCALA_P0_STORE] = 0;
  pits[MANCALA_P1_STORE] = 0;
  return pits;
}

export interface SimulatedKalahStep {
  pits: number[];
  landingIndex: number;
  path: number[];
  isExtraTurn: boolean;
  isCapture: boolean;
  captureAmount: number;
  oppositeIndex: number | null;
  sweptGameOver: boolean;
}

/**
 * Pure Kalah sowing & capture simulation used by both applyMancalaAction,
 * previewMancalaLanding, and the depth-4 Alpha-Beta Bot AI.
 */
export function simulateMancalaSow(
  pits: readonly number[],
  pitIndex: number,
  side: MancalaSide
): SimulatedKalahStep | null {
  if (!isOwnPlayingPit(pitIndex, side)) return null;
  const stones = pits[pitIndex] ?? 0;
  if (stones <= 0) return null;

  const nextPits = [...pits];
  nextPits[pitIndex] = 0;

  const ownStore = getMancalaStoreIndex(side);
  const oppStore = getOpponentStoreIndex(side);
  const path: number[] = [];

  let cursor = pitIndex;
  let remaining = stones;
  while (remaining > 0) {
    cursor = (cursor + 1) % MANCALA_TOTAL_SLOTS;
    if (cursor === oppStore) continue;
    nextPits[cursor] += 1;
    path.push(cursor);
    remaining -= 1;
  }

  const landingIndex = cursor;
  let isExtraTurn = landingIndex === ownStore;
  let isCapture = false;
  let captureAmount = 0;
  let oppositeIndex: number | null = null;

  // Kalah capture: last gem lands in own previously-empty pit & opposite pit has >= 1 gem
  if (isOwnPlayingPit(landingIndex, side) && nextPits[landingIndex] === 1) {
    const oppIdx = getOppositePitIndex(landingIndex);
    if (oppIdx !== null && nextPits[oppIdx] > 0) {
      captureAmount = nextPits[landingIndex] + nextPits[oppIdx];
      nextPits[ownStore] += captureAmount;
      nextPits[landingIndex] = 0;
      nextPits[oppIdx] = 0;
      isCapture = true;
      oppositeIndex = oppIdx;
    }
  }

  // Sweep-end check: if either side's 6 pits are completely empty, sweep remaining gems to owners
  const p0Remaining = sumSideGems(nextPits, 0);
  const p1Remaining = sumSideGems(nextPits, 1);
  let sweptGameOver = false;

  if (p0Remaining === 0 || p1Remaining === 0) {
    if (p0Remaining > 0) {
      nextPits[MANCALA_P0_STORE] += p0Remaining;
      for (let i = 0; i < MANCALA_P0_STORE; i += 1) nextPits[i] = 0;
    }
    if (p1Remaining > 0) {
      nextPits[MANCALA_P1_STORE] += p1Remaining;
      for (let i = 7; i < MANCALA_P1_STORE; i += 1) nextPits[i] = 0;
    }
    sweptGameOver = true;
    isExtraTurn = false;
  }

  return {
    pits: nextPits,
    landingIndex,
    path,
    isExtraTurn,
    isCapture,
    captureAmount,
    oppositeIndex,
    sweptGameOver,
  };
}

export function previewMancalaLanding(
  pits: readonly number[],
  pitIndex: number,
  playerIndex: MancalaSide
): MancalaMovePreview | null {
  const stones = pits[pitIndex] ?? 0;
  const sim = simulateMancalaSow(pits, pitIndex, playerIndex);
  if (!sim) return null;
  return {
    pitIndex,
    stones,
    landingIndex: sim.landingIndex,
    path: sim.path,
    isExtraTurn: sim.isExtraTurn,
    isCapture: sim.isCapture,
    captureAmount: sim.captureAmount,
    oppositeIndex: sim.oppositeIndex,
  };
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `mancala-${timestamp}-${Math.floor(Math.random() * 100000)}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function appendLog(logs: GameLogEntry[], entry: GameLogEntry): GameLogEntry[] {
  const next = [...logs, entry];
  return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
}

function normalizePlayers(inputs: MancalaCreatePlayerInput[]): MancalaPlayer[] {
  const trimmed = inputs.slice(0, 2);
  while (trimmed.length < 2) {
    const idx = trimmed.length;
    trimmed.push({
      id: `mancala-bot-${idx + 1}`,
      name: idx === 0 ? 'Bé Gấu' : 'Bot Kalah',
      avatarId: idx === 0 ? 'peach' : 'bunny',
      isBot: idx === 1,
    });
  }

  return trimmed.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx],
    isBot: Boolean(p.isBot),
    side: (idx === 0 ? 0 : 1) as MancalaSide,
    score: 0,
    extraTurns: 0,
    captures: 0,
  }));
}

function syncScores(players: MancalaPlayer[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p.id] = p.score;
  }
  return scores;
}

export function createInitialMancalaState(
  playerInputs: MancalaCreatePlayerInput[],
  settings?: Partial<MancalaSettings>
): MancalaState {
  const seedsPerPit =
    typeof settings?.seedsPerPit === 'number' &&
    Number.isInteger(settings.seedsPerPit) &&
    settings.seedsPerPit >= 1 &&
    settings.seedsPerPit <= 12
      ? settings.seedsPerPit
      : DEFAULT_MANCALA_SETTINGS.seedsPerPit;

  const resolvedSettings: MancalaSettings = { seedsPerPit };
  const players = normalizePlayers(playerInputs);
  const pits = createInitialMancalaPits(seedsPerPit);
  const matchWins: Record<string, number> = {};
  for (const p of players) matchWins[p.id] = 0;

  const ts = Date.now();
  const statusText = `💎 Lượt ${players[0].name} — Chọn 1 hố để rải ngọc!`;

  return {
    phase: 'playing',
    settings: resolvedSettings,
    pits,
    currentPlayerIndex: 0,
    players,
    scores: syncScores(players),
    matchWins,
    roundNumber: 1,
    lastPitIndex: null,
    lastLandingIndex: null,
    lastActorId: null,
    lastEvent: null,
    lastCapturedCount: 0,
    lastEventSeq: 0,
    turnCount: 0,
    winnerId: null,
    winReason: null,
    statusText,
    logs: [makeLog(statusText, '💎', ts, players[0].id)],
    updatedAt: ts,
  };
}

export function applyMancalaAction(
  state: MancalaState,
  action: MancalaAction
): MancalaActionResult {
  const ts = Date.now();

  switch (action.type) {
    case 'SOW_PIT': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Mancala đã kết thúc!' };
      }

      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      if (!isOwnPlayingPit(action.pitIndex, activeSide)) {
        return { ok: false, state, error: 'Hãy chọn 1 trong 6 hố thuộc bên bạn!' };
      }

      if ((state.pits[action.pitIndex] ?? 0) <= 0) {
        return { ok: false, state, error: 'Hố này đang trống, hãy chọn hố khác!' };
      }

      const sim = simulateMancalaSow(state.pits, action.pitIndex, activeSide);
      if (!sim) {
        return { ok: false, state, error: 'Nước rải không hợp lệ.' };
      }

      const p0Score = sim.pits[MANCALA_P0_STORE];
      const p1Score = sim.pits[MANCALA_P1_STORE];

      const nextPlayers: MancalaPlayer[] = state.players.map((p, idx) => ({
        ...p,
        score: idx === 0 ? p0Score : p1Score,
        extraTurns: idx === activeSide && sim.isExtraTurn ? p.extraTurns + 1 : p.extraTurns,
        captures: idx === activeSide && sim.isCapture ? p.captures + 1 : p.captures,
      }));

      const nextEvent: MancalaLastEvent = sim.isCapture
        ? 'capture'
        : sim.isExtraTurn
          ? 'extra_turn'
          : 'normal';

      const nextTurnCount = state.turnCount + 1;
      const nextEventSeq = state.lastEventSeq + 1;
      let nextPhase: MancalaPhase = 'playing';
      let nextPlayerIndex: MancalaSide = sim.isExtraTurn
        ? activeSide
        : ((1 - activeSide) as MancalaSide);
      let winnerId: string | null = null;
      let winReason: string | null = null;
      const nextMatchWins = { ...state.matchWins };
      let statusText = '';
      let logEmoji = '💎';

      if (sim.sweptGameOver) {
        nextPhase = 'game_over';
        if (p0Score > p1Score) {
          winnerId = nextPlayers[0].id;
          nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
          winReason = `${nextPlayers[0].name} thắng áp đảo ${p0Score}–${p1Score} viên ngọc!`;
          statusText = `🏆 ${winReason}`;
          logEmoji = '🏆';
        } else if (p1Score > p0Score) {
          winnerId = nextPlayers[1].id;
          nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
          winReason = `${nextPlayers[1].name} thắng áp đảo ${p1Score}–${p0Score} viên ngọc!`;
          statusText = `🏆 ${winReason}`;
          logEmoji = '🏆';
        } else {
          winnerId = null;
          winReason = `Hòa cân tài cân sức ${p0Score}–${p1Score} viên ngọc!`;
          statusText = `🤝 ${winReason}`;
          logEmoji = '🤝';
        }
      } else if (sim.isExtraTurn) {
        statusText = `✨ ${activePlayer.name} rơi đúng Kho — ĐƯỢC THÊM LƯỢT!`;
        logEmoji = '✨';
      } else if (sim.isCapture) {
        const nextP = nextPlayers[nextPlayerIndex];
        statusText = `💥 ${activePlayer.name} hốt trọn +${sim.captureAmount} ngọc! Lượt ${nextP.name}`;
        logEmoji = '💥';
      } else {
        const nextP = nextPlayers[nextPlayerIndex];
        statusText = `💎 Lượt ${nextP.name} — Kho ${p0Score}–${p1Score}`;
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          pits: sim.pits,
          currentPlayerIndex: nextPlayerIndex,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          matchWins: nextMatchWins,
          lastPitIndex: action.pitIndex,
          lastLandingIndex: sim.landingIndex,
          lastActorId: activePlayer.id,
          lastEvent: nextEvent,
          lastCapturedCount: sim.isCapture ? sim.captureAmount : 0,
          lastEventSeq: nextEventSeq,
          turnCount: nextTurnCount,
          winnerId,
          winReason,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, logEmoji, ts, activePlayer.id)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextRound = state.roundNumber + 1;
      const starter: MancalaSide = (nextRound % 2 === 1 ? 0 : 1) as MancalaSide;
      const pits = createInitialMancalaPits(state.settings.seedsPerPit);
      const nextPlayers: MancalaPlayer[] = state.players.map((p) => ({
        ...p,
        score: 0,
        extraTurns: 0,
        captures: 0,
      }));
      const starterPlayer = nextPlayers[starter];
      const statusText = `💎 Ván ${nextRound} — Lượt ${starterPlayer.name} rải ngọc trước!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          pits,
          currentPlayerIndex: starter,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          lastPitIndex: null,
          lastLandingIndex: null,
          lastActorId: null,
          lastEvent: null,
          lastCapturedCount: 0,
          lastEventSeq: state.lastEventSeq + 1,
          turnCount: 0,
          winnerId: null,
          winReason: null,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '💎', ts, starterPlayer.id)),
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động Mancala không hỗ trợ.' };
  }
}
