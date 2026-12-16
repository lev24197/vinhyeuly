import { io, type Socket } from 'socket.io-client';
import {
  normalizeRoomCode,
  type AnyGameAction,
  type GameId,
  type MonopolyAction,
  type PartialGameSettings,
  type PlayerProfile,
  type ReactionEmoji,
  type RoomSnapshot,
} from '@couple-games/shared';
import type { ConnectionStatus, GameTransport, RoomSession } from './types';

function resolveServerUrl(customUrl?: string): string {
  if (customUrl?.trim()) return customUrl.trim();
  const envUrl = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (envUrl?.trim()) return envUrl.trim();
  return window.location.origin;
}

export class SocketIOTransport implements GameTransport {
  readonly mode = 'socket' as const;
  private socket: Socket | null = null;
  private playerToken: string;
  private serverUrl: string;
  private lastRoomCode: string | null = null;
  private lastProfile: PlayerProfile | null = null;
  private visibilityHandler: (() => void) | null = null;
  private snapshotListeners = new Set<(snapshot: RoomSnapshot) => void>();
  private statusListeners = new Set<(status: ConnectionStatus, message?: string) => void>();

  constructor(playerToken: string, customServerUrl?: string) {
    this.playerToken = playerToken;
    this.serverUrl = resolveServerUrl(customServerUrl);
  }

  private emitStatus(status: ConnectionStatus, message?: string): void {
    for (const cb of this.statusListeners) cb(status, message);
  }

  private detachVisibilityRecovery(): void {
    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
    this.visibilityHandler = null;
  }

  private attachVisibilityRecovery(): void {
    this.detachVisibilityRecovery();
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (!this.lastRoomCode || !this.socket) return;
      if (!this.socket.connected) {
        this.emitStatus('reconnecting', 'Đang khôi phục kết nối server sau khi quay lại...');
        this.socket.connect();
      } else if (this.lastProfile) {
        this.socket.emit('room:join', {
          roomCode: this.lastRoomCode,
          playerToken: this.playerToken,
          profile: this.lastProfile,
        });
      }
    };
    this.visibilityHandler = handleVisibility;
    document.addEventListener('visibilitychange', handleVisibility);
  }

  private ensureSocket(): Promise<Socket> {
    if (this.socket?.connected) return Promise.resolve(this.socket);

    return new Promise((resolve, reject) => {
      this.emitStatus('connecting', 'Đang kết nối tới server...');
      const socket = io(this.serverUrl, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 8,
        timeout: 8000,
      });
      this.socket = socket;

      const onConnect = () => {
        socket.off('connect_error', onError);
        this.emitStatus('connected');
        resolve(socket);
      };

      const onError = () => {
        socket.off('connect', onConnect);
        socket.disconnect();
        this.emitStatus('error', 'Không kết nối được server Socket.IO.');
        reject(
          new Error(
            'Không tìm thấy server Socket.IO đang chạy! Nếu bạn đang mở trên GitHub Pages, hãy chọn chế độ Online P2P nhé.'
          )
        );
      };

      socket.once('connect', onConnect);
      socket.once('connect_error', onError);

      socket.on('room:snapshot', (snapshot: RoomSnapshot) => {
        for (const cb of this.snapshotListeners) cb(snapshot);
      });

      socket.on('disconnect', () => {
        if (this.lastRoomCode) {
          this.emitStatus('reconnecting', 'Mất kết nối tạm thời, đang tự động nối lại...');
        }
      });

      socket.io.on('reconnect', () => {
        this.emitStatus('connected');
        if (this.lastRoomCode && this.lastProfile) {
          socket.emit('room:join', {
            roomCode: this.lastRoomCode,
            playerToken: this.playerToken,
            profile: this.lastProfile,
          });
        }
      });
    });
  }

  async createRoom(
    profile: PlayerProfile,
    settings?: PartialGameSettings,
    gameId?: GameId
  ): Promise<RoomSession> {
    const socket = await this.ensureSocket();
    const res = await new Promise<{
      ok: boolean;
      playerId?: string;
      snapshot?: RoomSnapshot;
      error?: string;
    }>((resolve) => {
      socket.emit(
        'room:create',
        { playerToken: this.playerToken, profile, settings, gameId },
        resolve
      );
    });

    if (!res.ok || !res.playerId || !res.snapshot) {
      throw new Error(res.error ?? 'Không thể tạo phòng trên server.');
    }

    this.lastRoomCode = res.snapshot.roomCode;
    this.lastProfile = profile;
    this.attachVisibilityRecovery();
    return {
      roomCode: res.snapshot.roomCode,
      playerId: res.playerId,
      mode: 'socket',
      snapshot: res.snapshot,
    };
  }

  async joinRoom(roomCode: string, profile: PlayerProfile): Promise<RoomSession> {
    const socket = await this.ensureSocket();
    const code = normalizeRoomCode(roomCode);
    const res = await new Promise<{
      ok: boolean;
      playerId?: string;
      snapshot?: RoomSnapshot;
      error?: string;
    }>((resolve) => {
      socket.emit('room:join', { roomCode: code, playerToken: this.playerToken, profile }, resolve);
    });

    if (!res.ok || !res.playerId || !res.snapshot) {
      throw new Error(res.error ?? 'Không thể vào phòng.');
    }

    this.lastRoomCode = res.snapshot.roomCode;
    this.lastProfile = profile;
    this.attachVisibilityRecovery();
    return {
      roomCode: res.snapshot.roomCode,
      playerId: res.playerId,
      mode: 'socket',
      snapshot: res.snapshot,
    };
  }

  private emitWithAck<T>(event: string, ...args: unknown[]): Promise<T> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        resolve({ ok: false, error: 'Chưa kết nối server.' } as T);
        return;
      }
      this.socket.emit(event, ...args, (res: T) => resolve(res));
    });
  }

  updateSettings(settings: PartialGameSettings) {
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:updateSettings', settings);
  }

  switchGame(gameId: GameId) {
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:switchGame', gameId);
  }

  addBot() {
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:addBot');
  }

  removeBot(botId: string) {
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:removeBot', botId);
  }

  startGame() {
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:start');
  }

  backToLobby() {
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:backToLobby');
  }

  sendAction(action: AnyGameAction | MonopolyAction) {
    return this.emitWithAck<{ ok: boolean; error?: string }>('game:action', action);
  }

  sendChat(text: string) {
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:chat', text);
  }

  sendReaction(emoji: ReactionEmoji) {
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:reaction', emoji);
  }

  leaveRoom(): void {
    this.detachVisibilityRecovery();
    this.lastRoomCode = null;
    this.lastProfile = null;
    this.socket?.emit('room:leave');
    this.socket?.disconnect();
    this.socket = null;
    this.emitStatus('idle');
  }

  onSnapshot(cb: (snapshot: RoomSnapshot) => void): () => void {
    this.snapshotListeners.add(cb);
    return () => this.snapshotListeners.delete(cb);
  }

  onStatus(cb: (status: ConnectionStatus, message?: string) => void): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }
}
