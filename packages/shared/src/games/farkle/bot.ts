import { defaultRng } from '../monopoly/engine.js';
import type { RngProvider } from '../monopoly/types.js';
import {
  findBestFarkleSelection,
  getFarkleCurrentPlayer,
} from './engine.js';
import type { FarkleAction, FarkleState } from './types.js';

/**
 * Exact O(1) turn-based bot detector for `dispatch.ts` parity.
 */
export function getPendingFarkleBotPlayerId(state: FarkleState): string | null {
  if (state.phase !== 'playing' || state.players.length === 0) {
    return null;
  }
  const active = getFarkleCurrentPlayer(state);
  return active && active.isBot ? active.id : null;
}

/**
 * Smart risk-aware Farkle Bot AI:
 * - Banks immediately when reaching targetScore
 * - Pushes on Hot Dice (unless already >= target or 3+ hot dice chains in a row)
 * - Banks around 450–650đ or when <= 2 active dice remain (unless trailing behind!)
 */
export function getNextFarkleBotAction(
  state: FarkleState,
  rng: RngProvider = defaultRng,
): FarkleAction | null {
  const botId = getPendingFarkleBotPlayerId(state);
  if (!botId) return null;

  if (state.turnStage === 'ready_to_roll') {
    return { type: 'ROLL_DICE', playerId: botId };
  }

  const bot = getFarkleCurrentPlayer(state);
  const opponent = state.players.find((p) => p.id !== botId);
  const best = findBestFarkleSelection(state.dice);

  // If optimal scoring dice aren't selected yet, decide whether to bank directly or select & push
  const prospectiveTotal = state.turnScore + best.points;
  const unlockedCount = state.dice.filter((d) => d.status !== 'locked').length;
  const remainingAfterLock = Math.max(0, unlockedCount - best.indices.length);

  // 1. Always bank immediately if this wins the match!
  if (bot.score + prospectiveTotal >= state.targetScore) {
    if (state.selectedValid) {
      return { type: 'BANK_TURN', playerId: botId };
    }
    return { type: 'SELECT_BEST_SCORING', playerId: botId };
  }

  // 2. Determine whether to risk rolling again or bank safely
  const trailingBadly = Boolean(opponent && opponent.score - bot.score >= 700);
  const bankThreshold = trailingBadly ? 650 : 450 + Math.floor(rng.nextFloat() * 150);

  let wantsToRollAgain = false;
  if (remainingAfterLock === 0 && state.hotDiceCount < 3) {
    // 🔥 Hot Dice! 6 fresh dice has ~97.7% scoring odds -> push!
    wantsToRollAgain = true;
  } else if (remainingAfterLock >= 4 && prospectiveTotal < bankThreshold + 150) {
    wantsToRollAgain = true;
  } else if (remainingAfterLock === 3 && prospectiveTotal < bankThreshold) {
    wantsToRollAgain = true;
  } else if (remainingAfterLock <= 2 && prospectiveTotal < 250 && trailingBadly) {
    wantsToRollAgain = true;
  }

  if (wantsToRollAgain) {
    if (state.selectedValid) {
      return { type: 'ROLL_AGAIN', playerId: botId };
    }
    return { type: 'SELECT_BEST_SCORING', playerId: botId };
  }

  // Bank safely! (If dice not yet selected, BANK_TURN cleanly locks best scoring dice in 1 step!)
  if (state.dice.some((d) => d.status === 'selected') && !state.selectedValid) {
    return { type: 'SELECT_BEST_SCORING', playerId: botId };
  }
  return { type: 'BANK_TURN', playerId: botId };
}
