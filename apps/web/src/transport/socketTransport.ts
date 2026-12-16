import { io, type Socket } from 'socket.io-client';
import {
  REACTION_EMOJIS,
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

const MAX_CHAT_LENGTH = 300;
const VALID_REACTIONS = new Set<string>(REACTION_EMOJIS);
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_CHARS_RE, '').trim().slice(0, MAX_CHAT_LENGTH);
}

function resolveServerUrl(customUrl?: string): string {
  if (customUrl?.trim()) return customUrl.trim();
  const envUrl = import.meta.env?.VITE_SERVER_URL as string | undefined;
  if (envUrl?.trim()) return envUrl.trim();
  return typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'http://localhost:3001';
}

export class SocketIOTransport implements GameTransport {
  readonly mode = 'socket' as const;
  private socket: Socket | null = null;
  private playerToken: string;
  private serverUrl: string;
  private lastRoomCode: string | null = null;
  private lastProfile: PlayerProfile | null = null;
  private visibilityHandler: (() => void) | null = null;
  private reconnectHandler: (() => void) | null = null;
  private snapshotListeners = new Set<(snapshot: RoomSnapshot) => void>();
  private statusListeners = new Set<(status: ConnectionStatus, message?: string) => void>();

  constructor(playerToken: string, customServerUrl?: string) {
    this.playerToken = playerToken;
    this.serverUrl = resolveServerUrl(customServerUrl);
  }

  private emitStatus(status: ConnectionStatus, message?: string): void {
    for (const cb of this.statusListeners) {
      try {
        cb(status, message);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  private emitSnapshot(snapshot: RoomSnapshot): void {
    for (const cb of this.snapshotListeners) {
      try {
        cb(snapshot);
      } catch {
        // Isolate subscriber errors
      }
    }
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
        try {
          this.socket.connect();
        } catch {
          // ignore transient reconnect error
        }
      } else if (this.lastProfile) {
        try {
          this.socket.emit('room:join', {
            roomCode: this.lastRoomCode,
            playerToken: this.playerToken,
            profile: this.lastProfile,
          });
        } catch {
          // ignore emit error
        }
      }
    };
    this.visibilityHandler = handleVisibility;
    document.addEventListener('visibilitychange', handleVisibility);
  }

  private teardownSocket(sendLeave: boolean): void {
    const active = this.socket;
    this.socket = null;
    if (!active) return;

    try {
      if (sendLeave && active.connected) {
        active.emit('room:leave');
      }
    } catch {
      // ignore leave emit error
    }

    if (this.reconnectHandler) {
      try {
        active.io?.off?.('reconnect', this.reconnectHandler);
      } catch {
        // ignore
      }
      this.reconnectHandler = null;
    }

    try {
      active.removeAllListeners?.();
    } catch {
      // ignore
    }

    try {
      active.disconnect();
    } catch {
      // ignore
    }
  }

  private ensureSocket(): Promise<Socket> {
    if (this.socket?.connected) return Promise.resolve(this.socket);
    if (this.socket) {
      this.teardownSocket(false);
    }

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
        this.teardownSocket(false);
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
        if (!isPlainObject(snapshot)) return;
        this.emitSnapshot(snapshot);
      });

      socket.on('disconnect', () => {
        if (this.lastRoomCode) {
          this.emitStatus('reconnecting', 'Mất kết nối tạm thời, đang tự động nối lại...');
        }
      });

      const onReconnect = () => {
        this.emitStatus('connected');
        if (this.lastRoomCode && this.lastProfile) {
          try {
            socket.emit('room:join', {
              roomCode: this.lastRoomCode,
              playerToken: this.playerToken,
              profile: this.lastProfile,
            });
          } catch {
            // ignore
          }
        }
      };
      this.reconnectHandler = onReconnect;
      socket.io?.on?.('reconnect', onReconnect);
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
      try {
        socket.emit(
          'room:create',
          { playerToken: this.playerToken, profile, settings, gameId },
          (ack: unknown) => {
            resolve(
              isPlainObject(ack)
                ? (ack as {
                    ok: boolean;
                    playerId?: string;
                    snapshot?: RoomSnapshot;
                    error?: string;
                  })
                : { ok: false, error: 'Phản hồi tạo phòng không hợp lệ.' }
            );
          }
        );
      } catch {
        resolve({ ok: false, error: 'Không thể gửi yêu cầu tạo phòng.' });
      }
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
    const code = typeof roomCode === 'string' ? normalizeRoomCode(roomCode) : '';
    if (code.length !== 3) {
      throw new Error('Hãy nhập đúng mã phòng 3 chữ số (VD: 428)!');
    }
    const socket = await this.ensureSocket();
    const res = await new Promise<{
      ok: boolean;
      playerId?: string;
      snapshot?: RoomSnapshot;
      error?: string;
    }>((resolve) => {
      try {
        socket.emit(
          'room:join',
          { roomCode: code, playerToken: this.playerToken, profile },
          (ack: unknown) => {
            resolve(
              isPlainObject(ack)
                ? (ack as {
                    ok: boolean;
                    playerId?: string;
                    snapshot?: RoomSnapshot;
                    error?: string;
                  })
                : { ok: false, error: 'Phản hồi vào phòng không hợp lệ.' }
            );
          }
        );
      } catch {
        resolve({ ok: false, error: 'Không thể gửi yêu cầu vào phòng.' });
      }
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
      try {
        this.socket.emit(event, ...args, (res: unknown) => {
          if (isPlainObject(res)) {
            resolve(res as T);
          } else {
            resolve({ ok: false, error: 'Phản hồi server không hợp lệ.' } as T);
          }
        });
      } catch {
        resolve({ ok: false, error: 'Lỗi gửi yêu cầu tới server.' } as T);
      }
    });
  }

  updateSettings(settings: PartialGameSettings) {
    if (!isPlainObject(settings)) {
      return Promise.resolve({ ok: false, error: 'Cài đặt không hợp lệ.' });
    }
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
    if (!isPlainObject(action) || typeof action.type !== 'string' || !action.type.trim()) {
      return Promise.resolve({ ok: false, error: 'Hành động không hợp lệ.' });
    }
    return this.emitWithAck<{ ok: boolean; error?: string }>('game:action', action);
  }

  sendChat(text: string) {
    const clean = sanitizeChatText(text);
    if (!clean) {
      return Promise.resolve({ ok: false, error: 'Tin nhắn trống.' });
    }
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:chat', clean);
  }

  sendReaction(emoji: ReactionEmoji) {
    if (typeof emoji !== 'string' || !VALID_REACTIONS.has(emoji)) {
      return Promise.resolve({ ok: false, error: 'Biểu cảm không hợp lệ.' });
    }
    return this.emitWithAck<{ ok: boolean; error?: string }>('room:reaction', emoji);
  }

  leaveRoom(): void {
    this.detachVisibilityRecovery();
    this.lastRoomCode = null;
    this.lastProfile = null;
    this.teardownSocket(true);
    this.emitStatus('idle');
  }

  destroy(): void {
    this.leaveRoom();
    this.snapshotListeners.clear();
    this.statusListeners.clear();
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
