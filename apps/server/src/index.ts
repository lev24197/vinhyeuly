import cors from 'cors';
import express from 'express';
import { createServer, type Server as HttpServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import type {
  AnyGameAction,
  GameId,
  PartialGameSettings,
  PlayerProfile,
  ReactionEmoji,
} from '@couple-games/shared';
import { RoomManager } from './roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface UiBlockTransform {
  dxPct: number;
  dyPct: number;
  scale: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  hidden: boolean;
  zIndex: number;
}

type GameUiLayout = Record<string, UiBlockTransform>;

interface UiLayoutsFile {
  version: 1;
  updatedAt: number;
  layouts: Record<string, GameUiLayout>;
}

const DEFAULT_UI_LAYOUTS_FILE: UiLayoutsFile = {
  version: 1,
  updatedAt: 0,
  layouts: {},
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isSafeKey(key: string): boolean {
  return key.length > 0 && key.length <= 64 && !FORBIDDEN_KEYS.has(key);
}

function isFiniteInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

function validateUiLayoutsPayload(
  body: unknown
): { ok: true; data: UiLayoutsFile } | { ok: false; error: string } {
  if (!isPlainObject(body)) {
    return { ok: false, error: 'Payload phải là đối tượng JSON hợp lệ.' };
  }
  if (body.version !== 1) {
    return { ok: false, error: 'Trường version phải bằng 1.' };
  }
  if (!isPlainObject(body.layouts)) {
    return { ok: false, error: 'Trường layouts phải là đối tượng hợp lệ.' };
  }

  const gameEntries = Object.entries(body.layouts);
  if (gameEntries.length > 120) {
    return { ok: false, error: 'Số lượng trò chơi vượt quá giới hạn (tối đa 120).' };
  }

  const cleanLayouts: Record<string, GameUiLayout> = {};
  for (const [gameId, rawGameLayout] of gameEntries) {
    if (!isSafeKey(gameId)) {
      return { ok: false, error: `Mã trò chơi không hợp lệ: "${gameId}".` };
    }
    if (!isPlainObject(rawGameLayout)) {
      return { ok: false, error: `Bố cục của "${gameId}" phải là đối tượng hợp lệ.` };
    }

    const slotEntries = Object.entries(rawGameLayout);
    if (slotEntries.length > 24) {
      return {
        ok: false,
        error: `Số khối giao diện của "${gameId}" vượt quá giới hạn (tối đa 24).`,
      };
    }

    const cleanGameLayout: GameUiLayout = {};
    for (const [slotId, rawTransform] of slotEntries) {
      if (!isSafeKey(slotId)) {
        return { ok: false, error: `Tên khối không hợp lệ: "${slotId}".` };
      }
      if (!isPlainObject(rawTransform)) {
        return { ok: false, error: `Cấu hình khối "${gameId}.${slotId}" phải là đối tượng.` };
      }

      const { dxPct, dyPct, scale, scaleX, scaleY, opacity, hidden, zIndex } = rawTransform;
      if (!isFiniteInRange(dxPct, -100, 100)) {
        return { ok: false, error: `dxPct của "${gameId}.${slotId}" phải nằm trong [-100, 100].` };
      }
      if (!isFiniteInRange(dyPct, -100, 100)) {
        return { ok: false, error: `dyPct của "${gameId}.${slotId}" phải nằm trong [-100, 100].` };
      }
      if (!isFiniteInRange(scale, 0.4, 1.8)) {
        return { ok: false, error: `scale của "${gameId}.${slotId}" phải nằm trong [0.4, 1.8].` };
      }
      const resolvedScaleX = scaleX === undefined ? 1 : scaleX;
      if (!isFiniteInRange(resolvedScaleX, 0.4, 2.0)) {
        return { ok: false, error: `scaleX của "${gameId}.${slotId}" phải nằm trong [0.4, 2.0].` };
      }
      const resolvedScaleY = scaleY === undefined ? 1 : scaleY;
      if (!isFiniteInRange(resolvedScaleY, 0.4, 2.0)) {
        return { ok: false, error: `scaleY của "${gameId}.${slotId}" phải nằm trong [0.4, 2.0].` };
      }
      if (!isFiniteInRange(opacity, 0.15, 1)) {
        return { ok: false, error: `opacity của "${gameId}.${slotId}" phải nằm trong [0.15, 1].` };
      }
      if (!isFiniteInRange(zIndex, -10, 30)) {
        return { ok: false, error: `zIndex của "${gameId}.${slotId}" phải nằm trong [-10, 30].` };
      }
      if (typeof hidden !== 'boolean') {
        return { ok: false, error: `hidden của "${gameId}.${slotId}" phải là boolean.` };
      }

      cleanGameLayout[slotId] = {
        dxPct,
        dyPct,
        scale,
        scaleX: resolvedScaleX,
        scaleY: resolvedScaleY,
        opacity,
        hidden,
        zIndex,
      };
    }

    cleanLayouts[gameId] = cleanGameLayout;
  }

  const rawUpdatedAt = body.updatedAt;
  const updatedAt =
    typeof rawUpdatedAt === 'number' && Number.isFinite(rawUpdatedAt) && rawUpdatedAt >= 0
      ? rawUpdatedAt
      : 0;

  return {
    ok: true,
    data: {
      version: 1,
      updatedAt,
      layouts: cleanLayouts,
    },
  };
}

function readLayoutsFile(filePath: string): UiLayoutsFile {
  try {
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_UI_LAYOUTS_FILE, layouts: {} };
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    const validated = validateUiLayoutsPayload(parsed);
    if (!validated.ok) {
      return { ...DEFAULT_UI_LAYOUTS_FILE, layouts: {} };
    }
    return validated.data;
  } catch {
    return { ...DEFAULT_UI_LAYOUTS_FILE, layouts: {} };
  }
}

function writeLayoutsFileAtomic(filePath: string, data: UiLayoutsFile): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2, 8)}.tmp`;
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    } catch {
      // Ignore temp cleanup failure
    }
    throw err;
  }
}

export function createAppServer(options?: {
  botDelayMs?: number;
  reconnectGraceMs?: number;
  hostHandoverDelayMs?: number;
  layoutsFilePath?: string;
}): {
  app: express.Express;
  httpServer: HttpServer;
  io: SocketIOServer;
  roomManager: RoomManager;
} {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '256kb' }));

  const layoutsFilePath =
    options?.layoutsFilePath ?? path.resolve(__dirname, '../../web/src/config/defaultLayouts.json');

  const httpServer = createServer(app);
  const io = new SocketIOServer(httpServer, {
    maxHttpBufferSize: 128 * 1024,
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT'],
    },
  });

  const roomManager = new RoomManager({
    botDelayMs: options?.botDelayMs,
    reconnectGraceMs: options?.reconnectGraceMs,
    hostHandoverDelayMs: options?.hostHandoverDelayMs,
    onRoomUpdated: (roomCode, snapshot) => {
      io.to(roomCode).emit('room:snapshot', snapshot);
    },
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'vinhyeuly-couple-games',
      activeRooms: roomManager.getRoomCount(),
      timestamp: Date.now(),
    });
  });

  app.get('/api/ui-layouts', (_req, res) => {
    const data = readLayoutsFile(layoutsFilePath);
    res.json({ ok: true, data });
  });

  app.put('/api/ui-layouts', (req, res) => {
    const validated = validateUiLayoutsPayload(req.body);
    if (!validated.ok) {
      res.status(400).json({ ok: false, error: validated.error });
      return;
    }

    const saved: UiLayoutsFile = {
      version: 1,
      updatedAt: Date.now(),
      layouts: validated.data.layouts,
    };

    try {
      writeLayoutsFileAtomic(layoutsFilePath, saved);
      res.json({ ok: true, data: saved });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể ghi file bố cục mặc định.',
      });
    }
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && typeof err === 'object' && 'status' in err && (err as { status?: number }).status === 400) {
        res.status(400).json({ ok: false, error: 'JSON không hợp lệ.' });
        return;
      }
      next(err);
    }
  );

  // Serve built web app in production if present
  const webDistPath = path.resolve(__dirname, '../../web/dist');
  if (fs.existsSync(webDistPath)) {
    app.use(express.static(webDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(webDistPath, 'index.html'));
    });
  }

  const safeAck = (ack: unknown, res: unknown): void => {
    if (typeof ack === 'function') {
      try {
        (ack as (payload: unknown) => void)(res);
      } catch {
        // ignore client ack errors
      }
    }
  };

  io.on('connection', (socket) => {
    socket.on(
      'room:create',
      (
        payload: {
          playerToken: string;
          profile: PlayerProfile;
          settings?: PartialGameSettings;
          gameId?: GameId;
        },
        ack?: (res: unknown) => void
      ) => {
        try {
          if (!isPlainObject(payload)) {
            safeAck(ack, { ok: false, error: 'Dữ liệu tạo phòng không hợp lệ.' });
            return;
          }
          const prevRoomCode = roomManager.getSocketRoomCode(socket.id);
          const result = roomManager.createRoom(
            socket.id,
            payload.playerToken as string,
            payload.profile as PlayerProfile,
            payload.settings as PartialGameSettings | undefined,
            payload.gameId as GameId | undefined
          );
          if (prevRoomCode && prevRoomCode !== result.snapshot.roomCode) {
            void socket.leave(prevRoomCode);
          }
          void socket.join(result.snapshot.roomCode);
          safeAck(ack, { ok: true, playerId: result.playerId, snapshot: result.snapshot });
        } catch (err) {
          safeAck(ack, { ok: false, error: err instanceof Error ? err.message : 'Lỗi tạo phòng.' });
        }
      }
    );

    socket.on(
      'room:join',
      (
        payload: {
          roomCode: string;
          playerToken: string;
          profile: PlayerProfile;
        },
        ack?: (res: unknown) => void
      ) => {
        try {
          if (!isPlainObject(payload)) {
            safeAck(ack, { ok: false, error: 'Dữ liệu vào phòng không hợp lệ.' });
            return;
          }
          const prevRoomCode = roomManager.getSocketRoomCode(socket.id);
          const result = roomManager.joinRoom(
            payload.roomCode as string,
            socket.id,
            payload.playerToken as string,
            payload.profile as PlayerProfile
          );
          if (result.ok) {
            if (prevRoomCode && prevRoomCode !== result.snapshot.roomCode) {
              void socket.leave(prevRoomCode);
            }
            void socket.join(result.snapshot.roomCode);
          }
          safeAck(ack, result);
        } catch (err) {
          safeAck(ack, { ok: false, error: err instanceof Error ? err.message : 'Lỗi vào phòng.' });
        }
      }
    );

    socket.on(
      'room:updateSettings',
      (settings: PartialGameSettings, ack?: (res: unknown) => void) => {
        try {
          const res = roomManager.updateSettings(socket.id, settings);
          safeAck(ack, res);
        } catch {
          safeAck(ack, { ok: false, error: 'Không thể cập nhật cài đặt phòng.' });
        }
      }
    );

    socket.on(
      'room:switchGame',
      (payload: GameId | { gameId: GameId }, ack?: (res: unknown) => void) => {
        try {
          const gameId =
            typeof payload === 'string'
              ? payload
              : isPlainObject(payload)
              ? (payload.gameId as GameId)
              : ('' as GameId);
          const res = roomManager.switchGame(socket.id, gameId);
          safeAck(ack, res);
        } catch {
          safeAck(ack, { ok: false, error: 'Không thể đổi trò chơi.' });
        }
      }
    );

    socket.on('room:addBot', (ack?: (res: unknown) => void) => {
      try {
        const res = roomManager.addBot(socket.id);
        safeAck(ack, res);
      } catch {
        safeAck(ack, { ok: false, error: 'Không thể thêm Bot.' });
      }
    });

    socket.on('room:removeBot', (botId: string, ack?: (res: unknown) => void) => {
      try {
        const res = roomManager.removeBot(socket.id, botId);
        safeAck(ack, res);
      } catch {
        safeAck(ack, { ok: false, error: 'Không thể xóa Bot.' });
      }
    });

    socket.on('room:start', (ack?: (res: unknown) => void) => {
      try {
        const res = roomManager.startGame(socket.id);
        safeAck(ack, res);
      } catch {
        safeAck(ack, { ok: false, error: 'Không thể bắt đầu trận đấu.' });
      }
    });

    socket.on('room:backToLobby', (ack?: (res: unknown) => void) => {
      try {
        const res = roomManager.backToLobby(socket.id);
        safeAck(ack, res);
      } catch {
        safeAck(ack, { ok: false, error: 'Không thể quay lại sảnh chờ.' });
      }
    });

    socket.on('game:action', (action: AnyGameAction, ack?: (res: unknown) => void) => {
      try {
        const res = roomManager.handleAction(socket.id, action);
        safeAck(ack, res);
      } catch {
        safeAck(ack, { ok: false, error: 'Hành động không hợp lệ.' });
      }
    });

    socket.on('room:chat', (text: string, ack?: (res: unknown) => void) => {
      try {
        const res = roomManager.handleChat(socket.id, text);
        safeAck(ack, res);
      } catch {
        safeAck(ack, { ok: false, error: 'Không thể gửi tin nhắn.' });
      }
    });

    socket.on('room:reaction', (emoji: ReactionEmoji, ack?: (res: unknown) => void) => {
      try {
        const res = roomManager.handleReaction(socket.id, emoji);
        safeAck(ack, res);
      } catch {
        safeAck(ack, { ok: false, error: 'Không thể gửi biểu cảm.' });
      }
    });

    socket.on('room:leave', () => {
      try {
        const leftRoomCode = roomManager.leaveBySocket(socket.id);
        if (leftRoomCode) {
          void socket.leave(leftRoomCode);
        }
      } catch {
        // ignore leave errors
      }
    });

    socket.on('disconnect', () => {
      try {
        roomManager.handleDisconnect(socket.id);
      } catch {
        // ignore disconnect errors
      }
    });
  });

  return { app, httpServer, io, roomManager };
}

// Start server directly when executed as entry point
const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const port = Number(process.env.PORT ?? 3001);
  const { httpServer } = createAppServer();
  httpServer.listen(port, () => {
    console.log(`[Góc Game Hai Đứa] Server running on http://localhost:${port}`);
  });
}
