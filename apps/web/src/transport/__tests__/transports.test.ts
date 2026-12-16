import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COUPLE_GAMES,
  getGameEngine,
  type ReactionEmoji,
  type RoomSnapshot,
} from '@couple-games/shared';

const { MockPeer, mockPeerRegistry, resetMockPeers } = vi.hoisted(() => {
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

  return {
    MockPeer,
    mockPeerRegistry: registry,
    resetMockPeers: () => {
      registry.clear();
      counter = 0;
    },
  };
});

vi.mock('peerjs', () => ({
  default: MockPeer,
}));

import { LocalTransport } from '../localTransport';
import { PeerJSTransport } from '../peerTransport';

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
});
