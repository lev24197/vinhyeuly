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

export function createAppServer(options?: { botDelayMs?: number }): {
  app: express.Express;
  httpServer: HttpServer;
  io: SocketIOServer;
  roomManager: RoomManager;
} {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const httpServer = createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  const roomManager = new RoomManager({
    botDelayMs: options?.botDelayMs ?? 750,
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
          const result = roomManager.createRoom(
            socket.id,
            payload.playerToken,
            payload.profile,
            payload.settings,
            payload.gameId
          );
          socket.join(result.snapshot.roomCode);
          ack?.({ ok: true, playerId: result.playerId, snapshot: result.snapshot });
        } catch (err) {
          ack?.({ ok: false, error: err instanceof Error ? err.message : 'Lỗi tạo phòng.' });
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
        const result = roomManager.joinRoom(
          payload.roomCode,
          socket.id,
          payload.playerToken,
          payload.profile
        );
        if (result.ok) {
          socket.join(result.snapshot.roomCode);
        }
        ack?.(result);
      }
    );

    socket.on(
      'room:updateSettings',
      (settings: PartialGameSettings, ack?: (res: unknown) => void) => {
        const res = roomManager.updateSettings(socket.id, settings);
        ack?.(res);
      }
    );

    socket.on(
      'room:switchGame',
      (payload: GameId | { gameId: GameId }, ack?: (res: unknown) => void) => {
        const gameId = typeof payload === 'string' ? payload : payload?.gameId;
        const res = roomManager.switchGame(socket.id, gameId);
        ack?.(res);
      }
    );

    socket.on('room:addBot', (ack?: (res: unknown) => void) => {
      const res = roomManager.addBot(socket.id);
      ack?.(res);
    });

    socket.on('room:removeBot', (botId: string, ack?: (res: unknown) => void) => {
      const res = roomManager.removeBot(socket.id, botId);
      ack?.(res);
    });

    socket.on('room:start', (ack?: (res: unknown) => void) => {
      const res = roomManager.startGame(socket.id);
      ack?.(res);
    });

    socket.on('room:backToLobby', (ack?: (res: unknown) => void) => {
      const res = roomManager.backToLobby(socket.id);
      ack?.(res);
    });

    socket.on('game:action', (action: AnyGameAction, ack?: (res: unknown) => void) => {
      const res = roomManager.handleAction(socket.id, action);
      ack?.(res);
    });

    socket.on('room:chat', (text: string, ack?: (res: unknown) => void) => {
      const res = roomManager.handleChat(socket.id, text);
      ack?.(res);
    });

    socket.on('room:reaction', (emoji: ReactionEmoji, ack?: (res: unknown) => void) => {
      const res = roomManager.handleReaction(socket.id, emoji);
      ack?.(res);
    });

    socket.on('room:leave', () => {
      roomManager.leaveBySocket(socket.id);
    });

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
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
