export type OanQuanPhase = 'playing' | 'game_over';

export type OanQuanDirection = 'cw' | 'ccw';

export interface OanQuanSettings {
  initialStonesPerCell: number;
  quanValue: number;
  maxTurns: number;
}

export const DEFAULT_OANQUAN_SETTINGS: OanQuanSettings = {
  initialStonesPerCell: 5,
  quanValue: 10,
  maxTurns: 120,
};

export interface OanQuanCell {
  index: number;
  isQuan: boolean;
  hasQuan: boolean;
  smallStones: number;
}

export interface OanQuanPlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export interface OanQuanPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  side: 0 | 1;
  score: number;
  capturedQuan: number;
  debt: number;
  movesMade: number;
}

export interface OanQuanMoveSummary {
  playerId: string;
  startCell: number;
  direction: OanQuanDirection;
  sowedSteps: number;
  visitedCells: number[];
  capturedCells: number[];
  capturedPoints: number;
  capturedQuanCount: number;
  redealTriggeredFor: string | null;
}

export interface OanQuanState {
  phase: OanQuanPhase;
  settings: OanQuanSettings;
  players: OanQuanPlayer[];
  currentPlayerIndex: number;
  cells: OanQuanCell[];
  roundNumber: number;
  turnCount: number;
  lastMove: OanQuanMoveSummary | null;
  lastEvent: string;
  winnerId: string | null;
  winReason: string | null;
  roundWins: Record<string, number>;
}

export type OanQuanAction =
  | {
      type: 'sow';
      playerId: string;
      cellIndex: number;
      direction: OanQuanDirection;
    }
  | { type: 'next_round'; playerId: string }
  | { type: 'reset_game'; playerId: string };

export interface OanQuanActionResult {
  state: OanQuanState;
  ok: boolean;
  error?: string;
}

export interface OanQuanRng {
  nextFloat: () => number;
  now: () => number;
}
