import { useEffect, useRef, useState } from 'react';
import type {
  MonopolyAction,
  MonopolySettings,
  PlayerProfile,
  ReactionEmoji,
  RoomSnapshot,
  TransportMode,
} from '@couple-games/shared';
import { HubPage } from './components/HubPage';
import { LobbyModal } from './components/LobbyModal';
import { MonopolyGame } from './components/monopoly/MonopolyGame';
import { RoomLobbyView } from './components/monopoly/RoomLobbyView';
import { LocalTransport } from './transport/localTransport';
import { PeerJSTransport } from './transport/peerTransport';
import { SocketIOTransport } from './transport/socketTransport';
import type { ConnectionStatus, GameTransport } from './transport/types';
import { soundManager } from './utils/sound';
import {
  clearInviteQueryFromUrl,
  getOrCreatePlayerToken,
  loadProfile,
  parseInviteFromUrl,
  saveProfile,
} from './utils/storage';

export function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());
  const [serverAvailable, setServerAvailable] = useState(false);

  const [modalState, setModalState] = useState<{
    open: boolean;
    tab: 'create' | 'join';
    mode: TransportMode;
    roomCode?: string;
    serverUrl?: string;
  }>({
    open: false,
    tab: 'create',
    mode: 'p2p',
  });

  const transportRef = useRef<GameTransport | null>(null);
  const unsubsRef = useRef<Array<() => void>>([]);
  const [activeMode, setActiveMode] = useState<TransportMode>('p2p');
  const [activeServerUrl, setActiveServerUrl] = useState<string | undefined>(undefined);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');

  // Detect whether Socket.IO server is available on same origin & parse invite link
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);

    fetch('./api/health', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          setServerAvailable(true);
        }
      })
      .catch(() => {
        // Expected on GitHub Pages static host
      })
      .finally(() => clearTimeout(timer));

    const invite = parseInviteFromUrl();
    if (invite.roomCode) {
      setModalState({
        open: true,
        tab: 'join',
        mode: invite.mode ?? 'p2p',
        roomCode: invite.roomCode,
        serverUrl: invite.serverUrl ?? undefined,
      });
    }
  }, []);

  const cleanupTransport = () => {
    unsubsRef.current.forEach((u) => u());
    unsubsRef.current = [];
    transportRef.current?.leaveRoom();
    transportRef.current = null;
  };

  useEffect(() => {
    return () => cleanupTransport();
  }, []);

  const handleUpdateProfile = (next: PlayerProfile) => {
    setProfile(next);
    saveProfile(next);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundManager.setEnabled(next);
  };

  const buildTransport = (mode: TransportMode, customServerUrl?: string): GameTransport => {
    const token = getOrCreatePlayerToken();
    if (mode === 'local') return new LocalTransport();
    if (mode === 'socket') return new SocketIOTransport(token, customServerUrl);
    return new PeerJSTransport(token);
  };

  const attachTransport = (transport: GameTransport) => {
    transportRef.current = transport;
    const u1 = transport.onSnapshot((snap) => setSnapshot(snap));
    const u2 = transport.onStatus((status) => setConnectionStatus(status));
    unsubsRef.current = [u1, u2];
  };

  const handleCreateRoom = async (
    mode: TransportMode,
    customServerUrl?: string,
    overrideProfile?: PlayerProfile
  ) => {
    cleanupTransport();
    const transport = buildTransport(mode, customServerUrl);
    attachTransport(transport);
    try {
      const session = await transport.createRoom(overrideProfile ?? profile);
      setActiveMode(mode);
      setActiveServerUrl(customServerUrl);
      setMyPlayerId(session.playerId);
      setSnapshot(session.snapshot);
      setModalState((prev) => ({ ...prev, open: false }));
      clearInviteQueryFromUrl();
    } catch (err) {
      cleanupTransport();
      throw err;
    }
  };

  const handleJoinRoom = async (
    mode: TransportMode,
    roomCode: string,
    customServerUrl?: string,
    overrideProfile?: PlayerProfile
  ) => {
    cleanupTransport();
    const transport = buildTransport(mode, customServerUrl);
    attachTransport(transport);
    try {
      const session = await transport.joinRoom(roomCode, overrideProfile ?? profile);
      setActiveMode(mode);
      setActiveServerUrl(customServerUrl);
      setMyPlayerId(session.playerId);
      setSnapshot(session.snapshot);
      setModalState((prev) => ({ ...prev, open: false }));
      clearInviteQueryFromUrl();
    } catch (err) {
      cleanupTransport();
      throw err;
    }
  };

  const handleLeaveRoom = () => {
    cleanupTransport();
    setSnapshot(null);
    setMyPlayerId(null);
    setConnectionStatus('idle');
    clearInviteQueryFromUrl();
  };

  const defaultMode: TransportMode = serverAvailable ? 'socket' : 'p2p';

  if (snapshot && myPlayerId && transportRef.current) {
    const t = transportRef.current;

    if (snapshot.status === 'lobby' || !snapshot.gameState) {
      return (
        <RoomLobbyView
          snapshot={snapshot}
          myPlayerId={myPlayerId}
          mode={activeMode}
          customServerUrl={activeServerUrl}
          onUpdateSettings={(s: Partial<MonopolySettings>) => t.updateSettings(s)}
          onAddBot={() => t.addBot()}
          onRemoveBot={(id) => t.removeBot(id)}
          onAddLocalHuman={t.addLocalHuman ? (p) => t.addLocalHuman!(p) : undefined}
          onStartGame={() => t.startGame()}
          onSendChat={(text) => t.sendChat(text)}
          onSendReaction={(emoji: ReactionEmoji) => t.sendReaction(emoji)}
          onLeave={handleLeaveRoom}
        />
      );
    }

    return (
      <MonopolyGame
        snapshot={snapshot}
        myPlayerId={myPlayerId}
        mode={activeMode}
        connectionStatus={connectionStatus}
        customServerUrl={activeServerUrl}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onAction={(action: MonopolyAction) => t.sendAction(action)}
        onSendChat={(text) => t.sendChat(text)}
        onSendReaction={(emoji: ReactionEmoji) => t.sendReaction(emoji)}
        onBackToLobby={() => t.backToLobby()}
        onLeave={handleLeaveRoom}
      />
    );
  }

  return (
    <>
      <HubPage
        profile={profile}
        onUpdateProfile={handleUpdateProfile}
        onOpenCreate={() =>
          setModalState({ open: true, tab: 'create', mode: defaultMode })
        }
        onOpenJoin={() =>
          setModalState({ open: true, tab: 'join', mode: defaultMode })
        }
        onStartLocalQuick={() => {
          void handleCreateRoom('local');
        }}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        serverAvailable={serverAvailable}
      />

      {modalState.open && (
        <LobbyModal
          initialTab={modalState.tab}
          initialMode={modalState.mode}
          initialRoomCode={modalState.roomCode}
          initialServerUrl={modalState.serverUrl}
          serverAvailable={serverAvailable}
          profile={profile}
          onUpdateProfile={handleUpdateProfile}
          onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      )}
    </>
  );
}

export default App;
