export type TileType =
  | 'go'
  | 'property'
  | 'railroad'
  | 'utility'
  | 'chance'
  | 'community'
  | 'tax'
  | 'jail'
  | 'free_parking'
  | 'go_to_jail';

export type ColorGroup =
  | 'brown'
  | 'light_blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark_blue';

export interface BoardTile {
  index: number;
  name: string;
  subtitle?: string;
  emoji: string;
  type: TileType;
  group?: ColorGroup;
  price?: number;
  mortgageValue?: number;
  houseCost?: number;
  rents?: [number, number, number, number, number, number]; // base, 1h, 2h, 3h, 4h, hotel
  taxAmount?: number;
}

export type CardEffect =
  | { kind: 'money'; amount: number }
  | { kind: 'move_to'; tileIndex: number; passGo?: boolean }
  | { kind: 'move_relative'; steps: number }
  | { kind: 'move_nearest'; tileType: 'railroad' | 'utility'; doubleRent?: boolean }
  | { kind: 'go_to_jail' }
  | { kind: 'jail_free' }
  | { kind: 'each_player_pays_you'; amount: number }
  | { kind: 'pay_each_player'; amount: number }
  | { kind: 'repairs'; perHouse: number; perHotel: number };

export interface CardDefinition {
  id: string;
  deck: 'chance' | 'community';
  title: string;
  description: string;
  emoji: string;
  effect: CardEffect;
}

export interface MonopolySettings {
  mode: 'classic' | 'quick';
  maxRounds: number;
  startingMoney: number;
  freeParkingBonus: boolean;
  auctionEnabled: boolean;
}

export const DEFAULT_MONOPOLY_SETTINGS: MonopolySettings = {
  mode: 'classic',
  maxRounds: 25,
  startingMoney: 1500,
  freeParkingBonus: true,
  auctionEnabled: true,
};

export interface PropertyState {
  ownerId: string | null;
  houses: number; // 0..4 houses, 5 = hotel
  mortgaged: boolean;
}

export interface MonopolyPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  position: number;
  money: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  bankrupt: boolean;
  doublesCount: number;
}

export interface AuctionState {
  tileIndex: number;
  currentBid: number;
  highestBidderId: string | null;
  passedPlayerIds: string[];
  activeBidderId: string;
  minIncrement: number;
  resumePhase: 'rolling' | 'turn_end';
}

export interface DebtState {
  debtorId: string;
  creditorId: string | 'bank';
  amount: number;
  reason: string;
  resumePhase: 'rolling' | 'turn_end';
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerMoney: number;
  requestMoney: number;
  offerTiles: number[];
  requestTiles: number[];
  offerJailCards: number;
  requestJailCards: number;
  note?: string;
}

export interface GameLogEntry {
  id: string;
  timestamp: number;
  emoji: string;
  message: string;
  playerId?: string;
}

export type GamePhase =
  | 'rolling'
  | 'awaiting_buy'
  | 'auction'
  | 'resolving_debt'
  | 'turn_end'
  | 'game_over';

export interface ActiveCardDisplay {
  deck: 'chance' | 'community';
  card: CardDefinition;
  drawnBy: string;
  timestamp: number;
}

export interface MonopolyState {
  phase: GamePhase;
  settings: MonopolySettings;
  players: MonopolyPlayer[];
  properties: Record<number, PropertyState>;
  currentPlayerIndex: number;
  round: number;
  turnCount: number;
  lastDice: [number, number] | null;
  mustRollAgain: boolean;
  pendingTileIndex: number | null;
  auction: AuctionState | null;
  debt: DebtState | null;
  activeCard: ActiveCardDisplay | null;
  pendingTrade: TradeOffer | null;
  chanceDeck: string[];
  communityDeck: string[];
  freeParkingPot: number;
  logs: GameLogEntry[];
  winnerId: string | null;
  winReason: string | null;
  lastMovePath: number[];
  lastMovePlayerId: string | null;
}

export type MonopolyAction =
  | { type: 'ROLL_DICE'; playerId: string }
  | { type: 'PAY_BAIL'; playerId: string }
  | { type: 'USE_JAIL_CARD'; playerId: string }
  | { type: 'BUY_PROPERTY'; playerId: string }
  | { type: 'START_AUCTION'; playerId: string }
  | { type: 'BID_AUCTION'; playerId: string; amount: number }
  | { type: 'PASS_AUCTION'; playerId: string }
  | { type: 'BUILD_HOUSE'; playerId: string; tileIndex: number }
  | { type: 'SELL_HOUSE'; playerId: string; tileIndex: number }
  | { type: 'MORTGAGE_PROPERTY'; playerId: string; tileIndex: number }
  | { type: 'UNMORTGAGE_PROPERTY'; playerId: string; tileIndex: number }
  | {
      type: 'PROPOSE_TRADE';
      playerId: string;
      toPlayerId: string;
      offerMoney: number;
      requestMoney: number;
      offerTiles: number[];
      requestTiles: number[];
      offerJailCards: number;
      requestJailCards: number;
      note?: string;
    }
  | { type: 'ACCEPT_TRADE'; playerId: string }
  | { type: 'REJECT_TRADE'; playerId: string }
  | { type: 'CANCEL_TRADE'; playerId: string }
  | { type: 'PAY_DEBT'; playerId: string }
  | { type: 'DECLARE_BANKRUPTCY'; playerId: string }
  | { type: 'END_TURN'; playerId: string }
  | { type: 'DISMISS_CARD'; playerId: string };

export interface ActionResult {
  state: MonopolyState;
  ok: boolean;
  error?: string;
}

export interface RngProvider {
  rollDie: () => number; // 1..6
  nextFloat: () => number; // [0, 1)
  now: () => number;
}
