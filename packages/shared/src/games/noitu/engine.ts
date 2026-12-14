import {
  DEFAULT_NOITU_SETTINGS,
  type NoiTuAction,
  type NoiTuActionResult,
  type NoiTuChainItem,
  type NoiTuPlayer,
  type NoiTuPlayerInput,
  type NoiTuRng,
  type NoiTuSettings,
  type NoiTuState,
} from './types.js';
import {
  NOITU_SEED_WORDS,
  findNextValidWords,
  formatNoiTuDisplayWord,
  getSyllables,
  resolveNoiTuSubmission,
} from './dictionary.js';

export const NOITU_DEAD_END_BONUS = 50;

export const defaultNoiTuRng: NoiTuRng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let noiTuIdSeq = 1;

function nextId(prefix: string, now: number): string {
  return `${prefix}_${now}_${noiTuIdSeq++}`;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function cloneState(state: NoiTuState): NoiTuState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    chain: state.chain.map((c) => ({ ...c })),
    usedWords: [...state.usedWords],
    roundWins: { ...state.roundWins },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

function addLog(state: NoiTuState, emoji: string, message: string, now: number): void {
  state.logs = [
    { id: nextId('nlog', now), emoji, message, timestamp: now },
    ...state.logs,
  ].slice(0, 60);
}

function pickFreshSeedWord(usedSet: ReadonlySet<string>, rng: NoiTuRng): string {
  const unusedSeeds = NOITU_SEED_WORDS.filter((w) => {
    if (usedSet.has(w)) return false;
    const syl = getSyllables(w);
    if (!syl) return false;
    return findNextValidWords(syl[1], usedSet).length >= 3;
  });

  const pool =
    unusedSeeds.length > 0
      ? unusedSeeds
      : NOITU_SEED_WORDS.filter((w) => !usedSet.has(w));
  const fallbackPool = pool.length > 0 ? pool : NOITU_SEED_WORDS;

  const idx = Math.floor(clamp(rng.nextFloat(), 0, 0.9999999) * fallbackPool.length);
  return fallbackPool[idx] ?? 'hạnh phúc';
}

function createSeedChainItem(seedNorm: string, now: number): NoiTuChainItem {
  const syl = getSyllables(seedNorm) ?? ['hạnh', 'phúc'];
  return {
    id: nextId('seed', now),
    word: formatNoiTuDisplayWord(seedNorm),
    firstSyllable: syl[0],
    secondSyllable: syl[1],
    playerId: null,
    playerName: 'Khởi đầu',
    isSeed: true,
    timestamp: now,
  };
}

function findNextAlivePlayerIndex(players: readonly NoiTuPlayer[], fromIndex: number): number {
  const n = players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (fromIndex + offset) % n;
    if (!players[idx].eliminated) return idx;
  }
  return fromIndex;
}

function buildFreshMatchState(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
  }>,
  settings: NoiTuSettings,
  roundWins: Record<string, number>,
  rng: NoiTuRng
): NoiTuState {
  const now = rng.now();
  const seedNorm = pickFreshSeedWord(new Set(), rng);
  const seedItem = createSeedChainItem(seedNorm, now);

  const players: NoiTuPlayer[] = basePlayers.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: p.isBot,
    lives: settings.maxLives,
    score: 0,
    hintsLeft: settings.hintsPerPlayer,
    eliminated: false,
    wordsPlayed: 0,
  }));

  const state: NoiTuState = {
    phase: 'playing',
    settings: { ...settings },
    players,
    currentPlayerIndex: 0,
    chain: [seedItem],
    usedWords: [seedNorm],
    requiredStart: seedItem.secondSyllable,
    currentHint: null,
    turnStartedAt: now,
    turnEndsAt: now + settings.turnSeconds * 1000,
    turnCount: 1,
    lastBanner: `🔤 Từ mở đầu: "${seedItem.word}" — Nối tiếp bằng "${seedItem.secondSyllable.toUpperCase()}"!`,
    roundWins: { ...roundWins },
    winnerId: null,
    winReason: null,
    logs: [],
  };

  addLog(
    state,
    '🔤',
    `Bắt đầu chuỗi với "${seedItem.word}". Lượt ${players[0].name} nối tiếng "${seedItem.secondSyllable.toUpperCase()}"!`,
    now
  );
  return state;
}

export function createInitialNoiTuState(
  playerInputs: NoiTuPlayerInput[],
  partialSettings?: Partial<NoiTuSettings>,
  rng: NoiTuRng = defaultNoiTuRng
): NoiTuState {
  if (!Array.isArray(playerInputs) || playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu Nối Từ Tiếng Việt.');
  }

  const settings: NoiTuSettings = {
    strictDictionary:
      typeof partialSettings?.strictDictionary === 'boolean'
        ? partialSettings.strictDictionary
        : DEFAULT_NOITU_SETTINGS.strictDictionary,
    turnSeconds: Math.round(
      clamp(partialSettings?.turnSeconds ?? DEFAULT_NOITU_SETTINGS.turnSeconds, 10, 60)
    ),
    maxLives: Math.round(
      clamp(partialSettings?.maxLives ?? DEFAULT_NOITU_SETTINGS.maxLives, 1, 5)
    ),
    hintsPerPlayer: Math.round(
      clamp(partialSettings?.hintsPerPlayer ?? DEFAULT_NOITU_SETTINGS.hintsPerPlayer, 0, 5)
    ),
  };

  const basePlayers = playerInputs.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
  }));

  const roundWins: Record<string, number> = {};
  for (const p of basePlayers) {
    roundWins[p.id] = 0;
  }

  return buildFreshMatchState(basePlayers, settings, roundWins, rng);
}

function fail(state: NoiTuState, error: string): NoiTuActionResult {
  return { state, ok: false, error };
}

export function applyNoiTuAction(
  state: NoiTuState,
  action: NoiTuAction,
  rng: NoiTuRng = defaultNoiTuRng
): NoiTuActionResult {
  const actor = state.players.find((p) => p.id === action.playerId);
  if (!actor) {
    return fail(state, 'Không tìm thấy người chơi trong phòng.');
  }

  if (action.type === 'REMATCH') {
    const fresh = buildFreshMatchState(
      state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      state.settings,
      state.roundWins,
      rng
    );
    return { state: fresh, ok: true };
  }

  if (state.phase === 'game_over') {
    return fail(state, 'Ván Nối Từ đã kết thúc.');
  }

  const current = state.players[state.currentPlayerIndex];
  if (!current || current.eliminated) {
    return fail(state, 'Lượt chơi hiện không hợp lệ.');
  }

  const now = rng.now();

  switch (action.type) {
    case 'SUBMIT_WORD': {
      if (current.id !== action.playerId) {
        return fail(state, 'Chưa đến lượt của bạn.');
      }

      const usedSet = new Set(state.usedWords);
      const resolved = resolveNoiTuSubmission(
        action.word,
        state.requiredStart,
        usedSet,
        state.settings.strictDictionary
      );
      if (!resolved.ok || !resolved.canonicalWord || !resolved.firstSyllable || !resolved.secondSyllable) {
        return fail(state, resolved.error ?? 'Từ không hợp lệ.');
      }

      const next = cloneState(state);
      const nextCurrent = next.players[next.currentPlayerIndex];
      const displayWord = formatNoiTuDisplayWord(resolved.canonicalWord);
      const earnedPoints = 10 + Math.min(20, next.chain.length);

      nextCurrent.score += earnedPoints;
      nextCurrent.wordsPlayed += 1;

      const chainItem: NoiTuChainItem = {
        id: nextId('word', now),
        word: displayWord,
        firstSyllable: resolved.firstSyllable,
        secondSyllable: resolved.secondSyllable,
        playerId: nextCurrent.id,
        playerName: nextCurrent.name,
        timestamp: now,
      };
      next.chain.push(chainItem);
      next.usedWords.push(resolved.canonicalWord);
      next.currentHint = null;
      next.requiredStart = resolved.secondSyllable;
      next.lastBanner = `✨ ${nextCurrent.name}: "${displayWord}" (+${earnedPoints}đ)`;

      addLog(next, '🔗', `${nextCurrent.name} nối "${displayWord}" (+${earnedPoints}đ)`, now);

      // Dead-end detection ("Từ khóa độc! 💥") in strict dictionary mode
      if (next.settings.strictDictionary) {
        const nextUsedSet = new Set(next.usedWords);
        const followUps = findNextValidWords(next.requiredStart, nextUsedSet);
        if (followUps.length === 0) {
          nextCurrent.score += NOITU_DEAD_END_BONUS;
          const freshSeedNorm = pickFreshSeedWord(nextUsedSet, rng);
          const freshSeedItem = createSeedChainItem(freshSeedNorm, now + 1);
          next.chain.push(freshSeedItem);
          next.usedWords.push(freshSeedNorm);
          next.requiredStart = freshSeedItem.secondSyllable;
          next.lastBanner = `💥 TỪ ĐỘC! ${nextCurrent.name} +${NOITU_DEAD_END_BONUS} điểm — Khởi động chuỗi mới: "${freshSeedItem.word}"!`;
          addLog(
            next,
            '💥',
            `TỪ ĐỘC "${displayWord}"! ${nextCurrent.name} nhận +${NOITU_DEAD_END_BONUS}đ. Từ mới: "${freshSeedItem.word}".`,
            now + 1
          );
        }
      }

      next.currentPlayerIndex = findNextAlivePlayerIndex(next.players, next.currentPlayerIndex);
      next.turnCount += 1;
      next.turnStartedAt = now;
      next.turnEndsAt = now + next.settings.turnSeconds * 1000;
      return { state: next, ok: true };
    }

    case 'USE_HINT': {
      if (current.id !== action.playerId) {
        return fail(state, 'Chưa đến lượt của bạn.');
      }
      if (current.hintsLeft <= 0) {
        return fail(state, 'Bạn đã hết lượt gợi ý!');
      }
      if (state.currentHint) {
        return fail(state, 'Bạn đã mở gợi ý cho lượt này rồi!');
      }

      const usedSet = new Set(state.usedWords);
      const validWords = findNextValidWords(state.requiredStart, usedSet);
      if (validWords.length === 0) {
        return fail(state, 'Không tìm thấy từ gợi ý nào trong từ điển cho tiếng này.');
      }

      // Prefer a hint word that keeps the chain flowing cleanly
      const ranked = validWords
        .map((word) => {
          const syl = getSyllables(word)!;
          return { word, outgoing: findNextValidWords(syl[1], usedSet).length };
        })
        .sort((a, b) => b.outgoing - a.outgoing);

      const topPool = ranked.slice(0, Math.min(5, ranked.length));
      const pickIdx = Math.floor(clamp(rng.nextFloat(), 0, 0.9999999) * topPool.length);
      const picked = topPool[pickIdx].word;

      const next = cloneState(state);
      next.players[next.currentPlayerIndex].hintsLeft -= 1;
      next.currentHint = formatNoiTuDisplayWord(picked);
      addLog(next, '💡', `${current.name} đã dùng 1 lượt gợi ý.`, now);
      return { state: next, ok: true };
    }

    case 'TIMEOUT_OR_SKIP': {
      const isActiveActor = current.id === action.playerId;
      const isHost = state.players[0]?.id === action.playerId;
      const isTimedOut = now >= state.turnEndsAt;

      if (!isActiveActor && !(isHost && isTimedOut) && !isTimedOut) {
        return fail(state, 'Chưa đến lượt bạn hoặc chưa hết giờ.');
      }

      const next = cloneState(state);
      const nextCurrent = next.players[next.currentPlayerIndex];
      nextCurrent.lives = Math.max(0, nextCurrent.lives - 1);
      next.currentHint = null;

      if (nextCurrent.lives <= 0) {
        nextCurrent.eliminated = true;
        next.lastBanner = `💔 ${nextCurrent.name} đã hết tim!`;
        addLog(next, '💔', `${nextCurrent.name} hết tim và rời cuộc đua!`, now);
      } else {
        next.lastBanner = `⏱️ ${nextCurrent.name} bỏ qua (-1 ❤️, còn ${nextCurrent.lives} tim)`;
        addLog(
          next,
          '⏱️',
          `${nextCurrent.name} bỏ qua / hết giờ (-1 ❤️, còn ${nextCurrent.lives} tim).`,
          now
        );
      }

      const alive = next.players.filter((p) => !p.eliminated);
      if (alive.length <= 1) {
        const winner =
          alive[0] ?? [...next.players].sort((a, b) => b.score - a.score)[0];
        next.phase = 'game_over';
        next.winnerId = winner.id;
        next.roundWins[winner.id] = (next.roundWins[winner.id] ?? 0) + 1;
        next.winReason = `🏆 ${winner.name} chiến thắng Nối Từ với ${winner.score} điểm (${next.chain.length} từ nối)!`;
        next.lastBanner = next.winReason;
        addLog(next, '🏆', next.winReason, now);
        return { state: next, ok: true };
      }

      // Guarantee next player has a fresh playable start if current syllable is exhausted
      const nextUsedSet = new Set(next.usedWords);
      if (
        next.settings.strictDictionary &&
        findNextValidWords(next.requiredStart, nextUsedSet).length === 0
      ) {
        const freshSeedNorm = pickFreshSeedWord(nextUsedSet, rng);
        const freshSeedItem = createSeedChainItem(freshSeedNorm, now + 1);
        next.chain.push(freshSeedItem);
        next.usedWords.push(freshSeedNorm);
        next.requiredStart = freshSeedItem.secondSyllable;
      }

      next.currentPlayerIndex = findNextAlivePlayerIndex(next.players, next.currentPlayerIndex);
      next.turnCount += 1;
      next.turnStartedAt = now;
      next.turnEndsAt = now + next.settings.turnSeconds * 1000;
      return { state: next, ok: true };
    }

    default:
      return fail(state, 'Hành động Nối Từ không được hỗ trợ.');
  }
}
