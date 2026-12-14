export type Crazy8Phase = 'playing' | 'game_over';

export type Crazy8Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export type Crazy8Rank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K';

export interface Crazy8Card {
  id: string;
  suit: Crazy8Suit;
  rank: Crazy8Rank;
}

export interface Crazy8Settings {
  initialHandSize: number;
  stackTwos: boolean;
  maxTurns: number;
}

export const DEFAULT_CRAZY8_SETTINGS: Crazy8Settings = {
  initialHandSize: 7,
  stackTwos: true,
  maxTurns: 240,
};

export interface Crazy8PlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface Crazy8Player {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: Crazy8Card[];
  score: number;
}

export interface Crazy8State {
  phase: Crazy8Phase;
  settings: Crazy8Settings;
  players: Crazy8Player[];
  currentPlayerIndex: number;
  direction: 1 | -1;
  drawPile: Crazy8Card[];
  discardPile: Crazy8Card[];
  activeSuit: Crazy8Suit;
  pendingDraw: number;
  consecutiveEmptyDraws: number;
  roundNumber: number;
  turnCount: number;
  lastEvent: string;
  winnerId: string | null;
  winReason: string | null;
  roundWins: Record<string, number>;
}

export type Crazy8Action =
  | {
      type: 'play_card';
      playerId: string;
      cardId: string;
      chosenSuit?: Crazy8Suit;
    }
  | { type: 'draw_card'; playerId: string }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface Crazy8ActionResult {
  state: Crazy8State;
  ok: boolean;
  error?: string;
}

export interface Crazy8Rng {
  nextFloat: () => number;
  now: () => number;
}
