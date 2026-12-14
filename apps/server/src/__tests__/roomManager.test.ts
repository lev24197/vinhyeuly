import { afterEach, describe, expect, it } from 'vitest';
import { io as createClient, type Socket } from 'socket.io-client';
import type { RoomSnapshot } from '@couple-games/shared';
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
    expect(roomCode).toHaveLength(6);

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
});
