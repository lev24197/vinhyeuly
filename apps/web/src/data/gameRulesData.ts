import type { GameId } from '@couple-games/shared';
import type { GameRulesEntry } from './gameRulesTypes';
import { CARD_GAME_RULES } from './rulesCard';
import { BOARD_GAME_RULES } from './rulesBoard';
import { ARCADE_GAME_RULES } from './rulesArcade';
import { FOLK_COUPLE_GAME_RULES } from './rulesFolkCouple';

export type {
  GameRulesEntry,
  GameRulesStep,
  GameRulesVisualCallout,
  RulesDiagramKind,
} from './gameRulesTypes';
export { VALID_RULES_DIAGRAM_KINDS } from './gameRulesTypes';

export const GAME_RULES_BY_ID: Record<GameId, GameRulesEntry> = {
  ...CARD_GAME_RULES,
  ...BOARD_GAME_RULES,
  ...ARCADE_GAME_RULES,
  ...FOLK_COUPLE_GAME_RULES,
};

export function getGameRules(gameId: GameId): GameRulesEntry {
  return GAME_RULES_BY_ID[gameId] ?? GAME_RULES_BY_ID.monopoly;
}
