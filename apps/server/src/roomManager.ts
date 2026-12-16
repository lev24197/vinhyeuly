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
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  hostHandoverTimer: ReturnType<typeof setTimeout> | null;
}

export interface RoomManagerOptions {
  botDelayMs?: number;
  reconnectGraceMs?: number;
  hostHandoverDelayMs?: number;
  onRoomUpdated?: (roomCode: string, snapshot: RoomSnapshot) => void;
}

const MAX_CHAT_LENGTH = 300;
const MAX_ACTION_BYTES = 32_768;
const MAX_SETTINGS_BYTES = 32_768;
const MAX_TOKEN_LENGTH = 128;
const DEFAULT_RECONNECT_GRACE_MS = 120_000;
const DEFAULT_HOST_HANDOVER_MS = 15_000;

const CHAT_RATE_LIMIT = { max: 12, windowMs: 5_000 };
const REACTION_RATE_LIMIT = { max: 15, windowMs: 5_000 };
const ACTION_RATE_LIMIT = { max: 60, windowMs: 2_000 };

const VALID_REACTIONS = new Set<string>(REACTION_EMOJIS);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const DRAMATIC_BOT_PHASES = new Set([
  'war',
  'round_reveal',
  'showdown',
  'rolling',
  'revealing',
  'spinning',
]);

type RateBucketKind = 'chat' | 'reaction' | 'action';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stripControlChars(raw: string): string {
  return raw.replace(CONTROL_CHARS_RE, '');
}

function sanitizeStrictRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  return digits.length === 3 ? digits : null;
}

function sanitizePlayerToken(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = stripControlChars(raw).trim();
  if (!cleaned || cleaned.length > MAX_TOKEN_LENGTH) return null;
  return cleaned;
}

function sanitizeProfile(
  raw: unknown,
  fallbackName: string
): { name: string; avatarId: string; color: string } {
  const obj = isPlainObject(raw) ? raw : {};
  const rawAvatarId = typeof obj.avatarId === 'string' ? obj.avatarId : '';
  const avatar = getAvatarById(rawAvatarId);
  const rawName = typeof obj.name === 'string' ? stripControlChars(obj.name).trim() : '';
  const name = rawName.slice(0, 24) || fallbackName;
  const rawColor = typeof obj.color === 'string' ? obj.color.trim() : '';
  const color = HEX_COLOR_RE.test(rawColor) ? rawColor : avatar.color;
  return { name, avatarId: avatar.id, color };
}

function hasNonFiniteOrUnsafe(value: unknown, seen: Set<unknown>, depth: number): boolean {
  if (depth > 16) return true;
  if (typeof value === 'number') {
    return !Number.isFinite(value);
  }
  if (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'boolean'
  ) {
    return false;
  }
  if (typeof value !== 'object') {
    return true;
  }
  if (seen.has(value)) return true;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (hasNonFiniteOrUnsafe(item, seen, depth + 1)) return true;
    }
    return false;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) return true;
    if (hasNonFiniteOrUnsafe(v, seen, depth + 1)) return true;
  }
  return false;
}

function safeJsonByteLength(value: unknown): number | null {
  try {
    const str = JSON.stringify(value);
    if (typeof str !== 'string') return null;
    return Buffer.byteLength(str, 'utf8');
  } catch {
    return null;
  }
}

function stripForbiddenKeysDeep(value: unknown, depth = 0): unknown {
  if (depth > 12 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeysDeep(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    out[key] = stripForbiddenKeysDeep(val, depth + 1);
  }
  return out;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, { roomCode: string; playerId: string }>();
  private socketRateLimits = new Map<string, Record<RateBucketKind, number[]>>();
  private customBotDelayMs: number | undefined;
  private botDelayMs: number;
  private reconnectGraceMs: number;
  private hostHandoverDelayMs: number;
  private onRoomUpdated?: (roomCode: string, snapshot: RoomSnapshot) => void;

  constructor(options?: RoomManagerOptions) {
    this.customBotDelayMs = options?.botDelayMs;
    this.botDelayMs = options?.botDelayMs ?? 1500;
    this.reconnectGraceMs = options?.reconnectGraceMs ?? DEFAULT_RECONNECT_GRACE_MS;
    this.hostHandoverDelayMs = options?.hostHandoverDelayMs ?? DEFAULT_HOST_HANDOVER_MS;
    this.onRoomUpdated = options?.onRoomUpdated;
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getActiveTimerCount(): number {
    let count = 0;
    for (const room of this.rooms.values()) {
      if (room.botTimer) count++;
      if (room.reconnectTimer) count++;
      if (room.hostHandoverTimer) count++;
    }
    return count;
  }

  getRoomSnapshot(rawRoomCode: string): RoomSnapshot | null {
    const code = sanitizeStrictRoomCode(rawRoomCode);
    if (!code) return null;
    const room = this.rooms.get(code);
    return room ? this.toSnapshot(room) : null;
  }

  getSocketRoomCode(socketId: string): string | null {
    return this.socketToRoom.get(socketId)?.roomCode ?? null;
  }

  private checkRateLimit(socketId: string, kind: RateBucketKind): boolean {
    const cfg =
      kind === 'chat'
        ? CHAT_RATE_LIMIT
        : kind === 'reaction'
        ? REACTION_RATE_LIMIT
        : ACTION_RATE_LIMIT;
    const now = Date.now();
    let buckets = this.socketRateLimits.get(socketId);
    if (!buckets) {
      buckets = { chat: [], reaction: [], action: [] };
      this.socketRateLimits.set(socketId, buckets);
    }
    const cutoff = now - cfg.windowMs;
    const active = buckets[kind].filter((ts) => ts > cutoff);
    if (active.length >= cfg.max) {
      buckets[kind] = active;
      return false;
    }
    active.push(now);
    buckets[kind] = active;
    return true;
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

  private clearReconnectTimer(room: InternalRoom): void {
    if (room.reconnectTimer) {
      clearTimeout(room.reconnectTimer);
      room.reconnectTimer = null;
    }
  }

  private clearHostHandoverTimer(room: InternalRoom): void {
    if (room.hostHandoverTimer) {
      clearTimeout(room.hostHandoverTimer);
      room.hostHandoverTimer = null;
    }
  }

  private clearAllRoomTimers(room: InternalRoom): void {
    this.clearBotTimer(room);
    this.clearReconnectTimer(room);
    this.clearHostHandoverTimer(room);
  }

  private destroyRoom(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    this.clearAllRoomTimers(room);
    for (const player of room.players) {
      if (player.socketId) {
        const mapped = this.socketToRoom.get(player.socketId);
        if (mapped && mapped.roomCode === roomCode) {
          this.socketToRoom.delete(player.socketId);
        }
        this.socketRateLimits.delete(player.socketId);
      }
    }
    this.rooms.delete(roomCode);
  }

  private scheduleReconnectExpiry(room: InternalRoom): void {
    this.clearReconnectTimer(room);
    if (this.reconnectGraceMs <= 0) {
      this.destroyRoom(room.roomCode);
      return;
    }
    room.reconnectTimer = setTimeout(() => {
      room.reconnectTimer = null;
      const liveRoom = this.rooms.get(room.roomCode);
      if (!liveRoom) return;
      const anyHumanConnected = liveRoom.players.some((p) => !p.isBot && p.connected);
      if (!anyHumanConnected) {
        this.destroyRoom(liveRoom.roomCode);
      }
    }, this.reconnectGraceMs);
  }

  private transferHostToNextHuman(room: InternalRoom, announce: boolean): boolean {
    const nextHost =
      room.players.find((p) => !p.isBot && p.connected && p.id !== room.hostId) ??
      room.players.find((p) => !p.isBot && p.id !== room.hostId);
    if (!nextHost) return false;

    for (const p of room.players) {
      p.isHost = p.id === nextHost.id;
    }
    room.hostId = nextHost.id;
    if (announce) {
      this.pushSystemChat(room, `👑 ${nextHost.name} đã trở thành chủ phòng mới.`);
    }
    return true;
  }

  private scheduleHostHandoverIfNeeded(room: InternalRoom): void {
    this.clearHostHandoverTimer(room);
    const currentHost = room.players.find((p) => p.id === room.hostId);
    if (!currentHost || currentHost.connected) return;
    const hasConnectedCandidate = room.players.some(
      (p) => !p.isBot && p.connected && p.id !== room.hostId
    );
    if (!hasConnectedCandidate) return;

    const delay = Math.max(0, this.hostHandoverDelayMs);
    if (delay === 0) {
      if (this.transferHostToNextHuman(room, true)) {
        this.emitUpdate(room);
      }
      return;
    }

    room.hostHandoverTimer = setTimeout(() => {
      room.hostHandoverTimer = null;
      const liveRoom = this.rooms.get(room.roomCode);
      if (!liveRoom) return;
      const host = liveRoom.players.find((p) => p.id === liveRoom.hostId);
      if (host && !host.connected) {
        if (this.transferHostToNextHuman(liveRoom, true)) {
          this.emitUpdate(liveRoom);
        }
      }
    }, delay);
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
    const anyHumanConnected = room.players.some((p) => !p.isBot && p.connected);
    if (!anyHumanConnected) return;
    if (!hasPendingBotTurn(room.gameId, room.gameState)) return;

    const delayMs = this.resolveBotDelayMs(room);
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      if (!this.rooms.has(room.roomCode)) return;
      if (room.status !== 'playing' || !room.gameState) return;
      if (!room.players.some((p) => !p.isBot && p.connected)) return;

      try {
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
      } catch {
        // Never allow an engine bot error to crash the multiplayer server timer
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
    const cleanToken = sanitizePlayerToken(playerToken);
    if (!cleanToken) {
      throw new Error('Phiên người chơi không hợp lệ.');
    }

    let safePartialSettings: Record<string, unknown> = {};
    if (partialSettings !== undefined && partialSettings !== null) {
      if (!isPlainObject(partialSettings)) {
        throw new Error('Cài đặt phòng không hợp lệ.');
      }
      if (hasNonFiniteOrUnsafe(partialSettings, new Set(), 0)) {
        throw new Error('Cài đặt phòng chứa giá trị không hợp lệ.');
      }
      const bytes = safeJsonByteLength(partialSettings);
      if (bytes === null || bytes > MAX_SETTINGS_BYTES) {
        throw new Error('Cài đặt phòng vượt quá giới hạn dung lượng.');
      }
      safePartialSettings = stripForbiddenKeysDeep(partialSettings) as Record<string, unknown>;
    }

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

    const cleanProfile = sanitizeProfile(profile, 'Người chơi 1');
    const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
    const hostPlayer: InternalPlayer = {
      id: playerId,
      token: cleanToken,
      socketId,
      name: cleanProfile.name,
      avatarId: cleanProfile.avatarId,
      color: cleanProfile.color,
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
        ...safePartialSettings,
      },
      gameState: null,
      chat: [],
      recentReactions: [],
      updatedAt: Date.now(),
      botTimer: null,
      reconnectTimer: null,
      hostHandoverTimer: null,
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
    const code = sanitizeStrictRoomCode(rawRoomCode);
    if (!code) {
      return { ok: false, error: 'Mã phòng phải gồm đúng 3 chữ số (000–999)!' };
    }
    const cleanToken = sanitizePlayerToken(playerToken);
    if (!cleanToken) {
      return { ok: false, error: 'Phiên người chơi không hợp lệ.' };
    }

    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Không tìm thấy phòng ${code}. Hãy kiểm tra lại mã phòng!` };
    }

    // Reconnect by token (handles duplicate socket takeover cleanly)
    const existing = room.players.find((p) => !p.isBot && p.token === cleanToken);
    if (existing) {
      const prevMapping = this.socketToRoom.get(socketId);
      if (prevMapping && prevMapping.roomCode !== code) {
        this.leaveBySocket(socketId);
      }
      if (existing.socketId && existing.socketId !== socketId) {
        const oldMapped = this.socketToRoom.get(existing.socketId);
        if (oldMapped && oldMapped.roomCode === code && oldMapped.playerId === existing.id) {
          this.socketToRoom.delete(existing.socketId);
        }
        this.socketRateLimits.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.connected = true;
      this.socketToRoom.set(socketId, { roomCode: code, playerId: existing.id });
      this.clearReconnectTimer(room);
      if (existing.id === room.hostId) {
        this.clearHostHandoverTimer(room);
      }
      this.emitUpdate(room);
      if (room.status === 'playing') {
        this.scheduleBotIfNeeded(room);
      }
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

    const cleanProfile = sanitizeProfile(profile, `Người chơi ${room.players.length + 1}`);
    const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
    const newPlayer: InternalPlayer = {
      id: playerId,
      token: cleanToken,
      socketId,
      name: cleanProfile.name,
      avatarId: cleanProfile.avatarId,
      color: cleanProfile.color,
      isBot: false,
      isHost: false,
      connected: true,
    };

    room.players.push(newPlayer);
    this.socketToRoom.set(socketId, { roomCode: code, playerId });
    this.clearReconnectTimer(room);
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

    if (!isPlainObject(partial)) {
      return { ok: false, error: 'Cài đặt không hợp lệ.' };
    }
    if (hasNonFiniteOrUnsafe(partial, new Set(), 0)) {
      return { ok: false, error: 'Cài đặt chứa giá trị không hợp lệ.' };
    }
    const bytes = safeJsonByteLength(partial);
    if (bytes === null || bytes > MAX_SETTINGS_BYTES) {
      return { ok: false, error: 'Cài đặt vượt quá giới hạn dung lượng.' };
    }

    const partialObj = stripForbiddenKeysDeep(partial) as Record<string, unknown>;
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

    // Trim excess Bots (never kicking human players) if switching from 4p -> 2p game
    const newMaxPlayers = this.getMaxPlayers(gameId);
    if (room.players.length > newMaxPlayers) {
      for (let i = room.players.length - 1; i >= 0 && room.players.length > newMaxPlayers; i--) {
        if (room.players[i].isBot) {
          room.players.splice(i, 1);
        }
      }
    }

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
    if (typeof botId !== 'string' || !botId.trim()) {
      return { ok: false, error: 'Mã Bot không hợp lệ.' };
    }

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
    if (room.status === 'playing') {
      return { ok: false, error: 'Trận đấu đang diễn ra rồi!' };
    }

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

    this.clearBotTimer(room);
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
    if (!isPlainObject(action)) {
      return { ok: false, error: 'Dữ liệu hành động không hợp lệ.' };
    }
    if (typeof action.type !== 'string' || !action.type.trim() || action.type.length > 64) {
      return { ok: false, error: 'Loại hành động không hợp lệ.' };
    }
    if (typeof action.playerId !== 'string' || action.playerId !== player.id) {
      return { ok: false, error: 'Hành động không khớp với người chơi hiện tại.' };
    }
    if (hasNonFiniteOrUnsafe(action, new Set(), 0)) {
      return { ok: false, error: 'Hành động chứa dữ liệu không hợp lệ.' };
    }
    const actionBytes = safeJsonByteLength(action);
    if (actionBytes === null || actionBytes > MAX_ACTION_BYTES) {
      return { ok: false, error: 'Dữ liệu hành động vượt quá giới hạn cho phép.' };
    }
    if (!this.checkRateLimit(socketId, 'action')) {
      return { ok: false, error: 'Bạn thao tác quá nhanh, chờ một chút nhé!' };
    }

    let res: { ok: boolean; state: unknown; error?: string };
    try {
      res = applyGameAction(room.gameId, room.gameState, action);
    } catch {
      return { ok: false, error: 'Hành động không hợp lệ.' };
    }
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
    if (typeof text !== 'string') {
      return { ok: false, error: 'Tin nhắn không hợp lệ.' };
    }
    const clean = stripControlChars(text).trim();
    if (!clean) return { ok: false, error: 'Tin nhắn trống.' };
    if (clean.length > MAX_CHAT_LENGTH) {
      return { ok: false, error: `Tin nhắn quá dài (tối đa ${MAX_CHAT_LENGTH} ký tự).` };
    }
    if (!this.checkRateLimit(socketId, 'chat')) {
      return { ok: false, error: 'Bạn đang gửi tin nhắn quá nhanh, chờ một chút nhé!' };
    }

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
    if (typeof emoji !== 'string' || !VALID_REACTIONS.has(emoji)) {
      return { ok: false, error: 'Biểu cảm không hợp lệ.' };
    }
    if (!this.checkRateLimit(socketId, 'reaction')) {
      return { ok: false, error: 'Bạn thả biểu cảm quá nhanh, chờ một chút nhé!' };
    }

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
    this.socketRateLimits.delete(socketId);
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
    if (!anyHumanConnected) {
      this.clearBotTimer(room);
      this.clearHostHandoverTimer(room);
      this.scheduleReconnectExpiry(room);
      if (this.rooms.has(room.roomCode)) {
        this.emitUpdate(room);
      }
      return;
    }

    if (room.hostId === player.id) {
      this.scheduleHostHandoverIfNeeded(room);
    }

    this.emitUpdate(room);
  }

  leaveBySocket(socketId: string): string | null {
    this.socketRateLimits.delete(socketId);
    const mapping = this.socketToRoom.get(socketId);
    if (!mapping) return null;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(mapping.roomCode);
    if (!room) return mapping.roomCode;
    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) return mapping.roomCode;

    if (room.status === 'lobby') {
      room.players = room.players.filter((p) => p.id !== player.id);
      const remainingHumans = room.players.filter((p) => !p.isBot);
      if (remainingHumans.length === 0) {
        this.destroyRoom(room.roomCode);
        return mapping.roomCode;
      }
      if (room.hostId === player.id) {
        this.clearHostHandoverTimer(room);
        const nextHost = remainingHumans.find((p) => p.connected) ?? remainingHumans[0];
        for (const p of room.players) {
          p.isHost = p.id === nextHost.id;
        }
        room.hostId = nextHost.id;
      }
      const anyConnected = remainingHumans.some((p) => p.connected);
      if (!anyConnected) {
        this.scheduleReconnectExpiry(room);
      }
      if (this.rooms.has(room.roomCode)) {
        this.pushSystemChat(room, `${player.name} đã rời phòng.`);
        this.emitUpdate(room);
      }
    } else {
      player.connected = false;
      player.socketId = null;
      const anyHumanConnected = room.players.some((p) => !p.isBot && p.connected);
      if (!anyHumanConnected) {
        this.clearBotTimer(room);
        this.clearHostHandoverTimer(room);
        this.scheduleReconnectExpiry(room);
        if (this.rooms.has(room.roomCode)) {
          this.emitUpdate(room);
        }
      } else {
        if (room.hostId === player.id) {
          this.clearHostHandoverTimer(room);
          this.transferHostToNextHuman(room, true);
        }
        this.emitUpdate(room);
      }
    }

    return mapping.roomCode;
  }

  cleanupAll(): void {
    for (const room of this.rooms.values()) {
      this.clearAllRoomTimers(room);
    }
    this.rooms.clear();
    this.socketToRoom.clear();
    this.socketRateLimits.clear();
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
