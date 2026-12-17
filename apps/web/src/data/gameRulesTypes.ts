import type { GameId } from '@couple-games/shared';

export type RulesDiagramKind =
  | 'monopoly_board'
  | 'card_shed'
  | 'card_meld'
  | 'card_21_bet'
  | 'card_trick_solitaire'
  | 'board_line_connect'
  | 'board_chess_tactics'
  | 'board_puzzle_grid'
  | 'folk_dice_bet'
  | 'folk_path_stones'
  | 'arcade_paddle_goal'
  | 'arcade_aim_physics'
  | 'arcade_action_lane'
  | 'couple_word_chain'
  | 'couple_draw_guess'
  | 'couple_romance_choice';

export const VALID_RULES_DIAGRAM_KINDS: readonly RulesDiagramKind[] = [
  'monopoly_board',
  'card_shed',
  'card_meld',
  'card_21_bet',
  'card_trick_solitaire',
  'board_line_connect',
  'board_chess_tactics',
  'board_puzzle_grid',
  'folk_dice_bet',
  'folk_path_stones',
  'arcade_paddle_goal',
  'arcade_aim_physics',
  'arcade_action_lane',
  'couple_word_chain',
  'couple_draw_guess',
  'couple_romance_choice',
] as const;

export interface GameRulesStep {
  icon: string;
  title: string;
  detail: string;
}

export interface GameRulesVisualCallout {
  badge: string;
  caption: string;
}

export interface GameRulesEntry {
  gameId: GameId;
  diagramKind: RulesDiagramKind;
  visualCaption: string;
  visualCallouts: [GameRulesVisualCallout, GameRulesVisualCallout, GameRulesVisualCallout];
  goal: string;
  steps:
    | [GameRulesStep, GameRulesStep, GameRulesStep]
    | [GameRulesStep, GameRulesStep, GameRulesStep, GameRulesStep];
  mobileControl: string;
  desktopControl: string;
  tips: [string, string];
  winConditionBadge: string;
}
