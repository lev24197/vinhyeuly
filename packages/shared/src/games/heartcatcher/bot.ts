import type {
  CatcherArenaFrame,
  CatcherBotDifficulty,
  HeartCatcherAction,
  HeartCatcherState,
} from './types.js';

/**
 * Live 60fps picnic-basket AI for the Rival Bot race:
 * prioritizes high-value falling Golden Hearts & Cupcakes while actively dodging nearby Bombs!
 */
export function computeCatcherBotTargetX(
  frame: CatcherArenaFrame,
  difficulty: CatcherBotDifficulty = 'normal'
): number {
  const followRate = difficulty === 'easy' ? 0.085 : difficulty === 'normal' ? 0.145 : 0.25;
  const treats = frame.items.filter((it) => it.kind !== 'bomb' && it.y < frame.basketY + 12);
  const bombs = frame.items.filter(
    (it) => it.kind === 'bomb' && it.y > frame.basketY - 145 && it.y < frame.basketY + 18
  );

  let desiredX = frame.width * 0.5;
  let bestScore = -Infinity;

  for (const item of treats) {
    const val = item.kind === 'golden_heart' ? 95 : item.kind === 'cupcake' ? 58 : 34;
    const distX = Math.abs(item.x - frame.basketX);
    const urgency = Math.max(0, item.y / frame.basketY) * 52;
    let score = val + urgency - distX * 0.28;

    // Penalize treats sitting right under a dangerous bomb
    for (const b of bombs) {
      if (Math.abs(b.x - item.x) < 62) {
        score -= difficulty === 'easy' ? 25 : 140;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      desiredX = item.x;
    }
  }

  // Emergency bomb dodge when standing directly underneath a low bomb
  for (const b of bombs) {
    if (Math.abs(b.x - frame.basketX) < 58 && b.y > frame.basketY - 110) {
      if (difficulty !== 'easy') {
        desiredX = b.x < frame.width * 0.5 ? Math.min(frame.width - 70, b.x + 110) : Math.max(70, b.x - 110);
      }
    }
  }

  return frame.basketX + (desiredX - frame.basketX) * followRate;
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('heartcatcher', state)`.
 * - Returns an unfinished bot ONLY when all human players finished OR all players are bots.
 * - Returns `null` while humans are still playing so the 60fps canvas drives the Rival Bot race!
 */
export function getPendingHeartCatcherBotPlayerId(state: HeartCatcherState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextHeartCatcherBotAction(state: HeartCatcherState): HeartCatcherAction | null {
  const botId = getPendingHeartCatcherBotPlayerId(state);
  if (!botId) return null;

  const botIdx = state.players.findIndex((p) => p.id === botId);
  const bot = state.players[botIdx];
  if (!bot) return null;

  const hasLiveScore = bot.score > 0 || bot.caught > 0;
  const fallbackCaught = 22 + ((state.roundNumber * 4 + botIdx * 3) % 11);
  const fallbackGolden = 4 + ((state.roundNumber + botIdx) % 4);
  const fallbackScore = fallbackCaught * 18 + fallbackGolden * 35;

  return {
    type: 'FINISH_ROUND',
    playerId: bot.id,
    score: hasLiveScore ? bot.score : fallbackScore,
    caught: hasLiveScore ? bot.caught : fallbackCaught,
    goldenHearts: hasLiveScore ? bot.goldenHearts : fallbackGolden,
    bombsHit: hasLiveScore ? bot.bombsHit : 1,
    maxCombo: hasLiveScore ? Math.max(1, bot.maxCombo) : 6,
  };
}
