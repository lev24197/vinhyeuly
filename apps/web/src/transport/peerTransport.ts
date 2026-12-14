import Peer, { type DataConnection } from 'peerjs';
import {
  BOT_PRESETS,
  DEFAULT_MONOPOLY_SETTINGS,
  applyMonopolyAction,
  createInitialMonopolyState,
  generateRoomCode,
  getAvatarById,
  getNextBotAction,
  normalizeRoomCode,
  type ChatMessage,
  type MonopolyAction,
  type MonopolySettings,
  type P2PClientMessage,
  type P2PHostMessage,
  type PlayerProfile,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomPlayer,
  type RoomSnapshot,
} from '@couple-games/shared';
import type { ConnectionStatus, GameTransport, RoomSession } from './types';

const PEER_PREFIX = 'gg2d-v1-';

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

  // Guest-only state
  private hostConn: DataConnection | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  private snapshotListeners = new Set<(snapshot: RoomSnapshot) => void>();
  private statusListeners = new Set<(status: ConnectionStatus, message?: string) => void>();

  constructor(playerToken: string) {
    this.playerToken = playerToken;
  }

  private emitStatus(status: ConnectionStatus, message?: string): void {
    for (const cb of this.statusListeners) cb(status, message);
  }

  private emitSnapshotLocal(snapshot: RoomSnapshot): void {
    const clone = structuredClone(snapshot);
    for (const cb of this.snapshotListeners) cb(clone);
  }

  private syncHostSnapshot(): void {
    if (!this.snapshot) return;
    this.snapshot = {
      ...this.snapshot,
      players: this.hostPlayers.map(({ token: _t, peerId: _p, ...pub }) => pub),
      updatedAt: Date.now(),
    };

    try {
      localStorage.setItem(
        `gg2d_p2p_host_${this.snapshot.roomCode}`,
        JSON.stringify({ snapshot: this.snapshot, updatedAt: Date.now() })
      );
    } catch {
      // Ignore storage quota errors
    }

    const msg: P2PHostMessage = { type: 'SNAPSHOT', snapshot: this.snapshot };
    for (const conn of this.connections.values()) {
      if (conn.open) {
        conn.send(msg);
      }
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

  private scheduleBotIfNeeded(): void {
    this.clearBotTimer();
    if (!this.isHost || !this.snapshot || this.snapshot.status !== 'playing' || !this.snapshot.gameState) {
      return;
    }
    if (!getNextBotAction(this.snapshot.gameState)) return;

    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (!this.snapshot || this.snapshot.status !== 'playing' || !this.snapshot.gameState) return;
      const action = getNextBotAction(this.snapshot.gameState);
      if (!action) return;
      const res = applyMonopolyAction(this.snapshot.gameState, action);
      if (res.ok) {
        this.snapshot.gameState = res.state;
        if (res.state.phase === 'game_over') {
          this.snapshot.status = 'finished';
        }
        this.syncHostSnapshot();
        this.scheduleBotIfNeeded();
      }
    }, 750);
  }

  async createRoom(
    profile: PlayerProfile,
    settings?: Partial<MonopolySettings>
  ): Promise<RoomSession> {
    this.leaveRoom();
    this.isHost = true;
    const roomCode = generateRoomCode();
    const peerId = `${PEER_PREFIX}${roomCode}`;
    this.emitStatus('connecting', 'Đang mở phòng Online P2P...');

    await new Promise<void>((resolve, reject) => {
      const peer = new Peer(peerId, { config: ICE_CONFIG, debug: 0 });
      this.peer = peer;

      const timeout = setTimeout(() => {
        peer.destroy();
        reject(new Error('Kết nối tới máy chủ P2P bị quá giờ. Hãy thử lại sau vài giây!'));
      }, 12000);

      peer.once('open', () => {
        clearTimeout(timeout);
        this.emitStatus('connected');
        resolve();
      });

      peer.once('error', (err) => {
        clearTimeout(timeout);
        this.emitStatus('error', err.message);
        reject(new Error(`Không thể mở phòng P2P (${err.type}). Thử lại nhé!`));
      });

      peer.on('connection', (conn) => this.handleIncomingConnection(conn));
    });

    const avatar = getAvatarById(profile.avatarId);
    const hostId = `p_${Math.random().toString(36).slice(2, 10)}`;
    this.myPlayerId = hostId;
    this.hostPlayers = [
      {
        id: hostId,
        token: this.playerToken,
        peerId: null,
        name: profile.name.trim().slice(0, 24) || 'Chủ phòng',
        avatarId: avatar.id,
        color: profile.color || avatar.color,
        isBot: false,
        isHost: true,
        connected: true,
      },
    ];

    this.snapshot = {
      roomCode,
      gameId: 'monopoly',
      hostId,
      status: 'lobby',
      players: [],
      settings: { ...DEFAULT_MONOPOLY_SETTINGS, ...settings },
      gameState: null,
      chat: [],
      recentReactions: [],
      updatedAt: Date.now(),
    };

    this.pushSystemChat(
      `💞 Đã mở phòng P2P ${roomCode}! Gửi link mời cho người yêu để kết nối trực tiếp ngay.`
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
      const msg = raw as P2PClientMessage;
      this.handleClientMessage(conn, msg);
    });

    conn.on('close', () => {
      this.connections.delete(conn.peer);
      const player = this.hostPlayers.find((p) => p.peerId === conn.peer);
      if (player && this.snapshot) {
        player.connected = false;
        this.syncHostSnapshot();
      }
    });
  }

  private handleClientMessage(conn: DataConnection, msg: P2PClientMessage): void {
    if (!this.snapshot) return;

    if (msg.type === 'PING') {
      conn.send({ type: 'PONG', timestamp: msg.timestamp } satisfies P2PHostMessage);
      return;
    }

    if (msg.type === 'JOIN') {
      const existing = this.hostPlayers.find((p) => !p.isBot && p.token === msg.playerToken);
      if (existing) {
        existing.connected = true;
        existing.peerId = conn.peer;
        this.syncHostSnapshot();
        conn.send({
          type: 'WELCOME',
          playerId: existing.id,
          snapshot: this.snapshot,
        } satisfies P2PHostMessage);
        return;
      }

      if (this.snapshot.status !== 'lobby') {
        conn.send({ type: 'ERROR', message: 'Phòng này đang trong trận đấu rồi!' } satisfies P2PHostMessage);
        return;
      }
      if (this.hostPlayers.length >= 4) {
        conn.send({ type: 'ERROR', message: 'Phòng đã đủ tối đa 4 người.' } satisfies P2PHostMessage);
        return;
      }

      const avatar = getAvatarById(msg.profile.avatarId);
      const newId = `p_${Math.random().toString(36).slice(2, 10)}`;
      const entry: HostPlayerEntry = {
        id: newId,
        token: msg.playerToken,
        peerId: conn.peer,
        name: msg.profile.name.trim().slice(0, 24) || `Người chơi ${this.hostPlayers.length + 1}`,
        avatarId: avatar.id,
        color: msg.profile.color || avatar.color,
        isBot: false,
        isHost: false,
        connected: true,
      };
      this.hostPlayers.push(entry);
      this.pushSystemChat(`💕 ${entry.name} đã vào phòng!`);
      this.syncHostSnapshot();
      conn.send({
        type: 'WELCOME',
        playerId: newId,
        snapshot: this.snapshot,
      } satisfies P2PHostMessage);
      return;
    }

    const sender = this.hostPlayers.find((p) => p.token === msg.playerToken);
    if (!sender) return;

    if (msg.type === 'GAME_ACTION') {
      if (this.snapshot.status !== 'playing' || !this.snapshot.gameState) return;
      if (msg.action.playerId !== sender.id) return;
      const res = applyMonopolyAction(this.snapshot.gameState, msg.action);
      if (!res.ok) {
        conn.send({ type: 'ERROR', message: res.error ?? 'Hành động không hợp lệ.' } satisfies P2PHostMessage);
        return;
      }
      this.snapshot.gameState = res.state;
      if (res.state.phase === 'game_over') {
        this.snapshot.status = 'finished';
        this.clearBotTimer();
      }
      this.syncHostSnapshot();
      this.scheduleBotIfNeeded();
      return;
    }

    if (msg.type === 'CHAT') {
      const clean = msg.text.trim().slice(0, 240);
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
    this.isHost = false;
    const roomCode = normalizeRoomCode(rawCode);
    if (!roomCode) throw new Error('Mã phòng không hợp lệ.');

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
        const conn = peer.connect(`${PEER_PREFIX}${roomCode}`, { reliable: true });
        this.hostConn = conn;

        conn.once('open', () => {
          conn.send({
            type: 'JOIN',
            playerToken: this.playerToken,
            profile,
          } satisfies P2PClientMessage);

          this.heartbeatTimer = setInterval(() => {
            if (conn.open) {
              conn.send({ type: 'PING', timestamp: Date.now() } satisfies P2PClientMessage);
            }
          }, 8000);
        });

        conn.on('data', (raw) => {
          const msg = raw as P2PHostMessage;
          if (msg.type === 'WELCOME') {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              this.myPlayerId = msg.playerId;
              this.snapshot = msg.snapshot;
              this.emitStatus('connected');
              this.emitSnapshotLocal(msg.snapshot);
              resolve({
                roomCode: msg.snapshot.roomCode,
                playerId: msg.playerId,
                mode: 'p2p',
                snapshot: msg.snapshot,
              });
            }
          } else if (msg.type === 'SNAPSHOT') {
            this.snapshot = msg.snapshot;
            this.emitSnapshotLocal(msg.snapshot);
          } else if (msg.type === 'ERROR') {
            if (!settled) {
              fail(msg.message);
            }
          }
        });

        conn.on('close', () => {
          if (settled) {
            this.emitStatus('reconnecting', 'Chủ phòng đã tạm ngắt kết nối.');
          }
        });
      });
    });
  }

  async updateSettings(settings: Partial<MonopolySettings>): Promise<{ ok: boolean; error?: string }> {
    if (!this.isHost || !this.snapshot) return { ok: false, error: 'Chỉ chủ phòng mới đổi được cài đặt.' };
    this.snapshot.settings = { ...this.snapshot.settings, ...settings };
    this.syncHostSnapshot();
    return { ok: true };
  }

  async addBot(): Promise<{ ok: boolean; error?: string }> {
    if (!this.isHost || !this.snapshot) return { ok: false, error: 'Chỉ chủ phòng mới thêm được Bot.' };
    if (this.hostPlayers.length >= 4) return { ok: false, error: 'Phòng đã đủ 4 người.' };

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
    if (this.hostPlayers.length < 2) {
      return { ok: false, error: 'Cần ít nhất 2 người chơi (mời người yêu hoặc thêm Bot AI)!' };
    }

    this.snapshot.gameState = createInitialMonopolyState(
      this.hostPlayers.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      this.snapshot.settings
    );
    this.snapshot.status = 'playing';
    this.pushSystemChat('🎉 Hành Trình Yêu Thương chính thức bắt đầu!');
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

  async sendAction(action: MonopolyAction): Promise<{ ok: boolean; error?: string }> {
    if (this.isHost) {
      if (!this.snapshot?.gameState) return { ok: false, error: 'Trận đấu chưa bắt đầu.' };
      const res = applyMonopolyAction(this.snapshot.gameState, action);
      if (!res.ok) return { ok: false, error: res.error };
      this.snapshot.gameState = res.state;
      if (res.state.phase === 'game_over') {
        this.snapshot.status = 'finished';
        this.clearBotTimer();
      }
      this.syncHostSnapshot();
      this.scheduleBotIfNeeded();
      return { ok: true };
    }

    if (!this.hostConn?.open) return { ok: false, error: 'Mất kết nối tới chủ phòng.' };
    this.hostConn.send({
      type: 'GAME_ACTION',
      playerToken: this.playerToken,
      action,
    } satisfies P2PClientMessage);
    return { ok: true };
  }

  async sendChat(text: string): Promise<{ ok: boolean; error?: string }> {
    const clean = text.trim().slice(0, 240);
    if (!clean) return { ok: false };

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
    this.hostConn.send({
      type: 'CHAT',
      playerToken: this.playerToken,
      text: clean,
    } satisfies P2PClientMessage);
    return { ok: true };
  }

  async sendReaction(emoji: ReactionEmoji): Promise<{ ok: boolean; error?: string }> {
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
    this.hostConn.send({
      type: 'REACTION',
      playerToken: this.playerToken,
      emoji,
    } satisfies P2PClientMessage);
    return { ok: true };
  }

  leaveRoom(): void {
    this.clearBotTimer();
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (!this.isHost && this.hostConn?.open) {
      this.hostConn.send({ type: 'LEAVE', playerToken: this.playerToken } satisfies P2PClientMessage);
    }
    this.hostConn?.close();
    this.hostConn = null;
    for (const conn of this.connections.values()) conn.close();
    this.connections.clear();
    this.peer?.destroy();
    this.peer = null;
    this.snapshot = null;
    this.hostPlayers = [];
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
