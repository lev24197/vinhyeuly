import type { ReactionEmoji } from '../games/registry.js';
import type { MonopolyAction, MonopolySettings, MonopolyState } from '../games/monopoly/types.js';

export type TransportMode = 'p2p' | 'socket' | 'local';

export interface PlayerProfile {
  name: string;
  avatarId: string;
  color: string;
}

export interface RoomPlayer {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatarId: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface ReactionEvent {
  id: string;
  senderId: string;
  senderName: string;
  emoji: ReactionEmoji;
  timestamp: number;
}

export interface RoomSnapshot {
  roomCode: string;
  gameId: 'monopoly';
  hostId: string;
  status: 'lobby' | 'playing' | 'finished';
  players: RoomPlayer[];
  settings: MonopolySettings;
  gameState: MonopolyState | null;
  chat: ChatMessage[];
  recentReactions: ReactionEvent[];
  updatedAt: number;
}

export type P2PClientMessage =
  | { type: 'JOIN'; playerToken: string; profile: PlayerProfile }
  | { type: 'UPDATE_PROFILE'; playerToken: string; profile: PlayerProfile }
  | { type: 'GAME_ACTION'; playerToken: string; action: MonopolyAction }
  | { type: 'CHAT'; playerToken: string; text: string }
  | { type: 'REACTION'; playerToken: string; emoji: ReactionEmoji }
  | { type: 'LEAVE'; playerToken: string }
  | { type: 'PING'; timestamp: number };

export type P2PHostMessage =
  | { type: 'WELCOME'; playerId: string; snapshot: RoomSnapshot }
  | { type: 'SNAPSHOT'; snapshot: RoomSnapshot }
  | { type: 'ERROR'; message: string }
  | { type: 'PONG'; timestamp: number };

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function normalizeRoomCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}
