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
  type AnyGameAction,
  type BotDifficulty,
  type ChatMessage,
  type GameId,
  type MonopolyAction,
  type PartialGameSettings,
  type PlayerProfile,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
} from '@couple-games/shared';
import type { ConnectionStatus, GameTransport, RoomSession } from './types';
import { getBotDelayMs } from '../utils/gamePace';

const MAX_CHAT_LENGTH = 300;
const VALID_REACTIONS = new Set<string>(REACTION_EMOJIS);
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_CHARS_RE, '').trim().slice(0, maxLen);
}

export class LocalTransport implements GameTransport {
  readonly mode = 'local' as const;
  private snapshot: RoomSnapshot | null = null;
  private snapshotListeners = new Set<(snapshot: RoomSnapshot) => void>();
  private statusListeners = new Set<(status: ConnectionStatus, message?: string) => void>();
  private botTimer: ReturnType<typeof setTimeout> | null = null;

  getActiveTimerCount(): number {
    return this.botTimer ? 1 : 0;
  }

  private getMaxPlayers(gameId: GameId): number {
    return getGameEngine(gameId)?.maxPlayers ?? getGameMeta(gameId).maxPlayers ?? 4;
  }

  private emitSnapshot(): void {
    if (!this.snapshot) return;
    this.snapshot = { ...this.snapshot, updatedAt: Date.now() };
    const clone = structuredClone(this.snapshot);
    for (const cb of this.snapshotListeners) cb(clone);
  }

  private emitStatus(status: ConnectionStatus, message?: string): void {
    for (const cb of this.statusListeners) cb(status, message);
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
    if (!this.snapshot || this.snapshot.status !== 'playing' || !this.snapshot.gameState) return;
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
          this.emitSnapshot();
          if (this.snapshot.status === 'playing') {
            this.scheduleBotIfNeeded();
          }
        }
      } catch {
        // Never allow a bot timer exception to crash the local match
      }
    }, delayMs);
  }

  async createRoom(
    profile: PlayerProfile,
    settings?: PartialGameSettings,
    gameId?: GameId
  ): Promise<RoomSession> {
    this.clearBotTimer();
    const resolvedGameId: GameId = isGameId(gameId) ? gameId : 'monopoly';
    const meta = getGameMeta(resolvedGameId);
    const roomCode = generateRoomCode();
    const safeProfile = isPlainObject(profile) ? profile : ({} as Partial<PlayerProfile>);
    const avatar = getAvatarById(typeof safeProfile.avatarId === 'string' ? safeProfile.avatarId : '');
    const hostId = `local_${Math.random().toString(36).slice(2, 8)}`;

    this.snapshot = {
      roomCode,
      gameId: resolvedGameId,
      hostId,
      status: 'lobby',
      players: [
        {
          id: hostId,
          name: sanitizeText(safeProfile.name, 24) || 'Người chơi 1',
          avatarId: avatar.id,
          color: typeof safeProfile.color === 'string' && safeProfile.color.trim() ? safeProfile.color : avatar.color,
          isBot: false,
          isHost: true,
          connected: true,
        },
      ],
      settings: {
        ...getDefaultSettingsForGame(resolvedGameId),
        ...(isPlainObject(settings) ? settings : {}),
      },
      gameState: null,
      chat: [
        {
          id: `sys_${Date.now()}`,
          senderId: 'system',
          senderName: 'Hệ thống',
          senderAvatarId: 'bear',
          text: `Chế độ chơi 1 máy / Bot AI (${meta.emoji} ${meta.name}). Thêm người chơi thứ 2 hoặc Bot rồi nhấn Bắt đầu nhé!`,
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
    const maxPlayers = this.getMaxPlayers(this.snapshot.gameId);
    if (this.snapshot.players.length >= maxPlayers) {
      return { ok: false, error: `Phòng đã đủ ${maxPlayers} người.` };
    }

    const safeProfile = isPlainObject(profile) ? profile : ({} as Partial<PlayerProfile>);
    const avatar = getAvatarById(typeof safeProfile.avatarId === 'string' ? safeProfile.avatarId : '');
    const id = `local_${Math.random().toString(36).slice(2, 8)}`;
    this.snapshot.players.push({
      id,
      name: sanitizeText(safeProfile.name, 24) || 'Người thương',
      avatarId: avatar.id,
      color: typeof safeProfile.color === 'string' && safeProfile.color.trim() ? safeProfile.color : avatar.color,
      isBot: false,
      isHost: false,
      connected: true,
    });
    this.emitSnapshot();
    return { ok: true };
  }

  async updateSettings(settings: PartialGameSettings): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    if (!isPlainObject(settings)) return { ok: false, error: 'Cài đặt không hợp lệ.' };
    this.snapshot.settings = {
      ...this.snapshot.settings,
      ...settings,
    };
    this.emitSnapshot();
    return { ok: true };
  }

  async switchGame(gameId: GameId): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    if (!isGameId(gameId)) return { ok: false, error: 'Trò chơi không hợp lệ.' };
    if (this.snapshot.status !== 'lobby' && this.snapshot.status !== 'finished') {
      return { ok: false, error: 'Chỉ đổi trò chơi khi đang ở sảnh chờ hoặc sau khi kết thúc trận.' };
    }

    const preservedDifficulty = this.snapshot.settings?.botDifficulty as BotDifficulty | undefined;
    const preservedUiLayouts = this.snapshot.settings?.uiLayouts;
    this.clearBotTimer();
    this.snapshot.gameId = gameId;
    this.snapshot.status = 'lobby';
    this.snapshot.gameState = null;

    // Auto-trim excess Bots (never human players) when switching from 4p -> 2p games
    const newMaxPlayers = this.getMaxPlayers(gameId);
    if (this.snapshot.players.length > newMaxPlayers) {
      for (
        let i = this.snapshot.players.length - 1;
        i >= 0 && this.snapshot.players.length > newMaxPlayers;
        i--
      ) {
        if (this.snapshot.players[i].isBot) {
          this.snapshot.players.splice(i, 1);
        }
      }
    }

    this.snapshot.settings = {
      ...getDefaultSettingsForGame(gameId),
      ...(preservedDifficulty ? { botDifficulty: preservedDifficulty } : {}),
      ...(preservedUiLayouts ? { uiLayouts: preservedUiLayouts } : {}),
    };

    const meta = getGameMeta(gameId);
    this.pushSystemChat(`🎮 Đã chuyển sang trò chơi ${meta.emoji} ${meta.name}!`);
    this.emitSnapshot();
    return { ok: true };
  }

  async addBot(): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    const maxPlayers = this.getMaxPlayers(this.snapshot.gameId);
    if (this.snapshot.players.length >= maxPlayers) {
      return { ok: false, error: `Phòng đã đủ ${maxPlayers} người.` };
    }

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
    if (this.snapshot.status === 'playing') {
      return { ok: false, error: 'Trận đấu đang diễn ra rồi!' };
    }
    const engine = getGameEngine(this.snapshot.gameId);
    const meta = getGameMeta(this.snapshot.gameId);
    if (!engine) {
      return { ok: false, error: `Trò chơi ${meta.name} chưa sẵn sàng để bắt đầu.` };
    }
    if (this.snapshot.players.length < engine.minPlayers) {
      return { ok: false, error: 'Hãy thêm người yêu (chơi chung máy) hoặc ít nhất 1 Bot AI!' };
    }
    if (this.snapshot.players.length > engine.maxPlayers) {
      return {
        ok: false,
        error: `Trò chơi ${meta.name} hỗ trợ tối đa ${engine.maxPlayers} người chơi.`,
      };
    }

    this.clearBotTimer();
    try {
      this.snapshot.gameState = createGameState(
        this.snapshot.gameId,
        this.snapshot.players.map((p) => ({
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

  async sendAction(action: AnyGameAction | MonopolyAction): Promise<{ ok: boolean; error?: string }> {
    if (
      !this.snapshot ||
      !this.snapshot.gameState ||
      (this.snapshot.status !== 'playing' && this.snapshot.status !== 'finished')
    ) {
      return { ok: false, error: 'Trận đấu chưa bắt đầu.' };
    }
    if (!isPlainObject(action) || typeof action.type !== 'string' || !action.type.trim()) {
      return { ok: false, error: 'Hành động không hợp lệ.' };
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
    this.emitSnapshot();
    if (this.snapshot.status === 'playing') {
      this.scheduleBotIfNeeded();
    }
    return { ok: true };
  }

  async sendChat(text: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.snapshot) return { ok: false, error: 'Chưa có phòng.' };
    const sender = this.snapshot.players[0];
    if (!sender) return { ok: false, error: 'Không tìm thấy người chơi.' };
    const clean = sanitizeText(text, MAX_CHAT_LENGTH);
    if (!clean) return { ok: false, error: 'Tin nhắn trống.' };
    const msg: ChatMessage = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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
    if (typeof emoji !== 'string' || !VALID_REACTIONS.has(emoji)) {
      return { ok: false, error: 'Biểu cảm không hợp lệ.' };
    }
    const sender = this.snapshot.players[0];
    if (!sender) return { ok: false, error: 'Không tìm thấy người chơi.' };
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
