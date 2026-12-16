import {
  BOT_PRESETS,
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
  type PartialGameSettings,
  type PlayerProfile,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomPlayer,
  type RoomSettings,
  type RoomSnapshot,
} from '@couple-games/shared';

interface InternalPlayer extends RoomPlayer {
  token: string;
  socketId: string | null;
}

interface InternalRoom {
  roomCode: string;
  gameId: GameId;
  hostId: string;
  status: 'lobby' | 'playing' | 'finished';
  players: InternalPlayer[];
  settings: RoomSettings;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  gameState: any | null;
  chat: ChatMessage[];
  recentReactions: ReactionEvent[];
  updatedAt: number;
  botTimer: ReturnType<typeof setTimeout> | null;
}

const DRAMATIC_BOT_PHASES = new Set([
  'war',
  'round_reveal',
  'showdown',
  'rolling',
  'revealing',
  'spinning',
]);

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, { roomCode: string; playerId: string }>();
  private customBotDelayMs: number | undefined;
  private botDelayMs: number;
  private onRoomUpdated?: (roomCode: string, snapshot: RoomSnapshot) => void;

  constructor(options?: {
    botDelayMs?: number;
    onRoomUpdated?: (roomCode: string, snapshot: RoomSnapshot) => void;
  }) {
    this.customBotDelayMs = options?.botDelayMs;
    this.botDelayMs = options?.botDelayMs ?? 1500;
    this.onRoomUpdated = options?.onRoomUpdated;
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  private getMaxPlayers(gameId: GameId): number {
    return getGameEngine(gameId)?.maxPlayers ?? getGameMeta(gameId).maxPlayers ?? 4;
  }

  private toSnapshot(room: InternalRoom): RoomSnapshot {
    return {
      roomCode: room.roomCode,
      gameId: room.gameId,
      hostId: room.hostId,
      status: room.status,
      players: room.players.map(({ token: _t, socketId: _s, ...pub }) => pub),
      settings: room.settings,
      gameState: room.gameState,
      chat: room.chat,
      recentReactions: room.recentReactions,
      updatedAt: room.updatedAt,
    };
  }

  private pushSystemChat(room: InternalRoom, text: string): void {
    const msg: ChatMessage = {
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderId: 'system',
      senderName: 'Hệ thống',
      senderAvatarId: 'bear',
      text,
      timestamp: Date.now(),
      system: true,
    };
    room.chat = [...room.chat, msg].slice(-80);
  }

  private emitUpdate(room: InternalRoom): void {
    room.updatedAt = Date.now();
    this.onRoomUpdated?.(room.roomCode, this.toSnapshot(room));
  }

  private clearBotTimer(room: InternalRoom): void {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
  }

  private resolveBotDelayMs(room: InternalRoom): number {
    if (typeof this.customBotDelayMs === 'number') {
      return this.customBotDelayMs;
    }
    const pace = room.settings?.gamePace;
    let base = this.botDelayMs;
    if (pace === 'relaxed') base = 2300;
    else if (pace === 'fast') base = 850;
    else if (pace === 'normal') base = 1500;

    const diff = room.settings?.botDifficulty;
    const diffMult = diff === 'easy' ? 1.25 : diff === 'hard' ? 0.85 : 1;
    const tunedBase = Math.max(400, Math.round(base * diffMult));

    const phase =
      room.gameState && typeof room.gameState === 'object'
        ? (room.gameState as { phase?: unknown }).phase
        : null;
    if (
      room.gameId === 'memory' ||
      (typeof phase === 'string' && DRAMATIC_BOT_PHASES.has(phase))
    ) {
      return tunedBase + 450;
    }
    return tunedBase;
  }

  private scheduleBotIfNeeded(room: InternalRoom): void {
    this.clearBotTimer(room);
    if (room.status !== 'playing' || !room.gameState) return;
    if (!hasPendingBotTurn(room.gameId, room.gameState)) return;

    const delayMs = this.resolveBotDelayMs(room);
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      if (room.status !== 'playing' || !room.gameState) return;
      const action = getGameBotAction(room.gameId, room.gameState);
      if (!action) return;
      const res = applyGameAction(room.gameId, room.gameState, action);
      if (res.ok) {
        room.gameState = res.state;
        if (isGameOver(room.gameId, room.gameState)) {
          room.status = 'finished';
        }
        this.emitUpdate(room);
        if (room.status === 'playing') {
          this.scheduleBotIfNeeded(room);
        }
      }
    }, delayMs);
  }

  createRoom(
    socketId: string,
    playerToken: string,
    profile: PlayerProfile,
    partialSettings?: PartialGameSettings,
    gameId?: GameId
  ): { playerId: string; snapshot: RoomSnapshot } {
    this.leaveBySocket(socketId);

    const resolvedGameId: GameId = isGameId(gameId) ? gameId : 'monopoly';
    const meta = getGameMeta(resolvedGameId);

    let code = generateRoomCode();
    let attempts = 0;
    while (this.rooms.has(code) && attempts < 1000) {
      code = generateRoomCode();
      attempts++;
    }
    if (this.rooms.has(code)) {
      let found: string | null = null;
      for (let i = 0; i < 1000; i++) {
        const candidate = String(i).padStart(3, '0');
        if (!this.rooms.has(candidate)) {
          found = candidate;
          break;
        }
      }
      if (!found) {
        throw new Error('Hiện tại tất cả 1000 mã phòng đang bận, vui lòng thử lại sau ít phút!');
      }
      code = found;
    }

    const avatar = getAvatarById(profile.avatarId);
    const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
    const hostPlayer: InternalPlayer = {
      id: playerId,
      token: playerToken,
      socketId,
      name: profile.name.trim().slice(0, 24) || 'Người chơi 1',
      avatarId: avatar.id,
      color: profile.color || avatar.color,
      isBot: false,
      isHost: true,
      connected: true,
    };

    const room: InternalRoom = {
      roomCode: code,
      gameId: resolvedGameId,
      hostId: playerId,
      status: 'lobby',
      players: [hostPlayer],
      settings: {
        ...getDefaultSettingsForGame(resolvedGameId),
        ...(partialSettings as Record<string, unknown> | undefined),
      },
      gameState: null,
      chat: [],
      recentReactions: [],
      updatedAt: Date.now(),
      botTimer: null,
    };

    this.pushSystemChat(
      room,
      `${hostPlayer.name} đã tạo phòng ${code} (${meta.emoji} ${meta.name}). Chia sẻ mã hoặc link mời cho người thương nhé!`
    );
    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, { roomCode: code, playerId });

    return { playerId, snapshot: this.toSnapshot(room) };
  }

  joinRoom(
    rawRoomCode: string,
    socketId: string,
    playerToken: string,
    profile: PlayerProfile
  ): { ok: true; playerId: string; snapshot: RoomSnapshot } | { ok: false; error: string } {
    const code = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Không tìm thấy phòng ${code}. Hãy kiểm tra lại mã phòng!` };
    }

    // Reconnect by token
    const existing = room.players.find((p) => !p.isBot && p.token === playerToken);
    if (existing) {
      if (existing.socketId && existing.socketId !== socketId) {
        this.socketToRoom.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.connected = true;
      this.socketToRoom.set(socketId, { roomCode: code, playerId: existing.id });
      this.emitUpdate(room);
      return { ok: true, playerId: existing.id, snapshot: this.toSnapshot(room) };
    }

    if (room.status !== 'lobby') {
      return { ok: false, error: 'Phòng này đang trong trận đấu rồi!' };
    }
    const maxPlayers = this.getMaxPlayers(room.gameId);
    if (room.players.length >= maxPlayers) {
      return { ok: false, error: `Phòng đã đủ tối đa ${maxPlayers} người chơi.` };
    }

    this.leaveBySocket(socketId);

    const avatar = getAvatarById(profile.avatarId);
    const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
    const newPlayer: InternalPlayer = {
      id: playerId,
      token: playerToken,
      socketId,
      name: profile.name.trim().slice(0, 24) || `Người chơi ${room.players.length + 1}`,
      avatarId: avatar.id,
      color: profile.color || avatar.color,
      isBot: false,
      isHost: false,
      connected: true,
    };

    room.players.push(newPlayer);
    this.socketToRoom.set(socketId, { roomCode: code, playerId });
    this.pushSystemChat(room, `💕 ${newPlayer.name} đã vào phòng!`);
    this.emitUpdate(room);

    return { ok: true, playerId, snapshot: this.toSnapshot(room) };
  }

  updateSettings(
    socketId: string,
    partial: PartialGameSettings
  ): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };
    const { room, player } = ctx;
    if (room.hostId !== player.id) return { ok: false, error: 'Chỉ chủ phòng mới đổi được cài đặt.' };

    const partialObj = (partial ?? {}) as Record<string, unknown>;
    const keys = Object.keys(partialObj);
    const isUiLayoutsOnly = keys.length > 0 && keys.every((k) => k === 'uiLayouts');
    if (room.status !== 'lobby' && !isUiLayoutsOnly) {
      return { ok: false, error: 'Chỉ đổi cài đặt khi ở sảnh chờ.' };
    }

    room.settings = {
      ...room.settings,
      ...partialObj,
    };
    this.emitUpdate(room);
    return { ok: true };
  }

  switchGame(socketId: string, gameId: GameId): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };
    const { room, player } = ctx;
    if (room.hostId !== player.id) return { ok: false, error: 'Chỉ chủ phòng mới đổi được trò chơi.' };
    if (!isGameId(gameId)) return { ok: false, error: 'Trò chơi không hợp lệ.' };
    if (room.status !== 'lobby' && room.status !== 'finished') {
      return { ok: false, error: 'Chỉ đổi trò chơi khi đang ở sảnh chờ hoặc sau khi trận đấu kết thúc.' };
    }

    const preservedPace = room.settings?.gamePace;
    const preservedDifficulty = room.settings?.botDifficulty;
    const preservedUiLayouts = room.settings?.uiLayouts;
    this.clearBotTimer(room);
    room.gameId = gameId;
    room.status = 'lobby';
    room.gameState = null;
    room.settings = {
      ...getDefaultSettingsForGame(gameId),
      ...(preservedPace ? { gamePace: preservedPace } : {}),
      ...(preservedDifficulty ? { botDifficulty: preservedDifficulty } : {}),
      ...(preservedUiLayouts ? { uiLayouts: preservedUiLayouts } : {}),
    };

    const meta = getGameMeta(gameId);
    this.pushSystemChat(room, `🎮 ${player.name} đã chuyển sang trò chơi ${meta.emoji} ${meta.name}!`);
    this.emitUpdate(room);
    return { ok: true };
  }

  addBot(socketId: string): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };
    const { room, player } = ctx;
    if (room.hostId !== player.id) return { ok: false, error: 'Chỉ chủ phòng mới thêm được Bot.' };
    if (room.status !== 'lobby') return { ok: false, error: 'Không thể thêm Bot khi đang chơi.' };
    const maxPlayers = this.getMaxPlayers(room.gameId);
    if (room.players.length >= maxPlayers) {
      return { ok: false, error: `Phòng đã đủ ${maxPlayers} người.` };
    }

    const usedAvatars = new Set(room.players.map((p) => p.avatarId));
    const preset =
      BOT_PRESETS.find((b) => !usedAvatars.has(b.avatarId)) ??
      BOT_PRESETS[room.players.length % BOT_PRESETS.length];
    const avatar = getAvatarById(preset.avatarId);

    const bot: InternalPlayer = {
      id: `bot_${Math.random().toString(36).slice(2, 8)}`,
      token: `bot_token_${Date.now()}`,
      socketId: null,
      name: preset.name,
      avatarId: avatar.id,
      color: avatar.color,
      isBot: true,
      isHost: false,
      connected: true,
    };

    room.players.push(bot);
    this.pushSystemChat(room, `🤖 ${bot.name} đã tham gia phòng!`);
    this.emitUpdate(room);
    return { ok: true };
  }

  removeBot(socketId: string, botId: string): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };
    const { room, player } = ctx;
    if (room.hostId !== player.id) return { ok: false, error: 'Chỉ chủ phòng mới xóa được Bot.' };
    if (room.status !== 'lobby') return { ok: false, error: 'Không thể xóa Bot khi đang chơi.' };

    const target = room.players.find((p) => p.id === botId && p.isBot);
    if (!target) return { ok: false, error: 'Không tìm thấy Bot.' };

    room.players = room.players.filter((p) => p.id !== botId);
    this.pushSystemChat(room, `🤖 ${target.name} đã rời phòng.`);
    this.emitUpdate(room);
    return { ok: true };
  }

  startGame(socketId: string): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };
    const { room, player } = ctx;
    if (room.hostId !== player.id) return { ok: false, error: 'Chỉ chủ phòng mới bắt đầu được trận đấu.' };

    const engine = getGameEngine(room.gameId);
    const meta = getGameMeta(room.gameId);
    if (!engine) {
      return { ok: false, error: `Trò chơi ${meta.name} chưa sẵn sàng để bắt đầu.` };
    }
    if (room.players.length < engine.minPlayers) {
      return {
        ok: false,
        error: `Cần ít nhất ${engine.minPlayers} người chơi (hoặc thêm Bot AI) để bắt đầu!`,
      };
    }
    if (room.players.length > engine.maxPlayers) {
      return {
        ok: false,
        error: `Trò chơi ${meta.name} hỗ trợ tối đa ${engine.maxPlayers} người chơi.`,
      };
    }

    try {
      room.gameState = createGameState(
        room.gameId,
        room.players.map((p) => ({
          id: p.id,
          name: p.name,
          avatarId: p.avatarId,
          color: p.color,
          isBot: p.isBot,
        })),
        room.settings
      );
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể khởi tạo trận đấu.',
      };
    }

    room.status = 'playing';
    this.pushSystemChat(room, `🎉 Trận ${meta.emoji} ${meta.name} chính thức bắt đầu!`);
    this.emitUpdate(room);
    this.scheduleBotIfNeeded(room);
    return { ok: true };
  }

  backToLobby(socketId: string): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };
    const { room, player } = ctx;
    if (room.hostId !== player.id) return { ok: false, error: 'Chỉ chủ phòng mới tạo lại ván mới.' };

    this.clearBotTimer(room);
    room.status = 'lobby';
    room.gameState = null;
    this.pushSystemChat(room, '🔄 Đã quay lại sảnh chờ để chuẩn bị ván mới!');
    this.emitUpdate(room);
    return { ok: true };
  }

  handleAction(socketId: string, action: AnyGameAction): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };
    const { room, player } = ctx;
    if ((room.status !== 'playing' && room.status !== 'finished') || !room.gameState) {
      return { ok: false, error: 'Trận đấu chưa bắt đầu.' };
    }
    if (action.playerId !== player.id) {
      return { ok: false, error: 'Hành động không khớp với người chơi hiện tại.' };
    }

    const res = applyGameAction(room.gameId, room.gameState, action);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }

    room.gameState = res.state;
    if (isGameOver(room.gameId, room.gameState)) {
      room.status = 'finished';
      this.clearBotTimer(room);
    } else {
      room.status = 'playing';
    }
    this.emitUpdate(room);
    if (room.status === 'playing') {
      this.scheduleBotIfNeeded(room);
    }
    return { ok: true };
  }

  handleChat(socketId: string, text: string): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };
    const clean = text.trim().slice(0, 240);
    if (!clean) return { ok: false, error: 'Tin nhắn trống.' };

    const msg: ChatMessage = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderId: ctx.player.id,
      senderName: ctx.player.name,
      senderAvatarId: ctx.player.avatarId,
      text: clean,
      timestamp: Date.now(),
    };
    ctx.room.chat = [...ctx.room.chat, msg].slice(-80);
    this.emitUpdate(ctx.room);
    return { ok: true };
  }

  handleReaction(socketId: string, emoji: ReactionEmoji): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bạn chưa ở trong phòng.' };

    const evt: ReactionEvent = {
      id: `react_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderId: ctx.player.id,
      senderName: ctx.player.name,
      emoji,
      timestamp: Date.now(),
    };
    ctx.room.recentReactions = [...ctx.room.recentReactions, evt].slice(-20);
    this.emitUpdate(ctx.room);
    return { ok: true };
  }

  handleDisconnect(socketId: string): void {
    const mapping = this.socketToRoom.get(socketId);
    if (!mapping) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(mapping.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) return;

    player.connected = false;
    player.socketId = null;

    const anyHumanConnected = room.players.some((p) => !p.isBot && p.connected);
    if (!anyHumanConnected && room.status === 'lobby') {
      this.clearBotTimer(room);
      this.rooms.delete(room.roomCode);
      return;
    }

    this.emitUpdate(room);
  }

  leaveBySocket(socketId: string): void {
    const mapping = this.socketToRoom.get(socketId);
    if (!mapping) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(mapping.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) return;

    if (room.status === 'lobby') {
      room.players = room.players.filter((p) => p.id !== player.id);
      const remainingHumans = room.players.filter((p) => !p.isBot);
      if (remainingHumans.length === 0) {
        this.clearBotTimer(room);
        this.rooms.delete(room.roomCode);
        return;
      }
      if (room.hostId === player.id) {
        room.hostId = remainingHumans[0].id;
        remainingHumans[0].isHost = true;
      }
      this.pushSystemChat(room, `${player.name} đã rời phòng.`);
      this.emitUpdate(room);
    } else {
      player.connected = false;
      player.socketId = null;
      this.emitUpdate(room);
    }
  }

  cleanupAll(): void {
    for (const room of this.rooms.values()) {
      this.clearBotTimer(room);
    }
    this.rooms.clear();
    this.socketToRoom.clear();
  }

  private getSocketContext(socketId: string): { room: InternalRoom; player: InternalPlayer } | null {
    const mapping = this.socketToRoom.get(socketId);
    if (!mapping) return null;
    const room = this.rooms.get(mapping.roomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) return null;
    return { room, player };
  }
}
