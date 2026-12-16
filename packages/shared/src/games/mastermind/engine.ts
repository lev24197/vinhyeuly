import {
  DEFAULT_MASTERMIND_SETTINGS,
  MASTERMIND_CODE_LENGTH,
  MASTERMIND_COLOR_COUNT,
  MASTERMIND_MAX_ATTEMPTS,
  type GameLogEntry,
  type MastermindAction,
  type MastermindActionResult,
  type MastermindCreatePlayerInput,
  type MastermindFeedback,
  type MastermindGuessRecord,
  type MastermindPhase,
  type MastermindPlayer,
  type MastermindSettings,
  type MastermindSide,
  type MastermindState,
  type RngProvider,
} from './types.js';

const MAX_LOGS = 40;
const PLAYER_COLORS: readonly [string, string] = ['#F472B6', '#38BDF8'];

export type MastermindRng = RngProvider | (() => number);

export const defaultMastermindRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function nextFloat(rng?: MastermindRng): number {
  if (typeof rng === 'function') return rng();
  if (rng && typeof rng.nextFloat === 'function') return rng.nextFloat();
  return Math.random();
}

/**
 * Generates a secret 4-gem code using values in [0, colorCount - 1].
 */
export function generateMastermindSecretCode(
  settings: MastermindSettings = DEFAULT_MASTERMIND_SETTINGS,
  rng: MastermindRng = defaultMastermindRng
): number[] {
  const { codeLength, colorCount, allowDuplicates } = settings;
  if (allowDuplicates) {
    const code: number[] = [];
    for (let i = 0; i < codeLength; i += 1) {
      const r = Math.min(0.999999, Math.max(0, nextFloat(rng)));
      code.push(Math.floor(r * colorCount));
    }
    return code;
  }

  const pool = Array.from({ length: colorCount }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const r = Math.min(0.999999, Math.max(0, nextFloat(rng)));
    const j = Math.floor(r * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, codeLength);
}

/**
 * Exact Mastermind Black/White pin evaluator strictly handling duplicate gems.
 * - `exact` (Black pins): right color in right position
 * - `misplaced` (White pins): right color in wrong position, capped by unmatched frequency
 */
export function evaluateMastermindGuess(
  secret: readonly number[],
  guess: readonly number[],
  colorCount = MASTERMIND_COLOR_COUNT
): MastermindFeedback {
  const len = Math.min(secret.length, guess.length);
  let exact = 0;
  const secretFreq = new Int8Array(colorCount);
  const guessFreq = new Int8Array(colorCount);

  for (let i = 0; i < len; i += 1) {
    const s = secret[i];
    const g = guess[i];
    if (s === g) {
      exact += 1;
    } else {
      if (s >= 0 && s < colorCount) secretFreq[s] += 1;
      if (g >= 0 && g < colorCount) guessFreq[g] += 1;
    }
  }

  let misplaced = 0;
  for (let c = 0; c < colorCount; c += 1) {
    const sc = secretFreq[c];
    const gc = guessFreq[c];
    misplaced += sc < gc ? sc : gc;
  }

  return { exact, misplaced };
}

export function isValidMastermindCode(
  code: readonly number[],
  settings: MastermindSettings = DEFAULT_MASTERMIND_SETTINGS
): boolean {
  if (!Array.isArray(code) || code.length !== settings.codeLength) return false;
  for (let i = 0; i < code.length; i += 1) {
    const c = code[i];
    if (!Number.isInteger(c) || c < 0 || c >= settings.colorCount) return false;
  }
  return true;
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `mm-${timestamp}-${Math.floor(Math.random() * 100000)}`,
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

function syncScores(players: MastermindPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) out[p.id] = p.score;
  return out;
}

function buildPlayers(
  inputs: MastermindCreatePlayerInput[],
  settings: MastermindSettings,
  rng: MastermindRng
): MastermindPlayer[] {
  const trimmed = inputs.slice(0, 2);
  while (trimmed.length < 2) {
    const idx = trimmed.length;
    trimmed.push({
      id: `mastermind-bot-${idx + 1}`,
      name: idx === 0 ? 'Bé Gấu' : 'Bot Giải Mã',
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
    side: (idx === 0 ? 0 : 1) as MastermindSide,
    secretCode: generateMastermindSecretCode(settings, rng),
    guesses: [],
    cracked: false,
    crackedAtAttempt: null,
    bestExact: 0,
    bestMatchScore: 0,
    score: 0,
  }));
}

export function createInitialMastermindState(
  playerInputs: MastermindCreatePlayerInput[],
  settings?: Partial<MastermindSettings>,
  rng: MastermindRng = defaultMastermindRng
): MastermindState {
  const resolvedSettings: MastermindSettings = {
    codeLength:
      typeof settings?.codeLength === 'number' && settings.codeLength === MASTERMIND_CODE_LENGTH
        ? settings.codeLength
        : DEFAULT_MASTERMIND_SETTINGS.codeLength,
    colorCount:
      typeof settings?.colorCount === 'number' && settings.colorCount === MASTERMIND_COLOR_COUNT
        ? settings.colorCount
        : DEFAULT_MASTERMIND_SETTINGS.colorCount,
    maxAttempts:
      typeof settings?.maxAttempts === 'number' &&
      Number.isInteger(settings.maxAttempts) &&
      settings.maxAttempts >= 4 &&
      settings.maxAttempts <= 12
        ? settings.maxAttempts
        : MASTERMIND_MAX_ATTEMPTS,
    allowDuplicates:
      typeof settings?.allowDuplicates === 'boolean'
        ? settings.allowDuplicates
        : DEFAULT_MASTERMIND_SETTINGS.allowDuplicates,
  };

  const players = buildPlayers(playerInputs, resolvedSettings, rng);
  const matchWins: Record<string, number> = {};
  for (const p of players) matchWins[p.id] = 0;

  const ts = Date.now();
  const statusText = `🔐 Lượt ${players[0].name} — Nhập 4 viên ngọc để phá két!`;

  return {
    phase: 'playing',
    settings: resolvedSettings,
    currentPlayerIndex: 0,
    players,
    scores: syncScores(players),
    matchWins,
    roundNumber: 1,
    turnCount: 0,
    lastActorId: null,
    lastFeedback: null,
    lastEventSeq: 0,
    winnerId: null,
    winReason: null,
    statusText,
    logs: [makeLog(statusText, '🔐', ts, players[0].id)],
    updatedAt: ts,
  };
}

function decideWinner(
  players: readonly MastermindPlayer[]
): { winnerId: string | null; winReason: string } {
  const [p0, p1] = players;

  // 1. Cracked vault beats uncracked vault; if both cracked, fewer attempts wins
  if (p0.cracked && !p1.cracked) {
    return {
      winnerId: p0.id,
      winReason: `${p0.name} phá két thành công sau ${p0.crackedAtAttempt} lượt!`,
    };
  }
  if (p1.cracked && !p0.cracked) {
    return {
      winnerId: p1.id,
      winReason: `${p1.name} phá két thành công sau ${p1.crackedAtAttempt} lượt!`,
    };
  }
  if (p0.cracked && p1.cracked) {
    const a0 = p0.crackedAtAttempt ?? 99;
    const a1 = p1.crackedAtAttempt ?? 99;
    if (a0 < a1) {
      return {
        winnerId: p0.id,
        winReason: `${p0.name} phá két nhanh hơn (${a0} vs ${a1} lượt)!`,
      };
    }
    if (a1 < a0) {
      return {
        winnerId: p1.id,
        winReason: `${p1.name} phá két nhanh hơn (${a1} vs ${a0} lượt)!`,
      };
    }
    if (p0.score !== p1.score) {
      const top = p0.score > p1.score ? p0 : p1;
      return {
        winnerId: top.id,
        winReason: `Cùng phá két sau ${a0} lượt — ${top.name} thắng điểm gợi ý (${p0.score}–${p1.score})!`,
      };
    }
    return {
      winnerId: null,
      winReason: `Cả hai cùng phá két xuất sắc sau đúng ${a0} lượt!`,
    };
  }

  // 2. Neither cracked after all attempts: compare bestExact -> bestMatchScore -> cumulative score
  if (p0.bestExact !== p1.bestExact) {
    const top = p0.bestExact > p1.bestExact ? p0 : p1;
    return {
      winnerId: top.id,
      winReason: `Hết lượt — ${top.name} thắng nhờ sát mã hơn (⚫${p0.bestExact} vs ⚫${p1.bestExact})!`,
    };
  }
  if (p0.bestMatchScore !== p1.bestMatchScore) {
    const top = p0.bestMatchScore > p1.bestMatchScore ? p0 : p1;
    return {
      winnerId: top.id,
      winReason: `Hết lượt — ${top.name} thắng điểm gần đúng (${p0.bestMatchScore} vs ${p1.bestMatchScore})!`,
    };
  }
  if (p0.score !== p1.score) {
    const top = p0.score > p1.score ? p0 : p1;
    return {
      winnerId: top.id,
      winReason: `Hết lượt — ${top.name} thắng tổng điểm (${p0.score}–${p1.score})!`,
    };
  }
  return {
    winnerId: null,
    winReason: `Hết ${p0.guesses.length} lượt — Hai thám tử bất phân thắng bại!`,
  };
}

export function applyMastermindAction(
  state: MastermindState,
  action: MastermindAction,
  rng: MastermindRng = defaultMastermindRng
): MastermindActionResult {
  const ts = Date.now();

  switch (action.type) {
    case 'SUBMIT_CODE': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Giải Mã đã kết thúc!' };
      }

      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      if (activePlayer.cracked || activePlayer.guesses.length >= state.settings.maxAttempts) {
        return { ok: false, state, error: 'Bạn đã hoàn tất lượt giải mã của mình!' };
      }

      if (!isValidMastermindCode(action.code, state.settings)) {
        return {
          ok: false,
          state,
          error: `Hãy chọn đủ ${state.settings.codeLength} viên ngọc hợp lệ!`,
        };
      }

      const fb = evaluateMastermindGuess(
        activePlayer.secretCode,
        action.code,
        state.settings.colorCount
      );
      const attemptNum = activePlayer.guesses.length + 1;
      const cracked = fb.exact === state.settings.codeLength;
      const matchScore = fb.exact * 25 + fb.misplaced * 10;
      const crackBonus = cracked
        ? 200 + (state.settings.maxAttempts - attemptNum) * 40
        : 0;

      const record: MastermindGuessRecord = {
        attempt: attemptNum,
        code: [...action.code],
        exact: fb.exact,
        misplaced: fb.misplaced,
      };

      const nextPlayers: MastermindPlayer[] = state.players.map((p, idx) =>
        idx === activeSide
          ? {
              ...p,
              guesses: [...p.guesses, record],
              cracked,
              crackedAtAttempt: cracked ? attemptNum : p.crackedAtAttempt,
              bestExact: Math.max(p.bestExact, fb.exact),
              bestMatchScore: Math.max(p.bestMatchScore, matchScore),
              score: p.score + matchScore + crackBonus,
            }
          : p
      );

      const updatedActor = nextPlayers[activeSide];
      const otherSide: MastermindSide = activeSide === 0 ? 1 : 0;
      const otherPlayer = nextPlayers[otherSide];

      // Determine whether the match ends now or passes to the rival for their next / equalizing turn
      let shouldFinish = false;
      if (updatedActor.cracked) {
        // If rival already took >= same number of attempts, or already cracked/exhausted -> finish!
        if (
          otherPlayer.cracked ||
          otherPlayer.guesses.length >= updatedActor.guesses.length ||
          otherPlayer.guesses.length >= state.settings.maxAttempts
        ) {
          shouldFinish = true;
        }
      } else {
        // Actor did not crack on this attempt
        const actorExhausted = updatedActor.guesses.length >= state.settings.maxAttempts;
        const otherExhausted = otherPlayer.guesses.length >= state.settings.maxAttempts;
        if (otherPlayer.cracked && updatedActor.guesses.length >= (otherPlayer.crackedAtAttempt ?? 0)) {
          // Equalizing turn failed -> cracked rival wins!
          shouldFinish = true;
        } else if (actorExhausted && otherExhausted) {
          shouldFinish = true;
        }
      }

      let nextPhase: MastermindPhase = 'playing';
      let nextPlayerIndex: MastermindSide = otherSide;
      let winnerId: string | null = null;
      let winReason: string | null = null;
      const nextMatchWins = { ...state.matchWins };
      let statusText = '';
      let logEmoji = '🔐';

      if (shouldFinish) {
        nextPhase = 'game_over';
        const verdict = decideWinner(nextPlayers);
        winnerId = verdict.winnerId;
        winReason = verdict.winReason;
        if (winnerId) {
          nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
          statusText = `🏆 ${winReason}`;
          logEmoji = '🏆';
        } else {
          statusText = `🤝 ${winReason}`;
          logEmoji = '🤝';
        }
      } else {
        // Pick who plays next: normally alternate to otherSide unless otherSide has no attempts left
        if (otherPlayer.cracked || otherPlayer.guesses.length >= state.settings.maxAttempts) {
          nextPlayerIndex = activeSide;
        } else {
          nextPlayerIndex = otherSide;
        }
        const nextP = nextPlayers[nextPlayerIndex];
        if (cracked) {
          statusText = `🔓 ${updatedActor.name} PHÁ KÉT lượt ${attemptNum}! ${nextP.name} còn 1 lượt gỡ hòa!`;
          logEmoji = '🔓';
        } else {
          statusText = `🔐 ${updatedActor.name}: ⚫${fb.exact} ⚪${fb.misplaced} · Lượt ${nextP.name}`;
          logEmoji = fb.exact >= 2 ? '✨' : '🔐';
        }
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          currentPlayerIndex: nextPlayerIndex,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          matchWins: nextMatchWins,
          turnCount: state.turnCount + 1,
          lastActorId: updatedActor.id,
          lastFeedback: fb,
          lastEventSeq: state.lastEventSeq + 1,
          winnerId,
          winReason,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, logEmoji, ts, updatedActor.id)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextRound = state.roundNumber + 1;
      const starter: MastermindSide = (nextRound % 2 === 1 ? 0 : 1) as MastermindSide;
      const nextPlayers: MastermindPlayer[] = state.players.map((p) => ({
        ...p,
        secretCode: generateMastermindSecretCode(state.settings, rng),
        guesses: [],
        cracked: false,
        crackedAtAttempt: null,
        bestExact: 0,
        bestMatchScore: 0,
        score: 0,
      }));
      const starterPlayer = nextPlayers[starter];
      const statusText = `🔐 Ván ${nextRound} — Lượt ${starterPlayer.name} phá két trước!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          currentPlayerIndex: starter,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          turnCount: 0,
          lastActorId: null,
          lastFeedback: null,
          lastEventSeq: state.lastEventSeq + 1,
          winnerId: null,
          winReason: null,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '🔐', ts, starterPlayer.id)),
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động Giải Mã không hợp lệ.' };
  }
}
