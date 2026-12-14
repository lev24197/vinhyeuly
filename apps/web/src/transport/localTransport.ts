import {
  BOT_PRESETS,
  DEFAULT_MONOPOLY_SETTINGS,
  applyMonopolyAction,
  createInitialMonopolyState,
  generateRoomCode,
  getAvatarById,
  getNextBotAction,
  type ChatMessage,
  type MonopolyAction,
  type MonopolySettings,
  type PlayerProfile,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
} from '@couple-games/shared';
import type { ConnectionStatus, GameTransport, RoomSession } from './types';

export class LocalTransport implements GameTransport {
  readonly mode = 'local' as const;
  private snapshot: RoomSnapshot | null = null;
  private snapshotListeners = new Set<(snapshot: RoomSnapshot) => void>();
  private statusListeners = new Set<(status: ConnectionStatus, message?: string) => void>();
  private botTimer: ReturnType<typeof setTimeout> | null = null;

  private emitSnapshot(): void {
    if (!this.snapshot) return;
    this.snapshot = { ...this.snapshot, updatedAt: Date.now() };
    const clone = structuredClone(this.snapshot);
    for (const cb of this.snapshotListeners) cb(clone);
  }

  private emitStatus(status: ConnectionStatus, message?: string): void {
    for (const cb of this.statusListeners) cb(status, message);
  }

  private clearBotTimer(): void {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
  }

  private scheduleBotIfNeeded(): void {
    this.clearBotTimer();
    if (!this.snapshot || this.snapshot.status !== 'playing' || !this.snapshot.gameState) return;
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
        this.emitSnapshot();
        this.scheduleBotIfNeeded();
      }
    }, 700);
  }

  async createRoom(
    profile: PlayerProfile,
    settings?: Partial<MonopolySettings>
  ): Promise<RoomSession> {
    this.clearBotTimer();
    const roomCode = generateRoomCode();
    const avatar = getAvatarById(profile.avatarId);
    const hostId = `local_${Math.random().toString(36).slice(2, 8)}`;

    this.snapshot = {
      roomCode,
      gameId: 'monopoly',
      hostId,
      status: 'lobby',
      players: [
        {
          id: hostId,
          name: profile.name.trim() || 'Người chơi 1',
          avatarId: avatar.id,
          color: profile.color || avatar.color,
          isBot: false,
          isHost: true,
          connected: true,
        },
      ],
      settings: { ...DEFAULT_MONOPOLY_SETTINGS, ...settings },
      gameState: null,
      chat: [
        {
          id: `sys_${Date.now()}`,
          senderId: 'system',
          senderName: 'Hệ thống',
          senderAvatarId: 'bear',
          text: 'Chế độ chơi trên 1 máy / Đấu với Bot AI. Thêm người chơi thứ 2 hoặc Bot rồi nhấn Bắt đầu nhé!',
          timestamp: Date.now(),
          system: true,
        },
      ],
      recentReactions: [],
      updatedAt: Date.now(),
    };

    this.emitStatus('connected');
    this.emitSnapshot();
    return {
      roomCode,
      playerId: hostId,
      mode: 'local',
      snapshot: structuredClone(this.snapshot),
    };
  }

  async joinRoom(): Promise<RoomSession> {
    throw new Error('Chế độ chơi 1 máy không cần vào phòng từ xa.');
  }

  async addLocalHuman(profile: PlayerProfile): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    if (this.snapshot.players.length >= 4) return { ok: false, error: 'Phòng đã đủ 4 người.' };

    const avatar = getAvatarById(profile.avatarId);
    const id = `local_${Math.random().toString(36).slice(2, 8)}`;
    this.snapshot.players.push({
      id,
      name: profile.name.trim() || `Người thương`,
      avatarId: avatar.id,
      color: profile.color || avatar.color,
      isBot: false,
      isHost: false,
      connected: true,
    });
    this.emitSnapshot();
    return { ok: true };
  }

  async updateSettings(settings: Partial<MonopolySettings>): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    this.snapshot.settings = { ...this.snapshot.settings, ...settings };
    this.emitSnapshot();
    return { ok: true };
  }

  async addBot(): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    if (this.snapshot.players.length >= 4) return { ok: false, error: 'Phòng đã đủ 4 người.' };

    const used = new Set(this.snapshot.players.map((p) => p.avatarId));
    const preset =
      BOT_PRESETS.find((b) => !used.has(b.avatarId)) ??
      BOT_PRESETS[this.snapshot.players.length % BOT_PRESETS.length];
    const avatar = getAvatarById(preset.avatarId);

    this.snapshot.players.push({
      id: `bot_${Math.random().toString(36).slice(2, 8)}`,
      name: preset.name,
      avatarId: avatar.id,
      color: avatar.color,
      isBot: true,
      isHost: false,
      connected: true,
    });
    this.emitSnapshot();
    return { ok: true };
  }

  async removeBot(botId: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    this.snapshot.players = this.snapshot.players.filter((p) => p.id !== botId || p.isHost);
    this.emitSnapshot();
    return { ok: true };
  }

  async startGame(): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    if (this.snapshot.players.length < 2) {
      return { ok: false, error: 'Hãy thêm người yêu (chơi chung máy) hoặc ít nhất 1 Bot AI!' };
    }
    this.snapshot.gameState = createInitialMonopolyState(
      this.snapshot.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      })),
      this.snapshot.settings
    );
    this.snapshot.status = 'playing';
    this.emitSnapshot();
    this.scheduleBotIfNeeded();
    return { ok: true };
  }

  async backToLobby(): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    this.clearBotTimer();
    this.snapshot.status = 'lobby';
    this.snapshot.gameState = null;
    this.emitSnapshot();
    return { ok: true };
  }

  async sendAction(action: MonopolyAction): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot || !this.snapshot.gameState) {
      return { ok: false, error: 'Trận đấu chưa bắt đầu.' };
    }
    const res = applyMonopolyAction(this.snapshot.gameState, action);
    if (!res.ok) return { ok: false, error: res.error };

    this.snapshot.gameState = res.state;
    if (res.state.phase === 'game_over') {
      this.snapshot.status = 'finished';
      this.clearBotTimer();
    }
    this.emitSnapshot();
    this.scheduleBotIfNeeded();
    return { ok: true };
  }

  async sendChat(text: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    const sender = this.snapshot.players[0];
    const clean = text.trim().slice(0, 240);
    if (!clean) return { ok: false };
    const msg: ChatMessage = {
      id: `chat_${Date.now()}`,
      senderId: sender.id,
      senderName: sender.name,
      senderAvatarId: sender.avatarId,
      text: clean,
      timestamp: Date.now(),
    };
    this.snapshot.chat = [...this.snapshot.chat, msg].slice(-80);
    this.emitSnapshot();
    return { ok: true };
  }

  async sendReaction(emoji: ReactionEmoji): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    const sender = this.snapshot.players[0];
    const evt: ReactionEvent = {
      id: `react_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: sender.id,
      senderName: sender.name,
      emoji,
      timestamp: Date.now(),
    };
    this.snapshot.recentReactions = [...this.snapshot.recentReactions, evt].slice(-20);
    this.emitSnapshot();
    return { ok: true };
  }

  leaveRoom(): void {
    this.clearBotTimer();
    this.snapshot = null;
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
