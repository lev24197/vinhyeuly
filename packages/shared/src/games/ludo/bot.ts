import {
  LUDO_FINISH_PROGRESS,
  LUDO_HOME_ENTRY_PROGRESS,
  LUDO_TRACK_LENGTH,
  getTrackIndexForToken,
  isSafeTrackIndex,
} from './board.js';
import { getCurrentLudoPlayer } from './engine.js';
import type { LudoAction, LudoPlayer, LudoState } from './types.js';

/**
 * Counts how many opponent tokens are within 1..6 steps behind `trackIndex`
 * and would actually traverse `trackIndex` (before turning into their own home stretch).
 */
function countThreatsAtTrack(state: LudoState, myPlayerId: string, trackIndex: number): number {
  if (isSafeTrackIndex(trackIndex)) {
    return 0;
  }

  let threats = 0;
  for (const opponent of state.players) {
    if (opponent.id === myPlayerId) continue;
    for (const oppToken of opponent.tokens) {
      if (oppToken.progress < 0 || oppToken.progress > LUDO_HOME_ENTRY_PROGRESS) continue;
      const oppTrack = getTrackIndexForToken(opponent.slot, oppToken.progress);
      if (oppTrack === null) continue;
      const dist = (trackIndex - oppTrack + LUDO_TRACK_LENGTH) % LUDO_TRACK_LENGTH;
      if (dist >= 1 && dist <= 6 && oppToken.progress + dist <= LUDO_HOME_ENTRY_PROGRESS) {
        threats += 1;
      }
    }
  }
  return threats;
}

/**
 * Evaluates a candidate token move using Cờ Cá Ngựa tactical priorities:
 * 1. Finish a token (and win immediately if possible)
 * 2. Kick opponent horse(s) back to yard
 * 3. Enter private home stretch (safe from kicks forever)
 * 4. Spawn a new horse onto the board
 * 5. Land on a Safe Star square
 * 6. Escape danger / advance endangered horse without walking into enemy traps
 */
function scoreLudoMove(state: LudoState, player: LudoPlayer, tokenIndex: number, dice: number): number {
  const token = player.tokens[tokenIndex];
  const fromProgress = token.progress;
  const toProgress = fromProgress === -1 ? 0 : fromProgress + dice;

  let score = 0;

  // 1. Finish a token
  if (toProgress === LUDO_FINISH_PROGRESS) {
    const winsMatch = player.finishedCount + 1 >= state.settings.tokensToWin;
    return winsMatch ? 100_000 : 12_000;
  }

  // 2. Kick opponent token(s) on outer track outside safe star
  const toTrack =
    toProgress >= 0 && toProgress <= LUDO_HOME_ENTRY_PROGRESS
      ? getTrackIndexForToken(player.slot, toProgress)
      : null;

  if (toTrack !== null && !isSafeTrackIndex(toTrack)) {
    let kickedCount = 0;
    let kickedProgressSum = 0;
    for (const opponent of state.players) {
      if (opponent.id === player.id) continue;
      for (const oppToken of opponent.tokens) {
        if (oppToken.progress < 0 || oppToken.progress > LUDO_HOME_ENTRY_PROGRESS) continue;
        const oppTrack = getTrackIndexForToken(opponent.slot, oppToken.progress);
        if (oppTrack === toTrack) {
          kickedCount += 1;
          kickedProgressSum += oppToken.progress;
        }
      }
    }
    if (kickedCount > 0) {
      score += 5_500 + kickedCount * 600 + kickedProgressSum * 30;
    }
  }

  // 3. Enter home column (progress 51..55 — completely immune to kicks!)
  if (fromProgress <= LUDO_HOME_ENTRY_PROGRESS && toProgress > LUDO_HOME_ENTRY_PROGRESS) {
    score += 2_800 + toProgress * 10;
  }

  // 4. Spawn a new horse from yard
  if (fromProgress === -1) {
    const activeOnBoard = player.tokens.filter(
      (t) => t.progress >= 0 && t.progress < LUDO_FINISH_PROGRESS
    ).length;
    score += activeOnBoard === 0 ? 2_400 : 1_850;
  }

  // 5. Reach a Safe Star square
  const fromTrack =
    fromProgress >= 0 && fromProgress <= LUDO_HOME_ENTRY_PROGRESS
      ? getTrackIndexForToken(player.slot, fromProgress)
      : null;

  if (toTrack !== null && isSafeTrackIndex(toTrack) && fromProgress >= 0) {
    score += 1_150;
  }

  // 6. Danger assessment (escape endangered horse vs walking into threat)
  const dangerBefore =
    fromTrack !== null ? countThreatsAtTrack(state, player.id, fromTrack) : 0;
  const dangerAfter =
    toTrack !== null ? countThreatsAtTrack(state, player.id, toTrack) : 0;

  if (dangerBefore > 0 && dangerAfter === 0) {
    // Successfully escaped danger — prioritize saving furthest-along horse!
    score += 950 + dangerBefore * 220 + fromProgress * 14;
  } else if (dangerBefore > dangerAfter) {
    score += 400 + (dangerBefore - dangerAfter) * 150 + fromProgress * 8;
  } else if (dangerAfter > dangerBefore) {
    // Stepping into danger — penalize heavier for far-along horses
    score -= (dangerAfter - dangerBefore) * (360 + toProgress * 6);
  }

  // Slight reluctance to leave a safe star if destination isn't safe or kicking
  if (fromTrack !== null && isSafeTrackIndex(fromTrack) && toTrack !== null && !isSafeTrackIndex(toTrack)) {
    score -= 180;
  }

  // 7. Home stretch advancement & general forward progress tie-breaker
  if (fromProgress > LUDO_HOME_ENTRY_PROGRESS) {
    score += 260 + toProgress * 6;
  } else if (toProgress >= 0) {
    score += toProgress * 5;
  }

  // Deterministic tie-breaker by token index
  score -= tokenIndex * 0.01;

  return score;
}

/**
 * Computes the next optimal action for the active Bot player, or null if it is not a Bot's turn.
 */
export function getNextLudoBotAction(state: LudoState): LudoAction | null {
  if (state.phase === 'game_over') {
    return null;
  }

  const current = getCurrentLudoPlayer(state);
  if (!current || !current.isBot) {
    return null;
  }

  if (state.phase === 'rolling') {
    return { type: 'ROLL_DICE', playerId: current.id };
  }

  if (state.phase === 'choosing_move') {
    if (state.validTokenIndices.length === 0 || state.lastDice === null) {
      return null;
    }

    let bestIndex = state.validTokenIndices[0];
    let bestScore = -Infinity;

    for (const tokenIndex of state.validTokenIndices) {
      const score = scoreLudoMove(state, current, tokenIndex, state.lastDice);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = tokenIndex;
      }
    }

    return {
      type: 'MOVE_TOKEN',
      playerId: current.id,
      tokenIndex: bestIndex,
    };
  }

  return null;
}
