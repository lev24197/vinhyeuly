import Peer, { type DataConnection } from 'peerjs';
import {
  BOT_PRESETS,
  REACTION_EMOJIS,
  applyGameAction,
  createGameState,
  generateRoomCode,
  getAvatarById,
  getDefaultSettingsForGame,
  getGameBotAction,
  getGameEngine,
  getGameMeta,
  hasPendingBotTurn,
  isGameId,
  isGameOver,
  normalizeRoomCode,
  type AnyGameAction,
  type ChatMessage,
  type GameId,
  type MonopolyAction,
  type P2PClientMessage,
  type P2PHostMessage,
  type PartialGameSettings,
  type PlayerProfile,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomPlayer,
  type RoomSnapshot,
} from '@couple-games/shared';
import type { ConnectionStatus, GameTransport, RoomSession } from './types';
import { getBotDelayMs } from '../utils/gamePace';

const PEER_PREFIX = 'gg2d-vinhly-r3-';
const BROKER_RECONNECT_BACKOFF_MS = [1200, 2400, 4800] as const;
const MAX_CHAT_LENGTH = 300;
const MAX_TOKEN_LENGTH = 128;
const VALID_REACTIONS = new Set<string>(REACTION_EMOJIS);
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

interface HostPlayerEntry extends RoomPlayer {
  token: string;
  peerId: string | null;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_CHARS_RE, '').trim().slice(0, maxLen);
}

function sanitizeToken(raw: unknown): string | null {
  const clean = sanitizeText(raw, MAX_TOKEN_LENGTH);
  return clean.length > 0 ? clean : null;
}

function sanitizeProfile(
  raw: unknown,
  fallbackName: string
): { name: string; avatarId: string; color: string } {
  const obj = isPlainObject(raw) ? raw : {};
  const avatar = getAvatarById(typeof obj.avatarId === 'string' ? obj.avatarId : '');
  const name = sanitizeText(obj.name, 24) || fallbackName;
  const color = typeof obj.color === 'string' && obj.color.trim() ? obj.color.trim() : avatar.color;
  return { name, avatarId: avatar.id, color };
}

function safeConnSend(conn: DataConnection | null | undefined, payload: unknown): void {
  if (!conn || !conn.open) return;
  try {
    conn.send(payload);
  } catch {
    // Ignore transient send errors on closing WebRTC DataChannels
  }
}

export class PeerJSTransport implements GameTransport {
  readonly mode = 'p2p' as const;
  private peer: Peer | null = null;
  private isHost = false;
  private playerToken: string;
  private myPlayerId: string | null = null;

  // Host-only authoritative state
  private hostPlayers: HostPlayerEntry[] = [];
  private snapshot: RoomSnapshot | null = null;
  private connections = new Map<string, DataConnection>(); // peerId -> conn
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPersistAt = 0;

  // Guest-only state
  private hostConn: DataConnection | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private roomCode: string | null = null;
  private guestProfile: PlayerProfile | null = null;

  // Mobile Safari background/sleep & broker recovery state
  private isLeaving = false;
  private brokerReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private brokerReconnectAttempts = 0;
  private guestReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private guestReconnectAttempts = 0;
  private visibilityHandler: (() => void) | null = null;

  private snapshotListeners = new Set<(snapshot: RoomSnapshot) => void>();
  private statusListeners = new Set<(status: ConnectionStatus, message?: string) => void>();

  constructor(playerToken: string) {
    this.playerToken = sanitizeToken(playerToken) ?? `tok_${Date.now().toString(36)}`;
  }

  getActiveTimerCount(): number {
    let count = 0;
    if (this.botTimer) count++;
    if (this.persistTimer) count++;
    if (this.heartbeatTimer) count++;
    if (this.brokerReconnectTimer) count++;
    if (this.guestReconnectTimer) count++;
    return count;
  }

  private getMaxPlayers(gameId: GameId): number {
    return getGameEngine(gameId)?.maxPlayers ?? getGameMeta(gameId).maxPlayers ?? 4;
  }

  private emitStatus(status: ConnectionStatus, message?: string): void {
    for (const cb of this.statusListeners) cb(status, message);
  }

  private emitSnapshotLocal(snapshot: RoomSnapshot): void {
    const clone = structuredClone(snapshot);
    for (const cb of this.snapshotListeners) cb(clone);
  }

  private flushHostSnapshotPersistence(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (!this.isHost || !this.snapshot) return;
    this.lastPersistAt = Date.now();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          `gg2d_p2p_host_${this.snapshot.roomCode}`,
          JSON.stringify({ snapshot: this.snapshot, updatedAt: this.lastPersistAt })
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  private scheduleHostSnapshotPersistence(): void {
    if (!this.isHost || !this.snapshot) return;
    if (this.snapshot.status === 'finished') {
      this.flushHostSnapshotPersistence();
      return;
    }
    const elapsed = Date.now() - this.lastPersistAt;
    if (elapsed >= 1500 && !this.persistTimer) {
      this.flushHostSnapshotPersistence();
      return;
    }
    if (!this.persistTimer) {
      const remaining = Math.max(50, 1500 - elapsed);
      this.persistTimer = setTimeout(() => {
        this.persistTimer = null;
        this.flushHostSnapshotPersistence();
      }, remaining);
    }
  }

  private syncHostSnapshot(): void {
    if (!this.snapshot) return;
    this.snapshot = {
      ...this.snapshot,
      players: this.hostPlayers.map(({ token: _t, peerId: _p, ...pub }) => pub),
      updatedAt: Date.now(),
    };

    this.scheduleHostSnapshotPersistence();

    const msg: P2PHostMessage = { type: 'SNAPSHOT', snapshot: this.snapshot };
    for (const conn of this.connections.values()) {
      safeConnSend(conn, msg);
    }
    this.emitSnapshotLocal(this.snapshot);
  }

  private pushSystemChat(text: string): void {
    if (!this.snapshot) return;
    const msg: ChatMessage = {
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'system',
      senderName: 'Hệ thống',
      senderAvatarId: 'bear',
      text,
      timestamp: Date.now(),
      system: true,
    };
    this.snapshot.chat = [...this.snapshot.chat, msg].slice(-80);
  }

  private clearBotTimer(): void {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
  }

  private clearRecoveryTimers(): void {
    if (this.brokerReconnectTimer) {
      clearTimeout(this.brokerReconnectTimer);
      this.brokerReconnectTimer = null;
    }
    if (this.guestReconnectTimer) {
      clearTimeout(this.guestReconnectTimer);
      this.guestReconnectTimer = null;
    }
    this.brokerReconnectAttempts = 0;
    this.guestReconnectAttempts = 0;
  }

  private detachVisibilityRecovery(): void {
    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
    this.visibilityHandler = null;
  }

  private attachBrokerRecovery(peer: Peer): void {
    peer.on('disconnected', () => {
      if (this.isLeaving || this.peer !== peer || peer.destroyed) return;
      if (this.brokerReconnectTimer) return;

      const attemptIdx = this.brokerReconnectAttempts;
      if (attemptIdx >= BROKER_RECONNECT_BACKOFF_MS.length) {
        this.emitStatus(
          'error',
          'Mất kết nối máy chủ P2P sau 3 lần thử. Bạn hãy vào lại phòng nhé!'
        );
        return;
      }

      const delayMs = BROKER_RECONNECT_BACKOFF_MS[attemptIdx];
      this.brokerReconnectAttempts = attemptIdx + 1;
      this.emitStatus(
        'reconnecting',
        `Đang tự nối lại máy chủ P2P (lần ${this.brokerReconnectAttempts}/${BROKER_RECONNECT_BACKOFF_MS.length})...`
      );

      this.brokerReconnectTimer = setTimeout(() => {
        this.brokerReconnectTimer = null;
        if (this.isLeaving || this.peer !== peer || peer.destroyed) return;
        if (peer.disconnected) {
          try {
            peer.reconnect();
          } catch {
            // PeerJS may throw if already reconnecting or destroyed
          }
        }
      }, delayMs);
    });

    peer.on('open', () => {
      if (this.isLeaving || this.peer !== peer) return;
      const wasRecovering = this.brokerReconnectAttempts > 0;
      if (this.brokerReconnectTimer) {
        clearTimeout(this.brokerReconnectTimer);
        this.brokerReconnectTimer = null;
      }
      this.brokerReconnectAttempts = 0;

      if (wasRecovering) {
        if (this.isHost) {
          this.emitStatus('connected', 'Đã khôi phục kết nối phòng P2P!');
          this.broadcastHostSnapshotIfOpen();
        } else if (this.hostConn?.open) {
          this.emitStatus('connected', 'Đã khôi phục kết nối tới chủ phòng!');
          safeConnSend(this.hostConn, { type: 'PING', timestamp: Date.now() } satisfies P2PClientMessage);
        } else {
          this.scheduleGuestHostReconnect(true);
        }
      }
    });
  }

  private broadcastHostSnapshotIfOpen(): void {
    if (!this.isHost || !this.snapshot) return;
    const msg: P2PHostMessage = { type: 'SNAPSHOT', snapshot: this.snapshot };
    for (const conn of this.connections.values()) {
      safeConnSend(conn, msg);
    }
  }

  private bindGuestConnection(
    conn: DataConnection,
    profile: PlayerProfile,
    onInitialWelcome?: (msg: Extract<P2PHostMessage, { type: 'WELCOME' }>) => void,
    onInitialError?: (message: string) => void
  ): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    conn.once('open', () => {
      if (this.isLeaving || this.hostConn !== conn) return;
      this.guestReconnectAttempts = 0;
      safeConnSend(conn, {
        type: 'JOIN',
        playerToken: this.playerToken,
        profile,
      } satisfies P2PClientMessage);

      this.heartbeatTimer = setInterval(() => {
        if (this.isLeaving) return;
        if (conn.open) {
          safeConnSend(conn, { type: 'PING', timestamp: Date.now() } satisfies P2PClientMessage);
        } else if (this.hostConn === conn) {
          this.scheduleGuestHostReconnect(false);
        }
      }, 8000);
    });

    conn.on('data', (raw) => {
      try {
        if (!isPlainObject(raw) || typeof raw.type !== 'string') return;
        const msg = raw as unknown as P2PHostMessage;
        if (msg.type === 'WELCOME' && typeof msg.playerId === 'string' && isPlainObject(msg.snapshot)) {
          this.myPlayerId = msg.playerId;
          this.snapshot = msg.snapshot;
          this.guestReconnectAttempts = 0;
          this.emitStatus('connected');
          this.emitSnapshotLocal(msg.snapshot);
          onInitialWelcome?.(msg);
        } else if (msg.type === 'SNAPSHOT' && isPlainObject(msg.snapshot)) {
          this.snapshot = msg.snapshot;
          this.emitSnapshotLocal(msg.snapshot);
        } else if (msg.type === 'ERROR' && typeof msg.message === 'string') {
          onInitialError?.(msg.message);
        }
      } catch {
        // Ignore malformed host payloads cleanly
      }
    });

    conn.on('close', () => {
      if (this.isLeaving || this.hostConn !== conn) return;
      if (this.snapshot) {
        this.scheduleGuestHostReconnect(false);
      }
    });
  }

  private scheduleGuestHostReconnect(immediate: boolean): void {
    if (
      this.isLeaving ||
      this.isHost ||
      !this.peer ||
      this.peer.destroyed ||
      !this.roomCode ||
      !this.guestProfile
    ) {
      return;
    }
    if (this.hostConn?.open || this.guestReconnectTimer) return;

    const attemptIdx = this.guestReconnectAttempts;
    if (attemptIdx >= BROKER_RECONNECT_BACKOFF_MS.length) {
      this.emitStatus(
        'reconnecting',
        'Chủ phòng đang tạm ngắt kết nối. Hãy đợi chủ phòng mở lại hoặc vào lại phòng nhé!'
      );
      return;
    }

    const delayMs = immediate ? 150 : BROKER_RECONNECT_BACKOFF_MS[attemptIdx];
    this.guestReconnectAttempts = attemptIdx + 1;
    this.emitStatus(
      'reconnecting',
      `Đang tự nối lại tới chủ phòng (lần ${this.guestReconnectAttempts}/${BROKER_RECONNECT_BACKOFF_MS.length})...`
    );

    const targetCode = this.roomCode;
    const profile = this.guestProfile;
    this.guestReconnectTimer = setTimeout(() => {
      this.guestReconnectTimer = null;
      if (this.isLeaving || this.isHost || !this.peer || this.peer.destroyed) return;
      if (this.peer.disconnected) {
        try {
          this.peer.reconnect();
        } catch {
          // Broker recovery will re-trigger once open
        }
        return;
      }
      if (this.hostConn?.open) return;

      const nextConn = this.peer.connect(`${PEER_PREFIX}${targetCode}`, { reliable: true });
      this.hostConn = nextConn;
      this.bindGuestConnection(nextConn, profile);
    }, delayMs);
  }

  private attachVisibilityRecovery(): void {
    this.detachVisibilityRecovery();
    if (typeof document === 'undefined') return;

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible' || this.isLeaving) return;

      if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
        if (this.brokerReconnectTimer) {
          clearTimeout(this.brokerReconnectTimer);
          this.brokerReconnectTimer = null;
        }
        this.brokerReconnectAttempts = 0;
        this.emitStatus('reconnecting', 'Đang khôi phục kết nối sau khi quay lại...');
        try {
          this.peer.reconnect();
        } catch {
          // Ignore transient reconnect error
        }
      }

      if (this.isHost) {
        this.broadcastHostSnapshotIfOpen();
      } else if (this.hostConn?.open) {
        safeConnSend(this.hostConn, { type: 'PING', timestamp: Date.now() } satisfies P2PClientMessage);
        if (this.guestProfile) {
          safeConnSend(this.hostConn, {
            type: 'JOIN',
            playerToken: this.playerToken,
            profile: this.guestProfile,
          } satisfies P2PClientMessage);
        }
      } else if (this.snapshot) {
        this.guestReconnectAttempts = 0;
        this.scheduleGuestHostReconnect(true);
      }
    };

    this.visibilityHandler = handleVisibility;
    document.addEventListener('visibilitychange', handleVisibility);
  }

  private resolveBotDifficultyMultiplier(): number {
    let diff: unknown = this.snapshot?.settings?.botDifficulty;
    if (diff !== 'easy' && diff !== 'normal' && diff !== 'hard') {
      try {
        diff =
          typeof localStorage !== 'undefined'
            ? localStorage.getItem('gg2d_bot_difficulty_v1')
            : 'normal';
      } catch {
        diff = 'normal';
      }
    }
    if (diff === 'easy') return 1.25;
    if (diff === 'hard') return 0.85;
    return 1;
  }

  private scheduleBotIfNeeded(): void {
    this.clearBotTimer();
    if (!this.isHost || !this.snapshot || this.snapshot.status !== 'playing' || !this.snapshot.gameState) {
      return;
    }
    if (!hasPendingBotTurn(this.snapshot.gameId, this.snapshot.gameState)) return;

    const baseDelayMs = getBotDelayMs(this.snapshot.gameId, this.snapshot.gameState);
    const delayMs = Math.max(400, Math.round(baseDelayMs * this.resolveBotDifficultyMultiplier()));
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (!this.snapshot || this.snapshot.status !== 'playing' || !this.snapshot.gameState) return;
      try {
        const action = getGameBotAction(this.snapshot.gameId, this.snapshot.gameState);
        if (!action) return;
        const res = applyGameAction(this.snapshot.gameId, this.snapshot.gameState, action);
        if (res.ok) {
          this.snapshot.gameState = res.state;
          if (isGameOver(this.snapshot.gameId, res.state)) {
            this.snapshot.status = 'finished';
          }
          this.syncHostSnapshot();
          if (this.snapshot.status === 'playing') {
            this.scheduleBotIfNeeded();
          }
        }
      } catch {
        // Never allow a bot timer error to crash the P2P host room
      }
    }, delayMs);
  }

  private applyHostSwitchGame(gameId: GameId): { ok: boolean; error?: string } {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    if (!isGameId(gameId)) return { ok: false, error: 'Trò chơi không hợp lệ.' };
    if (this.snapshot.status !== 'lobby' && this.snapshot.status !== 'finished') {
      return { ok: false, error: 'Chỉ đổi trò chơi khi đang ở sảnh chờ hoặc sau khi kết thúc trận.' };
    }

    const preservedPace = this.snapshot.settings?.gamePace;
    const preservedDifficulty = this.snapshot.settings?.botDifficulty;
    const preservedUiLayouts = this.snapshot.settings?.uiLayouts;
    this.clearBotTimer();
    this.snapshot.gameId = gameId;
    this.snapshot.status = 'lobby';
    this.snapshot.gameState = null;

    // Auto-trim excess Bots (never human players) when switching from 4p -> 2p games
    const newMaxPlayers = this.getMaxPlayers(gameId);
    if (this.hostPlayers.length > newMaxPlayers) {
      for (
        let i = this.hostPlayers.length - 1;
        i >= 0 && this.hostPlayers.length > newMaxPlayers;
        i--
      ) {
        if (this.hostPlayers[i].isBot) {
          this.hostPlayers.splice(i, 1);
        }
      }
    }

    this.snapshot.settings = {
      ...getDefaultSettingsForGame(gameId),
      ...(preservedPace ? { gamePace: preservedPace } : {}),
      ...(preservedDifficulty ? { botDifficulty: preservedDifficulty } : {}),
      ...(preservedUiLayouts ? { uiLayouts: preservedUiLayouts } : {}),
    };

    const meta = getGameMeta(gameId);
    this.pushSystemChat(`🎮 Đã chuyển sang trò chơi ${meta.emoji} ${meta.name}!`);
    this.syncHostSnapshot();
    return { ok: true };
  }

  async createRoom(
    profile: PlayerProfile,
    settings?: PartialGameSettings,
    gameId?: GameId
  ): Promise<RoomSession> {
    this.leaveRoom();
    this.isLeaving = false;
    this.isHost = true;
    const resolvedGameId: GameId = isGameId(gameId) ? gameId : 'monopoly';
    const meta = getGameMeta(resolvedGameId);
    this.emitStatus('connecting', 'Đang mở phòng Online P2P...');

    const MAX_CODE_ATTEMPTS = 5;
    let roomCode = '';
    for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
      const candidateCode = generateRoomCode();
      const peerId = `${PEER_PREFIX}${candidateCode}`;
      try {
        await new Promise<void>((resolve, reject) => {
          const peer = new Peer(peerId, { config: ICE_CONFIG, debug: 0 });
          this.peer = peer;

          const timeout = setTimeout(() => {
            try {
              peer.destroy();
            } catch {
              // ignore
            }
            reject({
              retryable: false,
              error: new Error('Kết nối tới máy chủ P2P bị quá giờ. Hãy thử lại sau vài giây!'),
            });
          }, 12000);

          peer.once('open', () => {
            clearTimeout(timeout);
            this.emitStatus('connected');
            resolve();
          });

          peer.once('error', (err) => {
            clearTimeout(timeout);
            if (err.type === 'unavailable-id' && attempt < MAX_CODE_ATTEMPTS) {
              try {
                peer.destroy();
              } catch {
                // ignore
              }
              reject({ retryable: true, error: err });
              return;
            }
            this.emitStatus('error', err.message);
            reject({
              retryable: false,
              error: new Error(`Không thể mở phòng P2P (${err.type}). Thử lại nhé!`),
            });
          });

          peer.on('connection', (conn) => this.handleIncomingConnection(conn));
        });
        roomCode = candidateCode;
        break;
      } catch (wrapped) {
        const info = wrapped as { retryable?: boolean; error?: unknown };
        if (info?.retryable && attempt < MAX_CODE_ATTEMPTS) {
          continue;
        }
        throw info?.error instanceof Error
          ? info.error
          : new Error('Không thể mở phòng P2P. Thử lại nhé!');
      }
    }

    const cleanProfile = sanitizeProfile(profile, 'Chủ phòng');
    this.roomCode = roomCode;
    if (this.peer) {
      this.attachBrokerRecovery(this.peer);
    }
    this.attachVisibilityRecovery();
    const hostId = `p_${Math.random().toString(36).slice(2, 10)}`;
    this.myPlayerId = hostId;
    this.hostPlayers = [
      {
        id: hostId,
        token: this.playerToken,
        peerId: null,
        name: cleanProfile.name,
        avatarId: cleanProfile.avatarId,
        color: cleanProfile.color,
        isBot: false,
        isHost: true,
        connected: true,
      },
    ];

    this.snapshot = {
      roomCode,
      gameId: resolvedGameId,
      hostId,
      status: 'lobby',
      players: [],
      settings: {
        ...getDefaultSettingsForGame(resolvedGameId),
        ...(isPlainObject(settings) ? settings : {}),
      },
      gameState: null,
      chat: [],
      recentReactions: [],
      updatedAt: Date.now(),
    };

    this.pushSystemChat(
      `💞 Đã mở phòng P2P ${roomCode} (${meta.emoji} ${meta.name})! Gửi link mời cho người yêu để kết nối trực tiếp ngay.`
    );
    this.syncHostSnapshot();

    return {
      roomCode,
      playerId: hostId,
      mode: 'p2p',
      snapshot: structuredClone(this.snapshot),
    };
  }

  private handleIncomingConnection(conn: DataConnection): void {
    this.connections.set(conn.peer, conn);

    conn.on('data', (raw) => {
      try {
        this.handleClientMessage(conn, raw);
      } catch {
        safeConnSend(conn, {
          type: 'ERROR',
          message: 'Gói dữ liệu không hợp lệ.',
        } satisfies P2PHostMessage);
      }
    });

    conn.on('close', () => {
      if (this.connections.get(conn.peer) === conn) {
        this.connections.delete(conn.peer);
      }
      const player = this.hostPlayers.find((p) => p.peerId === conn.peer);
      if (player && this.snapshot) {
        player.connected = false;
        this.syncHostSnapshot();
      }
    });
  }

  private handleClientMessage(conn: DataConnection, raw: unknown): void {
    if (!this.snapshot) return;
    if (!isPlainObject(raw) || typeof raw.type !== 'string') return;
    const msg = raw as unknown as P2PClientMessage;

    if (msg.type === 'PING') {
      const ts = typeof msg.timestamp === 'number' && Number.isFinite(msg.timestamp) ? msg.timestamp : Date.now();
      safeConnSend(conn, { type: 'PONG', timestamp: ts } satisfies P2PHostMessage);
      return;
    }

    if (msg.type === 'JOIN') {
      const cleanToken = sanitizeToken(msg.playerToken);
      if (!cleanToken) {
        safeConnSend(conn, {
          type: 'ERROR',
          message: 'Phiên người chơi không hợp lệ.',
        } satisfies P2PHostMessage);
        return;
      }

      const existing = this.hostPlayers.find((p) => !p.isBot && p.token === cleanToken);
      if (existing) {
        existing.connected = true;
        existing.peerId = conn.peer;
        this.syncHostSnapshot();
        safeConnSend(conn, {
          type: 'WELCOME',
          playerId: existing.id,
          snapshot: this.snapshot,
        } satisfies P2PHostMessage);
        return;
      }

      if (this.snapshot.status !== 'lobby') {
        safeConnSend(conn, {
          type: 'ERROR',
          message: 'Phòng này đang trong trận đấu rồi!',
        } satisfies P2PHostMessage);
        return;
      }
      const maxPlayers = this.getMaxPlayers(this.snapshot.gameId);
      if (this.hostPlayers.length >= maxPlayers) {
        safeConnSend(conn, {
          type: 'ERROR',
          message: `Phòng đã đủ tối đa ${maxPlayers} người.`,
        } satisfies P2PHostMessage);
        return;
      }

      const cleanProfile = sanitizeProfile(msg.profile, `Người chơi ${this.hostPlayers.length + 1}`);
      const newId = `p_${Math.random().toString(36).slice(2, 10)}`;
      const entry: HostPlayerEntry = {
        id: newId,
        token: cleanToken,
        peerId: conn.peer,
        name: cleanProfile.name,
        avatarId: cleanProfile.avatarId,
        color: cleanProfile.color,
        isBot: false,
        isHost: false,
        connected: true,
      };
      this.hostPlayers.push(entry);
      this.pushSystemChat(`💕 ${entry.name} đã vào phòng!`);
      this.syncHostSnapshot();
      safeConnSend(conn, {
        type: 'WELCOME',
        playerId: newId,
        snapshot: this.snapshot,
      } satisfies P2PHostMessage);
      return;
    }

    const senderToken = sanitizeToken((raw as Record<string, unknown>).playerToken);
    if (!senderToken) return;
    const sender = this.hostPlayers.find((p) => !p.isBot && p.token === senderToken);
    if (!sender) return;

    if (msg.type === 'SWITCH_GAME') {
      if (sender.id !== this.snapshot.hostId) {
        safeConnSend(conn, {
          type: 'ERROR',
          message: 'Chỉ chủ phòng mới đổi được trò chơi.',
        } satisfies P2PHostMessage);
        return;
      }
      const res = this.applyHostSwitchGame(msg.gameId);
      if (!res.ok) {
        safeConnSend(conn, {
          type: 'ERROR',
          message: res.error ?? 'Không thể đổi trò chơi.',
        } satisfies P2PHostMessage);
      }
      return;
    }

    if (msg.type === 'GAME_ACTION') {
      if (
        (this.snapshot.status !== 'playing' && this.snapshot.status !== 'finished') ||
        !this.snapshot.gameState
      ) {
        return;
      }
      if (!isPlainObject(msg.action) || typeof msg.action.type !== 'string' || !msg.action.type.trim()) {
        safeConnSend(conn, {
          type: 'ERROR',
          message: 'Hành động không hợp lệ.',
        } satisfies P2PHostMessage);
        return;
      }
      if (msg.action.playerId !== sender.id) return;
      let res: { ok: boolean; state: unknown; error?: string };
      try {
        res = applyGameAction(this.snapshot.gameId, this.snapshot.gameState, msg.action);
      } catch {
        safeConnSend(conn, {
          type: 'ERROR',
          message: 'Hành động không hợp lệ.',
        } satisfies P2PHostMessage);
        return;
      }
      if (!res.ok) {
        safeConnSend(conn, {
          type: 'ERROR',
          message: res.error ?? 'Hành động không hợp lệ.',
        } satisfies P2PHostMessage);
        return;
      }
      this.snapshot.gameState = res.state;
      if (isGameOver(this.snapshot.gameId, res.state)) {
        this.snapshot.status = 'finished';
        this.clearBotTimer();
      } else {
        this.snapshot.status = 'playing';
      }
      this.syncHostSnapshot();
      if (this.snapshot.status === 'playing') {
        this.scheduleBotIfNeeded();
      }
      return;
    }

    if (msg.type === 'CHAT') {
      const clean = sanitizeText(msg.text, MAX_CHAT_LENGTH);
      if (!clean) return;
      const chatMsg: ChatMessage = {
        id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: sender.id,
        senderName: sender.name,
        senderAvatarId: sender.avatarId,
        text: clean,
        timestamp: Date.now(),
      };
      this.snapshot.chat = [...this.snapshot.chat, chatMsg].slice(-80);
      this.syncHostSnapshot();
      return;
    }

    if (msg.type === 'REACTION') {
      if (typeof msg.emoji !== 'string' || !VALID_REACTIONS.has(msg.emoji)) {
        return;
      }
      const evt: ReactionEvent = {
        id: `react_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: sender.id,
        senderName: sender.name,
        emoji: msg.emoji,
        timestamp: Date.now(),
      };
      this.snapshot.recentReactions = [...this.snapshot.recentReactions, evt].slice(-20);
      this.syncHostSnapshot();
      return;
    }

    if (msg.type === 'LEAVE') {
      if (this.snapshot.status === 'lobby') {
        this.hostPlayers = this.hostPlayers.filter((p) => p.id !== sender.id);
        this.pushSystemChat(`${sender.name} đã rời phòng.`);
      } else {
        sender.connected = false;
      }
      this.syncHostSnapshot();
    }
  }

  async joinRoom(rawCode: string, profile: PlayerProfile): Promise<RoomSession> {
    this.leaveRoom();
    this.isLeaving = false;
    this.isHost = false;
    const roomCode = typeof rawCode === 'string' ? normalizeRoomCode(rawCode) : '';
    if (roomCode.length !== 3) {
      throw new Error('Hãy nhập đúng mã phòng 3 chữ số (VD: 428)!');
    }
    const cleanProfile = sanitizeProfile(profile, 'Người chơi');
    this.roomCode = roomCode;
    this.guestProfile = cleanProfile;

    this.emitStatus('connecting', `Đang kết nối vào phòng ${roomCode}...`);

    return new Promise<RoomSession>((resolve, reject) => {
      const peer = new Peer({ config: ICE_CONFIG, debug: 0 });
      this.peer = peer;
      let settled = false;

      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.emitStatus('error', message);
        reject(new Error(message));
      };

      const timeout = setTimeout(() => {
        fail(
          `Không thể kết nối vào phòng ${roomCode}. Hãy đảm bảo chủ phòng vẫn đang mở trang, hoặc thử chuyển sang Wi-Fi / chế độ Server Socket.IO!`
        );
      }, 13000);

      peer.once('error', (err) => {
        if (err.type === 'peer-unavailable') {
          fail(`Không tìm thấy phòng ${roomCode}. Kiểm tra lại mã phòng nhé!`);
        } else {
          fail(`Lỗi kết nối P2P (${err.type}).`);
        }
      });

      peer.once('open', () => {
        this.attachBrokerRecovery(peer);
        this.attachVisibilityRecovery();
        const conn = peer.connect(`${PEER_PREFIX}${roomCode}`, { reliable: true });
        this.hostConn = conn;

        this.bindGuestConnection(
          conn,
          cleanProfile,
          (msg) => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              resolve({
                roomCode: msg.snapshot.roomCode,
                playerId: msg.playerId,
                mode: 'p2p',
                snapshot: msg.snapshot,
              });
            }
          },
          (message) => {
            if (!settled) {
              fail(message);
            }
          }
        );
      });
    });
  }

  async updateSettings(settings: PartialGameSettings): Promise<{ ok: boolean; error?: string }> {
    if (!this.isHost || !this.snapshot) return { ok: false, error: 'Chỉ chủ phòng mới đổi được cài đặt.' };
    if (!isPlainObject(settings)) return { ok: false, error: 'Cài đặt không hợp lệ.' };
    this.snapshot.settings = {
      ...this.snapshot.settings,
      ...settings,
    };
    this.syncHostSnapshot();
    return { ok: true };
  }

  async switchGame(gameId: GameId): Promise<{ ok: boolean; error?: string }> {
    if (this.isHost) {
      return this.applyHostSwitchGame(gameId);
    }
    return { ok: false, error: 'Chỉ chủ phòng mới đổi được trò chơi.' };
  }

  async addBot(): Promise<{ ok: boolean; error?: string }> {
    if (!this.isHost || !this.snapshot) return { ok: false, error: 'Chỉ chủ phòng mới thêm được Bot.' };
    const maxPlayers = this.getMaxPlayers(this.snapshot.gameId);
    if (this.hostPlayers.length >= maxPlayers) {
      return { ok: false, error: `Phòng đã đủ ${maxPlayers} người.` };
    }

    const used = new Set(this.hostPlayers.map((p) => p.avatarId));
    const preset =
      BOT_PRESETS.find((b) => !used.has(b.avatarId)) ??
      BOT_PRESETS[this.hostPlayers.length % BOT_PRESETS.length];
    const avatar = getAvatarById(preset.avatarId);

    this.hostPlayers.push({
      id: `bot_${Math.random().toString(36).slice(2, 8)}`,
      token: `bot_${Date.now()}`,
      peerId: null,
      name: preset.name,
      avatarId: avatar.id,
      color: avatar.color,
      isBot: true,
      isHost: false,
      connected: true,
    });
    this.pushSystemChat(`🤖 ${preset.name} đã vào phòng!`);
    this.syncHostSnapshot();
    return { ok: true };
  }

  async removeBot(botId: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.isHost || !this.snapshot) return { ok: false, error: 'Chỉ chủ phòng mới xóa được Bot.' };
    this.hostPlayers = this.hostPlayers.filter((p) => p.id !== botId || !p.isBot);
    this.syncHostSnapshot();
    return { ok: true };
  }

  async startGame(): Promise<{ ok: boolean; error?: string }> {
    if (!this.isHost || !this.snapshot) return { ok: false, error: 'Chỉ chủ phòng mới bắt đầu được trận.' };
    if (this.snapshot.status === 'playing') {
      return { ok: false, error: 'Trận đấu đang diễn ra rồi!' };
    }
    const engine = getGameEngine(this.snapshot.gameId);
    const meta = getGameMeta(this.snapshot.gameId);
    if (!engine) {
      return { ok: false, error: `Trò chơi ${meta.name} chưa sẵn sàng để bắt đầu.` };
    }
    if (this.hostPlayers.length < engine.minPlayers) {
      return { ok: false, error: `Cần ít nhất ${engine.minPlayers} người chơi (mời người yêu hoặc thêm Bot AI)!` };
    }
    if (this.hostPlayers.length > engine.maxPlayers) {
      return {
        ok: false,
        error: `Trò chơi ${meta.name} hỗ trợ tối đa ${engine.maxPlayers} người chơi.`,
      };
    }

    this.clearBotTimer();
    try {
      this.snapshot.gameState = createGameState(
        this.snapshot.gameId,
        this.hostPlayers.map((p) => ({
          id: p.id,
          name: p.name,
          avatarId: p.avatarId,
          color: p.color,
          isBot: p.isBot,
        })),
        this.snapshot.settings
      );
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể khởi tạo trận đấu.',
      };
    }

    this.snapshot.status = 'playing';
    this.pushSystemChat(`🎉 Trận ${meta.emoji} ${meta.name} chính thức bắt đầu!`);
    this.syncHostSnapshot();
    this.scheduleBotIfNeeded();
    return { ok: true };
  }

  async backToLobby(): Promise<{ ok: boolean; error?: string }> {
    if (!this.isHost || !this.snapshot) return { ok: false, error: 'Chỉ chủ phòng mới tạo lại ván.' };
    this.clearBotTimer();
    this.snapshot.status = 'lobby';
    this.snapshot.gameState = null;
    this.pushSystemChat('🔄 Quay lại sảnh chờ để chuẩn bị ván mới!');
    this.syncHostSnapshot();
    return { ok: true };
  }

  async sendAction(action: AnyGameAction | MonopolyAction): Promise<{ ok: boolean; error?: string }> {
    if (!isPlainObject(action) || typeof action.type !== 'string' || !action.type.trim()) {
      return { ok: false, error: 'Hành động không hợp lệ.' };
    }

    if (this.isHost) {
      if (
        !this.snapshot?.gameState ||
        (this.snapshot.status !== 'playing' && this.snapshot.status !== 'finished')
      ) {
        return { ok: false, error: 'Trận đấu chưa bắt đầu.' };
      }
      let res: { ok: boolean; state: unknown; error?: string };
      try {
        res = applyGameAction(this.snapshot.gameId, this.snapshot.gameState, action);
      } catch {
        return { ok: false, error: 'Hành động không hợp lệ.' };
      }
      if (!res.ok) return { ok: false, error: res.error };
      this.snapshot.gameState = res.state;
      if (isGameOver(this.snapshot.gameId, res.state)) {
        this.snapshot.status = 'finished';
        this.clearBotTimer();
      } else {
        this.snapshot.status = 'playing';
      }
      this.syncHostSnapshot();
      if (this.snapshot.status === 'playing') {
        this.scheduleBotIfNeeded();
      }
      return { ok: true };
    }

    if (!this.hostConn?.open) return { ok: false, error: 'Mất kết nối tới chủ phòng.' };
    safeConnSend(this.hostConn, {
      type: 'GAME_ACTION',
      playerToken: this.playerToken,
      action,
    } satisfies P2PClientMessage);
    return { ok: true };
  }

  async sendChat(text: string): Promise<{ ok: boolean; error?: string }> {
    const clean = sanitizeText(text, MAX_CHAT_LENGTH);
    if (!clean) return { ok: false, error: 'Tin nhắn trống.' };

    if (this.isHost) {
      if (!this.snapshot || !this.myPlayerId) return { ok: false };
      const me = this.hostPlayers.find((p) => p.id === this.myPlayerId);
      if (!me) return { ok: false };
      this.snapshot.chat = [
        ...this.snapshot.chat,
        {
          id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: me.id,
          senderName: me.name,
          senderAvatarId: me.avatarId,
          text: clean,
          timestamp: Date.now(),
        },
      ].slice(-80);
      this.syncHostSnapshot();
      return { ok: true };
    }

    if (!this.hostConn?.open) return { ok: false, error: 'Chưa kết nối.' };
    safeConnSend(this.hostConn, {
      type: 'CHAT',
      playerToken: this.playerToken,
      text: clean,
    } satisfies P2PClientMessage);
    return { ok: true };
  }

  async sendReaction(emoji: ReactionEmoji): Promise<{ ok: boolean; error?: string }> {
    if (typeof emoji !== 'string' || !VALID_REACTIONS.has(emoji)) {
      return { ok: false, error: 'Biểu cảm không hợp lệ.' };
    }

    if (this.isHost) {
      if (!this.snapshot || !this.myPlayerId) return { ok: false };
      const me = this.hostPlayers.find((p) => p.id === this.myPlayerId);
      if (!me) return { ok: false };
      this.snapshot.recentReactions = [
        ...this.snapshot.recentReactions,
        {
          id: `react_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: me.id,
          senderName: me.name,
          emoji,
          timestamp: Date.now(),
        },
      ].slice(-20);
      this.syncHostSnapshot();
      return { ok: true };
    }

    if (!this.hostConn?.open) return { ok: false };
    safeConnSend(this.hostConn, {
      type: 'REACTION',
      playerToken: this.playerToken,
      emoji,
    } satisfies P2PClientMessage);
    return { ok: true };
  }

  leaveRoom(): void {
    this.isLeaving = true;
    this.clearBotTimer();
    this.clearRecoveryTimers();
    this.detachVisibilityRecovery();
    this.flushHostSnapshotPersistence();
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (!this.isHost && this.hostConn?.open) {
      safeConnSend(this.hostConn, {
        type: 'LEAVE',
        playerToken: this.playerToken,
      } satisfies P2PClientMessage);
    }
    try {
      this.hostConn?.close();
    } catch {
      // ignore
    }
    this.hostConn = null;
    for (const conn of this.connections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.peer = null;
    this.roomCode = null;
    this.guestProfile = null;
    this.snapshot = null;
    this.hostPlayers = [];
    this.myPlayerId = null;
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
