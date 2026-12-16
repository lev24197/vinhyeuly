import { LANTERN_COLOR_ORDER } from './wishes.js';
import type {
  LanternColorId,
  LanternSkyAction,
  LanternSkyState,
  RngProvider,
} from './types.js';

const defaultBotRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

/**
 * Exact O(1) pending-bot detector for `dispatch.ts` and `pendingBot.test.ts`.
 * - In `'crafting'`: returns first bot in `state.players` that hasn't released its lantern yet.
 * - In `'sky_glow'`: advances automatically ONLY when ALL players are bots so human couples
 *   can savor their glowing drifting sky lanterns together!
 */
export function getPendingLanternSkyBotPlayerId(state: LanternSkyState): string | null {
  if (!state || state.phase === 'game_over') {
    return null;
  }

  if (state.phase === 'crafting') {
    const pendingBot = state.players.find(
      (p) => p.isBot && state.roundSubmissions[p.id] === undefined
    );
    return pendingBot ? pendingBot.id : null;
  }

  if (state.phase === 'sky_glow') {
    if (state.players.length > 0 && state.players.every((p) => p.isBot)) {
      return state.players[0].id;
    }
    return null;
  }

  return null;
}

export function getNextLanternSkyBotAction(
  state: LanternSkyState,
  rng: RngProvider = defaultBotRng
): LanternSkyAction | null {
  const botId = getPendingLanternSkyBotPlayerId(state);
  if (!botId) {
    return null;
  }

  if (state.phase === 'sky_glow') {
    return {
      type: 'NEXT_ROUND',
      playerId: botId,
    };
  }

  const otherSub = Object.values(state.roundSubmissions).find((s) => s.playerId !== botId);

  let colorId: LanternColorId;
  if (otherSub && rng.nextFloat() < 0.45) {
    colorId = otherSub.colorId;
  } else {
    colorId =
      LANTERN_COLOR_ORDER[Math.floor(rng.nextFloat() * LANTERN_COLOR_ORDER.length) % LANTERN_COLOR_ORDER.length];
  }

  const wishIdx = Math.floor(rng.nextFloat() * state.wishChoices.length) % state.wishChoices.length;
  const chosenWish = state.wishChoices[wishIdx] ?? state.wishChoices[0];

  return {
    type: 'RELEASE_LANTERN',
    playerId: botId,
    colorId,
    wishId: chosenWish.id,
  };
}
