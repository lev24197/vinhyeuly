import type {
  SpaceArenaFrame,
  SpaceBotDifficulty,
  SpaceInvadersAction,
  SpaceInvadersState,
  SpaceStepInput,
} from './types.js';

/**
 * Live 60fps Rival Bot starfighter AI:
 * actively dodges incoming plasma bolts, chases falling ⚡ Twin Laser powerups,
 * snipes crossing Golden UFOs, and clears the lowest alien column cleanly!
 */
export function computeSpaceBotInput(
  frame: SpaceArenaFrame,
  difficulty: SpaceBotDifficulty = 'normal'
): SpaceStepInput {
  const followRate = difficulty === 'easy' ? 0.075 : difficulty === 'normal' ? 0.14 : 0.24;
  let desiredX = frame.shipX;

  // 1. Dodge incoming enemy plasma bolts threatening the starfighter
  const threats = frame.bolts.filter(
    (b) => !b.fromPlayer && b.y > frame.shipY - 140 && b.y < frame.shipY + 12 && Math.abs(b.x - frame.shipX) < 34
  );
  if (threats.length > 0 && difficulty !== 'easy') {
    const t = threats[0];
    desiredX = t.x < frame.width * 0.5 ? Math.min(frame.width - 42, t.x + 68) : Math.max(42, t.x - 68);
    return {
      targetShipX: frame.shipX + (desiredX - frame.shipX) * Math.min(0.35, followRate * 1.6),
      fire: true,
    };
  }

  // 2. Chase falling Twin Laser powerup
  if (frame.powerups.length > 0) {
    desiredX = frame.powerups[0].x;
  } else if (frame.ufo.active && frame.ufo.x > 40 && frame.ufo.x < frame.width - 40 && difficulty !== 'easy') {
    // 3. Snipe crossing Golden UFO!
    desiredX = frame.ufo.x + frame.ufo.vx * 0.35;
  } else {
    // 4. Target lowest / nearest alive alien
    const alive = frame.aliens.filter((a) => a.alive);
    if (alive.length > 0) {
      let best = alive[0];
      let bestScore = -Infinity;
      for (const a of alive) {
        const sc = a.y * 1.4 - Math.abs(a.x - frame.shipX) * 0.45 + a.points * 0.6;
        if (sc > bestScore) {
          bestScore = sc;
          best = a;
        }
      }
      desiredX = best.x;
    }
  }

  const aligned = Math.abs(desiredX - frame.shipX) < (difficulty === 'easy' ? 48 : 30);
  return {
    targetShipX: frame.shipX + (desiredX - frame.shipX) * followRate,
    fire: aligned || difficulty === 'hard',
  };
}

/**
 * Exact O(1) helper for `dispatch.ts` `getPendingBotPlayerId('spaceinvaders', state)`.
 * - Returns an unfinished bot ONLY when all human players finished OR all players are bots.
 * - Returns `null` while humans are still playing so the 60fps canvas drives the Rival Bot!
 */
export function getPendingSpaceInvadersBotPlayerId(state: SpaceInvadersState): string | null {
  if (state.phase !== 'playing') return null;

  const humans = state.players.filter((p) => !p.isBot);
  const allHumansDone = humans.length === 0 || humans.every((p) => p.finished);
  if (!allHumansDone) return null;

  return state.players.find((p) => p.isBot && !p.finished)?.id ?? null;
}

export function getNextSpaceInvadersBotAction(state: SpaceInvadersState): SpaceInvadersAction | null {
  const botId = getPendingSpaceInvadersBotPlayerId(state);
  if (!botId) return null;

  const botIdx = state.players.findIndex((p) => p.id === botId);
  const bot = state.players[botIdx];
  if (!bot) return null;

  const hasLiveScore = bot.score > 0 || bot.aliensDestroyed > 0;
  const fallbackAliens = 24 + ((state.roundNumber * 5 + botIdx * 3) % 14);
  const fallbackUfos = 1 + ((state.roundNumber + botIdx) % 2);
  const fallbackScore = fallbackAliens * 16 + fallbackUfos * 50;

  return {
    type: 'FINISH_MISSION',
    playerId: bot.id,
    score: hasLiveScore ? bot.score : fallbackScore,
    aliensDestroyed: hasLiveScore ? bot.aliensDestroyed : fallbackAliens,
    ufosHit: hasLiveScore ? bot.ufosHit : fallbackUfos,
    wave: hasLiveScore ? bot.wave : 2,
    lives: hasLiveScore ? bot.lives : 2,
  };
}
