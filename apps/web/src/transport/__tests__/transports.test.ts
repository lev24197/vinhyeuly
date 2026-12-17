import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COUPLE_GAMES,
  getGameEngine,
  type ReactionEmoji,
  type RoomSnapshot,
} from '@couple-games/shared';

const { MockPeer, mockPeerRegistry, resetMockPeers, mockIoFactory, getLastMockSocket, resetMockSockets } =
  vi.hoisted(() => {
    type EventHandler = (...args: unknown[]) => void;

  class MockEventEmitter {
    private listeners = new Map<string, Set<EventHandler>>();

    on(event: string, cb: EventHandler): this {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set());
      this.listeners.get(event)!.add(cb);
      return this;
    }

    once(event: string, cb: EventHandler): this {
      const wrapped: EventHandler = (...args) => {
        this.off(event, wrapped);
        cb(...args);
      };
      return this.on(event, wrapped);
    }

    off(event: string, cb: EventHandler): this {
      this.listeners.get(event)?.delete(cb);
      return this;
    }

    emit(event: string, ...args: unknown[]): void {
      const set = this.listeners.get(event);
      if (!set) return;
      for (const cb of Array.from(set)) {
        cb(...args);
      }
    }
  }

  class MockDataConnection extends MockEventEmitter {
    peer: string;
    open = false;
    partner: MockDataConnection | null = null;
    sentMessages: unknown[] = [];

    constructor(remotePeerId: string) {
      super();
      this.peer = remotePeerId;
    }

    send(data: unknown): void {
      if (!this.open) throw new Error('Connection is not open');
      this.sentMessages.push(data);
      if (this.partner && this.partner.open) {
        const target = this.partner;
        queueMicrotask(() => {
          if (target.open) {
            target.emit('data', data);
          }
        });
      }
    }

    close(): void {
      if (!this.open) return;
      this.open = false;
      this.emit('close');
      if (this.partner && this.partner.open) {
        const other = this.partner;
        other.open = false;
        other.emit('close');
      }
    }
  }

  const registry = new Map<string, MockPeer>();
  let counter = 0;

  class MockPeer extends MockEventEmitter {
    id: string;
    destroyed = false;
    disconnected = false;
    incomingConnections: MockDataConnection[] = [];

    constructor(idOrOptions?: string | Record<string, unknown>) {
      super();
      this.id =
        typeof idOrOptions === 'string' && idOrOptions.length > 0
          ? idOrOptions
          : `mock_guest_${++counter}`;

      queueMicrotask(() => {
        if (this.destroyed) return;
        if (registry.has(this.id)) {
          this.emit('error', { type: 'unavailable-id', message: 'ID already taken' });
          return;
        }
        registry.set(this.id, this);
        this.emit('open', this.id);
      });
    }

    connect(targetPeerId: string): MockDataConnection {
      const clientConn = new MockDataConnection(targetPeerId);
      queueMicrotask(() => {
        if (this.destroyed) return;
        const hostPeer = registry.get(targetPeerId);
        if (!hostPeer || hostPeer.destroyed) {
          this.emit('error', { type: 'peer-unavailable', message: 'Peer not found' });
          return;
        }
        const hostSideConn = new MockDataConnection(this.id);
        clientConn.partner = hostSideConn;
        hostSideConn.partner = clientConn;
        clientConn.open = true;
        hostSideConn.open = true;
        hostPeer.incomingConnections.push(hostSideConn);
        hostPeer.emit('connection', hostSideConn);
        clientConn.emit('open');
      });
      return clientConn;
    }

    reconnect(): void {
      if (this.destroyed) return;
      this.disconnected = false;
      queueMicrotask(() => {
        if (!this.destroyed) this.emit('open', this.id);
      });
    }

    destroy(): void {
      this.destroyed = true;
      this.disconnected = true;
      if (registry.get(this.id) === this) {
        registry.delete(this.id);
      }
    }
  }

  interface EmittedRecord {
    event: string;
    args: unknown[];
  }

  class MockSocket extends MockEventEmitter {
    connected = false;
    disconnected = true;
    emitted: EmittedRecord[] = [];
    io = new MockEventEmitter();
    private ackResponders = new Map<string, (...args: unknown[]) => unknown>();

    setAckResponder(event: string, fn: (...args: unknown[]) => unknown): void {
      this.ackResponders.set(event, fn);
    }

    override emit(event: string, ...args: unknown[]): void {
      this.emitted.push({ event, args });
      const maybeAck = args[args.length - 1];
      if (typeof maybeAck === 'function') {
        const responder = this.ackResponders.get(event);
        const res = responder ? responder(...args.slice(0, -1)) : { ok: true };
        (maybeAck as (val: unknown) => void)(res);
        return;
      }
      super.emit(event, ...args);
    }

    triggerServerEvent(event: string, ...args: unknown[]): void {
      super.emit(event, ...args);
    }

    connect(): void {
      this.connected = true;
      this.disconnected = false;
      queueMicrotask(() => super.emit('connect'));
    }

    disconnect(): void {
      this.connected = false;
      this.disconnected = true;
    }

    removeAllListeners(): void {
      // Clear internal listener map via off on known events is handled below;
      // keep method present matching socket.io-client Socket API
    }
  }

  let lastSocket: MockSocket | null = null;
  const mockIoFactory = vi.fn(() => {
    const sock = new MockSocket();
    lastSocket = sock;
    queueMicrotask(() => {
      sock.connected = true;
      sock.disconnected = false;
      sock.triggerServerEvent('connect');
    });
    return sock;
  });

  return {
    MockPeer,
    mockPeerRegistry: registry,
    resetMockPeers: () => {
      registry.clear();
      counter = 0;
    },
    mockIoFactory,
    getLastMockSocket: () => lastSocket,
    resetMockSockets: () => {
      lastSocket = null;
      mockIoFactory.mockClear();
    },
  };
});

vi.mock('peerjs', () => ({
  default: MockPeer,
}));

vi.mock('socket.io-client', () => ({
  io: mockIoFactory,
}));

import { LocalTransport } from '../localTransport';
import { PeerJSTransport } from '../peerTransport';
import { SocketIOTransport } from '../socketTransport';

async function flushMicrotasks(ticks = 6): Promise<void> {
  for (let i = 0; i < ticks; i++) {
    await Promise.resolve();
  }
}

describe('LocalTransport — 100-Game Switch, Bot Auto-Trim, Sanitization & Zero-Leak Cleanup', () => {
  const transports: LocalTransport[] = [];

  afterEach(() => {
    while (transports.length > 0) {
      transports.pop()?.destroy();
    }
  });

  it('switches, starts, rejects malformed actions, and tears down cleanly across ALL 100 COUPLE_GAMES with 4p->2p bot trimming', async () => {
    expect(COUPLE_GAMES).toHaveLength(100);
    const local = new LocalTransport();
    transports.push(local);

    let latest: RoomSnapshot | null = null;
    local.onSnapshot((snap) => {
      latest = snap;
    });

    const session = await local.createRoom(
      { name: '  Vinh\u0000\u0007  ', avatarId: 'bear', color: '#E11D48' },
      undefined,
      'monopoly'
    );
    expect(session.roomCode).toMatch(/^\d{3}$/);
    expect(session.snapshot.players[0].name).toBe('Vinh');

    // Add 1 human + 2 bots (4 players total) -> switch to 2p 'caro' trims ONLY the 2 bots!
    expect((await local.addLocalHuman({ name: 'Ly', avatarId: 'bunny', color: '#EA580C' })).ok).toBe(true);
    expect((await local.addBot()).ok).toBe(true);
    expect((await local.addBot()).ok).toBe(true);
    expect(latest!.players).toHaveLength(4);

    // Chat clamping (<= 300 chars) & reaction validation
    expect((await local.sendChat('   \u0000  ')).ok).toBe(false);
    expect((await local.sendChat(null as unknown as string)).ok).toBe(false);
    expect((await local.sendChat('A'.repeat(420))).ok).toBe(true);
    expect(latest!.chat[latest!.chat.length - 1].text).toHaveLength(300);

    expect((await local.sendReaction('INVALID_EMOJI' as unknown as ReactionEmoji)).ok).toBe(false);
    expect((await local.sendReaction('❤️')).ok).toBe(true);
    expect(latest!.recentReactions).toHaveLength(1);

    // 4p -> 2p switch auto-trims excess Bots while keeping both human players & chat intact
    expect((await local.switchGame('caro')).ok).toBe(true);
    expect(latest!.players).toHaveLength(2);
    expect(latest!.players.every((p) => !p.isBot)).toBe(true);
    expect(latest!.chat.some((m) => m.text.length === 300)).toBe(true);
    expect(local.getActiveTimerCount()).toBe(0);

    // Verify ALL 100 COUPLE_GAMES switchGame -> startGame -> malformed action resilience -> backToLobby
    for (const meta of COUPLE_GAMES) {
      const sw = await local.switchGame(meta.id);
      expect(sw.ok, `LocalTransport switchGame failed for ${meta.id}: ${sw.error}`).toBe(true);
      expect(local.getActiveTimerCount()).toBe(0);

      const engine = getGameEngine(meta.id);
      expect(engine, `Missing engine for ${meta.id}`).toBeDefined();
      while (latest!.players.length < (engine?.minPlayers ?? 2)) {
        expect((await local.addBot()).ok).toBe(true);
      }

      const started = await local.startGame();
      expect(started.ok, `LocalTransport startGame failed for ${meta.id}: ${started.error}`).toBe(true);
      expect(latest!.status).toBe('playing');
      expect(latest!.gameState).not.toBeNull();

      // Malformed / null action must never crash LocalTransport
      expect((await local.sendAction(null as unknown as never)).ok).toBe(false);
      expect((await local.sendAction({ type: '', playerId: session.playerId })).ok).toBe(false);

      const back = await local.backToLobby();
      expect(back.ok).toBe(true);
      expect(latest!.gameState).toBeNull();
      expect(local.getActiveTimerCount()).toBe(0);
    }

    // Leave & destroy clear all timers and listeners cleanly
    let statusAfterDestroy = 0;
    local.onStatus(() => {
      statusAfterDestroy++;
    });
    local.destroy();
    expect(local.getActiveTimerCount()).toBe(0);
    const countRightAfterDestroy = statusAfterDestroy;
    local.leaveRoom(); // listeners cleared by destroy(), so callback must not fire again
    expect(statusAfterDestroy).toBe(countRightAfterDestroy);
  });
});

describe('PeerJSTransport — Host/Guest Flow, Token Reconnect, Adversarial Resilience & Disposal', () => {
  const transports: PeerJSTransport[] = [];

  beforeEach(() => {
    resetMockPeers();
  });

  afterEach(() => {
    while (transports.length > 0) {
      transports.pop()?.destroy();
    }
    resetMockPeers();
  });

  it('handles 3-digit room creation, guest join, token reconnect, 4p->2p switch, malformed guest payloads, and zero-leak disposal', async () => {
    const host = new PeerJSTransport('tok_host_p2p');
    const guest = new PeerJSTransport('tok_guest_p2p');
    transports.push(host, guest);

    let hostSnap: RoomSnapshot | null = null;
    let guestSnap: RoomSnapshot | null = null;
    host.onSnapshot((s) => {
      hostSnap = s;
    });
    guest.onSnapshot((s) => {
      guestSnap = s;
    });

    // 1. Host creates 3-digit room
    const hostSession = await host.createRoom(
      { name: 'Vinh', avatarId: 'bear', color: '#E11D48' },
      undefined,
      'monopoly'
    );
    expect(hostSession.roomCode).toMatch(/^\d{3}$/);
    expect(hostSnap!.players).toHaveLength(1);

    // 2. Guest joins by room code
    const guestSession = await guest.joinRoom(hostSession.roomCode, {
      name: 'Ly',
      avatarId: 'bunny',
      color: '#EA580C',
    });
    expect(guestSession.roomCode).toBe(hostSession.roomCode);
    expect(guestSession.snapshot.players).toHaveLength(2);
    expect(hostSnap!.players).toHaveLength(2);

    // 3. Host adds 2 bots (4p) -> switches to 2p 'caro' (trims 2 bots, keeps both humans & chat!)
    expect((await guest.sendChat('Xin chào P2P!')).ok).toBe(true);
    await flushMicrotasks();
    expect(hostSnap!.chat.some((m) => m.text === 'Xin chào P2P!')).toBe(true);

    expect((await host.addBot()).ok).toBe(true);
    expect((await host.addBot()).ok).toBe(true);
    expect(hostSnap!.players).toHaveLength(4);

    expect((await host.switchGame('caro')).ok).toBe(true);
    await flushMicrotasks();
    expect(hostSnap!.gameId).toBe('caro');
    expect(hostSnap!.players).toHaveLength(2);
    expect(hostSnap!.players.every((p) => !p.isBot)).toBe(true);
    expect(guestSnap!.gameId).toBe('caro');
    expect(guestSnap!.players).toHaveLength(2);

    // 4. Start match & inject malformed/adversarial raw payloads directly into Host's DataConnection
    expect((await host.startGame()).ok).toBe(true);
    await flushMicrotasks();
    expect(hostSnap!.status).toBe('playing');
    expect(guestSnap!.status).toBe('playing');

    const hostPeer = Array.from(mockPeerRegistry.values()).find((p) =>
      p.id.endsWith(hostSession.roomCode)
    )!;
    const hostSideConn = hostPeer.incomingConnections[0];
    expect(hostSideConn).toBeDefined();

    // Emit adversarial packets directly onto host connection — host must NEVER crash or corrupt state!
    const adversarialPackets: unknown[] = [
      null,
      undefined,
      'raw-string',
      42,
      {},
      { type: 'JOIN', playerToken: '', profile: null },
      { type: 'JOIN', playerToken: '   ', profile: { name: 123 } },
      { type: 'CHAT', playerToken: 'tok_guest_p2p', text: null },
      { type: 'CHAT', playerToken: 'tok_guest_p2p', text: '   \u0000  ' },
      { type: 'CHAT', playerToken: 'tok_guest_p2p', text: 'B'.repeat(450) }, // clamped to 300!
      { type: 'REACTION', playerToken: 'tok_guest_p2p', emoji: 'NOT_VALID_EMOJI' },
      { type: 'GAME_ACTION', playerToken: 'tok_guest_p2p', action: null },
      { type: 'GAME_ACTION', playerToken: 'tok_guest_p2p', action: { type: '', playerId: guestSession.playerId } },
      { type: 'GAME_ACTION', playerToken: 'tok_guest_p2p', action: { type: 'PLACE', playerId: hostSession.playerId } },
      { type: 'SWITCH_GAME', playerToken: 'tok_guest_p2p', gameId: 'monopoly' },
    ];
    for (const pkt of adversarialPackets) {
      expect(() => hostSideConn.emit('data', pkt)).not.toThrow();
    }
    await flushMicrotasks();

    // Oversized chat was safely clamped to 300 chars, invalid reaction rejected, game still 'caro' playing!
    expect(hostSnap!.chat[hostSnap!.chat.length - 1].text).toHaveLength(300);
    expect(hostSnap!.recentReactions).toHaveLength(0);
    expect(hostSnap!.gameId).toBe('caro');
    expect(hostSnap!.status).toBe('playing');

    // Valid reaction & host chat still work cleanly after adversarial fuzzing
    expect((await guest.sendReaction('🔥')).ok).toBe(true);
    expect((await host.sendReaction('INVALID' as unknown as ReactionEmoji)).ok).toBe(false);
    await flushMicrotasks();
    expect(hostSnap!.recentReactions).toHaveLength(1);
    expect(hostSnap!.recentReactions[0].emoji).toBe('🔥');

    // 5. Guest reconnects from a fresh PeerJSTransport with SAME playerToken -> preserves playerId, 0 duplicates
    guest.destroy();
    await flushMicrotasks();
    expect(hostSnap!.players.find((p) => p.id === guestSession.playerId)?.connected).toBe(false);

    const guestReconnected = new PeerJSTransport('tok_guest_p2p');
    transports.push(guestReconnected);
    const rejoinSession = await guestReconnected.joinRoom(hostSession.roomCode, {
      name: 'Ly',
      avatarId: 'bunny',
      color: '#EA580C',
    });
    expect(rejoinSession.playerId).toBe(guestSession.playerId);
    expect(rejoinSession.snapshot.players).toHaveLength(2);
    expect(hostSnap!.players.find((p) => p.id === guestSession.playerId)?.connected).toBe(true);

    // 6. Destroy both transports -> zero leaked timers & peers destroyed
    guestReconnected.destroy();
    host.destroy();
    expect(guestReconnected.getActiveTimerCount()).toBe(0);
    expect(host.getActiveTimerCount()).toBe(0);
    expect(mockPeerRegistry.size).toBe(0);
  });

  it('re-registers the SAME 3-digit room code after iOS Safari peer drop, auto-retries guest join on peer-unavailable, and cleans up mid-retry timers', async () => {
    const host = new PeerJSTransport('tok_host_ios', { hostReregisterDelayMs: 15 });
    const guest = new PeerJSTransport('tok_guest_ios', {
      joinRetryDelayMs: 25,
      joinAttemptTimeoutMs: 400,
    });
    transports.push(host, guest);

    const hostStatuses: string[] = [];
    host.onStatus((st) => hostStatuses.push(st));

    // 1. Host creates room & gets a 3-digit roomCode
    const hostSession = await host.createRoom(
      { name: 'Vinh', avatarId: 'bear', color: '#E11D48' },
      undefined,
      'caro'
    );
    const originalCode = hostSession.roomCode;
    const originalPeerId = `gg2d-vinhly-r3-${originalCode}`;
    expect(mockPeerRegistry.has(originalPeerId)).toBe(true);

    // 2. Simulate iOS Safari killing background WebSocket when Host switches to Zalo/Messenger
    const deadPeer = mockPeerRegistry.get(originalPeerId)!;
    deadPeer.destroy();
    expect(mockPeerRegistry.has(originalPeerId)).toBe(false);

    // 3. Guest starts joining WHILE Host is still away -> Attempt 1 gets peer-unavailable and auto-retries!
    const guestJoinPromise = guest.joinRoom(originalCode, {
      name: 'Ly',
      avatarId: 'bunny',
      color: '#EA580C',
    });

    // 4. Host returns from Zalo & recovers the EXACT SAME 3-digit room code before Guest exhausts retries
    await new Promise((r) => setTimeout(r, 10));
    await host.reconnectRoom();
    expect(mockPeerRegistry.has(originalPeerId)).toBe(true);
    expect(hostStatuses).toContain('connected');

    // 5. Guest's automatic retry succeeds seamlessly into the recovered room!
    const guestSession = await guestJoinPromise;
    expect(guestSession.roomCode).toBe(originalCode);
    expect(guestSession.snapshot.players).toHaveLength(2);
    expect(guestSession.snapshot.players.map((p) => p.name)).toEqual(['Vinh', 'Ly']);

    // 6. Aborting a joining guest mid-retry cancels all pending timers immediately
    const abortedGuest = new PeerJSTransport('tok_guest_abort', {
      joinRetryDelayMs: 5000,
      joinAttemptTimeoutMs: 5000,
    });
    transports.push(abortedGuest);
    const abortPromise = abortedGuest.joinRoom('999', {
      name: 'Test',
      avatarId: 'fox',
      color: '#0EA5E9',
    });
    await flushMicrotasks(8);
    abortedGuest.leaveRoom();
    await expect(abortPromise).rejects.toThrow();
    expect(abortedGuest.getActiveTimerCount()).toBe(0);

    guest.destroy();
    host.destroy();
    expect(guest.getActiveTimerCount()).toBe(0);
    expect(host.getActiveTimerCount()).toBe(0);
    expect(mockPeerRegistry.size).toBe(0);
  });
});

describe('SocketIOTransport — Create/Join, Sanitization, Reconnect & Clean Disposal', () => {
  const transports: SocketIOTransport[] = [];

  beforeEach(() => {
    resetMockSockets();
  });

  afterEach(() => {
    while (transports.length > 0) {
      transports.pop()?.destroy();
    }
    resetMockSockets();
  });

  it('creates/joins rooms, clamps chat <= 300, guards valid REACTION_EMOJIS, handles reconnect, and cleans up on destroy', async () => {
    const sockTransport = new SocketIOTransport('tok_sock_1', 'http://127.0.0.1:3001');
    transports.push(sockTransport);

    const statuses: string[] = [];
    const snapshots: RoomSnapshot[] = [];
    sockTransport.onStatus((s) => statuses.push(s));
    sockTransport.onSnapshot((snap) => snapshots.push(snap));

    const mockSnapshot: RoomSnapshot = {
      roomCode: '428',
      gameId: 'caro',
      hostId: 'p_host',
      status: 'lobby',
      players: [
        {
          id: 'p_host',
          name: 'Vinh',
          avatarId: 'bear',
          color: '#E11D48',
          isBot: false,
          isHost: true,
          connected: true,
        },
      ],
      settings: {},
      gameState: null,
      chat: [],
      recentReactions: [],
      updatedAt: Date.now(),
    };

    const createPromise = sockTransport.createRoom(
      { name: 'Vinh', avatarId: 'bear', color: '#E11D48' },
      undefined,
      'caro'
    );
    const sock = getLastMockSocket()!;
    expect(sock).not.toBeNull();
    sock.setAckResponder('room:create', () => ({
      ok: true,
      playerId: 'p_host',
      snapshot: mockSnapshot,
    }));

    const session = await createPromise;
    expect(session.roomCode).toBe('428');
    expect(session.playerId).toBe('p_host');
    expect(statuses).toContain('connected');

    // Server snapshot broadcast reaches listener (and malformed non-object snapshot is ignored cleanly)
    sock.triggerServerEvent('room:snapshot', null);
    sock.triggerServerEvent('room:snapshot', mockSnapshot);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].roomCode).toBe('428');

    // Outgoing chat sanitization: rejects empty/non-string, strips control chars & clamps <= 300
    expect((await sockTransport.sendChat('   \u0000  ')).ok).toBe(false);
    expect((await sockTransport.sendChat(null as unknown as string)).ok).toBe(false);
    const longChatRes = await sockTransport.sendChat(`  ${'X'.repeat(450)}\u0007  `);
    expect(longChatRes.ok).toBe(true);
    const lastChatEmit = [...sock.emitted].reverse().find((e) => e.event === 'room:chat');
    expect(lastChatEmit?.args[0]).toHaveLength(300);

    // Outgoing reaction validation
    expect((await sockTransport.sendReaction('NOT_ALLOWED' as unknown as ReactionEmoji)).ok).toBe(false);
    expect((await sockTransport.sendReaction('❤️')).ok).toBe(true);

    // Outgoing action & settings validation
    expect((await sockTransport.sendAction(null as unknown as never)).ok).toBe(false);
    expect((await sockTransport.sendAction({ type: '', playerId: 'p_host' })).ok).toBe(false);
    expect((await sockTransport.sendAction({ type: 'PLACE', playerId: 'p_host' })).ok).toBe(true);
    expect((await sockTransport.updateSettings(null as unknown as never)).ok).toBe(false);

    // Invalid 2-digit joinRoom rejected before hitting network
    await expect(
      sockTransport.joinRoom('12', { name: 'Ly', avatarId: 'bunny', color: '#EA580C' })
    ).rejects.toThrow(/3 chữ số/);

    // Automatic reconnect emits room:join with saved roomCode & token
    sock.io.emit('reconnect');
    const rejoinEmit = [...sock.emitted].reverse().find((e) => e.event === 'room:join');
    expect(rejoinEmit?.args[0]).toMatchObject({
      roomCode: '428',
      playerToken: 'tok_sock_1',
    });

    // Clean leaveRoom / destroy disconnects socket, emits room:leave, and clears listeners
    const statusCountBefore = statuses.length;
    sockTransport.destroy();
    expect(sock.connected).toBe(false);
    expect(sock.emitted.some((e) => e.event === 'room:leave')).toBe(true);
    expect(statuses.length).toBeGreaterThan(statusCountBefore);
    const statusCountAfter = statuses.length;
    sockTransport.leaveRoom(); // listeners cleared by destroy(), so no extra status emission
    expect(statuses.length).toBe(statusCountAfter);
  });
});
