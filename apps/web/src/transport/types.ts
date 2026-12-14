import type {
  MonopolyAction,
  MonopolySettings,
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
    settings?: Partial<MonopolySettings>
  ): Promise<RoomSession>;
  joinRoom(roomCode: string, profile: PlayerProfile): Promise<RoomSession>;
  updateSettings(settings: Partial<MonopolySettings>): Promise<{ ok: boolean; error?: string }>;
  addBot(): Promise<{ ok: boolean; error?: string }>;
  removeBot(botId: string): Promise<{ ok: boolean; error?: string }>;
  addLocalHuman?(profile: PlayerProfile): Promise<{ ok: boolean; error?: string }>;
  startGame(): Promise<{ ok: boolean; error?: string }>;
  backToLobby(): Promise<{ ok: boolean; error?: string }>;
  sendAction(action: MonopolyAction): Promise<{ ok: boolean; error?: string }>;
  sendChat(text: string): Promise<{ ok: boolean; error?: string }>;
  sendReaction(emoji: ReactionEmoji): Promise<{ ok: boolean; error?: string }>;
  leaveRoom(): void;
  onSnapshot(cb: (snapshot: RoomSnapshot) => void): () => void;
  onStatus(cb: (status: ConnectionStatus, message?: string) => void): () => void;
}
