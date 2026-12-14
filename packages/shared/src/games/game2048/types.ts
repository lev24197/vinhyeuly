export type Game2048Phase = 'playing' | 'game_over';

export type Game2048Direction = 'up' | 'down' | 'left' | 'right';

export type Game2048Board = number[][];

export interface Game2048Settings {
  targetMoves: number;
  targetTile: number;
}

export const DEFAULT_GAME2048_SETTINGS: Game2048Settings = {
  targetMoves: 60,
  targetTile: 2048,
};

export interface Game2048PlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface Game2048SpawnedTile {
  row: number;
  col: number;
  value: number;
}

export interface Game2048LastMove {
  direction: Game2048Direction;
  gainedScore: number;
  spawnedTile: Game2048SpawnedTile | null;
}

export interface Game2048Player {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  score: number;
  maxTile: number;
  movesLeft: number;
  movesUsed: number;
  finished: boolean;
  stuck: boolean;
  reachedTarget: boolean;
  lastMove: Game2048LastMove | null;
}

export interface Game2048State {
  phase: Game2048Phase;
  settings: Game2048Settings;
  players: Game2048Player[];
  boards: Record<string, Game2048Board>;
  scores: Record<string, number>;
  maxTiles: Record<string, number>;
  movesLeft: Record<string, number>;
  finishedPlayers: Record<string, boolean>;
  roundNumber: number;
  totalMoves: number;
  lastEvent: string;
  winnerId: string | null;
  winReason: string | null;
  roundWins: Record<string, number>;
}

export type Game2048Action =
  | { type: 'slide'; playerId: string; direction: Game2048Direction }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface Game2048ActionResult {
  state: Game2048State;
  ok: boolean;
  error?: string;
}

export interface Game2048Rng {
  nextFloat: () => number;
  now: () => number;
}
