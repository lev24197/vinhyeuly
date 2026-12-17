import type {
  AnyGameAction,
  GameId,
  MonopolyAction,
  PartialGameSettings,
  PlayerProfile,
  ReactionEmoji,
  RoomSnapshot,
  TransportMode,
} from '@couple-games/shared';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface RoomSession {
  roomCode: string;
  playerId: string;
  mode: TransportMode;
  snapshot: RoomSnapshot;
}

export interface GameTransport {
  readonly mode: TransportMode;
  createRoom(
    profile: PlayerProfile,
    settings?: PartialGameSettings,
    gameId?: GameId
  ): Promise<RoomSession>;
  joinRoom(roomCode: string, profile: PlayerProfile): Promise<RoomSession>;
  updateSettings(settings: PartialGameSettings): Promise<{ ok: boolean; error?: string }>;
  switchGame(gameId: GameId): Promise<{ ok: boolean; error?: string }>;
  addBot(): Promise<{ ok: boolean; error?: string }>;
  removeBot(botId: string): Promise<{ ok: boolean; error?: string }>;
  addLocalHuman?(profile: PlayerProfile): Promise<{ ok: boolean; error?: string }>;
  startGame(): Promise<{ ok: boolean; error?: string }>;
  backToLobby(): Promise<{ ok: boolean; error?: string }>;
  sendAction(action: AnyGameAction | MonopolyAction): Promise<{ ok: boolean; error?: string }>;
  sendChat(text: string): Promise<{ ok: boolean; error?: string }>;
  sendReaction(emoji: ReactionEmoji): Promise<{ ok: boolean; error?: string }>;
  leaveRoom(): void;
  reconnectRoom?(): Promise<void>;
  onSnapshot(cb: (snapshot: RoomSnapshot) => void): () => void;
  onStatus(cb: (status: ConnectionStatus, message?: string) => void): () => void;
}
