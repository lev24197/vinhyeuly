import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { io as createClient, type Socket } from 'socket.io-client';
import {
  COUPLE_GAMES,
  generateRoomCode,
  getGameEngine,
  normalizeRoomCode,
  registerGameEngine,
  unregisterGameEngine,
  type RoomSnapshot,
} from '@couple-games/shared';
import { createAppServer } from '../index.js';
import { RoomManager } from '../roomManager.js';

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

function waitForSnapshot(
  socket: Socket,
  predicate: (snap: RoomSnapshot) => boolean,
  label: string,
  timeoutMs = 4000
): Promise<RoomSnapshot> {
  return new Promise((resolve, reject) => {
    const onSnap = (snap: RoomSnapshot) => {
      if (predicate(snap)) {
        clearTimeout(timer);
        socket.off('room:snapshot', onSnap);
        resolve(snap);
      }
    };
    const timer = setTimeout(() => {
      socket.off('room:snapshot', onSnap);
      reject(new Error(`Timed out waiting for snapshot: ${label}`));
    }, timeoutMs);
    socket.on('room:snapshot', onSnap);
  });
}

describe('Socket.IO Multiplayer Server', () => {
  const cleanups: Array<() => Promise<void> | void> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      await cleanups.pop()?.();
    }
  });

  it('syncs room creation, partner join, chat, reactions, start game, dice roll, and reconnect', async () => {
    const { httpServer, io, roomManager } = createAppServer({ botDelayMs: 10 });
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const url = `http://127.0.0.1:${port}`;

    cleanups.push(async () => {
      roomManager.cleanupAll();
      io.close();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    });

    const host = createClient(url, { transports: ['websocket'] });
    const guest = createClient(url, { transports: ['websocket'] });
    cleanups.push(() => {
      host.disconnect();
      guest.disconnect();
    });

    await Promise.all([waitForEvent(host, 'connect'), waitForEvent(guest, 'connect')]);

    // 1. Host creates room
    const created = await new Promise<{ ok: boolean; playerId: string; snapshot: RoomSnapshot }>((resolve) =>
      host.emit(
        'room:create',
        {
          playerToken: 'tok_vinh',
          profile: { name: 'Vinh', avatarId: 'bear', color: '#E11D48' },
        },
        resolve
      )
    );
    expect(created.ok).toBe(true);
    const roomCode = created.snapshot.roomCode;
    expect(roomCode).toMatch(/^\d{3}$/);

    // 2. Guest joins room
    const hostGetsJoin = waitForSnapshot(host, (s) => s.players.length === 2, 'guest join');
    const joined = await new Promise<{ ok: boolean; playerId: string; snapshot: RoomSnapshot }>((resolve) =>
      guest.emit(
        'room:join',
        {
          roomCode,
          playerToken: 'tok_ly',
          profile: { name: 'Ly', avatarId: 'bunny', color: '#EA580C' },
        },
        resolve
      )
    );
    expect(joined.ok).toBe(true);
    const afterJoin = await hostGetsJoin;
    expect(afterJoin.players).toHaveLength(2);

    // 3. Guest sends chat & heart reaction
    const hostGetsChat = waitForSnapshot(
      host,
      (s) => s.chat.some((m) => m.text === 'Chơi vui nha anh ơi!'),
      'chat'
    );
    guest.emit('room:chat', 'Chơi vui nha anh ơi!');
    await hostGetsChat;

    const hostGetsReaction = waitForSnapshot(
      host,
      (s) => s.recentReactions.some((r) => r.emoji === '❤️'),
      'reaction'
    );
    guest.emit('room:reaction', '❤️');
    await hostGetsReaction;

    // 4. Host starts game
    const guestGetsStart = waitForSnapshot(guest, (s) => s.status === 'playing', 'start');
    const startRes = await new Promise<{ ok: boolean }>((resolve) => host.emit('room:start', resolve));
    expect(startRes.ok).toBe(true);
    const snapStart = await guestGetsStart;
    expect(snapStart.gameState?.phase).toBe('rolling');

    // 5. Host rolls dice & guest sees new position
    const guestGetsRoll = waitForSnapshot(
      guest,
      (s) => s.gameState?.lastDice !== null,
      'dice roll'
    );
    const rollRes = await new Promise<{ ok: boolean }>((resolve) =>
      host.emit('game:action', { type: 'ROLL_DICE', playerId: created.playerId }, resolve)
    );
    expect(rollRes.ok).toBe(true);
    const snapRoll = await guestGetsRoll;
    expect(snapRoll.gameState?.players[0].position).toBeGreaterThan(0);

    // 5b. Mid-game uiLayouts-only update succeeds & syncs to guest, while gameplay settings stay blocked mid-game
    const midGameGameplaySetting = await new Promise<{ ok: boolean }>((resolve) =>
      host.emit('room:updateSettings', { startingMoney: 9999 }, resolve)
    );
    expect(midGameGameplaySetting.ok).toBe(false);

    const guestGetsLayoutSync = waitForSnapshot(
      guest,
      (s) => Boolean((s.settings?.uiLayouts as Record<string, unknown> | undefined)?.monopoly),
      'mid-game uiLayouts sync'
    );
    const midGameLayoutRes = await new Promise<{ ok: boolean }>((resolve) =>
      host.emit(
        'room:updateSettings',
        {
          uiLayouts: {
            monopoly: {
              sidebar: { dxPct: -3, dyPct: 2, scale: 0.95, opacity: 1, hidden: false, zIndex: 1 },
            },
          },
        },
        resolve
      )
    );
    expect(midGameLayoutRes.ok).toBe(true);
    const snapLayout = await guestGetsLayoutSync;
    expect(snapLayout.settings?.uiLayouts).toBeTruthy();

    // 6. Guest disconnects and reconnects with same playerToken mid-game
    guest.disconnect();
    const guest2 = createClient(url, { transports: ['websocket'] });
    cleanups.push(() => guest2.disconnect());
    await waitForEvent(guest2, 'connect');
    const rejoined = await new Promise<{ ok: boolean; playerId: string; snapshot: RoomSnapshot }>((resolve) =>
      guest2.emit(
        'room:join',
        {
          roomCode,
          playerToken: 'tok_ly',
          profile: { name: 'Ly', avatarId: 'bunny', color: '#EA580C' },
        },
        resolve
      )
    );
    expect(rejoined.ok).toBe(true);
    expect(rejoined.playerId).toBe(joined.playerId);
    expect(rejoined.snapshot.status).toBe('playing');
  });

  it('supports room:switchGame in lobby and after finishing without kicking players or clearing chat', async () => {
    // Register a lightweight temporary engine for 'lieng' to verify post-finish switching cleanly
    const previousLiengEngine = getGameEngine('lieng');
    registerGameEngine({
      id: 'lieng',
      minPlayers: 2,
      maxPlayers: 4,
      getDefaultSettings: () => ({ ante: 10 }),
      createInitialState: (players, settings) => ({
        phase: 'playing',
        players,
        settings,
        winnerId: null as string | null,
      }),
      applyAction: (state, action) => {
        if (action.type === 'FINISH_NOW') {
          return {
            ok: true,
            state: { ...state, phase: 'game_over', winnerId: action.playerId },
          };
        }
        return { ok: false, state, error: 'Unsupported test action' };
      },
      isGameOver: (state) => state.phase === 'game_over',
    });
    cleanups.push(() => {
      if (previousLiengEngine) {
        registerGameEngine(previousLiengEngine);
      } else {
        unregisterGameEngine('lieng');
      }
    });

    const { httpServer, io, roomManager } = createAppServer({ botDelayMs: 10 });
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const url = `http://127.0.0.1:${port}`;

    cleanups.push(async () => {
      roomManager.cleanupAll();
      io.close();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    });

    const host = createClient(url, { transports: ['websocket'] });
    const guest = createClient(url, { transports: ['websocket'] });
    cleanups.push(() => {
      host.disconnect();
      guest.disconnect();
    });

    await Promise.all([waitForEvent(host, 'connect'), waitForEvent(guest, 'connect')]);

    // 1. Host creates room with explicit gameId
    const created = await new Promise<{ ok: boolean; playerId: string; snapshot: RoomSnapshot }>((resolve) =>
      host.emit(
        'room:create',
        {
          playerToken: 'tok_host_sw',
          profile: { name: 'Vinh', avatarId: 'bear', color: '#E11D48' },
          gameId: 'monopoly',
        },
        resolve
      )
    );
    expect(created.ok).toBe(true);
    expect(created.snapshot.gameId).toBe('monopoly');
    const roomCode = created.snapshot.roomCode;
    expect(roomCode).toMatch(/^\d{3}$/);

    // 2. Guest joins and sends chat
    const hostSeesGuest = waitForSnapshot(host, (s) => s.players.length === 2, 'guest join');
    await new Promise((resolve) =>
      guest.emit(
        'room:join',
        {
          roomCode,
          playerToken: 'tok_guest_sw',
          profile: { name: 'Ly', avatarId: 'bunny', color: '#EA580C' },
        },
        resolve
      )
    );
    await hostSeesGuest;

    const hostSeesChat = waitForSnapshot(
      host,
      (s) => s.chat.some((m) => m.text === 'Đổi game chơi tiếp nha!'),
      'chat before switch'
    );
    guest.emit('room:chat', 'Đổi game chơi tiếp nha!');
    await hostSeesChat;

    // 3. Guest cannot switch game
    const guestSwitch = await new Promise<{ ok: boolean; error?: string }>((resolve) =>
      guest.emit('room:switchGame', 'caro', resolve)
    );
    expect(guestSwitch.ok).toBe(false);

    // 4. Host switches to 'caro' in lobby -> keeps players & chat!
    const guestSeesCaro = waitForSnapshot(guest, (s) => s.gameId === 'caro', 'switch to caro');
    const switchCaro = await new Promise<{ ok: boolean }>((resolve) =>
      host.emit('room:switchGame', 'caro', resolve)
    );
    expect(switchCaro.ok).toBe(true);
    const caroSnap = await guestSeesCaro;
    expect(caroSnap.status).toBe('lobby');
    expect(caroSnap.players).toHaveLength(2);
    expect(caroSnap.chat.some((m) => m.text === 'Đổi game chơi tiếp nha!')).toBe(true);

    // 5. Switch to registered test game 'lieng', start it, block switch mid-game, finish, then switch back to 'monopoly'
    const guestSeesLieng = waitForSnapshot(guest, (s) => s.gameId === 'lieng', 'switch to lieng');
    const switchLieng = await new Promise<{ ok: boolean }>((resolve) =>
      host.emit('room:switchGame', 'lieng', resolve)
    );
    expect(switchLieng.ok).toBe(true);
    const liengSnap = await guestSeesLieng;
    expect(liengSnap.settings.ante).toBe(10);

    const guestSeesPlaying = waitForSnapshot(guest, (s) => s.status === 'playing', 'lieng start');
    const startLieng = await new Promise<{ ok: boolean }>((resolve) => host.emit('room:start', resolve));
    expect(startLieng.ok).toBe(true);
    await guestSeesPlaying;

    // Cannot switch mid-match
    const midMatchSwitch = await new Promise<{ ok: boolean }>((resolve) =>
      host.emit('room:switchGame', 'monopoly', resolve)
    );
    expect(midMatchSwitch.ok).toBe(false);

    // Finish match
    const guestSeesFinished = waitForSnapshot(guest, (s) => s.status === 'finished', 'lieng finished');
    const finishRes = await new Promise<{ ok: boolean }>((resolve) =>
      host.emit('game:action', { type: 'FINISH_NOW', playerId: created.playerId }, resolve)
    );
    expect(finishRes.ok).toBe(true);
    await guestSeesFinished;

    // Host switches back to 'monopoly' after match finishes -> players & chat still intact!
    const guestSeesMonopoly = waitForSnapshot(
      guest,
      (s) => s.gameId === 'monopoly' && s.status === 'lobby',
      'switch after finish'
    );
    const switchAfterFinish = await new Promise<{ ok: boolean }>((resolve) =>
      host.emit('room:switchGame', 'monopoly', resolve)
    );
    expect(switchAfterFinish.ok).toBe(true);
    const monoSnap = await guestSeesMonopoly;
    expect(monoSnap.gameState).toBeNull();
    expect(monoSnap.players).toHaveLength(2);
    expect(monoSnap.chat.some((m) => m.text === 'Đổi game chơi tiếp nha!')).toBe(true);
    expect(monoSnap.settings.startingMoney).toBe(1500);
  });

  it('generates and normalizes 3-digit numeric room codes cleanly', () => {
    for (let i = 0; i < 30; i++) {
      expect(generateRoomCode()).toMatch(/^\d{3}$/);
    }
    expect(normalizeRoomCode(' 042 ')).toBe('042');
    expect(normalizeRoomCode('#4-2-8!')).toBe('428');
    expect(normalizeRoomCode('987654')).toBe('987');
    expect(normalizeRoomCode('abc')).toBe('');
  });

  it('persists and validates global UI layouts via GET/PUT /api/ui-layouts without touching repo files', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gg2d-layouts-test-'));
    const tempLayoutsPath = path.join(tempDir, 'defaultLayouts.json');
    cleanups.push(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    const { httpServer, io, roomManager } = createAppServer({
      botDelayMs: 10,
      layoutsFilePath: tempLayoutsPath,
    });
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    cleanups.push(async () => {
      roomManager.cleanupAll();
      io.close();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    });

    // 1. Default GET when file does not exist yet
    const getDefaultRes = await fetch(`${baseUrl}/api/ui-layouts`);
    expect(getDefaultRes.status).toBe(200);
    const defaultJson = (await getDefaultRes.json()) as {
      ok: boolean;
      data: { version: number; updatedAt: number; layouts: Record<string, unknown> };
    };
    expect(defaultJson).toEqual({
      ok: true,
      data: { version: 1, updatedAt: 0, layouts: {} },
    });

    // 2. Valid PUT -> atomic write -> persistence round-trip via GET & disk check (including scaleX/scaleY & legacy default=1)
    const validPayload = {
      version: 1,
      updatedAt: 0,
      layouts: {
        tienlen: {
          hand: {
            dxPct: 4.5,
            dyPct: -3,
            scale: 1.15,
            scaleX: 1.35,
            scaleY: 0.78,
            opacity: 0.95,
            hidden: false,
            zIndex: 5,
          },
          spotlight: { dxPct: 22, dyPct: 2, scale: 0.9, opacity: 0.85, hidden: false, zIndex: 12 },
        },
        chess: {
          sidebar: { dxPct: -2, dyPct: 0, scale: 1, opacity: 1, hidden: true, zIndex: 0 },
        },
      },
    };
    const expectedPersistedLayouts = {
      tienlen: {
        hand: {
          dxPct: 4.5,
          dyPct: -3,
          scale: 1.15,
          scaleX: 1.35,
          scaleY: 0.78,
          opacity: 0.95,
          hidden: false,
          zIndex: 5,
        },
        spotlight: {
          dxPct: 22,
          dyPct: 2,
          scale: 0.9,
          scaleX: 1,
          scaleY: 1,
          opacity: 0.85,
          hidden: false,
          zIndex: 12,
        },
      },
      chess: {
        sidebar: {
          dxPct: -2,
          dyPct: 0,
          scale: 1,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          hidden: true,
          zIndex: 0,
        },
      },
    };
    const putValidRes = await fetch(`${baseUrl}/api/ui-layouts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });
    expect(putValidRes.status).toBe(200);
    const putValidJson = (await putValidRes.json()) as {
      ok: boolean;
      data: { version: number; updatedAt: number; layouts: typeof expectedPersistedLayouts };
    };
    expect(putValidJson.ok).toBe(true);
    expect(putValidJson.data.version).toBe(1);
    expect(putValidJson.data.updatedAt).toBeGreaterThan(0);
    expect(putValidJson.data.layouts).toEqual(expectedPersistedLayouts);
    expect(fs.existsSync(tempLayoutsPath)).toBe(true);

    const getPersistedRes = await fetch(`${baseUrl}/api/ui-layouts`);
    expect(getPersistedRes.status).toBe(200);
    const persistedJson = (await getPersistedRes.json()) as typeof putValidJson;
    expect(persistedJson.ok).toBe(true);
    expect(persistedJson.data.updatedAt).toBe(putValidJson.data.updatedAt);
    expect(persistedJson.data.layouts).toEqual(expectedPersistedLayouts);

    // 3. Reject malformed & out-of-range payloads with 400 (including out-of-range scaleX/scaleY)
    const badPayloads: unknown[] = [
      { version: 2, layouts: {} },
      { version: 1, layouts: 'not-an-object' },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 120, dyPct: 0, scale: 1, opacity: 1, hidden: false, zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 2.5, opacity: 1, hidden: false, zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 1, scaleX: 2.2, opacity: 1, hidden: false, zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 1, scaleX: 0.3, opacity: 1, hidden: false, zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 1, scaleY: 2.5, opacity: 1, hidden: false, zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 1, scaleY: 0.25, opacity: 1, hidden: false, zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 1, scaleX: 'wide', opacity: 1, hidden: false, zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 1, opacity: 0.05, hidden: false, zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 1, opacity: 1, hidden: 'yes', zIndex: 0 },
          },
        },
      },
      {
        version: 1,
        layouts: {
          caro: {
            board: { dxPct: 0, dyPct: 0, scale: 1, opacity: 1, hidden: false, zIndex: 99 },
          },
        },
      },
    ];

    for (const bad of badPayloads) {
      const badRes = await fetch(`${baseUrl}/api/ui-layouts`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bad),
      });
      expect(badRes.status).toBe(400);
      const badJson = (await badRes.json()) as { ok: boolean; error?: string };
      expect(badJson.ok).toBe(false);
    }

    // Also reject raw malformed JSON syntax with 400
    const brokenJsonRes = await fetch(`${baseUrl}/api/ui-layouts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    expect(brokenJsonRes.status).toBe(400);

    // Persisted file remains intact after rejected writes
    const getAfterBadRes = await fetch(`${baseUrl}/api/ui-layouts`);
    const afterBadJson = (await getAfterBadRes.json()) as typeof putValidJson;
    expect(afterBadJson.data.layouts).toEqual(expectedPersistedLayouts);

    // 4. Accepts layouts for all 100 games cleanly (60 -> 120 limit)
    const hundredLayouts: Record<string, Record<string, unknown>> = {};
    for (const game of COUPLE_GAMES) {
      hundredLayouts[game.id] = {
        sidebar: { dxPct: 0, dyPct: 0, scale: 1, scaleX: 1, scaleY: 1, opacity: 1, hidden: false, zIndex: 1 },
      };
    }
    const putHundredRes = await fetch(`${baseUrl}/api/ui-layouts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 1, updatedAt: 0, layouts: hundredLayouts }),
    });
    expect(putHundredRes.status).toBe(200);
  });

  it('creates, switches, starts, and tears down cleanly across ALL 100 COUPLE_GAMES with zero leaked timers', () => {
    expect(COUPLE_GAMES).toHaveLength(100);
    const manager = new RoomManager({ botDelayMs: 60_000, reconnectGraceMs: 0 });
    cleanups.push(() => manager.cleanupAll());

    const created = manager.createRoom(
      'sock_host_100',
      'tok_host_100',
      { name: 'Vinh', avatarId: 'bear', color: '#E11D48' },
      undefined,
      'monopoly'
    );
    const roomCode = created.snapshot.roomCode;
    expect(roomCode).toMatch(/^\d{3}$/);

    const joined = manager.joinRoom(roomCode, 'sock_guest_100', 'tok_guest_100', {
      name: 'Ly',
      avatarId: 'bunny',
      color: '#EA580C',
    });
    expect(joined.ok).toBe(true);
    expect(manager.handleChat('sock_guest_100', 'Đổi hết 100 trò luôn nha!').ok).toBe(true);

    // Verify 4p -> 2p switch trims excess Bots while preserving both human players & chat
    expect(manager.addBot('sock_host_100').ok).toBe(true);
    expect(manager.addBot('sock_host_100').ok).toBe(true);
    expect(manager.getRoomSnapshot(roomCode)?.players).toHaveLength(4);
    expect(manager.switchGame('sock_host_100', 'caro').ok).toBe(true);
    const afterTrim = manager.getRoomSnapshot(roomCode);
    expect(afterTrim?.players).toHaveLength(2);
    expect(afterTrim?.players.every((p) => !p.isBot)).toBe(true);
    expect(afterTrim?.chat.some((m) => m.text === 'Đổi hết 100 trò luôn nha!')).toBe(true);

    // Iterate ALL 100 games: switchGame -> startGame -> verify state -> backToLobby -> verify 0 timers
    for (const meta of COUPLE_GAMES) {
      const sw = manager.switchGame('sock_host_100', meta.id);
      expect(sw.ok, `switchGame failed for ${meta.id}: ${sw.error}`).toBe(true);
      expect(manager.getActiveTimerCount(), `timer leaked after switchGame(${meta.id})`).toBe(0);

      const engine = getGameEngine(meta.id);
      expect(engine, `engine missing for ${meta.id}`).toBeDefined();
      while ((manager.getRoomSnapshot(roomCode)?.players.length ?? 0) < (engine?.minPlayers ?? 2)) {
        expect(manager.addBot('sock_host_100').ok).toBe(true);
      }

      const started = manager.startGame('sock_host_100');
      expect(started.ok, `startGame failed for ${meta.id}: ${started.error}`).toBe(true);

      const playingSnap = manager.getRoomSnapshot(roomCode);
      expect(playingSnap?.gameId).toBe(meta.id);
      expect(playingSnap?.status).toBe('playing');
      expect(playingSnap?.gameState).not.toBeNull();
      expect(() => JSON.stringify(playingSnap?.gameState)).not.toThrow();

      // Double-start blocked mid-match
      expect(manager.startGame('sock_host_100').ok).toBe(false);

      const back = manager.backToLobby('sock_host_100');
      expect(back.ok, `backToLobby failed for ${meta.id}: ${back.error}`).toBe(true);
      expect(manager.getRoomSnapshot(roomCode)?.gameState).toBeNull();
      expect(manager.getActiveTimerCount(), `timer leaked after backToLobby(${meta.id})`).toBe(0);
    }

    // Departing both humans in lobby immediately destroys room with 0 leaked timers
    manager.leaveBySocket('sock_host_100');
    manager.leaveBySocket('sock_guest_100');
    expect(manager.getRoomCount()).toBe(0);
    expect(manager.getActiveTimerCount()).toBe(0);
  });

  it('handles reconnect grace window, duplicate socket takeover, host handover, and room destroy cleanup with zero leaked timers', async () => {
    const manager = new RoomManager({
      botDelayMs: 400,
      reconnectGraceMs: 80,
      hostHandoverDelayMs: 40,
    });
    cleanups.push(() => manager.cleanupAll());

    const created = manager.createRoom(
      'sock_h1',
      'tok_h',
      { name: 'Vinh', avatarId: 'bear', color: '#E11D48' },
      undefined,
      'monopoly'
    );
    const roomCode = created.snapshot.roomCode;
    const joined = manager.joinRoom(roomCode, 'sock_g1', 'tok_g', {
      name: 'Ly',
      avatarId: 'bunny',
      color: '#EA580C',
    });
    expect(joined.ok).toBe(true);
    if (!joined.ok) return;

    // 1. Host disconnects while Guest stays connected -> host hands over to Guest after grace delay
    manager.handleDisconnect('sock_h1');
    expect(manager.getActiveTimerCount()).toBe(1); // hostHandoverTimer pending
    await new Promise((r) => setTimeout(r, 85));
    const afterHandover = manager.getRoomSnapshot(roomCode);
    expect(afterHandover?.hostId).toBe(joined.playerId);
    expect(afterHandover?.players.find((p) => p.id === joined.playerId)?.isHost).toBe(true);
    expect(afterHandover?.players.find((p) => p.id === created.playerId)?.isHost).toBe(false);
    expect(manager.switchGame('sock_g1', 'caro').ok).toBe(true);

    // 2. Duplicate socket takeover: Host reconnects from new socket while another room existed on sock_h2
    const sideRoom = manager.createRoom(
      'sock_h2',
      'tok_side',
      { name: 'Temp', avatarId: 'cat', color: '#2563EB' },
      undefined,
      'caro'
    );
    expect(manager.getRoomCount()).toBe(2);
    const takeover = manager.joinRoom(roomCode, 'sock_h2', 'tok_h', {
      name: 'Vinh',
      avatarId: 'bear',
      color: '#E11D48',
    });
    expect(takeover.ok).toBe(true);
    if (takeover.ok) {
      expect(takeover.playerId).toBe(created.playerId);
      expect(takeover.snapshot.players).toHaveLength(2);
    }
    // Side room was cleaned up when sock_h2 switched rooms
    expect(manager.getRoomSnapshot(sideRoom.snapshot.roomCode)).toBeNull();
    expect(manager.getRoomCount()).toBe(1);

    // 3. Start match, then disconnect ALL humans -> clears bot timer & schedules reconnect grace expiry
    expect(manager.startGame('sock_g1').ok).toBe(true);
    manager.handleDisconnect('sock_g1');
    manager.handleDisconnect('sock_h2');
    expect(manager.getRoomCount()).toBe(1); // still alive inside grace window
    expect(manager.getActiveTimerCount()).toBe(1); // only reconnectTimer

    // Reconnect before grace window expires -> cancels reconnectTimer and preserves match
    await new Promise((r) => setTimeout(r, 25));
    const quickRejoin = manager.joinRoom(roomCode, 'sock_g2', 'tok_g', {
      name: 'Ly',
      avatarId: 'bunny',
      color: '#EA580C',
    });
    expect(quickRejoin.ok).toBe(true);
    expect(manager.getRoomSnapshot(roomCode)?.status).toBe('playing');

    // Disconnect again and let grace window expire -> room destroyed & 0 leaked timers
    manager.handleDisconnect('sock_g2');
    await new Promise((r) => setTimeout(r, 130));
    expect(manager.getRoomCount()).toBe(0);
    expect(manager.getActiveTimerCount()).toBe(0);
    expect(manager.getRoomSnapshot(roomCode)).toBeNull();
  });

  it('rejects malformed, null, oversized, prototype-polluted, and rate-limited payloads without crashing', async () => {
    const { httpServer, io, roomManager } = createAppServer({
      botDelayMs: 50,
      reconnectGraceMs: 0,
    });
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const url = `http://127.0.0.1:${port}`;

    cleanups.push(async () => {
      roomManager.cleanupAll();
      io.close();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    });

    const client = createClient(url, { transports: ['websocket'] });
    cleanups.push(() => client.disconnect());
    await waitForEvent(client, 'connect');

    const emitAck = <T = { ok: boolean; error?: string }>(event: string, payload?: unknown) =>
      new Promise<T>((resolve) => {
        if (payload === undefined) {
          client.emit(event, resolve);
        } else {
          client.emit(event, payload, resolve);
        }
      });

    // 1. Malformed room:create payloads
    expect((await emitAck('room:create', null)).ok).toBe(false);
    expect((await emitAck('room:create', 'bad-string')).ok).toBe(false);
    expect((await emitAck('room:create', { playerToken: '   ', profile: {} })).ok).toBe(false);
    expect(
      (
        await emitAck('room:create', {
          playerToken: 'tok_bad_settings',
          profile: { name: 'Vinh', avatarId: 'bear', color: '#E11D48' },
          settings: 'not-an-object',
        })
      ).ok
    ).toBe(false);

    // 2. Valid create with dirty control chars & invalid color gets sanitized cleanly
    const created = await emitAck<{ ok: boolean; playerId: string; snapshot: RoomSnapshot }>(
      'room:create',
      {
        playerToken: 'tok_sec_host',
        profile: { name: '  Vinh\u0000\u0007  ', avatarId: 'nonexistent', color: 'javascript:evil' },
        gameId: 'caro',
      }
    );
    expect(created.ok).toBe(true);
    expect(created.snapshot.players[0].name).toBe('Vinh');
    expect(created.snapshot.players[0].color).toMatch(/^#[0-9a-fA-F]{6}$/);
    const roomCode = created.snapshot.roomCode;

    // 3. Malformed room:join payloads (null, 2-digit, 5-digit, non-numeric, empty token)
    expect((await emitAck('room:join', null)).ok).toBe(false);
    expect((await emitAck('room:join', { roomCode: '12', playerToken: 't2', profile: {} })).ok).toBe(false);
    expect((await emitAck('room:join', { roomCode: '12345', playerToken: 't2', profile: {} })).ok).toBe(false);
    expect((await emitAck('room:join', { roomCode: 'abc', playerToken: 't2', profile: {} })).ok).toBe(false);
    expect((await emitAck('room:join', { roomCode, playerToken: '', profile: {} })).ok).toBe(false);

    // 4. Malformed & oversized chat / reactions / settings
    expect((await emitAck('room:chat', null)).ok).toBe(false);
    expect((await emitAck('room:chat', 12345)).ok).toBe(false);
    expect((await emitAck('room:chat', '   \u0000\u0007  ')).ok).toBe(false);
    expect((await emitAck('room:chat', 'A'.repeat(350))).ok).toBe(false);

    expect((await emitAck('room:reaction', null)).ok).toBe(false);
    expect((await emitAck('room:reaction', 'NOT_ALLOWED')).ok).toBe(false);
    expect((await emitAck('room:reaction', '❤️'.repeat(20))).ok).toBe(false);

    expect((await emitAck('room:updateSettings', null)).ok).toBe(false);
    expect((await emitAck('room:updateSettings', 'bad')).ok).toBe(false);
    expect(
      (await emitAck('room:updateSettings', JSON.parse('{"__proto__":{"polluted":true}}'))).ok
    ).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    // 5. Malformed & oversized game:action payloads during active match
    expect((await emitAck('room:addBot')).ok).toBe(true);
    expect((await emitAck('room:start')).ok).toBe(true);

    expect((await emitAck('game:action', null)).ok).toBe(false);
    expect((await emitAck('game:action', {})).ok).toBe(false);
    expect((await emitAck('game:action', { type: '', playerId: created.playerId })).ok).toBe(false);
    expect((await emitAck('game:action', { type: 'PLACE', playerId: 'spoofed_player' })).ok).toBe(false);
    expect(
      (
        await emitAck('game:action', {
          type: 'PLACE',
          playerId: created.playerId,
          blob: 'X'.repeat(40_000),
        })
      ).ok
    ).toBe(false);

    // 6. Chat rate limit (12 allowed in window, 13th cleanly rejected)
    for (let i = 0; i < 12; i++) {
      const okChat = await emitAck('room:chat', `Tin nhắn ${i + 1}`);
      expect(okChat.ok).toBe(true);
    }
    const rateLimited = await emitAck('room:chat', 'Tin nhắn spam thứ 13');
    expect(rateLimited.ok).toBe(false);

    // 7. Server remains completely healthy & responsive after all adversarial inputs
    const healthRes = await fetch(`${url}/api/health`);
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { ok: boolean; activeRooms: number };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.activeRooms).toBe(1);

    // Explicit room:leave cleans up room immediately
    client.emit('room:leave');
    await new Promise((r) => setTimeout(r, 40));
    expect(roomManager.getRoomCount()).toBe(0);
    expect(roomManager.getActiveTimerCount()).toBe(0);
  });
});
