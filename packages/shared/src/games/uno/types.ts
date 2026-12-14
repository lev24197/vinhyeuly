import type { GameLogEntry } from '../monopoly/types.js';

export type UnoColor = 'red' | 'yellow' | 'green' | 'blue';
export type UnoCardColor = UnoColor | 'wild';

export type UnoCardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoCardValue;
}

export interface UnoSettings {
  /** Allow stacking +2 on top of +2 to escalate draw penalty! */
  stackDrawTwo: boolean;
}

export const DEFAULT_UNO_SETTINGS: UnoSettings = {
  stackDrawTwo: true,
};

export type UnoDirection = 1 | -1;
export type UnoPhase = 'playing' | 'game_over';

export interface UnoPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: UnoCard[];
  calledUno: boolean;
}

export interface UnoState {
  phase: UnoPhase;
  settings: UnoSettings;
  players: UnoPlayer[];
  currentPlayerIndex: number;
  direction: UnoDirection;
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: UnoColor;
  /** Accumulated draw penalty when stackDrawTwo is enabled (+2, +4, +6...). */
  pendingDrawCount: number;
  /** When current player drew a playable card, they may immediately play it or PASS_AFTER_DRAW. */
  drawnPlayableCardId: string | null;
  /** Player who just played down to 1 card without calling UNO (can be caught via CATCH_UNO). */
  unoVulnerablePlayerId: string | null;
  round: number;
  turnCount: number;
  scores: Record<string, number>;
  lastRoundPoints: number;
  lastPlayedBy: string | null;
  lastPlayedCard: UnoCard | null;
  lastBanner: string | null;
  logs: GameLogEntry[];
  winnerId: string | null;
  winReason: string | null;
}

export type UnoAction =
  | {
      type: 'PLAY_CARD';
      playerId: string;
      cardId: string;
      chosenColor?: UnoColor;
      callUno?: boolean;
    }
  | { type: 'DRAW_CARD'; playerId: string }
  | { type: 'PASS_AFTER_DRAW'; playerId: string }
  | { type: 'CALL_UNO'; playerId: string }
  | { type: 'CATCH_UNO'; playerId: string; targetPlayerId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface UnoActionResult {
  state: UnoState;
  ok: boolean;
  error?: string;
}
