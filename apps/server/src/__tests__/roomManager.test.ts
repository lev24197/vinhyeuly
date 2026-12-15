import { afterEach, describe, expect, it } from 'vitest';
import { io as createClient, type Socket } from 'socket.io-client';
import {
  generateRoomCode,
  normalizeRoomCode,
  registerGameEngine,
  unregisterGameEngine,
  type RoomSnapshot,
} from '@couple-games/shared';
import { createAppServer } from '../index.js';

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
      unregisterGameEngine('lieng');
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
});
