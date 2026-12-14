export type PhomSuit = 0 | 1 | 2 | 3; // 0=♠, 1=♣, 2=♦, 3=♥
export type PhomRank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12; // 0=A .. 12=K

export interface PhomCard {
  id: string;
  rank: PhomRank;
  suit: PhomSuit;
}

export type PhomMeldKind = 'set' | 'run';

export interface PhomMeld {
  id: string;
  kind: PhomMeldKind;
  cards: PhomCard[];
}

export type PhomPhase = 'draw_or_eat' | 'melding' | 'discarding' | 'round_over';

export interface PhomSettings {
  maxRounds: number;
}

export const DEFAULT_PHOM_SETTINGS: PhomSettings = {
  maxRounds: 0, // 0 = continuous rounds
};

export interface PhomPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  hand: PhomCard[];
  discards: PhomCard[];
  eatenCardIds: string[];
  melds: PhomMeld[];
  turnsCompleted: number;
  hasLaidMelds: boolean;
  laidOrder: number | null;
  isMom: boolean;
  deadwoodPoints: number;
  roundDelta: number;
  score: number;
}

export interface PhomPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface PhomLastDiscard {
  playerId: string;
  card: PhomCard;
}

export interface PhomRoundRanking {
  playerId: string;
  rank: number;
  isMom: boolean;
  isU: boolean;
  deadwoodPoints: number;
  roundDelta: number;
  totalScore: number;
}

export interface PhomState {
  phase: PhomPhase;
  settings: PhomSettings;
  players: PhomPlayer[];
  deck: PhomCard[];
  dealerIndex: number;
  currentPlayerIndex: number;
  round: number;
  lastDiscard: PhomLastDiscard | null;
  lastEvent: string | null;
  nextLaidOrder: number;
  winnerId: string | null;
  winType: 'u' | 'points' | null;
  winReason: string | null;
  roundRankings: PhomRoundRanking[];
}

export type PhomAction =
  | { type: 'DRAW_CARD'; playerId: string }
  | { type: 'EAT_CARD'; playerId: string }
  | { type: 'LAY_MELDS'; playerId: string; melds?: string[][] }
  | {
      type: 'SEND_CARD';
      playerId: string;
      cardId: string;
      targetPlayerId: string;
      meldId: string;
    }
  | { type: 'AUTO_LAY_MELDS'; playerId: string }
  | { type: 'DISCARD_CARD'; playerId: string; cardId: string }
  | { type: 'NEXT_ROUND'; playerId: string }
  | { type: 'REMATCH'; playerId: string };

export interface PhomActionResult {
  state: PhomState;
  ok: boolean;
  error?: string;
}

export interface PhomRng {
  nextFloat: () => number;
  now: () => number;
}

export interface BestMeldsResult {
  valid: boolean;
  melds: PhomMeld[];
  deadwood: PhomCard[];
  deadwoodPoints: number;
}

export interface SendCardTarget {
  card: PhomCard;
  targetPlayerId: string;
  meldId: string;
}
